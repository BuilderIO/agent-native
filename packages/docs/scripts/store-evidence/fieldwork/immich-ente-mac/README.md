# Immich and Ente Photos on a Mac

Median of three rounds per job · Mac · December 30, 2026

On December 30, 2026, we timed the self-hosted web apps of Immich 4.0.1 and Ente Photos on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2, in Chrome 159 without a visible window. Both servers ran on that Mac in a local Linux virtual machine, one app at a time. We used 300 files made from 13 public-domain photos by changing their dates and names. Each job ran three times in each app. Immich went first in rounds one and three, Ente in round two, and the middle time counts. Uploading ran from handing over the files (in Ente, from pressing Start upload) until the first screen of new photos was complete. Immich needed reloads for that. Downloading ran from pressing the album’s download button until the ZIP was downloaded and copied to a folder, and we checked every file. We signed in on a new browser and timed from the first submit until the photo grid was complete. Ente asks for the password on a second screen, and we left out the time that screen waited for us. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more.

This was a separate test from the one with Google Photos. We counted Ente’s thin loading bar at the bottom of the screen, at upload and at sign-in. Its upload took 12.99 seconds with the bar and 12.59 without it, and the letters are the same either way. Download times include our script’s copying of the ZIP, for both apps. Our sign-in script overwrote some result files, so we rebuilt the upload times from the run log and the recording. Opening the library, jumping to an older month and searching by file name took under a second in both on December 28, so they don’t count. Ente’s times include encryption and decryption. We used Ente’s latest published server and web builds as of December 26.

Immich server and web 4.0.1 (one image, revision 276e3c4d; Postgres 19-vectorchord1.5.0, Valkey 9). Ente: `ghcr.io/ente/server` sha256:a6017ea58c2499bc0c5818d368093e1e8e68fcc8c261c6c49cdcc981a03996e4 and `ghcr.io/ente/web` sha256:9e3daeb32c14115d428d8cddb927250a24c438dd40ec0cdd5ee25d5374e136af. Chrome 159.0.8154.113. The 300 files are 128,281,123 bytes, and all 300 downloaded files matched byte for byte in every round.

All three jobs ran in one session with the steps of the December 28 run and a new rule for where each job starts and ends, written before timing. Upload and sign-in end at the first saved frame after the last one that differs from the final frame (upload frames 800 × 500, sign-in 1600 × 1000). A second reader picked the end frames without seeing times; 8 of 12 matched and 4 differed by one frame, which we count as agreement and list below. Upload frames were saved at half size, so we can’t rule out a faint blur at the end. Future upload runs will record at full size. The times here are ours. Each sign-in library was set up once, and its server was restarted before each visit. A press with the pointer already on the button replaced the script’s click on Ente’s Start upload and on both download buttons. Untimed account setup differs: Immich’s goes through its API, Ente’s signs up on screen. Before each turn and visit no process was above half a processor core.

Without Ente’s bar, upload took 12592, 12491 and 12723 ms and sign-in 2625, 2657 and 2646 ms, and the scores would be Immich 93.22 (A) and Ente 39.51 (D). Download ran to the end of the script’s ZIP copy; we did not keep the earlier moment the download finished.

Immich scored 94.19 (A) and Ente 38.20 (D).

| App         | Task                                   | Round 1 | Round 2 | Round 3 |
| ----------- | -------------------------------------- | ------: | ------: | ------: |
| Immich      | Upload 300 photos and see the new ones |   15640 |   15669 |   15684 |
| Immich      | Sign in on a new browser               |     490 |     492 |     486 |
| Immich      | Download 300 originals in one album    |    1524 |    1522 |    1652 |
| Ente Photos | Upload 300 photos and see the new ones |   12992 |   12891 |   13157 |
| Ente Photos | Sign in on a new browser               |    2942 |    2923 |    2929 |
| Ente Photos | Download 300 originals in one album    |    5869 |    5868 |    5899 |

The four one-frame differences, all in upload. With the second reader’s frames Immich would score 94.22 (A) and Ente 38.20 (D).

| Sheet | App         | Round | Our frame |    ms | Reader’s frame |    ms |
| ----- | ----------- | ----: | --------: | ----: | -------------: | ----: |
| Y256  | Ente Photos |     1 |       341 | 12992 |            342 | 13008 |
| Y696  | Ente Photos |     2 |       345 | 12891 |            346 | 12908 |
| Y401  | Ente Photos |     3 |       345 | 13157 |            346 | 13173 |
| Y632  | Immich      |     1 |       413 | 15640 |            412 | 15623 |

## Replaced run, December 28 and 30, 2026

On December 28, 2026, we timed the self-hosted web apps of Immich 4.0.1 and Ente Photos on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2, in Chrome 159 without a visible window. Both servers ran on that Mac in a local Linux virtual machine, one app at a time. We used 300 files made from 13 public-domain photos by changing their dates and names. Each job ran three times in each app, we alternated which went first, and the middle time counts. Uploading ran from handing over the files until the first screen of new photos had loaded. Immich needed reloads for that. Downloading ran from the album’s download button until the ZIP was saved, and we checked every file. On December 30, we signed in on a new browser and timed from the first submit until the photo grid was complete. Ente asks for the password on a second screen, and we left out the time that screen waited for us. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more.

This was a separate test from the one with Google Photos. We read where uploading ended from the page. Opening the library, jumping to an older month and searching by file name took under a second in both, so they don’t count. Ente’s times include encryption and decryption. We used Ente’s latest published server and web builds as of December 26.

Immich server and web 4.0.1 (one image, revision 276e3c4d; Postgres 19-vectorchord1.5.0, Valkey 9). Ente: `ghcr.io/ente/server` sha256:a6017ea58c2499bc0c5818d368093e1e8e68fcc8c261c6c49cdcc981a03996e4 and `ghcr.io/ente/web` sha256:9e3daeb32c14115d428d8cddb927250a24c438dd40ec0cdd5ee25d5374e136af. Colima 0.10.3, 6 CPU, 8 GB, Docker 29.5.2, localhost only. Chrome 159.0.8154.113. Every counted visit used a new headless Chrome with an empty profile. The 300 files (128,281,123 bytes) had 13 capture dates a month from January 2024, with one in December 2025. All 300 downloaded files matched byte for byte in every round.

Immich reloaded the page 6, 5 and 5 times before the upload showed. Sign-in was timed again on December 30 on the same Mac, in headless Chrome 159.0.8154.113 at 1600 × 1000, with each library already set up. The clock started just before the mouse press on the sign-in button and ended at the first frame after the last one that differed from the final frame in the photo grid. A full-width loading bar, 2 pixels high, appears as the grid finishes drawing, holds for about 170 ms and fades over about 120 ms while nothing else there changes. We treated it as a finished loading bar fading and did not count it, a reading we applied after seeing the frames. With the bar counted, Ente’s times are 2924, 2937 and 2929 ms and its score is 39.26. Ente’s sign-in times before leaving out the password screen’s wait were 2967, 2936 and 2954 ms (waits 326, 316 and 308 ms). A second reader confirmed the times from the frames. Immich went first in upload and download rounds 1 and 3, as it did in sign-in rounds 1 and 3 (an earlier version of this page had upload and download the other way round; the run’s logs show Immich first). Opening the library took about 188 ms in Immich and 153 ms in Ente, a jump to an older month 110 and 319 ms, and a file name search 138 and 385 ms.

Immich scored 97.40 (A) and Ente 40.64 (D).

| App         | Task                                   | Round 1 | Round 2 | Round 3 |
| ----------- | -------------------------------------- | ------: | ------: | ------: |
| Immich      | Upload 300 photos and see the new ones |   15491 |   13738 |   13591 |
| Immich      | Sign in on a new browser               |     470 |     488 |     508 |
| Immich      | Download 300 originals in one album    |    1640 |    1622 |    1659 |
| Ente Photos | Upload 300 photos and see the new ones |   12652 |   12563 |   12595 |
| Ente Photos | Sign in on a new browser               |    2641 |    2620 |    2646 |
| Ente Photos | Download 300 originals in one album    |    5878 |    5772 |    5662 |

### Correction to these sign-in times, December 30, 2026

The December 30 sign-in times replace those from December 28: Immich 461, 504 and 494 ms and Ente 3012, 3008 and 2984 ms (3338, 3337 and 3305 ms before leaving out waits of 326, 329 and 321 ms). Those ended at the last change between neighbouring frames in the photo grid. Ente scored 39.04 with them. Neither letter changed.

## Earlier run, December 27, 2026

Its sign-in ended where the page said the first screen had appeared, so those times aren't comparable with the ones above.

On December 27, 2026, we timed the self-hosted web apps of Immich 4.0.1 and Ente Photos on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2, in Chrome 159 without a visible window. Both servers ran on that Mac in a local Linux virtual machine. We used 300 files from our earlier Linux test, made from 13 photos by changing their dates and names. Each app did each job three times, we alternated which went first, and the middle time counts. Uploading ran from handing over the files until the first screen of new photos had loaded. Immich needed reloads for that. Downloading ran from the album’s download button until the ZIP was saved, and we checked every file. First sign-in ran from the first submit on a new browser until the first screen appeared. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more.

This was a separate test from the one with Google Photos. We read where each job ended from the page. Creating the album took under a second in both, so it doesn’t count. Ente’s times include encryption and decryption. We used Ente’s latest published server and web builds as of December 26. Ente: `ghcr.io/ente/server` sha256:a6017ea58c2499bc0c5818d368093e1e8e68fcc8c261c6c49cdcc981a03996e4 and `ghcr.io/ente/web` sha256:9e3daeb32c14115d428d8cddb927250a24c438dd40ec0cdd5ee25d5374e136af. Immich first in rounds 1 and 3, Ente in round 2. Each ZIP held the same 300 files, 128,281,123 bytes. Album creation took 474, 445 and 467 ms in Immich and 602, 609 and 615 ms in Ente.

It replaced the [Linux comparison](../immich-ente/README.md) on the site.

| App         | Task                                   |   Round 1 |   Round 2 |   Round 3 |
| ----------- | -------------------------------------- | --------: | --------: | --------: |
| Immich      | Upload 300 photos and see the new ones | 15471.855 | 15441.634 | 15573.952 |
| Immich      | Sign in on a new browser               |   302.738 |    303.33 |   283.048 |
| Immich      | Download 300 originals in one album    |  1584.346 |  1567.323 |  1575.467 |
| Ente Photos | Upload 300 photos and see the new ones | 12871.133 | 12689.447 | 12906.054 |
| Ente Photos | Sign in on a new browser               |  2924.714 |  2932.872 |  2957.705 |
| Ente Photos | Download 300 originals in one album    |  6247.524 |  6079.231 |  6132.008 |
