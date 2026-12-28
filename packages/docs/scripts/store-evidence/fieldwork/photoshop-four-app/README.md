# Photoshop, Compositor, PhotoCraft and GIMP on a Mac on December 28, 2026

Mac mini (M4, 16 GB, macOS 26.6.2). Photoshop 2027 (28.1.0), Compositor 1.9.5 (build 91), GIMP 3.2.8 and PhotoCraft's web edition from Agent-Native Desktop 0.2.2425, served locally in Google Chrome.

File: a 603,980,048-byte PSD, 8,192 × 6,144 pixels, 8-bit RGB, three layers. Before round one, PhotoCraft web 0.24.6 refused a 708 MB 10,240 × 7,680 PSD (2,835,595,296 bytes of pixel memory against a limit of 2,147,483,648), so every app used the smaller file.

Jobs: open the file, export a full-size PNG, resize to 4,096 × 3,072. One script sent the same clicks and keys, and each clock started at the final confirming press. Opening and resizing ended at the finished picture in a screen recording (about 33 ms per frame). Exporting ended at the file's last write. Each job used a fresh file, one app at a time.

Resize methods: Photoshop Automatic, Compositor "High quality", PhotoCraft Bicubic Sharper, GIMP LoHalo.

## Results in milliseconds

| App        | Job    | Round 1 | Round 2 | Round 3 | Middle |
| ---------- | ------ | ------: | ------: | ------: | -----: |
| Photoshop  | Open   |    5867 |    5733 |    6000 |   5867 |
| Photoshop  | Export |     836 |     832 |     804 |    832 |
| Photoshop  | Resize |    1033 |    1000 |    1100 |   1033 |
| Compositor | Open   |    2433 |    2467 |    2467 |   2467 |
| Compositor | Export |     773 |     781 |     766 |    773 |
| Compositor | Resize |    1033 |    1100 |    1100 |   1100 |
| PhotoCraft | Open   |    3267 |    3300 |    3300 |   3300 |
| PhotoCraft | Export |    2903 |    2915 |    2904 |   2904 |
| PhotoCraft | Resize |    4233 |    4300 |    4400 |   4300 |
| GIMP       | Open   |    4433 |    4400 |    4467 |   4433 |
| GIMP       | Export |    1879 |    1879 |    1897 |   1879 |
| GIMP       | Resize |    5433 |    5300 |    5200 |   5300 |

Grades: Compositor A (100), Photoshop B (75.92), PhotoCraft D (39.50), GIMP D (38.60).

## Order and repeats

- Round 1: GIMP, Compositor, Photoshop, then PhotoCraft repeated before its second round. Its first try used an older build (3200, 2888 and 4267 ms) and is not counted.
- Round 2: Photoshop, Compositor, GIMP, PhotoCraft.
- Round 3: Compositor, PhotoCraft, Photoshop, GIMP. The first try at this round is not counted for any app: an old file stayed open in Compositor and Photoshop crashed.

Photoshop's opening recordings stop about a second after the picture finishes. Only the pointer differs from a screenshot three seconds later.
