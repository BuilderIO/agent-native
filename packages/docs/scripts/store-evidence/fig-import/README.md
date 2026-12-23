# Opening Figma design files in two open-source readers

19 December 2026. Apple M4 Max, offline Chromium 159.0.8154.6 with software graphics. This compares two import paths, not Figma itself. For Figma Design we separately measured [exporting a storefront to disk](../storefront/figma/README.md). We did not measure Figma’s .fig import time.

## What matters

A logo opened, but the words curved around its rim landed straight across the face. FigCraft specifically reported that vertical placement was unsupported. Compare the thumbnail stored in [the original file](https://github.com/open-pencil/open-pencil/blob/1d868a7880d009da54b5729e417491c8d0178900/tests/fixtures/circle-text.fig) with the opened artwork before relying on text on a path. The thumbnail is reference art, not a current Figma render. A missing font could also affect the lettering.

| Input           | FigCraft import median | OpenPencil core import median |
| --------------- | ---------------------: | ----------------------------: |
| Slot components |                36.1 ms |                       34.6 ms |
| Curved logo     |                57.0 ms |                       25.1 ms |
| Tour            |               164.4 ms |                       83.2 ms |
| Gold preview    |               308.8 ms |                      374.0 ms |

The two readers produced the same page counts on all four files. Every file triggered one or more FigCraft warnings. OpenPencil's return value does not expose comparable warnings. Do not infer equal fidelity from page counts or a winner from these numbers.

For each file we reloaded the browser editor nine times, alternated the reader order, discarded one warm-up and took the median of eight runs. Both readers start from the same Base64 input and return when the document is in memory. FigCraft uses the app command bridge, which adds overhead. OpenPencil uses its core library directly, with workers disabled for its synchronous reader and all pages populated. No disk access, startup, screen rendering or editing latency is measured. These are diagnostic timings only. They do not measure either desktop app or the Figma editor.

## Reproduce

Run in a clean folder with Node 26.13.0, the scripts in this directory, and the same FigCraft control-enabled web build from commit f06c27840905765f90093251a72b0d800afb3be3 with Agent-Native integration, stock WASM SHA-256 66896b73fdce67a1b9f9080322019ac49cb2c14925e7b81f42c0ed2a71e8767e. Fixture hashes in results.json match upstream Git LFS pointers where applicable. No third-party assets need to be republished.

```sh
npm install @open-pencil/core@0.18.0 esbuild@0.28.2 path-browserify@1.0.1 process@0.11.10 playwright-core@1.63.0
npx playwright-core install chromium
ref=1d868a7880d009da54b5729e417491c8d0178900
for name in slots circle-text gold-preview; do
  curl -fL "https://media.githubusercontent.com/media/open-pencil/open-pencil/$ref/tests/fixtures/$name.fig" -o "$name.fig"
done
curl -fL "https://raw.githubusercontent.com/open-pencil/open-pencil/$ref/public/demo.fig" -o demo.fig
node run.cjs --trials 9 /path/to/stock slots.fig circle-text.fig demo.fig gold-preview.fig
python3 summarize.py results.json
unzip -p circle-text.fig thumbnail.png > circle-source.png
node capture.cjs /path/to/stock circle-text.fig
```

## A design kit that failed to open

The 85.7 MB Nuxt UI v4 design kit repeatedly failed to open in this FigCraft build. The importer returned “message: too many values” before we could edit any layers. This applies to this particular file and build. It establishes no general size limit. The OpenPencil core attempt was stopped after 90 seconds without a result. A separate oversized browser transfer also failed in the harness. Neither attempt counts in the timing medians. [Raw result](largeFigCraft.json).

```sh
curl -fL "https://media.githubusercontent.com/media/open-pencil/open-pencil/$ref/tests/fixtures/nuxtui.fig" -o nuxtui.fig
node nuxt.cjs /path/to/stock nuxtui.fig
```

## FigCraft command-line workflow

[Six recorded trials per task in milliseconds](cli.json) on a shared M5 Pro, 48 GiB, macOS 27.2, December 20, 2026. We rotated file order and alternated tasks with warm caches. Each timer included starting a new offline FigCraft 0.21.0 process and ended when it exited.

- Render reads the full Figma file and exports a selected target to a PNG 1,280 pixels wide. MengGe had 1,228 nodes, FlickClean 471, USWDS 33,828 and IT-Wallet 19,180.
- Edit and save starts from a previously converted native document. The command inserts a pink rectangle over roughly the top 5% of the target and saves the native file. We reopened each save and exported a PNG outside the timer. All 24 revisions added exactly one node. No pixels changed below the top 6% of the target. Renders were repeatable even when native file bytes differed.

These are separate workloads from the interactive import and export studies. The CLI used built-in fonts. Substituted fonts, unsupported vector styles, variable bindings and prototype interactions limit what this test can say about visual fidelity.
