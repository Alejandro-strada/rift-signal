# Rift Signal

**[Play Rift Signal on GitHub Pages](https://alejandro-strada.github.io/rift-signal/)** · [Asset credits](ASSETS.md)

Rift Signal is a single-player browser shooter set at Kestrel Station, a communications outpost in a canyon. Open the game in a WebGL 2 browser and choose a mission. No installation or sign-in is required.

![Relay Assault in the courtyard at Kestrel Station](docs/relay/courtyard.jpg)

## Choose a mission

**Relay Assault** is the short Phase 1 encounter. Clear the three guards, approach Relay A, press **E**, and defend the console for 16 seconds. This mode features the VX-24 rifle with animated arms and a holographic sight, a rigged enemy patrol, and a courtyard with evening sunlight, weathered steel and damp concrete. Select **Settings → Graphics → High** for live reflections.

**Start mission** takes you through the full station. Restore both relays, defend them against Scout and Heavy reinforcements, then reach extraction.

Watch the radar for recent enemy fire. Five defeats charge an EMP pulse. Press **Q** to trigger it. Health starts recovering after four seconds without damage.

## Controls

| Action | Desktop | Standard controller |
|---|---|---|
| Move and look | WASD and mouse | Left and right sticks |
| Aim and fire | Right and left mouse buttons | LT and RT |
| Jump and crouch | Space and C | A and B |
| Sprint / dive | Shift / press C while sprinting | Press left stick / B while sprinting |
| Reload and interact | R and E | X and Y |
| EMP pulse (when charged) | Q | LB |
| Pause | Esc or P | Start |

Use landscape on touchscreens. Drag on the right to look. Push the left stick fully forward to sprint. Tap PULSE when the ability is charged. Settings include IJKL movement, aim sensitivity, inversion, reduced motion, higher HUD contrast, master volume and graphics. Difficulty applies to a new mission. Settings persist locally. Checkpoints last only for the current session.

## Development

Use Node 24 or a compatible newer release. Run `npm ci`, then `npm run dev`. For production run `npm test`, `npm run build` and `npm run preview`. Serve the contents of dist over HTTP. No keys, accounts or external asset services are required to play.

See [Testing](TESTING.md), [compatibility](BROWSER_COMPATIBILITY.md), [performance](PERFORMANCE.md), [review](VISUAL_REVIEW.md) and [progress](PROGRESS.md).

## Publishing

The source lives on `main`. GitHub Pages serves the root of `gh-pages`. After testing, publish the contents of a clean `dist/` build to that branch with `.nojekyll`, including the [public credits](https://alejandro-strada.github.io/rift-signal/credits.txt) and license files. The build uses relative URLs for the `/rift-signal/` project path.
