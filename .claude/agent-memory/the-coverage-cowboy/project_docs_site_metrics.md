---
name: project-docs-site-metrics
description: Line coverage is a weak signal for apps/docs (a static Astro site); the metrics that actually mean something there
metadata:
  type: project
---

`apps/docs` is a few hundred static HTML pages (475 in a local `dist` on 2026-12-06, 12 locales) plus a handful of React islands (`client:load`, `client:visible` or `client:only` in `.astro` files). Only the islands and two `.astro` inline scripts ever execute in a browser, so an istanbul line-coverage number describes a small slice of a workspace whose real product is markup. Page and island counts drift: re-count rather than quote them.

**Why:** measured 2026-09-21, the instrumented client bundle was 494 lines total. Everything in `src/i18n/ui.ts`, `src/lib/`, the layouts and every `.astro` frontmatter runs at build time and reaches no browser. Components rendered without a `client:` directive never appear in the report at all, even though they are on live pages.

**How to apply:** report line coverage as context, never as the headline. The metrics that tell you whether this site works are: pages reachable, locales at page parity, internal links resolving, sitemap membership (missing, unreachable, not canonical), `<html lang>` correctness, islands hydrating, and no raw dotted translation key rendered as visible text. `apps/docs/cypress/siteCrawl.ts` (`crawlSite`) computes those over the built output without a browser; `apps/docs/cypress/e2e/siteIntegrity.cy.ts` asserts on them.

Related: [[project-docs-coverage-harness]]
