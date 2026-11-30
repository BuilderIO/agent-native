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

## Rendered source SVGs

Each tab held one SVG nested in a Design screen. All 15 copies rendered their expected shapes and reactivated in each case. Descendants of source SVGs are absent from the normal layer projection. The UI was unable to select the marked child in each case, so the table measures source rendering. Separately authored native objects are needed to compare individual layer overhead.

| Document | 0, 5, 10, 15 documents, process-tree PSS (GB) | Reactivation median | Load to verified frame median |
| --- | --- | ---: | ---: |
| 2,048 circles | 0.670, 2.262, 4.002, 5.620 | 19.0 ms | 4.94 s |
| Single path with 2,048 cubics | 0.667, 2.139, 3.808, 5.218 | 13.3 ms | 4.69 s |
| Ghostscript Tiger | 0.674, 2.251, 4.021, 5.384 | 18.2 ms | 4.53 s |

This Ghostscript Tiger input is the standard Wikimedia source with 240 paths and 241 groups. Its SHA-256 is 5211e169283f43ab8ad7ea7998d917d5fbb3c568ac85c1a0217e86792822684d. The article supplies a raster illustration and describes roughly 1,000 paths. These inputs therefore cannot support exact historical parity. [Source](https://upload.wikimedia.org/wikipedia/commons/f/fd/Ghostscript_Tiger.svg) · [Stage observations](./source-svg) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46324014581)

## Single-document raster and text workloads

The image fixture used 300 distinct, deterministically generated 1024 × 1024 RGB PNGs, uploaded through the Design image action. Their CSS display size was 32 × 32 px across a 512 px canvas. At each stage the test decoded every image, checked its native dimensions, and read a distinct source pixel signature for every image after decoding. The source-seeded text fixture used one editable preformatted HTML element per copy. The 1,276,201-byte public-domain novel becomes 1,253,868 UTF-8 bytes after HTML newline normalization. At every stage and reopen the harness compared every text box’s full SHA-256. Both workloads completed a native layer selection, opacity write, independent saved-source read and reload.

| Fixture / stage | Single empty document | 1 | 5 | 10 | 15 | Closed to dashboard | Reopened |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Novel boxes, PSS (GB) | 0.824 | 1.160 | 1.604 | 2.136 | 3.830 | 3.829 | 3.181 |

| Fixture / stage | Single empty document | 100 | 200 | 300 | Closed to dashboard | Reopened |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Unique images, PSS (GB) | 0.810 | 1.500 | 1.526 | 1.640 | 1.281 | 1.494 |

These first runs used the normal saved-source action to load each object count. They do not measure native clipboard paste or the duplicate shortcut. Natural memory captures begin two seconds after the route settles; post-close values can include pending collection and caches. [Raw stage observations](./media-and-text) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46324017441) · [Novel source](https://raw.githubusercontent.com/GITenberg/Moby-Dick--Or-The-Whale_2701/bdf1948e6cd00963730971e5624e764a35f238c3/2701-0.txt)

## Attempted preview-worker allocation reduction

Allocating preview workers on demand reduced 15-document worker counts from 45 to 30 on four logical CPUs. The two complete control sessions ended at 4.935 and 5.406 GB PSS. The three candidate sessions ended at 5.507, 5.652 and 5.574 GB. The control runner’s third session stopped before the zero measurement when a transient Chromium PID exited between enumeration and access. All 15 documents reported visible in this headless measurement. The experiment found fewer worker targets without a process-footprint reduction. Separate runners and variable load timings limit the speed comparison. The product candidate was withheld. [Paired workload](https://github.com/BuilderIO/agent-native/actions/runs/46324429424) · [Per-session observations](./preview-worker-comparison)

## Native editable vector ladder

An independently selectable Design path stored all 2,048 cubic segments. Opening 5, 10 and 15 documents raised browser process-tree PSS from 0.654 GB on the dashboard to 2.181, 3.845 and 5.434 GB. The endpoint slope was 319 MB per document. The closed and reopened stages measured 0.807 and 0.912 GB. Median time to a verified rendered frame was 4.83 s, and median reactivation across 30 checks was 17.2 ms. Selecting the path took 571 ms. Changing its opacity and verifying the saved source took 941 ms. A reload independently confirmed the edited opacity. [Raw records](./native-vectors/editable-path-1.ndjson) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46324860921)

The reconstructed Tiger uses 240 independent editable paths and 241 group layers. The test compared rasterized output with the original Ghostscript Tiger in Chromium at 512 × 512, with zero root-mean-square pixel error. The first session verified 14 complete documents. The fifteenth returned 230 paths during loading and the run stopped before its endpoint measurement. The first native circle attempt likewise sampled 1,861 identities during opening. Both observations prompted waiting for iframe load completion and verifying every object count before sampling memory. [Tiger run](https://github.com/BuilderIO/agent-native/actions/runs/46325217255) · [Raw records](./native-vectors)

## Blank browser, application shell and empty editor

Each row ran in its own headed Chromium process on the same hosted Linux runner. Data are decimal GB of process-tree PSS. The starting page was about:blank for the browser control and Design home for the application controls. The 5, 10 and 15 counts include that first tab. All fifteen pages reported visible in this Xvfb/Playwright setup, and no page reported being discarded. Renderer PSS includes the renderer's JavaScript, DOM and native allocations. Renderer and page-isolate numbers therefore overlap.

| Surface | Starting PSS | 5 | 10 | 15 | 15-document renderer PSS | 15-document page-isolate JS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| about:blank | 0.404 | 0.462 | 0.514 | 0.571 | 0.290 | 0.016 |
| Design home | 0.739 | 1.671 | 2.564 | 3.374 | 2.894 | 0.608 |
| Empty Design editor | 0.750 | 2.255 | 3.943 | 5.450 | 4.975 | 1.695 |

Returning to one dashboard after 15 editors produced 1.077 GB, and reopening one editor produced 1.145 GB. Median reactivation was 23 ms, including independent geometry checks. [Raw measurements by process role](./scheduler) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46325377942)

Three independent fresh browser sessions completed the full raster and source-seeded text ladders. The 300-image endpoint was 1.640–1.649 GB. Fifteen full-novel boxes ranged from 3.281–3.830 GB, with 2.124–3.829 GB after closing and 2.503–3.599 GB on reopening. Each session verified every image or text hash and one saved native layer edit through reload. [Second and third sessions](./media-repeats) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46324902353)

The completed native circle trial found 2,048 distinct editable IDs, each on a 6 × 6 px round primitive, in all 15 designs. PSS at 0, 5, 10 and 15 documents was 0.659, 2.561, 4.359 and 6.510 GB. The endpoint slope was 390 MB per document. Closing returned to 1.027 GB, reopening reached 1.065 GB, and the saved circle opacity survived reload. Median readiness and reactivation were 4.01 s and 25.9 ms. Selecting the circle took 3.17 s. Updating opacity and independently reading back its saved source took 1.89 s. [Stage observations](./native-vectors/circles-after-load.ndjson) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46325619415)

In a separate interaction trial, a pointer drag moved the 2,048-cubic-segment path from (0, 0) to (32, 24) and maintained its 512 × 512 dimensions through reload. The harness first observed the new geometry 1.435 s after pointer-down, including eight input steps and the pointer-up. It verified the saved change by 1.900 s. These are end-to-end upper bounds, including automation. [Raw observations](./native-vectors/path-pointer-drag.ndjson) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46325946328)

Three native circle trials reached 6.510–6.664 GB at 15 documents. Three native path trials reached 5.434–5.861 GB. All six preserved selected-object edits through reload. The completed reconstructed Tiger geometry ladder reached 6.235 GB at 15 documents, with all 240 paths, all 241 groups and zero reference pixel error. Its attempt to expand to a deeply nested sample in the unfiltered tree timed out. [Vector repetitions](./native-repeats) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46325835554)

## Native clipboard and duplicate

The editor opened a text insertion and staged the normalized 1,253,868-byte novel in the clipboard. The last emitted checkpoint was the start of native paste. A keyboard command then reported the target closed at the 20-minute worker limit. The harness could not verify the first saved text, establish which key stopped returning, or distinguish an application crash from timeout termination. The independent source-seeded ladder above verifies that documents containing 15 complete boxes can open.

A 200,000-byte source prefix became 196,283 UTF-8 bytes after newline normalization. Native paste and independent full-text verification took 32.58 s. The first duplicate saved a second identical box in 11.35 s. After a second duplicate request, the 25-second verification window ended with both prior boxes intact and no third saved box. [Native-stage evidence](./paste) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46324528182)

## Image viewport and working set

At 300 embedded images, 240 intersected the 512 px iframe viewport. The harness verified each visible tile, sampled process-tree PSS at 1.538 GB, then scrolled the remaining images into view, decoded and independently checked all 300 source pixels, and sampled 1.310 GB. At 100 and 200 all tiles initially intersected the viewport. Natural memory collection can reduce the later sample. [Viewport stages](./image-viewport) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46326054064)

## Startup allocation attribution

A separate profiler opened a cold home page or cold empty editor in a fresh browser from about:blank. Sampling started before navigation at a 16 KiB interval. After 2.5 s the harness read page-isolate V8 and DOM counters, then explicitly collected garbage before recording sampled surviving allocations. The natural PSS figures earlier in the report came from separate runs.

| Route | JS before collection | Sampled surviving allocations | Unmapped sampled leaf frames | Loaded JS resources | Decoded JS bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home | 48.60 MB | 17.33 MB | 7.02 MB | 244 | 10.85 MB |
| Empty editor | 94.70 MB | 45.54 MB | 22.40 MB | 248 | 12.16 MB |

The empty-editor allocation stacks attribute 6.73 MB to a string search while injecting the revision marker into assembled preview HTML, 2.44 MB to content-hash cache lookup for the same preview, and 2.16 MB to repeated string replacement constructing the editor bridge. Zod classic schemas account for 1.45 MB on home and 4.88 MB on the editor before adding other Zod sites. WebMCP schema conversion appears in both profiles. These are measured JS allocation sites; totals do not attribute all renderer memory or prove which routes can release it. [Sanitized allocation stacks](./startup) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46326247819)

## Desktop Chromium with background tab scheduling

The regular Playwright context enables focus emulation on each page and launches Chrome with background throttling disabled. A second run launched stock Chromium in Xvfb and attached to the original browser context with no default overrides. At 15 tabs the desktop run observed 14 hidden pages, one visible page, no discarded pages and no reloads during 30 editor reactivations. The one-visible-tab setup is closer to desktop tab use.

| Surface | Starting PSS | 5 | 10 | 15 | After returning to one tab | One editor reopened |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| about:blank | 0.503 | 0.573 | 0.637 | 0.694 | 0.650 | |
| Design home | 0.887 | 2.034 | | | | |
| Empty Design editor | 0.886 | 2.383 | 3.456 | 4.520 | 3.275 | 3.085 |

Stock editor reactivation took a median 86.6 ms across 30 checks, with a maximum of 179.3 ms. After closing to one dashboard, the renderer processes still accounted for approximately 2.800 GB of 3.275 GB PSS. This snapshot does not distinguish delayed process eviction, browsing history or app-owned references. The dashboard navigation for the seventh tab timed out waiting for network idle, so the home row ends at five. [Per-role and visibility evidence](./desktop-tabs) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46326403067)

Visible dashboard library readiness completed the desktop home ladder. Browser PSS was 0.893, 1.951, 2.989 and 3.694 GB at the initial, 5-, 10- and 15-tab checkpoints. Closing 14 tabs produced 2.490 GB at the first post-close sample, 2.035 GB after another 15 seconds and 0.837 GB at the one-minute checkpoint. The last value was 56 MB below the starting dashboard. The following single-editor history probe failed to find its expected iframe after returning through browser history. Delayed reclamation for 15 editor tabs remains unmeasured. [Desktop home evidence](./desktop-home) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46327384870)

Three complete reconstructed Tiger trials selected the nested path through Layers search, saved the opacity edit, and reloaded it. Across the three trials, 15 documents measured 5.644–6.072 GB PSS, closing returned to 0.810–0.829 GB and reopening reached 0.936–0.951 GB. All 90 tab reactivations succeeded without a reload. Selection after search took 348–362 ms and independently verified persistence took 829–880 ms. [Three complete sessions](./tiger-verified) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46327070832)

## Editor bridge template experiment

A single runner built control and candidate versions. The candidate compiled the 1.08 MB editor bridge template once and replaced its parameters in a single pass. Eight independently generated bridge outputs matched the previous output byte for byte. The rendered path screenshot matched SHA-256 aaf87cfa0e825e9a8682c333e1de27be8355c3222569b0e51067bc74bc6a24eb in both versions. Native opacity editing, dragging from (0, 0) to (32, 24), independent source reads and both reloads passed.

Both control cold allocation profiles retained 2.161 MB at string replacement. Both candidate profiles retained 2.161 MB at template splitting. The separate 6.728 MB revision-injection and 2.444 MB hash-cache sites persisted in both arms. Total sampled survivors were 44.25/43.88 MB in controls and 43.37/44.08 MB in candidates. The 15-editor control endpoints were 5.777/5.695 GB PSS and the candidate endpoints were 5.407/5.717 GB. The allocation-site evidence shows equivalent storage and the process-footprint ranges overlap. This candidate stayed on the QA branch. [Patch and full results](./bridge-pair) · [Matched run](https://github.com/BuilderIO/agent-native/actions/runs/46327215641)

The stock editor-only replay measured the previously missing post-close interval. Editor counts 0, 5, 10 and 15 gave 0.903, 2.404, 3.531 and 4.518 GB PSS. Returning to one dashboard initially left 3.668 GB across 25 processes. The +15 second sample fell to 2.471 GB across 25 processes and the +60 second sample to 0.998 GB across 15, 94 MB above the dashboard baseline. Page-isolate JS measured 125.8, 102.5 and 102.1 MB at those three close checkpoints. Reopening one editor measured 1.320 GB. All 30 tab reactivations preserved the original documents, with median 76.1 ms. These observations establish delayed renderer reclamation under stock scheduling; they do not identify a specific Chromium cache as its cause. [Editor exit and reopen samples](./desktop-editor-exit) · [Run](https://github.com/BuilderIO/agent-native/actions/runs/46328770213)

## Expanded preview revision

The candidate marked the authored document before injecting the generated canvas runtime, with the existing fragment fallback, and calculated the revision of transient expanded markup without adding the full document as a content-hash memo key. On a single Linux runner each arm ran twice in control–candidate–candidate–control order in a fresh browser. Explicit post-collection V8 usage was 69.881/69.512 MB for controls and 65.615/65.601 MB for candidates. Median retained savings were 4.088 MB per cold empty editor. The previous 6.728 MB revision-insertion allocation was absent. String hashing and shader inspection each still accounted for a 2.444 MB allocation in the candidate.

At 15 editors, the two controls reached 5.673/5.717 GB PSS, and candidates reached 5.598/5.649 GB. The mean reduction was 72 MB across the browser process tree in this pair of sessions. Page-isolate JS was 1.750/1.774 GB in controls and 1.697/1.667 GB in candidates. Both builds returned the same path screenshot hash, saved the opacity edit, and preserved the dragged 32 × 24 px offset after reload. The matched experiment is specific to Linux Chromium and this model of 15 open documents. [Results, patch and sampled stacks](./expanded-pair) · [Matched run](https://github.com/BuilderIO/agent-native/actions/runs/46329091051)

## Large plain-text paste isolation

A Chromium 156.0.8078.79 probe used the generated editor bridge from revision 81c49a637d, the system clipboard, and a 400 px wide text layer with the Design Text tool's `white-space: pre-wrap`. At 196,283 bytes, both Design's current paste handler and a standalone contenteditable that used the same `execCommand("insertText")` call hit a 22-second timeout before the paste key returned. A standalone page's unmodified clipboard handler accepted the full 1,253,868-byte novel and preserved its SHA-256. The bridge also accepted it when the experimental handler passed the event through to the browser and emitted a commit that preserved its SHA-256 in three trials. Paste key return took 0.98–1.19 seconds.

The native pass-through altered trailing newlines in a short paste fixture. Escaping plain text as HTML text, leaving literal line endings, then inserting it in a single undoable `insertHTML` command preserved leading, blank, and trailing lines, indentation, accents, and markup-like text in the short pre-wrap fixture. The same experiment accepted the full novel in one trial (0.59 seconds to paste key return) and emitted a byte-exact commit. A separate experiment that generated one `<br>` per newline inserted 22,333 elements and hit a 21-second timeout before the commit key returned. These are isolated bridge observations. The app still needs verification through save, duplicate, and reload, including authored text with other whitespace modes.

On the original path, 7.6, 15.4, 31.1 and 62.6 KB novel prefixes returned from the paste key in 0.44, 0.55, 1.70 and 2.93 seconds respectively. The 98.0 KB prefix timed out within a nine-second process budget. These single-run sizes locate the growth. They do not establish a product threshold.

Rendered geometry adds a fidelity constraint. A short `A\n` with the original native clipboard path produced `A<br><br>` and a 36 px box. The escaped candidate produced the exact two-byte source `A\n` and an 18 px box under the same line height. Leading and interior blank-line fixtures matched the original box height. The [full-editor QA run](https://github.com/BuilderIO/agent-native/actions/runs/46360735907) uses the earlier benchmark base with the escaped candidate to locate the next application bottleneck.

Appending a word-break element restored the 36 px trailing-line height and left the full novel's SHA-256 intact (0.62 seconds to paste key return). It did not restore caret behavior. Typing immediately after `A\n` saved `AB\n` with either the literal-newline experiment or the word-break variant. Explicitly repositioning the caret in the word-break variant did not produce a reliable saved `A\nB`. The experiments remain on QA branches. [Caret observations](./paste-isolation/caret.json)

[Size ladder](./paste-isolation/size-ladder.ndjson) · [Rendered height observations](./paste-isolation/layout.ndjson) · [Native pass-through samples](./paste-isolation/native.ndjson) · [Escaped insertion samples](./paste-isolation/escaped.ndjson) · [Original application run](https://github.com/BuilderIO/agent-native/actions/runs/46324528182)

## Native clipboard through the full editor

The QA production build on hosted Linux Chromium 153 completed the native clipboard ladder with the escaped insertion experiment. The 1,253,868-byte paste returned from the key in 0.453 s, returned from the commit key by 0.863 s, and passed the saved-source SHA-256 check in 3.656 s. Fourteen keyboard duplicates each passed an independent count and saved-text hash check. All 15 full texts passed that check after reload. Duplication plus persistence verification grew from 3.576 s at two boxes to 14.993 s at ten and 24.369 s at fifteen.

Median browser process-tree PSS was 0.816 GB for the empty editor, 1.006 GB after one box, 2.180 GB at five, 2.701 GB at ten, 3.177 GB at fifteen and 3.501 GB after reload. This is one complete QA session. The first post-close dashboard sample was 2.859 GB. The text workload was verified again after reopen. The optimization candidate remains on the QA branch because the trailing-newline layout and caret checks above need a production-safe fix. The measurements identify duplicate latency and the reopened browser working set as further optimization targets.

[Full-editor records](./paste-isolation/full-editor.ndjson) · [Production-build QA run](https://github.com/BuilderIO/agent-native/actions/runs/46360735907)

## Trailing-line caret follow-up

The next candidate uses literal newlines for the body of a large paste into an empty pre-wrapped text layer. If the pasted text ends in a newline, it emits the final break and one marked browser editing placeholder. Unlike the word-break element, the extra break gives Chromium a caret position on the new line. The browser removes the placeholder when typing resumes.

With the generated bridge from 81c49a637d and this candidate, Chromium 156 returned from the 1,253,868-byte clipboard paste in 0.571 s. Typing one character immediately afterwards and committing returned the exact SHA-256 of the novel with that character appended, including all trailing newlines. A small `A\\n` paste followed by typing `B` matched the original 36 px box and saved `A<br>B` in both builds. The candidate uses the original editing path for short pastes and nonempty text layers. [Full-editor verification](https://github.com/BuilderIO/agent-native/actions/runs/46362101773)

The full-editor Chromium 153 run also passed. Clipboard input returned in 315 ms, and saved source matched the complete novel plus the character typed after its final newline in 3.456 s. All 14 duplicates matched that same hash, and all 15 text layers matched again after reload. Duplicate plus saved-source verification rose from 2.907 s for the second box to 18.602 s for the fifteenth. Median browser process-tree PSS was 2.667 GB at fifteen boxes and 3.073 GB after reopening. The previous run used a different candidate and runner session, so the two readings do not isolate a memory improvement. [Full-editor samples](./paste-isolation/full-editor-caret.ndjson)

In an isolated Chromium 156 fixture with 14 novel-sized text boxes, the current source-projection, clone, and reprojection calls took about 0.37, 1.07, and 0.41 seconds respectively. The clone preserved an exact copy of the selected text. The fixture omits publication, preview refresh, and clipboard or keyboard routing, so it only bounds the cost of those synchronous source operations. [Attribution samples](./paste-isolation/duplicate-attribution.json)

## Duplicate latency attribution

In a production-build QA trace, the twelfth text box took 23.96 seconds to verify. Within the editor, the source publication call took 4.57 seconds, cloning 0.94 seconds, the post-clone projection 0.79 seconds, linked-component preflight 0.22 seconds, and selection-related work 0.18 seconds. The browser and verifier run concurrently. The verifier made six saved-source reads, consuming 12.28 seconds in reads and 9.17 seconds in parsing and hashing. These durations overlap editor work and cannot be added to it. The full trace ended during verification of the thirteenth copy with a fetch connection reset. It did not produce a measured fifteenth copy or reload. [Trace samples](./paste-isolation/duplicate-phase-timing.ndjson) · [Instrumented run](https://github.com/BuilderIO/agent-native/actions/runs/46363429064)

A separate fresh-document Chromium 156 fixture measured the real preparation and integrity functions with 14 copies before duplication. Median canonical source preparation was 0.59 seconds, HTML integrity validation was 2.92 seconds and the collaboration write was 0.68 seconds. This fixture exercised the acceptance checks and verified the copied and synchronized text. It omits the editor, persistence and preview lifecycle. [Publication samples](./paste-isolation/publication-split.json)

### Canvas readiness and final integrity

Counting the rendered text layers after two animation frames removed saved-source polling from the duplicate timings. With the 1.25 MB novel, the second box reached that checkpoint in 3.97 seconds, the tenth in 11.34 seconds, and the fifteenth in 16.74 seconds. At fifteen boxes, measured publication took 5.90 seconds, cloning 1.15 seconds, and post-clone projection 1.06 seconds. These stages occur inside the measured interval. Process-tree PSS was 5.66 GB at that checkpoint. The final saved-source read reset its connection, so this sample verifies canvas readiness and leaves the final save and reload unverified. A prior run verified the same workload's persistence and reload with a different schedule. The 196 KB fallback placed the fifteenth box in 3.16 seconds and verified every saved text hash before and after reload. [Canvas and verification samples](./paste-isolation/duplicate-canvas-ready.ndjson) · [QA run](https://github.com/BuilderIO/agent-native/actions/runs/46364766100)

With the previous document already validated, an isolated 14-box fixture spent a median 1.75 seconds in the next integrity check. It performed one full HTML parse accounting for a median 1.64 seconds. The cold result above includes an extra parse of the previous document. [Warm integrity samples](./paste-isolation/integrity-warm.json)

### Bounded automatic text-layer names

The diagnostic run's final source read reset before headers. The retry returned HTTP 200 with 35,117,181 source bytes and 14 text boxes whose hashes matched. The browser showed 15 boxes and the server health check returned HTTP 200. Design had serialized each full text again in the automatically generated layer name. [Diagnostic run](https://github.com/BuilderIO/agent-native/actions/runs/46367684766)

The candidate capped generated names at 120 UTF-16 units. In one matched-workload QA run on a different hosted runner, the fifteenth copy's canvas-ready measurement fell from 17.49 s to 7.93 s. Publication at that stage fell from 6.15 s to 2.70 s and median browser process-tree PSS at fifteen boxes fell from 4.65 GB to 3.18 GB. The candidate's 18,819,267-byte source contained all 15 matching text boxes before and after reload. Reopened PSS was 2.68 GB. The browser run did not report a source-read reset. These are single-run measurements on hosted Chromium. [Candidate samples](./paste-isolation/bounded-layer-names.ndjson) · [QA run](https://github.com/BuilderIO/agent-native/actions/runs/46369117188) · [Product PR](https://github.com/BuilderIO/agent-native/pull/10167)

## Performance acceptance snapshot

The 48-screen, eight-round signed-in browser workload finished with zero failed steps and visible preview refreshes in either build. After GC, the control used 713.1 MB of editor JS heap and 751.1 MB across all renderers. The preview-revision candidate used 693.6 MB and 730.7 MB. Both exceeded the 600 MB editor and 700 MB aggregate budgets. A prior four-round pass therefore covers a shorter session. [Eight-round control and candidate logs](https://github.com/BuilderIO/agent-native/actions/runs/46356496232)

The two-hour runs completed 72 rounds on the original build and 62 on the build with three memory fixes. The editor heap ended at 2,419.6 MB and 2,116.9 MB, respectively. Both runs recorded three visible refreshes. The editor heap grew by 27.6 and 27.2 MB per iteration, so the lower fixed-duration endpoint coincided with fewer completed rounds. The eight-round experiment above gives the comparison with a fixed amount of work. [Two-hour original](https://github.com/BuilderIO/agent-native/actions/runs/46206957387) · [Two-hour candidate](https://github.com/BuilderIO/agent-native/actions/runs/46222951027)

The Linux workload measurements above use browser process-tree PSS for whole-browser comparisons. The signed-in editor soak uses post-GC JavaScript heap. Competitive ranking requires current apps to run the same workloads on the same hardware with the same process accounting. The hosted Linux frame-pacing run measured animation callback intervals. Physical 120 Hz frame presentation remains unverified. [Frame-pacing run](https://github.com/BuilderIO/agent-native/actions/runs/46207147495)

## Competitive benchmark scorecard

| Workload | Checkpoints | Design baseline on hosted Linux Chromium | Fidelity check |
| --- | --- | --- | --- |
| Empty 512 × 512 editors | 0, 5, 10, 15 documents | 4.518 GB at 15, 0.998 GB 60 seconds after close | Original document verified on 30 reactivations |
| 2,048 circles | 0, 5, 10, 15 documents | 6.510–6.664 GB at 15 across three native trials | 2,048 editable IDs per document and a saved opacity edit |
| 2,048-point path | 0, 5, 10, 15 documents | 5.434–5.861 GB at 15 across three native trials | All 2,048 cubic segments in one editable path and a verified saved edit |
| Tiger | 0, 5, 10, 15 documents | 5.644–6.072 GB at 15 across three completed trials | 240 native paths, 241 groups, matching raster output and a saved nested edit |
| 300 distinct 1024 × 1024 images | 0, 100, 200, 300 images | 1.640–1.649 GB at 300 across three trials | Native dimensions and distinct decoded pixels verified |
| Moby Dick | 0, 1, 5, 10, 15 boxes | 4.65 GB control and 3.18 GB candidate at 15 in the layer-name comparison | Exact normalized text hash for every editable box after reload |

Prioritize the circle ladder for multi-document peak memory and the novel for editing latency. The native circles produced the highest measured browser memory in this matrix. The next circle experiment alternates control and candidate on one runner under stock Chromium background scheduling. It checks whether the shared layer-projection records changes opening latency or memory at each checkpoint, retains the saved opacity check, and samples memory after close. [Matched circle experiment](https://github.com/BuilderIO/agent-native/actions/runs/46416749943) · [Retention PR](https://github.com/BuilderIO/agent-native/pull/10185)

The circle workload stores a full HTML document with the circles under its body. The separate root-sibling parser optimization targets HTML fragments. Its circle-ladder dispatch was cancelled during setup.

A competitive run needs current versions on the same Mac and the same source files wherever the apps support them. The reconstructed Tiger and 2023 Tiger have different path counts. Use one shared Tiger file across all apps and record its hash. Use fresh launches with three or more repeats and alternate app order. Measure each app's required process tree with one macOS memory metric, record helper processes separately, and give web apps their own fresh browser profile. Record absolute memory, per-document growth, peak working set, and memory at 15 and 60 seconds after close. Measure open-to-editable, switch-to-editable, and paste-to-editable time with the same repetitions and verify persistence. Compare optional post-save automation separately from the user-visible completion time. The current table reports Design's Linux baselines.

The competitive target is to beat the lowest measured memory at the high checkpoint and the fastest verified interaction for each fixture while preserving editability and persistence. Keep memory and latency results separate so a regression in one stays visible. A crash, timeout, or fidelity failure counts as an unfinished stage. Use the fixed checkpoints for all apps and keep raw repetitions and app versions in the report.

### Isolated circle projection comparison

In four fresh Node 24.22.3 processes, control–candidate–candidate–control, the candidate held 82.48/82.65 MB after explicit collection versus 87.99/88.26 MB for control. Projection took 0.67–0.69 s versus 0.97–1.16 s. Each process built and held 15 complete HTML document projections with 2,048 independent ellipse layers each. All 30,720 ellipse nodes were present and the serialized projections shared SHA-256 `a631bb29a649a4bfa9fa5e11a4c8f7767bc381c8a5955393c8b1f0d27697efba`. The control was the parent of `4ec8eed8c8` and the candidate was `8082db537f`. This isolates projection and its caches in one JS process and excludes Chromium's renderer, canvas, and independent per-tab heaps. [Product PR](https://github.com/BuilderIO/agent-native/pull/10185) · [Stock Chromium comparison](https://github.com/BuilderIO/agent-native/actions/runs/46416749943)

### Stock Chromium circle control

The first stock Chromium scene ladder opened 15 complete editable circle documents, with one tab visible, 14 hidden, and none discarded. Process-tree PSS was 0.885, 2.857, 4.148, and 5.341 GB at 0, 5, 10, and 15 documents. Browser process-tree PSS returned to 4.143 GB after close, 2.595 GB at +15 seconds, and 1.044 GB at +60 seconds. This is a different browser setup from the 6.510–6.664 GB trials above. Median open-to-verified-canvas was 3.74 s. All 30 reactivations preserved the original document without a reload, with a median of 236 ms. The opacity edit survived reload.

The benchmark completed these checks and then halted during temporary Chromium profile removal. The harness now retries removal of this disposable directory when a child process is still closing its handles. The completed control is a standalone baseline. The restarted matched run measures control and candidate on the same runner. [Control evidence](https://github.com/BuilderIO/agent-native/actions/runs/46416749943/artifacts/15378251840) · [Matched retry](https://github.com/BuilderIO/agent-native/actions/runs/46418330074)

A second stock control reproduced the profile: 5.427 GB at 15 editors and 0.950 GB after 60 seconds. Median open-to-verified-canvas was 3.57 s and median tab reactivation was 232 ms. All 30 reactivations and the persisted opacity check passed. The cleanup retry still encountered a profile writer after these checks. The matched rerun isolates each Chromium process group and gives each session a fresh profile on the ephemeral runner, which removes the profiles after the job. [Second control](https://github.com/BuilderIO/agent-native/actions/runs/46418330074/artifacts/15377704259) · [Matched comparison](https://github.com/BuilderIO/agent-native/actions/runs/46419983223)

### Matched stock Chromium circle comparison

One hosted Linux runner alternated control, candidate, candidate, control in four fresh stock Chromium 153.0.8010.12 sessions. The candidate contained the shared layer record change in Design PR #10185. Each session verified all 15 documents, with 2,048 editable circles per document, one visible tab, 14 hidden tabs, and no discarded tabs. All 120 reactivations preserved the correct document without reload. The opacity edit persisted through reload in each session.

| Session | PSS at 5 tabs | PSS at 10 tabs | PSS at 15 tabs | PSS 60 s after close | Median open to verified canvas | Median tab reactivation | Opacity edit to independent save verification |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Control 1 | 2.496 GB | 3.827 GB | 5.111 GB | 1.037 GB | 4.950 s | 327 ms | 1.308 s |
| Candidate 1 | 2.640 GB | 3.960 GB | 5.034 GB | 1.027 GB | 4.914 s | 314 ms | 2.235 s |
| Candidate 2 | 2.514 GB | 3.766 GB | 4.867 GB | 0.952 GB | 4.553 s | 321 ms | 2.390 s |
| Control 2 | 2.658 GB | 3.821 GB | 4.993 GB | 0.946 GB | 4.608 s | 319 ms | 2.251 s |

The two neighboring pairs saved 77 and 126 MB at 15 open documents, about 2.0% on average. The 5- and 10-document comparisons varied by pair. Median open and reactivation times remained close. The single independently verified edit per session took longer in both candidate pairs. Edit-save latency needs more repetitions to establish the effect. These measurements use decimal Linux Chromium process-tree PSS. Same-hardware competitor comparisons remain open.

The successful run isolated Chromium process groups and profiles. Its memory sampler handles exited child processes whose procfs files still appear. It preserves errors that would invalidate a sample, including failure to read the root browser process. [Successful matched run](https://github.com/BuilderIO/agent-native/actions/runs/46421443434) · [Four raw sessions](https://github.com/BuilderIO/agent-native/actions/runs/46421443434/artifacts/15378864917) · [Candidate PR](https://github.com/BuilderIO/agent-native/pull/10185)

### Repeated circle save latency

The focused save experiment used one 2,048-circle document per fresh browser, with eight distinct successive opacity changes. The harness independently read back each saved source value and verified the exact browser-computed opacity after reloading. Both candidates and the first control completed all eight edits. The final control opened and verified the 2,048-layer document, but the local server stopped accepting connections before the first save could be verified. The full crossover therefore remains incomplete.

| Session | Verified saves and reloads | Median save verification | Range |
| --- | ---: | ---: | ---: |
| Control 1 | 8 | 1.923 s | 1.863–2.281 s |
| Candidate 1 | 8 | 1.914 s | 1.320–1.961 s |
| Candidate 2 | 8 | 2.222 s | 1.890–2.389 s |

The first matched pair was within 9 ms at the median. The second candidate's higher median lacks its corresponding control. The experiment verifies 24 consecutive saves and reloads and leaves the effect on save latency open. Server loss in the final session was a failed measurement. [Run](https://github.com/BuilderIO/agent-native/actions/runs/46425298619) · [Raw session results](https://github.com/BuilderIO/agent-native/actions/runs/46425298619/artifacts/15382795966)
