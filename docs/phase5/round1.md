# Phase 5 · Independent gameplay and visual audit · Round 1

VERDICT: APPROVED

The referee viewed the new Playwright MCP frames at equal image height beside the supplied files. The reference names below identify the attachments by unique clipboard filename prefix. Cargo uses the revised image, cropped to its inner 2668 × 1500 at (324, 64). The Mercs and SDC portraits document equipment and silhouettes only. Motion and light timing are gameplay checks. No menu or victory reference was supplied, so those states use the mission requirements and production baseline.

| Check | Playwright Capture | BO2 Reference | Gap Identified | Severity (Blocker / Minor) | Exact Fix (File/Subsystem) |
|---|---|---|---|---|---|
| Hip-fire | [hipfire_round1.png](hipfire_round1.png) | AN-94 418f53db | Muzzle and stock occupy similar proportions, with room for ammo at right. The support sleeve has less fabric detail. | Minor | Add subtle cuff stitching in tools/model.py. |
| Reflex sight | [ads_round1.png](ads_round1.png) | M27 c12a6eb6 | Thin housing around a centered dot. A narrow front cap is visible at the bottom. | Minor | Darken the upper cap in tools/model.py without moving the reticle. |
| Target indicator | [lock_round1.png](lock_round1.png) | Type 25 466b3e21 | Red diamond remains distinct on the soldier. Its span is slightly narrower than the reference indicator. | Minor | Retain contrast in src/style.css and keep the diamond inside the aperture. |
| Radar and recovery | [damage_round1.png](damage_round1.png), [regen_round1.png](regen_round1.png) | Type 25 466b3e21, AN-94 418f53db | The red arc clears the marker, and the edge tint and hostile contact disappear during recovery. The square map shows simpler wall footprints. | Minor | Refine the footprint outlines in src/hud.ts when adding navigable geometry. |
| Ammo and equipment | [combat_round1.png](combat_round1.png), [defense-1_round1.png](defense-1_round1.png) | AN-94 418f53db, Type 25 466b3e21 | The compact magazine and unlimited reserve indicator leave the center clear. One EMP row reflects the single functional streak. | Minor | Keep the glyph and counter synchronized with the actual streak in src/hud.ts. |
| Relay approach | [relay_round1.png](relay_round1.png), [defense-0_round1.png](defense-0_round1.png) | Celerium 942001bc | Decimal 3.2m label points to the console. Cool light and amber floor strips stay distinct. Overhead strips are brighter than the reference downlights. | Minor | Recess the ceiling strips in src/world.ts. |
| Container finish and haze | [hipfire_round1.png](hipfire_round1.png), [regen_round1.png](regen_round1.png) | Revised Cargo 89d41681 | Haze separates the distant towers. Bars, hazard paint and rust detail read clearly, though hardware repeats and the orange accents are less saturated than the buoy. | Minor | Vary side panels and closure hardware in src/world.ts. |
| Reflected light | [heavy_round1.png](heavy_round1.png), [restored-1_round1.png](restored-1_round1.png) | Plaza 0a27ec03 | Bright reflections break across the pavement and cyan lighting stays local. Some floor patches are more uniform than the reference. | Minor | Bias roughness along surface seams in src/world.ts. |
| Scout | [scout_round1.png](scout_round1.png) | Mercs b7ed9b80 | Hood, optical eye, angled rifle and harness remain distinguishable in the lane. Small cloth folds are subdued at combat distance. | Minor | Increase sleeve shading variation in src/infantry.ts. |
| Heavy | [heavy_round1.png](heavy_round1.png) | SDC 5eb7193b | Broad shoulders, reinforced helmet, cyan rig and lowered rifle distinguish the heavy. The pose is more upright than the running portrait. | Minor | Compare a moving stride before changing the torso lean in src/infantry.ts. |

## Production before and after

Direct side-by-side checks used paired 1440 × 900 production frames from the rebuilt 6d128d8 baseline and current build. These are separate from the live 1440 × 810 development mission.

| State | Before | After | Observation |
|---|---|---|---|
| Menu | [before-menu.png](comparison/before-menu.png) | [after-menu.png](comparison/after-menu.png) | The brief now refers to patrols. The existing illustration still includes aircraft. |
| Spawn | [before-hip.png](comparison/before-hip.png) | [after-hip.png](comparison/after-hip.png) | Infantry replace drones. Square radar moves to the upper left. The rifle clears the equipment display. See [hipfire_round1.png](hipfire_round1.png) against AN-94 418f53db. |
| Aim | [before-ads.png](comparison/before-ads.png) | [after-ads.png](comparison/after-ads.png) | The larger, thin optic opens the view around center. See [ads_round1.png](ads_round1.png) against M27 c12a6eb6. |
| Incoming fire | [before-incoming.png](comparison/before-incoming.png) | [after-incoming.png](comparison/after-incoming.png) | Both frames show 73 HP. The new arc indicates direction and the edge tint leaves the center clear. See [damage_round1.png](damage_round1.png) against Type 25 466b3e21. |

[after-hip.png](comparison/after-hip.png) is suitable as the default spawn regression reference. It has a clean 16:10 spawn composition, 100 HP, 24 rounds, 0/5 charge and no transient damage tint. The [prior overhaul reference](../../tests/reference/overhaul-spawn.webp) captures the earlier daytime drone build.

## Live mission evidence

Playwright MCP used normal development pilot inputs on port 5191 and the route from tools/mission.mjs with an extra stop at the first relay. No simulation state was injected. This is a scripted run, not an estimate of player completion time.

- [Start](menu_round1.png) → [incoming hit](damage_round1.png) → [73 HP and empty magazine](combat_round1.png) → [100 HP and 24 rounds](regen_round1.png). Recovery began 4.01 simulation seconds after the last hit.
- [Relay A prompt](stage-0_round1.png) at 3 kills → [defense](defense-0_round1.png) → [checkpoint](restored-0_round1.png) at 7 kills.
- [Relay B prompt](stage-1_round1.png) at 11 kills → [defense](defense-1_round1.png) → [checkpoint](restored-1_round1.png) at 15 kills. The pilot encountered reinforcements and triggered EMP during each defense.
- [Extraction prompt](stage-2_round1.png) at 20 kills and 69.32 simulation seconds → [Signal restored](won_round1.png). The mission reported both relays online and extraction complete.

Zero console errors, page exceptions or unhandled rejections. One Vite client warning reported the Three.js Source rename to TextureSource. The run overlapped separate test activity, so it supplies no isolated frame-rate estimate. The verdict covers the visual comparisons and full gameplay route only.
