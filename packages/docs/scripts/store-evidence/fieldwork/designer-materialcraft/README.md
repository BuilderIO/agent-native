# Substance 3D Designer, MaterialCraft and Material Maker on a Mac

December 30, 2026 · Substance 3D Designer 16.1.2, MaterialCraft 0.5.0 (Mac app) and Material Maker 1.8 on one Mac mini with an M4 chip (Mac16,10), 16 GB of memory, macOS 26.6.2 and a 1920 × 1080 display, in one session. A ScreenCaptureKit recorder timed all three. The window was 1600 × 960, the Dock was hidden, and the inputs were the same files as in the December 28 run.

## Jobs

- **Open a material graph:** from the Open button press to the finished result on screen.
- **Change one value:** the Red output-high from 0.9 to 0, until the final BaseColour map shows. The value is changed with a key press in MaterialCraft (the digit 0) and in Designer (Return, after typing 0), and with a drag in Material Maker. The clock starts at that key press or the first movement of the drag.
- **Export three 4096-pixel maps:** BaseColour, Height and Roughness as 8-bit PNG, from the Export press to the later of the last file write and the last screen change.

## When the clock stops

The clock stops when the result is complete and readable on screen. A click starts the clock at button-down; the script holds the button for 30 ms. Scrollbar fades, the cursor blink, tooltips and highlight fades don't count. A menu or dialog closing does. A notice that goes away by itself doesn't: Designer's "Export done" text and the pop-up MaterialCraft showed at the bottom right in rounds 2 and 3. Material Maker's progress popup closing counts.

MaterialCraft and Designer used the shared graph with only the three nodes before the outputs set to 8 bit and the rest at 16 bit. Material Maker used the matching ptex with the same inputs at its own precision.

## Times in milliseconds, in round order

| App                   | Job                                       | Round 1 | Round 2 | Round 3 |
| --------------------- | ----------------------------------------- | ------: | ------: | ------: |
| Substance 3D Designer | Open a material graph                     |  2500.3 |  2522.2 |  3515.3 |
| Substance 3D Designer | Change one value and update the color map |   385.8 |   399.3 |   376.4 |
| Substance 3D Designer | Export three 4096-pixel maps              |   550.9 |   548.5 |   551.8 |
| MaterialCraft         | Open a material graph                     |  3863.8 |  3893.3 |  3358.0 |
| MaterialCraft         | Change one value and update the color map |  1434.7 |  1422.2 |  1425.8 |
| MaterialCraft         | Export three 4096-pixel maps              |  1995.7 |  2016.2 |  2013.6 |
| Material Maker        | Open a material graph                     |  2062.9 |  2107.7 |  2091.3 |
| Material Maker        | Change one value and update the color map |   154.4 |   156.5 |   147.0 |
| Material Maker        | Export three 4096-pixel maps              | 10492.1 | 10443.3 | 10447.6 |

Designer scores 83.0 (B), Material Maker 39.6 (D) and MaterialCraft 32.0 (D). Round 1 ran MaterialCraft, Material Maker, Designer; round 2 Material Maker, Designer, MaterialCraft; round 3 Designer, MaterialCraft, Material Maker, the same in every job.

## Limits

- Scripts read each free app's controls through accessibility before timed presses. It could have slowed them, MaterialCraft most. We didn't measure it.
- Material Maker's 2D view draws at the size of its panel, not 4096.
- When it opens the graph, Material Maker shows only its 3D preview. Designer and MaterialCraft also draw the full 4096-pixel picture, so Material Maker's opening time covers less work.
- Designer's watched area is slightly taller than the others'.
- Creative Cloud ran in the background with its window closed, the same for every app.
- No counted run was repeated or invalid. Designer took 3515 ms to open the graph in round 3 and about 2500 ms in the other two. This run was fixed at three rounds.

This replaces the run of December 28, 2026 on the site. The times of the two-app run of December 27 are [still kept](runs.csv).

## MaterialCraft web and Mac app, timed separately

On December 28, 2026 we timed MaterialCraft 0.5.0 for the web, in Chrome 159, against its 0.5.0 Mac app with the same file: three rounds each, taking turns. The other apps weren't in this session, so these times don't change any grade. The web page was 932 pixels tall and the app window 960. The web export makes one zip file, the Mac app three PNGs.

| Job                                 | Web, rounds 1-3 (ms) | Mac app, rounds 1-3 (ms) |
| ----------------------------------- | -------------------- | ------------------------ |
| Open the project                    | 7723, 7693, 7679     | 3959, 3976, 3977         |
| One edit until the preview finishes | 6154, 6121, 6151     | 1451, 1442, 1456         |
| Export the 4096-pixel maps          | 17611, 17640, 17752  | 2093, 2227, 2249         |
