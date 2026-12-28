# Rift Signal asset register

The game reads local copies at runtime. Original work below belongs to the existing game project and is used in that project. No new public license is granted for it. CC0 applies only to the listed Poly Haven assets.

| Shipped asset | Source and modifications | License |
|---|---|---|
| `public/models/station.glb` | Original Kestrel Station layout in [map.ts](src/map.ts) and [station.ts](tools/station.ts). Instanced buildings, crates, dishes, apron, relays, signage and cliffs. [world.ts](src/world.ts) binds painted PBR materials and contact shading. | Project original |
| `public/models/patrol.glb` | Original [patrol.ts](tools/patrol.ts) uniforms, footwear, weapon, rig and cloth maps. [infantry.ts](src/infantry.ts) animates the eight joints at runtime. Scout and heavy outfits are for the full mission. | Project original |
| `public/models/pulse.glb` | Original VX-24, support arm, grip hand, magazine, optics and shroud from [model.py](tools/model.py). [models.ts](src/models.ts) applies local wear and textile detail. | Project original |
| `public/models/warden.glb` | Legacy unused sentry from [model.py](tools/model.py). | Project original |
| `public/textures/diff.ktx2` | Poly Haven [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02), 1K diffuse, sRGB | [CC0 1.0](https://polyhaven.com/license) |
| `public/textures/nor_gl.ktx2` | Same [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02), 1K OpenGL normal, linear | [CC0 1.0](https://polyhaven.com/license) |
| `public/textures/arm.ktx2` | Same [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02), linear packed channels. The floor samples red for occlusion and green for roughness. | [CC0 1.0](https://polyhaven.com/license) |
| `public/textures/sunset.hdr` | Poly Haven [Industrial Sunset 02](https://polyhaven.com/a/industrial_sunset_02). Linear 4×4 box average of 1K Radiance source to 256×128 RGBE for image-based lighting. The visible sky is original. | [CC0 1.0](https://polyhaven.com/license) |
| Shells, particles, smoke, reticle, lights and HUD | [view.ts](src/view.ts), [finish.ts](src/finish.ts), [hud.ts](src/hud.ts), [world.ts](src/world.ts), `public/mark.svg` | Project original |
| Music, ambience, gunfire, impact, casing and control sounds | [audio.ts](src/audio.ts), synthesized with Web Audio | Project original |
| `public/key.webp` | Existing title illustration generated for Rift Signal with OpenAI ImageGen | Project artwork under applicable OpenAI terms |
| Barlow Condensed and IBM Plex Mono | Fontsource packages | SIL OFL 1.1, [Barlow](public/licenses/barlow-condensed.txt) and [IBM Plex](public/licenses/ibm-plex-mono.txt) |
| Three.js and loaders | [Three.js](https://github.com/mrdoob/three.js) | [MIT](public/licenses/three.txt) |
| Basis Universal transcoder | [Basis Universal](https://github.com/BinomialLLC/basis_universal), distributed through Three.js | [Apache 2.0](public/licenses/basis.txt) |

## Rebuilding

With Vite running, run `node tools/bake.mjs http://localhost:5173` using the actual dev origin. This exports station and patrol GLBs via local Chrome. Rebuild after moving cover in the map. Run `blender -b --factory-startup -P tools/model.py -- --weapon-only` for the view model. Use a fresh background Blender process.

Keep source JPEGs and HDR panoramas outside the repository. The floor conversions used Basis Universal 1.16.3 with `-ktx2 -mipmap -q 170`, `-srgb` for diffuse and `-linear` for the two data textures. The HDR probe and GLB-embedded details retain their own formats.
