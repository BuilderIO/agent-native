# Video editors on a Mac, December 28, 2026

DaVinci Resolve 21.2.2 free (build 21.2.20009), Shotcut 26.11.15, Kdenlive 26.12.0, Concat 0.2.14 (ad hoc signed), and FilmCraft web from the Desktop 0.2.2425 Get build (no separate web version recorded), in Google Chrome 159.0.8154.113. Apple M2, 16 GB, macOS 26.6.2 (25G83). One sitting, 10:28 to 12:10 Pacific.

Premiere Pro, Final Cut Pro and CapCut weren't in this test, so no grade comes from it.

## Every round, in milliseconds

| App             | Job       | R1     | R2     | R3     | R4   | R5   | Median |
| --------------- | --------- | ------ | ------ | ------ | ---- | ---- | ------ |
| DaVinci Resolve | Open      | 1425   | 1442   | 1563   | –    | –    | 1442   |
| DaVinci Resolve | Import    | 1274   | 1338   | 1343   | 1324 | 1340 | 1338   |
| DaVinci Resolve | Jumps (8) | 500    | 507    | 501    | –    | –    | 501    |
| DaVinci Resolve | Export    | 8504   | 8561   | 8544   | –    | –    | 8544   |
| Shotcut         | Open      | 4988   | 4926   | 5421   | –    | –    | 4988   |
| Shotcut         | Import    | 2737   | 2779   | 2719   | 2697 | 2701 | 2719   |
| Shotcut         | Jumps (8) | 3123   | 3101   | 3195   | –    | –    | 3123   |
| Shotcut         | Export    | 12389  | 12337  | 12385  | –    | –    | 12385  |
| Kdenlive        | Open      | 9445   | 9211   | 9445   | –    | –    | 9445   |
| Kdenlive        | Import    | 5843   | 5901   | 5748   | 5823 | 5833 | 5833   |
| Kdenlive        | Jumps (8) | 5805   | 5890   | 6043   | –    | –    | 5890   |
| Kdenlive        | Export    | 11318  | 11271  | 11303  | –    | –    | 11303  |
| Concat          | Open      | 139    | 145    | 129    | –    | –    | 139    |
| Concat          | Import    | 5455   | 5444   | 5331   | 5418 | 5363 | 5418   |
| Concat          | Jumps (8) | 744    | 732    | 719    | –    | –    | 732    |
| Concat          | Export    | 8305   | 8280   | 8256   | –    | –    | 8280   |
| FilmCraft       | Open      | 1450   | 1472   | 1469   | –    | –    | 1469   |
| FilmCraft       | Import    | 2389   | 2452   | 1948   | 2266 | 1913 | 2266   |
| FilmCraft       | Jumps (8) | 1166   | 1197   | 1123   | –    | –    | 1166   |
| FilmCraft       | Export    | 177662 | 177635 | 177475 | –    | –    | 177635 |

## Notes

- Import ran five times in all five apps because FilmCraft's first three rounds spread by about 21%. Every other job spread by less than 15%.
- The second round of import was rerun in all five apps, and the rerun replaced all five originals. Originals: Resolve 1341, Shotcut 2765, Kdenlive 5861, FilmCraft 2018, and Concat failed (no visible change after Import). With the originals, only FilmCraft's import median moves materially, from 2266 to 2018.
- The job asked for 44.1 kHz sound. Resolve, Concat and FilmCraft exported 48 kHz. Their export times are kept. The picture check passed in all five.
- Resolve's jumps were not frame exact (frames 745 to 753 for a target of 750). Frame accuracy was not measured in the other apps.

![Arctic Norway timeline in Resolve](../../../../public/store-preview/guides/premiere-pro/resolve-arctic.png)

DaVinci Resolve 21.2.2 with the same edit, except straight cuts instead of dissolves, no opening or closing titles (only the two-line waterfall title), and colour only approximately matched.

[Arctic Norway footage](https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm), edited by anotherview, CC BY 3.0.
