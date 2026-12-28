# Opening and saving PSDs in the Mac apps

December 22, 2026 · PhotoCraft 0.24.6 and Compositor 2.1.1 for Mac · Photoshop 28.1.0 · M4 Max, 48 GB of memory, macOS 27.2

**PhotoCraft passed 17 of 22 files. Compositor passed 9.** Five of Compositor’s nine came back less editable: a color adjustment was dropped, or Smart Objects, shapes or fill layers became plain pixels.

We used the same 26 [psd-tools files](../sources.json) as the [earlier test](../README.md) of PhotoCraft’s web version. A file passes if it does all three:

1. It looks right in the app. We exported a PNG and compared it with [Photoshop’s own PNG](../reference.jsx) of the original.
2. The copy we saved from the app opens in Photoshop without a repair prompt, with our edit in place.
3. That copy still looks right in Photoshop, compared with Photoshop’s PNG of the original.

Looking right means no red, green or blue value differs by more than 8 on a scale of 0 to 255, over both black and white. Four files aren’t counted: three 32-bit ones (300dpi, pen-text and vector-mask) and one with an artboard.

**The edit was one empty layer named Handoff.** This doesn’t test changing a mask, text or a filter.

## Results

The numbers are the largest difference in any color channel. We saved copies of the ten counted files that looked right in Compositor, so the other files say Not saved.

| File                    | PhotoCraft opens | PhotoCraft returns | PhotoCraft | Compositor opens | Compositor returns | Compositor | Layer types Compositor lost |
| ----------------------- | ---------------: | -----------------: | ---------- | ---------------: | -----------------: | ---------- | --------------------------- |
| 1layer                  |                0 |                  0 | Pass       |                0 |                  0 | Pass       |                             |
| 2layers                 |                0 |                  0 | Pass       |                1 |                  1 | Pass       |                             |
| 300dpi                  |      Not counted |             Opened |            |          Refused |          Not saved |            |                             |
| adjustment-mask         |                0 |                  0 | Pass       |                0 |                  0 | Pass       | BRIGHTNESSCONTRAST 1->0     |
| adjustment_clipping     |                1 |                  0 | Pass       |              109 |          Not saved | Fail       |                             |
| artboard                |      Not counted |             Opened |            |      Not counted |          Not saved |            |                             |
| blend-and-clipping      |              128 |                  0 | Fail       |              255 |          Not saved | Fail       |                             |
| clipping-mask           |               23 |                  0 | Fail       |               23 |          Not saved | Fail       |                             |
| masks                   |               40 |                  0 | Fail       |              255 |          Not saved | Fail       |                             |
| opacity-fill            |                0 |                  0 | Pass       |                0 |                  0 | Pass       | SOLIDFILL 1->0              |
| patterns                |               56 |                  0 | Fail       |              105 |          Not saved | Fail       |                             |
| pen-text                |      Not counted |             Opened |            |          Refused |          Not saved |            |                             |
| placedLayer             |                0 |                  0 | Pass       |                0 |                  0 | Pass       | SMARTOBJECT 3->0            |
| semi-transparent-layers |                0 |                  0 | Pass       |                0 |                  0 | Pass       |                             |
| smart-object-v8         |                0 |                  0 | Pass       |                0 |                  0 | Pass       | SMARTOBJECT 1->0            |
| stroke-center           |                0 |                  0 | Pass       |                0 |                  0 | Pass       | SOLIDFILL 1->0              |
| text                    |                0 |                  0 | Pass       |              255 |          Not saved | Fail       |                             |
| transparentbg-gimp      |                0 |                  0 | Pass       |                0 |                  0 | Pass       |                             |
| vector-mask             |      Not counted |             Opened |            |          Refused |          Not saved |            |                             |
| brightnesscontrast_rgb  |                5 |                  0 | Pass       |              115 |          Not saved | Fail       |                             |
| curves_rgb              |                1 |                  0 | Pass       |              209 |          Not saved | Fail       |                             |
| exposure_rgb            |                1 |                  0 | Pass       |              126 |          Not saved | Fail       |                             |
| huesaturation_rgb       |              121 |                  0 | Fail       |              231 |          Not saved | Fail       |                             |
| invert_rgb              |                0 |                  0 | Pass       |              255 |          Not saved | Fail       |                             |
| levels_rgb              |                1 |                  0 | Pass       |                6 |                114 | Fail       | LEVELS 4->0                 |
| threshold_rgb           |                0 |                  0 | Pass       |              255 |          Not saved | Fail       |                             |

We ran the opening test twice in each app and got the same numbers both times. We saved and returned each file once. PhotoCraft’s largest differences matched its web version for all 22 counted files, and none of its 26 returned copies lost a layer type. [Every result](results.json)

## What went wrong in Compositor

- **Color adjustments.** Seven of the 13 failures. It skipped Brightness/Contrast, Exposure, Invert and Threshold. Curves made no visible difference. Hue/Saturation looked different. In adjustment_clipping, Curves lost their clipping.
- **levels_rgb.** It looked right in Compositor, but saving left the Levels layers out, so Photoshop showed a different picture. Compositor’s export window says it leaves adjustment layers out.
- **text.** The lettering came out slightly heavier and about a pixel lower.
- **masks.** A font was missing on this Mac and a Gradient Overlay was left out.
- **patterns, clipping-mask and blend-and-clipping.** Pattern Overlay was left out, shapes became pixels, and blending looked different.

PhotoCraft’s five misses are all files that Compositor missed too: blend-and-clipping, clipping-mask, huesaturation_rgb, masks and patterns.

Before importing 15 of the 23 files it opened, Compositor listed what it would change or leave out. It gave no list for blend-and-clipping, text or the artboard, which came out different, or for opacity-fill, whose fill layer became plain pixels. The `listed` field has its wording.

## How we ran it

PhotoCraft ran as a test copy, signed separately, with its own settings folder. We opened, saved and exported through the app’s control port. Compositor also ran as a separately signed test copy. We turned off its network access, update checks and access to coding agents’ folders. We opened each file through the app, pressed Import if it asked, and used File → Export PNG. For the return trip we added the empty layer and used File → Export As → PSD. Photoshop opened every original and every copy with a script, listed the layers and wrote a PNG without saving over anything.

[Compositor’s file reader on its own](../compositor/README.md) is a separate, older check that doesn’t count toward the grade.
