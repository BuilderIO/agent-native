# What survived a PSD import?

December 19, 2026 · Apple M4 Max · Photoshop 28.1.0 for macOS · PhotoCraft 0.24.6 official web build in Chromium 159

All 26 [psd-tools test documents](sources.json) opened in both editors. This is a focused test of format features. These tiny fixtures cannot predict the success rate for a collection of client projects.

We checked that Photoshop returned a document with layers and that PhotoCraft produced a readable PNG matching the original PSD canvas size. Opening a document does not tell you which controls are still editable.

[The same files in both Mac apps](mac-apps/README.md) · [Reopen the edited PSD in Photoshop](handoff/README.md) · [Time a complete edit](workflow/README.md) · [Compositor decoder](compositor/README.md)

## How close were the exports?

We compared 22 pairs. Twelve matched at every pixel. Another five differed by at most eight levels per color channel. Five had larger differences somewhere in the image. Three 32-bit files would need tone mapping for this test, and the artboard exported at different sizes (Photoshop 916 × 984, PhotoCraft 1154 × 1061). We left those four out of the pixel counts.

The [results](metrics.json) show each file separately. To avoid counting invisible RGB values in transparent regions, we composited each RGBA export on white and black in integer RGB space. Exact means both backgrounds matched. The difference image marks a pixel in coral when any channel on either background differs by more than 8 out of 255. This threshold shows where to look. It is not a measure of perceptual similarity. Embedded profiles were not converted, and different font availability or color handling can change these results.

- [Adobe document log](adobe-open.tsv) · [Photoshop export script](reference.jsx) · [PhotoCraft browser script](open.mjs) · [Pixel comparisons](compare.py)
- [Source repository at the tested revision](https://github.com/psd-tools/psd-tools/tree/b42318a729167e87fb24e5d0007fb2954bd0fe76/tests/psd_files) · [License](fixture-license.txt)

### How much does the tolerance matter?

[Download the 26 results](../../../public/store-preview/samples/psd/results.csv). For each pair, take the largest absolute channel change over either background. Count the files whose maximum is at most the selected tolerance. A limit of 0, 1, 8, 16 or 64 gives 12, 16, 17, 17 or 20 passes respectively out of 22. The difference images always use 8. We did not define a perceptual pass score.

Pooling all 2,133,510 pixels, 18,399 (0.86%) exceeded 8. Patterns and hue/saturation account for 11,964 of those pixels. At a threshold of 64, only the blend-and-clipping and hue/saturation files exceed the threshold anywhere. The [CSV generator](results.ts) counts pixels over 64 directly from those two opaque RGB [PNG pairs](../../../public/store-preview/samples/psd/) and checks the peak difference and count over 8 against the saved measurements. A peak of 64 or less guarantees a count of zero. Blank counts indicate an excluded pair.

To reproduce the published CSV offline, run these commands from this directory in a checkout with Node.js 24 or newer and FFmpeg on your path. A successful `cmp` prints nothing.

```sh
node results.ts > results.csv
cmp results.csv ../../../public/store-preview/samples/psd/results.csv
```

The Mac app columns come from the [later test](mac-apps/README.md) of PhotoCraft 0.24.6 and Compositor 2.1.1, which the grades use. The [Compositor decoder](compositor/results.json) column covers its standalone Swift reader. The [return trip](handoff/README.md) compares Photoshop renders before and after saving through PhotoCraft. The same file can fail a cross-editor visual comparison and still return intact.

## Repeat the import checks

Use a disposable copy of this directory with empty `adobe`, `web` and `shots` folders. Stop if any command fails. The scripts replace the copy’s saved measurements. Close any documents with the same filenames. Install Python 3 with Pillow and NumPy, and Node.js with playwright-core. Pass the directory containing the extracted official web release’s index.html with `--photocraft`. Install Chromium with `npx playwright-core install chromium` or pass `--chromium /path/to/chromium` to use a specific executable. The web harness uses a new browser profile and only serves the editor on loopback.

1. Run `python3 get-samples.py` to download the 26 pinned PSDs and check their SHA-256 values.
2. Run `reference.jsx` from File → Scripts → Browse in Photoshop. It opens and closes each file without saving changes to the original and writes PNGs for the 8-bit inputs.
3. Run `node open.mjs --photocraft /path/to/web-release` to open each file in a new PhotoCraft page, capture the editor and use Quick Export as PNG.
4. Run `python3 compare.py` to generate per-file counts and difference images. Inspect the saved screenshots if the browser misses a shortcut.

## A larger file

[Summit](https://images.pexels.com/photos/417173/pexels-photo-417173.jpeg?auto=compress&cs=tinysrgb&w=3600) uses a 3600 × 2400 mountain photograph. We duplicated the image into 11 full-canvas raster layers in Photoshop, with different blend modes, opacity, blur and sharpening. The saved PSD was 151,774,769 bytes. This exercises large raster edits. It does not represent the cost of a large illustration with thousands of vector objects.

- [Large PSD generator](make-mountain.jsx) · [Photoshop script](heavy.jsx) · [Browser script](web-heavy.mjs) · [Compute medians](make-report.py)
- [Download source JPEG](https://images.pexels.com/photos/417173/pexels-photo-417173.jpeg?auto=compress&cs=tinysrgb&w=3600) as Mountain.jpg. Our JPEG had SHA-256 `743b759a6d4a84c75bd795972448083a28d074eca4bf0ef621c93f3f47bb78f8`. Our generated Summit.psd had SHA-256 `24e18514c19c1a01ccd936c2da3c81f771d85ac9a0fcbe7cd41caedce7c9f73f`. Photoshop writes timestamps and other document metadata, so a new PSD can have a different hash.

We used the same M4 Max with 48 GB of memory, macOS 27.2. We discarded one warm-up per editor and took the median of five runs. Photoshop was already running. Each PhotoCraft run used a fresh browser page after the editor loaded. We did not clear system file caches between trials. Other work on the Mac can affect the timings.

Open measured the time from requesting the PSD until the active layer was available in Photoshop, or from the file input event to the first rendered blue sky pixel at a fixed position in PhotoCraft. Invert measured a single color inversion on the Details layer. Photoshop returned control to the script, while the browser harness waited for the pixel to change. Both editors undid the edit before exporting.

For PNG, Photoshop used compression 6 and PhotoCraft used Quick Export. For JPEG, Photoshop used quality 10 of 12 and PhotoCraft used its default 85 of 100. We measured from invoking the save or confirming the export to a file saved on disk. The browser JPEG dialog may prepare a preview before the click. Output sizes differ and so do the codecs and settings. Read these as observations of two workflows, not direct measures of engine speed.

To rerun, make an empty copy of the scripts and download the JPEG. Run make-mountain.jsx and then heavy.jsx in Photoshop. Run `mkdir -p web shots` and `node web-heavy.mjs --photocraft /path/to/web-release 6` with the same browser setup as above. Run `python3 make-report.py` to verify the output files and compute medians. The browser script uses specific keyboard shortcuts and click positions for the English version at 1560 × 1020.

[Photoshop trials](large-adobe.tsv) · [PhotoCraft trials](large-web.jsonl) · [Summary](large.json)

The timings above do not compare click-to-screen latency. A separate Photoshop run with an explicit app.refresh() added about a second to each scripted open and invert. That synchronization step changes the workload. We retained the original command times and published the [additional run](refresh-adobe.tsv) and [script](refresh.jsx) to make the effect visible.

On the first exported PNG pair, 5,342,270 of 8,640,000 pixels had some difference. The largest gap was just two levels per channel. None exceeded eight. A strict exact-pixel count alone can make these tiny shifts sound more dramatic than they look. We kept this separate from the 26-file import set.

## Interface captures

We opened each original JPEG separately and used Fit on Screen in both editors. These screenshots show the working interfaces. Display zoom, color management and UI scaling can differ, so the measurements above use exported files.

- [Alpine lake, Pexels 417074](https://images.pexels.com/photos/417074/pexels-photo-417074.jpeg?auto=compress&cs=tinysrgb&w=2700)
- [Sunset, Pexels 189349](https://images.pexels.com/photos/189349/pexels-photo-189349.jpeg?auto=compress&cs=tinysrgb&w=2700)
- [Mountain, Pexels 417173](https://images.pexels.com/photos/417173/pexels-photo-417173.jpeg?auto=compress&cs=tinysrgb&w=3600)
