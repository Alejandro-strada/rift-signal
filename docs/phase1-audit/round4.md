# Phase 1 referee · Round 4

VERDICT: APPROVED

References are the supplied files, identified by their unique clipboard filename prefixes. AN-94 = `418f53db`, M27 Reflex = `c12a6eb6`, Type 25 Target Finder = `466b3e21`. The referee viewed live captures and references side by side at equal height, preserving aspect ratios. Percentages are approximate.

| Check | Playwright Capture | BO2 Reference | Gap Identified | Severity (Blocker / Minor) | Exact Fix (File/Subsystem) |
|---|---|---|---|---|---|
| 1. Hip-fire | [hipfire_round4.png](hipfire_round4.png) | AN-94 | Rear housing reaches ~85% across in both images. The muzzle near 54% across and 51% down tracks the reference at ~55% and 49%. The bent wrist, cuff and thumb now meet the handguard, closing the earlier gap. Glove surface detail remains softer. | Minor | Keep the hip transform in src/view.ts. Add denser glove seams and weave variation in tools/model.py and src/models.ts. |
| 2. ADS | [ads_round4.png](ads_round4.png) | M27 Reflex | Thin housing spans ~19% across in both images. Red dot at the center of the 1440 × 810 frame with a clear target area. A small orange front cap remains visible just above the bottom rim. | Minor | Darken the upper cap accent in tools/model.py and preserve the optic transform in src/view.ts. |
| 3. Lock | [lock_round4.png](lock_round4.png) | Type 25 Target Finder | Red diamond spans ~4% of screen width versus ~5%. Its bright stroke separates from the drone and leaves the eye visible. | Minor | Preserve the outline in src/style.css. If enlarging the diamond, cap its diameter inside the reflex glass. |
| 4. Damage and radar | [damage_round4.png](damage_round4.png) | AN-94, Type 25 Target Finder | Square radar includes the hostile blip. The damage arc clears the diamond and the compact ammo readout remains legible. Equipment lettering is smaller than the reference pictograms. | Minor | Increase the equipment glyph relative to the caption in src/style.css during the HUD phase. |

Phase 1 only. The hip-fire proportions, sight picture and lock criteria above have no remaining blockers. Fresh Playwright MCP navigation to the Vite development build at 1440 × 810, default settings, 350 ms forward input, ADS and pilot target tracking. HP fell to 91 before firing. Three seconds of continuous fire measured 60.00 FPS, p95 16.7 ms, zero console or page errors and three kills with critical and critical-kill markers. Four gameplay restarts each yielded 77 geometries, 27 textures, 89 materials and 30 programs after 1.2 seconds of firing and 500 ms settling. No growth in that sample. Long-term memory use and other hardware remain unverified.

Other captures: [menu](menu_round4.png), [damage](damage_round4.png), [combat](combat_round4.png).
