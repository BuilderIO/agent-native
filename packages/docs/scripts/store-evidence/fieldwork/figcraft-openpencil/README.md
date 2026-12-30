# Figma alternatives speed test, Dec 30, 2026

FigCraft was quickest to paste and duplicate. Export was about level: OpenPencil took 1.07 seconds and FigCraft 1.13.

| App                 | Job                                                        | Round 1 | Round 2 | Round 3 |
| ------------------- | ---------------------------------------------------------- | ------: | ------: | ------: |
| FigCraft            | Paste 3,150 shapes                                         |     119 |     118 |     113 |
| FigCraft            | Duplicate 315 shapes                                       |     420 |     424 |     416 |
| FigCraft            | Export an A2 poster of 3,150 shapes as a 7,016 x 4,961 PNG |    1135 |    1132 |    1132 |
| OpenPencil          | Paste 3,150 shapes                                         |     487 |     471 |     464 |
| OpenPencil          | Duplicate 315 shapes                                       |   11243 |   11351 |   11294 |
| OpenPencil          | Export an A2 poster of 3,150 shapes as a 7,016 x 4,961 PNG |    1077 |    1065 |    1053 |
| Agent-Native Design | Paste 3,150 shapes                                         |    3809 |    3748 |    3764 |
| Agent-Native Design | Duplicate 315 shapes                                       |    3903 |    3883 |    3883 |
| Agent-Native Design | Export an A2 poster of 3,150 shapes as a 7,016 x 4,961 PNG |    1414 |    1383 |    1353 |

Times are in milliseconds. Practice runs are left out. Scores: FigCraft A (100), OpenPencil D (27.7), Agent-Native Design D (18.7).

On December 30, 2026 we ran OpenPencil 0.19.0 from its own website and, from the test Mac, FigCraft’s web edition 0.20.0 and Agent-Native Design (commit a1d352b1). All three used the same new Chrome 159 profile on a Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We ran Design’s production build with sign-in turned off, which needs the server’s development setting. We did not measure whether that setting changes its times. A later fix to Design’s pasting wasn’t in the version we tested. Figma wasn’t in this test.

The drawings were simple made-up shapes: 3,150 to paste and 315 to duplicate. For export, we put all 3,150 shapes on an A2 poster with a white background. Each app got the same drawing: Design imported it inside a plain web page, and the other two pasted it. That setup isn’t counted. Our December 28 test exported 70 shapes at 1,600 x 1,000, which is why every export time went up.

Paste ran from Cmd+V in a new, empty file to the last change on screen. Before pasting we clicked the canvas, then waited 10 seconds in Design, 1 in OpenPencil and half a second in FigCraft. That wait isn’t counted. Duplicate ran from choosing Duplicate in the menu to the last change on screen. Export ran from the final export button to the finished 7,016 x 4,961 PNG. We used the middle of three times for each job and allowed a tenth of a second per job.

Design’s picture flickered once after duplicating: handles showed briefly on one shape. We counted it. Leaving it out would give about 2.3 seconds, with the same grade.

OpenPencil ran from its website and the other two from the test Mac. The app order changed between rounds: paste OpenPencil, Design, FigCraft / FigCraft, Design, OpenPencil / OpenPencil, Design, FigCraft; duplicate OpenPencil, Design, FigCraft / Design, FigCraft, OpenPencil / FigCraft, OpenPencil, Design; export as duplicate. The buttons were Edit > Duplicate (Duplicate selection in Design) and Export 1 layer (Design), Export Frame (OpenPencil), Export Pasted SVG (FigCraft). Before each paste we reloaded the page, opened a new empty document at about 40% zoom and waited 10 seconds without a change. Screen times come from 60 pictures a second.

## Earlier test, Dec 28, 2026 (no longer graded)

FigCraft was quickest on every job in this test, which exported a much smaller picture.

| App                 | Job                                     | Round 1 | Round 2 | Round 3 |
| ------------------- | --------------------------------------- | ------: | ------: | ------: |
| FigCraft            | Paste 3,150 shapes                      |      87 |      94 |      99 |
| FigCraft            | Duplicate 315 shapes                    |     396 |     406 |     396 |
| FigCraft            | Export 70 shapes as a 1,600 x 1,000 PNG |      99 |     105 |     103 |
| OpenPencil          | Paste 3,150 shapes                      |     472 |     517 |     458 |
| OpenPencil          | Duplicate 315 shapes                    |   11948 |   11800 |   11916 |
| OpenPencil          | Export 70 shapes as a 1,600 x 1,000 PNG |     111 |     107 |     106 |
| Agent-Native Design | Paste 3,150 shapes                      |    4230 |    4177 |    3997 |
| Agent-Native Design | Duplicate 315 shapes                    |    2292 |    2293 |    2379 |
| Agent-Native Design | Export 70 shapes as a 1,600 x 1,000 PNG |    1076 |    1059 |    1049 |

Times are in milliseconds. Practice runs are left out. Scores: FigCraft A (100), OpenPencil D (25.8), Agent-Native Design D (12.4).

On December 28, 2026 we ran OpenPencil 0.19.0 from its own website and, from the test Mac, FigCraft’s web edition 0.20.0 and Agent-Native Design (commit a1d352b1). All three used the same new Chrome 159 profile on a Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We ran Design’s production build with sign-in turned off, which needs the server’s development setting. We did not measure whether that setting changes its times. A later fix to Design’s pasting wasn’t in the version we tested. Figma wasn’t in this test.

The drawings were simple made-up shapes: 3,150 to paste, 315 to duplicate and 70 to export. Paste ran from Cmd+V in a new, empty file to the last change on screen. Before pasting we clicked the canvas, then waited 10 seconds in Design, 1 in OpenPencil and half a second in FigCraft. That wait isn’t counted. Duplicate ran from choosing Duplicate in the menu to the last change on screen. Export ran from the final export button to the finished 1,600 x 1,000 PNG. We used the middle of three times for each job and allowed a tenth of a second per job.

Design’s picture flickered once after duplicating. We stopped the clock before a late change only when the picture before and after it was exactly the same. Counting the flicker would make its duplicate time about 3.9 seconds, with the same grade. Design’s first export, in practice, took about 4 seconds.

OpenPencil ran from its website and the other two from the test Mac. The app order changed between rounds: paste OpenPencil, Design, FigCraft / FigCraft, Design, OpenPencil / OpenPencil, Design, FigCraft; duplicate OpenPencil, Design, FigCraft / Design, FigCraft, OpenPencil / FigCraft, OpenPencil, Design; export as duplicate. The buttons were Edit > Duplicate (Duplicate selection in Design) and Export 1 layer (Design), Export Desktop (OpenPencil), Export Frame 1 (FigCraft). Before each paste we reloaded the page, opened a new empty document at about 40% zoom and waited 10 seconds without a change. Screen times come from 60 pictures a second.

## Earlier test, Dec 26, 2026 (no longer graded)

FigCraft was quickest on every job. Agent-Native Design opened the file sooner than OpenPencil but took nearly five times as long to duplicate the selection. All three exported the same frame in about one to two seconds.

| App                 |    Open | Duplicate | Export PNG |     Score |
| ------------------- | ------: | --------: | ---------: | --------: |
| FigCraft            |  1.60 s |    0.57 s |     1.30 s |   A (100) |
| OpenPencil          | 12.70 s |    4.46 s |     2.00 s | D (24.14) |
| Agent-Native Design |  8.61 s |   21.81 s |     1.79 s | D (16.79) |

[All 27 times in milliseconds](runs.csv) · [Individual waits and checks](checks.csv)

### How we ran the test

Agent-Native Design is ours. We built [a1d352b14d74](https://github.com/BuilderIO/agent-native/commit/a1d352b14d7446bf70217e68e52753efb5a9a63e) in production mode and ran it locally with Node 24.14.0 and PostgreSQL 17.12. We installed Chromium headless shell 1243 separately for PNG export. In two earlier local tests on 7b3da0bac267, only 58 and 57 of 70 copies were saved. We kept those results separate.

We used a single M4 Mac mini with 10 cores, 16 GB of memory, macOS 26.6.2 and a 1920 × 1080 display at 1×. FigCraft 0.20.0 ran from a local copy. Both web apps used Chrome 159.0.8154.113 in fresh profiles with the same 1440 × 900 window. We turned off the automatic downloads panel in both and kept download protection and normal motion on. OpenPencil 0.18.0 ran as a Mac app in its 1280 × 800 window. We blocked internet access for all three.

- **Open.** With the app running, we handed it the same 19.6 MB design with 9,704 layers and 36 pictures. We waited for the first view to finish, then timed the wait to see all 70 objects. We used the first finished picture of each step followed by two seconds without a change.
- **Duplicate.** We removed five hidden objects from the page, kept the definitions needed by six instances on a separate page and unlocked the objects before timing. We used the same prepared file in all three apps. We pressed Cmd+D with 70 objects selected and timed how long it took for both sets to appear and be usable. We checked the saved result and reopened it. We recorded saving separately. Design saved automatically. FigCraft and OpenPencil needed a manual save, so those waits include our choices.
- **Export.** We used the original file and exported Rectangle 112 at 3×. We added the wait for the settings or save window to the wait for the complete PNG. We checked the contents and size of each image, 2,592 × 3,486 pixels.

We started each job in a freshly launched app with a fresh file or board and changed app order each round. We recorded which app was in front and checked for windows covering the work throughout each timed step. With a 20-point grid, those checks overlapped 32.13%, 39.42% and 30.82% of Design’s three practice jobs and 33.32%, 25.48% and 31.27% of FigCraft’s. A banner blocked OpenPencil before the first job. The difference on duplication exceeded our five-point limit. We moved OpenPencil away from the banner area and repeated practice in all three apps with a 40-point grid across the full area. The focus and window checks still ran every quarter second. The guard stopped on a 16 × 16-point test window between grid points.

In the final practice the largest differences between apps in the share of time spent checking the screen were 4.01, 2.98 and 0.75 percentage points. In the three counted rounds the corresponding differences between medians were 2.23, 3.13 and 1.10 points. For other programs’ processor use, they were 5.73, 6.18 and 6.29 points. We kept the raw load and the five busiest contributors. For all apps we counted newly launched WebKit helpers as part of the app only when macOS gave them the same responsible process, they started after the app, and no other WebKit app was competing. Without that check, OpenPencil’s renderer would look like unrelated work.

### What the pictures showed

During practice Design first showed only nine objects. Before counting any rounds, we added the wait after Fit to Open. This could only increase Design’s recorded time. In FigCraft we counted the wait to close the automatic import report. In OpenPencil we counted the wait to hide panels that covered part of the design. We excluded the half-second pause and our own choices. We counted each pair of waits as one job.

The source has 61 visible frames and nine visible components. For copying we used the same unlocked file in all three apps. We checked that each copy contained as many nested objects as its original in that app. The two saved Figma files had 140 visible top-level objects each, with 19,138 layers in FigCraft and 19,250 in OpenPencil when we expanded instances. Design saved 70 original and 70 copied files in PostgreSQL. The counts of Figma elements matched in every pair.

Design moved the view when it duplicated the selection. We could see 110, 104 and 110 objects in the three rounds. Every object in view was drawn. After reopening at 2% zoom, some objects appeared as blank rectangles. In a separate check we found 44 placeholders. Selecting all 140 loaded every object. All 70 copies had already been saved when drawing finished in each round. The median manual save after drawing took 7.5 seconds in FigCraft and 14.2 seconds in OpenPencil, including the steps to choose the file. We didn’t grade saving.

A second reader inspected the whole board, five close-ups, duplicates, reopened boards and exported images without seeing times. We mixed in matching and mismatched pictures. Four practice close-ups in OpenPencil showed the board instead of the chosen frame, so we took fresh close-ups outside the timed steps and checked them against both other apps. OpenPencil warned of five missing or substituted font faces. FigCraft approximated some vector styles and filters. Its file still held two small shapes whose glow was missing on screen. Neither affected the exported frame.

We kept one set of practice pictures per app. Any difference above six levels in a color channel went to the reader for comparison with the same view and zoom. The reader accepted all three flagged Design runs. The changes were fine shading and editor titles such as “cerca” and “notifiche” above the frames. No artwork was missing. FigCraft and OpenPencil had no flagged runs. The within-run stability check was unchanged. All nine exports matched their respective practice pictures pixel for pixel.

### How we checked the grades

Each app went first, second and third once. The middle time counts. For each job, we divide the app’s median by the fastest median plus 100 milliseconds, with a minimum ratio of one. The score is 100 divided by the geometric mean of those three ratios. A starts at 90, B at 75 and C at 50. Lower scores get D. Figma wasn’t timed because the test ran offline.

The largest spread within one app and job was 6.09%, below the 15% threshold for two more rounds. Each job still took at least a second in one app using the earliest finish supported by the pictures, even after leaving out any round. The longest gap between pictures while FigCraft opened the file was 0.8405 seconds. The measured wait already includes the time up to the first finished picture. Using the earliest possible finish, dropping any one app’s round, or subtracting the overlap with screen checks left the letters and leader unchanged.

The Design results had a missing lower bound for PNG export (`lowMs`). The driver looked for a second lower bound on a file write with an exact timestamp. We preserved the original files. Before opening the times, we tested a separate read-only calculation and applied it to every export. It added the earliest possible finish of the export window (`renderLowMs`) to the measured file wait (`saveMs`). We verified all nine totals against their parts and the final write times. All six existing lower bounds matched exactly. A second calculation from the original records agreed. No measured time changed.

The earlier test below used different opening and duplication steps. We kept its results separate.

### Earlier test, Dec 25, 2026 — FigCraft and OpenPencil speed test

We timed OpenPencil 0.18.0 (its Mac app) and FigCraft 0.20.0 (in Chrome 159) on Dec 25, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2), without an internet connection. Both opened the same public design with 9,704 layers and 36 pictures. Each app did every job three times. OpenPencil’s times for opening were far apart, so both apps opened the design twice more. The middle time counts. Each app gets a tenth of a second per job without a deduction.

Figma and Agent-Native Design weren’t in this test.

- **Open a design with 9,704 layers:** from handing over the file (19.6 MB, 36 pictures) until the page is completely drawn.
- **Duplicate the whole page, 9,704 layers:** from Cmd+D until both copies are drawn and nothing in the window changes any more.
- **Export one frame as a PNG, 2,592 x 3,486 pixels:** two waits added up, from Export until the app’s export window is there, and from the save click until the file is written.

[All 22 counted times in milliseconds](runs-2026-12-25.csv)

| Job                                             | FigCraft     | OpenPencil    |
| ----------------------------------------------- | ------------ | ------------- |
| Open a design with 9,704 layers                 | 1.47 seconds | 12.56 seconds |
| Duplicate the whole page, 9,704 layers          | 0.58 seconds | 4.47 seconds  |
| Export one frame as a PNG, 2,592 x 3,486 pixels | 1.20 seconds | 2.05 seconds  |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: FigCraft A (100.0) and OpenPencil D (22.9).

### Details from Dec 25

- FigCraft ran in the browser from a copy on a Mac, so its times don’t include loading the web app.
- OpenPencil’s first opening took 15.8 seconds, the four after it 12.4 to 12.7.
- OpenPencil replaced five fonts that weren’t on the Mac. FigCraft approximated some vector line styles and image filters.
- Five of the design’s 75 objects are hidden. OpenPencil duplicates them too, FigCraft leaves them out. FigCraft would also have skipped 23 locked objects, so we unlocked them first, outside the timed part.
- A separate reader compared pictures of the whole page and of five frames from both apps, without knowing any times. Nothing was missing, as far as the pictures show.
- We time from pictures of the window. FigCraft’s pictures came up to 0.9 seconds apart while it opened the file, so it may have been finished a little earlier than its time says. Counted at the earliest possible moment, both letters stay the same.
- Whichever single round we leave out, FigCraft is faster in all three jobs and both letters stay the same.
- We checked that the app was in front before our actions, but didn’t record the screen throughout, so a brief interruption could have gone unnoticed.
