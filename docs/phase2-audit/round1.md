# Phase 2 referee · Round 1

VERDICT: REJECTED

References are the supplied files, identified by their unique clipboard filename prefixes. AN-94 = `418f53db`, Celerium = `942001bc`, Type 25 Target Finder = `466b3e21`. The referee viewed live captures and references side by side at equal height, preserving aspect ratios. Percentages are approximate.

| Check | Playwright Capture | BO2 Reference | Gap Identified | Severity (Blocker / Minor) | Exact Fix (File/Subsystem) |
|---|---|---|---|---|---|
| 1. Relay distance | [relay_round1.png](relay_round1.png) | Celerium | A 3.2m is legible, but the cyan pointer ends about 105 px above the relay on the unrelated wall. The reference places 3.3m on the target itself. | Blocker | In src/hud.ts project the relay cap using the live camera and place the pointer immediately above it. |
| 2. Close radar | [relay_round1.png](relay_round1.png), [ready_round1.png](ready_round1.png) | AN-94, Type 25 Target Finder | Player arrow covers the A label as the relay approaches the center, obscuring which objective is active. | Blocker | In src/hud.ts drawRadar separate close mission labels from the central arrow, keeping their true bearing. |
| 3. EMP readiness | [ready_round1.png](ready_round1.png), [emp_round1.png](emp_round1.png) | Type 25 Target Finder, Celerium | Five kills turn the grenade amber and Q changes it to a cyan countdown. The yellow ring behind the amber glyph reduces its contrast. | Blocker | In src/style.css give the grenade a dark keyline or stronger local backing across all charge states. |
| 4. Hip and ADS | [hipfire_round1.png](hipfire_round1.png), [ads_round1.png](ads_round1.png) | AN-94, Type 25 Target Finder | Compact 24 / ∞ readout and square map remain clear. Compass ticks are finer than the reference. | Minor | Strengthen major compass ticks in src/style.css. |
| 5. Damage and recovery | [damage_round1.png](damage_round1.png), [regen_round1.png](regen_round1.png) | Type 25 Target Finder, AN-94 | Red arc clears the target diamond, temporary blip disappears and health returns to 100. The firing blip nearly touches the extraction marker. | Minor | Add a narrow dark outline around close contacts in src/hud.ts. |
| 6. Touch layout | [touch_round1.png](touch_round1.png) | AN-94 | The 844 × 390 USE control nearly touches the weapon title. The reference keeps this corner visually isolated. | Minor | Move the USE button left in src/style.css at landscape touch widths. |

Playwright MCP at 1440 × 810 on Vite with default settings, plus the supplied local touch QA capture. Forward movement, ADS tracking and three seconds of continuous fire measured 60.00 FPS, p95 16.7 ms, no console or page errors. HP fell to 73 and began recovering 4.01 simulation seconds after the last hit. The empty magazine refilled to 24. Two additional kills defending A unlocked EMP at five. Pressing Q stunned two nearby enemies. Four gameplay restarts had identical counts after 1.2 seconds of shooting and 500 ms settling: 74 geometries, 26 textures, 71 materials and 30 programs. Short-session checks do not establish long-term stability.

Other captures: [menu](menu_round1.png), [damage](damage_round1.png), [combat](combat_round1.png).
