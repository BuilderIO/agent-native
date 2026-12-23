# Opening a 340 MB layered PSD on a Mac

We tested Photoshop 2027 28.1.0, [Compositor 1.9.5 build 91](https://github.com/robbietilton/Compositor/releases/tag/v1.9.5) and [PhotoCraft 0.24.6](https://github.com/storytold/photocraft/releases/tag/v0.24.6) on December 22, 2026. All three ran natively on the same M4 Max with 48 GB of memory and macOS 27.2.

The test measures how long an open editor takes to display a selected file. We ran PhotoCraft first, then Photoshop, then Compositor. The file cache was warm. PhotoCraft and Photoshop reported low scratch space. Each fit the picture to its own workspace, at 33.3% in PhotoCraft, 50% in Photoshop and 56.9% in Compositor. These conditions limit what the results tell us about other projects.

We don’t grade speed from these runs. The editors ran in a fixed order, and some tasks varied by more than 15% between the fastest and slowest run without the five runs that calls for. We’ll replace them with rounds in which the editors take turns. Launch includes the Photoshop alert, and saving and blur cover only two editors, so those tasks appear separately.

| App        | Warm opens in milliseconds         | Median in milliseconds |
| ---------- | ---------------------------------- | ---------------------: |
| Photoshop  | 447.897, 349.963, 368.251, 389.565 |                378.908 |
| PhotoCraft | 477.861, 449.149, 364.988, 388.458 |                418.804 |
| Compositor | 1,588.869, 1,187.592, 1,209.352    |              1,209.352 |

Compositor disabled PSDs under File → Open. Use File → Import instead. We checked all eight layer names after each import. Save As offered a .comp file, so we left Compositor out of the layered PSD save test.

## File and procedure

Run [the file generator](tiles.ts.txt) as a TypeScript file with Node 24 in an empty directory. Check the SHA-256 of Tiles.psd against `deae2871f4e5c5d34eb823c5dc4d8d6f49bc7259ee7a6f19eb0f4f7a15ec5e1e`. It contains 339,739,266 bytes, with eight uncompressed 4096 × 3072 RGB layers at eight bits per channel. All eight cover the canvas. The top layer is opaque. This tests a large file with simple artwork. It leaves complex effects, editable type, masks and linked images untested.

1. Open the file once in each editor to capture its expected canvas. Close the document. Select the local PSD with File → Open in Photoshop and PhotoCraft or File → Import in Compositor.
2. Start a monotonic clock just before pressing Return. Time through the second consecutive match to the reference in a 670 × 500 point area of the rendered canvas. Reduce each capture to 64 × 64 RGB pixels and require a mean absolute difference under 0.35 on a 0–255 scale. Include display and capture latency. Verify again after 280 ms outside the timed interval.
3. Close the document before repeating. Require normal memory pressure and at least 70% CPU idle before each trial. Exclude runs with changing page-out or swap counters. The timings cover the displayed image. They do not establish when every layer becomes editable.

## Saving a layered copy

Reopen the original for each run. Use Save As to a new local PSD. Keep Maximize Compatibility enabled in Photoshop and select PSD Document in PhotoCraft. Warm up once per editor. Run Photoshop first. Measure from the last Return through the last observed size or modification time change, sampling every 2 ms. Require another 1.8 seconds of stability outside the clock. This measures when the file stops changing. It cannot establish when the app is ready to close or when storage is durable.

| App        | Valid saves in milliseconds | Median in milliseconds | Bytes per PSD |
| ---------- | --------------------------- | ---------------------: | ------------: |
| Photoshop  | 797.591, 820.844, 830.749   |                820.844 |   320,636,170 |
| PhotoCraft | 575.836, 787.620, 755.542   |                755.542 |   320,617,130 |

We excluded two Photoshop saves of 1,949.025 and 1,889.934 ms for paging. An independent RGBA decode verified the composite and each of the eight layers, in order, against the source in all six included outputs.

## Writing a full-size PNG

Open the layered PSD. Use File → Export → Quick Export as PNG in Photoshop, Save As → PNG in PhotoCraft and File → Export PNG in Compositor. Warm up once per editor, then run Photoshop first. Start at the final Return in the local Save panel and use the same file-change and stability checks as for the layered copies. These times exclude any preparation before confirmation. The commands may use different compression settings.

| App        | PNG writes in milliseconds | Median in milliseconds | Bytes per PNG |
| ---------- | -------------------------- | ---------------------: | ------------: |
| Photoshop  | 220.074, 205.562, 215.449  |                215.449 |       228,265 |
| PhotoCraft | 397.569, 400.590, 406.569  |                400.590 |       311,039 |
| Compositor | 388.884, 407.583, 412.153  |                407.583 |       676,956 |

We excluded a Compositor export that hit a permission error when reusing the name of a moved file. The three successful runs used fresh names. All nine 4096 × 3072 8-bit PNGs decoded to the same pixels as the original composite.

## Repeating a 20 px Gaussian blur

Use the generator’s flat RGB image at full resolution. With no selection, apply Gaussian Blur at 20 px and capture the stable result. Undo and check the clean reference before every repeat. Warm up once. Time the repeat shortcut through the second consecutive matching canvas capture and recheck after 280 ms, as for opening. Repeating skips the dialog and its live preview.

| App        | Shortcut          | Repeats in milliseconds   | Median in milliseconds |
| ---------- | ----------------- | ------------------------- | ---------------------: |
| Photoshop  | Control–Command–F | 129.212, 133.128, 116.136 |                129.212 |
| PhotoCraft | Option–Command–F  | 151.382, 130.274, 132.261 |                132.261 |

Each editor reproduced its own blurred reference. The three-millisecond gap is smaller than a single display frame at 60 Hz. We did not establish whether the two filters produce identical pixels.

## Launching the editor

Quit between runs and verify that the editor process has exited. Exclude first-time setup. With the system cache warm, start a monotonic timer just before asking macOS LaunchServices to open the app without a document. Wait for the active editor window, press Command-O and stop when the Open panel appears in the same process. Confirm it is still there 280 ms later.

| App        | Launches in milliseconds         | Median in milliseconds |
| ---------- | -------------------------------- | ---------------------: |
| Photoshop  | 11,663.751, 3,466.683, 3,898.734 |              3,898.734 |
| PhotoCraft | 1,000.680, 1,113.656, 967.602    |              1,000.680 |
| Compositor | 1,292.458, 1,048.071, 1,193.090  |              1,193.090 |

PhotoCraft went first in pairs one and three. Photoshop went first in pair two. Compositor ran last with a private home. Page and swap counters were stable. Each Photoshop launch included the time to recognize and dismiss a low scratch space warning. Photoshop used its installed profile and PhotoCraft used a private one. These results describe this Mac under those conditions. They cannot establish a typical cold start.
