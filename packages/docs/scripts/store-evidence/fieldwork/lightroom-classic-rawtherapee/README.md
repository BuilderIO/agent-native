# Lightroom Classic and RawTherapee speed test

We timed Lightroom Classic 16.1 on Dec 25, 2026, and RawTherapee 5.13 on Dec 24, 2026, on two Mac minis of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2). In a standard speed check, the two Macs were within 4% of each other. Each app got the same 20 raw photos from Canon, Sony, Nikon and Fujifilm cameras, did every job five times, and the middle time counts. JPEGs were saved at quality 90 in sRGB. The clock stops when the picture has stopped changing or the last file is complete. Each app gets a tenth of a second per job without a deduction. A separate reader checked the pictures without seeing the times.

We timed Lightroom Classic, the desktop app covered by the same Adobe plan. The newer Lightroom app wasn’t timed, because it opens the signed-in account’s own library. LightCraft and darktable weren’t in this test.

- **Show 20 new raw photos:** until all 20 thumbnails are finished. RawTherapee opens the folder. Lightroom Classic adds the photos to its catalog.
- **Brighten 20 raw photos by one stop:** applying +1.00 to all 20 photos, until every thumbnail shows its new version.
- **Export 20 raw photos as full-size JPEGs:** until the last file is complete.

[All 30 counted times in milliseconds](runs.csv)

| Job                                     | Lightroom Classic | RawTherapee  |
| --------------------------------------- | ----------------- | ------------ |
| Show 20 new raw photos                  | 5.6 seconds       | 0.20 seconds |
| Brighten 20 raw photos by one stop      | 2.6 seconds       | 16.6 seconds |
| Export 20 raw photos as full-size JPEGs | 8.3 seconds       | 66.2 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: Lightroom Classic D (37.6) and RawTherapee D (27.4). RawTherapee was fastest at showing new photos, Lightroom Classic at brightening and exporting them. A D here means each app was many times slower than the other in at least one job. It doesn’t mean the app is slow at everything. The letters compare these two apps only.

## Details

- Showing new photos runs until all 20 thumbnails are finished. RawTherapee opens the folder, and Lightroom Classic adds the photos to its catalog. Lightroom Classic’s time starts when our timer hands it the folder, because it doesn’t open the folder by itself. That handover counts in its time. RawTherapee’s starts with a click on its folder. The handover took 0.05 seconds. Without it, Lightroom Classic’s score is 37.7, still a D.
- We emptied RawTherapee’s saved thumbnails before every round, and Lightroom Classic started every round with an empty catalog.
- We turned off Lightroom Classic’s tooltips, which otherwise appear while the pointer rests on a button.
- The apps’ JPEG quality scales differ, so quality 90 isn’t exactly the same setting in both.
- If one Mac were 5% faster than the other, both letters would stay the same.
