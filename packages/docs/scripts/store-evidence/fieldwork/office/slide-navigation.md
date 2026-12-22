# Moving between slides in the editor

December 21, 2026 · M4 Max · Pitch for Mac 2.158.0-stable.5 (ci8786026) and Open Slide 2.6.0 in Chrome 159.0.8154.108. We clicked a thumbnail or pressed Down Arrow and timed the wait for the slide to settle. Swap activity excluded seven of ten pairs for each action.

Use three 16:9 slides with no transitions. Place a label, title and subtitle on each. The text in order was “A01 / North ridge / Amber marker”, “B02 / East harbor / Blue beacon” and “C03 / South trail / Green lantern”. In Pitch, import the editable PowerPoint export from Open Slide (SHA-256 `aaf0d448580d1bd8a1739c8354e2eda6adda2c95eedb45bf66bb39ae118acc6f`). In the local Store build of Open Slide, open the original content. We verified all 44 build files and matched the served assets against those files.

Keep the thumbnails visible and close the side panels. Use 1,402 × 1,078 point windows and compare the text in a 660 × 460 point region. From slide three, position the pointer over the first thumbnail before timing. Include the 25 ms click. Separately, with the first thumbnail selected, press Down Arrow to show slide two. We kept click rounds 4, 5 and 8 and keyboard rounds 2, 3 and 9.

We alternated which editor went first, reversing the starting order for the other action. After one warmup per task, we ran six pairs and added four to replace pairs lost to memory activity. The clock started at input dispatch and stopped at the second consecutive exact match to the target image. We checked the image again 280 ms later. Each editor had its own reference images. We required a matching start, normal memory pressure, unchanged page-out and swap counters and at least 50% CPU idle. We excluded both observations when a pair failed. Durations include input, rendering, polling and screen capture.

## Accepted observations in milliseconds

| Editor     | Task                                   | Paired rounds in order   |
| ---------- | -------------------------------------- | ------------------------ |
| Pitch      | Click the first slide from slide three | 98.491, 108.604, 107.723 |
| Pitch      | Advance from slide one to slide two    | 86.382, 71.488, 72.877   |
| Open Slide | Click the first slide from slide three | 69.433, 75.868, 81.394   |
| Open Slide | Advance from slide one to slide two    | 54.175, 78.915, 45.732   |

Open Slide showed the first slide in 76 ms versus 108 ms in Pitch. Advancing one slide took 54 ms versus 73 ms. Those are medians from three pairs per action. The same subtitles wrapped onto two lines in Pitch and fit on one line in Open Slide. We checked that every word was visible. This comparison covers navigation in the editor, excluding import, export and presentation mode.
