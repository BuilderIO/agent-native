import type { Trial } from "../store-fieldwork";

const summary =
  "**Material Maker responds far faster than MaterialCraft’s web version** when you change one value at a time, especially when adjusting levels.\n\nMaterial Maker also opens projects and exports finished textures faster. Substance 3D Designer isn’t included here, and results can differ on other graphs.";
const method =
  "We timed Material Maker 1.8 (native Linux build using Vulkan on the NVIDIA L4) and MaterialCraft web 0.5.0 (in Chrome for Testing 159.0.8154.112 with hardware OpenGL via --use-angle=gl on the same NVIDIA L4) on December 26, 2026, on the same Ubuntu 24.04 Linux machine (16 virtual CPUs, 64 GB of memory, NVIDIA L4 GPU). Both apps ran the same self-made graph built from two 4096x4096 8-bit PNG bitmaps through Levels/Tones and a Multiply blend to produce BaseColour, Height and Roughness maps. MaterialCraft computes internally at 16 bits per channel on one CPU thread in WebAssembly and exports 8-bit Raw PNGs inside one uncompressed ZIP file; Material Maker renders node graphs on the GPU in 16-bit floating point per channel (rgba16f) by default and exports three separate 8-bit PNG files. Each app ran all three jobs five times in alternating order, one app open at a time in a fresh process, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more. Opening runs from confirming the project file until the 512-pixel preview finishes drawing and stops changing for two seconds. Changing one Levels bound sets the color input’s Red output maximum from 0.90 to 0.00 at 2048-pixel preview until the preview settles on the recolored result for two seconds. Exporting runs from clicking Export/Open until the output files stop changing for two seconds, in a fresh session with no prior export.";
const limits =
  "We tested on Linux with an NVIDIA L4 graphics card, not on macOS or Windows. This Linux test compares Material Maker with the MaterialCraft web edition that Get installs. On a Mac we also compared the two editions of MaterialCraft 0.5.0 over three alternating rounds with the same project. Opening took 7.7 seconds on the web and 4.0 in the Mac app, editing 6.2 and 1.5, and exporting 17.6 and 2.2. This test covers one bitmap-based Levels and Multiply graph; procedural noises, FX-Maps and larger multi-graph projects may give different results.";

export const linuxMaterialTrial: Trial = {
  graded: true,
  apart: true,
  platform: "linux",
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
          ms: [3856.5, 3855.6, 3836.7, 3837.6, 3875.3],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change one Levels output bound at 2048 px preview",
          ms: [35.2, 36, 55.7, 36.8, 55.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export three 4096-pixel maps as 8-bit PNG",
          ms: [25393.6, 25606.3, 25277.9, 25282.8, 25495.7],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "MaterialCraft",
      tasks: [
        {
          task: "Open a 4096-pixel material graph (512 px preview)",
          ms: [6516.6, 6495.2, 6617.1, 6536.2, 6496],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change one Levels output bound at 2048 px preview",
          ms: [8716.1, 8695.4, 8676.6, 8696.1, 8675.5],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export three 4096-pixel maps as 8-bit PNG",
          ms: [37720.1, 37869.2, 37697.4, 37773.5, 37780.3],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

const macSummary =
  "**Material Maker opened the graph and showed a change soonest on a Mac.** Designer saved the three maps soonest, ahead of MaterialCraft, with Material Maker far behind.\n\nThe D beside Designer is for the MaterialCraft Mac app. Get installs the slower web edition, which also earned a D against Material Maker.";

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
