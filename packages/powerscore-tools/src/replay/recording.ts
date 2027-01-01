import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { constants as zlibConstants, createGunzip } from 'node:zlib';
import type { Game, LeagueId, RecordedGamesLine, RecordedStateLine, WinProbabilityReading } from '@arenaswap/core';
import { parseScoreboardEvents, parseWinProbabilityReadings } from '@arenaswap/sideline';

export interface RawEvent {
	id?: string;
	status?: { type?: { state?: string } };
}

export type RecordedLine =
	| { t: 'meta'; ts: number; gitSha?: string }
	| RecordedGamesLine
	| RecordedStateLine
	| { t: 'scoreboard'; ts: number; league: LeagueId; events: RawEvent[]; unchanged: string[] }
	| { t: 'summary'; ts: number; league: LeagueId; gameId: string; raw: Record<string, unknown> }
	| { t: 'situation'; ts: number; league: LeagueId; gameId: string; raw: Record<string, unknown> }
	| { t: 'standings'; ts: number; league: LeagueId; raw: unknown };

export type ReplayEvent =
	| { kind: 'poll'; ts: number; league: LeagueId; live: Game[] }
	| { kind: 'summary'; ts: number; league: LeagueId; gameId: string; winProbability: WinProbabilityReading[]; raw: Record<string, unknown> }
	| { kind: 'situation'; ts: number; league: LeagueId; gameId: string; raw: Record<string, unknown> }
	| { kind: 'standings'; ts: number; league: LeagueId; raw: unknown };

export const listRecordingFiles = (path: string): string[] => {
	if (!existsSync(path)) throw new Error(`No recording at ${path}`);
	if (statSync(path).isFile()) return [path];
	return readdirSync(path, { withFileTypes: true })
		.flatMap(entry => (entry.isDirectory() ? listRecordingFiles(join(path, entry.name)) : entry.name.endsWith('.jsonl.gz') ? [join(path, entry.name)] : []))
		.toSorted();
};

// Quirk: A file the recorder is still writing ends mid-line after its last sync flush.
export const unreadableLines = new Map<string, number>();

export const readRecordedLines = async function* (file: string): AsyncGenerator<RecordedLine> {
	const gunzip = createGunzip({ finishFlush: zlibConstants.Z_SYNC_FLUSH });
	const lines = createInterface({ input: createReadStream(file).pipe(gunzip), crlfDelay: Infinity });
	for await (const line of lines) {
		if (!line) continue;
		try {
			yield JSON.parse(line) as RecordedLine;
		} catch {
			unreadableLines.set(file, (unreadableLines.get(file) ?? 0) + 1);
		}
	}
};

export const readRecording = async function* (files: string[], until?: number, leagues?: ReadonlySet<LeagueId>): AsyncGenerator<ReplayEvent> {
	const lastById = new Map<string, Game | null>();
	const liveAmong = (ids: string[]): Game[] => ids
		.map(id => lastById.get(id))
		.filter((game): game is Game => game != null && game.status === 'in');
	let lastTs = 0;
	for (const file of files) {
		for await (const line of readRecordedLines(file)) {
			if (until !== undefined && line.ts > until) return;
			if (line.ts < lastTs - 5_000) throw new Error(`${file} goes back in time at ${new Date(line.ts).toISOString()}: were two recorders running?`);
			lastTs = Math.max(lastTs, line.ts);
			if (line.t === 'meta' || line.t === 'state') continue;
			if (leagues && !leagues.has(line.league)) continue;
			if (line.t === 'scoreboard') {
				for (const raw of line.events) {
					if (!raw.id) continue;
					lastById.set(raw.id, parseScoreboardEvents({ events: [raw] }, line.league)[0] ?? null);
				}
				const liveIds = [
					...line.events.filter(raw => raw.status?.type?.state === 'in').map(raw => raw.id!),
					...line.unchanged,
				];
				yield { kind: 'poll', ts: line.ts, league: line.league, live: liveAmong(liveIds) };
			} else if (line.t === 'games') {
				for (const game of line.games) lastById.set(game.id, game);
				yield { kind: 'poll', ts: line.ts, league: line.league, live: liveAmong([...line.games.map(game => game.id), ...line.unchanged]) };
			} else if (line.t === 'summary') {
				yield { kind: 'summary', ts: line.ts, league: line.league, gameId: line.gameId, winProbability: parseWinProbabilityReadings(line.raw, line.league), raw: line.raw };
			} else if (line.t === 'situation') {
				yield { kind: 'situation', ts: line.ts, league: line.league, gameId: line.gameId, raw: line.raw };
			} else if (line.t === 'standings') {
				yield { kind: 'standings', ts: line.ts, league: line.league, raw: line.raw };
			}
		}
	}
};
