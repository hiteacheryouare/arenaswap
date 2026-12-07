#!/usr/bin/env bash
# Starts, lists and stops the hidden `cypress open --headless` sessions agents drive with `cypress tap`.
# Every session gets its own slot and Vite cache, and only sessions started here are ever stopped.
#
# Usage: npm run cypress:agent -- start <component|e2e>
#        npm run cypress:agent -- stop <session pid | --all>
#        npm run cypress:agent -- status
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
extension="$repo/apps/extension"
cypress="$repo/node_modules/.bin/cypress"
state="$extension/node_modules/.cache/cypress-agent"
readyTimeout=180

unset ELECTRON_RUN_AS_NODE

usage() {
	cat >&2 <<-EOF
		Usage: npm run cypress:agent -- start <component|e2e>
		       npm run cypress:agent -- stop <session pid | --all>
		       npm run cypress:agent -- status
	EOF
	exit 1
}

fail() {
	echo "$1" >&2
	exit 1
}

jsonField() {
	node -e '
		let raw = "";
		process.stdin.on("data", chunk => raw += chunk).on("end", () => {
			try { console.log(JSON.parse(raw)[process.argv[1]] ?? ""); } catch {}
		});' "$1"
}

groupMembers() { ps -axo pgid=,pid=,command= | awk -v group="$1" '$1 == group'; }
groupAlive() { groupMembers "$1" | grep -qi cypress; }

stopGroup() {
	local launchPid=$1
	groupAlive "$launchPid" || return 0
	kill -TERM -- "-$launchPid" 2>/dev/null || true
	for _ in 1 2 3 4 5 6 7 8 9 10; do
		[ -z "$(groupMembers "$launchPid")" ] && return 0
		sleep 1
	done
	kill -KILL -- "-$launchPid" 2>/dev/null || true
	sleep 1
	[ -z "$(groupMembers "$launchPid")" ] || echo "Process group $launchPid is still running after SIGKILL." >&2
}

stopSlot() {
	local dir=$1
	if [ -f "$dir/launch.pid" ]; then stopGroup "$(cat "$dir/launch.pid")"; fi
	rm -rf "$dir"
}

claimSlot() {
	mkdir -p "$state"
	local slot=1
	while true; do
		local dir="$state/slot-$slot"
		if mkdir "$dir" 2>/dev/null; then
			echo "$slot"
			return
		fi
		if [ -f "$dir/launch.pid" ] && ! groupAlive "$(cat "$dir/launch.pid")"; then
			rm -rf "$dir"
			continue
		fi
		slot=$((slot + 1))
	done
}

# Quirk: sessions are matched by process group, not project root: `tap` can report the root in a
# different letter case than this path, and another agent may be starting a session at the same time.
sessionInGroup() {
	local launchPid=$1 type=$2 pids pid
	pids=$("$cypress" tap sessions --json 2>/dev/null | node -e '
		let raw = "";
		process.stdin.on("data", chunk => raw += chunk).on("end", () => {
			let sessions;
			try { sessions = JSON.parse(raw); } catch { return; }
			if (!Array.isArray(sessions)) return;
			for (const session of sessions) if (session.testingType === process.argv[1]) console.log(session.pid);
		});' "$type" || true)
	for pid in $pids; do
		if [ "$(ps -o pgid= -p "$pid" 2>/dev/null | tr -d ' ')" = "$launchPid" ]; then
			echo "$pid"
			return
		fi
	done
}

startDir=
startReady=
cleanUpFailedStart() {
	if [ -n "$startReady" ] || [ -z "$startDir" ] || [ ! -d "$startDir" ]; then return 0; fi
	if [ -s "$startDir/log" ]; then
		echo "Last lines of the Cypress log:" >&2
		tail -n 20 "$startDir/log" >&2
	fi
	stopSlot "$startDir"
}
trap cleanUpFailedStart EXIT

start() {
	local type=$1
	case "$type" in component|e2e) ;; *) usage ;; esac

	if [ "$type" = e2e ]; then
		(cd "$repo" && npx --no-install turbo run build:e2e --filter=@arenaswap/extension --output-logs=errors-only)
	fi

	local slot
	slot=$(claimSlot)
	startDir="$state/slot-$slot"
	echo "$type" > "$startDir/type"

	# Quirk: `set -m` gives the launch a process group of its own, whose id is the launch pid, so stop
	# can signal the Cypress CLI, its Electron app and the browser together.
	(
		set -m
		cd "$extension"
		ARENASWAP_VITE_CACHE_DIR="$extension/node_modules/.vite/cypress-agent-$slot" \
			nohup "$cypress" open --headless "--$type" --project "$extension" > "$startDir/log" 2>&1 < /dev/null &
		echo $! > "$startDir/launch.pid"
	)
	local launchPid
	launchPid=$(cat "$startDir/launch.pid")

	local deadline=$((SECONDS + readyTimeout)) sessionPid=
	while [ -z "$sessionPid" ]; do
		groupAlive "$launchPid" || fail "Cypress exited before its $type session came up."
		[ "$SECONDS" -lt "$deadline" ] || fail "No $type session appeared within ${readyTimeout}s."
		sessionPid=$(sessionInGroup "$launchPid" "$type")
		[ -n "$sessionPid" ] || sleep 2
	done
	echo "$sessionPid" > "$startDir/session.pid"

	local status=
	while true; do
		status=$("$cypress" tap status --json --session "$sessionPid" 2>/dev/null | jsonField status || true)
		case "$status" in
			"spec not selected" | "browser not selected") break ;;
			error) fail "The $type session reported a config or setup error." ;;
		esac
		groupAlive "$launchPid" || fail "Cypress exited while its $type session was loading."
		[ "$SECONDS" -lt "$deadline" ] || fail "The $type session was still '$status' after ${readyTimeout}s."
		sleep 2
	done

	startReady=1
	cat <<-EOF
		Cypress $type session $sessionPid is ready (slot $slot, log $startDir/log).
		Pass --session $sessionPid to every tap call, for example:
		  npx cypress tap run <spec relative to apps/extension> --session $sessionPid
		Stop it before you finish:
		  npm run cypress:agent -- stop $sessionPid
	EOF
}

stop() {
	local target=$1 dir found=
	[ -n "$target" ] || usage
	for dir in "$state"/slot-*; do
		[ -d "$dir" ] || continue
		if [ "$target" = --all ] || [ "$(cat "$dir/session.pid" 2>/dev/null)" = "$target" ] || [ "$(cat "$dir/launch.pid" 2>/dev/null)" = "$target" ]; then
			local label
			label="$(basename "$dir") ($(cat "$dir/type" 2>/dev/null || echo session) $(cat "$dir/session.pid" 2>/dev/null || echo starting))"
			stopSlot "$dir"
			echo "Stopped $label."
			found=1
		fi
	done
	if [ -z "$found" ] && [ "$target" != --all ]; then
		fail "No agent session $target. Run 'npm run cypress:agent -- status' to list the ones this script started."
	fi
	if [ -z "$found" ]; then echo "No agent Cypress sessions to stop."; fi
}

status() {
	local dir any=
	for dir in "$state"/slot-*; do
		[ -d "$dir" ] || continue
		any=1
		local launchPid sessionPid type liveness
		launchPid=$(cat "$dir/launch.pid" 2>/dev/null || echo -)
		sessionPid=$(cat "$dir/session.pid" 2>/dev/null || echo starting)
		type=$(cat "$dir/type" 2>/dev/null || echo -)
		if [ "$launchPid" != - ] && groupAlive "$launchPid"; then liveness=running; else liveness="exited (the next start reuses this slot)"; fi
		printf '%s  %-9s  session %-8s  launch %-8s  %s\n' "$(basename "$dir")" "$type" "$sessionPid" "$launchPid" "$liveness"
	done
	if [ -z "$any" ]; then echo "No agent Cypress sessions."; fi
}

case "${1:-}" in
	start) start "${2:-}" ;;
	stop) stop "${2:-}" ;;
	status) status ;;
	*) usage ;;
esac
