# Pitch, Open Slide and DeckCraft on a 465-slide deck

December 31, 2026. This replaces the [December 26 test](../pitch-deck-pair/README.md) on the Pitch page. The two can't be compared: the deck, the jobs and the reading method all changed.

Five rounds of every job in every app. [All times in milliseconds](runs.csv)

Median seconds and speed grades:

| Job                                    | Pitch    | Open Slide | DeckCraft |
| -------------------------------------- | -------- | ---------- | --------- |
| Open a 465-slide presentation          | 0.70     | 4.06       | 2.08      |
| Go to slide 387 of 465                 | 0.20     | 1.63       | 0.10      |
| Change a slide title                   | 0.13     | 1.25       | 0.15      |
| Replace 8 pictures in a 465-slide deck | 29.56    | 3.31       | 3.71      |
| Start the slideshow from slide one     | 0.50     | 5.53       | 2.59      |
| Export 465 slides as a PDF             | 210.87   | 12.51      | 100.30    |
| Speed score                            | 44.7 (D) | 28.0 (D)   | 47.3 (D)  |

## Method

December 31, 2026 · We tested on one Mac mini with an M4 chip and 16 GB, running macOS 26.6.2 and Chrome 159.0.8154.113. We used Pitch on the web with its free plan, the Open Slide you install from a terminal, version 2.6.0, and DeckCraft’s web edition, version 0.20.0, in the build Get installs. We publish this page and ship that build, and we waited to test until it had our own fix for its slideshow.

The deck is NASA’s public 93-slide presentation about the Roman Space Telescope, repeated five times: 465 slides, 51.5 MB as PowerPoint. We had used it on December 27, so we knew how that test came out when we picked it. Pitch had already imported it online. DeckCraft opened the PowerPoint file from the Mac. Open Slide can’t open PowerPoint files, so we rebuilt the deck in its own format. Pitch works over the internet, so its times depend on the connection. The other two ran from a small server on the same Mac. The apps took turns for five rounds, and all five count.

Each app’s turn began in a new browser with its caches cleared, on a copy of the deck nobody had edited. Opening starts with the press that picks the deck and ends when slide 1 and the visible previews are finished. For slide 387, we count from the click, or from the Enter key in Open Slide’s command menu, until the slide and its preview are finished. The scrolling or typing to get there isn’t counted. For the title, we pasted a new one of six words. Open Slide’s preview changes only after you press Save, so we added its pasting and saving times. Pasting alone took 0.35 seconds. For pictures, we replaced one on each of slides 1, 3, 10, 11, 15, 19, 23 and 27 and added up the eight waits, plus Open Slide’s one save. The slideshow wait ends when slide 1 is in front with nothing over it. The PDF wait ends when the complete file appears on the Mac.

Two AI readers on different models looked at full-size pictures of the screen without seeing any times. A third settled differences of more than one picture. A difference of one picture went against DeckCraft.

We name no fastest app for pictures because the order changes with the finish line. The table counts to the last change: Open Slide 3.31 seconds, DeckCraft 3.71 and Pitch 29.56. Counting only until each new picture was first fully shown gives Pitch 2.95, Open Slide 3.11 and DeckCraft 3.71. Open Slide’s lead over DeckCraft also depends on which picture of the screen we count as the end of its save. One reader counted faint undo and redo buttons that appear afterward, which would make Open Slide’s time 3.96 seconds.

Open Slide’s slideshow wait includes Chrome’s notice about leaving full screen, which covers part of the slide, and DeckCraft’s includes its own row of controls. After seeing the results, we also noted when slide 1 first appeared: Pitch 0.50 seconds, DeckCraft 0.36 and Open Slide 0.88. We hadn’t planned that, so the grades don’t use it. It would give DeckCraft a C (54.5) instead of a D.

DeckCraft showed a notice about missing fonts until about 10.4 seconds after opening. Like Open Slide’s “Saved” notice, it didn’t count. If it did, DeckCraft’s speed score would be 36.1 instead of 47.3.

Pitch makes the PDF on its servers, so its time includes the download, and on the free plan it adds a page of its own. We logged into the Mac for a second during one of Pitch’s pictures in round 1. Leaving that round out doesn’t change the order.

## Checks and extra readings

| Reading                                                                              | Pitch    | Open Slide | DeckCraft |
| ------------------------------------------------------------------------------------ | -------- | ---------- | --------- |
| Every doubtful picture read early                                                    | 44.7 (D) | 28.0 (D)   | 47.3 (D)  |
| Every doubtful picture read late                                                     | 45.4 (D) | 26.4 (D)   | 47.3 (D)  |
| Title job as pasting only                                                            | 38.1 (D) | 30.4 (D)   | 40.7 (D)  |
| Slideshow from the first appearance of slide 1 (added after the results, not graded) | 38.1 (D) | 33.8 (D)   | 54.5 (C)  |

In the last two rows one job drops out because every app takes under a second.

The two readers chose the same end picture in 179 of 190 recordings, were one picture apart in 8 and further apart in 3. One reader marked Open Slide's 40 picture recordings unfinished because its previews change only after Save. Both chose the same end picture for all 40, the save is timed, and all eight new pictures are in the saved deck's exported PDF in every round.

Every PDF had all 465 slides. Pitch's has one more page of its own and a link to pitch.com on every page. It draws the bullets on three slide designs as round grey dots where the deck asks for small squares. That is a matter of fidelity, not speed.

Times on this Mac say nothing about whether any app got slower or faster than on December 26.
