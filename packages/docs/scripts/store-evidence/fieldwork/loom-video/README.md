# Local video editing on a Mac

Median of four exports and three runs per other job · Mac · December 27, 2026

We used synthetic 720p videos at 30 frames per second on an M4 Mac with 16 GB of memory and macOS 26.3.1. Clips ran in Chrome 159 with its server and storage on the same Mac. For the plain export we used Cap 0.7.1’s built-in command line at Maximum and Export MP4 in Clips. We timed both until the new file was complete. We timed import until the first frame appeared. For the third job we cut off the first five seconds and exported the remaining 15. We used a silent audio track in both apps because Clips failed to trim a video without an audio track. We reported that bug.

Export counts in two of the three jobs. Even with full credit on a different third job, Clips would score at most 49.8, still a D. We alternated the order after practice and used the middle time. Cap’s first export was slow. We kept all four exports for each app, including the 74% spread in Cap’s times, and all recorded runs for each other job.

Times in milliseconds, in round order. Each job uses the median of all recorded runs. We give each app a tenth of a second beyond the fastest median before deducting points.

| App                | Task                         |      Round 1 |      Round 2 |     Round 3 |      Round 4 |
| ------------------ | ---------------------------- | -----------: | -----------: | ----------: | -----------: |
| Cap                | Export a 20-second video     |  2629.025958 |  1511.176292 | 1487.638916 |  1583.471625 |
| Cap                | Import a two-minute video    |  9331.869083 |  9581.941042 |  9352.95925 |              |
| Cap                | Trim five seconds and export |  1227.384083 |  1220.729041 | 1232.556708 |              |
| Agent-Native Clips | Export a 20-second video     | 12663.521875 | 12992.138708 |   12989.881 | 12875.944333 |
| Agent-Native Clips | Import a two-minute video    |  9645.950167 |   9846.42125 | 9758.367083 |              |
| Agent-Native Clips | Trim five seconds and export |  9819.280166 |    9889.6765 | 9927.226417 |              |
