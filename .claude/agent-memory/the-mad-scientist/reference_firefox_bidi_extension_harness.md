---
name: reference-firefox-bidi-extension-harness
description: How to drive the real ArenaSwap Firefox build over WebDriver BiDi with no geckodriver/web-ext, plus Firefox media/WebRTC/DRM (Widevine, captureTab, window z-order) facts measured in the #270 Multiview spikes (2026-12-28)
metadata:
  type: reference
---

Harness (Firefox 162, the repo's `ws` package, scripts kept in `temporary/firefox-multiview/` as bidi.mjs/exp5.mjs if they still exist):
- `firefox --remote-debugging-port N -profile <tmp> -no-remote -headless`, ws to `ws://127.0.0.1:N/session`, `session.new`, then `webExtension.install {type:'path'}` loads an unsigned temporary add-on.
- Pin the moz-extension UUID with the user.js pref `extensions.webextensions.uuids` = `{"<gecko id>":"<uuid>"}`.
- BiDi refuses `browsingContext.navigate` to moz-extension:// URLs. Have the extension open its own tab, or open one from chrome scope with `gBrowser.addTab(url, {triggeringPrincipal: system})`.
- Touching extension pages needs env `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1`. Then `script.evaluate` and `captureScreenshot` work on them, but `activate`/`setViewport` refuse them ("privileged scope").
- `getTree({'moz:scope':'chrome'})` gives a chrome context. From there `ExtensionPermissions.add(id, {origins:['<all_urls>'],permissions:[]}, policy.extension)` grants an optional permission, standing in for the user's Allow click. `tab.soundPlaying` reads the speaker indicator.

Firefox facts, all measured:
- XFO and frame-ancestors ARE enforced for iframes in moz-extension pages.
- `mozCaptureStream` throws NotSupportedError as soon as MediaKeys are attached (any EME, ClearKey included).
- A video that started playing in a hidden tab has its decoding suspended, and a capture of it sends no picture until a seek (`currentTime = currentTime`).
- Background tabs never foregrounded don't autoplay.
- Firefox never lights the tab speaker for WebRTC-received audio. To prove which element is audible, measure it with MediaElementSource → AnalyserNode.
- Loopback WebRTC needs no prefs. Set `degradationPreference:'maintain-resolution'` or boxes drop to 320x180 under load.

DRM facts (2026-12-28, temporary/firefox-multiview-drm/):
- Widevine without a download: Google's CDM sits in `~/Library/Caches/com.spotify.client/WidevineCdm/<ver>`; copy manifest.json + mac_arm64 dylib + .sig to `<profile>/gmp-widevinecdm/<ver>/`, set `media.gmp-widevinecdm.{version,visible,enabled,abi=aarch64-gcc3}`. Shaka Angel One + `cwip-shaka-proxy.appspot.com/no_auth` plays. Never touch the user's own Firefox profile (auto mode blocks it).
- ffmpeg cenc only plays in Firefox as ONE fragment (`-frag_duration 100000000`); multi-fragment senc counts accumulate.
- `tabs.captureTab` shows Widevine + ClearKey frames; canvas/captureStream/OS screencapture don't. Hidden tabs freeze ~10 s after hiding; a tab selected in its own window stays live, even covered. Native fullscreen = another Space = hidden.
- macOS: `windows.update({focused:true})` does NOT raise a window; only a newly created window lands on top. Check z-order with CGWindowListCopyWindowInfo via JXA (zorder.js), and check the screen isn't locked before trusting screencapture.

**Why:** buying these again costs a whole spike's worth of failed runs.
**How to apply:** start any Firefox real-browser verification from this recipe.

Related: [[feedback-mad-scientist-traps]]
