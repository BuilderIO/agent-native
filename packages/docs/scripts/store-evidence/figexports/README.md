# Exporting the Aural storefront

December 19, 2026 on the same Apple M4 Max Mac with Google Chrome 159.0.8154.108. Each editor used the 1440 × 900 source in [Figma/shop.svg](Figma/shop.svg), byte-identical to the original timed fixture. One frame, 1× rasters, one PDF page, editable SVG text. Each app used its own import, font handling, compression and rendering. The resulting files can differ visually. OpenPencil reported two unavailable or substituted font faces. Figma substituted Inter.

## Reading the data

[Chart input](chart-input.json) includes milliseconds for each warm-up and seven retained trials, the median and the observed range. Each trial starts at activation of the prepared Export button and ends at detection of the final filename on local disk. Importing, selecting the frame, configuring settings, moving the pointer and moving completed files aside are outside the timer. Run 0 is the excluded warm-up. Runs 1–7 appear in collection order. No outliers were removed from complete batches.

## Sources and controls

- Figma Design web, previously recorded in signed-in Chrome. The web build identifier was not recorded. Source evidence comes from the storefront/figma directory of the Store evidence worktree and the original figma27 run. The original timer sent Space to the focused Export button and polled Downloads every 0.5 ms. The portable equivalent is [measure.swift](Figma/measure.swift). One existing draft was used across formats. See [raw readings](Figma/benchmark.txt) and the original numbered files. The Figma-shop files are reference exports. No Figma cloud changes were made during this analysis.
- FigCraft 0.20.0 workspace commit f06c27840905765f90093251a72b0d800afb3be3, stock Agent-Native web build. Used the editor control interface only to create the local document and import the SVG. Used the visible export panel for settings and all downloads. SVG Outline text was off.
- OpenPencil v0.18.0 web editor built from the release tag with Cloud off and matching published package artifacts. Dropped the SVG onto the canvas, selected its frame and used the inspector Export button. Served over local HTTP using pencil.test mapped to loopback so Chrome used OpenPencil's normal download fallback without a Save As prompt. This tests that path only. No substitute encoder or simulated save was used.

The two local apps ran in separate temporary Chrome profiles with external page requests blocked. Each format started in a fresh profile. Playwright Core 1.63.0 sent a real pointer click with the cursor already over Export. The timer used Node performance.now and a directory watcher for the final name, excluding temporary downloads. Each file was moved out before the next click, followed by 550 ms idle time. The harness rejected wrong filenames and timeouts. Setup attempts with closed windows, wrong control positions or unmatched filenames were discarded before accepting a complete series.

## Interpretation

These are end-to-end observations for a single design. Differences in hosting, browser mode, input dispatch, file detection, download destination, fonts and encoding settings limit comparisons. The readings do not isolate rendering speed or establish general app rankings. The source file is shared, and visual equivalence is not assumed. Check [validation.json](validation.json) for individual file checks. Run python3 verify.py with Pillow and Poppler pdfinfo to regenerate both JSON files.

All reported sessions used windowed Chrome. Local runs used a 1400 × 950 viewport and a device scale factor of 1. Earlier headless checks were used to verify the workflow and excluded from the chart. The Figma readings were collected earlier that day. Figma and the local editors used different activation and filesystem detection methods. Small differences may be measurement overhead.

[Rendered samples](rendered-samples.png) show Figma, FigCraft and OpenPencil from left to right. The rows show PDF, PNG, JPEG and SVG from the first retained trial. Poppler and librsvg rendered the vector samples for inspection. The original files are included with the raw data.

## Repeating the local measurements

Use an empty scratch directory with Playwright Core 1.63.0, the installed Chrome version above and a copy of [run.cjs](run.cjs). Pass the absolute path to this evidence directory as the third argument. Serve the unmodified stock FigCraft web distribution on loopback port 49382 and OpenPencil's production dist on loopback port 49383. Run `node run.cjs FigCraft png /path/to/figexports` and repeat for svg, pdf and jpg, then OpenPencil in the same order. Check the captured controls before accepting any data. Coordinates depend on the captured UI. Inputs are confined to the temporary browser profile. The timer requires an empty scratch downloads directory and moves only the expected filename. Each format directory holds its own raw.json, editor capture and eight downloaded files.

One windowed OpenPencil PDF batch ended after six downloads. Its readings are in [excluded](excluded/OpenPencil-pdf-interrupted.json). A new full batch replaced it. The FigCraft JPEG window closed during the idle delay after the eighth file and its timing had both been saved. All eight files passed validation. [Versions](versions.json) records the builds and tools.

The repository includes the timing logs, fixture and output checksums. Repeat exports are omitted. To rerun file validation, collect the files named in validation.json from your own runs.
