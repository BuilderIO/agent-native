# Lightroom Classic, darktable, RawTherapee and LightCraft speed test

## December 31, 2026: one Mac, every app clicked through

We ran darktable 5.8.0, Lightroom Classic 16.1, RawTherapee 5.13 and LightCraft 0.23.0 on December 31, 2026, on one Mac mini with an M4 chip and 16 GB of memory, with a 1920 × 1080 screen. LightCraft ran in Google Chrome 159 as our own Agent-Native web build (published in Agent-Native Desktop 0.2.2731), which includes our patch for the large-RAW export crash; LightCraft’s own release doesn’t include that fix. Each app got the same 20 raw photos from Canon, Sony, Nikon and Fujifilm cameras; the smallest is 11.7 megapixels. The apps took turns in a rotating order for five rounds, and the middle time counts. JPEGs were saved at quality 90 in sRGB. The clock stops when the picture has stopped changing or the last file is complete. Notices that close by themselves don’t count. Each app gets a tenth of a second per job without a deduction.

darktable was quickest at brightening the photos, and Lightroom Classic at exporting them. Lightroom Classic took the longest to show a new folder, RawTherapee the longest to brighten the photos, and LightCraft by far the longest to export them. We used Lightroom Classic, the desktop app covered by the same Adobe plan. The newer Lightroom app isn’t here, because it opens the signed-in account’s own library. Lightroom Classic’s speed grade counts toward Lightroom’s overall score. Showing new photos runs until all 20 thumbnails are finished and sharp. RawTherapee only opens the folder. darktable and Lightroom Classic add the photos to their library. Each app reached the folder through its own commands, with real clicks and keys. Typing the folder’s path and moving the pointer didn’t count. Lightroom Classic’s import window needed one more click before it would respond. We left that click out of the time, which favors Lightroom Classic by one click. Brightening means pasting +1.00 exposure onto all 20 photos, until every thumbnail shows its new version. LightCraft saved its 20 JPEGs as one ZIP file, and its export runs until that file is complete. Its browser profile allowed automatic downloads. darktable, Lightroom Classic and LightCraft started every round with an empty library, and we emptied RawTherapee’s saved thumbnails. We turned off the tooltips in Lightroom Classic and darktable, showed eight photos in a row in darktable, and sorted LightCraft’s Square Grid by file name. The apps’ JPEG quality scales differ, so quality 90 isn’t exactly the same setting in all four. darktable’s C depends on leaving out its “imported 20 images” notice, which closes by itself. Our timer alone counted it, along with LightCraft’s “Added 1 photo” notice and a changing free-disk-space figure in Lightroom Classic. Its unchanged results are darktable D (36.4), Lightroom Classic D (34.9), RawTherapee D (26.0) and LightCraft D (8.9). A stricter reading, which counts that figure and faint fading in LightCraft, gives Lightroom Classic 34.9 instead of 35.0. RawTherapee’s times include a very faint fade in one panel. Without it, the scores would be darktable C (60.5), Lightroom Classic D (31.7), RawTherapee D (26.0) and LightCraft D (8.9). AI readers who saw no times or scores checked where each showing of new photos ended. They could see the apps’ windows, so they could tell which app was which. They didn’t check brightening or export. One reader’s Lightroom Classic answers were discarded, because a black bar we had put over the pictures hid its progress bar, and a new reader answered again. During the run we changed how we prepared the Mac, the same way for all four apps and without changing the clicks or stopping points. From the third try at round 2, we waited for the Mac to be quiet before each app’s turn. From the third try at round 3, we copied files before that wait. Rounds 4 and 5 also added a short quiet check before every job. Eight tries were thrown out and run again because macOS background work, mostly tracking file changes, was busy. This is a new test, not a correction. The December 24 to 26 test gave darktable C (67.9), Lightroom Classic D (32.2), RawTherapee D (23.2) and LightCraft D (7.3). It ran on four Macs, and our timer handed Lightroom Classic its folder instead of using its import window. Lightroom Classic, darktable and RawTherapee took longer to show the photos this time. We don’t know why darktable did.

[All 60 counted times in milliseconds](runs-2026-12-31.csv)

| Job                                     | darktable | Lightroom Classic | RawTherapee | LightCraft |
| --------------------------------------- | --------- | ----------------- | ----------- | ---------- |
| Show 20 new raw photos                  | 0.93 s    | 9.01 s            | 0.42 s      | 3.69 s     |
| Brighten 20 raw photos by one stop      | 2.03 s    | 2.87 s            | 16.2 s      | 7.11 s     |
| Export 20 raw photos as full-size JPEGs | 16.6 s    | 8.75 s            | 66.2 s      | 389 s      |

Scores: darktable C (66.9), Lightroom Classic D (35.0), RawTherapee D (26.0) and LightCraft D (9.9). Leaving out any one round keeps every letter.

## Earlier test, December 24 to 26, 2026

We timed darktable 5.8.0 and Lightroom Classic 16.1 on Dec 25, 2026, and RawTherapee 5.13 on Dec 24, 2026, on three Mac minis of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We timed our own Agent-Native web build of LightCraft 0.23.0 (published in Agent-Native Desktop 0.2.2233), which includes our patch for the large-RAW export crash; LightCraft’s own release doesn’t include that fix, and Get on this page is still paused. We ran it in Google Chrome 159.0.8154.113 on Dec 26, 2026, on a fourth Mac mini of the same model. The four Macs differed in our speed check. RawTherapee was timed with an earlier build of our timer, with the same rules. Each app got the same 20 raw photos from Canon, Sony, Nikon and Fujifilm cameras. The middle time counts. All four apps did every job five times. JPEGs were saved at quality 90 in sRGB. The clock stops when the picture has stopped changing or the last file is complete. Each app gets a tenth of a second per job without a deduction. A separate reader checked the pictures without seeing the times.

We timed Lightroom Classic, the desktop app covered by the same Adobe plan. The newer Lightroom app wasn’t timed, because it opens the signed-in account’s own library.

- **Show 20 new raw photos:** until all 20 thumbnails are finished. RawTherapee only opens the folder. darktable and Lightroom Classic add the photos to their library.
- **Brighten 20 raw photos by one stop:** pasting +1.00 onto all 20 photos, until every thumbnail shows its new version.
- **Export 20 raw photos as full-size JPEGs:** until the last file is complete.

[All 60 counted times in milliseconds](runs.csv)

| Job                                     | darktable    | Lightroom Classic | RawTherapee  | LightCraft  |
| --------------------------------------- | ------------ | ----------------- | ------------ | ----------- |
| Show 20 new raw photos                  | 0.50 seconds | 5.6 seconds       | 0.20 seconds | 4.4 seconds |
| Brighten 20 raw photos by one stop      | 1.5 seconds  | 2.6 seconds       | 16.6 seconds | 6.0 seconds |
| Export 20 raw photos as full-size JPEGs | 16.1 seconds | 8.3 seconds       | 66.2 seconds | 391 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: darktable C (67.9), Lightroom Classic D (32.2), RawTherapee D (23.2) and LightCraft D (7.3). RawTherapee was fastest at showing new photos, darktable at brightening them and Lightroom Classic at exporting them. A D here means the app was many times slower than the fastest one in at least one job. It doesn’t mean the app is slow at everything. The letters compare these four apps only.

### Details

- Showing new photos runs until all 20 thumbnails are finished. RawTherapee only opens the folder. darktable and Lightroom Classic add the photos to their library.
- Lightroom Classic’s time starts when our timer hands it the folder, because it doesn’t open the folder by itself. That handover counts in its time. RawTherapee’s starts with a click on its folder, and darktable’s with “add to library...”. The handover took 0.05 seconds. Without it, Lightroom Classic’s score is 32.3, still a D.
- Brightening means pasting +1.00 onto all 20 photos, until every thumbnail shows its new version. darktable shows the brighter photos as 1.70, because it gives every raw photo 0.70 by itself.
- We emptied RawTherapee’s saved thumbnails before every round. Lightroom Classic and darktable started every round with an empty library.
- Our Agent-Native web build of LightCraft 0.23.0 ran in Google Chrome 159.0.8154.113. It started with an empty library in Square Grid sorted by file name. We applied +1.00 exposure to one photo and pasted it onto all 20. It exported full-size sRGB JPEGs at quality 90 with no sharpening.
- We turned off the tooltips in Lightroom Classic and darktable, which otherwise appear while the pointer rests on a button.
- We chose eight photos in a row in darktable instead of its usual five, so that all 20 were on screen.
- The apps’ JPEG quality scales differ, so quality 90 isn’t exactly the same setting in all four.
- If any of the Macs were 5% faster or slower, all letters would stay the same.
- The timer was set to stop if another app took over, but we didn’t record whether something briefly covered the window. Lightroom Classic’s import settings were checked in practice, not again in every round.
