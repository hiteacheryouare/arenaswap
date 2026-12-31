---
name: translated-docs-traps
description: translated docs keep English anchors, mix LF and CRLF, and paid-TV wording per locale (3.1, 2026-12-31)
metadata:
  type: project
---
- In translated docs, `](#anchor)` links keep the English slug even though the heading is translated; `apps/docs/tests/translations.test.ts` requires identical link targets.
- Files under `apps/docs/src/content/docs/<locale>/` mix LF and CRLF. Detect per file before a scripted rewrite.
- "Paid TV": de Bezahlfernsehen, es TV de paga, fr télé payante, it TV a pagamento, ja 有料テレビ, ko 유료 TV, pt TV paga, zh 付费电视/付費電視, fil paid TV. "Tiled windows": gekachelte Fenster, en mosaico, en mosaïque, finestre affiancate.

**Why:** each cost a failed run or a re-derivation during the 3.1 copy pass.
**How to apply:** next docs, privacy or store-listing translation that touches Multiview.
