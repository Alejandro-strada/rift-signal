# Production log

## Delivered
- Original single-player Kestrel Station mission, three waves and 12 Wardens. Two relay checkpoints followed by extraction. Three difficulties, retry, restart, HUD, radar, settings, synthesized audio and desktop, touch and controller input.
- Original Blender assets exported using background Blender 5.3.1 when the live MCP connection was unavailable. Original ImageGen title art. Procedural station and custom collision model. WebGL 2 selected for the tested client.
- Separate implementation roles coordinated across the simulation, environment and asset files. Review led to fixes for Escape handling, hybrid mouse input, stored settings validation, touch overlap, reticle contrast, reload clipping, glazing, shot warnings, impact animation and fragment matrices.
- GitHub Pages serves the verified static bundle from gh-pages. Public URL https://alejandro-strada.github.io/rift-signal/. GitHub Actions verified the integrated source. No external backend.

## Verification
- Nine Vitest tests passed. TypeScript, production build and dependency audit passed. Chromium, Firefox and WebKit pilot runs finished extraction with 12 kills. Pilot times were 30.73, 26.94 and 27.37 simulation seconds respectively. This is scripted aiming, not a typical player duration.
- Five live browser smoke configurations passed. Chrome device simulations passed. Visual comparisons of fresh Chrome captures with release references passed. The local High preset measured 60.1 fps at 1080p with a 16.7 ms p95 interval. See PERFORMANCE.md and TESTING.md for methodology.
- Independent visual review scored effects 8/10 and overall polish 7.5/10. Full results in VISUAL_REVIEW.md. Synthetic offline audio measurement for a 120 second combat mix was −19.2 LUFS and −3.3 dBFS peak. Listening quality remains unverified.

## Remaining work
The 8/10 visual target is still open for materials, textures, animation and overall polish. The supporting hand is rigid, some facades repeat, and debris has limited shape variety. Future art work should separate the glove rig and add localized wear. No additional maps planned until these checks improve. Native Safari automation was disabled. Physical phones, gamepads, Edge, Opera and sustained GPU performance need device testing. No WebGPU path is enabled. No known blocking mission bug remains in the tested configurations.

## Overhaul development branch (not deployed)
- Phases 0–4 implemented in separate commits on `feat/bo2-overhaul`; main and live Pages unchanged. See [overhaul QA](QA_OVERHAUL.md) for the test results, browser and mobile checks, visual review, original procedural audio validation and performance measurements.
- New mission includes 20 drones and two 16-second relay defenses. All 20 unit tests passed; Chromium, Firefox and WebKit completed the actual scripted development mission with 20 defeats, and five production preview smoke configurations passed. The quality target is a polished original browser game; photorealism, physical-device testing and wider-release deployment remain open.
