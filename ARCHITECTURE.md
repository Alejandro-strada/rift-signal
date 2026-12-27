# Runtime
A static single-player client. Coordinates use metres, Y up, initial view along negative Z. The simulation owns movement, collision, damage and progression. The renderer and sound mixer consume transient events. The map provides the same building bounds to the level generator and simulation. Keyboard, mouse, touch and controller inputs converge before simulation. Use fixed steps for physics, render on animation frames. WebGL 2 is the baseline. Avoid adding a second backend without equivalent tests.

## Boundaries
- map.ts and types.ts define the shared metres, event and action contracts.
- sim.ts uses a 90 Hz accumulator driven by main.ts with 100 ms maximum catch-up. A custom kinematic cylinder, vertical integration and analytic segment tests cover the compact static level. Hovering enemies follow a shared visibility graph. Their attacks sample a target before firing so a moving player can dodge.
- world.ts builds the station once using seeded detail and instanced batches. models.ts loads two local GLBs and generates shared fabric and armor textures. view.ts renders the world and weapon in separate depth passes. Effects reuse particles, fragments and drone clones across retries.
- input.ts normalizes device actions and validates locally stored preferences. main.ts owns modal transitions, pointer lock, the animation loop and automatic resolution changes. hud.ts projects objectives and plots relative contacts. audio.ts synthesizes short spatial cues and continuous wind.
- tools/mission.mjs uses a development-only pilot to supply input and inspect state. Production builds omit this interface. No network game state, analytics or server secrets.

WebGL 2 with ACES tone mapping is the tested path. A custom collision model suits this static arena. WebGPU, a separate physics engine and post-processing chains remain outside this release.
