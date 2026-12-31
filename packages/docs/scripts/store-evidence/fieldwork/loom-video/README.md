# Local video editing on a Mac

Median of three runs per job · Mac · December 30, 2026

Clips imported a two-minute video much sooner: 1.25 s, against 9.12 s for Cap. We had already allowed Clips to read the clipboard. A new user’s browser asks about 1.1 s into the import, and the import waits for an answer. Cap exported a video much sooner, in 1.52 s against 12.33 s for Clips, and cut and exported one much sooner, in 1.24 s against 9.63 s. Cap converts the whole video into its own copy before its editor opens, while Clips keeps your file as it is and makes a new MP4 only when you export. Clips made a smaller file.

We used synthetic 720p videos at 30 frames per second on an M4 Mac with 16 GB of memory and macOS 26.3.1. Clips ran in Chrome 159 as a production build, with a local database and storage on the same Mac. The video editor in Clips is a Labs setting that is off by default, so we turned it on in Settings. For the plain export we used Cap 0.7.1’s built-in command line with its default quality and Export MP4 in Clips. We timed both until the new file was complete. For import we chose a two-minute video in the Mac’s file window and pressed Play when the button appeared. We timed until the first moving frame after Play. The first import after starting each app counts: 9.12 s in Cap and 1.25 s in Clips. The next import took 9.06 s in Cap and 1.19 s in Clips. For the third job we cut off the first five seconds and exported the remaining 15. We used a silent audio track in both apps because Clips failed to trim a video without an audio track. We reported that bug.

Export counts in two of the three jobs. We alternated the order after practice and used the middle time of three runs.

The clock for import starts at Return in the file window. We read its end from screen recordings, and a second reader who did not see our numbers got the same times. One Clips recording stopped early (round 3, first import after a fresh start), after its end had been captured. The export and cut ends come from the finished file, not from a second reader: a script waits for the file, with no screen recording.

Times in milliseconds, in round order. Each job uses the median of all recorded runs. We give each app a tenth of a second beyond the fastest median before deducting points.

| App                | Task                         |      Round 1 |      Round 2 |      Round 3 |
| ------------------ | ---------------------------- | -----------: | -----------: | -----------: |
| Cap                | Export a 20-second video     |  1608.609625 |  1516.372958 |   1509.34425 |
| Cap                | Import a two-minute video    |       9117.1 |       9110.1 |       9155.2 |
| Cap                | Trim five seconds and export |   1250.59575 |  1244.977917 |  1243.794209 |
| Agent-Native Clips | Export a 20-second video     | 12330.633583 | 12299.004292 | 12344.630333 |
| Agent-Native Clips | Import a two-minute video    |       1250.4 |       1254.4 |       1290.1 |
| Agent-Native Clips | Trim five seconds and export |  9627.215208 |  9609.887041 |  9650.353375 |
