# ArmorPaint 1.1, TextureCraft and Material Maker 1.8 (Substance 3D Painter Speed Comparison)

December 30, 2026. One Ubuntu 24.04 Linux machine (16 virtual CPUs, 62 GB of memory, NVIDIA L4, driver 595.112.13, 1920x1080), three rounds, one app at a time in a fresh process, rotating order. Jobs: open the 65,536-triangle `deep-relief-65k.obj` for 2K painting, bake a 4096-pixel 64-ray ambient occlusion map to 8-bit PNG, export three 4096-pixel Unreal Engine maps. Every time is in `runs.csv`.

Builds: ArmorPaint, our own build of tag `26.11` (commit `4ee0896ae5956deac93aa6d83cb805dee9454953`, no code changes); TextureCraft web 0.7.3 (what Get installs) inside Agent-Native Desktop 0.2.2671; TextureCraft 0.7.4 desktop (notes only); Material Maker 1.8, the maker’s Linux download. Neither ArmorPaint nor Material Maker came from Get.

| Median, seconds | ArmorPaint | TextureCraft web 0.7.3 | Material Maker | TextureCraft 0.7.4 desktop |
| --------------- | ---------- | ---------------------- | -------------- | -------------------------- |
| Open            | 1.23       | 13.87                  | 12.67          | 1.77                       |
| Bake            | 2.03       | 2793.46                | 25.20          | 4.00                       |
| Export          | 2.90       | 24.03                  | 7.27           | 1.93                       |

Graded set (with the web edition, the worse TextureCraft edition, by a rule written before round 1): ArmorPaint A 100.0, TextureCraft web D 2.1, Material Maker D 15.4. Set with the desktop edition, not graded: ArmorPaint B 88.8, TextureCraft C 73.8, Material Maker D 13.6. No letter changes when any one round is left out.

The web edition drew with the graphics card and baked on one processor core.

### How the ends were read, and limits

- A reader who saw only the clips and the end rule decided every end (84 of 84 read). Our script had its own pixel thresholds. They were set after the rounds and were not used.
- The reader doubted when the web edition’s model first counts as drawn while opening. The reader’s open time was 13.87 s and the script’s about 11.3 s. The letter is the same either way.
- Some recordings run only 2.5 to 3 s past an end.

## Earlier run, December 26, 2026

ArmorPaint (3 rounds, a second machine of the same type) scored A 94.2, TextureCraft 0.7.4 desktop (5 rounds) C 68.2 and Material Maker (5 rounds) D 19.6. Medians in seconds for open, bake and export: ArmorPaint 1.67, 2.55, 2.63; TextureCraft 2.60, 5.69, 2.10; Material Maker 8.51, 24.94, 6.40. No screen recordings were kept.

## Mac check, December 30, 2026

On an M4 Mac (macOS 26.6.2) and an M1 Mac (macOS 26.7.1), Material Maker 1.8 opened the test model but quit during the 4,096-pixel ambient occlusion bake at default settings, so it wrote no ambient occlusion map. Only the bake was tried. Export wasn’t run.

We also timed ArmorPaint (built from tag 26.11) and TextureCraft 0.7.4 on an M4 Mac with macOS 26.6.2 on December 30, 2026, three rounds each. A reader who saw only the frames and the end rule read all 42 waits. Get doesn’t install that TextureCraft Mac app. These times change no letter on any page.

| Median, seconds        | ArmorPaint | TextureCraft |
| ---------------------- | ---------- | ------------ |
| Open                   | 0.58       | 1.27         |
| Bake, matched settings | 1.99       | 9.71         |
| Bake, default settings | 1.93       | 9.70         |
| Export                 | 1.07       | 0.64         |

Scored with the matched bake: ArmorPaint B 88.7, TextureCraft D 48.7. With the default bake instead: ArmorPaint B 88.7, TextureCraft D 48.3. Our script read TextureCraft’s matched bake as 9.98 s (the reader, 9.71 s) and scored it D 47.9. The reader was unsure of three things. Two are in the open job: when TextureCraft’s new-project layer thumbnail stops changing and when ArmorPaint’s launch icon has faded. The third is in ArmorPaint’s bake: whether its window title changing after the bake page returns counts, a difference of one frame.
