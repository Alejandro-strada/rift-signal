# Verification
Install dependencies with npm ci. Install browser engines with npx playwright install chromium firefox webkit.

1. npm test exercises movement, jump, cover, occlusion, hit ordering, reload, incoming damage, recovery, dodge, checkpoints and a full mission.
2. npm run build typechecks and bundles the production client. npm run preview serves it on port 4173.
3. Run node tools/smoke.mjs with each argument chromium, firefox, webkit, chrome and touch. Chrome requires a local installation. URL can override the preview address. Tests exercise the menu, settings persistence, HUD, pause, graphics changes, restart, errors, and desktop movement and firing. Touch uses a WebKit viewport and taps. Captures go under test-results.
4. Run npm run dev on port 5173. In another shell run node tools/mission.mjs chromium. Replace the engine with firefox or webkit for other runs. The pilot supplies movement, camera and actions through a development-only interface. It must defeat all 12 targets, reach both consoles and finish extraction. Set MISSION_DIR to an existing directory for screenshots, otherwise they go to temporary storage.
5. Run node tools/profile.mjs against preview without simultaneous browser tests. See PERFORMANCE.md. Compare matching screenshots using VISUAL_REVIEW.md. Timings and visual scores require human review.

The GitHub workflow performs clean installation, unit tests, type checking, production build and runtime dependency audit. Browser suites are local. Headless automation does not establish physical controller feel, audio quality or mobile hardware performance.

Run node tools/devices.mjs for synthetic controller, storage and WebGL failure scenarios. After a fresh Chrome smoke run, node tools/regression.mjs compares the title and spawn with compact reference captures from the deployed build. The threshold is a mean absolute RGB channel error below 10 on a 96 × 60 grid. This catches broad composition changes and blank frames. Review small details separately. Set FPS_GATE=55 on the reference machine to make the profile command fail below 55 fps or above 33.4 ms p95.
