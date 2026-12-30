# Exporting artwork and photos

## Images and credits

Apollo 11 frame AS11-40-5878 by NASA / Edwin “Buzz” Aldrin. [NASA caption](https://science.nasa.gov/resource/apollo-11-bootprint/) and [Lunar and Planetary Institute scan](https://www.lpi.usra.edu/resources/apollo/images/print/AS11/40/5878.jpg).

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

## Compositor interface images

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

## Adding a location in LightCraft

On December 28, 2026, we installed LightCraft 0.23.0 through Get in Agent-Native Desktop 0.2.2508 on a Mac. With one photo and one GPS track, we chose Photo → Metadata → Auto-Tag from Tracklog and opened a GPX file. We selected UTC and clicked Add Locations. LightCraft reported “Tagged 1 photo from the tracklog”. This checks the file picker and the app’s response. We didn’t check coordinates in an exported photo.
