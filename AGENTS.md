# ArenaSwap Agent Instructions
Before writing or editing any user-facing copy (locale strings, the docs site, store listings, READMEs), read `.agents/VOICE.md`.
Before writing release notes, read `.agents/RELEASENOTES.md` (the `arenaswap-release` skill already does).

## Overview
ArenaSwap is a cross-browser extension that automatically switches tabs to the most exciting live sports game.

Think NFL RedZone, but across all sports.

Philosophy and Goal:
To become the best, and most feature-packed, all-in-one way to watch sports on the web.

Target users:
- Sports fans watching multiple games simultaneously

---

## Core Values

### Beautiful Design
Everything we create should look beautiful, feel fast, and be intuitive to use. Stay within our design system.

### Power to the User
The products should be data rich, up to date, and accurate to what is happening in the world of sports. The user should feel like they are in control of their experience, and that they can customize it to their liking.

### Fun
Sports are meant to be fun. Product design and copy should be lighthearted, a little tounge-in-cheek, and not take itself too seriously.

### Modern
The tech stack should never fall more than 2 years behind the latest and greatest. We should always be using the best tools available to us, and not be afraid to try new things.

Also, it's important to know that we build under the ideology that ArenaSwap is always right. Users should NOT have the ability to undermine or override swapping decisions. If they want to customize it, that's what settings are for.

### Never forget that _je ne sais quoi_ 
We understand we aren't building systems to save people's lives, but we should still take pride in what we do. Sports bring people together and keep people entertained, happy, and inspire people to achieve greatness. 

With that said, never forget the small details that make it feel polished, and never forget that _je ne sais quoi_ that makes a product feel like it was made with love and care (because it is).

If this sounds familiar, it is. We are heavily inspired by the team at [Transit](https://transitapp.com/vision) and the work they do, their philosophy, their design system, and their attention to detail. We want to be like them, but for sports.

---

## Stuff for AI Agents:

- Skills for you have been provided. Check @.agents/skills
  - When stuck: think "could there be a skill for this", check the skills directory, if yes, use it!
- Leverage the power of turborepo and caching
- After every time you change something, update CHANGELOG.md. **Two or three sentences, under the heading and nothing else** — no sub-headings, no tables, no coverage or testing section. Do not imitate the length of older entries; the rule at the top of that file wins.
- All code changes should be internationalized to every language we support at the moment.
- When opening PRs, Issues, etc via the GitHub API or any access you have to github, ALWAYS add the "robotic" label so we know it was assisted by agents.
- To verify, run my "everything command": `npm run lint typecheck test test:e2e build build:edge build:firefox zip zip:edge zip:firefox`
- And dont mention ESPN in any prose, marketing, copy, text, etc. Anywhere copy sits at 4 or below on the `.agents/VOICE.md` spectrum, say "our spies" and lean all the way into the joke. Above 4, say "our sources". VOICE.md lists the exceptions
- This project uses the git flow workflow. We work on the `dev` branch and merge into `main` when ready to release. All dev PRs should be opened against `dev`. 


## UI Mistakes to Avoid:
The following are common UI designs spit out by AI agents and are usually discouraged unless approved of by the promptor:
- Pills
- Status Indicators
- Marquees
- Eyebrows
- Tags
- Chips
- Counting sections, specifically 01, 02, 03...

Instead, you must respect the existing design system. Look through the project and trace through how UI is implemented, and do your best to follow the exising brand and design system.

For more info, use the `avoiding-ai-slop` skill.

## Copy Mistakes to Avoid:
Never write **implementation narration**: copy about how ArenaSwap works under the hood, or why it was built the way it was, instead of what the user can do. Before writing a line of user-facing copy, ask: if this line were deleted, would the user lose anything they need to make a choice or take an action? If not, don't write it. This applies everywhere users read: the extension, the website, store listings, and READMEs.

It shows up as:
- **Justifying a design decision:** "Both open in their own tab, so a file dialog can't close this popup on you."
- **Restating a heading, then reassuring:** "These don't sync, but your backup file brings them along."
- **Describing plumbing the user can't act on:** which tab, window, storage area, cache, request or permission something uses; "We can't see that from in here."
- **Filler and reassurance:** "Nothing changes until you say so", "Don't worry", "Handy for…", "Plus every other…"

Do say what a control does and what will happen when it's pressed ("Replacing swaps every setting in this browser for the ones in the file"). Error messages say what went wrong and what to do next. Legal pages and store-reviewer permission justifications are exempt.

## Glossary
When working in this project, its important to know how we use certain terms:

- You: the AI agent working on this file
- Us/Me/We: The developer(s) working on the project at Lattice & Company and directing you
- ArenaSwap: the web extension that tracks, ranks, presents, and switches to the best available live sporting game
- PowerScore: the algorithm we designed to take in numerous data points and rank the excitement to watch of a live sports game on a scale of 0-100. Project agnostic and on npm.
- (PowerScore) Signal: one of the CORE data points we use to compose a raw powerscore
- (PowerScore) Boost: a more minor piece of data we use to raise a PowerScore
- (PowerScore) Penalty: a more minor piece of data we use to lower a PowerScore
- Game: a trackable sporting event between two teams that has a score and a progression toward the end of such a game.
- Tab Registry: the system we use to take over and manage the user's tabs.
- Data/API: We source our data from ESPN. For documentation, read [here](https://github.com/pseudo-r/Public-ESPN-API)


## Notes from the maintainer:

I started ArenaSwap during MarchMadness realizing there was no way to watch multiple games at once beyond manually switching between them and muting tabs. This project has blossomed so much since then, and has taken the goal of being the best and most powerful way to watch sports online. I rigorously hand-test it every time I watch sports, and if something isnt good enough for me, its never good enough for anybody else. When doing anything, remember that above all, it is my project, and the community that works on it's project, and you have the responsibility to continue to honor the love that we all put into this project. Make us proud!
