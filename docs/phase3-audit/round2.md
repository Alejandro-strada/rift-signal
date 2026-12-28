# Phase 3 referee · Round 2

VERDICT: APPROVED

References are the supplied files, identified by their unique clipboard filename prefixes. Cargo = `61e0aa20`, Celerium = `942001bc`, Plaza = `0a27ec03`. The referee viewed live captures and references side by side at equal height, preserving aspect ratios. Percentages are approximate.

| Check | Playwright Capture | BO2 Reference | Gap Identified | Severity (Blocker / Minor) | Exact Fix (File/Subsystem) |
|---|---|---|---|---|---|
| 1. Container wear | [container_round2.png](container_round2.png) | Cargo | Visible vertical locking bars, clamps, worn rib paint and edge highlights separate the metal surfaces. Latch placement repeats on the two adjacent faces. | Minor | In src/world.ts reserve door hardware for the short ends and vary the long panels. |
| 2. Hazard visibility | [hazards_round2.png](hazards_round2.png) | Cargo | Elevated diagonal yellow markings are visible over the weathered floor and between amber lights. Their spacing is more uniform than Cargo’s. | Minor | If varying crate types in src/world.ts, adjust the width of each guard marking to its supporting panel. |
| 3. Relay bay | [bay_round2.png](bay_round2.png), [relay_round2.png](relay_round2.png) | Celerium | Bracing now connects the canopy to the wall. The terminal has detailed front panels and a contact shadow. Its subdued ring leaves the cool pool and warm tracks readable. Ceiling strips remain brighter than the reference downlights. | Minor | Keep the localized shadow and ring treatment in src/view.ts. In src/world.ts consider a lower strip intensity under cover. |
| 4. Reflections | [reflection_round2.png](reflection_round2.png) | Plaza | Specular patches break up cyan and amber illumination without obscuring panel seams. The wet pattern is more homogeneous near the terminal than the reference paving. | Minor | Bias the roughness variation along floor joints in src/world.ts. |
| 5. Depth | [hipfire_round2.png](hipfire_round2.png), [depth_round2.png](depth_round2.png) | Cargo, Plaza | Foreground, distant buildings and antenna silhouettes separate through haze. The background sky still has simpler cloud bands than Cargo. | Minor | Retain the fog falloff and add broad cloud variation in the src/world.ts sky texture. |
| 6. Exposure during fire | [flash_round2.png](flash_round2.png), [burst_round2.png](burst_round2.png) | Cargo, Celerium | Flash and sparks remain localized. The dimmer radius line keeps nearby texture visible. The sparks are visibly angular. The still references support exposure comparison only. | Minor | Taper individual spark particles in src/view.ts without enlarging the glow. |

Phase 3 only. New Playwright MCP run at 1440 × 810 on the default Vite build. Forward movement, [ADS](ads_round2.png), enemy fire and three seconds of continuous return fire measured 60.00 FPS, 16.8 ms p95 frame interval and zero console or page errors. Health reached 73 and recovered after three kills. The pilot walked the same route to the container, hazard lane and first relay, then fired another burst. All four restarts yielded 74 geometries, 30 textures, 77 materials and 31 programs after 1.2 seconds firing and 500 ms settling. No growth appeared in these samples. Other devices, longer sessions and later mission areas remain untested in this run.

Other captures: [menu](menu_round2.png), [damage](damage_round2.png), [combat](combat_round2.png).
