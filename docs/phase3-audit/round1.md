# Phase 3 referee · Round 1

VERDICT: REJECTED

References are the supplied files, identified by their unique clipboard filename prefixes. Cargo = `61e0aa20`, Celerium = `942001bc`, Plaza = `0a27ec03`. The referee viewed live captures and references side by side at equal height, preserving aspect ratios. Percentages are approximate.

| Check | Playwright Capture | BO2 Reference | Gap Identified | Severity (Blocker / Minor) | Exact Fix (File/Subsystem) |
|---|---|---|---|---|---|
| 1. Container wear | [container_round1.png](container_round1.png) | Cargo | Red corrugations read as a largely uniform dark mass framed in black. The reference has broken paint, edge highlights, distinct locking bars and hardware. | Blocker | In src/world.ts vary paint and roughness along the ribs, brighten exposed metal and add paired closure bars, hinges and scuffs on the ends. |
| 2. Hazard visibility | [hazards_round1.png](hazards_round1.png) | Cargo | Narrow dark yellow floor stripes recede behind the orange strips. Cargo also marks vertical machinery at eye level. | Minor | Add worn high-contrast hazard markings to selected container guards in src/world.ts. |
| 3. Relay bay | [bay_round1.png](bay_round1.png), [relay_round1.png](relay_round1.png) | Celerium | Cool ceiling light and amber tracks are distinct. The near canopy edge appears unsupported. The smooth cylinder has a dark featureless side, no convincing contact shadow and a solid yellow circle brighter than the pool of light. | Blocker | Add wall-side bracing and a localized floor shadow in src/world.ts. Detail the terminal shell, separate its metal response from the emissive strip and soften the radius ring in src/view.ts terminals. |
| 4. Reflections | [reflection_round1.png](reflection_round1.png) | Plaza | The floor catches a blue highlight, but similar roughness across the lit area limits the variation visible in Plaza. | Minor | Break up the floor roughness with scuffed and worn patches in src/world.ts. |
| 5. Depth | [hipfire_round1.png](hipfire_round1.png), [depth_round1.png](depth_round1.png) | Cargo, Plaza | Haze separates distant silhouettes and keeps cyan trim defined. The far sky has fewer cloud structures than Cargo. | Minor | Keep the fog falloff in src/world.ts and vary the sky texture at large scale. |
| 6. Accent exposure under fire | [flash_round1.png](flash_round1.png), [burst_round1.png](burst_round1.png) | Cargo, Celerium | Orange flash and sparks stay localized. The sharp yellow radius circle competes with these accents. Neither reference depicts a shot, so the pair compares only the scene contrast. | Minor | Lower the opacity of the active ring in src/view.ts and retain localized flash lighting. |

Fresh Playwright MCP gameplay on the default Vite build, 1440 × 810. Forward input, ADS, enemy fire and three seconds of continuous return fire measured 60.00 FPS and 16.8 ms p95 frame interval. Zero console or page errors. Health fell to 73 and recovered after three kills. The pilot walked to the container, hazard lane and first relay, then fired a separate burst. Four restarts after 1.2 seconds of firing and 500 ms settling each yielded 74 geometries, 27 textures, 72 materials and 30 programs. The short sample cannot establish long-term memory stability. See [soldier baseline](soldier-baseline.md) for separate observations.

Other captures: [menu](menu_round1.png), [damage](damage_round1.png), [combat](combat_round1.png).
