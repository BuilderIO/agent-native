# Can you change a word in a layered Photoshop template?

We edited two public PSDs in PhotoCraft 0.24.6 and Compositor 1.9.5 (91) on an M5 Pro with 48 GB of memory and macOS 27.2 on December 22, 2026. Both were the native Mac apps. We left the available fonts alone. The results apply to a Mac missing the original typefaces. We did not isolate the cause of each visual difference.

## A four-letter button

Open a copy of [Jungle Slot Assets by danitorres567](https://opengameart.org/content/jungle-slot-assets) as layers. Export a full-size PNG before editing. Find the SPIN text layer (448) in the spin button group. Select all four letters, type PLAY and commit without resizing the box. Export again, save an editable copy, close it and reopen it. Export a third PNG and try editing the same layer again.

Both apps retained 271 content layers, 53 groups and 31 text layers. Both reported missing Jellee. PhotoCraft rendered PLAY in thinner type. Compositor stored the full word in the project, but only PLA appeared in the PNG. Each reopened copy reproduced its own edited PNG pixel for pixel. We could still change the word to GO in both.

PhotoCraft saved a PSD with the same layer and group IDs, 14 Smart Object records, 62 style records and 92 vector masks. The blend codes changed on 45 group records. Compositor saved a .comp project. Its importer reported rasterizing 14 Smart Objects and 92 vector layers and omitting 19 gradient overlays. A count of retained records alone cannot establish that the original effects still work.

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

Photoshop recognized the SPIN type layer and warned about the missing Jellee font. We did not retype it or replace Smart Object contents in Photoshop. The PLAY edit above was a separate test on the M5.

### Look closely at a PNG before delivery

On the untouched artwork, PhotoCraft’s Save As PNG and Photoshop’s Quick Export produced different RGB values at 344,890 of 2,073,600 pixels. Most differences were small. Only 13,378 pixels (0.65%) differed by more than 32 levels in any channel. Alpha matched everywhere. The mean absolute difference was 0.462 levels per channel. Each editor produced identical files across its own four exports.

![Left to right, original PSD composite, Photoshop PNG, PhotoCraft PNG and unamplified absolute RGB differences](../../../../public/store-preview/samples/psd/jungle-detail.png)

The two editors’ own saved PSD previews with the monkey hidden differed at 281,143 pixels, including 5,284 over 32 levels. Those previews are separate from what Photoshop rendered on reopening. We did not grade speed on this illustration because the outputs differed, the apps ran in separate blocks and both saw limited scratch space.
