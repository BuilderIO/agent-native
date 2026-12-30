# SolidCraft and FreeCAD speed test

December 25 and 27, 2026. We timed FreeCAD 26.3.0 and the SolidCraft 0.71.0 Mac app on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2) with the same file. Most other checks of SolidCraft in the comparison come from its 0.69.1 documentation, and most other checks of FreeCAD used 26.3.0 on Linux. We haven’t timed SOLIDWORKS.

The model is a 32.6 MB STEP file with 4,000 drilled plates, made by our own script. These results cover only this one model with many identical parts.

The December 25 SolidCraft timing measured a repeat open. We replaced the opening rounds for both apps with first imports on December 27. Scaling and export times are unchanged. We alternated which app went first. Neither app kept a saved import between rounds.

- **Opening:** from the last click in the import window until the whole model has finished appearing.
- **Doubling the size of all parts:** the waits after each click or key, added up: until the enlarged preview shows, and after OK. In FreeCAD also the wait for the scale fields after you confirm the origin.
- **Exporting:** from the click on Save until the file is completely written.

Each app did every job three times and the middle time counts. A separate reader checked the practice pictures without seeing the times. After every export we opened the file again and checked all 4,000 parts. [All 18 counted times in milliseconds](runs.csv)

| Job                                | SolidCraft   | FreeCAD      |
| ---------------------------------- | ------------ | ------------ |
| Open a model with 4,000 parts      | 3.06 seconds | 8.46 seconds |
| Double the size of all 4,000 parts | 5.13 seconds | 4.65 seconds |
| Export the enlarged model as STEP  | 0.66 seconds | 1.40 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: SolidCraft A (97.48) and FreeCAD C (58.68). These grades compare the two apps only.

## Details

- Leaving out each paired round in turn gives SolidCraft 96.58 to 97.47 and FreeCAD 58.35 to 59.29. Neither letter changes.

- FreeCAD crashed once in four timed attempts, in the second step of doubling the size. We don’t know what caused the crash. Our test script may have played a part. We left that attempt out and repeated the round, and only the repeat counts.
- In an earlier try that we didn’t time, FreeCAD also crashed when we clicked OK to scale a model.
- Separately, in other tries we didn’t time, macOS said “FreeCAD quit unexpectedly” after we had quit it normally. When we had exported a file first, the file was already complete.
- Both export times start at Save. We excluded work while the save window was open.
- During the original FreeCAD practice a reader saw the resized model about 0.16 seconds before the timer stopped. The new opening times replace the earlier practice comparison.
- SolidCraft kept using about 14% of one processor core while it waited in its Open window. We raised the limit for that kind of background work for both apps before any counted round.
- Where the enlarged model ends up differs: FreeCAD scales around the origin, SolidCraft around the middle of the model. The size is the same.
- We stopped or set aside twelve other attempts before scoring, none because of a fault in either app.
