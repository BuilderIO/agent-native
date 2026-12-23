# Opening a large YAML file

December 19, 2026 · Apple M2 Pro · macOS 26.5.2 (25F84) · arm64

[All 32 measured launches](trials.json) give the earliest and latest plausible times in milliseconds, in round order. Take the median of each endpoint separately and round outwards. The bounds describe screen sampling uncertainty, not statistical confidence. We measured readable text, without testing input, syntax highlighting or indexing readiness.

| App          | Version | First run (ms), excluded |
| ------------ | ------- | ------------------------ |
| CodeEdit (C) | 0.3.6   | 4294.2527–4348.2379      |
| VS Code (V)  | 1.106.2 | 9371.536–9431.8367       |
| Lapce (L)    | 0.4.6   | 2378.3464–2428.9471      |
| Zed (Z)      | 0.174.6 | 3862.933–3919.598        |

These launches don’t earn a speed grade. The [visible edit test](../m2/README.md) used the same four versions with an already open repository lockfile of the same size and line count.

## Recreate the file

Run this Python in an empty temporary folder. It matches the size and line count of the earlier editing workload, with synthetic package names and different parsing complexity.

```python
header="lockfileVersion: '9.0'\n\nsettings:\n  autoInstallPeers: true\n  excludeLinksFromLockfile: false\n\npackages:\n"
n=46213-header.count('\n')
q,r=divmod(1865108-len(header),n)
fixture=(header+''.join(
    ("  'sample-%05d@1.0.0': {} # "%i)
    .ljust(q-1+(i<r),'a')+'\n'
    for i in range(n)
)).encode()
with open('pnpm-lock.yaml','xb') as f:
    f.write(fixture)
```

## Repeat the measurement

1. Reuse one local APFS copy of each app. Launch serially with a new temporary home, config and cache each time. Pass the file as the sole document. Warm up in CVLZ order, then run VZCL, ZLVC, LCZV, CVLZ twice. Wait 600 ms between launches. Leave system caches intact.
2. For VS Code use fresh user-data and extension directories with extensions, welcome, updates, telemetry and release notes disabled. For the other apps isolate home access and restrict network to localhost. Lapce ran with `-n -w`, 9 pt text and 11 pt UI. Its plugin and terminal warnings left both keys readable.
3. Start a Swift observer before launch. Record monotonic time just before starting each process. Poll the window list for its first visible layer-zero window at least 600 × 350 points with 3.5 ms sleeps. Capture the top-left 780 × 200 pixels at nominal resolution with 10 ms sleeps between grabs, logging each start and end. Sample for 2.2 seconds after detection with a 20-second timeout.
4. Find the first frame showing both `lockfileVersion` and `settings` in the document. Use the preceding blank capture’s start as the lower bound and the readable capture’s end as the upper bound. When the first capture already shows both keys, use the last unsuccessful window poll’s start instead. This happened for all 24 launches outside VS Code. All eight VS Code launches showed blank frames first.
5. Check file bytes after each launch. All 32 measured launches succeeded without retries or changed files. The Mac was active. A single first run cannot establish cold-start performance. Browser-based code-server has a different launch sequence and was excluded.
