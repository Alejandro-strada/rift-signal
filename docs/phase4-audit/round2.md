# Phase 4 referee · Round 2

VERDICT: REJECTED

References are the supplied files, identified by their unique clipboard filename prefixes. Mercs = `b7ed9b80`, SDC heavy = `5eb7193b`. The referee viewed live captures and references side by side at equal height, preserving aspect ratios. The portraits supply character and equipment evidence only. Optical emission, smoke, flash and tracer behavior are judged against the written brief.

| Check | Playwright Capture | BO2 Reference | Gap Identified | Severity (Blocker / Minor) | Exact Fix (File/Subsystem) |
|---|---|---|---|---|---|
| 1. Standard | [standard_round2.png](standard_round2.png) | Mercs | Hood, bright optical eye, red camouflage, sleeve bands, staggered legs and knee inserts are visible. Small belt attachments have less variation than the portrait. | Minor | Vary pouch flap shapes in src/infantry.ts uniform. |
| 2. Scout | [scout_round2.png](scout_round2.png), [standard_round2.png](standard_round2.png) | Mercs | Narrower outline, blue-gray fabric, diagonal harness and antenna distinguish the scout. Dark cloth and webbing merge at the chest in shadow. | Minor | In src/infantry.ts add a muted rim to the strap and a lighter buckle. |
| 3. Heavy | [heavy_round2.png](heavy_round2.png) | SDC heavy | Badged shoulder plates, a reinforced helmet, cyan rig light, boot contact shadow and shaped knee inserts read independently. Visor and chest panels have weaker relief than the portrait. | Minor | Add edge highlights to visor trim and rig stitching in src/infantry.ts. |
| 4. Rifle and grip | [heavy_round2.png](heavy_round2.png), [scout_round2.png](scout_round2.png) | SDC heavy, Mercs | The lowered pose exposes the rifle from above. At x 420–485, y 330–440 in the heavy capture, the top reads as a continuous dark rectangular slab. The new muzzle opening is visible but the receiver, handguard and gripping fingers lack separation. | Blocker | In src/infantry.ts separate the receiver and handguard profiles, expose raised sight hardware and rail ridges with contrasting edges, and wrap separate glove shapes around the fore-end. |
| 5. Smoke and flash | [damage_round2.png](damage_round2.png), [tracer_round2.png](tracer_round2.png), [afterglow_round2.png](afterglow_round2.png) | Mercs, written VFX brief | Orange spill illuminates the shooter, smoke and nearby ground. Residual smoke is faint once the warm core fades. | Minor | Retain bounded illumination and consider slightly more smoke contrast after the peak in src/view.ts. |
| 6. Tracer | [flash_round2.png](flash_round2.png), [tracer_round2.png](tracer_round2.png) | Mercs, written VFX brief | Straight, narrow projectile streak visible in lateral movement. Perspective shortens the visible trail as the camera turns toward the shooter. | Minor | Preserve the current trace width and camera clearance in src/view.ts. |

Fresh Playwright MCP runs at 1440 × 810 used ordinary development pilot inputs. The main route covered [hip-fire](hipfire_round2.png), [ADS](ads_round2.png), damage and three kills before activating relay A. The pilot closed on heavy 101 and scout 100 without firing during defense. Separate runs captured the standard and incoming fire. Three seconds of return fire measured 60.00 FPS and 16.8 ms p95 frame interval. Zero console or page errors. Four restarts each yielded 78 geometries, 32 textures, 93 materials and 31 programs after 1.2 seconds firing and 500 ms settling. These samples do not exclude long-term leaks.

Other captures: [menu](menu_round2.png), [damage](damage_round2.png), [combat](combat_round2.png).
