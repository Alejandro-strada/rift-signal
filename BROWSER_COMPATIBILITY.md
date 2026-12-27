# Browser compatibility
Test host: macOS, Apple M4 Pro, 24 GB. WebGL 2 required. System audio, storage, gamepad access and pointer lock can depend on browser settings. Relative static asset paths support subdirectory hosting.

| Client | Evidence |
|---|---|
| Playwright Chromium 161.0.8219.4 | Launch, desktop controls, settings, pause and restart. Development pilot completed all three stages. |
| Google Chrome 159.0.8154.113 | Installed browser via Playwright. Production preview smoke, visual review and GPU-backed performance samples. |
| Playwright Firefox 162.0.1 | Production preview smoke and development pilot victory. Temporary profile home used. |
| Playwright WebKit 27.2 | Production preview smoke and development pilot victory. |
| WebKit touch emulation | 844 × 390 preview, controls, jump tap, pause, settings and restart. Additional layout checks in Chrome emulation. |
| Native Safari, Edge, Opera, Android, iOS, Windows, Linux | Unverified. Engine tests cannot certify these clients. |
| Physical controllers | Unverified. Standard mapping implemented. |

The client shows a compatibility dialog when WebGL 2 is unavailable. Touch defaults to a lighter preset. Use landscape mode. Pointer lock requires a user gesture. A subsequent click can recapture the pointer after a browser-imposed cooldown.

GitHub Pages smoke checks passed in all five tested configurations. Chrome also passed an injected standard controller test for start, movement, camera, fire and pause plus malformed settings recovery and a simulated missing WebGL 2 context. Native Safari WebDriver rejected session creation because remote automation was disabled. No security preferences were changed.

## Overhaul branch
The local production preview passes Chromium, installed Chrome, Firefox, WebKit and emulated WebKit touch smoke checks. Actual scripted full mission completed on Chromium, Firefox and WebKit with 20 drones defeated. Compact touch HUD was checked at 320×568, 390×844, 844×390 and 568×320 after correcting overlaps. No additional native devices were verified. See [QA_OVERHAUL.md](QA_OVERHAUL.md).
