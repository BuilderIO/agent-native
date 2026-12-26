# CapCut, Shotcut and Kdenlive speed test · December 24 and 25, 2026

## Result

| App              | Score  | Letter | Leaving out one round |
| ---------------- | ------ | ------ | --------------------- |
| CapCut 10.0.0    | 100.00 | A      | 100.00 to 100.00      |
| Shotcut 26.11.15 | 43.23  | D      | 42.47 to 43.21        |
| Kdenlive 26.12.0 | 27.07  | D      | 27.00 to 27.11        |

We timed opening until the screen stopped changing. Shotcut’s “Opening” message disappeared 4.5 to 5 seconds after the project appeared. Without that wait, Shotcut showed the project in 0.39 seconds versus 1.18 seconds for CapCut. Excluding that message and a hover icon on a clip thumbnail after import in CapCut changes the grades to B for CapCut and C for Shotcut. We didn’t test when either app would accept the next click.

All four jobs counted. The table rounds to hundredths of a second. The calculations use the unrounded values.

## Seconds per round

| Job                                                   | App                                      | Round 1 | Round 2 | Round 3 | Median |
| ----------------------------------------------------- | ---------------------------------------- | ------- | ------- | ------- | ------ |
| Open a 10-minute 1080p project                        | CapCut                                   | 1.18    | 1.17    | 1.18    | 1.18   |
|                                                       | Shotcut (includes the “Opening” message) | 5.42    | 4.94    | 4.92    | 4.94   |
|                                                       | Kdenlive                                 | 4.34    | 4.32    | 4.31    | 4.32   |
| Import 10 one-minute clips and a 10-minute soundtrack | CapCut                                   | 1.17    | 1.19    | 1.20    | 1.19   |
|                                                       | Shotcut                                  | 2.19    | 2.13    | 2.16    | 2.16   |
|                                                       | Kdenlive                                 | 8.60    | 8.66    | 8.65    | 8.65   |
| Jump to 8 points in a 10-minute edit                  | CapCut                                   | 0.49    | 0.49    | 0.48    | 0.49   |
|                                                       | Shotcut                                  | 3.19    | 3.19    | 3.27    | 3.19   |
|                                                       | Kdenlive                                 | 5.75    | 5.73    | 5.70    | 5.73   |
| Export 1 minute of 1080p video                        | CapCut                                   | 4.83    | 4.86    | 4.84    | 4.84   |
|                                                       | Shotcut                                  | 8.83    | 8.85    | 8.82    | 8.83   |
|                                                       | Kdenlive                                 | 9.13    | 9.12    | 9.13    | 9.13   |

- **Counted:** three rounds. The kit asks for rounds 4 and 5 if an app's slowest round in a job is more than 15% over its quickest. It didn't.
- **Who went first:** CapCut in rounds 1 and 3, Shotcut in round 2.
- **Repeated or thrown-out rounds:** none. No letter depends on a repeat.

## What each job is

Both apps got the same ten generated one-minute 1080p clips, at 25 frames a second, each with its own color, white blocks and tones, and the same ten-minute WAV soundtrack: 11 files, 661,675,888 bytes in all. We built the same edit by hand in each app, with the clips back to back, the music and one title. Before every job the app was closed, its project and settings were put back, and it was started again. Starting the app isn't in the times.

- **Open a 10-minute 1080p project:** from the first click on the recent project until the window stops changing. That includes Shotcut’s double-click, with 60 ms between clicks, and its fading “Opening” message. It measures the screen, not when the app is ready for another click.
- **Import 10 one-minute clips and a 10-minute soundtrack:** into an empty project. Four waits added up: the import menu, the file list, the click on the first file, and confirming until the app has finished. That includes the hover icon in CapCut.
- **Jump to 8 points in a 10-minute edit:** eight clicks along the timeline. Each wait ends when the full-quality preview stops changing. The eight waits are added up.
- **Export 1 minute of 1080p video:** the first minute of the edit, as an H.264 MP4 file. We add up the waits from the step that opens the export view until the last change to the finished file. Pauses between our clicks aren't in the time.

## How we measured

December 24, 2026 · We tested CapCut 10.0.0 and Shotcut 26.11.15 on a rented Mac mini with M4 and 16 GB, macOS 26.6.2. AI agents set up and ran the test.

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

The timer ignores very small color differences, up to 6 of 255 levels. We checked what would happen if each visual step took another 17 or 57 milliseconds in either app or both. Neither grade changed.

We switched off automatic updates in the Mac’s own settings, but the rental company’s management keeps update checks and downloads on. No update check ran during the counted rounds.

During export, CapCut did 2.62, 2.61 and 2.60 seconds of background work between our steps in rounds 1, 2 and 3. That time is outside the score. We measured none in the other jobs or in Shotcut.

Giving 0.10 seconds for every action instead of every job would leave both grades unchanged.

## Kdenlive, December 25

We timed Kdenlive 26.12.0 on the Mac mini that had run CapCut and Shotcut the day before, with the same project, clips and export settings, in three rounds. CapCut’s and Shotcut’s times and grades didn’t change. The scores compare these three apps only.

- **Sound wave:** We didn’t wait for Kdenlive to finish drawing the sound wave, which it does in the background. In CapCut and Shotcut it was part of the area we watched. If opening the project had counted until the sound wave was drawn, 8.4 seconds at the longest, Kdenlive would get 22.9, still a D.
- **Import:** The clock runs until Kdenlive’s loading note is gone. The clips were in the list at least 4.6 seconds earlier. Without that note and two windows that were still moving, importing takes 4.0 seconds and exporting 8.6, and Kdenlive gets 33.2, still a D. With both changes together it gets 28.2, a D.
- **Choosing the files:** In Kdenlive we clicked OK to import them, and that click counts. Marking all 11 files wasn’t timed in any app.
- **Reader:** A separate reader checked the practice pictures without seeing the times and agreed with our clock on 10 of 13 steps and got both check folders right. In the other three the clock waited for the loading note or a moving window.
- **Other programs’ load:** 6.1% at most, and never more than 5.0 points apart between the apps, inside our limit of 10. We didn’t record how much processor time our own checks took.
- **Set aside:** Two series stopped before any counted round, because Kdenlive was still drawing clip pictures or the sound wave when our tool took its comparison picture. That was our setup. We kept all three counted rounds.
- Kdenlive didn’t crash in the counted rounds.
- For CapCut and Shotcut, the timer was set to stop if another app took over, but we didn’t record whether something briefly covered the window. For Kdenlive, we didn’t record whether something briefly covered the window.
