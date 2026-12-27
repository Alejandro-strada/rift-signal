# Frame pacing
Reference host: Apple M4 Pro, 24 GB, Chrome 159.0.8154.113 headless, ANGLE Metal. Production preview, 1920 × 1080 viewport at device scale 1. The player stood at spawn on Recruit while the first wave attacked. Each sample followed a 1.5 second warmup and covered six seconds of requestAnimationFrame intervals.

| Preset | Drawing buffer | Mean FPS | p95 interval (ms) | JS heap (MB) |
|---|---|---:|---:|---:|
| Low | 1305 × 734 | 60.2 | 16.8 | 25.0 |
| Medium | 1632 × 918 | 60.1 | 16.8 | 23.1 |
| High | 1920 × 1080 | 60.1 | 16.7 | 20.4 |
| Ultra | 1920 × 1080 | 60.1 | 16.7 | 20.8 |
| Auto | 1920 × 1080 | 60.1 | 16.7 | 20.5 |

The profiles are near the display cadence. Small differences are sampling noise. These are short opening-scene samples. Results exclude asset loading and cannot establish sustained full-mission, mobile, CPU-only or GPU-only performance. Chrome heap estimates exclude GPU allocations. The largest JavaScript chunk is approximately 670 kB minified, 175 kB gzip. Vite emits a size warning. The complete static build is about 2 MB on disk.

The renderer batches architecture, reuses effects and shares geometry and materials across missions. Presets scale shadows, resolution, texture filtering, far plane, environmental intensity, small stones and particle counts. Auto samples every two seconds, reduces resolution below 48 fps and can lower the preset. It restores resolution above 57 fps. ACES tone mapping is shared. No independent postprocessing chain, per-object mesh LOD, compressed GPU textures or GPU timestamp profiling was validated.

A repeat against the public GitHub Pages URL with FPS_GATE=55 passed all five settings. High reached 60.1 fps at 1920 × 1080 and 16.7 ms p95. Across the five configurations, p95 ranged from 16.7 to 16.8 ms.

## Overhaul branch (local preview)
Same Apple M4 Pro, Chrome 159, ANGLE Metal, 1920×1080 viewport; 1.5 s warmup, six-second opening-combat samples, run sequentially after the browser suite. `FPS_GATE=55` passed all five settings.

| Preset | Drawing buffer | Mean FPS | p95 interval (ms) | JS heap (MB) |
|---|---|---:|---:|---:|
| Low | 1305×734 | 60.13 | 16.8 | 20.62 |
| Medium | 1632×918 | 60.07 | 16.8 | 22.35 |
| High | 1920×1080 | 60.06 | 16.7 | 25.38 |
| Ultra | 1920×1080 | 60.13 | 16.8 | 25.72 |
| Auto | 1920×1080 | 60.09 | 16.8 | 19.15 |

These short desktop opening samples meet the 60 fps target on this host; they do not prove prolonged performance on other browsers/devices or GPU memory use. Local emission sprites and effect pools avoid a full-screen bloom pass. The final production JS bundle is 691.59 kB, 182.41 kB gzip (Vite size advisory remains).

A development-only repeat/restart audit sampled six rendered gameplay sessions. All samples reported 75 geometries, 27 textures, 87 distinct materials and 30 shader programs. No growth in these counts occurred across the tested opening combat and reset path; this is not an exhaustive leak scan.
