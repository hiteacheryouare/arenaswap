---
name: real-site-testing-traps
description: Testing Firefox Multiview on real public streaming sites under WebDriver BiDi - YouTube kills playback, locked screen, Widevine fetch, demo-mode churn, which sites work
metadata:
  type: project
---

Learned 2026-12-29 while testing PR #327 (Firefox Multiview) on real sites with the BiDi harness in temporary/firefox-multiview/exp-realsites.mjs.

- **YouTube stops playback in a WebDriver-driven Firefox** after about 20-110 s ("Something went wrong. Refresh or try again later."; video `waiting` then `emptied`, readyState 0). It happens with no extension involvement too (control run: 2 of 3 hidden YouTube lives died). It hits YouTube embeds too (Al Jazeera's live page). VODs often fail at load. Don't read it as a relay bug, and don't hide `navigator.webdriver` (auto mode denied it as bot evasion).
- **Mac screen locked → `screencapture -l` fails** ("could not create image from window"). Fall back to BiDi `browsingContext.captureScreenshot` per tab. It even shows Widevine video.
- **Widevine in a throwaway profile:** chrome-scope `GMPInstallManager.simpleCheckAndInstall()` makes Firefox fetch its own CDM (4.10.3112.0). Real public DRM pages that play with no account: reference.dashif.org dash.js Widevine sample, NBC News NOW (/now → /watch), ABC News Live (abcnews.com/Live, not abcnews.go.com).
- **Cross-origin iframe player that works:** Dailymotion watch pages (player in geo.dailymotion.com). Needs a play click.
- **Demo mode churns the lineup on a ~30 s cycle**, so a game can join right at 30 s and make protected-tiling look like the 30 s no-picture fallback. Log the lineup every second before blaming a timer.
- **`scripting.executeScript({allFrames})` hung for good twice** right after a play click on Dailymotion (ad frames spawning). That's why relayLinks races inject against `relayInjectTimeoutMs`. Always race harness evaluates against a timeout.

**How to apply:** Pick non-YouTube or short-lived YouTube sources for long relay runs, keep a no-extension control run handy, and treat YouTube deaths as environment noise. Related: [[firefox-window-tiling]], [[browser-restart-traps]].
