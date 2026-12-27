# Rift Signal overhaul

The goal is an original near-future industrial FPS that improves readable movement, feedback, art direction and mission pacing; no third-party game assets or audio are needed.

## Phase 0 — baseline and plan
- Baseline: `6d128d8` (main), Three.js 0.188.0, Vite, fixed-step TypeScript simulation and two-pass WebGL renderer. Existing map, input bindings, accessibility settings and deployment remain intact.
- Graphify: queried the existing 116-node graph (`src/graphify-out/graph.json`). `main.frame` owns the time step, `input.poll` normalizes actions, `sim.step` owns gameplay, `view.render` owns presentation, and `hud` consumes state/events. `RTK git status` confirmed a clean starting checkout.
- Context7: resolved `/mrdoob/three.js`, checked PerspectiveCamera `fov`/`updateProjectionMatrix()` and WebGLRenderer `clearDepth()` for the camera and two-pass renderer. Installed package is r188; its local implementation/types govern exact behavior.
- Work on `feat/bo2-overhaul`; preserve `main`. Separate changes by phase. No deployment until explicitly requested.

## Gates
1. Responsive virtual movement, aim and feedback. Keep the existing three-wave mission playable; add deterministic simulation/motion regression coverage and capture aim and sprint in browser.
2. Original tactical HUD, accessible contrast and responsive touch; validate radar and damage feedback.
3. Improved atmosphere and effects with performance budget; reuse assets and measure rather than add heavy effects blindly.
4. Mission pacing and enemy variation; maintain deterministic checkpoint and retry behavior. Sound should be original and respect volume/reduced-motion settings; validate completion in each supported browser.
5. Typecheck, unit tests, production build, browser smoke and scripted mission, performance measurement and independent visual review. Keep hardware/browser limitations explicit; 60 fps is a target, not a universal guarantee.

Use the requested skills where they are installed and applicable. Separate simulation, presentation and HUD edits to minimize conflicts. Avoid unrealistically claiming visual parity with another title.
