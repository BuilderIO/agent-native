# Photoshop and Compositor on a Mac

December 27 and 28, 2026

Photoshop 2027 (28.1.0) and Compositor 1.9.5 (build 91) on one Mac with an M4 chip and macOS 26.6.2 (25G83). Each round used a fresh, hash-checked copy of the file.

- Opening: a 603,980,048-byte PSD of 8,192 × 6,144 pixels (SHA-256 556986e6e58a3ffe1010538ff7353a0f0455fb6a4307f49a6261719dd8007759).
- PNG export and resize to half (5,120 × 3,840): a 707,788,998-byte PSD of 10,240 × 7,680 pixels (SHA-256 starts c7c75a08b5160990). On the smaller file both apps finished these jobs in under a second, so we moved them before the counted rounds.

Milliseconds in round order

| App        | Task                            | Times                       |
| ---------- | ------------------------------- | --------------------------- |
| Photoshop  | Open the 604 MB PSD             | 4400, 4967, 5067            |
| Compositor | Open the 604 MB PSD             | 1800, 1833, 1700            |
| Photoshop  | Export a full-size PNG          | 1172, 1184, 1225            |
| Compositor | Export a full-size PNG          | 933, 931, 951               |
| Photoshop  | Resize to half width and height | 900, 933, 733, 933, 833     |
| Compositor | Resize to half width and height | 967, 1000, 1000, 1000, 1000 |

- Opening and resizing ran from the press to the finished picture, read from a screen recording. The PNG ran from the final Return in the save panel to the file's last write. Moving through the export windows isn't timed.
- The apps didn't take turns: Photoshop went first in every round except resize round 4. Photoshop's first open was repeated after the test file had been overwritten, and Compositor's second open was recorded again after its recording was lost. During resize round 4 and the start of round 5 the log was read over the network every second or two.
- Resize got two more rounds because Photoshop's times varied by more than 15%.
- Compositor's "Working…" sign had gone when the open and resize clocks stopped. For PNG it stayed up to 0.1 s after the file was finished.

Compositor scores 100 and Photoshop 69.4. These are the grades the Photoshop page shows for both.
