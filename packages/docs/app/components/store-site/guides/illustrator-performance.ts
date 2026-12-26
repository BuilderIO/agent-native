import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustratorTrial: Trial = {
  fullGroup: true,
  summary:
    "VectorCraft opens and saves a big map a little faster than SVG-Edit. Both took only seconds, so you’d notice it mostly if you do this all day. For a simple color change there’s no clear winner. Typical times, VectorCraft against SVG-Edit: 3.5 and 4.6 seconds to open, 1.1 and 1.3 to change the color, 1.7 and 2.3 to save.",
  method:
    "December 24, 2026 · We tested on a Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2 and Chrome 159, taking turns on the same Mac. Both ran in Chrome from a small server on that Mac. VectorCraft 0.25.3, web edition, and SVG-Edit 7.5.0. Five rounds per app, no round thrown out. We timed three separate jobs on a 35 MB map, each on a fresh copy: opening it, turning one island black and saving the map as an SVG. We always clicked visible commands and didn’t time starting the apps. The map is a generated picture of islands, 8,100 × 5,400, with 19,529 irregular patches of 112 points each and four square corner marks. This map has far more detail than a typical logo or icon. The opening time runs from the first menu click through fitting the map to the window, selecting one patch and clearing the selection. We opened the test map, then a different map. Only the final opening of the test map counted. The color time runs from dragging a selection around the island through changing its fill, deselecting, selecting one changed patch and clearing it. The saving time runs from the first click on the save menu through the options to the last change to the file. The two seconds we wait to be sure the file is finished, and reopening it to check the edits, aren’t in the time. The saved copy has the original colors. We also grouped one island on the map. That took under a second in both apps, so it doesn’t count. SVG-Edit’s B is a close call. Leave out one of VectorCraft’s three slower rounds and it drops to a C. We give every job a tenth of a second of leeway. Counted for each click instead, SVG-Edit would get an A (90). SVG-Edit also kept working for 1.5 to 3.3 seconds per job after the picture looked finished. Our clock doesn’t count that, because you can already see the result. If we added it, SVG-Edit would get a D. VectorCraft opened the map in about 2.1 seconds in two rounds and 3.5 seconds in the other three. We don’t know why. Opening in SVG-Edit includes two clicks to fit the drawing to the window. VectorCraft fits it by itself. The letters compare these two apps only.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/drawing-pair/README.md",
  images: [],
  runs: [
    {
      app: "VectorCraft",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [
            3511.585541665554, 2093.467083327472, 3557.4509583488107,
            3532.5801666527987, 2057.1354999914765,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [
            1090.6111666709185, 887.7481250092387, 1054.2628333345056,
            1359.6178750097752, 916.3489583432674,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [
            1650.0216666683555, 1584.4673333466053, 1650.3855000063777,
            1660.8553333207965, 1582.8378333374858,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "SVG-Edit",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [
            4576.094291675836, 4606.697958305478, 4535.81945836544,
            4659.476499997079, 4568.577375002205,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [
            1300.0050416626036, 1267.1821250021458, 1292.1137499958277,
            1317.8987916484475, 1301.0244166702032,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [
            2326.7102916650474, 2266.089708328247, 2316.5492083355784,
            2344.761749997735, 2304.949249997735,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
