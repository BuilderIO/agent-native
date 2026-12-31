# Video editing on a Mac: Cap and hosted Clips

Median of five runs per job · Mac · December 30, 2026

Cap was much faster than Clips, our own app, at all three jobs. In all five rounds Clips started playing the import, then jumped back to 0:00. In four it loaded again and played; in the fifth it had not resumed when we stopped recording.

## December 31: the file-size result no longer holds

Clips is our own app. The file sizes below from December 30 apply to that build and those test videos only. On December 31 we repeated the two export jobs with the same test videos and the same Cap command-line flags, on another M4 Mac with 16 GB of memory and macOS 27.3, with Cap 0.7.1 and Clips build `7acab0a08f2`, which includes changes made after this test. Sizes were the same in all five rounds.

| Output                         | Clips, bytes | Cap, bytes |
| ------------------------------ | -----------: | ---------: |
| Cut first 5 s, export 15 s     |   13,246,050 | 11,854,242 |
| Unedited 20 s, saved as an MP4 |    6,680,898 | 15,699,607 |

For the trimmed video, SSIM against the source, measured on round 1, was 0.998 for Clips and 0.970 for Cap. For the unedited video Clips did not export anything: it downloaded the original file, byte for byte, while Cap re-encoded it. That size is not an export result.

Times and grades from the December 31 editing test are not published yet. The results below are the December 30 test.

## What was tested

- Mac: M4, 16 GB, macOS 27.3.1. Both apps in one session.
- Cap 0.7.1, first-launch defaults. Cap exported from its command line with `--fps 30 --resolution 1280x720`. Without those flags it wrote 1920x1080 at 60 fps.
- Hosted Clips at clips.agent-native.com in Chrome 159, build `701c20a00b7717933e99a0dde9fbde70f0cd38ab` (client manifest `9ad75562`), the same from start to end. Clips exported from its own window with Export MP4. Getting Clips from the Store opens this hosted app. We signed in with a test account in Chrome, and turned on the Video editing Labs setting. The redirect to the beta site, which applies only to @builder.io accounts, was off.
- The recording test that gives the page its speed grade ran earlier the same day on build `9b0fb49d3bc` (client manifest `dfb34cf3`). The recording test noted only the manifest; deploy history shows `9b0fb49d3bc` was the only build Clips production served from December 29 to 13:16 PT on December 30. It was repeated on December 31; see [recording.md](recording.md).
- Network: about 740 to 850 Mbps up and 640 to 800 Mbps down.
- Footage: our own synthetic 720p 30 fps files, a 120 s import file and 20 s export files.
- Five rounds. Both apps restarted before each round. Cap went first in rounds 1, 3 and 5.

## Timing rule

- Import: from Return on Open in the file window until the picture plays without buffering and controls, spinners, progress, thumbnails, timeline and overlays have finished. Upload is inside. The script pressed Play when the button showed, and again only if it still showed 2 s later.
- Export: from the command (Cap) or the Export MP4 click (Clips) to the last change to the finished file.
- Trim and export: cut the first 5 s of a 20 s video with a silent audio track, then export the other 15 s. Same end as export.
- Import ends come from two readers who did not see our times, on shuffled lossless copies. They differed by at most one picture change. Where one gave two frames we used the reading worse for Clips. The apps are recognizable on screen. Export and trim ends come from the finished file, not from a reader.
- The recorder changed for the repeated imports: it compressed frames without loss while recording, in both apps.
- Chrome's clipboard prompt did not appear in any counted round, probably because Chrome had blocked it after practice. It never stopped an upload in practice.
- The score uses the median of five runs, gives a tenth of a second beyond the fastest median free, and takes the geometric mean of the three jobs.

## Results

Times in milliseconds, in round order. Cap’s imports in rounds 1, 2 and 4, marked \*, are adjusted: we measured 11216.1, 11249.4 and 11255.2 ms and took out the wait after its missed first press (see below).

| App                | Task                         | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
| ------------------ | ---------------------------- | ------: | ------: | ------: | ------: | ------: |
| Cap                | Export a 20-second video     |  1543.6 |  1538.1 |  1535.5 |  1572.5 |  1537.7 |
| Cap                | Import a two-minute video    |  9211\* |  9212\* |    9249 |  9221\* |    8256 |
| Cap                | Trim five seconds and export |  1262.4 |    1258 |  1257.9 |  1250.5 |  1262.3 |
| Agent-Native Clips | Export a 20-second video     | 12933.9 | 12927.9 |   12978 | 13098.8 | 12996.6 |
| Agent-Native Clips | Import a two-minute video    |   27433 |   29449 |   35017 |   27201 | > 99299 |
| Agent-Native Clips | Trim five seconds and export | 10159.2 | 10923.3 | 10273.3 | 10263.8 | 10581.3 |

Graded on its own: Cap A (100), Clips D (17.41). Leaving out any one round: Cap A, Clips D (16.8 to 17.6).

Output files were the same size in all five rounds. Export: Cap 18,480,547 bytes, Clips 6,321,723. Trim and export: Cap 13,947,879, Clips 4,749,901. Both apps wrote 1280x720 at 30 fps with the same frame count. Against the source, Clips scored 0.996 and Cap 0.979 on SSIM. Cap ran from its command line with only size and frame rate set, so this says nothing about what its window would export.

## Cap's missed first press

In rounds 1, 2 and 4 the first Play press landed as soon as the button was drawn enabled, with the preview still blank, and Cap ignored it. We judged that the editor was not ready and did not count the 2 s wait. We decided this before reading any import time. Counting it, as our first rule would, Cap's median is 11.216 s instead of 9.212 s, and the grades stay A and D (Clips 18.6). Cap took a press at the same point in rounds 3 and 5.

## Voided and failed runs

All ten original imports were voided, and all five rounds repeated for both apps. The rule was written at 20:42 PT, after rounds 1 to 3 had run and the fault had been seen there, and before rounds 4 and 5 were looked at, before any repeat and before any import end time was read. Rounds 1, 2 and 4 fell under V1 and rounds 3 and 5 under V2:

> V1: the log shows the harness pressed Play again while the video was already playing (the recording shows the picture moving before that press). V2: the harness did not press again although Play still showed 2 s after the first press (frozen rule's repeat was never made). A repeat press that was really needed because the app missed the first one stays counted and is logged per app. For every round a void hits, the import is repeated for BOTH Cap and Clips (cold, same order as that round).

One earlier void had no written rule: in round 2 the script clicked Clips before its library had loaded, so no upload started. We logged the reason at the time and repeated it.

In the repeated round 5, one Clips upload failed: "The video could not finish uploading" (chunk 11 of 13, error 504). We repeated it once, and that next try is the round 5 reading. That is one failure in 11 timed uploads, and two in 16 including practice. In the counted round 5 run, Clips jumped back to 0:00 at 33 s and was still frozen at 99 s, so its time is a lower bound.
