# Kestrel Station · Phase 5 QA

[Independent referee verdict and image pairs](round1.md) · [Extraction](won_round1.png) · [Frame measurements](profiles.json)

## Production builds

The baseline is a fresh archive of 6d128d8. The infantry build is 0e0b785. Both use the same dependency lock and local toolchain. The paired Chrome captures used High graphics, Standard difficulty and a 1440 × 900 viewport. Both incoming-fire frames show 73 HP. The exact idle animations and event timing differ.

| View | Original | Final |
|---|---|---|
| Hip fire | ![Original hip fire](comparison/before-hip.png) | ![Final hip fire](comparison/after-hip.png) |
| Aim | ![Original ADS](comparison/before-ads.png) | ![Final ADS](comparison/after-ads.png) |
| Incoming fire | ![Original damage](comparison/before-incoming.png) | ![Final damage](comparison/after-incoming.png) |

## Performance

Chrome 159, Apple M4 Pro, ANGLE Metal, 1920 × 1080 viewport. The production previews ran sequentially after browser QA. The project profiler selects difficulty 0, waits 1.5 seconds after starting, then measures requestAnimationFrame intervals for six seconds per setting. The acceptance threshold is 55 FPS or more and a p95 frame interval no greater than 33.4 ms. Lower intervals are better. The refresh ceiling and short samples limit conclusions about GPU capacity or sustained load.

| Preset | Original FPS | Final FPS | Original p95 ms | Final p95 ms |
|---|---:|---:|---:|---:|
| Auto | 60.1 | 60.1 | 16.8 | 16.7 |
| Low | 60.1 | 60.1 | 16.7 | 16.8 |
| Medium | 60.1 | 60.1 | 16.8 | 16.8 |
| High | 60.0 | 60.0 | 16.8 | 16.7 |
| Ultra | 60.1 | 60.0 | 16.8 | 16.8 |

The main JavaScript chunk grew from 670.42 to 712.43 kB, or 174.90 to 190.43 kB gzip. Both production builds emitted Vite's size advisory. Six Chrome restarts retained 78 geometries, 32 textures, 93 materials and 31 programs. These counts cover the sampled route only.

## QA results

- All 24 tests passed in three files. TypeScript and Vite passed. The runtime dependency audit reported zero known vulnerabilities.
- Production smoke passed Chrome 159, Chromium 161, Firefox 162, WebKit 27.2 and WebKit touch. Controls, settings persistence, pause, graphics changes and restart were exercised. Synthetic gamepad, preference recovery and WebGL failure checks passed.
- Chrome gameplay passed camera, sight, sprint, dive, hit, critical and defeat checks. The [independent mission](round1.md) verified 4.01 seconds to health recovery onset, zero errors and a Three.js Source rename warning. Its extra stop makes its simulation time different from the cross-engine runs.
- Seven simulated touch layouts from [320 × 568](touch-320.png) to 1024 × 768, including [568 × 320](touch-568.png), showed no out-of-bounds or overlapping controls and HUD panels at spawn. Physical phones and controllers remain untested.
- Chrome offline audio rendered ten seconds of stereo at 48 kHz with 100 scheduled requests, including 80 simultaneous requests. Peak 0.919, RMS 0.087, zero nonfinite samples and 24 peak active voices. This checks signal integrity only.
- Initial image regression failed on the former daytime drone reference at 51.89 mean absolute RGB difference. The referee [reviewed and accepted the new spawn](round1.md). The original and interim files remain available. A separate Chrome smoke rerun against the new reference scored 2.68 for the menu and 0.79 at spawn, both below the unchanged limit of 10.

### End-to-end mission

The development pilot used movement and action inputs. Each run encountered reinforcements, fired EMP at both relays and reached extraction with 20 defeats and no recorded page or console errors. Times are simulation seconds.

| Engine | Time | Ending health |
|---|---:|---:|
| Chromium | 63.60 | 100 |
| Firefox | 61.08 | 47.6 |
| WebKit | 60.91 | 55.9 |

See [testing instructions](../../TESTING.md). Run the profiler alone with FPS_GATE=55 on each preview. The visual references remain local. No deployment or push was performed.
