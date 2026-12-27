# Rift Signal

[Play Kestrel Station](https://alejandro-strada.github.io/rift-signal/)

A single-player browser FPS set in a canyon relay station. Destroy the Wardens guarding each sector, approach the yellow ring, then use the console. Restore both relays and extract at the north wall. Red contacts on the radar indicate drones. Move sideways when the sensor brightens. After four seconds without damage your health begins to recover.

| Action | Desktop | Standard controller |
|---|---|---|
| Move and look | WASD and mouse | Left and right sticks |
| Aim and fire | Right and left mouse buttons | LT and RT |
| Jump and crouch | Space and C | A and B |
| Sprint | Shift | Press left stick |
| Reload and interact | R and E | X and Y |
| Pause | Esc or P | Start |

Use landscape on touchscreens. Drag on the right to look. Push the left stick fully forward to sprint. Settings include IJKL movement, aim sensitivity, inversion, reduced motion, higher HUD contrast, master volume and graphics. Difficulty applies to a new mission. Settings persist locally. Checkpoints last only for the current session.

## Development

Use Node 24 or a compatible newer release. Run `npm ci`, then `npm run dev`. For production run `npm test`, `npm run build` and `npm run preview`. Serve the contents of dist over HTTP. No keys, accounts or external asset services are required to play.

See [Testing](TESTING.md), [compatibility](BROWSER_COMPATIBILITY.md), [performance](PERFORMANCE.md), [review](VISUAL_REVIEW.md) and [progress](PROGRESS.md).

![Opening view from the deployed game](tests/reference/spawn.webp)
