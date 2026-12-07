---
name: arenaswap-release
description: Prep an ArenaSwap release end to end. Use when asked to prep or cut a release, write release notes, bump the version, backport fixes to stable (mega), ship a hotfix or security patch, write the store version of the notes, run the pre-release QA checklist, or "reprep the launch".
---

# ArenaSwap release

This skill covers the release process. How the notes themselves are written lives in `releaseNotes.md`, next to this file, and it wins over everything here on tone and shape.

## Branches

- `dev` is the integration branch. Feature work lands here.
- `mega` is stable: the default branch, the branch the stores ship from, and the branch the docs site deploys from.
- Only Ryan, or someone he has designated, merges `dev` into `mega`. Never merge, push to, or tag `mega` unless he asks in this session.

Other agents share the checkout at `/Users/rpmul/Source/arenaswap`. Never switch branches there while someone else has uncommitted work. `mega` needs its own `npm ci`, because dev's `node_modules` won't run it. If you need `mega` and the checkout is busy, ask Ryan how he wants to proceed.

## Pick the release type

Ask Ryan if the type or version number isn't obvious from the request.

| Type | Version | Base | Notes |
|---|---|---|---|
| Release from dev | minor or major | `dev`, merged into `mega` by Ryan | Full notes |
| Backport to stable | minor | new branch from `origin/mega` | Full notes |
| Hotfix | patch | `hotfix/<issue>-<slug>` from `origin/mega` | Short notes, like 2.1.1 |
| Security patch | patch | `hotfix/<issue>-<slug>` from `origin/mega` | Short notes, crediting the reporter |

**Backports.** Port changes by hand rather than cherry-picking, because `mega` and `dev` have diverged. Include only fixes that are critical to the user experience, and list them for Ryan to confirm before porting. Every fix made on the backport branch also lands on `dev`.

**Security patches.** First confirm the vulnerability is actually reachable in what ships. If it isn't, report that and stop: no release. `.github/SECURITY.md` promises reporters credit in the release notes. Every test must pass before Ryan pushes it to the stores.

## Prep checklist

1. **Bump the version.** Run `scripts/syncVersion.sh <x.y.z>` from the repo root. It sets `version` in every workspace `package.json` and refreshes the README badges. It skips `package-lock.json`, so update the workspace `version` entries there by hand. Don't run `npm install` to do it.
2. **Write the release note** at `apps/docs/src/content/releases/<x.y.z>.md`, following `releaseNotes.md`. Copy the frontmatter shape of the newest file. Web-search the current sports week for the opener and give Ryan the source links.
3. **Translate it, on `dev` only.** Each of the 11 locales (`de es fil fr it ja ko pt-BR pt-PT zh-CN zh-TW`) gets `releases/<locale>/<x.y.z>.md` with a `sourceHash` of the English file. Hand it to `i18n-polyglot-translator`. `apps/docs/tests/translations.test.ts` fails on missing or stale translations and prints the hash to set. Docs on `mega` are English-only.
4. **Archive the changelog.** Move every entry under the rule in `CHANGELOG.md` to the top of `changelog/<x.y.z>.md`, creating it with a `# <x.y.z>` heading if it doesn't exist, newest first, and add the release's own entry (`## ArenaSwap <x.y.z> — <YYYY-MM-DD>`, two or three sentences) at the top of it. `CHANGELOG.md` is left holding only its rule.
5. **Build the release kit** in `temporary/release-<x.y.z>/`, which is gitignored:
   - `releaseBody.md`: the GitHub release body.
   - `storeNotes.txt`: the condensed notes for the Firefox Add-ons version-notes field. Plain text: a lead line, feature bullets, then a `Fixes:` list. Same voice, no technical details. Chrome has no per-version notes field.
   - If a feature changes what the store listing should say, hand `apps/extension/marketing/` to `content-writer`.
6. **Verify** with the full command: `npm run lint typecheck test test:e2e build build:edge build:firefox zip zip:edge zip:firefox`.
7. **Open the PR** with the `file-pr` skill. Backports and hotfixes target `mega`. Everything else targets `dev`.

## QA checklist

Ryan, or whoever he designates, runs this by hand on the built zips before anything reaches `mega`. Give it to him as a checklist with the release kit. Agents never tick it off themselves.

- [ ] Load the build unpacked in Chrome, Edge and Firefox. No errors on the extensions page.
- [ ] Install over the previous store version. Settings, profiles and assigned tabs survive the update.
- [ ] During a live slate, assign tabs to several games. ArenaSwap switches to the best one, and the sound follows.
- [ ] Multiview opens when two or more games are exciting (Chrome and Edge).
- [ ] Standby Stream takes over when nothing is exciting.
- [ ] The popup: live list, a game's detail page, the Guide, and a round trip through settings.
- [ ] Light and dark, and at least one long locale, such as German.
- [ ] The boss button, by click and by Alt+Shift+X.
- [ ] Export a profile and import it into another browser.
- [ ] Quit and reopen the browser. The assigned tabs are still managed.

## Hand-off

Ryan hand-tests the build before anything ships. If his testing finds a bug, fix it on the release branch and on `dev`, rerun step 6, and refresh the kit. That is what "reprep the launch" means.

End with a final message that has everything he needs, because he may not see anything earlier:

- The PR link, the version, and the kit path.
- The zips in `apps/extension/.output/`: `arenaswapextension-<x.y.z>-{chrome,edge,firefox,sources}.zip`.
- The QA checklist.
- Every line of the notes that goes stale if the release slips, plus the source links for the opener.
- His remaining manual steps:
  1. Merge into `mega` and wait for the docs deploy.
  2. Create a GitHub release titled "ArenaSwap <x.y>" with tag `v<x.y.z>` on `mega`, and attach the chrome, edge and firefox zips.
  3. Upload to each store. The Firefox Add-ons upload also takes the sources zip and `apps/extension/marketing/amo_reviewer_notes.txt`.
- For a release cut on `mega`: the note, the changelog archive, and the fixes that still need forward-porting to `dev`.
