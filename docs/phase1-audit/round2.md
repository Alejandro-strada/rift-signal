# Phase 1 referee · Round 2

VERDICT: REJECTED

References are the supplied files, identified by their unique clipboard filename prefixes. AN-94 = `418f53db`, M27 Reflex = `c12a6eb6`, Type 25 Target Finder = `466b3e21`. The referee viewed live captures and references side by side at equal height, preserving aspect ratios. Percentages are approximate.

| Check | Playwright Capture | BO2 Reference | Gap Identified | Severity (Blocker / Minor) | Exact Fix (File/Subsystem) |
|---|---|---|---|---|---|
| 1. Hip-fire | [hipfire_round2.png](hipfire_round2.png) | AN-94 | Front end now near 54% across and 52% down. Flat sides and stepped rail dominate the receiver, the large segmented wrist and angular thumb still read as blocks. | Blocker | Round shoulder transitions and shape the glove around the fore-end in tools/model.py. Add localized edge highlights in src/models.ts. |
| 2. ADS | [ads_round2.png](ads_round2.png) | M27 Reflex | Thin rim spans ~19% with a centered red dot. Below the aperture, the wrist exposes a flat end cap against a triangular sleeve corner, and the rectangular receiver has broad featureless shoulders. | Blocker | Overlap a tapered cuff around the wrist and sculpt the rear rail assembly in tools/model.py. Keep the aperture dimensions. |
| 3. Lock | [lock_round2.png](lock_round2.png) | Type 25 Target Finder | Diamond surrounds the drone eye but the thin red line partly blends into orange highlights. | Minor | Strengthen the dark outline around the diamond in src/style.css. |
| 4. HUD | [damage_round2.png](damage_round2.png) | AN-94, Type 25 Target Finder | Square map and compact ammunition now visible. The cyan relay marker and white distance text overlap a second drone on the left. | Minor | Offset objective labels when crossing visible hostiles in src/hud.ts. |

Fresh Playwright MCP navigation at 1440 × 810 and default settings. After 350 ms of forward input, ADS and target tracking, HP fell to 91. Three seconds of fire measured 60.00 FPS, p95 16.7 ms, zero console or page errors and three kills with critical and critical-kill events. Renderer counts before and after firing were 74 → 76 geometries, 26 → 27 textures, 87 → 87 materials and 28 → 30 programs. A single warm-up sample cannot establish leak behavior.

Other captures: [menu](menu_round2.png), [damage](damage_round2.png), [combat](combat_round2.png).
