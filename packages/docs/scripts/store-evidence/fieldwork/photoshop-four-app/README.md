# Photoshop, Compositor, PhotoCraft and GIMP on a Mac on December 30, 2026

Mac mini (Mac16,10: M4, 16 GB, macOS 26.6.2). Photoshop 2027 (28.1.0), Compositor 1.9.5 (build 91), GIMP 3.2.8 and PhotoCraft web 0.24.6 from Agent-Native Desktop 0.2.2425, served locally in Google Chrome.

File: a 603,980,048-byte PSD, 8,192 × 6,144 pixels, 8-bit RGB, three layers.

Jobs: open the file, export a full-size PNG, resize to 4,096 × 3,072. A timer posted the final confirming key or button press itself and recorded it on the same clock as every captured screen frame. Times start at that press going down (the 60 ms hold of button presses is kept in for every app). Opening and resizing end at the last change on screen, ignoring pointer shape and window button colour. Exporting ends at the later of the file's last write and the last progress sign or dialog leaving the screen. A second reader timed all 44 runs from the frames.

Resize methods: Photoshop Automatic, Compositor "High quality", PhotoCraft Bicubic Sharper, GIMP LoHalo.

## Results in milliseconds

| App        | Job    |   R1 |   R2 |   R3 |   R4 |   R5 | Middle |
| ---------- | ------ | ---: | ---: | ---: | ---: | ---: | -----: |
| Photoshop  | Open   | 1038 | 1087 | 1071 | 1053 | 1054 |   1054 |
| Photoshop  | Export |  864 |  819 |  850 |    – |    – |    850 |
| Photoshop  | Resize |  467 |  450 |  453 |    – |    – |    453 |
| Compositor | Open   | 1463 | 1496 | 1449 | 1459 | 1443 |   1459 |
| Compositor | Export |  769 |  763 |  756 |    – |    – |    763 |
| Compositor | Resize |  699 |  700 |  700 |    – |    – |    700 |
| PhotoCraft | Open   | 2288 | 2189 | 2219 | 2219 | 2258 |   2219 |
| PhotoCraft | Export | 2697 | 2670 | 2669 |    – |    – |   2670 |
| PhotoCraft | Resize | 3814 | 3857 | 3848 |    – |    – |   3848 |
| GIMP       | Open   | 3904 | 2969 | 3092 | 3111 | 3094 |   3094 |
| GIMP       | Export | 1697 | 1698 | 1697 |    – |    – |   1697 |
| GIMP       | Resize | 4957 | 4603 | 4562 |    – |    – |   4603 |

Grades: Photoshop A (100), Compositor B (85.49), PhotoCraft D (28.91), GIMP D (28.35).

## Order

Round 1: Photoshop, Compositor, PhotoCraft, GIMP. Each later round moves the first app to the end. Opening ran five rounds because GIMP's times varied by more than 15%.

## Earlier run

The December 28 run started each clock at a time taken before the script sent the key, rounded down to a whole second, and its Photoshop opening time also counted the pointer changing shape about five seconds after the file was open.
