# CapCut, Concat, FilmCraft, Shotcut and Kdenlive speed test

## December 30, 2026

This set replaces the December 28 grades kept below. All five apps were timed again, FilmCraft’s web edition included.

| App                  | Score | Letter | Leaving out one round |
| -------------------- | ----- | ------ | --------------------- |
| CapCut 10.0.0        | 57.62 | C      | 57.49 to 57.88        |
| Concat 0.2.14        | 89.30 | B      | 89.28 to 89.32        |
| FilmCraft web 0.21.1 | 21.95 | D      | 21.05 to 23.05        |
| Shotcut 26.11.15     | 27.52 | D      | 26.48 to 28.80        |
| Kdenlive 26.12       | 21.09 | D      | 21.03 to 21.18        |

Same apps, clips and settings as December 28, on a Mac mini with M4 and 16 GB, macOS 27.2.1, with a 1920 × 1080 point screen. The video preview was about 628 × 353 points in CapCut, Concat and Shotcut, 630 × 353 in Kdenlive and 573 × 323 in FilmCraft. The pointer went to the menu bar after each click or key. A job ends when its result is all on screen. Anything still loading or changing holds the clock, including a menu or dialog still closing. Notices, tooltips, color changes, window repaints and saved or unsaved status text in Import don’t. Readers that saw no times picked each end.

Times in milliseconds, in the order of the round numbers beside them. The last column is the median in seconds.

| Job                                                   | App       | Rounds        | Times                          | Median  |
| ----------------------------------------------------- | --------- | ------------- | ------------------------------ | ------- |
| Open a 10-minute 1080p project                        | CapCut    | 2, 3, 4, 5    | 1445, 1377, 1533, 1459         | 1.452   |
| Open a 10-minute 1080p project                        | Concat    | 2, 3, 4, 5    | 125, 130, 129, 124             | 0.127   |
| Open a 10-minute 1080p project                        | FilmCraft | 2, 3, 4, 5    | 1086, 1080, 1060, 1097         | 1.083   |
| Open a 10-minute 1080p project                        | Shotcut   | 2, 3, 4, 5    | 3341, 4611, 2926, 7293         | 3.976   |
| Open a 10-minute 1080p project                        | Kdenlive  | 2, 3, 4, 5    | 2098, 2114, 2080, 2047         | 2.089   |
| Import 10 one-minute clips and a 10-minute soundtrack | CapCut    | 1, 3, 4, 5    | 1083, 1116, 1080, 1092         | 1.088   |
| Import 10 one-minute clips and a 10-minute soundtrack | Concat    | 1, 3, 4, 5    | 660, 667, 667, 677             | 0.667   |
| Import 10 one-minute clips and a 10-minute soundtrack | FilmCraft | 1, 3, 4, 5    | 2082, 2099, 2950, 3400         | 2.525   |
| Import 10 one-minute clips and a 10-minute soundtrack | Shotcut   | 1, 3, 4, 5    | 1626, 1611, 1615, 1605         | 1.613   |
| Import 10 one-minute clips and a 10-minute soundtrack | Kdenlive  | 1, 3, 4, 5    | 4578, 4707, 4807, 4782         | 4.744   |
| Jump to 8 points in a 10-minute edit                  | CapCut    | 4, 5, 6, 7, 8 | 473, 479, 478, 489, 469        | 0.478   |
| Jump to 8 points in a 10-minute edit                  | Concat    | 4, 5, 6, 7, 8 | 682, 663, 636, 677, 654        | 0.663   |
| Jump to 8 points in a 10-minute edit                  | FilmCraft | 4, 5, 6, 7, 8 | 1383, 1380, 1374, 1361, 1412   | 1.380   |
| Jump to 8 points in a 10-minute edit                  | Shotcut   | 4, 5, 6, 7, 8 | 3313, 3310, 3300, 3320, 3301   | 3.310   |
| Jump to 8 points in a 10-minute edit                  | Kdenlive  | 4, 5, 6, 7, 8 | 5680, 5847, 5725, 5786, 5804   | 5.786   |
| Export 1 minute of 1080p video                        | CapCut    | 1, 2, 4, 5    | 4604, 4342, 4628, 4597         | 4.601   |
| Export 1 minute of 1080p video                        | Concat    | 1, 2, 4, 5    | 7391, 7392, 7393, 7377         | 7.392   |
| Export 1 minute of 1080p video                        | FilmCraft | 1, 2, 4, 5    | 119510, 119558, 118930, 119161 | 119.335 |
| Export 1 minute of 1080p video                        | Shotcut   | 1, 2, 4, 5    | 8587, 8584, 8586, 8596         | 8.587   |
| Export 1 minute of 1080p video                        | Kdenlive  | 1, 2, 4, 5    | 9217, 9208, 9199, 9215         | 9.212   |

**Dropped and repeated.** Jobs that our own status checks overlapped are left out for all five apps: round 1 Open and Jumps, round 2 Import and Jumps, and round 3 Jumps and Export. Round 4 was thrown away whole because another agent signed in. Its repeat takes the number 4. Jumps got three more rounds (6 to 8) the same evening.

**Opening.** The grade reopens a project after the app has saved its thumbnails and waveforms. With those deleted first, CapCut scores 80.89 and Concat 84.02, both a B.

**Where the clock stops.** At the last change on screen instead, CapCut would score 79.87 (B) and Concat 56.07 (C). The later changes in Import are notices, highlights and window repaints.

**Corrected end.** CapCut’s Import menu was still faintly visible one picture (16 ms) after the end the readers picked in two counted rounds, so those two ends moved one picture later. No letter or order changed.

**Not watched.** Kdenlive’s Open recording covered the top 750 of its 960 points, leaving out audio tracks A1 and A2. Anything arriving there could only make Kdenlive later.

### FilmCraft build checks, December 31, 2026

The December 30 FilmCraft times are from the build Agent-Native Desktop 0.2.2425 installs. On a second Mac mini (M4, 16 GB, macOS 26.6.2) we ran two checks, each five alternating rounds of all four jobs. Medians in milliseconds, older then newer build:

| Job    | 0.2.2425 vs 0.2.2697   | 0.2.2697 vs 0.2.2705   |
| ------ | ---------------------- | ---------------------- |
| Open   | 1098, 1085 (-1.2%)     | 1104, 1054 (-4.5%)     |
| Import | 1797, 1821 (+1.3%)     | 1804, 1794 (-0.6%)     |
| Jumps  | 1353, 1364 (+0.8%)     | 1363, 1326 (-2.7%)     |
| Export | 121071, 120889 (-0.2%) | 123126, 123343 (+0.2%) |

The rule, set before each check, was that the grades stay if every job is within 5% and no letter or place moves. 0.2.2425 and 0.2.2705 were not run side by side. All 20 exports were byte-identical and 60 seconds long.

## December 28, 2026

**Superseded by December 30.** FilmCraft’s opening time here was probably a reopen in the same session. FilmCraft’s Recent list doesn’t survive a restart or reload on the current build, and we couldn’t prove which it was.

This set replaced the December 24 to 26 grades kept below.

| App                  | Score | Letter |
| -------------------- | ----- | ------ |
| CapCut 10.0.0        | 63.84 | C      |
| Concat 0.2.14        | 64.64 | C      |
| FilmCraft web 0.21.1 | 28.53 | D      |
| Shotcut 26.11.15     | 27.60 | D      |
| Kdenlive 26.12       | 20.97 | D      |

We tested CapCut 10.0.0, Concat 0.2.14, FilmCraft’s web edition 0.21.1, Shotcut 26.11.15 and Kdenlive 26.12 on a Mac mini with M4 and 16 GB, macOS 26.6.2, with a 1920 × 1200 point screen. Each app did the same four jobs. Jumps and export ran three times. Opening and importing ran five times, because CapCut’s opening and Kdenlive’s import varied by more than 15%. After five rounds they still varied by about 20%. The middle time counts. A tenth of a second per job is free, and for the jumps a tenth of a second per jump. The order of the apps changed each round. We reran the first round in all five apps: Concat crashed when we quit it with its file window open, the macOS crash notice stayed on screen during later jobs, and Concat’s export had used the wrong bitrate. Each app filled the screen width, about 1918 × 959 points. The video preview was about 628 × 353 points in the four Mac apps and 574 × 323 in FilmCraft, which runs in a Chrome window. Importing ends at the last change on screen before it stays still. CapCut: 25 frames a second, hardware encoding and decoding on (its default), no smaller stand-in files, automatic rendering off, full preview, H.264 1080p at 20 Mbit/s, signed out. Shotcut: H.264 with the Mac’s hardware encoder at 20 Mbit/s, the hardware decoder for export turned on (it is off by default), no stand-in files or preview scaling, and a taller timeline so its preview matches CapCut’s size. Kdenlive: 1080p at 25 frames a second, hardware decoding, no stand-in files, full-size preview, H.264 hardware export at 20 Mbit/s with AAC sound at 192 kbit/s. Concat: we set the export rate to 35 Mbit/s, because its files come out below the number you type. FilmCraft: its hardware encoder setting was on, but the web edition likely encodes in software on one processor core, which would explain why its export took about two minutes. The exported files averaged 17.4 Mbit/s in CapCut, 15.8 in Concat, 19 in Shotcut and Kdenlive, and 20 in FilmCraft. FilmCraft’s file window opened in the project folder. The File menu, Open Project and folder clicks aren’t timed. With them, opening takes about 2.01 seconds and importing about 2.81, and FilmCraft would still get a D.

Times in milliseconds, in round order. The last column is the median in seconds.

| Job                                                   | App       | Rounds                       | Median  |
| ----------------------------------------------------- | --------- | ---------------------------- | ------- |
| Open a 10-minute 1080p project                        | CapCut    | 1514, 1355, 1365, 1306, 1224 | 1.355   |
| Open a 10-minute 1080p project                        | Concat    | 112, 112, 130, 125, 126      | 0.125   |
| Open a 10-minute 1080p project                        | FilmCraft | 1106, 1111, 1105, 1107, 1103 | 1.106   |
| Open a 10-minute 1080p project                        | Shotcut   | 4920, 5443, 5420, 4934, 5023 | 5.023   |
| Open a 10-minute 1080p project                        | Kdenlive  | 4407, 4395, 4372, 4421, 4324 | 4.395   |
| Import 10 one-minute clips and a 10-minute soundtrack | CapCut    | 1286, 1240, 1306, 1279, 1255 | 1.279   |
| Import 10 one-minute clips and a 10-minute soundtrack | Concat    | 5234, 5226, 5249, 5239, 5227 | 5.234   |
| Import 10 one-minute clips and a 10-minute soundtrack | FilmCraft | 1708, 1735, 1713, 1725, 1752 | 1.725   |
| Import 10 one-minute clips and a 10-minute soundtrack | Shotcut   | 2427, 2423, 2413, 2384, 2394 | 2.413   |
| Import 10 one-minute clips and a 10-minute soundtrack | Kdenlive  | 5473, 4541, 4539, 4563, 4646 | 4.563   |
| Jump to 8 points in a 10-minute edit                  | CapCut    | 476, 483, 485                | 0.483   |
| Jump to 8 points in a 10-minute edit                  | Concat    | 641, 624, 647                | 0.641   |
| Jump to 8 points in a 10-minute edit                  | FilmCraft | 1092, 1122, 1130             | 1.122   |
| Jump to 8 points in a 10-minute edit                  | Shotcut   | 3174, 3182, 3182             | 3.182   |
| Jump to 8 points in a 10-minute edit                  | Kdenlive  | 5584, 5580, 5635             | 5.584   |
| Export 1 minute of 1080p video                        | CapCut    | 4897, 4855, 4842             | 4.855   |
| Export 1 minute of 1080p video                        | Concat    | 7476, 7448, 7482             | 7.476   |
| Export 1 minute of 1080p video                        | FilmCraft | 122086, 121640, 121343       | 121.640 |
| Export 1 minute of 1080p video                        | Shotcut   | 8813, 8831, 8809             | 8.813   |
| Export 1 minute of 1080p video                        | Kdenlive  | 9104, 9115, 9094             | 9.104   |

## Earlier test, December 24 to 26, 2026

## Result

| App              | Score | Letter | Leaving out one round |
| ---------------- | ----- | ------ | --------------------- |
| FilmCraft 0.21.1 | 85.27 | B      | 85.22 to 85.96        |
| CapCut 10.0.0    | 57.65 | C      | 57.64 to 57.81        |
| Shotcut 26.11.15 | 23.93 | D      | 23.56 to 23.94        |
| Kdenlive 26.12.0 | 14.98 | D      | 14.98 to 15.01        |
| Concat 0.2.14    | 90.27 | A      |                       |

Concat’s Open round 1 and Import rounds 2 and 5 are left out, because a step where the readers found the timer ended wrongly (the last change was not the app’s work: window-control buttons or a desktop widget) takes its whole job out for that round, for that editor only, and nothing is added back or estimated.

The left-out rounds move each score by 0.03 at most and change no letter. FilmCraft had an A before Concat joined. It has a B now only because Concat opened the project faster: 0.11 against 0.29 seconds. Concat’s window was smaller than the others, and we didn’t measure how much that helped.

Importing decides Concat’s grade, so we grade it until all 11 clips were listed, within 0.75 seconds. Our clock runs until nothing on screen changes any more, and Concat’s “Imported 11 files” message took about 5 seconds to go away. Counting that wait, Concat would score 56.16, a C. We still count Shotcut’s “Opening” message and Kdenlive’s loading note.

We had seen practice times before the Import rule was settled. The first version ended Import at the last change in the file list. The second, set before round 1, watches the whole work area and needs 5 seconds without a change, as for the other editors.

No earlier pictures exist, so 0.75 seconds is an upper limit. The listed time is 749 ms, the median of rounds 1, 3 and 4. With it Concat’s score is 90.27, close to the line for an A, and the other four scores stay the same (85.27, 57.65, 23.93, 14.98).

Concat’s A is close to the line (90.27) and per-round times weren’t kept, so we can’t show how it holds up round by round. Before FilmCraft and Concat joined, CapCut had 100.00 (A), Shotcut 43.23 (D) and Kdenlive 27.07 (D) from the same rounds. The score compares each app with the fastest app in each job.

We timed opening until the screen stopped changing. CapCut starts on its Home screen and has to build its editor. FilmCraft, Shotcut and Kdenlive already had an empty editor open. Concat also starts on a home screen and builds its editor when a project opens. Shotcut’s “Opening” message disappeared 4.5 to 5 seconds after the project appeared. Without that wait, Shotcut showed the project in 0.39 seconds. We didn’t test when any app would accept the next click.

None of the rows below is the grade.

| Other count                                              | FilmCraft | CapCut    | Shotcut   | Kdenlive  | Concat      |
| -------------------------------------------------------- | --------- | --------- | --------- | --------- | ----------- |
| Without Shotcut’s message and CapCut’s hover plus        | 85.27 (B) | 58.41 (C) | 45.14 (D) | 14.98 (D) | 56.16 (C)   |
| Without the opening job (import, jumps and export only)  | 90.59 (A) | 85.70 (B) | 42.82 (D) | 21.95 (D) | 46.34 (D)   |
| If Kdenlive’s opening ran until its sound wave was drawn | 85.27 (B) | 57.65 (C) | 23.93 (D) | 12.69 (D) | 56.16 (C)   |
| Rounds 1 to 3 of every editor, nothing left out          | 85.30 (B) | 57.67 (C) | 23.94 (D) | 14.99 (D) | 56.14 (C)   |
| All five Concat rounds, nothing left out                 | 85.29 (B) | 57.66 (C) | 23.94 (D) | 14.99 (D) | 56.14 (C)   |
| Without Import (open, jumps and export only)             | 80.86 (B) | 55.98 (C) | 21.14 (D) | 17.97 (D) | 87.25 (B)   |
| Without Concat                                           | 92.85 (A) | 67.60 (C) | 28.06 (D) | 17.57 (D) | not counted |

The “without this” scores for Shotcut’s message and Kdenlive’s note, windows and sound wave rest on rounded times (Shotcut’s opening 0.39 s, Kdenlive’s import 4.0 s, export 8.6 s and opening 8.4 s), so they are approximate.

Rounds 1 to 3 with the left-out steps removed would give Concat no grade, because only two rounds remain in Open (2 and 3) and in Import (1 and 3). The other four editors then match the row without Concat.

Without the opening job, FilmCraft gets an A with any one round left out (90.57 to 90.64), close to the cutoff of 90.

We also leave out each round once, the same round number for every editor, to check how stable the scores are.

All four jobs counted. The table rounds to hundredths of a second. The calculations use the unrounded values.

## Seconds per round

| Job                                                   | App                                      | Round 1         | Round 2          | Round 3 | Round 4 | Round 5         | Median |
| ----------------------------------------------------- | ---------------------------------------- | --------------- | ---------------- | ------- | ------- | --------------- | ------ |
| Open a 10-minute 1080p project                        | CapCut                                   | 1.18            | 1.17             | 1.18    |         |                 | 1.18   |
|                                                       | Shotcut (includes the “Opening” message) | 5.42            | 4.94             | 4.92    |         |                 | 4.94   |
|                                                       | Kdenlive                                 | 4.34            | 4.32             | 4.31    |         |                 | 4.32   |
|                                                       | FilmCraft                                | 0.27            | 0.29             | 0.29    |         |                 | 0.29   |
|                                                       | Concat                                   | 1.55 (left out) | 0.11             | 0.11    | 0.11    | 0.11            | 0.11   |
| Import 10 one-minute clips and a 10-minute soundtrack | CapCut                                   | 1.17            | 1.19             | 1.20    |         |                 | 1.19   |
|                                                       | Shotcut                                  | 2.19            | 2.13             | 2.16    |         |                 | 2.16   |
|                                                       | Kdenlive                                 | 8.60            | 8.66             | 8.65    |         |                 | 8.65   |
|                                                       | FilmCraft                                | 0.65            | 0.65             | 0.66    |         |                 | 0.65   |
|                                                       | Concat                                   | 5.02            | 11.99 (left out) | 4.97    | 5.01    | 8.34 (left out) | 5.01   |
| Jump to 8 points in a 10-minute edit                  | CapCut                                   | 0.49            | 0.49             | 0.48    |         |                 | 0.49   |
|                                                       | Shotcut                                  | 3.19            | 3.19             | 3.27    |         |                 | 3.19   |
|                                                       | Kdenlive                                 | 5.75            | 5.73             | 5.70    |         |                 | 5.73   |
|                                                       | FilmCraft                                | 0.71            | 0.72             | 0.73    |         |                 | 0.72   |
|                                                       | Concat                                   | 0.66            | 0.66             | 0.64    | 0.63    | 0.64            | 0.64   |
| Export 1 minute of 1080p video                        | CapCut                                   | 4.83            | 4.86             | 4.84    |         |                 | 4.84   |
|                                                       | Shotcut                                  | 8.83            | 8.85             | 8.82    |         |                 | 8.83   |
|                                                       | Kdenlive                                 | 9.13            | 9.12             | 9.13    |         |                 | 9.13   |
|                                                       | FilmCraft                                | 6.65            | 6.65             | 6.64    |         |                 | 6.65   |
|                                                       | Concat                                   | 7.44            | 7.44             | 7.44    | 7.46    | 7.45            | 7.44   |

Times marked left out don’t count. Each median is over the rounds that count.

- **Counted:** three rounds each in CapCut, Shotcut, Kdenlive and FilmCraft, and five in Concat. Concat got two more because its first three counted rounds varied too much. FilmCraft ran its three rounds on December 26, in a session of its own. Concat ran on December 26.
- **Who went first:** CapCut in rounds 1 and 3, Shotcut in round 2. Kdenlive and FilmCraft each ran alone.
- **Repeated or thrown-out rounds:** a first set of three Concat rounds does not count (see the Concat section).

## What each job is

CapCut and Shotcut got the same ten generated one-minute 1080p clips, at 25 frames a second, each with its own color, white blocks and tones, and the same ten-minute WAV soundtrack: 11 files, 661,675,888 bytes in all. We built the same edit by hand in each app, with the clips back to back, the music and one title. Before every job the app was closed, its project and settings were put back, and it was started again. Starting the app isn't in the times.

- **Open a 10-minute 1080p project:** from the first click on the recent project until the window stops changing. That includes Shotcut’s double-click, with 60 ms between clicks, and its fading “Opening” message. It measures the screen, not when the app is ready for another click.
- **Import 10 one-minute clips and a 10-minute soundtrack:** into an empty project. The waits of the timed steps added up. Depending on the app, these are the import menu, the file list, the click on the first file, and confirming until the app has finished. That includes the hover icon in CapCut. The table below gives the number of timed steps per app.
- **Jump to 8 points in a 10-minute edit:** eight clicks along the timeline. Each wait ends when the full-quality preview stops changing. The eight waits are added up.
- **Export 1 minute of 1080p video:** the first minute of the edit, as an H.264 MP4 file. We add up the waits from the step that opens the export view until the last change to the finished file. Pauses between our clicks aren't in the time.

Timed steps in each job, per round:

| App       | Open | Import | Jumps | Export |
| --------- | ---- | ------ | ----- | ------ |
| FilmCraft | 1    | 3      | 8     | 1      |
| CapCut    | 1    | 4      | 8     | 2      |
| Shotcut   | 1    | 4      | 8     | 3      |
| Kdenlive  | 1    | 3      | 8     | 2      |
| Concat    | 1    | 3      | 8     | 3      |

We corrected Shotcut’s row on December 26. It had listed 3 import steps and 1 export step. The times and grades didn’t change.

## Start state and start click

- **FilmCraft:** freshly started, empty Untitled editor already built. The Import tab, then a double click on the recent project “ten”.
- **Shotcut:** editor already built, with its project list. A double click on “ten”.
- **Kdenlive:** empty editor already built. One click on “ten” in the open recent menu.
- **CapCut:** Home screen with project tiles. One click on the “ten” tile. The editor isn’t built yet.
- **Concat:** Home screen with project cards. One click on a project card. The editor isn’t built yet.

We looked at the pictures of all three rounds for FilmCraft and of one round each for CapCut, Shotcut and Kdenlive. For Concat, a fresh reader judged every timed step in all five rounds (see Picture checks).

## How we measured

December 24, 2026 · We tested CapCut 10.0.0 and Shotcut 26.11.15 on a Mac mini with M4 and 16 GB, macOS 26.6.2. AI agents set up and ran the test.

Three rounds. CapCut went first in rounds 1 and 3, Shotcut in round 2. Before every job we put the project and settings back and started the app again. Starting it isn’t in the times.

Each time adds up the app’s own waits, without the pauses between our clicks. The clock ran until nothing changed any more in the area we watched. For the export, it ran until the last change to the finished file.

Both previews were the same size, 628 × 353 points, at full quality and without smaller stand-in files.

We used CapCut without signing in.

Hardware encoding and decoding were on in both apps. CapCut has them on by default. In Shotcut both are off by default, and we turned them on.

Both exports were 1080p H.264 at 25 frames a second, set to 20 Mb/s, with 44.1 kHz sound. Excluding audio, the video averaged 17.357 to 17.360 Mb/s across the three CapCut exports and 19.001 Mb/s in each Shotcut export. We checked length, pictures and sound of every file, but didn’t compare picture quality.

Shotcut’s double-click to open the project included 60 ms between clicks. We chose the export settings beforehand, which may have helped Shotcut by opening its export panel in advance. In CapCut the clock started with the shortcut for the export window, in Shotcut with the click on the Export tab.

The title is smaller and lower in Shotcut, because we kept each app’s default style.

Shotcut’s project appeared before its “Opening” message faded. The message added 4.53 to 5.03 seconds across the three trials. In CapCut, a plus sign on an imported thumbnail stayed visible for another 55 to 67 milliseconds. We counted both changes. A separate reader who had seen no grades checked all 12 opening and final import sequences. The timer matched the reader’s final frame in all 12.

The next two results come from an earlier comparison of only CapCut and Shotcut, before the other three editors joined. We can’t recalculate them, because their inputs aren’t in this repository. Excluding the “Opening” message and the hover plus gives CapCut 80.27 (B) and Shotcut 59.84 (C). Using the reader’s earliest complete picture for all 12 steps, including before the CapCut preview sharpened, also gives B and C.

In the import, we timed the file window until the list of all 11 files stood still, and the click on the first file until it was selected. Marking all 11 files wasn’t timed in either app.

Before the first counted round, the test lead reviewed the pictures and narrowed both checks to the same 11 file rows in each app. After the first selection, a corner of the window changed later in 4 of 7 CapCut trials and none of 7 Shotcut trials. In one of those four trials, separator lines also moved. Excluding those changes could favor CapCut.

Two buttons in that window, “Import” in CapCut and “New Folder” in Shotcut, became active slightly after the list appeared. We didn’t count that, because the next step doesn’t use them.

The AI agent that proposed the change had already seen Shotcut’s practice times for the Playlist menu and Add Files, plus the duration shown by Shotcut for a separate test export. It saw no CapCut times or counted results. The test lead made the decision, and separate reviewers calculated the scores.

Shotcut crashed while closing in all 13 setup runs where we quit it with a video project open. It didn’t crash in the 11 where we closed the project first. So in both apps we closed the project before quitting, outside the times. We detected no crashes in the counted rounds.

We can’t tell a crash while closing from a normal quit in CapCut as reliably as in Shotcut, so we may have missed some there.

In CapCut we also clicked an empty spot in the title bar before closing the project, because a small extra window had taken the keyboard. That isn’t in the times.

After the import, Shotcut’s project has to be saved by hand. That isn’t in the times.

After an export, CapCut goes on by itself with a vertical version. That starts after our file is finished and isn’t in the times.

Before anyone opened the counted times, another AI agent, which knew neither the times nor our timer’s answers, marked the end of all 29 practice steps from pictures. It agreed with the timer on every one.

Before anyone opened the counted times, a second AI model reviewed the test program and both changes to the import test.

The timer ignores very small color differences, up to 6 of 255 levels. Before Concat joined, we checked what would happen if each visual step took another 17 or 57 milliseconds in any of the other four apps, alone or together. No grade changed. We haven’t repeated that check with Concat.

We switched off automatic updates in the Mac’s own settings, but a management program on the Mac keeps update checks and downloads on. No update check ran during the counted rounds.

During export, CapCut did 2.62, 2.61 and 2.60 seconds of background work between our steps in rounds 1, 2 and 3. That time is outside the score. We measured none in the other jobs or in Shotcut.

Giving 0.10 seconds for every action instead of every job would leave all five grades unchanged.

## Kdenlive, December 25

We timed Kdenlive 26.12.0 on the Mac mini that had run CapCut and Shotcut the day before, with the same project, clips and export settings, in three rounds. CapCut’s and Shotcut’s times didn’t change.

- **Sound wave:** We didn’t wait for Kdenlive to finish drawing the sound wave, which it does in the background. In CapCut and Shotcut it was part of the area we watched. If opening the project had counted until the sound wave was drawn, 8.4 seconds at the longest, Kdenlive would score 12.7 instead of 15.0, still a D.
- **Import:** The clock runs until Kdenlive’s loading note is gone. The clips were in the list at least 4.6 seconds earlier. Without that note and two windows that were still moving, importing takes 4.0 seconds and exporting 8.6, and Kdenlive would score 18.4 instead of 15.0, still a D. With the sound wave counted as well, it would score 15.6, still a D.
- **Choosing the files:** In Kdenlive we clicked OK to import them, and that click counts. Marking all 11 files wasn’t timed in any app.
- **Reader:** A separate reader checked the practice pictures without seeing the times and agreed with our clock on 10 of 13 steps and got both check folders right. In the other three the clock waited for the loading note or a moving window.
- **Other programs’ load:** 6.1% at most, and never more than 5.0 points apart between the apps, inside our limit of 10. We didn’t record how much processor time our own checks took.
- **Set aside:** Two series stopped before any counted round, because Kdenlive was still drawing clip pictures or the sound wave when our tool took its comparison picture. That was our setup. We kept all three counted rounds.
- Kdenlive didn’t crash in the counted rounds.
- For CapCut and Shotcut, the timer was set to stop if another app took over, but we didn’t record whether something briefly covered the window. For Kdenlive, we didn’t record whether something briefly covered the window.

## FilmCraft, December 26

We timed FilmCraft 0.21.1’s standalone Mac app on the same Mac mini, with the same files, jobs, export settings and scoring rule, in three rounds. The Get button installs its web edition, which we didn’t time. The scores compare these five apps only.

- **Window:** FilmCraft’s window has a fixed size of 1600 × 960, and its video picture was 628 × 353 pixels. For CapCut and Shotcut we watched an area of 1918 × 959, with a picture of 628 × 353. For Kdenlive the area was 1920 × 960 and the picture 630 × 353. Concat’s window was 1400 × 900 and its picture 667 × 374. That was the smallest of these areas, and we haven’t measured whether a smaller window makes an app faster.
- **Start:** FilmCraft opens a demo project by default. We saw that at first launch and kept no picture. We set it to start with an empty project and didn’t time the default.
- **Sound wave:** FilmCraft showed no sound wave when the project opened, CapCut and Shotcut did, and Kdenlive draws it later. FilmCraft drew none for the soundtrack, not even in the picture five seconds after the last change.
- **Thumbnails:** FilmCraft’s thumbnails on the timeline filled in clip by clip inside the timed 0.27 to 0.29 seconds.
- **Reader:** A separate reader saw the 11 pictures of each of FilmCraft’s three openings with no times, no grades and no timer result and marked frame 10 each time, the frame of the timer’s last change; the picture five seconds later looked identical.
- **Later pictures:** In round 1 the picture five seconds after the last change differed only in the translucent notification area, by at most 2 of 255 per color channel. In round 3 it differed only by window corner antialiasing.

## Concat, December 26

We timed Concat 0.2.14 with the same files and jobs, in five rounds.

- **A first set that does not count:** we ran three rounds on December 26 at half preview quality while Concat was making smaller preview copies of the clips (its Scrub copies setting), which the other apps weren’t doing. That broke the rule we had for the group at the time, and making the copies was part of the timed import. We give no times from that set.
- **Starting projects:** the new ones hold waveforms, thumbnails, film strips and converted sound, and no proxies.
- **Build:** we built Concat ourselves from the maker’s source, commit ef21b1520bb72fd49f6db26191f80784f0ab491f, with an ad-hoc signature.
- **Scrub copies:** we turned them off. They are on by default.
- **Export rate:** we set it to 35 Mbit/s, because 20 gave a file below the range we set for all apps. We had seen practice times before we chose 35. Typing the rate isn’t in the time.
- **Import step:** Before the counted rounds we added one timed step to Concat’s import, the click on the first file, because the other four editors were timed on it too. We had seen the times of the first, uncounted set by then. No counted round existed yet.
- **How Open started:** Concat was either still running, and our script quit it, or already closed. Both also happened in rounds 1 to 3.
- **Command key:** held when checked at 20:44 and 21:38; the AI agent running the test says it was held before round 4 and not before round 5; no log records the key state.
- **Crash reports:** the test Mac wrote one Concat crash report at 16:52 and four other system reports naming Concat, the last at 17:29, all before round 1 began. Since then there are none from Concat or from our timing and input tools.
- **A log slip:** At about 21:40 PST on December 26, while Concat’s rounds 4 and 5 were being run, the AI agent running the test printed some of their timing values by mistake (the end of the last Import step, the export and jump steps, and roughly how long round 4’s Open took). Two AI agents saw some of them before the scores were calculated. We counted rounds 4 and 5 anyway and calculated all scores with two separate programs.

## Picture checks

- **Readers:** a fresh reader for each editor, following a written rule, judged every timed step from the pictures alone: was the timer’s end set correctly?
- **Done again:** the first reader of Concat’s 75 steps opened only 2 of its pictures, so we replaced its whole list with that of a second reader that opened all 75. The second list left out the same three steps and found the same five unclear. The first picture checks, and the first searches for clocks, elapsed times and notification banners, had not really opened the pictures. We repeated all of them with every picture opened.
- **No clocks:** CapCut’s title bar has an autosave text that looks like a clock. A small dark patch covers it in every CapCut picture that shows the whole title bar, and covers nothing that is part of the result. Nothing in the pictures shows a time or a clock.
- **Left-out rounds:** everything else counts, unclear steps too. Whoever set these rules knew the times of rounds 1 to 3. The left-out rounds include Concat’s longest Open and Import times, so we also show all five rounds.
- **Larger pictures:** Kdenlive’s Import step 3 and Open step 1, and CapCut’s Import step 4, were read again unscaled, rounds 1 to 3 each. Kdenlive’s Import step counts. Its Open step and CapCut’s Import step 4 stay unclear and count. The Kdenlive Open picture shows the top 750 rows of the window, 1920 × 750 pixels from 30 pixels below the top of the screen. There is no larger picture of that step.
- **Finished files:** no picture can show the file that the last Export step finishes. The readers judged those five Concat steps, rounds 1 to 5, from the pictures before and after only. They count.
- **Notification cards:** a still stack of cards shows in the top right of some pictures: FilmCraft 9 of 39 steps, Kdenlive 6 of 42, CapCut 6 of 45, Shotcut 6 of 48, Concat 30 of 75. The cards, their order and their text stay the same, and none appears, moves or leaves during a measured step.
- **Changed pixels under the cards:** for Concat’s Export step 2 and Import step 1, in all five rounds, we counted pixels that changed by more than 6 of 255, inside and outside the stack. None of these steps has all of them inside, so they count. Export step 2, rounds 1 to 5: 3, 2, 3, 338 and 2 changed pixels, none inside the five cards. With the heading above the first card counted as part of the stack, one pixel at screen position 930, 72, far left of the stack, stays outside in rounds 1, 2, 3 and 5, and at least 235 stay outside in round 4. Import step 1, all five rounds: 497,343 changed pixels, 1,026 inside the five cards and 496,317 outside.

## Cache at the start of Import

Each editor keeps its own cache of thumbnails and sound waves. This is what we know about it when the Import job started.

- **Concat:** empty. Its cache belongs to the project and was removed before every Import, so Import started cold.
- **CapCut:** filled, and not put back between jobs. See “CapCut’s cache” below.
- **Shotcut:** its cache folders held files, but we don’t know whether they were for these clips.
- **Kdenlive:** not known for certain.
- **FilmCraft:** we found no sign of a filled cache, but we have not proven it was empty.

We didn’t measure a difference from this, and we don’t know how much a cache helped any editor.

## Sound in the exported files

The sound rate in each app’s checked export file:

- **CapCut:** 44.1 kHz, checked in every export file
- **Shotcut:** 44.1 kHz, checked in every export file
- **Kdenlive:** 44.1 kHz, checked in every export file
- **FilmCraft:** 44.1 kHz, checked in every export file
- **Concat:** 48 kHz, checked in its export files. Concat has no setting to change it.

## Where the jumps landed

For the jump job we checked that every jump showed the right clip, and every jump did, in every round. We also measured how far each landing was from its target frame. Largest miss: FilmCraft 6 frames, Shotcut 15, CapCut 6 (only four of its eight jumps could be read), Kdenlive 50 (2.0 seconds). Two more Kdenlive jumps missed by 33 frames (1.3 seconds); its other five missed by at most 17. Where a frame could be read, it was the same in every round. For Kdenlive the cause is that the plan used 171 and 1066 as the two ends of its timeline ruler; calculated from where the jumps landed, they are 169 and 1069. Even with the fastest possible jumps (0.488 seconds), Kdenlive would score 21.8 instead of 15.0, still a D.

## CapCut's cache

CapCut keeps thumbnails and waveforms in a cache that was not put back between jobs. By the file dates, no file in its thumbnail and waveform folders was written during the three rounds, so the cache was already filled before round 1 and did not grow. Its import did not get faster from round to round (1,167, 1,193 and 1,203 ms). We can't say how much the cache helped in all three rounds together. CapCut would drop to a D only if its import took about 2.1 seconds instead of 1.2.

We checked each app’s preview quality, proxy and saved-preview settings in its own windows and settings during practice, and put the same settings back before every job.

## Preview quality and drawn size

Concat opens its preview at half quality. We left it there for opening, importing and exporting, and switched to Full for the jumps. Concat’s preview size comes from its source code: 960 × 540 at Half for our 1920 × 1080 project. We didn’t measure it on screen. Even at half, it draws more pixels than the preview area shows, which is 667 × 374. Concat goes back to Half at every start.

- **The earlier rule:** before the pictures were taken, our rule was that Concat’s stopped picture at Half had to match its stopped picture at Full, with no color channel of any pixel more than 6 of 255 apart. They did not match. The largest difference was up to 180 of 255, and 8.29% of the pixels differed by more than 6.
- **Why we replaced it:** We replaced it on December 26, after we had seen this result and the times of the first set. At Half, Concat draws more pixels than its preview area shows, and more than FilmCraft draws at Full. Since then we judge the size of the picture an editor draws, not the name of its setting. The counted rounds came after that.
- **What it does not make equal:** enough pixels does not mean equal work. An editor that draws 1920 × 1080 does more than one that draws 720 × 405.
- **FilmCraft:** The screen in our test has one real pixel for each point. FilmCraft draws stopped pictures at its Paused setting, Full, which in our 628 × 353 point preview area is 720 × 405 pixels, at least as many as the area has on the screen. Playback is Half by default and no counted job plays the video.

## Premiere Pro speed test

We timed Premiere Pro, Kdenlive, FilmCraft and Shotcut on the same Mac on December 31, 2026, with the same clips and the same four jobs. FilmCraft is our own app. The export ends when the video file is complete. The grade uses each job's middle time.

**Shotcut's C depends on a filled cache.** With an empty cache for every app when opening, Shotcut gets D (35.8), below Premiere Pro (D, 42.3).

- **Rounds:** all four editors ran five rounds, one app at a time. Rounds 1 and 5: Premiere Pro, FilmCraft, Kdenlive, Shotcut. Round 2: Shotcut, Kdenlive, FilmCraft, Premiere Pro. Round 3: FilmCraft, Premiere Pro, Shotcut, Kdenlive. Round 4: Kdenlive, Shotcut, Premiere Pro, FilmCraft. The order was written down before round 1.
- **Same treatment:** starting the app isn't timed, one program posted every click and key, and every app's saved project, settings and cache were restored before each job.
- **Where the clock stops:** at the last change that belongs to the result. A message that closes by itself doesn't count, in any app. A double-click counts from the second click.
- **What that changes:** the December 27 test counted such messages. Shotcut's “Opening” message is the largest case: its open is 0.32 seconds without it and about 5.3 with it. Shotcut did not get faster. Counted the December 27 way, this test's pictures give FilmCraft A (100), Premiere Pro D (43.7), Shotcut D (32.4) and Kdenlive D (18.2).
- **Empty cache:** each app also opened the project a second time with its cache emptied. That is not part of the grade. Used in place of the first open, it gives Premiere Pro D (42.3), Shotcut D (35.8), Kdenlive D (31.7) and FilmCraft A (100), so Shotcut's C and its place above Premiere Pro depend on the filled cache.
- **Premiere Pro's opens:** 8.68, 5.65, 1.44, 5.63 and 1.47 seconds. In the slow rounds the clips were still listed as pending and the timeline was empty. We don't know why. With only rounds 3 and 5 it would get C (59.1).
- **Premiere Pro's status icon:** the Progress Dashboard ring counts. The check mark after it and the return to the idle icon don't. With the return counted, Premiere Pro would get D (35.7).
- **Kdenlive's messages:** with its messages at opening and importing counted, Kdenlive would get D (18.4). A clip-name label fading off the preview after importing is treated as a message.
- **Double-clicks:** timed from the first click instead, the letters and order are the same (Shotcut C 62.01).
- **One job run again:** in round 4, Premiere Pro was still behind a startup dialog of its own when the click to open the project was sent, and the click missed. The next try stopped before any input because Premiere was still open. We kept both failed tries, added an untimed check that Premiere's window is up, and ran the job again.
- **Leaving a round out:** no letter changes.
- **Versions:** read after the runs, on December 31 at 14:19 PT, from each installed app (short version / build): Premiere Pro 2027 27.0.1 / 27.0.1.7, FilmCraft 0.21.1 / 0.21.1, Shotcut 26.11.15 / 26.11.15 and Kdenlive 26.12 / 26.12.0. Those version files were last changed before the test, but the run records do not hold the version that actually ran.
- **What the exports differ in:** all 20 exports are H.264, 1920 × 1080, 25 frames a second, with a 60-second video track, and each app’s track was the same size in all five rounds. Average video rate, from track bytes × 8 / 60, without sound or container: FilmCraft 148,750,932 bytes (19.83 Mbit/s), Shotcut 142,507,701 (19.00), Kdenlive 142,489,980 (19.00) and Premiere Pro 135,256,029 (18.03). These are results, not the settings asked for.
- **Checking the pictures:** a second AI checker that saw no times was given each step’s frames up to the proposed end, and agreed on all 305. Because it could see which end was proposed, this mainly tests for ends that are too late.

| App          | Open   | Import | Jumps  | Export | Speed      |
| ------------ | ------ | ------ | ------ | ------ | ---------- |
| FilmCraft    | 0.19 s | 1.08 s | 0.60 s | 6.62 s | A (100.00) |
| Shotcut      | 0.32 s | 2.55 s | 2.72 s | 9.07 s | C (62.35)  |
| Premiere Pro | 5.63 s | 1.68 s | 0.54 s | 7.61 s | D (42.13)  |
| Kdenlive     | 2.11 s | 4.11 s | 3.93 s | 9.20 s | D (31.37)  |

### The December 27 test

The earlier test counted self-closing messages, and Premiere Pro ran five rounds and the other editors three. It gave FilmCraft A (100.00), Premiere Pro D (44.38), Shotcut D (31.95) and Kdenlive D (21.75).
