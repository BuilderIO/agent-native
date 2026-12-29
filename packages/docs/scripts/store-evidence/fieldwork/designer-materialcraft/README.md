# Substance 3D Designer, MaterialCraft and Material Maker on a Mac

December 28, 2026 · Substance 3D Designer 16.1.2, MaterialCraft 0.5.0 (Mac app) and Material Maker 1.8 on one Mac mini with an M4 chip (Mac16,10), 16 GB of memory, macOS 26.6.2 and a 1920 × 1080 display, in one session. A ScreenCaptureKit recorder timed all three.

## Jobs

- **Open a material graph:** from the Open button press to the last change on screen.
- **Change one value:** the Red output-high from 0.9 to 0, until the final BaseColour map shows. The clock starts on the key 0 in MaterialCraft, Return in Designer and the first movement of the drag in Material Maker.
- **Export three 4096-pixel maps:** BaseColour, Height and Roughness as 8-bit PNG, from the Export press to the later of the last file change and the finished message.

MaterialCraft and Designer used the shared graph with only the three nodes before the outputs set to 8 bit and the rest at 16 bit. Material Maker used the matching ptex with the same inputs at its own precision. Every export was 4096 × 4096, 8 bit, and within 1 of our own calculation at every pixel.

## Times in milliseconds, in round order

| App                   | Job                                       | Round 1 | Round 2 | Round 3 |
| --------------------- | ----------------------------------------- | ------: | ------: | ------: |
| Substance 3D Designer | Open a material graph                     |    2528 |    2509 |    2657 |
| Substance 3D Designer | Change one value and update the color map |     392 |     391 |     402 |
| Substance 3D Designer | Export three 4096-pixel maps              |     605 |     602 |     600 |
| MaterialCraft         | Open a material graph                     |    3989 |    3417 |    3948 |
| MaterialCraft         | Change one value and update the color map |    1451 |    1432 |    1460 |
| MaterialCraft         | Export three 4096-pixel maps              |    2039 |    2179 |    2183 |
| Material Maker        | Open a material graph                     |    2076 |    2141 |    2025 |
| Material Maker        | Change one value and update the color map |     241 |     242 |     212 |
| Material Maker        | Export three 4096-pixel maps              |   10565 |   10595 |   10523 |

Designer scores 90.8 (A), Material Maker 40.5 (D) and MaterialCraft 34.7 (D). Round 1 ran MaterialCraft, Material Maker, Designer; round 2 Material Maker, Designer, MaterialCraft; round 3 Designer, MaterialCraft, Material Maker, the same in every job.

## Limits

- Scripts read each free app's controls through accessibility before timed presses. It could have slowed them, MaterialCraft most. We didn't measure it.
- Material Maker's 2D view draws at the size of its panel, not 4096.
- When it opens the graph, Material Maker shows only its 3D preview. Designer and MaterialCraft also draw the full 4096-pixel picture, so Material Maker's opening time covers less work.
- Designer's watched area is slightly taller than the others'.
- A Creative Cloud window was open at the end of the session; we don't know since when.
- No counted run was repeated or invalid. The largest spread was 14.5% (MaterialCraft opening), so there were no rounds 4 and 5.

This replaces the two-app run of December 27, 2026 on the site. [Its times](runs.csv) are kept.

## MaterialCraft web and Mac app, timed separately

On December 28, 2026 we timed MaterialCraft 0.5.0 for the web, in Chrome 159, against its 0.5.0 Mac app with the same file: three rounds each, taking turns. The other apps weren't in this session, so these times don't change any grade. The web page was 932 pixels tall and the app window 960. The web export makes one zip file, the Mac app three PNGs.

| Job                                 | Web, rounds 1-3 (ms) | Mac app, rounds 1-3 (ms) |
| ----------------------------------- | -------------------- | ------------------------ |
| Open the project                    | 7723, 7693, 7679     | 3959, 3976, 3977         |
| One edit until the preview finishes | 6154, 6121, 6151     | 1451, 1442, 1456         |
| Export the 4096-pixel maps          | 17611, 17640, 17752  | 2093, 2227, 2249         |
