import type { Trial } from "../store-fieldwork";

const summary =
  "**Material Maker updated the preview sooner.** On this material, you could see a Levels or blend change in under a second. MaterialCraft’s web edition took several seconds each time. Material Maker also opened and exported the material faster.\n\nWe didn’t time Designer in this test. Other materials may give different results.";
const method =
  "We ran a new test on December 30, 2026 on one Mac mini with an M1 chip, 16 GB of memory and macOS 26.7.1: Material Maker 1.8 (Mac app) and MaterialCraft web 0.5.0, the edition Get installs, in Google Chrome 159.0.8154.113. Both ran the same self-made graph built from two 4096x4096 8-bit PNG pictures through Levels and a Multiply blend to color, height and roughness maps. Both drew with the M1 graphics chip. MaterialCraft calculates its graph on one processor thread; Material Maker calculates on the graphics chip. Each app ran four jobs five times, taking turns to go first, one app open at a time in a fresh process, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more. Opening runs from clicking Open in the file window until the 512-pixel preview is finished. Changing one Levels bound sets the color picture’s red output maximum from 0.90 to 0.00 at a 2048-pixel preview. Its clock starts at the key press in MaterialCraft and at the first movement of a drag in Material Maker. Changing the blend mode switches Multiply to Screen at a 2048-pixel preview. Both changes run until the last change on screen. Exporting runs from the final click until all three 4096-pixel files are complete, with no earlier export in that session.";
const limits =
  "We tested on a Mac mini with an M1 chip, not on Linux or Windows. This test compares Material Maker with the MaterialCraft web edition that Get installs. When it opens the graph, Material Maker draws only its 3D preview; MaterialCraft also draws the flat picture. For the export, Material Maker’s document was already set to 4096 pixels while MaterialCraft showed a 512-pixel preview, as each app opens it. On another Mac we also compared the two editions of MaterialCraft 0.5.0 over three alternating rounds with the same project. Opening took 7.7 seconds on the web and 4.0 in the Mac app, editing 6.2 and 1.5, and exporting 17.6 and 2.2. This test covers one graph built from pictures; noise patterns, FX-Maps and larger projects may give different results.";

export const webMaterialTrial: Trial = {
  graded: true,
  apart: true,
  platform: "mac",
  fullGroup: true,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/materialcraft-material-maker/README.md",

  images: [],
  runs: [
    {
      app: "Material Maker",
      tasks: [
        {
          task: "Open a 4096-pixel material graph (512 px preview)",
          ms: [2251, 2237, 2235, 2298, 2291],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change one Levels output bound at 2048 px preview",
          ms: [122, 119, 134, 133, 120],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change the Blend mode from Multiply to Screen at 2048 px preview",
          ms: [505, 515, 511, 512, 506],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export three 4096-pixel maps as 8-bit PNG",
          ms: [14941, 14924, 14955, 15013, 14995],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "MaterialCraft",
      tasks: [
        {
          task: "Open a 4096-pixel material graph (512 px preview)",
          ms: [3363, 3354, 3371, 3352, 3370],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change one Levels output bound at 2048 px preview",
          ms: [3890, 3891, 3910, 3907, 3890],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change the Blend mode from Multiply to Screen at 2048 px preview",
          ms: [3870, 3841, 3841, 3857, 3874],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export three 4096-pixel maps as 8-bit PNG",
          ms: [19132, 19129, 19115, 19117, 19131],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

const macSummary =
  "**Material Maker showed edits fastest** on this material, but it took the longest to export. Designer finished the export first, followed by MaterialCraft. Material Maker also opened first, though it only drew the 3D preview while the others drew the flat image too.\n\nThe D beside Designer is for the MaterialCraft Mac app. The version you install here is the slower web edition, which also earned a D against Material Maker.";

export const substance3dDesignerPerformance = {
  summary: macSummary,
  method:
    "We ran Substance 3D Designer 16.1.2, MaterialCraft’s Mac app (0.5.0) and Material Maker 1.8 on one Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2 on December 30, 2026. All three built the same graph and exported the color, height and roughness maps at 4,096 × 4,096 pixels as 8-bit PNG files. We rotated which app went first over three rounds and used the middle time for each job. One screen recorder timed all three. Opening ran from pressing Open to the last change on screen. The edit ran from applying the new value to the finished color map. The value was changed with a key press in MaterialCraft (the digit 0) and in Designer (Return, after typing 0), and with a drag in Material Maker. The clock started at that key press or the first movement of the drag. Exporting ran from pressing Export to the last file write or the last screen change, whichever came later. Notices that go away by themselves didn’t count: Designer’s “Export done” text and MaterialCraft’s pop-up at the bottom right.",
  limits:
    "Before timed presses, a script read the two free apps’ controls, which may have slowed them, MaterialCraft most. MaterialCraft and Designer used a copy of the graph with three nodes set to 8 bit. Material Maker used a matching graph at its own precision, and its 2D view draws at the size of its panel. When it opens the graph, Material Maker shows only its 3D preview. Designer and MaterialCraft also draw the full 4096-pixel picture, so Material Maker’s opening time covers less work. This is one bitmap graph, so others may give different results.",
  scope: "Three rounds on one Mac at 4,096 × 4,096 pixels · December 30, 2026",
  evidence: "How we timed it, and every run",
};
export const substance3dDesignerTrial: Trial = {
  graded: true,
  fullGroup: true,
  platform: "mac",
  timedAs: { MaterialCraft: "MaterialCraft Mac app" },
  noSeparateNote: true,
  summary: substance3dDesignerPerformance.summary,
  scope: substance3dDesignerPerformance.scope,
  method:
    substance3dDesignerPerformance.method +
    " " +
    substance3dDesignerPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/designer-materialcraft/README.md",
  images: [],
  runs: [
    {
      app: "Substance 3D Designer",
      tasks: [
        {
          task: "Open a material graph",
          ms: [2500.3, 2522.2, 3515.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Change one value and update the color map",
          ms: [385.8, 399.3, 376.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Export three 4096-pixel maps",
          ms: [550.9, 548.5, 551.8],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "MaterialCraft Mac app",
      tasks: [
        {
          task: "Open a material graph",
          ms: [3863.8, 3893.3, 3358],
          rounds: [1, 2, 3],
        },
        {
          task: "Change one value and update the color map",
          ms: [1434.7, 1422.2, 1425.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Export three 4096-pixel maps",
          ms: [1995.7, 2016.2, 2013.6],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Material Maker",
      tasks: [
        {
          task: "Open a material graph",
          ms: [2062.9, 2107.7, 2091.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Change one value and update the color map",
          ms: [154.4, 156.5, 147],
          rounds: [1, 2, 3],
        },
        {
          task: "Export three 4096-pixel maps",
          ms: [10492.1, 10443.3, 10447.6],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
