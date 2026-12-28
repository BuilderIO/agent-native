import type { Trial } from "../store-fieldwork";

const summary =
  "**Material Maker feels much snappier when tweaking a material** one change at a time. Adjusting levels updates almost instantly there, while MaterialCraft can pause for nearly nine seconds.\n\nMaterial Maker also opens projects and exports finished textures faster. Substance 3D Designer isn’t included here, and results can differ on other graphs.";
const method =
  "We timed Material Maker 1.8 (native Linux build using Vulkan on the NVIDIA L4) and MaterialCraft web 0.5.0 (in Chrome for Testing 159.0.8154.112 with hardware OpenGL via --use-angle=gl on the same NVIDIA L4) on December 26, 2026, on the same Ubuntu 24.04 Linux machine (16 virtual CPUs, 64 GB of memory, NVIDIA L4 GPU). Both apps ran the same self-made graph built from two 4096x4096 8-bit PNG bitmaps through Levels/Tones and a Multiply blend to produce BaseColour, Height and Roughness maps. MaterialCraft computes internally at 16 bits per channel on one CPU thread in WebAssembly and exports 8-bit Raw PNGs inside one uncompressed ZIP file; Material Maker renders node graphs on the GPU in 16-bit floating point per channel (rgba16f) by default and exports three separate 8-bit PNG files. Each app ran all three jobs five times in alternating order, one app open at a time in a fresh process, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more. Opening runs from confirming the project file until the 512-pixel preview finishes drawing and stops changing for two seconds. Changing one Levels bound sets the color input’s Red output maximum from 0.90 to 0.00 at 2048-pixel preview until the preview settles on the recolored result for two seconds. Exporting runs from clicking Export/Open until the output files stop changing for two seconds, in a fresh session with no prior export.";
const limits =
  "We tested on Linux with an NVIDIA L4 graphics card, not on macOS or Windows. This separate Linux test compares Material Maker with MaterialCraft. This test covers one bitmap-based Levels and Multiply graph; procedural noises, FX-Maps and larger multi-graph projects may give different results.";

export const linuxMaterialTrial: Trial = {
  apart: true,
  graded: true,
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
  "**Designer finished all three jobs sooner.** After we changed one value, the color map updated in about half a second in Designer and a second and a half in MaterialCraft.";

export const substance3dDesignerPerformance = {
  summary: macSummary,
  method:
    "We ran Substance 3D Designer 16.1.2 and MaterialCraft 0.5.0 on one M4 Mac with 16 GB of memory and macOS 26.6.2 on December 27, 2026. Both worked at 4,096 × 4,096 pixels. We alternated which app went first over three rounds and used the middle time for each job. We timed the edit from the key that applied the number until the final color map updated. That was Return in Designer and the digit itself in MaterialCraft.",
  limits:
    "MaterialCraft starts with a 512-pixel preview. We raised it to match Designer, so MaterialCraft may feel quicker at its default setting. We left out earlier runs with different resolutions. Material Maker’s grade comes from a separate Linux test against MaterialCraft.",
  scope: "Three rounds on one Mac at 4,096 × 4,096 pixels · December 27, 2026",
  evidence: "How we timed it, and every run",
};
export const substance3dDesignerTrial: Trial = {
  separateGradeSources: {
    shared: "MaterialCraft",
    other: "Substance 3D Designer",
    extra: "Material Maker",
    sentence:
      "Designer and MaterialCraft’s speed grades compare the two on a Mac. Material Maker’s grade compares it with MaterialCraft on Linux, so you can’t compare its grade directly with Designer’s.",
  },
  graded: true,
  fullGroup: true,
  platform: "mac",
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
          ms: [2758, 2926, 2860],
          rounds: [1, 2, 3],
        },
        {
          task: "Change one value and update the color map",
          ms: [518, 462, 483],
          rounds: [1, 2, 3],
        },
        {
          task: "Export three 4096-pixel maps",
          ms: [1962, 1933, 1950],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "MaterialCraft",
      tasks: [
        {
          task: "Open a material graph",
          ms: [3941, 3941, 3892],
          rounds: [1, 2, 3],
        },
        {
          task: "Change one value and update the color map",
          ms: [1468, 1534, 1505],
          rounds: [1, 2, 3],
        },
        {
          task: "Export three 4096-pixel maps",
          ms: [2795, 2723, 2695],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
