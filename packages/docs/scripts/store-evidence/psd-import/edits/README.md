# Editing two layered PSDs

**Photoshop recovered both edits.** When we opened the PSDs saved by PhotoCraft, Photoshop rendered each one exactly like its own edited version. We changed the same controls back in Photoshop and recovered both original images pixel for pixel.

These two examples are separate from the [26 import checks](../README.md) and the 22-file pixel comparison. We tested one edit per file on December 20, 2026.

## Files and edits

- **Illuminated reeds** by 34j. [Original PSD](https://raw.githubusercontent.com/34j/cc0-psds/fe9f046ad2cc7feacebfb52344399d873222a4e4/1.psd) · [CC0 dedication](https://github.com/34j/cc0-psds/blob/fe9f046ad2cc7feacebfb52344399d873222a4e4/Readme.md). This 648 × 968 photo composite was made for testing. We raised the existing lights layer from 32% to 60% opacity and kept Linear Dodge. The file stores these values as 82 and 153 out of 255.
- **Retro interface** by darriagada, from Vapor Kit. [Original PSD](https://raw.githubusercontent.com/darriagada/Vapor-Kit/e2a18ce594f428cca59782f2847e2987e7b82d9b/beta/Win31_Navbar.psd) · [CC0 dedication](https://github.com/darriagada/Vapor-Kit/blob/e2a18ce594f428cca59782f2847e2987e7b82d9b/README.md). In this 1440 × 1040 interface template, we hid the Screen Effects group. PhotoCraft reported a missing Fixedsys font. We did not edit the text or isolate the effect of font substitution.

## PNG exports

| File and state        |    Pixels | Any change | Largest channel gap / 255 | Pixels over 8 | Share over 8 |
| --------------------- | --------: | ---------: | ------------------------: | ------------: | -----------: |
| Reeds, original       |   627,264 |     46,587 |                         1 |             0 |           0% |
| Reeds, 60% opacity    |   627,264 |     58,691 |                         1 |             0 |           0% |
| Retro, original       | 1,497,600 |  1,094,780 |                        41 |           941 |      0.0628% |
| Retro, effects hidden | 1,497,600 |    209,649 |                        40 |           924 |      0.0617% |

Each row compares the same state across editors. Coral marks pixels where any RGB channel differed by more than eight levels on white or black. The reeds map is blank because all differences were at most one level. All exports were opaque. We decoded the pixels without converting color profiles, so the counts describe the exported values and cannot predict what a viewer will notice.

| Edited file       | Photoshop                                                           | PhotoCraft                                                        | Difference                                                         |
| ----------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| Illuminated reeds | [PNG](../../../../public/store-preview/samples/psd/reeds-adobe.png) | [PNG](../../../../public/store-preview/samples/psd/reeds-web.png) | [Map](../../../../public/store-preview/samples/psd/reeds-diff.png) |
| Retro interface   | [PNG](../../../../public/store-preview/samples/psd/retro-adobe.png) | [PNG](../../../../public/store-preview/samples/psd/retro-web.png) | [Map](../../../../public/store-preview/samples/psd/retro-diff.png) |

## Repeat the comparison

We used Photoshop 28.1.0 for macOS and the [PhotoCraft 0.24.6 web release](https://github.com/storytold/photocraft/releases/download/v0.24.6/photocraft-web-0.24.6.zip) in Chromium Headless Shell 159.0.8154.6 on one Apple M4 Max running macOS 27.2. We checked all 16 release files against the ZIP and ran PhotoCraft offline at 1440 × 980. We made no speed comparison.

1. Check each original against its SHA-256 in [results.json](results.json). Open independent copies in both editors. Export PNGs before and after the same edit. Use Save As a Copy with PNG compression 2 in Photoshop and Quick Export as PNG in PhotoCraft. In PhotoCraft, select lights and press 6 for the reeds. For the interface, toggle the visibility of Screen Effects in the Layers panel.
2. Save the edited PSDs in PhotoCraft. Reopen each in a fresh PhotoCraft session and export again. Both exports matched PhotoCraft’s own edited PNGs exactly. The first attempt to use a file picker in the same session timed out after saving, so the reopen checks used fresh sessions.
3. Open the PhotoCraft saves in Photoshop. Verify 60% opacity and Linear Dodge on lights, and the hidden Screen Effects group on the interface. Export both. Compare against Photoshop’s own edited exports. Then set lights to 32% and show Screen Effects again. Export and compare against the original Photoshop PNGs.
4. Compare full-size decoded images at identical dimensions. At each pixel take the maximum absolute RGB channel difference over both backgrounds. Count any nonzero difference separately from differences greater than eight. We checked all counts with pngjs and independently with FFmpeg. The published edited PNGs omit text and EXIF metadata. Their decoded pixels match the measured exports.

In [results.json](results.json), `baseline` and `edited` compare the two editors. The remaining entries measure the PhotoCraft reopen, the Photoshop return and the Photoshop reversal described above. The hashes identify these particular inputs and saves. Later saves can differ in metadata. These checks cover the two controls we changed. Other layers, fonts and filters may behave differently.
