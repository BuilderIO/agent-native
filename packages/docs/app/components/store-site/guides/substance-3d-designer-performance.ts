import type { Trial } from "../store-fieldwork";

const summary =
  "Material Maker was faster on all three jobs on Linux with an NVIDIA L4 graphics card. Opening our 4096-pixel material graph to a 512-pixel preview took 3.9 seconds in Material Maker and 6.5 seconds in MaterialCraft. Changing one Levels bound at 2048 pixels took 0.04 seconds in Material Maker on the GPU, against 8.7 seconds in MaterialCraft, which calculates materials on one processor thread in WebAssembly. Exporting three 4096-pixel maps took 25.4 seconds in Material Maker and 37.8 seconds in MaterialCraft. Substance 3D Designer needs an Adobe sign-in, so it wasn’t in this Linux test.";
const method =
  "We timed Material Maker 1.8 (native Linux build using Vulkan on the NVIDIA L4) and MaterialCraft web 0.5.0 (in Chrome for Testing 159.0.8154.112 with hardware OpenGL via --use-angle=gl on the same NVIDIA L4) on December 26, 2026, on the same Ubuntu 24.04 Linux machine (16 virtual CPUs, 64 GB of memory, NVIDIA L4 GPU). Both apps ran the same self-made graph built from two 4096x4096 8-bit PNG bitmaps through Levels/Tones and a Multiply blend to produce BaseColour, Height and Roughness maps. MaterialCraft computes internally at 16 bits per channel on one CPU thread in WebAssembly and exports 8-bit Raw PNGs inside one uncompressed ZIP file; Material Maker renders node graphs on the GPU in 16-bit floating point per channel (rgba16f) by default and exports three separate 8-bit PNG files. Each app ran all three jobs five times in alternating order, one app open at a time in a fresh process, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more. Opening runs from confirming the project file until the 512-pixel preview finishes drawing and stops changing for two seconds. Changing one Levels bound sets the color input’s Red output maximum from 0.90 to 0.00 at 2048-pixel preview until the preview settles on the recolored result for two seconds. Exporting runs from clicking Export/Open until the output files stop changing for two seconds, in a fresh session with no prior export.";
const limits =
  "We tested on Linux with an NVIDIA L4 graphics card, not on macOS or Windows. Substance 3D Designer needs an Adobe sign-in, so it wasn’t in this Linux test. Our pre-test rule extended from three to five rounds because Material Maker’s GPU Levels edit ranged from 35.2 to 55.7 milliseconds across rounds, a 20.5-millisecond spread equal to one 50 fps recording frame (58.2%, well under 100 ms); all other jobs stayed within 1.9% across all five rounds. We judged all 30 counted end pictures ourselves before opening any times, and checked every 4096x4096 exported map pixel by pixel against our own script: every 4096x4096 map matched our script’s rounded 8-bit calculation within 1 level of 255 across all 150,994,944 RGB channels in every round (against the unrounded floating-point calculation, the largest difference was 0.503 levels in MaterialCraft and 1.24 levels in Material Maker). We stopped one start of round 3 during its second job for a reason unrelated to either app, then ran the whole round again. Leaving out any single round gives Material Maker A (100 to 100) and MaterialCraft D (18.6 to 19.0); shifting the two picture-timed jobs by 17 or 57 milliseconds gives MaterialCraft 16.7 to 21.0, still D, with Material Maker fastest on all three jobs. This test covers one bitmap-based Levels and Multiply graph; procedural noises, FX-Maps and larger multi-graph projects may give different results.";

export const substance3dDesignerTrial: Trial = {
  fullGroup: true,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/materialcraft-material-maker/README.md",
  gradeNotes: {
    "Substance 3D Designer":
      "We haven’t timed Substance 3D Designer. It needs an Adobe sign-in, so it wasn’t in our Linux test.",
    MaterialCraft:
      "We timed MaterialCraft web 0.5.0 on Linux with an NVIDIA L4 in Chrome for Testing 159.0.8154.112 (--use-angle=gl). It computes materials in 16 bits per channel on one CPU thread and exports one ZIP file.",
    "Material Maker":
      "We timed Material Maker 1.8 natively on Linux using Vulkan on the NVIDIA L4. It renders graphs on the GPU in 16-bit float (rgba16f) by default and exports three separate PNG files.",
  },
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

export const substance3dDesignerPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three 4096-pixel material jobs on Linux (NVIDIA L4), five rounds each · December 26, 2026",
  evidence: "How we timed it, and every run",
};
