---
name: popup-height-budget
description: Measured vertical budget of a 320x560 tour step; two full LiveGameCards don't fit with the stepper, title and buttons
metadata:
  type: reference
---

Measured 2026-12-07 in Cypress at 320x560: a tour step's chrome (container padding 24 + FlowStepper `pt-5 pb-3` 43.7 + title 36 + button row 36.5) is about 140 px. A real `LiveGameCard` is 166.5 px tall. Two cards plus chrome leave about 85 px, which isn't enough for a caption and anything between the cards.

The rivers and boosts steps answer this by zooming stage cards to 0.8 (`$stage-card-zoom` in `_walkthroughPowerScore.scss`, which makes each card 132.5 px), giving the gap between the cards a flexible height, and sizing the caption block to its tallest caption with hidden copies of every caption. Docs demos already use `zoom` (1.3) as precedent.

When an overflow appears, the popup grows a 15 px scrollbar and the content width drops from 296 to 281 px. Wrapping then gets worse, so one overflow causes more.

`assertContained` treats any bleed into the container's padding as an escape unless the element is listed in `bleeds`.

Related: [[feedback_verify_ui_by_measuring]]
