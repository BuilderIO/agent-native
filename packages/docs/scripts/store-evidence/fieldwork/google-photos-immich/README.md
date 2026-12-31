# Google Photos and hosted Immich, December 31, 2026

This test replaces the one of December 27. It is a new test, with a different Mac, network, server, file window, photos and number of rounds.

We used Chrome 159.0.8154.113 on an M2 Pro Mac with 16 GB of memory and macOS 26.5.2. Google Photos ran on a test account at original quality with similar-photo stacking on. Its library also held photos from earlier tests. Immich 4.0.1 ran without machine learning on a new eight-core cloud server in the central United States, used by this test only and reached through an SSH tunnel from a home connection. Immich’s photos were archived and its albums removed between rounds.

Each round used 24 new 640×480 crops (1.48–1.73 MB per set) of [Fronalpstock by Hannes Röst](https://commons.wikimedia.org/wiki/File:Fronalpstock_big.jpg), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), and both apps got the same set. Google Photos went first in rounds 1, 3 and 5, Immich in rounds 2 and 4.

| Job                         | Google Photos, rounds 1–5 (ms)                 |   Median | Immich, rounds 1–5 (ms)                     |  Median |
| --------------------------- | ---------------------------------------------- | -------: | ------------------------------------------- | ------: |
| Upload 24 photos            | 6793.78, 7840.91, 8384.50, 7554.70, 7837.71    |  7837.71 | 4959.37, 4400.75, 4952.40, 4847.53, 5045.43 | 4952.40 |
| Create and name an album    | 2373.46, 2231.87, 3105.36, 2244.64, 4348.79    |  2373.46 | 1348.12, 1341.03, 1300.11, 1475.93, 1575.60 | 1348.12 |
| Download the album as a ZIP | 8080.81, 10435.36, 13322.69, 16525.33, 6885.74 | 10435.36 | 3578.28, 1429.10, 745.02, 763.93, 700.52    |  763.93 |

Google Photos scored 35.27 (D) and Immich 100 (A). The letters stayed the same with any one round left out. Each job is scored against the quickest median plus 0.1 seconds per action. The action counts were fixed before the counted rounds, the same for both apps: one for upload, four for the album and two for the download. They aren’t the number of timed waits. The album has five waits in Google Photos and six in Immich, and the download has two and one.

## What we timed

We used real mouse clicks and keys and the Mac’s file window, and recorded every screen change. Each wait ran from the release of the mouse button, or the key press, to the first frame from which the result stayed. A job’s time is the sum of its waits. Gaps between a result appearing and the next action don’t count.

- Upload: from releasing Open in the file window to “You backed up 24 items” in Google Photos or “Upload success” in Immich.
- Album in Google Photos: Add to album, New album, click the title, paste the name, Done.
- Album in Immich, with the photos already selected: the plus button, New Album, View Album, click the title, paste the name, Tab.
- Download: More options then Download all in Google Photos, Download in Immich, until the finished ZIP was in the Downloads folder. A file watcher marked the end.

All 30 jobs counted, and all ten ZIPs held the 24 originals byte for byte. A second reader scored the recordings without seeing our figures.

## The blinking cursor

The rule, fixed before the counted rounds, ignores a blinking text cursor. Immich’s album window has one, and our first scoring counted it in all five rounds. The second reader caught it. Counting the cursor, Immich’s median album time is 2.85 seconds against 1.35, Google Photos scores 39.05 (D) and Immich 99.12 (A).

## Network

Before the rounds the connection measured a median of 93 Mbps up and 76 down, with a median delay of 154 ms and a worst of 301 ms. Some speed samples fell more than 20% below the median, to 74 up and 56 down. After the rounds it measured 82 up and 70 down, with a median delay of 161 ms and a worst of 304 ms.
