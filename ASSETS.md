# Rift Signal asset register

The game reads local copies at runtime. Original work below belongs to the existing game project and is used in that project. No new public license is granted for it. CC0 applies only to the listed Poly Haven assets.

| Shipped asset | Source and modifications | License |
|---|---|---|
| `public/models/station.glb` | Original Kestrel Station layout in [map.ts](src/map.ts) and [station.ts](tools/station.ts). Instanced buildings, crates, dishes, apron, relays, signage and cliffs. [world.ts](src/world.ts) binds painted PBR materials and contact shading. | Project original |
| `public/models/patrol.glb` | Original [patrol.ts](tools/patrol.ts) uniforms, footwear, weapon, rig and cloth maps. Legacy asset, no longer loaded. | Project original |
| `public/models/pulse.glb` | Original VX-24, support arm, grip hand, magazine, optics and shroud from [model.py](tools/model.py). Legacy asset, no longer loaded. | Project original |
| `public/models/warden.glb` | Legacy unused sentry from [model.py](tools/model.py). | Project original |
| `public/textures/diff.ktx2` | Poly Haven [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02), 1K diffuse, sRGB | [CC0 1.0](https://polyhaven.com/license) |
| `public/textures/nor_gl.ktx2` | Same [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02), 1K OpenGL normal, linear | [CC0 1.0](https://polyhaven.com/license) |
| `public/textures/arm.ktx2` | Same [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02), linear packed channels. The floor samples red for occlusion and green for roughness. | [CC0 1.0](https://polyhaven.com/license) |
| `public/textures/sunset.hdr` | Poly Haven [Industrial Sunset 02](https://polyhaven.com/a/industrial_sunset_02). Linear 4×4 box average of 1K Radiance source to 256×128 RGBE for image-based lighting. The full mission uses the original sky. Relay Assault uses the photographed sky below. | [CC0 1.0](https://polyhaven.com/license) |
| Shells, particles, smoke, reticle, lights and HUD | [view.ts](src/view.ts), [finish.ts](src/finish.ts), [hud.ts](src/hud.ts), [world.ts](src/world.ts), `public/mark.svg` | Project original |
| Music, ambience, gunfire, impact, casing and control sounds | [audio.ts](src/audio.ts), synthesized with Web Audio | Project original |
| `public/key.webp` | Existing title illustration generated for Rift Signal with OpenAI ImageGen | Project artwork under applicable OpenAI terms |
| Barlow Condensed and IBM Plex Mono | Fontsource packages | SIL OFL 1.1, [Barlow](public/licenses/barlow-condensed.txt) and [IBM Plex](public/licenses/ibm-plex-mono.txt) |
| Three.js and loaders | [Three.js](https://github.com/mrdoob/three.js) | [MIT](public/licenses/three.txt) |
| Basis Universal transcoder | [Basis Universal](https://github.com/BinomialLLC/basis_universal), distributed through Three.js | [Apache 2.0](public/licenses/basis.txt) |

## Relay Assault courtyard

All six maps in `public/textures/` are mipmapped Basis Universal KTX2 derivatives of Poly Haven assets released under [CC0 1.0](https://polyhaven.com/license). Only the compressed runtime maps ship.

| Source | Files and conversion |
|---|---|
| [Rocky Ridge (Pure Sky)](https://polyhaven.com/a/rocky_ridge_puresky) | `yard-sky.ktx2` from the 2048×1024 HDR panorama. Multiply linear channels by 1.15, apply x/(1+x), encode with exponent 1/2.2, then compress as sRGB at quality 156. The visible sky and the lighting probe are separate. |
| [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) | `yard-diff.ktx2` (sRGB), `yard-nor_gl.ktx2` (linear OpenGL normals), `yard-arm.ktx2` (linear packed occlusion, roughness and metalness). 1K, quality 156. |
| [Rock Face](https://polyhaven.com/a/rock_face) | `rock-diff.ktx2` (sRGB) and `rock-nor_gl.ktx2` (linear OpenGL normals). 1K, quality 150. |

Project-original additions include the roof equipment, pipes, railings, ladders and cargo fittings in [station.ts](tools/station.ts), plus the sun, material shading and reflection pass in [courtyard.ts](src/courtyard.ts). Append `--station` to the bake command below to rebuild only the station.

## Rebuilding

With Vite running, run `node tools/bake.mjs http://localhost:5173` using the actual dev origin. This exports station and patrol GLBs via local Chrome. Rebuild after moving cover in the map. Run `blender -b --factory-startup -P tools/model.py -- --weapon-only` for the legacy view model. Use a fresh background Blender process.

Keep source JPEGs and HDR panoramas outside the repository. The floor conversions used Basis Universal 1.16.3 with `-ktx2 -mipmap -q 170`, `-srgb` for diffuse and `-linear` for the two data textures. The HDR probe and GLB-embedded details retain their own formats.

## Operators and bots

All modes and the loadout preview use `public/models/sentry.glb`. The 88-joint sentry includes WebP base color, normal and metallic-roughness textures. It carries rigid parts from the licensed carbine below. Runtime additions include headgear, team colors, stance animation and foot placement. The enemy uses no first-person arm meshes. The public menu links to [distributed credits](public/credits.txt).

| Source | License | Use and modifications |
|---|---|---|
| [Military tactical suit (LowPolyGameReady)](https://sketchfab.com/3d-models/military-tactical-suit-lowpolygameready-ef698ce36b1545a78ce592dd3db4c7ed) by DanlyVostok (1799danly) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Merged, WebP-textured conversion. Adjusted headset in head space, modified material brightness and replaced the motion data. |
| [FREE Military Soldier RIGGED](https://sketchfab.com/3d-models/free-military-soldier-rigged-e9c56308a67d4a3db62e914fafa4d198) by BAMEN | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Intermediate skeleton for the source clips only. Its character geometry stays outside the game. |
| [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) and [Library 2](https://quaternius.com/packs/universalanimationlibrary2.html), Standard editions by Quaternius | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Converted ready_run, aim_idle, shoot, hit and death to Run, Aim, Fire, Hit and Death. Reworked shoulder alignment, stance, upper-body recoil and root height. No 100STYLE motion clips used. |
| [Intermediate assets](https://github.com/cktang88/3d-fps/tree/a8ae6dc11cb0cd89e75b234fda37de2d0987c499/public/assets/models/characters) and [provenance](https://github.com/cktang88/3d-fps/blob/a8ae6dc11cb0cd89e75b234fda37de2d0987c499/README.md#L423-L435) from Kwuang Tang's 3d-fps | Underlying licenses above, plus [MIT notice](public/credits.txt) for contributor work | Used the converted model and animation data. The game code and first-person assets from this source are excluded. |

Both body licenses were checked against Sketchfab's model metadata. Retain the credits with public builds. To regenerate the GLB, place `soldier.glb` and `soldier_tac.glb` from the pinned revision in an external directory and run `node tools/retarget.mjs /path/to/directory` from the project root. This conversion expects the pinned buffer layout and bone names.

## First-person weapons and arms

All modes use the licensed M4A1 as the base for the VX-24, Kite-32 and Atlas-12. Project additions include the reflex sight, scope, barrel extension, glove and receiver finishes, and runtime animations. The map cards in `public/maps` are in-engine captures. [Public credits](public/credits.txt) ship alongside the game.

| Asset and source | License | Use |
|---|---|---|
| [Fps arms](https://sketchfab.com/3d-models/fps-arms-9452ce4cddde4110a4fd73e555a8e412) by DJMaesen (bumstrum) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Gloved arms in `public/models/vx24.glb`, `arms_basecolor.webp` and `arms_normal.webp`. The GLB includes the arm surface properties and occlusion. |
| [FPS AK-74m animations](https://sketchfab.com/3d-models/fps-ak-74m-animations-94be8385c402474cacd39bc096c6ca14) by Cransh (ccransh) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Arm rig and grip template in the converted rifle. |
| [M4A1](https://sketchfab.com/3d-models/m4a1-40d8ef818c7549a896371cbb1f64fec6) by Firewarden3D | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Receiver, magazine, barrel and furniture in `vx24.glb`. Rear iron sight hidden at runtime. |
| [EoTech EXPS3-0 Holographic Weapon Sight Lowpoly](https://sketchfab.com/3d-models/eotech-exps3-0-holographic-weapon-sight-lowpoly-45e4fcdfb1b34756ab9e866564a12f66) by valterjherson1 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Isolated housing in `public/models/holo.glb`, rescaled with a project-authored ring and dot. |
| [Converted assets](https://github.com/cktang88/3d-fps/tree/a8ae6dc11cb0cd89e75b234fda37de2d0987c499/public/assets/models) by Kwuang Tang | Original licenses above and [MIT notice](public/credits.txt) | Intermediate grip, compression, baked AO and PBR texture processing. |
| [Meshoptimizer](https://github.com/zeux/meshoptimizer) by Arseny Kapoulkine | [MIT](public/licenses/meshoptimizer.txt) | GLB decoder supplied with Three.js. |

All four model licenses were verified against Sketchfab metadata. The pinned [provenance record](https://github.com/cktang88/3d-fps/blob/a8ae6dc11cb0cd89e75b234fda37de2d0987c499/README.md#L379-L412) describes the intermediate conversion. Use `fp/m4a1.glb` as `vx24.glb` with the two adjacent arm WebPs. Run `python3 tools/sight.py /path/to/weapons/optics.glb` for the holographic sight using the pinned revision. Only the holographic assembly is included. The new motion is authored in [rifle.ts](src/rifle.ts). No Fab motion data or source images are needed.

## Phase 1 gunfire and impacts

The brass profile, impact marks, flash, smoke and debris in [residue.ts](src/residue.ts) and [view.ts](src/view.ts) are project-original runtime effects. The rifle, incoming fire, metal and concrete impacts, brass contacts and stereo reflections in [audio.ts](src/audio.ts) use original Web Audio synthesis. [ballistics-fx.ts](src/ballistics-fx.ts) supplies shared contact timing. No external recordings, impulse responses, textures or additional licenses are required.

### Prism Exchange at dusk

The arena continues to reuse existing project materials where applicable. New local runtime material maps and the sky are derived from Poly Haven assets under [CC0 1.0](https://polyhaven.com/license):

| Source | Files under `public/textures/exchange/` |
|---|---|
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | `asphalt_02_{diff,nor_gl,arm}.ktx2` |
| [Concrete](https://polyhaven.com/a/concrete) | `concrete_{diff,nor_gl,arm}.ktx2` |
| [Rusty Metal Sheet](https://polyhaven.com/a/rusty_metal_sheet) | `rusty_metal_sheet_{diff,nor_gl,arm}.ktx2` |
| [Kloppenheim 06 (Pure Sky)](https://polyhaven.com/a/kloppenheim_06_puresky) | `kloppenheim_06_puresky.hdr` and `sky.webp` (log-encoded display panorama from `tools/exchange-sky.mjs`) |

Transit graphics, office windows, markings, freight labels and structures are generated locally in `src/exchange.ts`, `src/exchange-surfaces.ts` and `src/exchange-light.ts`. The screenshots in the comparison are local game captures.
