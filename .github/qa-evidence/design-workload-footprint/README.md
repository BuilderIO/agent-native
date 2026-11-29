# Design workload footprint on Linux Chromium

The workload definitions follow Marc Edwards’s [Design tool memory usage](https://bjango.com/articles/designtoolmemory/). His 2023 measurements used macOS on an M1 Pro with 32 GB RAM. This Linux run measures the Design production build in a fresh Chromium process. It establishes a baseline for Design. A contemporary cross-tool ranking requires measurements on matching hardware and the same accounting basis.

## Empty documents

Main revision df860c79fb1c, Chromium 153.0.8010.12, 1280 × 800 CSS-pixel viewport, device pixel ratio 1, isolated hosted server and database. Each open document was a separate design project and browser tab. The sole screen in each document had a 512 × 512 fixed frame and an empty authored body. The harness checked the rendered card and body dimensions and continued to verify the body after reactivation. After each opening stage the browser settled for two seconds. Each PSS figure is the median of three samples taken 400 ms apart. Process-tree PSS counts shared resident pages proportionately and includes attributable renderer, GPU and worker memory. RSS double-counts shared memory. Page-isolate JS heap was sampled separately without forcing GC. It excludes non-page isolates and native allocations.

| Open documents | Median process-tree PSS (MB) | Median private resident memory (MB) | Page-isolate JS used (MB) |
| ---: | ---: | ---: | ---: |
| 0 (dashboard) | 672.58 | 446.11 | 45.82 |
| 5 | 2,117.07 | 1,856.78 | 492.79 |
| 10 | 3,750.51 | 3,451.15 | 1,056.73 |
| 15 | 5,319.59 | 4,981.44 | 1,682.14 |
| Closed to dashboard | 790.14 | 567.45 | 90.22 |
| Reopened first document | 915.74 | 701.22 | 154.89 |

Across 15 new documents, the endpoint slope was 309.80 decimal MB of process-tree PSS per document. The first frame was ready in 2.35 s, the fifteenth in 8.51 s and the reopened frame in 2.16 s. The 30 tab-to-verified-body reactivation probes had a median of 12.8 ms (range 6.0–49.6). One independent browser session is represented here.

[Exact observations](./empty-session-1.ndjson) · [Benchmark run](https://github.com/BuilderIO/agent-native/actions/runs/46323820166) · [Initial calibration](https://github.com/BuilderIO/agent-native/actions/runs/46323237338)

The initial calibration supplied canvas-frame geometry but omitted the fixed-height screen metadata used by the editor. Its initial preview was 512 px tall and later became 900 px. The calibration stopped at the failing reactivation check, and none of its observations are pooled into the fixed-geometry table.
