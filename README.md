# Rift Signal

**[Play Rift Signal on GitHub Pages](https://alejandro-strada.github.io/rift-signal/)** · [Asset credits](ASSETS.md)

Rift Signal is a first-person shooter built with Three.js. Play a local 6v6 match alongside five bot teammates, defend a courtyard, or fight through the full Kestrel Station mission. All three modes run in a WebGL 2 browser without an account or installation.

![First-person view of Prism Exchange with the VX-24](docs/loadout/field.png)

## Quick start

1. [Open the game](https://alejandro-strada.github.io/rift-signal/) and choose an operator and weapon with the arrows.
2. Select **Prism Exchange** for 6v6, **Kestrel Courtyard** for a short defense, or **Kestrel Station** for the full mission. Selecting a card starts the game.
3. Move with **WASD**, hold the **right mouse button** to aim, and use the **left mouse button** to fire. Press **P** to pause or return to the menu.

## Loadout

Use the arrows to change your operator and primary weapon in the live preview. Rook wears olive, Nyx has a blue visor and Flint wears a tan helmet. The operator determines your glove color. Only the weapon changes your combat stats. The browser remembers both selections when local storage is available.

| Weapon | Sight | Magazine | Fire | Reload |
|---|---|---|---|---|
| VX-24 | Holographic | 24 | Automatic, 600 RPM | 1.35 s |
| Kite-32 | Reflex | 32 | Automatic, 900 RPM | 1.16 s |
| Atlas-12 | Magnified scope | 12 | Semi-automatic, click for each shot | 1.68 s |

Each weapon has its own recoil, zoom and aiming speed. Sprinting interrupts a reload. Watch the magazine and support hand as you reload, or enable **Reduced motion** in Settings to limit camera movement.

[View the Atlas-12 scope](docs/loadout/scope.png) · [Compare bot stances](docs/loadout/stances.png)

![Loadout preview](docs/loadout/menu.png)

## Choose a mode

**Prism Exchange · 6v6 Bots** starts a local team deathmatch. You and five cyan-marked teammates race six opponents to 30 eliminations. Friendly fire is disabled. Respawns take 2.6 seconds. Use the central crystal to orient yourself, flank through the outer streets or duck behind low barriers to break sight lines.

Both squads slide across openings, duck behind barriers, and go prone for long shots. A bot that loses sight of you may investigate your last position or nearby gunfire. Watch for a reload before pushing.

Select **Settings → Graphics → High** for live pavement reflections, light shafts and steam. Ultra increases reflection and shadow resolution. [Compare the two environments](docs/prism/compare.html) with the local development server running.

![Prism Exchange at dusk](docs/prism/dusk.png)

**Kestrel Courtyard · Relay Assault** is a short defense mission. Clear the three guards, approach Relay A, press **E**, and defend the console for 16 seconds. The courtyard features evening sunlight, weathered steel and damp concrete. Select **Settings → Graphics → High** for live reflections.

**Kestrel Station · Start mission** takes you through the full station. Restore both relays, defend them against Scout and Heavy reinforcements, then reach extraction.

Watch the radar for recent enemy fire. Five eliminations charge an EMP pulse. Press **Q** to trigger it. Health starts recovering after four seconds without damage.

## Controls

| Action | Desktop | Standard controller |
|---|---|---|
| Move and look | WASD and mouse | Left and right sticks |
| Aim and fire | Right and left mouse buttons | LT and RT |
| Jump and crouch | Space and C | A and B |
| Sprint / slide | Shift / press C while sprinting | Press left stick / B while sprinting |
| Go prone and crawl | Hold Z | Hold right stick button |
| Reload and interact | R and E | X and Y |
| EMP pulse (when charged) | Q | LB |
| Pause | Esc or P | Start |

Use landscape on touchscreens. Drag on the right to look. Push the left stick fully forward to sprint. Press ↓ during a sprint to slide, hold ↓ to crouch or hold Z to go prone. Tap PULSE when the ability is charged. Settings include IJKL movement, aim sensitivity, inversion, reduced motion, higher HUD contrast, master volume and graphics. Difficulty applies to a new mission. Settings persist locally. Checkpoints last only for the current session.

## Development

Use Node.js 24 or a compatible newer release. From the repository root, run

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To test and preview a production build, run

```sh
npm test
npm run build
npm run preview
```

Serve the contents of `dist/` over HTTP. No keys, accounts or external asset services are required to play.

See [Testing](TESTING.md), [compatibility](BROWSER_COMPATIBILITY.md), [performance](PERFORMANCE.md), [review](VISUAL_REVIEW.md) and [progress](PROGRESS.md).

## Publishing

The source lives on `main`. GitHub Pages serves the root of `gh-pages`. After testing, publish the contents of a clean `dist/` build to that branch with `.nojekyll`, including the [public credits](https://alejandro-strada.github.io/rift-signal/credits.txt) and license files. The build uses relative URLs for the `/rift-signal/` project path.
