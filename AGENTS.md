# ArenaSwap

ArenaSwap is a comprehensive suite of tools for watching sports online. It makes sure you are always watching the most exciting game available to you, using the subscriptions you already have. Its centerpiece is a browser extension for Chrome, Firefox and Edge. This repo also contains a website in 12 languages, and PowerScore, the excitement algorithm behind every switch, published to npm.

ArenaSwap operates under the mentality that it is always right. Users shape its decisions through settings, and nothing in the product lets them overrule a switch in the moment.

## How We Work

You own your work from start to finish. Read the code, decide how to build the change, refactor what it depends on, write the tests, and fix what you break. The codebase is the best guide to its own conventions, so follow what you find there.

Stop and ask before you make a product decision:

- a kind of visual element the design system doesn't already use
- a new setting, or a change to what an existing one does
- a new dependency
- anything that leaves the repository: a store submission, an npm publish, a push to `mega`

While you work, run only the tasks your change affects. Before you open a pull request, run `npm run verify:affected`, the verification command for every package your branch changes and every package that depends on one. CI runs the full command on every pull request.

## Rules

`.github/CONTRIBUTING.md` is binding. Read it before your first change.

- **Never name our data provider** in anything a person reads. Say "our sources", or "our spies" where a joke fits.
- **The design system wins.** Build from `packages/ui` and the patterns already in the popup and the site. Don't introduce pills, chips, tags, eyebrows, status indicators, marquees or numbered 01/02/03 sections unless the design system already uses one in that spot.
- **Every user-facing string ships in all 12 locales** in the same change. Don't guess what the translations are. Leave them to the subagent.
- **Every change gets a `CHANGELOG.md` entry.** The rule for writing one is at the top of that file.

## Where to Look

- `.agents/VOICE.md`: how ArenaSwap sounds. Read it before you write any copy.
- `.agents/skills/`: playbooks for recurring jobs, such as cutting a release or driving Cypress.
- `.agents/agents/`: the team. When a job belongs to a specialist, hand it to them.
  - `product-specialist`: what a feature is, and whether we should build it
  - `ui-designer`: how it looks and moves
  - `extension-platform-engineer`: the extension runtime and the three browsers
  - `powerscore-scientist`: the algorithm and its calibration
  - `sports-analyst-consultant`: the rules of every sport, and what the feed really means
  - `content-writer`: every word a person reads
  - `i18n-polyglot-translator`: those words in 11 more languages

## Glossary

- **Game:** a trackable sporting event between two teams, with a score and a clock or sequence that runs to an end.
- **PowerScore:** the algorithm that rates how exciting a live game is to watch, from 0 to 100.
- **Signal:** one of the core inputs that make up a raw PowerScore.
- **Boost:** a smaller input that raises a PowerScore.
- **Penalty:** a smaller input that lowers a PowerScore.
- **Switch:** ArenaSwap moving the user's tab to a different game.
- **Tab Registry:** the system that takes over and manages the tabs a user assigns to ArenaSwap.
- **Multiview:** split screen, for when two or more games are exciting at once.
- **Standby Stream:** a backup stream, such as a highlight show, for when no game is exciting.
