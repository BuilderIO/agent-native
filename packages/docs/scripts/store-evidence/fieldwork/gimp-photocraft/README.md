# GIMP and PhotoCraft for the web on Linux

On December 26, 2026 we opened a 604 MB Photoshop document and exported a full-size PNG and a layered PSD in each editor. These measurements compare GIMP 3.2.2 with PhotoCraft 0.24.6 for the web. Only GIMP gets its guide grade from this test. We kept the Mac results separate.

## What we checked

The uncompressed 8192 × 6144 RGB document had three opaque, full-size 8-bit layers named Tile01, Tile02 and Tile03. Each held a different pattern. The top layer hid the other two. We checked the screen after opening the file and selected Tile02 to confirm the editor responded. We reopened each PNG and compared every pixel with the reference image. For each PSD we checked both the flattened preview and the pixels of every named layer, including the two hidden behind the top one. We accepted no pixel differences.

This tests simple raster layers. It says nothing about keeping text, masks, effects or adjustment layers editable. Files can differ in metadata, profiles or compression even when the decoded pixels match.

## How we timed it

Both apps ran one at a time on the same Linux computer with 16 virtual CPUs, an NVIDIA L4 and a 1920 × 1080 display. We served the web app locally in Debian Chromium 156.0.8078.159 with its sandbox on and hardware acceleration verified. Neither editor had outside network access. During export GIMP reported that its Glycin image loader ran without its own sandbox. That may have saved GIMP some time. We couldn’t isolate the effect.

We warmed both editors with two complete practice passes. We restarted each editor for its turn and opened the original file separately for each job. We reloaded the web page before each job. We timed the interfaces from outside both apps. GIMP went first in rounds one and three. PhotoCraft went first in round two.

- **Open the PSD.** We clicked Open in the file picker and timed through the last visible redraw, including PhotoCraft’s memory confirmation. The editors chose their own zoom levels, 12.5% in GIMP and 8.33% in PhotoCraft. We counted a change when at least 30 screen pixels changed by more than 6 out of 255 in any color channel. We excluded the 17 seconds used to confirm the screen had settled and the subsequent layer selection.
- **Export a PNG.** We chose Export As in GIMP and Quick Export as PNG in PhotoCraft.
- **Write a layered PSD.** We chose Export As in GIMP and Save As in PhotoCraft.

For both exports the clock started with the command and stopped at the last change to the file’s identity, size or modification time. We included opening the dialog, entering equal-length paths, a 350 ms pause after entry and confirming default options. We excluded the five seconds used to confirm the file was stable.

## Results in milliseconds

| Editor     | Job                    |  Round 1 |  Round 2 |  Round 3 |   Median |
| ---------- | ---------------------- | -------: | -------: | -------: | -------: |
| GIMP       | Open the 604 MB PSD    |  8524.22 |  8227.66 |   9320.7 |  8524.22 |
| GIMP       | Export a full-size PNG |  9444.14 |  9451.74 |  9411.48 |  9444.14 |
| GIMP       | Write a layered PSD    |  8929.38 |  9037.26 |  8855.79 |  8929.38 |
| PhotoCraft | Open the 604 MB PSD    | 12163.43 | 12798.37 | 12517.22 | 12517.22 |
| PhotoCraft | Export a full-size PNG | 10883.06 | 10925.34 |  10948.1 | 10925.34 |
| PhotoCraft | Write a layered PSD    | 19123.57 | 19326.39 | 19099.82 | 19123.57 |

GIMP was faster on all three jobs. The biggest gap came when writing the layered PSD, at 8.9 seconds in GIMP and 19.1 seconds in PhotoCraft for the web. Both editors preserved every pixel in the PNG, the PSD preview and all three layers. We used simple raster layers, so the test doesn’t tell you whether text or effects stay editable.

PhotoCraft's 'Saving…' label was not checked; even 9 more seconds on its PSD save would change no letter, order or claim.

For each job we gave full credit through 100 ms above the faster median. We divided each median by that limit, treating ratios below one as one. Each score is 100 divided by the geometric mean of the three ratios.

| Rounds included |   GIMP | PhotoCraft for the web |
| --------------- | -----: | ---------------------: |
| All three       | 100.00 |                  65.75 |
| 2 and 3         | 100.00 |                  66.02 |
| 1 and 3         | 100.00 |                  66.96 |
| 1 and 2         | 100.00 |                  65.50 |
