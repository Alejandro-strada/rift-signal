# Kestrel Station visual review

**Verdict: playable, with gaps against the 8/10 visual target.** The strongest work is the menu art direction, mission readability and repeated visual language of red-orange panels, dark trim and ivory armor. The main gaps are mechanical animation, surface variety and combat effects.

## Evidence and method

A reviewer separate from the rendering, environment, model and UI authors inspected the actual local development build in Google Chrome through Playwright. The reviewer also implemented simulation and sound. This was a visual critique, not an external playtest or a performance benchmark.

The live run covered title, settings, spawn, aiming, automatic fire, one drone kill, walking, reload, incoming fire and pause. The desktop viewport was 1440 × 900 at pixel ratio 1, High graphics and Standard difficulty. A second run used a controlled frame clock to replay five equivalent angles on both versions. Camera positions, health, time and kill count matched. Particle directions were random. The reviewer knew which version was newer. Scores are subjective, with 8 meaning polished for a browser release and 10 requiring exceptional detail across a representative range of motion and camera positions.

| Category | First /10 | Revised /10 | Observation and next step |
|---|---:|---:|---|
| Lighting | 8 | 8 | Cable and lattice shadows on sand give scale. A warm sun and cool skyline separate planes clearly. Add subtle grounding shadows under hovering drones. |
| Materials | 6 | 7 | Revised glazing has gradients and diagonal highlights. The rifle, drone and case edges still have similar broad, flat highlights. Give painted metal narrower worn edges. |
| Texture quality | 6 | 7 | Concrete grain and scratched rifle paint survive close inspection. Repetition across wall bays and clean crate seams remain visible. Vary dust and wear around doors and handles. |
| Environmental detail | 7 | 8 | The dish, power lines, vents and distant rock towers identify the station from spawn. New wall trim breaks up bare facades. Vary the cargo silhouettes in later sight lines. |
| Animation | 5 | 7 | The rifle originally vanished at mid-reload. Revised rotation keeps it visible through the movement. The grip remains rigid. Animate a battery exchange and add a drone reaction to impacts. |
| Visual effects | 6 | 6 | Short sparks and a peripheral red vignette confirm events without obscuring the center. A destroyed drone disappears abruptly. Add brief falling fragments and a softer flash. |
| Interface quality | 8 | 8 | Strong title silhouette and action hierarchy. The pause and settings overlays stay legible against the station. The small radar packs distant contacts tightly together. |
| Artistic consistency | 8 | 8 | Dishes, armor colors and canyon skyline carry from title to play. The painted title suggests finer detail than the angular environment delivers. |
| Gameplay readability | 7 | 8 | The stronger crosshair edge helps over sand. Dimming the relay marker during combat reduces competition with the central drone light. A bearing cue could better locate attacks from behind. |
| Overall polish | 7 | 7 | Coherent and immediately legible. Static grips, repeated props and abrupt enemy disappearance still expose the simplified animation and material work. |

## Matched captures

The local audit retained the pairs under the ignored directory `test-results/review/`, with `a` and `b` marking the original and revised images. To repeat the comparison, run the development server, open `/?pilot` in Chrome, select High, start the mission and apply the following sequence using the development pilot. Each row replaces the prior input. Advance the animation callback at 60 Hz and capture after each row. Angles are radians. These frame counts simulate input timing and do not measure FPS.

| Capture suffix | Frames | Movement and actions | Yaw | Pitch | Mission time |
|---|---:|---|---:|---:|---:|
| start | 18 | Idle | 0 | 0 | 0.289 s |
| hit | 19 | Aim and fire | 0 | 0.067 | 0.611 s |
| reload | 40 | Forward and reload | 0.28 | −0.08 | 1.278 s |
| after | 51 | Forward | 0.28 | −0.08 | 2.133 s |
| damage | 15 | Idle | −0.6 | 0.16 | 2.378 s |

At 1.278 s the player was at x −0.805, z 23.199 with 0.694 s left on the reload. Both sequences ended with one kill and 91 health. The match establishes that the updated pose stays visible under equivalent conditions. A handful of sampled frames cannot establish continuous animation smoothness.

## Touch layout check

Chrome touch emulation covered 375 × 812, 667 × 375, 812 × 375 and 768 × 1024. The first 812 × 375 capture showed USE over the weapon label. In the revised capture the compact ammo counter and USE have separate space. The revised 375 × 812 title has a darker background behind the station label and instructions. Thin overhead wires still break up against the sky at lower rendering resolutions. Consider thicker distant cables or fading them with distance. These are emulated layouts. Physical devices, battery drain and long-session thermal behavior remain unverified.

## Final combat effects review

The third Chrome run repeated the five desktop captures under the same conditions. All five simulation times and the final health and kill count matched. Additional frames sampled the aim transition, destruction, reload and target lock. A separate stationary run held aim at yaw 0.08 and pitch 0.084 to distinguish the drone reaction from camera movement.

- At 0.689 s in the stationary run the drone hovered inside the sight. At 0.711 s the struck eye tilted down and the hit marker appeared. By 0.911 s the drone had recovered. The reaction is visible through the sight and subtle from the hip.
- At 1.122 s the fourth shot produced a warm central flare. By 1.278 s sparks spread past the sight without obscuring the other two drones. The muzzle flash still has an angular edge when viewed from the hip.
- The charge gauge showed six segments at 24 rounds, five at 20 rounds and one orange segment at two rounds. During the matched reload it stepped from one segment at 0.711 s to three at 1.278 s and six at 1.867 s. The last segment lights slightly before the weapon is ready. The HUD still says RELOADING during that interval.
- At 2.133 s the attacking drone gained a broader orange halo while the second drone retained its usual small light. The game reported a lock on the first drone at this frame. The change makes incoming fire easier to anticipate when the attacker is visible. Turning away still removes that directional information.
- The first destruction check showed one dark fragment because every instance reused the same transform. After the renderer updated each transform independently, a fourth matched run showed separate pieces radiating from the flash at 0.844 s and falling toward the sand at 1.278 s. The wider charge shutters also removed a bright sliver along the covered edge. Both repairs were visible at full resolution.

| Category | Previous /10 | Final /10 | Assessment |
|---|---:|---:|---|
| Visual effects | 6 | 8 | The short pulse, sparks and falling fragments now give the destruction a readable sequence. Several pieces resemble stones. Mix in recognizable fins or armor panels. |
| Animation | 7 | 7.5 | The flinch and charge transitions respond to real combat state. The support hand still moves with the rifle as a rigid unit. |
| Gameplay readability | 8 | 8 | The warning halo communicates an imminent shot when visible. Offscreen attacks remain harder to anticipate. |
| Overall polish | 7 | 7.5 | Combat feedback now feels more cohesive. The rigid hand pose and limited material variety still hold the presentation below the target. |

The other six category scores stand. The revised effects meet the browser target in this sequence. More varied close-up materials and articulated reload motion remain the most useful visual improvements.
