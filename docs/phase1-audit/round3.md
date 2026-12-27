# Phase 1 referee · Round 3

VERDICT: REJECTED

References are the supplied files, identified by their unique clipboard filename prefixes. AN-94 = `418f53db`, M27 Reflex = `c12a6eb6`, Type 25 Target Finder = `466b3e21`. The referee viewed live captures and references side by side at equal height, preserving aspect ratios. Percentages are approximate.

| Check | Playwright Capture | BO2 Reference | Gap Identified | Severity (Blocker / Minor) | Exact Fix (File/Subsystem) |
|---|---|---|---|---|---|
| 1. Hip-fire | [hipfire_round3.png](hipfire_round3.png) | AN-94 | Front end near 54% across and 52% down is close. The rear receiver reaches only ~76% across versus ~85%, leaving a wide triangular gap between the straight support arm and rifle. The glove merges into the sleeve without a clear bent wrist or gripping thumb. This changes the foreground proportions and grip silhouette. | Blocker | In tools/model.py, broaden and taper the rear housing toward the shoulder and articulate the wrist, thumb and cuff around the handguard. Adjust hip yaw around the muzzle in src/view.ts while preserving the ADS transform. |
| 2. ADS | [ads_round3.png](ads_round3.png) | M27 Reflex | Centered dot, thin housing and ~19% outer width. A small section of forward rail intrudes at the lower edge of the window. | Minor | Lower the front rail in tools/model.py without changing the optic or aim line. |
| 3. Lock | [lock_round3.png](lock_round3.png) | Type 25 Target Finder | The diamond is centered and distinct around the bright eye. Its stroke remains slightly finer than the reference at equal image height. | Minor | Add a half-pixel to the lock outline in src/style.css at desktop scale. |
| 4. HUD | [damage_round3.png](damage_round3.png) | AN-94, Type 25 Target Finder | Square radar shows a hostile blip. The objective clears the left drone. Equipment lettering is small relative to the reference pictograms. | Minor | Increase equipment glyph size and reduce secondary text in src/style.css during the HUD pass. |

Fresh Playwright MCP navigation at 1440 × 810 and default settings. After 350 ms of forward input, ADS and target tracking, HP fell to 91. Three seconds of fire measured 60.00 FPS, p95 16.8 ms, zero console or page errors and three kills with critical and critical-kill events. Four gameplay restarts each yielded 75 geometries, 27 textures, 87 materials and 30 programs after 1.2 seconds of firing plus 500 ms settling. No growth appeared across those cycles. The short test cannot exclude long-term resource leaks. Round 3 closes this phase at the iteration cap.

Other captures: [menu](menu_round3.png), [damage](damage_round3.png), [combat](combat_round3.png).
