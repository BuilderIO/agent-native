# Miro and Excalidraw with 1,600 sticky notes

**Excalidraw reopened a board of 1,600 sticky notes in a quarter of a second. Miro took just over three seconds.** Duplicating every note took about a third of a second in Excalidraw and a second and a half in Miro. Adding ten photos took under two seconds in Excalidraw and over four in Miro. Deleting, exporting and zooming took well under a second in both. Smaller boards may feel much closer.

On December 27, 2026, we used both web apps in Chrome 159.0.8154.113 on one Mac mini (M4, 10 cores, 16 GB of memory, macOS 27.2). Both boards held the same 1,600 sticky notes with the same text, sizes and positions. After practice we ran three rounds, alternating which app went first, and used the middle time. The first tenth of a second behind the faster app costs no points. We timed from the key press, click or drop to the last visible change on the board. A job counts toward the grade only if at least one app needs a second or more.

Miro keeps boards on its servers, so its times include our internet connection. We used its free plan. Excalidraw kept the drawing in the browser. Both had been open in this browser before, so a first visit may take longer. For Miro’s opening time we left out its AI assistant, which showed an old suggestion for a few more seconds. Counting it, Miro would take 5.9 seconds and still get a D. The photos were computer-made JPEGs of about 1.5 MB each. We timed until all ten were on the board and didn’t check when Miro had finished uploading them. We didn’t time drawing by hand or working together.

[All 36 times in milliseconds](runs.csv)

Excalidraw scored 100 (A) and Miro 22.85 (D). Leaving out one round at a time gave Miro 22.24 to 22.65.

## Counted jobs

| Job                           | Miro, ms by round      | Excalidraw, ms by round |
| ----------------------------- | ---------------------- | ----------------------- |
| Open a board with 1,600 notes | 3188.8, 3380.2, 3242.5 | 241.9, 276.1, 246.6     |
| Duplicate all 1,600 notes     | 1656.1, 1556.2, 1543.5 | 311.7, 269.4, 312.8     |
| Add ten 12-megapixel photos   | 4439.1, 4401.6, 4419.2 | 1768.8, 1691.7, 1764.6  |

## Under a second in both apps, excluded

| Job                               | Miro, ms by round   | Excalidraw, ms by round |
| --------------------------------- | ------------------- | ----------------------- |
| Delete the 1,600 copies           | 178.6, 168.8, 174.0 | 103.8, 104.4, 107.4     |
| Export a PNG                      | 246.5, 290.2, 301.9 | 361.6, 361.8, 363.3     |
| Zoom from 100% to the whole board | 209.6, 213.7, 212.8 | 277.1, 244.0, 257.2     |

## What we checked

- We set the board size in practice, before the counted rounds. With 800 notes, only opening took a second or more in either app.
- Every job started at 10% zoom with nothing selected, except zoom, which started at 100%. A change counts as visible above 6 out of 255 in any color channel. If the page froze for over a second within two seconds of the last change, we would have moved the finish to the end of the freeze. That didn’t happen.
- We left out the corner with Miro’s AI button, which never stops moving, and the same corner in Excalidraw.
- Selecting the notes before duplicating or deleting them wasn’t timed. We had turned off Miro’s question before deleting everything.
- Export ran from the last button until the finished file was in the folder. Miro’s free plan saved a 1224 × 816 picture of part of the board. Excalidraw saved the whole board at 10831 × 2708.
- Zoom used Fit to screen in Miro and Zoom to fit in Excalidraw.
- Other programs used at most 11% of the processor in any run.
- An earlier test isn’t used. Its boards had different content, and its export and zoom times were mostly our own script waiting.
