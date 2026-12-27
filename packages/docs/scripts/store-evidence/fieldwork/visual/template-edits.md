# Editing layered Photoshop files

We edited two public PSDs in PhotoCraft 0.24.6 and Compositor 1.9.5 (91) on an M5 Pro with 48 GB of memory and macOS 27.2 on December 22, 2026. Both were the native Mac apps. We left the available fonts alone. The results apply to a Mac missing the original typefaces. We did not isolate the cause of each visual difference.

## A status label and a reversible mask

Open [Info-box by kindland](https://opengameart.org/content/info-box) and export an untouched PNG. In the first tab, replace OFFLINE (186) with AWAY. Compare each edited PNG with its own unedited export. PhotoCraft changed 343 pixels within the original label area. Compositor changed 379 pixels outside it. The top left of the changed area was 60 pixels farther left and 8 pixels higher in Compositor. Its imported label was already offset before the edit.

In a separate pass select the mask thumbnail on Color Fill 2 (123) inside The Box. Invert the mask, export, save, reopen and export again. Then reselect the mask, invert it back and export a final time. The first inversion changed 64,115 pixels in PhotoCraft and 64,051 in Compositor, all inside the mask bounds. Both reopened exports matched their inverted versions. Both final exports matched their respective unedited versions exactly.

PhotoCraft kept the three adjustment layers. Turning off Vibrance changed 431,094 pixels. Compositor skipped Vibrance, Exposure and Photo Filter, leaving 42 of 45 content layers. It converted all 12 Smart Objects to pixels.

## How we compared the files

We used a fresh filename for each export. In Compositor, reusing a moved filename once produced a save error. PhotoCraft used Quick Export as PNG, and Compositor used Export PNG. Both files were fully opaque. For the untouched exports we compared decoded 8-bit RGB values against the flattened image embedded in the original PSD. That reference predates this test. We did not render it in a new Photoshop session on this Mac.

| Original           |        Canvas |            PhotoCraft |             Compositor |
| ------------------ | ------------: | --------------------: | ---------------------: |
| Jungle Slot Assets | 1,920 × 1,080 |  8,651 pixels (0.42%) |  88,079 pixels (4.25%) |
| Info-box           |     840 × 563 | 20,413 pixels (4.32%) | 57,047 pixels (12.06%) |

Each count includes pixels where at least one red, green or blue value differed by more than 10 on a 0–255 scale. The comparison uses raw channel values without a color transform. The threshold describes these two examples only. Font substitution and conversion losses prevented a matched speed comparison. These checks carry no speed or compatibility grade.

[All 21 comparisons and reference filenames](template-exports.csv) include the mean absolute difference across all three channels. Files prefixed pc are PhotoCraft exports or saved composites. The two originals are [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

| Download                                                                         |      Bytes | SHA-256                                                          |
| -------------------------------------------------------------------------------- | ---------: | ---------------------------------------------------------------- |
| [Jungle](https://opengameart.org/sites/default/files/jungle%20slot%20assets.psd) | 24,853,843 | c7fb3649e9b4c962146a42c4645a6c0af6075857bd33d1623d8e10897743b9ae |
| [Info-box](https://opengameart.org/sites/default/files/some-box.psd)             | 59,940,218 | 0a0ec1568be997c6bc476ea2ec64ce5a99e6287e62f4cc9d199fb25d03420340 |

## Opening PhotoCraft’s revision in Photoshop

For a separate handoff test we used PhotoCraft 0.24.6 and Photoshop 2027 (28.1.0) on an M4 Max with 48 GB of memory and macOS 27.2. We hid the top-level monkey group in a fresh copy of Jungle Slot Assets and saved a new PSD in each Mac editor. In Photoshop we opened the two files separately at 100% zoom. We also saved a third PSD from the reopened PhotoCraft revision.

The Photoshop canvas matched in both reopens. We compared just the artwork, since the Layers panel could show different selections. After Photoshop saved the PhotoCraft revision, the decoded composite and all 271 layer images matched Photoshop’s own control. Only the monkey group’s visibility flag changed from the original, hiding 33 items including the group itself.

The layer order, names, IDs, 53 groups, 31 text records, 92 vector masks and 14 Smart Object placements survived. We resolved the placements to eight embedded files. PhotoCraft kept their original bytes. After Photoshop saved both versions, placement transforms and the embedded files they referenced matched between the two. Both saves omitted 92 raster records associated with the vector masks. This file did not establish how a hand-painted mask travels through Photoshop.

Photoshop warned that the original typeface was missing. We left the lettering alone for the layer comparison.

### Font substitution

We repeated the headline edit separately in Photoshop 28.1.0, PhotoCraft 0.24.6 and Compositor 1.9.5 on the same M4 Max. Photoshop substituted Myriad Pro Regular for Jellee Roman. Both Photoshop and PhotoCraft rendered the entire four-letter replacement. Compositor stored all four letters but displayed only three in the PNG. We repeated the edit using Arial Regular at 72 points in all three editors. The same letter was missing in Compositor after reopening, so installing the same font alone does not explain the difference. We did not determine the cause.

### Look closely at a PNG before delivery

On the untouched artwork, PhotoCraft’s Save As PNG and Photoshop’s Quick Export produced different RGB values at 344,890 of 2,073,600 pixels. Most differences were small. Only 13,378 pixels (0.65%) differed by more than 32 levels in any channel. Alpha matched everywhere. The mean absolute difference was 0.462 levels per channel. Each editor produced identical files across its own four exports.

The two editors’ own saved PSD previews with the monkey hidden differed at 281,143 pixels, including 5,284 over 32 levels. Those previews are separate from what Photoshop rendered on reopening. We did not grade speed on this illustration because the outputs differed, the apps ran in separate blocks and both saw limited scratch space.

## Riviera travel poster

[Download the original print design](../../../../public/store-preview/samples/riviera.psd). On an M2 Pro running native Compositor 1.9.5 (91), File → Import preserved all five raster layers. The sun moved 328 pixels to the left without changing the coastline, title, background or sky. This tests independent layer movement. The original title is a picture layer. We took the pictures below later in the same version, with the sun 294 pixels left of its original position and 5 pixels higher. [Imported poster](../../../../public/store-preview/samples/riviera-compositor.webp) · [Revised poster](../../../../public/store-preview/samples/riviera-compositor-sun.webp)

## Type on the Riviera poster

For the type comparison we added a live city name above the date on the original five-layer design. The title at the top remains artwork. The six-layer master is 1100 × 1260 pixels. Its city layer contains NICE, set in Arial Bold at 54 points with tracking 130 and centered at x = 550. The original Photoshop text baseline is y = 1088. The [downloadable master](../../../../public/store-preview/samples/psd/riviera-type.psd) omits private metadata. Its SHA-256 is `88ba1eae2cd4b10172c715a328b546af8313b4c0eba7175e434eaab1aa329593`.

We opened separate copies on the same M4 Max in Photoshop 28.1.0, PhotoCraft 0.24.6 for Mac and Compositor 1.9.5. We replaced the city with LYON and compared the PNG exports. Photoshop and PhotoCraft showed all four letters. Compositor rendered NIC on import and LYO after the change. Arial Bold was available on the Mac. This rules out a missing system font as a sufficient explanation. It does not establish the cause.

The full-size PNGs from PhotoCraft and Compositor differed from Photoshop at 2,293 and 5,872 of 1,386,000 pixels respectively. Any difference in decoded RGBA counts. The linked export details show x 310–789 and y 920–1187 without rescaling. The midpoint of PhotoCraft’s word was 3.5 pixels to the left of Photoshop’s. Photoshop recognized its live text, and updating the type restored an exact composite match. Compositor stored the full word but its PNG still lacked the final letter after reopening. Its exported PSD contained six raster layers and no editable text.

[Original design with live city name](../../../../public/store-preview/samples/psd/riviera-nice.webp) · [Photoshop export detail](../../../../public/store-preview/samples/psd/riviera-photoshop-label.webp) · [PhotoCraft export detail](../../../../public/store-preview/samples/psd/riviera-photocraft-label.webp) · [Compositor export detail](../../../../public/store-preview/samples/psd/riviera-compositor-label.webp)

## The alpine photograph

The paired editor windows use [Pexels 417074](https://images.pexels.com/photos/417074/pexels-photo-417074.jpeg?auto=compress&cs=tinysrgb&w=2700). The [Compositor capture](../../../../public/store-preview/samples/lake-compositor.webp) shows version 1.9.5 (91) on an M2 Pro. All three windows show the full photograph. These images compare the workspaces, not rendering fidelity.

## Color adjustments

On December 22, 2026 we used the native Mac versions of PhotoCraft 0.24.6 and Photoshop 28.1.0 on one M4 Max. We opened copies of two 1600 × 1600, 8-bit color composites from the ESA/Hubble FITS Liberator datasets. Both editors displayed all twelve layers. We exported each original, hid the Hue/Saturation adjustment clipped to the red exposure, then exported again. We decoded the PNGs to RGB without converting profiles and compared all 2,560,000 pixels in each pair. The measurements below are from the full exports, before cropping.

| Dataset                                                                  | Hidden adjustment | Largest channel difference before | Largest channel difference after |
| ------------------------------------------------------------------------ | ----------------- | --------------------------------: | -------------------------------: |
| [Messier 17](https://esahubble.org/projects/fits_liberator/m17data/)     | Hue/Saturation 1  |                                 7 |                                6 |
| [Bug Nebula](https://esahubble.org/projects/fits_liberator/ngc6302data/) | Hue/Saturation 3  |                                 2 |                                1 |

Each color channel ranges from 0 to 255. Photoshop matched both original embedded images exactly. The Bug Nebula edit changed 2,551,511 pixels in Photoshop and 2,551,496 in PhotoCraft. [Per-channel measurements](hubble-results.json)

Compositor 1.9.5 (91) on an M2 Pro imported all 12 layers from the same Bug Nebula PSD. We hid and restored the red Hue/Saturation layer. All 3,027,600 pixels in the sampled canvas region changed and then returned to the original Compositor view. We exported the restored image. The PNG differed from the PSD’s embedded composite at all 2,560,000 pixels. The blue channel was zero throughout, including in the saved PNG. This comparison concerns rendering on those two Macs. It does not establish the cause.

| Bug Nebula file                                                                                                                           | SHA-256                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [Original 8-bit PSD in the ESA archive](https://esahubble.org/static/projects/fits_liberator/datasets/ngc6302/ngc6302_composite_8bit.zip) | `718de0338a6368cbef64882ff8531baa65361ade9021d3a6774ef6516c7e062a` |
| Compositor PNG                                                                                                                            | `a872d86a26625e54926cbdb1355cbf278b1a99f11793e9c1a32c11d174536077` |

The reviews show matching 560 × 560 details from (422, 480). The Photoshop panel uses the identical embedded reference. The three-editor comparison shows the unedited file. The PhotoCraft review shows the original and both edits with the adjustment hidden. We measured full-size exports before cropping or compression. Only the Compositor detail uses lossy WebP (quality 97). The [Compositor window](../../../../public/store-preview/samples/psd/nebula-compositor.webp) shows the imported PSD with all adjustments visible.

Bug Nebula from [ESA](https://www.esa.int/)/[NASA](https://www.nasa.gov/) and Albert Zijlstra · [Image credit](https://esahubble.org/images/heic0407a/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The Omega Nebula (Messier 17) details are lossless 680 × 680 crops from (794, 842). The first shows the PSD composite. The other two show the red adjustment hidden. The largest difference between editors was seven levels before the change and six after it. [ESA](https://www.esa.int/), [NASA](https://www.nasa.gov/) and J. Hester (Arizona State University) · [Image credit](https://esahubble.org/images/heic0305a/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The [Illuminated reeds comparison](../../psd-import/edits/README.md) uses the original embedded composite of the CC0 PSD by 34j as the starting image. The second image is the PhotoCraft export with the lights brighter.

## The same checks in Compositor 2.1.1

On December 22, 2026 we repeated three Compositor checks in version 2.1.1 on the M4 Max. Our test copy ran with network access, update checks and access to coding agents’ folders turned off.

- **Riviera city name.** The poster still opened as NIC, and LYON still showed as LYO on the canvas and in the PNG. The pictured part of the PNG is identical to the 1.9.5 one. Dragging the text box wider brought the N back, but the name was no longer centered.
- **Bug Nebula.** The PNG still had a blue value of zero at every pixel. Before importing, Compositor listed the color adjustments as ones that “may not match Photoshop exactly”.
- **Info-box.** All 12 Smart Objects became pixels again, and Vibrance, Exposure and Photo Filter were skipped. Compositor listed each of these before importing.

We didn’t repeat the edits to the template, the poster sent back to Photoshop or the timings. Those results are from 1.9.5.
