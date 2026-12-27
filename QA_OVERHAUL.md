# Original overhaul verification

Branch: `feat/bo2-overhaul`, feature integration `d2142ba`. The pre-overhaul main remains `6d128d8`; no remote or public deployment changed.

## Phase evidence

| Phase | Commit | Changes and verification |
|---|---|---|
| 0 | `930aaef` | Graphify existing 116-node graph, RTK, Context7 Three.js APIs, dedicated branch and plan. |
| 1 | `3109f5f` | `sim`, `types`, `view`, `view-motion`, HUD and main: 185 ms ADS, virtual camera movement, sprint/dive and reload interruption, critical and defeat confirmation. Isolated committed snapshot: 16 unit tests and build passed. Chrome actual rendered pilot verified hip/ADS/sprint/dive/hit. |
| 2 | `6b00e2a` | HUD, CSS, HTML and main: amber/cyan radar, objective/health/ammo hierarchy, temporary fire contacts, direction-of-damage arc and vignette. Isolated committed snapshot: 16 unit tests and build passed. |
| 3 | `934d16b` | `world`/`view`: weathered ground/cladding, depth and light, pooled tracers/smoke and local emissive halos. Isolated committed snapshot: 16 unit tests and build passed. Full-screen bloom intentionally omitted to avoid an extra render pass. |
| 4 | `d2142ba` | Simulation, types, view, HUD, controls, synthesized audio: two 16-second relay restoration events, Scout and Heavy variants, 5-defeat charged EMP ability, visual and audio effects. Updated mission pilot and 20 tests. |

## Full integration checks
- `npm test`: 20/20 tests in two suites; `npm run build`: TypeScript + Vite passed. Runtime dependency audit reported 0 vulnerabilities; `git diff --check` passed. Vite retains an advisory for a ~692 kB minified JS chunk (182 kB gzip); full distribution is about 2.1 MB. No configured coverage or lint threshold was assumed.
- Production preview: `tools/smoke.mjs` passed Chromium 161, Firefox 162, WebKit 27.2, installed Chrome 159, and WebKit touch configuration. `tools/devices.mjs` passed simulated standard controller, compatibility failure and preference recovery. Playwright MCP actually opened the local production menu and started the mission with zero console errors (before the final compact touch CSS adjustment; the final build was subsequently tested in the production smoke suite).
- `tools/mission.mjs`: actual browser-rendered development pilot supplied ordinary actions only; each engine completed two relay repairs, two reinforcement waves per repair, activated the pulse in both defenses, and reached extraction with 20 defeated virtual targets and no errors. Simulation times: Chromium 62.47 s, Firefox 58.66 s, WebKit 58.67 s. These are scripted times, not human playtest scores.
- `tools/overhaul.mjs`: actual Chrome play verified ADS reticle disappearance, sprint/dive state and visible hit/critical/defeat state. Real screenshots in `test-results/overhaul/final/`. Captures also include first-person aim, damage, smoke/tracers, relays, pulse and mission result. No photos or screenshots from another franchise were used.
- Independent visual review identified overlapping controls on 320×568 in an intermediate build; fixed the layout. WebKit touch bounding-box audit then found zero intersections between action controls, joystick, health and ammo cards on 320×568, 390×844, 844×390, 568×320. Actual touch pulse and jump/pause checks passed. Desktop Q and simulated controller LB verified.
- Procedural audio: Chrome OfflineAudioContext test, 12 s stereo at 48 kHz, 99 simulated active effect requests plus assorted cues: peak 0.583 (−4.68 dBFS), RMS 0.112, no nonfinite samples. Original score RMS rose 0.0283→0.0505 in extraction; 80 simultaneous requests capped at 24 active voices. Live context suspend/resume verified. No subjective headphone listening test.
- The old visual reference is preserved; original spawn reference differs intentionally because the world and UI changed. The new reference is a reviewed actual Chrome capture, not a synthetic illustration. Repeat the comparison after a fresh smoke capture.

## Limits
This is an original stylized indie browser FPS, not a reproduction or claim of AAA visual parity. The critic identified further scope for less repeated architecture, richer prop/material detail and stronger distant silhouettes. Physical phones, controllers/native Safari, other operating systems and sustained device performance remain unverified. The game requires WebGL 2. 60 fps is a target conditional on hardware and setting; local benchmark results below are short samples.

Existing installed tools used: Graphify, RTK, Context7 MCP, Playwright MCP, game/Three.js/UI skill families and available ECC verification/e2e guidance. The requested named ECC `git-workflow`, `team-agent-orchestration`, `parallel-execution-optimizer`, `browser-qa`, `benchmark-optimization-loop` and `delivery-gate` were not present at the discovered installed skill location; equivalent branch, parallel role, browser tests and measured quality gates were applied without asserting those exact skills ran.

## Performance and repeat visual reference
- Chrome 159 installed on the Apple M4 Pro with ANGLE Metal. `FPS_GATE=55 node tools/profile.mjs`: Low 60.13, Medium 60.07, High 60.06, Ultra 60.13, Auto 60.09 fps; p95 16.7–16.8 ms. Six-second spawn-combat samples, not a sustained or cross-device guarantee.
- Old spawn composition differed by 15.44 mean RGB units (intentional HUD/material change). After separate visual inspection, preserved the old reference and added the new actual Chrome capture. A separate fresh Chrome smoke run passed comparison, home 2.68 and overhaul spawn 3.71 (threshold <10).
- Reviewed gameplay captures: [ADS and confirmation](docs/overhaul/ads.webp), [directional damage (Phase 2)](docs/overhaul/damage.webp), [relay/EMP gameplay](docs/overhaul/pulse.webp), [corrected 320px portrait](docs/overhaul/touch-320.webp), [complete extraction](docs/overhaul/extraction.webp).
- `tools/restart-memory.mjs`: six rounds of actual Chrome gameplay and restart. Development-only renderer counters stayed exactly 75 geometries, 27 textures, 87 distinct materials and 30 shader programs in every sample. Production bundle bytes retained the same content hash after adding dev-only metrics. This detects accumulation across the tested repeat flow, not every possible GPU/heap leak.
