# Lightroom Classic, darktable and RawTherapee speed test

We timed darktable 5.8.0 and Lightroom Classic 16.1 on Dec 25, 2026, and RawTherapee 5.13 on Dec 24, 2026, on three Mac minis of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2). In a standard speed check, the three Macs were within 4% of each other. Each app got the same 20 raw photos from Canon, Sony, Nikon and Fujifilm cameras, did every job five times, and the middle time counts. JPEGs were saved at quality 90 in sRGB. The clock stops when the picture has stopped changing or the last file is complete. Each app gets a tenth of a second per job without a deduction. A separate reader checked the pictures without seeing the times.

We timed Lightroom Classic, the desktop app covered by the same Adobe plan. The newer Lightroom app wasn’t timed, because it opens the signed-in account’s own library. LightCraft wasn’t in this test.

- **Show 20 new raw photos:** until all 20 thumbnails are finished. RawTherapee only opens the folder. darktable and Lightroom Classic add the photos to their library.
- **Brighten 20 raw photos by one stop:** pasting +1.00 onto all 20 photos, until every thumbnail shows its new version.
- **Export 20 raw photos as full-size JPEGs:** until the last file is complete.

[All 45 counted times in milliseconds](runs.csv)

| Job                                     | darktable    | Lightroom Classic | RawTherapee  |
| --------------------------------------- | ------------ | ----------------- | ------------ |
| Show 20 new raw photos                  | 0.50 seconds | 5.6 seconds       | 0.20 seconds |
| Brighten 20 raw photos by one stop      | 1.5 seconds  | 2.6 seconds       | 16.6 seconds |
| Export 20 raw photos as full-size JPEGs | 16.1 seconds | 8.3 seconds       | 66.2 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: darktable C (67.9), Lightroom Classic D (32.2) and RawTherapee D (23.2). RawTherapee was fastest at showing new photos, darktable at brightening them and Lightroom Classic at exporting them. A D here means the app was many times slower than the fastest one in at least one job. It doesn’t mean the app is slow at everything. The letters compare these three apps only.

## Details

- Showing new photos runs until all 20 thumbnails are finished. RawTherapee only opens the folder. darktable and Lightroom Classic add the photos to their library.
- Lightroom Classic’s time starts when our timer hands it the folder, because it doesn’t open the folder by itself. That handover counts in its time. RawTherapee’s starts with a click on its folder, and darktable’s with “add to library...”. The handover took 0.05 seconds. Without it, Lightroom Classic’s score is 32.3, still a D.
- Brightening means pasting +1.00 onto all 20 photos, until every thumbnail shows its new version. darktable shows the brighter photos as 1.70, because it gives every raw photo 0.70 by itself.
- We emptied RawTherapee’s saved thumbnails before every round. Lightroom Classic and darktable started every round with an empty library.
- We turned off the tooltips in Lightroom Classic and darktable, which otherwise appear while the pointer rests on a button.
- We chose eight photos in a row in darktable instead of its usual five, so that all 20 were on screen.
- The apps’ JPEG quality scales differ, so quality 90 isn’t exactly the same setting in all three.
- If any of the Macs were 5% faster or slower, all letters would stay the same.
- The timer was set to stop if another app took over, but we didn’t record whether something briefly covered the window. Lightroom Classic’s import settings were checked in practice, not again in every round.
