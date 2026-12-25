# Contributing to ArenaSwap

These guidelines govern every contribution to the ArenaSwap repository, whether written by a person, by an AI agent, or by both. They are mandatory. A contribution that does not comply with them will not be merged.

## 1. The Repository

The repository is a monorepo containing:

- `apps/extension`: the ArenaSwap browser extension for Chrome, Firefox and Edge
- `apps/docs`: the ArenaSwap website, in 12 locales
- `apps/film`: the advertising films, rendered from the shipped popup
- `packages/core`: the extension engine
- `packages/sideline`: the data layer
- `packages/ui`: components and styles shared by the extension and the website
- `packages/chromatic`: the color science shared by the extension and the website
- `packages/powerscore`: the PowerScore algorithm, published to npm as `powerscore`
- `packages/powerscore-tools`: the PowerScore calibration harness

## 2. Governance

ArenaSwap is owned by Lattice & Company.

Ryan Mullin serves as Lead Developer and is vested with sole and final authority over the project's product direction, technical decisions, releases and contributor access. This authority is not subject to vote, consensus or appeal, except as the Lead Developer may permit.

Contributing to the repository confers no governance rights.

## 3. Branches and Releases

The repository follows git flow:

- `mega` is the production branch. Pushing to it redeploys the website.
- `dev` is the integration branch.

All pull requests shall target `dev`. Direct commits and merges into `mega` are prohibited.

`dev` is promoted to `mega` only by the Lead Developer or a person the Lead Developer has designated, and only when the full verification command passes, the pre-release QA checklist in the `arenaswap-release` skill has been completed by hand, and no regression in behavior, performance or architecture is known.

If `mega` is compromised, the offending change shall be reverted immediately, corrected on `dev`, re-verified and promoted again. Hotfix authority rests with the Lead Developer.

## 4. Development Environment

Contributors should use the latest release of Node.js wherever possible. The supported range is declared in the `engines` field of the root `package.json`.

ArenaSwap is a pure Node.js and npm project. Contributors may use another package manager or runtime, such as pnpm, Yarn or Bun, provided that no lockfile, configuration file or other artifact of that tool is committed to the repository. `package-lock.json` is the only lockfile.

```bash
npm install
npm run dev
```

Load `apps/extension/.output/chrome-mv3-dev/` as an unpacked extension.

## 5. Verification

Every pull request shall pass the full verification command, which CI runs on every pull request:

```bash
npm run lint typecheck test test:e2e build build:edge build:firefox zip zip:edge zip:firefox
```

Before opening a pull request, contributors shall run its affected subset from the repository root:

```bash
npm run verify:affected
```

It runs the same tasks for every package changed since `origin/dev`, committed or not, and for every package that depends on one. It leaves out the zips, which rebuild what the builds already built; CI zips every browser. Fetch `dev` first, or an old `origin/dev` selects more packages than the change needs.

During development, contributors may run only the tasks their change affects.

## 6. Code Standards

The linter enforces the code style, including arrow functions only, camelCase file names, single quotes, semicolons, interfaces over type aliases and the comment policy. `npm run lint` is the authority on style, and its rules shall not be disabled to land a change.

The following standards are not enforced by tooling and are equally binding:

- The extension, the website and `packages/ui` are styled with Bootstrap and SCSS. Tailwind, alternative CSS frameworks and external UI libraries are prohibited.
- Shared components belong in `packages/ui`. No other component library shall be created.
- Every surface shall support light and dark themes.
- Motion shall use the shared tokens in `packages/ui` and shall respect reduced motion.
- Business logic belongs outside components wherever practical.

## 7. Scope of Changes

A change shall contain only what its stated purpose requires. Refactors that the change depends on are in scope. Unrelated cleanup, speculative abstractions, and features built for anticipated rather than present needs are not; such work belongs in a separate pull request or issue. Contributors shall not build what is not yet needed.

## 8. Internationalization

The extension and the website ship in 12 locales: de, en, es, fil, fr, it, ja, ko, pt_BR, pt_PT, zh_CN and zh_TW.

- Every user-facing string shall go through the localization system. Hard-coded copy is prohibited.
- A new or changed string shall be updated in all 12 locales in the same pull request.

## 9. Dependencies

Dependencies shall be local to the project, declared in a `package.json`, and removable by deleting `node_modules`. CDN imports, URL-based imports and reliance on globally installed tools are prohibited.

A new dependency requires the Lead Developer's approval. Mature, well-maintained packages are preferred over new or niche ones.

## 10. Testing

- Unit tests use Jest, through `@swc/jest`.
- Component and end-to-end tests use Cypress, organized in one folder per feature area. `test:specGroups` reports what a new folder must register.
- No other test framework shall be introduced. `scripts/oxlint/` is the one exception: its tests check the custom lint rules with oxlint's `RuleTester`, and the SCSS and Astro file names oxlint cannot read, on Node's built-in `node:test` runner.
- Coverage is reported, never enforced by a threshold. A test that fails because the code under test is wrong stays failing until the code is fixed; it shall not be skipped or weakened.

Behavior that depends on live games shall also be tested by hand against live games before release.

## 11. Pull Requests

Every pull request shall:

- target `dev`
- pass the full verification command in CI, and `npm run verify:affected` before it is opened
- add an entry to `CHANGELOG.md`, following the rule at the top of that file
- update all 12 locales for any user-facing string
- include screenshots of any visible change, uploaded with `scripts/prAssets.sh` and never committed to the branch

The Lead Developer may close any pull request without merging it.

## 12. Commits

- Titles are short, plain English sentences. Conventional-commit prefixes such as `feat:` are not used. Emoji and GIFs are permitted, if not encouraged.
- A body is required whenever the reason for a change is not evident from the diff. It explains why, and references the issues and pull requests involved. It does not list the files changed.

## 13. The PowerScore Package

`powerscore` is a public package, and its exported API is a contract with the people who depend on it.

- Releases shall follow semantic versioning.
- A breaking change to the exported API requires a new major version and a "Migrating from" section in the package README.
- The workspace package shall never be replaced by, or "upgraded" to, the published one.

## 14. AI-Assisted Contributions

Contributions written with the help of an AI agent are welcome under the following conditions:

- The person who opens a pull request, issue or comment is accountable for every line of it, whoever or whatever wrote it.
- Agents are bound by these guidelines and by `AGENTS.md`.
- Pull requests, issues and comments written with an agent shall open with this note:

  ```md
  > [!NOTE]
  > This content was created by an AI agent acting on behalf of <your name>.
  ```

  The `robotic` label is applied automatically to anything that carries it.
- Bulk or unreviewed agent-generated pull requests are prohibited.

## 15. Prohibited Contributions

The following will be rejected:

- overengineering, magic abstractions and dependency creep
- additional test frameworks, external UI libraries or alternative CSS frameworks
- untranslated, hard-coded copy
- changes that break light or dark mode
- direct changes to `mega`

Repeated violations may result in the removal of repository access.

## 16. Final Authority

Lattice & Company and the Lead Developer reserve full discretion over branch protection, merge approval, release timing, contributor access and these guidelines, which may be amended at any time.

Participation in this repository constitutes acceptance of these guidelines and of the [Code of Conduct](CODE_OF_CONDUCT.md).
