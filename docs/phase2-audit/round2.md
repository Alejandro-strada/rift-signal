# Phase 2 referee · Round 2

VERDICT: APPROVED

References are the supplied files, identified by their unique clipboard filename prefixes. AN-94 = `418f53db`, Celerium = `942001bc`, Type 25 Target Finder = `466b3e21`. The referee viewed live captures and references side by side at equal height, preserving aspect ratios. Percentages are approximate.

| Check | Playwright Capture | BO2 Reference | Gap Identified | Severity (Blocker / Minor) | Exact Fix (File/Subsystem) |
|---|---|---|---|---|---|
| 1. Relay distance | [relay_round2.png](relay_round2.png) | Celerium | Cyan 3.2m pointer now ends immediately above the cap. The 3.3m reference places its text directly on the console. | Minor | Keep the world projection in src/hud.ts. Preserve the small clearance so the pointer does not cover the cap. |
| 2. Radar density | [hipfire_round2.png](hipfire_round2.png), [ready_round2.png](ready_round2.png) | AN-94, Type 25 Target Finder | Square radar shows A, B and X. A remains legible next to the player arrow during defense. Building outlines are simpler than the reference floor plan. | Minor | Retain the close marker spacing in src/hud.ts. Add finer footprint detail only where supported by map geometry. |
| 3. Streak and equipment | [ready_round2.png](ready_round2.png), [emp_round2.png](emp_round2.png) | Type 25 Target Finder, Celerium | Dark backing isolates the amber grenade from the yellow ring. The cyan active timer is legible. One earned ability uses a single row, compared with the reference stack of multiple rewards. | Minor | Keep the single functional slot and local contrast in src/style.css while there is one ability. |
| 4. Weapon readout | [hipfire_round2.png](hipfire_round2.png), [ads_round2.png](ads_round2.png) | AN-94, Type 25 Target Finder | Compact VX-24, firing mode and 24 / ∞ stay visible while aiming. Infinity replaces the reference reserve count because reloads are unlimited. | Minor | Keep the unlimited reserve label in src/hud.ts synchronized with the reload rule. |
| 5. Damage and recovery | [damage_round2.png](damage_round2.png), [regen_round2.png](regen_round2.png) | Type 25 Target Finder, AN-94 | Directional arc clears the diamond, and the temporary red radar contact disappears by recovery. The contact is still close to X on this bearing. | Minor | Preserve the contact outline in src/hud.ts and check spacing on denser encounters. |
| 6. Touch layout | [touch_round2.png](touch_round2.png) | AN-94 | At 844 × 390, USE clears the weapon title. Equipment text is smaller than desktop and still readable in this capture. | Minor | Retain the landscape spacing in src/style.css. Check physical device readability separately. |

Phase 2 only. A fresh Playwright MCP session at 1440 × 810 used movement, ADS, fire, relay activation and the Q key. The 844 × 390 touch comparison used the accompanying local QA screenshot. Three seconds of continuous fire measured 60.00 FPS with p95 16.7 ms and no console or page errors. HP fell to 73, regeneration began 4.01 simulation seconds after the last hit and HP returned to 100. Magazine went from 0 to 24. Five kills unlocked EMP and Q stunned two enemies. All four gameplay restarts yielded 74 geometries, 26 textures, 71 materials and 30 programs after 1.2 seconds firing and 500 ms settling. This sample covers the first relay. Extraction, physical devices and long-term resource use were outside this run.

Other captures: [menu](menu_round2.png), [damage](damage_round2.png), [combat](combat_round2.png).
