# CapCut, FilmCraft, Shotcut and Kdenlive speed test · December 24 to 26, 2026

## Result

| App              | Score | Letter | Leaving out one round |
| ---------------- | ----- | ------ | --------------------- |
| FilmCraft 0.21.1 | 92.85 | A      | 92.84 to 92.90        |
| CapCut 10.0.0    | 67.60 | C      | 67.40 to 67.67        |
| Shotcut 26.11.15 | 28.06 | D      | 27.50 to 28.08        |
| Kdenlive 26.12.0 | 17.57 | D      | 17.47 to 17.62        |

Leaving out any one round changes no letter and no order. Before FilmCraft joined, CapCut had 100.00 (A), Shotcut 43.23 (D) and Kdenlive 27.07 (D) from the same rounds. The score compares each app with the fastest app in each job.

We timed opening until the screen stopped changing. CapCut starts on its Home screen and has to build its editor. FilmCraft, Shotcut and Kdenlive start with an empty editor already open. Shotcut’s “Opening” message disappeared 4.5 to 5 seconds after the project appeared. Without that wait, Shotcut showed the project in 0.39 seconds. We didn’t test when any app would accept the next click.

| Variation                                                | FilmCraft | CapCut    | Shotcut   | Kdenlive  |
| -------------------------------------------------------- | --------- | --------- | --------- | --------- |
| Without Shotcut’s message and CapCut’s hover plus        | 92.85 (A) | 68.59 (C) | 52.94 (C) | 17.57 (D) |
| Without the opening job (import, jumps and export only)  | 90.59 (A) | 85.70 (B) | 42.82 (D) | 21.95 (D) |
| If Kdenlive’s opening ran until its sound wave was drawn | 92.85 (A) | 67.60 (C) | 28.06 (D) | 14.88 (D) |

Without the opening job, FilmCraft stays an A with any one round left out (90.57 to 90.64), close to the cutoff of 90.

All four jobs counted. The table rounds to hundredths of a second. The calculations use the unrounded values.

## Seconds per round

| Job                                                   | App                                      | Round 1 | Round 2 | Round 3 | Median |
| ----------------------------------------------------- | ---------------------------------------- | ------- | ------- | ------- | ------ |
| Open a 10-minute 1080p project                        | CapCut                                   | 1.18    | 1.17    | 1.18    | 1.18   |
|                                                       | Shotcut (includes the “Opening” message) | 5.42    | 4.94    | 4.92    | 4.94   |
|                                                       | Kdenlive                                 | 4.34    | 4.32    | 4.31    | 4.32   |
|                                                       | FilmCraft                                | 0.27    | 0.29    | 0.29    | 0.29   |
| Import 10 one-minute clips and a 10-minute soundtrack | CapCut                                   | 1.17    | 1.19    | 1.20    | 1.19   |
|                                                       | Shotcut                                  | 2.19    | 2.13    | 2.16    | 2.16   |
|                                                       | Kdenlive                                 | 8.60    | 8.66    | 8.65    | 8.65   |
|                                                       | FilmCraft                                | 0.65    | 0.65    | 0.66    | 0.65   |
| Jump to 8 points in a 10-minute edit                  | CapCut                                   | 0.49    | 0.49    | 0.48    | 0.49   |
|                                                       | Shotcut                                  | 3.19    | 3.19    | 3.27    | 3.19   |
|                                                       | Kdenlive                                 | 5.75    | 5.73    | 5.70    | 5.73   |
|                                                       | FilmCraft                                | 0.71    | 0.72    | 0.73    | 0.72   |
| Export 1 minute of 1080p video                        | CapCut                                   | 4.83    | 4.86    | 4.84    | 4.84   |
|                                                       | Shotcut                                  | 8.83    | 8.85    | 8.82    | 8.83   |
|                                                       | Kdenlive                                 | 9.13    | 9.12    | 9.13    | 9.13   |
|                                                       | FilmCraft                                | 6.65    | 6.65    | 6.64    | 6.65   |

- **Counted:** three rounds. FilmCraft ran its three rounds on December 26, in a session of its own. The kit asks for rounds 4 and 5 if an app's slowest round in a job is more than 15% over its quickest. It didn't.
- **Who went first:** CapCut in rounds 1 and 3, Shotcut in round 2. Kdenlive and FilmCraft each ran alone.
- **Repeated or thrown-out rounds:** none. No letter depends on a repeat.

## What each job is

CapCut and Shotcut got the same ten generated one-minute 1080p clips, at 25 frames a second, each with its own color, white blocks and tones, and the same ten-minute WAV soundtrack: 11 files, 661,675,888 bytes in all. We built the same edit by hand in each app, with the clips back to back, the music and one title. Before every job the app was closed, its project and settings were put back, and it was started again. Starting the app isn't in the times.

- **Open a 10-minute 1080p project:** from the first click on the recent project until the window stops changing. That includes Shotcut’s double-click, with 60 ms between clicks, and its fading “Opening” message. It measures the screen, not when the app is ready for another click.
- **Import 10 one-minute clips and a 10-minute soundtrack:** into an empty project. Four waits added up: the import menu, the file list, the click on the first file, and confirming until the app has finished. That includes the hover icon in CapCut.
- **Jump to 8 points in a 10-minute edit:** eight clicks along the timeline. Each wait ends when the full-quality preview stops changing. The eight waits are added up.
- **Export 1 minute of 1080p video:** the first minute of the edit, as an H.264 MP4 file. We add up the waits from the step that opens the export view until the last change to the finished file. Pauses between our clicks aren't in the time.

Timed steps in each job, per round:

| App       | Open | Import | Jumps | Export |
| --------- | ---- | ------ | ----- | ------ |
| FilmCraft | 1    | 3      | 8     | 1      |
| CapCut    | 1    | 4      | 8     | 2      |
| Shotcut   | 1    | 3      | 8     | 1      |
| Kdenlive  | 1    | 3      | 8     | 2      |

## Start state and start click

- **FilmCraft:** freshly started, empty Untitled editor already built. The Import tab, then a double click on the recent project “ten”.
- **Shotcut:** editor already built, with its project list. A double click on “ten”.
- **Kdenlive:** empty editor already built. One click on “ten” in the open recent menu.
- **CapCut:** Home screen with project tiles. One click on the “ten” tile. The editor isn’t built yet.

We looked at the pictures of all three rounds for FilmCraft and of one round each for the other apps.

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

Shotcut’s project appeared before its “Opening” message faded. The message added 4.53 to 5.03 seconds across the three trials. In CapCut, a plus sign on an imported thumbnail stayed visible for another 55 to 67 milliseconds. We counted both changes. A separate reader who had seen no grades checked all 12 opening and final import sequences. The timer matched the reader’s final frame in all 12. Excluding the “Opening” message and the hover plus gives CapCut 80.27 (B) and Shotcut 59.84 (C). Using the reader’s earliest complete picture for all 12 steps, including before the CapCut preview sharpened, also gives B and C.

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

The timer ignores very small color differences, up to 6 of 255 levels. We checked what would happen if each visual step took another 17 or 57 milliseconds in any of the four apps, alone or together. No grade changed.

We switched off automatic updates in the Mac’s own settings, but a management program on the Mac keeps update checks and downloads on. No update check ran during the counted rounds.

During export, CapCut did 2.62, 2.61 and 2.60 seconds of background work between our steps in rounds 1, 2 and 3. That time is outside the score. We measured none in the other jobs or in Shotcut.

Giving 0.10 seconds for every action instead of every job would leave all four grades unchanged.

## Kdenlive, December 25

We timed Kdenlive 26.12.0 on the Mac mini that had run CapCut and Shotcut the day before, with the same project, clips and export settings, in three rounds. CapCut’s and Shotcut’s times didn’t change.

- **Sound wave:** We didn’t wait for Kdenlive to finish drawing the sound wave, which it does in the background. In CapCut and Shotcut it was part of the area we watched. If opening the project had counted until the sound wave was drawn, 8.4 seconds at the longest, Kdenlive would get 14.9, still a D.
- **Import:** The clock runs until Kdenlive’s loading note is gone. The clips were in the list at least 4.6 seconds earlier. Without that note and two windows that were still moving, importing takes 4.0 seconds and exporting 8.6, and Kdenlive still gets a D. With the sound wave counted as well, it still gets a D.
- **Choosing the files:** In Kdenlive we clicked OK to import them, and that click counts. Marking all 11 files wasn’t timed in any app.
- **Reader:** A separate reader checked the practice pictures without seeing the times and agreed with our clock on 10 of 13 steps and got both check folders right. In the other three the clock waited for the loading note or a moving window.
- **Other programs’ load:** 6.1% at most, and never more than 5.0 points apart between the apps, inside our limit of 10. We didn’t record how much processor time our own checks took.
- **Set aside:** Two series stopped before any counted round, because Kdenlive was still drawing clip pictures or the sound wave when our tool took its comparison picture. That was our setup. We kept all three counted rounds.
- Kdenlive didn’t crash in the counted rounds.
- For CapCut and Shotcut, the timer was set to stop if another app took over, but we didn’t record whether something briefly covered the window. For Kdenlive, we didn’t record whether something briefly covered the window.

## FilmCraft, December 26

We timed FilmCraft 0.21.1’s standalone Mac app on the same Mac mini, with the same files, jobs, export settings and scoring rule, in three rounds. The Get button installs its web edition, which we didn’t time. The scores compare these four apps only.

- **Window:** FilmCraft’s window has a fixed size of 1600 × 960. CapCut and Shotcut ran at about 1918 × 959 and Kdenlive at 1920 × 960. The video picture was the same size in all apps, about 628 × 353 points.
- **Start:** FilmCraft opens a demo project by default. We saw that at first launch and kept no picture. We set it to start with an empty project and didn’t time the default.
- **Sound wave:** FilmCraft showed no sound wave when the project opened, CapCut and Shotcut did, and Kdenlive draws it later. FilmCraft drew none for the soundtrack, not even in the picture five seconds after the last change.
- **Thumbnails:** FilmCraft’s thumbnails on the timeline filled in clip by clip inside the timed 0.27 to 0.29 seconds.
- **Reader:** A separate reader saw the 11 pictures of each of FilmCraft’s three openings with no times, no grades and no timer result and marked frame 10 each time, the frame of the timer’s last change; the picture five seconds later looked identical.
- **Later pictures:** In round 1 the picture five seconds after the last change differed only in the translucent notification area, by at most 2 of 255 per color channel. In round 3 it differed only by window corner antialiasing.

## Where the jumps landed

For the jump job we checked that every jump showed the right clip, and every jump did, in every round. We also measured how far each landing was from its target frame. Largest miss: FilmCraft 6 frames, Shotcut 15, CapCut 6 (only four of its eight jumps could be read), Kdenlive 50 (2.0 seconds). Two more Kdenlive jumps missed by 33 frames (1.3 seconds); its other five missed by at most 17. Where a frame could be read, it was the same in every round. For Kdenlive the cause is that the plan used 171 and 1066 as the two ends of its timeline ruler; calculated from where the jumps landed, they are 169 and 1069. Even with the fastest possible jumps, Kdenlive's score would be about 25.5, still a D.

## CapCut's cache

CapCut keeps thumbnails and waveforms in a cache that was not put back between jobs. By the file dates, no file in its thumbnail and waveform folders was written during the three rounds, so the cache was already filled before round 1 and did not grow. Its import did not get faster from round to round (1,167, 1,193 and 1,203 ms). We can't say how much the cache helped in all three rounds together. CapCut would drop to a D only if its import took about 4 seconds instead of 1.2.

Full quality was checked by reading the preview quality, proxy and saved-preview settings in each app's own windows and settings during practice; the same settings were put back before every job.
