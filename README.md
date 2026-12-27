# Rift Signal

[Play the currently published Kestrel Station release](https://alejandro-strada.github.io/rift-signal/) · The overhaul on this development branch is not yet published.

A single-player browser FPS set in a canyon relay station. Clear each sector of fictional Wardens, approach the amber relay marker, and activate the console. Defend the 16-second restorations against Scout and Heavy reinforcement waves, then reach extraction after both relays are restored. Recent enemy fire appears temporarily on the radar. Earn one virtual EMP pulse after five drone defeats; activate it when ready. After four seconds without damage your health begins to recover.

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

![Opening view from the previous deployed release](tests/reference/spawn.webp)
