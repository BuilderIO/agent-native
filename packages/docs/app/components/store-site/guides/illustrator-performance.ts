import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "Illustrator and VectorCraft opened our detailed map in about 3.5 seconds, roughly a second ahead of SVG-Edit. On a simple logo you may notice less difference.\n\n**Saving an SVG was quick in all three.** VectorCraft finished first, and even the slowest took under 2.5 seconds.";
const method =
  "On December 24, 2026, we timed VectorCraft 0.25.3 (web edition) and SVG-Edit 7.5.0 on a Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2 and Chrome 159. Both ran in Chrome from a small server on the same Mac, taking turns. On December 25, we timed Adobe Illustrator 31.0.1 on another Mac mini of the same model and with the same macOS. Each app did every job five times and the middle time counts. We timed three separate jobs on a 35 MB map, each on a fresh copy: opening it, turning one island black and saving the map as an SVG. We always clicked visible commands and didn’t time starting the apps. The map is a generated picture of islands, 8,100 × 5,400, with 19,529 irregular patches of 112 points each and four square corner marks. This map has far more detail than a typical logo or icon. The opening time runs from the first menu click through fitting the map to the window, selecting one patch and clearing the selection. We opened the test map, then a different map. Only the final opening of the test map counted. The color time runs from dragging a selection around the island through changing its fill, deselecting, selecting one changed patch and clearing it. The saving time runs from the first click on the save menu through the options to the last change to the file. The two seconds we wait to be sure the file is finished, and reopening it to check the edits, aren’t in the time. The saved copy has the original colors. We also grouped one island on the map. That took under a second in all three apps, so it doesn’t count. Opening in SVG-Edit includes two clicks to fit the drawing to the window. VectorCraft fits it by itself. We give full credit to any app within a tenth of a second of the fastest, counting only the extra wait beyond that.";
const limits =
  "Illustrator ran on another Mac of the same model. Making its times 5% faster or slower changes no letter. All three apps kept using the processor between steps after the result was visible. We stopped timing each step when its result appeared. Over a full round, that background work used about 28 to 30 seconds of processor time in Illustrator, 23 to 25 in VectorCraft and 10 to 11 in SVG-Edit. We give every job a tenth of a second of leeway. Counted for each click instead, all three would get an A. VectorCraft opened the map in about 2.1 seconds in two rounds and 3.5 seconds in the other three. We don’t know why. We couldn’t prove that every step had finished changing on screen. With 57 more milliseconds for those steps in only some of the apps, Illustrator or SVG-Edit could reach an A, and neither would drop below a B.";

export const illustratorTrial: Trial = {
  platform: "mac",
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/drawing-pair/README.md",
  images: [],
  runs: [
    {
      app: "Adobe Illustrator",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [
            3517.6875833570957, 3450.6925833821297, 3489.6677499711514,
            3455.6254999637604, 3497.8511250019073,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [
            1585.7792083323002, 1381.7954166531563, 1557.3877084255219,
            1525.0547500550747, 1400.7434166669846,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [
            2282.1514166891575, 2234.0769583284855, 2229.524249970913,
            2184.7147916555405, 2211.453541636467,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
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

export const illustratorPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs on one map, five rounds each · December 24 and 25, 2026",
  evidence: "How we timed it, and every run",
};

export const inkscapeTrial: Trial = {
  platform: "linux",
  graded: true,
  summary:
    "On Linux, changing a color across a detailed map took about 24 seconds in Inkscape and five in VectorCraft. That wait adds up when you try several color schemes.\n\nThis comparison sets only Inkscape’s grade. VectorCraft keeps its Mac grade, and the browser blocked SVG-Edit’s Save As window on Linux.",
  method:
    "On December 26, 2026, we timed Inkscape 1.4.3 and VectorCraft 0.25.3 in its web edition on the same Linux machine with an NVIDIA L4. VectorCraft ran in Chrome for Testing 159.0.8154.112. We alternated which app went first over three rounds and used the middle time for each job. Each app opened a fresh copy of the 35 MB map, saved it as an SVG in its original colors and then changed the island’s 4,562 red patches to black (23.8 seconds in Inkscape and 4.7 in VectorCraft). SVG-Edit opened the map on Linux, but the browser blocked its Save As window. We kept all three Mac grades separate from these times.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/drawing-pair/linux.md",
  images: [],
  runs: [
    {
      app: "Inkscape",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [12535.877933, 13082.205656, 12587.430235],
          rounds: [1, 2, 3],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [23663.779179, 23939.894848, 23756.255984],
          rounds: [1, 2, 3],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [5009.94226, 5006.147716, 4927.591598],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "VectorCraft",
      tasks: [
        {
          task: "Open a 35 MB map with 19,533 shapes",
          ms: [6688.368758, 6605.428688, 6695.673299],
          rounds: [1, 2, 3],
        },
        {
          task: "Turn one island black on a 35 MB map",
          ms: [4770.959037, 4720.574868, 4453.352846],
          rounds: [1, 2, 3],
        },
        {
          task: "Save 19,533 shapes as an editable SVG",
          ms: [2813.677065, 3969.682186, 3527.754658],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
