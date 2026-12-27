# Phase 1 referee · Round 1

VERDICT: REJECTED

References are the supplied files, identified by their unique clipboard filename prefixes. AN-94 = `418f53db`, M27 Reflex = `c12a6eb6`, Type 25 Target Finder = `466b3e21`. The referee viewed live captures and references side by side at equal height, preserving aspect ratios. Percentages are approximate.

| Check | Playwright Capture | BO2 Reference | Gap Identified | Severity (Blocker / Minor) | Exact Fix (File/Subsystem) |
|---|---|---|---|---|---|
| 1. Hip-fire | [hipfire_round1.png](hipfire_round1.png) | AN-94 | Front sight near 59% across and 60% down versus 55% and 49%. Pale slab extends under ammo to the right edge, with faceted glove and sleeve. | Blocker | Adjust hip translation and pitch in src/view.ts. Narrow and contour the receiver, round the grip and layer the glove in tools/model.py. |
| 2. ADS | [ads_round1.png](ads_round1.png) | M27 Reflex | Outer optic spans ~8% of viewport width versus ~19%. Thick angular rim and battery bar leave only ~5% open versus ~16%. Large flat stock dominates foreground. | Blocker | Enlarge and round the aperture in tools/model.py, lower the battery bar, reduce the rear profile and align the dot in src/view.ts. |
| 3. Lock | [lock_round1.png](lock_round1.png) | Type 25 Target Finder | No red diamond around the centered drone. The dot disappears against its eye. | Blocker | Project a visible target into the aperture in src/hud.ts with occlusion checks and a high-contrast red stroke in src/style.css. |
| 4. HUD | [damage_round1.png](damage_round1.png) | AN-94, Type 25 Target Finder | Solid rectangular objective, health and ammunition cards, circular radar and disconnected compass. | Blocker | Replace opaque boxes with thin angular telemetry, condense ammo and integrate heading with a square radar in src/style.css and src/hud.ts. |

Playwright MCP at 1440 × 810, Vite development build, default settings, 350 ms forward movement, ADS and pilot tracking. Three seconds of continuous fire measured 60.00 FPS, p95 frame interval 16.8 ms, zero console or page errors. HP reached 91 before firing. Three kills, critical and critical-kill markers registered. Four additional restart cycles against isolated baseline 25731ae held 75 geometries, 27 textures, 87 materials and 30 programs after each 1.2 s burst and 500 ms settle. Stable counts in this sample cannot exclude longer-term leaks.

Other captures: [menu](menu_round1.png), [damage](damage_round1.png), [combat](combat_round1.png).
