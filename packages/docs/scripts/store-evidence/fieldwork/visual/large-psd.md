# Opening a 340 MB layered PSD on a Mac

We tested Photoshop 2027 28.1.0, [Compositor 1.9.5 build 91](https://github.com/robbietilton/Compositor/releases/tag/v1.9.5) and [PhotoCraft 0.24.6](https://github.com/storytold/photocraft/releases/tag/v0.24.6) on December 22, 2026. All three ran natively on the same M4 Max with 48 GB of memory and macOS 27.2.

The test measures how long an open editor takes to display a selected file. We ran PhotoCraft first, then Photoshop, then Compositor. The file cache was warm. PhotoCraft and Photoshop reported low scratch space. PhotoCraft 0.24.6 stops moving more picture data from memory to its [scratch file](https://github.com/storytold/photocraft/blob/v0.24.6/docs/scratch-disks.md) if that would leave less than 5% of the disk free, with a minimum of 1 GiB. On this Mac, 5% is 46.3 GiB. It tries again at most once a minute, and data already in the file stays there. Each fit the picture to its own workspace, at 33.3% in PhotoCraft, 50% in Photoshop and 56.9% in Compositor. These conditions limit what the results tell us about other projects.

We don’t grade speed from the morning’s runs. The editors ran in a fixed order except at launch, and some tasks varied by more than 15% between the fastest and slowest run without the five runs that calls for. A fair grade needs rounds in which the editors take turns. Launch includes the Photoshop alert, and only Photoshop and PhotoCraft took part in the morning’s layered PSD save and blur tests, so those tasks appear separately. All three editors took turns in the [evening rounds](#the-three-editor-rounds-on-the-evening-of-december-22).

We haven’t graded speed, so the guide pages show none of the times in these notes or in the [layer shortcut notes](layers.md).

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

These repeats stay on record, but they aren’t on the guide pages and never count in a grade. On the evening of December 22 we also timed an action that takes the editor almost no work, removing one small layer, 20 times per app. Its median was 82 ms in Photoshop, 39 ms in PhotoCraft and 50 ms in Compositor. That evening’s blur medians were 77, 92 and 109 ms. The method’s own delay was more than half of Photoshop’s blur time, so by our rule the task doesn’t count.

## The three-editor rounds on the evening of December 22

We timed Photoshop, PhotoCraft and Compositor again in rotating rounds: open the PSD, write a PNG, save a PSD. **We don’t grade speed from these rounds, and the pages don’t show them.** Rounds 5, 9, 13, 14 and 16 were valid.

| App        | Task | Times in milliseconds                            |   Median | Slowest over fastest |
| ---------- | ---- | ------------------------------------------------ | -------: | -------------------: |
| Photoshop  | Open | 910.55, 907.71, 922.24, 890.36, 880.36           |   907.71 |                 4.8% |
| Photoshop  | PNG  | 213.93, 204.61, 247.00, 209.32, 214.97           |   213.93 |                20.7% |
| Photoshop  | PSD  | 1,119.08, 1,196.28, 1,177.16, 1,255.27, 1,281.00 | 1,196.28 |                14.5% |
| PhotoCraft | Open | 458.74, 441.40, 429.64, 488.34, 464.98           |   458.74 |                13.7% |
| PhotoCraft | PNG  | 393.15, 386.29, 385.21, 389.12, 387.47           |   387.47 |                 2.1% |
| PhotoCraft | PSD  | 1,391.54, 1,160.85, 1,289.35, 1,393.27, 1,226.06 | 1,289.35 |                20.0% |
| Compositor | Open | 1,099.45, 1,102.58, 1,121.00, 1,134.10, 1,100.37 | 1,102.58 |                 3.2% |
| Compositor | PNG  | 430.35, 442.40, 425.25, 424.27, 425.41           |   425.41 |                 4.3% |
| Compositor | PSD  | 1,986.60, 1,907.11, 1,908.76, 2,059.20, 2,087.79 | 1,986.60 |                 9.5% |

**Where the PSD clock started.** The three times above don’t cover the same waits.

- **Photoshop:** from Return in the Maximize Compatibility box. Its wait for the save panel (190 to 211 ms) and for that box (564 to 584 ms) isn’t included.
- **PhotoCraft:** from Return in the save panel. Its wait for that panel (467 to 483 ms) isn’t included.
- **Compositor:** the time to build the file before its save panel (827 to 870 ms) plus the time to write it (1,038 to 1,253 ms). Its wait for the panel itself wasn’t recorded.

**Rounds that were dropped.** Every reason was a limit set before the runs, except round 12.

- **1, 6, 7 and 10:** the Mac was 68%, 53%, 66% and 69% idle. The limit is 70%.
- **2:** other processes reached 709 of 1,600 during a PNG save, because of a type check from another project. The limit is 640.
- **3, 4, 8, 11 and 15:** other processes differed by more than 160 of 1,600 between the apps.
- **12:** we stopped the script by mistake while adding a check for another job on the Mac.

The script stopped after nine tries, a limit built into it. We raised that limit and carried on with rounds 5 and 9. We changed no noise limit, and nobody had looked at a time. From round 13 on, a round started only when that other job was idle and the Mac’s load was under 10.

**Why these rounds don’t give a grade.** Photoshop opened the file in 366 ms in round 2, straight after its own previous turn. In the other twelve rounds it took 877 to 944 ms, and in all but the first another photo editor had been in front before it. That morning Photoshop took 350 to 448 ms. Its compatibility box also took 101 ms in round 2 and 564 to 602 ms in the others. We don’t know the cause. PSD saves were slower than that morning too, in Photoshop and in PhotoCraft.

## Rules for the next timing, written down before it ran

We chose these rules late on December 22, after we had worked out the grades that the rounds above would give: B for Photoshop, B for PhotoCraft and C for Compositor. The rule for small differences came from someone who had seen no results, and we took it unchanged.

1. **One condition per group.** Every app’s openings in a group are timed in the same condition, and the notes say which. The photo editors are timed while someone is already working in the app: each timed opening comes straight after an untimed opening of a different file in the same app. We also time the first opening after another photo editor has been in front for a minute. That never counts in the grade. In the Excel and PowerPoint groups, the job is starting the app and opening the file, which is a different job and is named that way.
2. **All of the app’s own waiting counts, in every job.** That includes file panels, save panels, Photoshop’s compatibility box and Compositor’s export window. Typing and clicking don’t count.
3. **Small differences.** An app within 0.10 seconds of the fastest median gets full credit. Beyond that, its median is divided by the fastest median plus 0.10 seconds. A job that takes every app less than a second at the median comes off the page and out of the grade. At least three jobs must remain. Within 2 points of a cutoff, we work the grade out again leaving out each round in turn, and mark it “borderline” if the letter changes.
4. **A heavier file.** The same picture on a larger canvas, with fewer layers. In practice we use the lightest of three files where every job takes at least one app 1.5 seconds in two valid rounds. The script answers only yes or no for the whole file, and the file is then fixed.
5. **A reserve job.** Resizing the whole picture to half its width and height replaces a job that stays too quick on every file, for every app.
6. **New rounds replace all of the rounds above,** whatever they show. How the end of a job is found and the noise limits stay the same. Up to five valid rounds count. With fewer than three, there’s no speed grade.

| File        | Canvas       | Layers |       Bytes | SHA-256                                                          |
| ----------- | ------------ | -----: | ----------: | ---------------------------------------------------------------- |
| Tiles28.psd | 6144 × 4608  |      5 | 509,608,356 | 526e857ae1799634dcb9f9e546b484b82d9ab07f35ddc3c4ee37a7e4072daae6 |
| Tiles50.psd | 8192 × 6144  |      3 | 603,980,048 | 556986e6e58a3ffe1010538ff7353a0f0455fb6a4307f49a6261719dd8007759 |
| Tiles79.psd | 10240 × 7680 |      2 | 707,788,998 | c7c75a08b5160990bb2b04a9f80e35d0bf5760ea8c0ecaddcc9ac466afd5c5a5 |

## Launching the editor

Quit between runs and verify that the editor process has exited. Exclude first-time setup. With the system cache warm, start a monotonic timer just before asking macOS LaunchServices to open the app without a document. Wait for the active editor window, press Command-O and stop when the Open panel appears in the same process. Confirm it is still there 280 ms later.

| App        | Launches in milliseconds         | Median in milliseconds |
| ---------- | -------------------------------- | ---------------------: |
| Photoshop  | 11,663.751, 3,466.683, 3,898.734 |              3,898.734 |
| PhotoCraft | 1,000.680, 1,113.656, 967.602    |              1,000.680 |
| Compositor | 1,292.458, 1,048.071, 1,193.090  |              1,193.090 |

PhotoCraft went first in pairs one and three. Photoshop went first in pair two. Compositor ran last with a private home. Page and swap counters were stable. Each Photoshop launch included the time to recognize and dismiss a low scratch space warning. Photoshop used its installed profile and PhotoCraft used a private one. These results describe this Mac under those conditions. They cannot establish a typical cold start.

## PhotoCraft and Tiles79.psd, December 30–31, 2026

These are opening checks, not timings, and they give no grade. All ran on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2.

| Edition                                                                             | Opens checked | Picture checked                                                                                  |
| ----------------------------------------------------------------------------------- | ------------: | ------------------------------------------------------------------------------------------------ |
| Store install in Agent-Native Desktop 0.2.2685 (0.24.6 with our large-file changes) |        6 of 6 | All six: we exported a full-size PNG, and no pixel value differed from the reference picture     |
| PhotoCraft 0.25.0 web release in Chrome                                             |        4 of 4 | One by full-size PNG export with no differing value, three by looking at both layers on screen   |
| PhotoCraft 0.24.6 web release in Chrome                                             |        0 of 1 | Refused: it estimated 2,835,595,296 bytes of pixel memory against a limit of 2,147,483,648 bytes |
