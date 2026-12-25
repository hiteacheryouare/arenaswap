---
name: reference-turbo-inputs-gotchas
description: Turbo 2.11 facts verified here - explicit input globs ignore .gitignore, script-less tasks still hash, and how to prove cache isolation cheaply
metadata:
  type: reference
---

- Explicit `inputs` globs (`$TURBO_ROOT$/apps/**/*.ts`) do NOT honor `.gitignore`: they hashed `node_modules`, `dist`, `.output`, `.wxt`, `.astro`. Negate them explicitly (see `packages/ui/turbo.json`, which negates `node_modules`, `dist`, `coverage`, `docs`, `temporary` and dot-folders). `$TURBO_DEFAULT$` does honor it.
- A package with no `build` script still gets a `<NONEXISTENT>` build task whose hash covers its files, and dependents' `^build` hash includes it. So `packages/ui` edits reach extension tests.
- Package `turbo.json` files can define brand-new tasks, not just override root ones.
- Proving isolation without running anything: `turbo run <tasks> --dry=json` before and after appending one byte to a file, then diff task hashes. Cache status is useless in the shared checkout because other sessions keep committing.
- A cached green is a real green (inputs audited 2026-12-24). `--force` reruns only roll the dice again on a timing flake, so force the one suspect task, never the whole command.

Related: [[project-turbo-test-groups]], [[project-docs-coverage-harness]]
