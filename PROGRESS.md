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

## Phase 1 reference audit on feat/bo2-overhaul

Baseline 25731ae already includes the later mission work. Graphify's render graph and source inspection identify main.frame as the input and fixed-step coordinator, sim as the collision, drone and mission owner, map as the source for two relays and extraction, view and models as the world and weapon renderers, and hud and audio as feedback consumers. The pass covered the original weapon mesh and camera pose first, then line-of-sight targeting and HUD readability, then browser regression checks.

- [Round 1](docs/phase1-audit/round1.md) and [Round 2](docs/phase1-audit/round2.md) were rejected. [Round 3](docs/phase1-audit/round3.md) was rejected at the three-round cap. Each report pairs live Playwright MCP frames with supplied reference identifiers. Reference images are kept outside the repository.
- Rebuilt the VX-24 hood, glove, receiver and capacitor display in the original Blender generator. Updated hip and sight transforms, added alternating lateral recoil and a projected ADS diamond using simulation cover checks. Addressed HUD blockers with a square radar, integrated heading, translucent telemetry and objective clearance.
- npm test passed 22 tests. npm run build passed with the bundle size warning. Chrome smoke and the gameplay regression passed, including sprint, dive, hit, critical and kill feedback. Round 3 measured 60.00 FPS over three seconds at 1440 × 810, p95 16.8 ms, zero console errors. Four restarts stayed at 75 geometries, 27 textures, 87 materials and 30 programs. Longer sessions and physical devices remain unverified.
- Open blocker: [hipfire_round3.png](docs/phase1-audit/hipfire_round3.png) versus AN-94 (418f53db) still shows a narrow rear profile and insufficient wrist and thumb definition. See the final report for minor rail, lock and equipment differences. Further phases await approval. Cargo and Quadrotor references are missing for later audits. No release or deployment.

## Phase 1 extension — Round 4

The user authorized up to three additional rounds. The independent referee [approved Round 4](docs/phase1-audit/round4.md), ending the loop at its first approval. No Phase 2 work or deployment was started in this extension.

- [Hip fire](docs/phase1-audit/hipfire_round4.png) versus AN-94 (418f53db). The updated hip translation, pitch and yaw put the muzzle near 54% across and 51% down. A broader tapered receiver reaches about 85% across. The modeled thumb, palm, wrist binding and shooting hand resolve the previous grip and gap blocker.
- [ADS](docs/phase1-audit/ads_round4.png) versus M27 Reflex (c12a6eb6). The unchanged ADS transform keeps the thin optic centered. A small front cap remains visible at the lower edge. [Lock](docs/phase1-audit/lock_round4.png) versus Type 25 (466b3e21) shows the reinforced diamond stroke.
- npm test passed all 22 tests. npm run build passed with a chunk size warning. Chrome smoke and camera, sprint, dive, hit, critical and kill regressions passed on port 5191. The Playwright MCP sample at 1440 × 810 measured 60.00 FPS and 16.7 ms p95 with zero console errors. Four restarts held 77 geometries, 27 textures, 89 materials and 30 programs. This short run does not establish sustained performance on other devices.

## Infantry replacement

All mission waves now use human patrols, scouts and heavy infantry. Original procedural uniforms, articulated legs, movement-driven strides, shoulder-fired weapons, flinch and fall animations replace the flying units. Ground navigation accounts for crates. The three approximate hit volumes use eye height as an anchor. Helmet hits trigger critical feedback and preserve the original difficulty-based hit counts. The EMP still interrupts equipped soldiers. The legacy aircraft remain in the static title illustration only. Phase 2 remains paused.

- Live Playwright evidence at 1440 × 810 includes [patrol](docs/infantry/patrol.png), [approach](docs/infantry/approach.png), [ADS and damage](docs/infantry/aim.png) and [Chromium extraction](docs/infantry/extraction.png). The scripted Chromium mission finished both 16-second defenses, all 20 opponents and extraction in 63.73 simulation seconds without browser errors.
- npm test passed 24 tests including low-cover movement and body-zone regression cases. Production build passed with the existing chunk warning. Chrome smoke, sprint, dive and hit feedback checks passed. Six restart samples held 74 geometries, 26 textures, 71 materials and 30 programs. Short combat samples measured 56.6 FPS during concurrent mission testing and 60.2 FPS in isolation. No sustained frame-rate guarantee.
- Hit zones approximate the animated silhouette. Physical devices and other browser engines were not retested for this change.

## Phase 2 — Infantry HUD

[Round 1 rejected](docs/phase2-audit/round1.md). [Round 2 approved](docs/phase2-audit/round2.md). The second report pairs the supplied AN-94, Target Finder and Celerium references with live captures. Improvements include a projected decimal distance marker, close-range radar label separation, compass ticks, an outlined contact, a compact unlimited-reserve readout, and five EMP charge segments with a grenade icon. The icon activates the existing pulse mechanic through the existing controls.

All 24 tests and production build passed with a chunk size warning. Chrome gameplay, controller and compatibility checks passed. Seven simulated touch sizes from 320 × 568 to 1024 × 768 had no detected control and panel overlap. The referee measured 60.00 FPS, p95 16.7 ms, zero errors, 4.01 seconds to regeneration, two EMP stuns and stable resource counts across four restarts. This short sample covered the first relay. Actual touch hardware remains unverified.

## Review references

The user supplied Cargo alongside the existing Celerium and Plaza references. Phase 4 now compares only against the user's human-enemy art, replacing the Quadrotor reference. Inspect silhouette, bright optical eye light, warm orange muzzle flash lighting nearby smoke and crisp tracers. The [infantry baseline](docs/phase3-audit/soldier-baseline.md) pairs gameplay with the supplied Mercs and SDC heavy references. Neither still shows live fire. The combat effects remain separate gameplay checks for the Phase 4 review.

## Phase 3 — Playable lighting preview

The station has a dusk sky, cool fill, distance haze, worn concrete slabs, drainage slots, hazard paint, revised metal and glass response, cyan edges and amber lane lighting. Covered relay bays use static light spill and one active objective light. Hostile shots use a pooled point light and local halo with smoke tint and a short tracer. Reduced motion suppresses flash lighting. No collision or mission layout changes.

Technical evidence only, with no visual acceptance claim. Playwright MCP captured [patrol](docs/phase3-preview/patrol.png), [approach](docs/phase3-preview/approach.png), [aim](docs/phase3-preview/aim.png) and [incoming fire](docs/phase3-preview/fire.png). Chromium completed both defenses and [extraction](docs/phase3-preview/extraction.png) with 20 defeats in 63.76 simulated seconds. See [Relay B](docs/phase3-preview/relay-b.png). All 24 unit tests, production build and Chrome smoke passed. Vite warned about a 701 kB main chunk. Six restarts held 74 geometries, 27 textures, 72 materials and 30 programs. Local six-second Chrome samples at 1920 × 1080 on Apple M4 Pro measured 60.1 FPS for High and Auto with 16.7 and 16.8 ms p95 respectively. Other devices and longer runs remain unverified.

## Phase 3 — Side-by-side review

[Round 1 rejected](docs/phase3-audit/round1.md). The referee flagged the container hardware and wear against Cargo and the unsupported canopy and ungrounded terminal against Celerium. Round 1 measured 60.00 FPS, 16.8 ms p95 and zero browser errors.

In src/world.ts the second pass adds weathered freight enamel, locking bars, latches, hazard plates, roof bracing, terminal controls, contact shadows and a separate floor roughness map. In src/view.ts the perimeter ring is narrower and translucent at the relays. The extraction ring retains full opacity. Gameplay rules and collision bounds are unchanged.

[Round 2 approved](docs/phase3-audit/round2.md). The referee compared [container hardware](docs/phase3-audit/container_round2.png) against Cargo, [bay lighting](docs/phase3-audit/bay_round2.png) against Celerium and [reflections](docs/phase3-audit/reflection_round2.png) against Plaza. Repeating hardware, simpler clouds and angular sparks remain minor differences. At 1440 × 810 the combat sample measured 60.00 FPS, p95 16.8 ms and zero browser errors. Four restarts held 74 geometries, 30 textures, 77 materials and 31 programs. This is a short desktop sample.

All 24 tests, the production build, Chrome smoke and camera, sprint, dive and hit feedback checks passed. Vite warns about the 703.60 kB main chunk. No Phase 4 verdict or publication.

Chromium completed both relay defenses with reinforcements and EMP activation, then [extracted](docs/phase3-audit/extraction.png) with 20 defeats at 64.37 seconds of simulation time and zero browser errors.

## Updated reference assignments

The Phase 3 Round 2 verdict covers the previously supplied Cargo slide (61e0aa20). The requested replacement, Cargo_loadscreen_BOII, supersedes it for future comparisons. The standalone file was unavailable at this update. Hold the revised comparison until supplied or identified. Check gantry hazard stripes, container weathering, background fog and the contrast between the red buoy and dark surroundings alongside the existing Celerium and Plaza checks.

For Phase 4, compare standard and flanking infantry with Eric Chiang's Mercs concept (b7ed9b80) for silhouette, vest layering, weapon scale and matte fabric versus camouflage. Compare armored units with the SDC soldier (5eb7193b) for pauldrons, visored helmet, chest rig readability and a small cyan status accent. Retain the separate live checks for optical light, muzzle flash, illuminated smoke and tracers.

## Phase 3 — Replacement Cargo audit

[Round 3 approved](docs/phase3-audit/round3.md). The new attachment (89d41681) supersedes the earlier slide. The referee compared its inner artwork with fresh Playwright MCP captures alongside Celerium and Plaza. The [container](docs/phase3-audit/container_round3.png) has darker red-orange accents than the buoy in the new Cargo reference. The sample measured 60.00 FPS, p95 16.7 ms and zero browser errors. Resource counts stayed constant across four restarts. All 24 tests and production build passed with the existing chunk-size warning. Phase 4 is authorized.

## Phase 4 — Human infantry and combat effects

[Round 1 rejected](docs/phase4-audit/round1.md). The referee compared the standard and scout against Mercs and the heavy against SDC. Blockers included similar silhouettes, simplified joints and equipment, and a poorly defined rifle grip. The combat sample ran at 60 FPS with 16.8 ms p95 and no browser errors.

The second pass in src/infantry.ts uses a separate shoulder pivot for the two-handed low-ready pose, two-bone legs with planted boot soles, smaller layered armor, asymmetrical kit, radio equipment, fabric grain, camouflage trousers and an illuminated optical lens. The heavy has a visored helmet and a cyan chest indicator. In src/view.ts hostile and player tracers use separate bounded pools. Local muzzle light tints drifting smoke. Reduced motion suppresses the light and smoke and dims tracers. Neither reference portrait depicts live fire, so combat effects are assessed against the written brief. The existing defense waves, EMP, audio and combat rules are unchanged.

[Round 2 rejected](docs/phase4-audit/round2.md). The referee flagged the lowered rifle in [heavy_round2.png](docs/phase4-audit/heavy_round2.png) versus SDC and [scout_round2.png](docs/phase4-audit/scout_round2.png) versus Mercs. The combat sample measured 60 FPS and 16.8 ms p95 with no errors. A separate Chrome mission reached extraction after both defenses with 20 defeats in 60.9 simulated seconds.

The third pass separates the stock, receiver, raised sight, rail and vented fore-end. The support hand has a shaped palm, individual fingertips and a thumb. The visor and rig have brighter edges. Smoke opacity increased after the flash.

[Round 3 approved](docs/phase4-audit/round3.md). [Scout](docs/phase4-audit/scout_round3.png) versus Mercs and [heavy](docs/phase4-audit/heavy_round3.png) versus SDC show the revised lowered grip and raised optic. [Extreme close range](docs/phase4-audit/grip_round3.png) versus Mercs still exposes simpler sleeves and pouches. [Incoming fire](docs/phase4-audit/tracer_round3.png) and [residual smoke](docs/phase4-audit/lowready_round3.png) document the written VFX criteria. The referee measured 60 FPS and 16.8 ms p95 with zero browser errors. Four restarts held 78 geometries, 32 textures, 93 materials and 31 programs. This short sample does not establish long-term performance.

Final checks passed for 24 unit tests, production build, Chrome smoke, camera, sprint, dive, hit, critical and kill feedback. Chrome completed both defenses with reinforcements and EMP, then [extracted](docs/phase4-audit/extraction.png) after 20 defeats at 61.83 simulated seconds. Vite warned about the 712.43 kB main chunk. No Phase 5 review or publication.

## Phase 5 — Full mission and matched production builds

[Independent Round 1 approved](docs/phase5/round1.md). [QA report, screenshots and measurements](docs/phase5/README.md). The comparison uses rebuilt production revisions 6d128d8 and 0e0b785. At 1080p High both measured 60.0 FPS with p95 frame intervals of 16.8 and 16.7 ms respectively. All five presets passed the frame budget. Six restarts had stable resource counts. The samples do not establish sustained mobile performance.

All 24 tests and the build passed. The runtime audit reported zero known vulnerabilities. Chromium, Firefox and WebKit each completed both relay defenses and extraction with 20 defeats. All five smoke configurations passed, as did the controller and fallback checks, seven touch layouts, camera and movement checks, and offline audio stress test. The initial spawn regression failed against a superseded daytime drone scene. After independent review, the new default infantry reference passed a fresh capture at 0.79 mean RGB difference with the same threshold of 10. Both older baselines remain available. Vite's bundle-size advisory and a Three.js rename warning remain. No publishing or push.

## Relay Assault — first courtyard vertical slice

Select Relay Assault to clear three guards and hold Relay A against four standard infantry. Start mission retains the full campaign. The slice uses the VX-24, a separate support arm and magazine, and one infantry class. The eight-joint patrol uses a skinned glTF rig with runtime leg IK, shoulder aim, firing recoil, stagger and collapse. Offline station meshes include the apron, cargo, buildings, relays, dishes and cliffs. [Asset register and rebuilding](ASSETS.md).

Lighting combines an HDR probe, PCF shadows, contact shading, packed concrete AO, fog and ACES. High and Ultra add a quarter-resolution bloom buffer and color grading when reduced motion is off. The concrete uses three mipmapped KTX2 textures. The impact event distinguishes ground dust and grit from metal sparks and ringing. Pooled brass, shot smoke and layered synthesized sounds complement the existing weapon effects.

### Evidence

- All 26 tests passed, including the 24 existing tests. Production build passed with Vite's main chunk advisory (about 800 kB before gzip).
- Chrome on Apple M4 Pro, High, 1920×1080 drawing buffer. The final browser run cleared the courtyard, reached the console, activated the relay, fired an EMP and won with seven defeats. Over 21.25 seconds after the opening capture, requestAnimationFrame averaged 60.00 FPS, p95 16.7 ms and no intervals above 33.4 ms. No browser errors were reported. Repeat against Vite with `CHROME=1 ASSAULT=1 URL=http://127.0.0.1:5191 node tools/mission.mjs`, substituting the active development origin. Local captures are under ignored `test-results/assault/`.
- Earlier six-second production samples with `ASSAULT=1 node tools/profile.mjs` measured about 60 FPS across all presets on this machine. Low and Medium used 1305×734 and 1632×918 internal buffers for a 1080p viewport. High and Ultra were native 1080p.
- Chrome and WebKit touch production smoke passed. The original visual regression initially measured 10.81 at spawn. Reducing indirect light, blue shadow tint and floor brightness brought the score to 5.21 at spawn and 2.91 at home, below the unchanged limit of 10. The references were preserved. A separate live reload capture showed the support hand and magazine moving.

### Limits

The scene remains stylized at close range. Original rigid-weight armor and shared shoulder motion limit natural deformation. The arms use articulated object transforms. The runtime still generates small effects, sky, surface wear and markings. Only the concrete set is KTX2. AO is texture and contact based. The HDRI lights the scene while the original painted sky stays visible. Impact classification assumes all upright cover is metal. Audio has no independent listening or loudness certification. Sustained performance on a mid-range laptop, physical phones and the entire campaign after these changes remain unverified. No publication or large source images added.

## Relay Assault enemy review — priority 1

Replaced the assault guard with a licensed 88-joint PBR glTF soldier. Run, Aim, Fire, Hit and Death are distinct baked clips. The mixer responds to the existing simulation. The full mission keeps the old infantry. No changes to player arms or rifle. [Sources and conversion](ASSETS.md#relay-assault-sentry) and [public credits](public/credits.txt).

Matched 1280×720 browser captures used player position (0, 1.4, 18), yaw 0, pitch −0.21 and target (0, 0, 16) at High. A 9-second, 30 FPS fixed-step animation review used scripted events with the player weapon layer hidden. These are review captures, separate from the performance run. Checked headset placement, both grips, foot contacts, fire, hit recovery and collapse. Fixed a cumulative leg rotation in the converter and recaptured the corrected model.

Final gameplay check on the connected Mac16,7 with M4 Pro, 20-core GPU and 24 GiB unified memory used Chrome and the development pilot with High at 1920×1080. It finished seven defeats, both reinforcement waves and a win with no browser errors. The 21.27-second sample averaged 60.00 FPS with p95 16.8 ms and zero intervals above 33.4 ms. This short sample measures browser frame callbacks and does not establish sustained performance or results on any other machine. All 26 tests and the production build passed. The main bundle advisory remains at 817.51 kB.

Open limits include hand alignment during transitions, the approximated weapon drop and a forward running cycle for lateral movement. Both character GLBs currently load at startup. Awaiting enemy approval before priority 2.

## Relay Assault priority 2 — first-person arms and rifle

After enemy approval, the slice received a separate, rigged first-person VX-24 using licensed gloved arms, an M4A1 and a holographic sight. [Asset sources](ASSETS.md#relay-assault-first-person-vx-24) and [public credits](public/credits.txt). The simulation, sentry and campaign weapon remain unchanged. The first-person rifle now differs visually from the one held by the sentry.

The support wrist follows the magazine, the forearm pivots around that wrist and the trigger finger moves with recoil. The shot emitter and shell ejection follow the model sockets. A centered ring and dot appear during ADS. Sprint carries the weapon across the view. The existing 1.35-second reload drives the presentation. It reuses the magazine below the frame and approximates the grip without per-finger contact constraints.

Matched before/after captures used the same spawn, 1280×720 High viewport and scripted simulation inputs with no hostiles or HUD. Frames 18, 80, 176 and 277 show hip, reload, ADS and sprint. An 11-second, 330-frame review MP4 uses the same sequence with the game's synthesized audio. The review media stays outside the repository.

The separate High gameplay check on the connected Mac16,7 (M4 Pro, 20 GPU cores, 24 GiB) completed Relay Assault in Chrome with seven defeats and a win. Over 21.25 seconds at a 1920×1080 drawing buffer, browser frame callbacks averaged 60.00 FPS, p95 16.7 ms and zero intervals above 33.4 ms. This is a short local run. The production build also displayed a live fire and reload using mouse and keyboard input. Chrome and WebKit touch smoke tests passed. Existing image comparisons passed at 2.95 home and 5.21 spawn. All 26 tests and the production build passed with a bundle-size advisory at 846.61 kB. New view assets add roughly 2.6 MiB at startup.

Awaiting review. No publication.
Phase 3 remains open until the designated Cargo reference can be compared alongside Celerium and Plaza. No Phase 4 verdict or publication.

## Phase 5 QA evidence

The supplied [QA report](docs/phase5/README.md) compares production builds `6d128d8` and `0e0b785`; the [independent referee audit](docs/phase5/round1.md) approved its visual comparisons and mission route. The report records 24 passing tests, TypeScript and Vite checks, browser smoke coverage, and a scripted mission completed in Chromium, Firefox and WebKit. Supporting captures and profiler data are included in `docs/phase5/`.

The short six-second performance samples were refresh-rate limited at about 60 FPS and do not establish sustained GPU capacity. Physical phones and controllers remain untested, and the audio check establishes signal integrity rather than listening quality. The report also notes the larger JavaScript bundle and Vite size advisory.

## Phase 1 — Relay Assault environment and lighting review

- Added a photographed evening sky, warm sunlight, haze, tighter courtyard shadows, varied window lighting, weathered steel, cliff normals, cargo fittings and rooftop utilities. High and Ultra render a 448×252 reflection pass for damp concrete and reuse the directional shadow map. Low and Medium skip the reflection pass. Map collisions and combat rules remain unchanged.
- Recorded new CC0 sources in ASSETS.md and public credits. The six KTX2 maps total about 960 KiB. Full source images and review media stay outside the repository.
- All 26 tests and the production build passed. Vite still flags the 853 kB main chunk. Chrome and touch smoke checks and visual regression passed.
- On the local M4 Pro Mac with 24 GiB, ran `CHROME=1 ASSAULT=1 URL=http://127.0.0.1:5191 node tools/mission.mjs` three times against Vite. All three scripted missions won with seven defeats, reinforcements and relay pulse. High used a 1920×1080 drawing buffer. Each 21.25 s run averaged 60.00 FPS, with p95 frame intervals of 16.7, 16.8 and 16.7 ms and no intervals above 33.4 ms. Headless Chrome requestAnimationFrame timing measures short-run browser pacing. Sustained thermal performance and GPU headroom remain unverified.
- Local review files include four matched 1080p camera pairs at spawn, cargo, relay and east approach, plus Relay-Assault.mp4. The 12.5 s clip uses scripted gameplay, fixed simulation steps, no HUD and synchronized game effects at 1080p30. Frame timing was measured separately. Awaiting approval.

## Phase 1 — GitHub Pages release

The user requested publication of the reviewed courtyard and prior model updates. The README now links to the playable project and includes a compressed in-game preview. Source `7a8040d` passed [GitHub verification](https://github.com/Alejandro-strada/rift-signal/actions/runs/52213082148). The [Pages deployment](https://github.com/Alejandro-strada/rift-signal/actions/runs/52213089952) published `f552dca` from gh-pages with attribution files.

Both Relay Assault and Start mission passed Chrome smoke checks at [the public URL](https://alejandro-strada.github.io/rift-signal/). Checked movement, firing, pause, quality changes and restart. The live Relay Assault screenshot confirmed the new courtyard. Live checks cover the opening of each mode. The full Relay Assault timing runs above used the local server.

## Phase 1 — Gunfire, impacts and audio review

- Added directional metal sparks and concrete fragments, textured smoke, flash decay, 64 reusable impact marks and 40 instanced brass casings. Casings tumble, rebound twice and settle, then leave the pool after five seconds. Their cosmetic motion assumes a flat apron and does not simulate collisions with props.
- Shared effects in both modes now use layered rifle reports, stereo courtyard reflections, distance-delayed impacts and right-biased brass sounds synchronized with the visual bounce schedule. Weapon damage and fire rate are unchanged. All new effects are original.
- All 28 tests passed, including new checks for impact direction, open sky and brass timing. Production build passed with the existing Vite chunk-size advisory. Local Chrome smoke tests passed for both modes, along with visual regression and the touch smoke test.
- Local M4 Pro, 24 GiB, headless Chrome, High, 1920×1080 buffer. The scripted Relay Assault win took 21.27 seconds at 60.00 FPS with a 16.8 ms p95 frame interval. Alternating automatic fire into the cargo crate and apron produced 66 shots in 9.20 seconds at 60.00 FPS and 16.7 ms p95 before the stationary player died. Neither run had a requestAnimationFrame interval above 33.4 ms. These short runs do not establish sustained thermal performance.
- The local before and after videos use identical scripted inputs and fixed steps at 1080p30. The first 5.5 seconds isolate metal and concrete without enemies, followed by normal Relay Assault combat. The new stereo clip measured −18.1 LUFS integrated and −4.2 dBTP with the offline master at 0.7. Speaker and headphone listening quality remains unverified. Review media is outside Git. Awaiting approval before publication.

## Prism Exchange · Local 6v6 team deathmatch

- Added an original virtual city with rotationally symmetric cover, a suspended prism, three approaches and two cross streets. Geometry, navigation, radar and sight checks share the same obstacle list. [Opening view](docs/prism/arena.png) and [design references](docs/prism/references.md).
- The player joins five cyan-marked bots against six rivals. Operators acquire visible opponents, strafe, fire bursts, navigate cover and respawn after 2.6 seconds. First to 30 wins. Friendly fire is off. The existing station modes remain available.
- All modes support held crouch, a decelerating grounded slide from sprint and prone crawling. The slide uses the existing weapon-lowering animation and a synthesized scrape. Eye height changes visibility and shot origin.
- Chrome at 1200 × 720 with ordinary keyboard and mouse controls reached a [30–23 result](docs/prism/result.png) at 61.52 simulation seconds, including unattended bot combat after the opening movement sequence. Rematch restored 0–0 and 11 bots. Returning to Start mission restored the three initial patrols. Observed slide, crouch and prone eye heights of 0.69, 1.00 and 0.43. Firing prone reduced ammo from 24 to 21.
- A separate Chrome run at 1366 × 768 used the development pilot to aim and fire through normal simulation inputs. Seven player eliminations, 781 animation frames in about 13 seconds, approximately 69 MB reported JS heap at the end. No page or console errors observed. Checked touch layouts at 844 × 390 and 390 × 844.
- npm test passed 33 tests. npm run build passed with the large bundle warning. Local bots only. Bots run and strafe upright. Physical touch devices, gamepads, audio listening quality, sustained frame rate and other browsers remain unverified for this mode. No deployment.

## Prism Exchange · Squad behavior and stance follow-up

- Both teams now sprint into slides, crouch near cover and go prone for longer sight lines with room behind them. Different engagement distances, variable strafe intervals, reaction delays, limited magazines, recovery and short memories of movement and gunfire replace direct routing to unseen opponents. Position changes and stance affect shot accuracy. Player shots use oriented body zones tied to the same pose as the rig.
- Added independent neck pitch to the original patrol model. Rebuild just this model with `node tools/bake.mjs http://127.0.0.1:5191/ --patrol` against the running development server. [Staged rig comparison](docs/prism/stances.png) and [live gameplay](docs/prism/prone-play.png).
- Chrome at 1280 × 720 using development pilot inputs recorded 1,555 animation frames in 25.89 seconds, six player eliminations and a 14–5 score. Both teams used all three low stances and sought cover. A follow-up keyboard and mouse run after adjusting the crouch stride and defeat animation switched from the arena to the original three-guard campaign opening without page or console errors.
- 36 tests passed, including simulated matches, stance and reload restrictions, unseen targets and prone hit detection. Production build passed with a large chunk warning. AI changes are specific to the local 6v6 mode. The rig uses procedural animation and approximate collision volumes, so limbs can still intersect nearby cover. Human playtesting for balance, mobile performance and long sessions remain outstanding.

## Prism Exchange · Dusk environment

- Rebuilt the arena art around the existing collision geometry. Added a photographed sky, warm directional shadows, cool fill, patterned office windows, glazed concourses, rail structures, recessed lights, service panels, freight hardware and the rotating metal prism. The layout, navigation, weapon rules and bot simulation are unchanged.
- The deck combines painted markings with the existing concrete albedo, normal and roughness textures. High and Ultra use a mirrored scene pass, surface-dependent blur, light shafts and drifting steam. Reduced motion freezes the prism and disables steam. Low and Medium omit the extra reflection pass. Coarse-pointer devices get a smaller deck texture.
- [Interactive comparison](docs/prism/compare.html) uses two 1440 × 900 High captures from the same spawn. Verified both image widths, drag and keyboard input in Chrome. [Ultra center lane](docs/prism/concourse.png).
- Chrome development build, 1440 × 900, 6.5 seconds of scripted movement and aiming after opening captures. High before and after both averaged 60.1 FPS with p95 frame intervals of 17.7 and 17.5 ms respectively. Ultra averaged 60.1 FPS at 17.6 ms p95. Low averaged 60.1 FPS at 18.3 ms p95. Five player eliminations on each final run. No shader or browser errors on final runs. Returned to Relay Assault from each setting.
- All 36 tests and the production build passed. Vite still reports a large bundle. Short local runs do not establish sustained performance or physical mobile performance. Window interiors and atmospheric light shafts are simulated. This is a stylized browser environment. No publication.

## Loadout and character presentation

- Added a [live loadout preview](docs/loadout/menu.png), three operator kits, three weapon configurations and three deployment cards for the existing modes. Operator and weapon choices persist locally and survive retries and respawns.
- All modes now render the textured tactical [skeleton and stances](docs/loadout/stances.png), rigid bot rifles and [articulated first-person hands](docs/loadout/field.png). Added stride-driven sprint, sight-specific transitions, recoil, moving magazines, charging handle and synchronized weapon sounds. Low eliminations settle into a grounded pose. Removed legacy patrol and pulse model requests.
- Chrome at 1366 × 768 used the menu, keyboard and mouse to deploy Rook with VX-24 in Prism Exchange, Nyx with Kite-32 in Relay Assault and Flint with [Atlas-12](docs/loadout/scope.png) in Kestrel Station. Checked aim, fire, reload, sprint and return to menu. Reloads restored 24, 32 and 12 rounds. Reloading the page preserved Nyx and Atlas together. One quick click consumed one round. Inspected layouts at 1440 × 900, 390 × 844 and 844 × 390.
- Final Chrome development pilot at 1280 × 720 ran 26 simulated seconds with 1,553 animation frames over 25.85 seconds, seven player eliminations and a 15–6 score. Observed standing, sliding, crouching, prone and cover use on both teams. No browser errors observed. Checked the low elimination transition separately in a staged pose scene.
- npm test passed all 39 tests. npm run build passed with the Vite chunk size warning. The variants share one receiver and one operator rig. Motion is procedural over existing clips and some limb or equipment intersections remain possible. This is a browser-scale presentation. Physical phones, controller interaction, sustained performance and audio listening quality remain unverified. No publication.

## GitHub Pages release of Prism Exchange and loadouts

- Published source [d0d0886](https://github.com/Alejandro-strada/rift-signal/commit/d0d0886) and production build [1437083](https://github.com/Alejandro-strada/rift-signal/commit/1437083). The [verification workflow](https://github.com/Alejandro-strada/rift-signal/actions/runs/52389574441) and [Pages deployment](https://github.com/Alejandro-strada/rift-signal/actions/runs/52389579281) succeeded. Local tests passed 39 of 39, the build succeeded with the existing size warning, and the production dependency audit reported zero vulnerabilities. All 12 local README links resolved.
- The [public site](https://alejandro-strada.github.io/rift-signal/) served the new JavaScript bundle. Chrome at 1280 × 720 loaded each mode through the public menu, moved, aimed, fired, reloaded and returned to the menu. Observed ammo before firing, after firing and after reload of 32 → 28 → 32 in Prism Exchange, 12 → 11 → 12 in Kestrel Courtyard and 24 → 21 → 24 in Kestrel Station. No page errors or failed HTTP responses observed. These were short desktop checks. Mobile hardware and sustained sessions remain untested for this release.
