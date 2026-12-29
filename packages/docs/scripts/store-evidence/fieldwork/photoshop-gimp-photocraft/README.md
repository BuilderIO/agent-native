# Photoshop, GIMP and PhotoCraft on a Mac on December 27, 2026

**Photoshop was fastest on all three jobs.** It wrote the PNG in 0.6 seconds, against 1.4 in GIMP and 2.0 in PhotoCraft. GIMP and PhotoCraft opened the file in about the same time. PhotoCraft resized faster than GIMP.

Photoshop gets an A (100.00), GIMP a C (55.22) and PhotoCraft a C (54.88). These grades compare only the three apps in this test.

## How we timed it

On December 27, 2026, we ran Photoshop 2027 (28.1.0), GIMP 3.2.8 and PhotoCraft 0.24.6 for the web in Google Chrome 159.0.8154.113 on one M4 Mac mini with 16 GB of memory and macOS 26.6.2. All three used the same 7,680 × 5,760 PSD with two layers. After practice, we ran three rounds of all jobs, then two more of the PNG export and resize because some of those times varied by more than 15%. We changed the order each time, and the middle time counts for each job. We timed opening from handing over the file until the picture appeared. For PhotoCraft that includes its memory warning. A script confirmed the warning, and about 0.43 seconds of each opening was our timer waiting to do so. The PNG clock stopped at the last change to the file. We had planned to time Photoshop’s PNG until its script returned (median 1.15 seconds). After seeing the results we switched to the finished file (0.59 seconds), because that’s how we timed GIMP and PhotoCraft. Its opening and resizing times end when the script returned after telling Photoshop to redraw, and we didn’t check on screen that the picture had appeared by then. GIMP and PhotoCraft end when the picture stopped changing. An empty Photoshop script took about 0.08 seconds, which we left in its times. GIMP’s resizes ranged from 3.14 to 3.65 seconds, with a median of 3.20, and we don’t know why they varied that much. None of this changes a speed grade. With the PNG timing rule we planned before round one, PhotoCraft’s Overall would be 76.0 (B) instead of 73.7 (C). Every PNG matched the original pixel for pixel, and every resized picture kept both layers at 3,840 × 2,880.

The order was Photoshop, GIMP, PhotoCraft in round one, GIMP, PhotoCraft, Photoshop in round two, PhotoCraft, Photoshop, GIMP in round three, Photoshop, GIMP, PhotoCraft in round four and GIMP, PhotoCraft, Photoshop in round five. We opened the file again before rounds four and five, but didn’t count those times. All 39 counted jobs finished on the first try, and all of them count.

- **Photoshop.** One short script per job opened the file, saved a copy as PNG and resized with Bicubic. The PNG used the setting Photoshop’s own window starts on, “Large file size (Fastest saving)”. Before round one, Photoshop had been running for about six minutes, against about one minute before the other rounds.
- **GIMP.** Opening starts with Return in the file picker, exporting with the last confirmation in the PNG dialog and resizing with Return in a dialog already set to Cubic.
- **PhotoCraft.** Opening starts when the browser hands over the file. We looked for the memory warning up to about 105 ms apart. Exporting starts with the click on Quick Export and resizing with Return in a dialog already set to Bicubic.

## Results in milliseconds

| App        | Task                            | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
| ---------- | ------------------------------- | ------: | ------: | ------: | ------: | ------: |
| Photoshop  | Open the 398 MB PSD             | 1676.40 | 1900.22 | 1668.86 |         |         |
| Photoshop  | Export the original as PNG      |  604.50 |  585.03 |  594.61 |  594.57 |  601.68 |
| Photoshop  | Resize to half width and height | 1240.04 | 1228.79 | 1229.19 | 1226.98 | 1233.01 |
| GIMP       | Open the 398 MB PSD             | 2203.39 | 2197.67 | 2333.20 |         |         |
| GIMP       | Export the original as PNG      | 1375.07 | 1379.63 | 1386.75 | 1378.81 | 1383.58 |
| GIMP       | Resize to half width and height | 3136.02 | 3157.48 | 3649.89 | 3609.82 | 3203.94 |
| PhotoCraft | Open the 398 MB PSD             | 2192.66 | 2179.81 | 2192.68 |         |         |
| PhotoCraft | Export the original as PNG      | 2029.89 | 2009.40 | 2014.86 | 2039.02 | 2013.09 |
| PhotoCraft | Resize to half width and height | 2265.60 | 2246.10 | 2238.77 | 2268.43 | 2235.42 |

## What could change the grades

We scored the test again in these ways. Photoshop stayed at A, and GIMP and PhotoCraft stayed at C each time.

- Without any one round.
- Without the timer’s wait at PhotoCraft’s memory warning (434.38, 417.60, 432.58 ms).
- Without the time of an empty Photoshop script (76 ms).
- With each app 5% faster or slower.
- With Photoshop’s PNG timed until its script returned (1150.62, 1560.73, 1125.80, 1075.38, 1174.61 ms). GIMP then scores 67.18 and PhotoCraft 66.76. This was our rule before round one. We changed it after seeing the results, so that all three PNG times end at the finished file.

## What we checked

All 15 PNGs matched the original pixel for pixel, with no transparent pixels. All 15 resized pictures were 3,840 × 2,880 and kept both layers. Compared with averaging each 2 × 2 block of the original, their mean difference was 1.74 levels out of 255 for Photoshop and PhotoCraft and 2.27 for GIMP.

The file had two simple image layers, so this test says nothing about text, masks or effects.
