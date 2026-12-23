# Exporting artwork and photos

19 December 2026 · Apple M4 Max, macOS 27.2 · Chrome for Testing 159.0.8154.6 · Playwright Core 1.66.1 · Node 26.13.0.

We made five consecutive attempts per task. For the three Craft exports we report file checks only. For SVG-Edit, Squoosh and the Immich mod we report the median of five attempts, including browser automation. The Mac was shared with other workloads. Background load varied and some runs overlapped. App startup, sample preparation and subsequent file validation are outside the timers. The operations differ, and we have no equivalent timings for the commercial apps. The web builds ran locally at 1440 × 960 with service workers blocked and page requests restricted to the test origin.

## What worked

| Task                                            |     Median | What we checked                                                                                                                                                                                                                                                                          |
| ----------------------------------------------- | ---------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [VectorCraft 0.25.3](vector.json)               |            | [Exported SVG](vector1.svg) kept all 12 shapes and 11 colors from [the sample](fixture.svg). Rounded rectangles became paths. In Chromium, 160 out of 307,200 pixels differed in at least one RGBA channel.                                                                              |
| [DesignCraft 0.22.0](design.json)               |            | The sample magazine produced four pages. The cover headline and text on each page could be extracted. [Page character counts and SVG pixel differences](checks.json). We did not check print readiness or IDML.                                                                          |
| [LightCraft 0.22.0](light.json)                 |            | A 3900 × 3900 photo marked Pick and rated five stars produced a 2048 × 2048 JPEG at quality 90, sRGB. Its XMP included the five-star rating. There was no Pick field in the XMP. The five JPEGs matched a previously verified export byte for byte.                                      |
| [SVG-Edit 7.5.0 with Merge shades](svg.json)    |    65.6 ms | [Merged SVG](merged1.svg) contained all 12 shapes, using six fills. Undo restored every original fill in order.                                                                                                                                                                          |
| [Squoosh with Limit size](sq.json)              | 3,747.8 ms | For the bundled red panda image, MozJPEG dropped from quality 75 and 862,478 bytes to quality 17 and 198,558 bytes. Dimensions stayed 3872 × 2592. An exploratory download before Fit finished returned the prior file. We waited for the finished result in all five measured attempts. |
| [Rank sharpness extension for Immich](imm.json) |    69.5 ms | We supplied a simulated row with a blurred image, unreadable image and sharp image. The mod sorted them sharpest first, unreadable last. It left the existing keep choice alone and restored the original order. This checks only the mod, with no Immich server or library.             |

For each Craft app we reused one open document and saved all five downloads. SVG-Edit ran from the Merge click after preview to dialog dismissal and reading back the fills. Squoosh ran from Fit to the expected ready byte count, polling every 50 ms. Rank sharpness ran from the menu action to the first visible badge. Each mod run used a fresh browser context.

## Repeat the Craft exports

The scripts are portable copies of the recorded actions. They take a browser path and local input files. The reference JPEG check uses the recorded SHA-256 instead of requiring a second JPEG. On macOS install Node, Poppler, ImageMagick and xmllint. Start in the folder containing this README. Use a new empty working directory so the recorded files stay intact. Supply your own Chrome for Testing executable path.

```sh
set -eu
src="$PWD"
work=$(mktemp -d)
cd "$work"
for x in base craft checks web; do cp "$src/$x.ts.txt" "$x.ts"; done
cp "$src/fixture.svg" "$src/sharp.jpg" "$src/blur.jpg" .
shasum -a 256 -c "$src/fixtures.sha256"
printf '%s\n' '{"private":true,"type":"module"}' > package.json
npm install --prefix "$PWD" --ignore-scripts --no-audit --no-fund playwright-core@1.66.1
printf '%s\n' '/path/to/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing' > browser-path.txt
while read -r url sha; do
  name=$(basename "$url" | cut -d- -f1)
  curl -fL "$url" -o "$name.zip"
  printf '%s  %s.zip\n' "$sha" "$name" | shasum -a 256 -c -
  unzip -q "$name.zip" -d "$name"
done < "$src/pins.tsv"
curl -fL https://www.lpi.usra.edu/resources/apollo/images/print/AS11/40/5878.jpg -o AS11-40-5878.jpg
printf '%s  AS11-40-5878.jpg\n' 5a842ab1ff656ac8ef3fe9bf318c947f076ae81f5d20653574b2e921fff2a6fb | shasum -a 256 -c -
node craft.ts design vector light
node checks.ts
```

Inspect the generated JSON and files in the working directory. Browser and encoder versions can affect byte hashes. The scripts use fixed UI coordinates on macOS. If a dialog changes, compare its capture before interpreting a failure.

## Repeat the optional mod tests

The following replay requires access to the Desktop mod sources at revision `9f5baf3723418132c7dc1d3ed1ea1c9c2c5a06c4`. The sources are not redistributed here. Without that checkout, the recorded results and the [test actions](web.ts.txt) can still be inspected. Use the same working directory as above and make a copy of the matching source tree at `desktop/`.

```sh
curl -fL https://registry.npmjs.org/svgedit/-/svgedit-7.5.0.tgz -o svg.tgz
shasum -a 256 -c "$src/archives.sha256"
tar -xf svg.tgz -C "$PWD" package/dist/editor
node web.ts imm svg
git clone https://github.com/GoogleChromeLabs/squoosh.git squoosh
(
  cd squoosh
  git checkout --detach e8d35e0fb66eb16eff6fe8fc773eabcbb7128de3
  git apply ../desktop/agent-native/mods/squoosh/001-local.patch
  git apply ../desktop/agent-native/mods/squoosh/squoosh-limit-size/changes.patch
  npm ci --prefix "$PWD" --legacy-peer-deps
  npm run build
)
node web.ts sq
```

Squoosh used an existing build at the revision above. Its replay checks the exact byte counts observed here, so a different encoder may time out. Inspect the new size before drawing a conclusion.

## Images and credits

Apollo 11 frame AS11-40-5878 by NASA / Edwin “Buzz” Aldrin. [NASA caption](https://science.nasa.gov/resource/apollo-11-bootprint/) and [Lunar and Planetary Institute scan](https://www.lpi.usra.edu/resources/apollo/images/print/AS11/40/5878.jpg). The compression image and the small sharpness samples come from [Squoosh’s bundled demo photo](https://github.com/GoogleChromeLabs/squoosh/blob/e8d35e0fb66eb16eff6fe8fc773eabcbb7128de3/src/shared/prerendered-app/Intro/imgs/demos/demo-large-photo.jpg). The magazine is DesignCraft’s built-in sample.

## Keeping a rating in a resized JPEG

On December 22, 2026, we imported the [3,900 × 3,900 Apollo 11 scan](https://www.lpi.usra.edu/resources/apollo/images/print/AS11/40/5878.jpg) in [LightCraft 0.22.0 for Mac](https://github.com/storytold/lightcraft/releases/tag/v0.22.0) on an M2 Pro. Press **5** to give the photo five stars, **P** to mark it as a Pick, then **D** to open Develop. Export a JPEG in sRGB at quality 90 with Long Edge set to 2,048 pixels and Metadata set to All.

We quit and reopened LightCraft. Both marks remained on the photo in the catalog. The single 2,048 × 2,048 JPEG contained an sRGB profile and a rating of 5 in both EXIF and XMP. We found no Pick field in either and no sidecar file. The JPEG was 1,396,637 bytes. We didn’t test importing the rating in Lightroom or Pixelmator Pro.

## Changing a word in a saved Compositor project

On December 22, 2026, we tested [Compositor 1.9.5](https://github.com/robbietilton/Compositor/releases/tag/v1.9.5), build 91, on an M2 Pro Mac. We created the text in Compositor and closed and reopened the projects within one app session. We didn’t test text imported from a PSD, restart the app or run Pixelmator Pro.

1. Open a 960 × 540 RGB PNG. Press T, draw a text box above the landscape and type **Lake Day** in black, left-aligned Helvetica at size 72. Press Command–Return and save as Day.comp.
2. Close the project and reopen it. Double-click the text on the canvas. Move to the end and press Shift–Left Arrow three times to select **Day**. Type **Night**, press Command–Return and choose File → Save As to save Night.comp.
3. Close the copy. Reopen each project separately, double-click the text to check that it remains editable, then export a PNG.

Each project retained a text layer above the same background. The original read **Lake Day**. The copy read **Lake Night**, although its layer name still said **Lake Day**. Both embedded backgrounds matched the original image pixel for pixel. The exports differed at 4,218 of 518,400 pixels, all within the second word. The first word and the rest of the image matched.

## Painting on a saved PhotoCraft mask

On December 22, 2026, we tested [PhotoCraft 0.24.6 for Mac](https://github.com/storytold/photocraft/releases/tag/v0.24.6) on an M2 Pro. We created a mask in PhotoCraft and reopened the documents within one running session. This check covered neither PSD mask import nor an app restart.

1. Open an opaque 800 × 480 RGB PNG. With the background locked, Reveal All was unavailable. Choose Layer → New → Layer from Background, then Layer → Layer Mask → Reveal All.
2. Select the white mask thumbnail. Paint a horizontal black stroke across the upper left with a 70 px brush at full opacity and flow. Choose File → Save As and change the default PSD format to PhotoCraft. Save a .pcraft file and export a PNG.
3. Close the document, reopen it and export another PNG. Paint across the lower right on the same mask. Export the result and save a second .pcraft file. Close it, reopen it and export again.
4. Choose Layer → Layer Mask → Disable Layer Mask. Export a PNG, save a separate .pcraft copy with the mask disabled, then close and reopen that copy.

| Comparison                                      | Pixels that changed out of 384,000 |
| ----------------------------------------------- | ---------------------------------: |
| Original image to first stroke                  |                             20,828 |
| First stroke before and after reopening         |                                  0 |
| Reopened image to second stroke                 |                             20,310 |
| Second stroke before and after reopening        |                                  0 |
| Original image to export with the mask disabled |                                  0 |

We compared all four RGBA channels. The grayscale mask changed at exactly 20,310 positions on the second stroke. The underlying image matched the original in all three projects.

Twice, disabling the mask put a red X on its thumbnail while both stripes still looked transparent on the canvas. Both immediate PNGs and the export after reopening matched the original image pixel for pixel. Reopening the copy with the mask disabled also restored the full image on screen.

## PhotoCraft PNG exports under concurrent load

On December 20 we ran PhotoCraft 0.24.6 in two independent contexts in the same headless Chromium 159.0.8154.6 process on an M4 Max. We used Playwright Core 1.63.0 at 1440 × 980 with service workers and external requests blocked. The [36 PNG exports](photocraft.csv) include the initial state, the flipped image and the result after undo. The guide shows the flipped state. Sixteen of the 36 exports overlapped an export in the other context.

1. Use the [pinned sources](../../psd-import/sources.json) for `blend-and-clipping.psd` (512 × 512) and `clipping-mask.psd` (360 × 200). Check SHA-256 before opening each file in its own context. Use the [local web setup](../../psd-import/README.md).
2. With both documents open, repeat this sequence concurrently in each context. Export a PNG, apply Flip Canvas Horizontal, export again, undo and export a third time. Keep each file open for one warm-up sequence and six recorded sequences. An earlier warm-up stopped on a disk space check and contributed no data.
3. For each export, open the command palette with Ctrl+F and enter Quick Export as PNG. Press Enter and decode the file after Playwright saves the download.
4. Check dimensions and compare each output with the original PhotoCraft render, its horizontal reflection or the restored original. Compare each RGB channel over both black and white backgrounds. All 36 images matched their expected states. Within each file, all six flipped exports shared one digest and every undo matched the pre-edit PNG byte for byte.

The two inputs exercise different masks and blends. We did not check the fidelity of an edited PSD in another editor.

## December 20 shared M5 Pro tests

We used a 48 GiB M5 Pro running macOS 27.2 under variable background load. Squoosh times in milliseconds follow trial order. The two series used different browsers and file operations.

### Stock Squoosh

We opened [Squoosh](https://squoosh.app/) signed out in Chromium 159.0.8154.6 at 1360 × 900, alternating file and setting order in fresh contexts. The web build was unpinned. We timed file selection through saving the download. Adjusted settings include waiting for the default encode first. We excluded pilots and checked the downloaded images separately. Both 1280 × 800 synthetic inputs were opaque. All six runs per setting produced identical bytes within that setting.

| Setting            | Output bytes | Six observations (ms)                                |
| ------------------ | -----------: | ---------------------------------------------------- |
| OxiPNG effort 2    |       90,057 | 1866.52, 1841.36, 2346.41, 1824.55, 1830.47, 2330.99 |
| OxiPNG 256 colors  |      121,024 | 2347.68, 2359.87, 2346.03, 2337.68, 2342.14, 2359.00 |
| MozJPEG quality 75 |       75,467 | 815.38, 341.09, 330.91, 328.80, 344.26, 331.50       |
| MozJPEG quality 55 |       42,254 | 511.16, 502.79, 503.81, 507.00, 500.33, 505.03       |

The original gradient PNG occupied 124,762 bytes. The default PNG preserved every pixel while the 256-color version with dithering introduced visible differences. The landscape JPEG input occupied 560,090 bytes at quality 96. Mean absolute channel error was 4.03 at quality 75 and 4.43 at quality 55 on an 8-bit scale. TinyPNG rejected both files with HTTP 401 and 400 responses. Error times are excluded.

### PhotoCraft layered poster

In the cached demo editor (build 1505) we opened the 1100 × 1260 Riviera PSD in Chromium 156.0.8078.4 at 1440 × 980. After selecting the file, we checked the first sampled frame that matched all four canvas probes. We pressed Ctrl+I on the title, verified the inversion, pressed Ctrl+S and saved the download locally before cleanup. The final round used a fresh browser after an interruption.

All six saved PSDs retained five layers with their names, order and bounds. The other four layers decoded identically, and 60,210 visible title pixels inverted exactly. In the flattened composite, 464 pixels outside the title changed by at most one channel level. We did not reopen the files in Photoshop.

## Shared album viewing

On December 20, 2026 we opened a public Google Photos album of two synthetic wallpapers while signed out on a shared M5 Pro. Six warm runs checked the first image in the viewer and then the next one. We required the distinct decoded 423 × 920 viewer images, checking their sources and screenshots against the warmup. A stretched 132 × 288 thumbnail did not qualify. The Immich demo required sign-in and its sample share was unavailable. The earlier Immich mod timing measures a separate task.

- Open (ms) 516.4, 515.0, 515.4, 516.4, 517.1, 514.6.
- Next (ms) 345.6, 347.5, 330.7, 340.6, 341.1, 342.2.

## Moving one shape

On December 20, 2026, SVG-Edit 7.5.0 and VectorCraft 0.25.3 opened the [same 640 × 480 SVG](nudge.svg) in fresh offline contexts on a shared M4 Max. We alternated six pairs after a warmup in headless Chromium 159.0.8154.6. Adobe Illustrator was unmeasured.

In both editors we opened the drawing, clicked the blue rectangle, pressed Shift-Right and saved the export. We checked element bounds in SVG-Edit and canvas pixels in VectorCraft. Each file preserved all four IDs, fills and bounds, including the expected 10-pixel shift. VectorCraft converted the rounded rectangle to a path and 151 pixels differed from the reference. SVG-Edit matched the reference pixels.

For SVG-Edit, import ran from file selection until the drawing appeared. The move ran from the click on the rectangle through Shift-Right and the visible change. Both timings included two more animation frames. Export ran from final confirmation through saving the download.

| Editor   | Import (ms)                    | Move (ms)                          | Save (ms)                          |
| -------- | ------------------------------ | ---------------------------------- | ---------------------------------- |
| SVG-Edit | 59.5, 55, 58, 54.8, 58.4, 57.3 | 32.1, 33.3, 33.4, 33.3, 33.3, 33.3 | 41.6, 32.1, 29.3, 29.3, 33.9, 28.4 |

## Panning a photo

We used picture 19 of 30 in [Google Photos](https://photos.app.goo.gl/e1rzbAdqvf6c4ogT7) and picture 1 of 10 in [Immich](https://immich.futo.org/s/sxsw26-slides) on December 20, 2026. The artwork and rendering loads differed. Google Photos used eight tiles at 1.33 times the fitted size. Immich used a 7680 × 4320 JPEG at twice the fitted size. Google reported build `boq_photosuiserver_20261216.06_p1`. Immich scripts had SHA-256 prefixes `7bec9bbeff12`, `0751e3d99347`, `c62a259caf98` and `0c88c6aaef07`.

Playwright 1.64.0 drove headless Chromium 156.0.8078.4 at 1440 × 920 on a shared M5 Pro running macOS 27.2. At y = 460 we moved the held pointer from x = 780 to 660 and back. Each timer began at the destination pointer move and ended after three consecutive visible frames within 0.25 pixels of the expected position. We held the pointer for 300 ms before release and checked the result again 350 ms later. Those waits, zooming and screenshot checks were outside timing. We verified the 120-pixel displacement in the overlapping image regions.

Two setup sessions stopped before measurement. After two warmups we kept rounds 1, 3, 4, 6, 7 and 8. Google Photos went first in rounds 1, 4 and 7. Rounds 2 and 5 had network activity during validation. The return always followed the leftward move. Frame cadence affects the result.

| Viewer        | Left in milliseconds           | Return in milliseconds             |
| ------------- | ------------------------------ | ---------------------------------- |
| Google Photos | 51.2, 51.2, 51.4, 50, 50, 50.1 | 48.9, 50, 50, 48.9, 50, 50         |
| Immich        | 32.8, 27.1, 29.6, 21, 20.6, 30 | 26.4, 20.3, 38.7, 34.5, 23.3, 35.6 |

## Exposure adjustments

On December 20, 2026, we opened **Make colors pop** in [Lightroom web](https://lightroom.adobe.com/home/edit) while signed out (bootstrap.e1b264e50c792d8f.js). We passed the same JPEG bytes in memory to the local file chooser in [LightCraft 0.22.0](https://github.com/storytold/lightcraft/releases/tag/v0.22.0). The 2,560 × 1,707 sample was 1,978,766 bytes with SHA-256 `cc8ab6185c5da767575f0fbb08155a05d6a6a3e809574f628cc646317ecffcbb`. LightCraft had no external network access. Neither editor made requests during the exposure changes.

Both editors ran in headless Chrome for Testing 159.0.8154.6 with WebGL 2 over Metal on a shared M4 Max running macOS 27.2. At 1,440 × 960 and device scale 1, the fitted previews measured 1,044 × 696 in Lightroom and 1,072 × 716 in LightCraft with its filmstrip hidden. We clicked the Exposure slider track under Light to raise exposure about one stop, then double-clicked the thumb to reset. The nearest slider positions gave +1.00 EV in Lightroom and +0.99 EV in LightCraft.

After each input we checked the first 360 × 240 browser screencast frame matching that editor’s reference. At 20%, 50% and 80% across the photo’s horizontal midline, each region had to match within 2.5 RGB levels per channel and differ from the opposite state by at least 15 levels in one channel. We then checked the exposure value in Lightroom’s input and read the LightCraft control with optical character recognition. All 24 retained previews matched their own full-size reference exactly. Frame cadence and capture overhead affect when a match appears in the recording. These checks cover only the JPEG preview. We did not test RAW processing or export in this exercise.

One setup session stopped before the trials. After one warmup per editor, we excluded rounds 1–4 for competing CPU activity, with uneven disk reads and page-ins in round 1. We kept rounds 5–10 in order, alternating the first editor each round starting with Lightroom. We made no exclusions based on response time. The separate LightCraft export above used a different file.

### Compositor interface images

[Portrait screenshot](https://github.com/robbietilton/Compositor/blob/v1.9.5/docs/images/compositor.webp) from the publisher’s 1.9.5 README.

MIT License

Copyright (c) 2026 Wonder Assembly LLC

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
