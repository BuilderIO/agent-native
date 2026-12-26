import type { Trial } from "../store-fieldwork";

const summary =
  "ArmorPaint **finished fastest overall**, opening the sculpted model in 1.7 seconds and baking its 4K shading map in 2.6 seconds. TextureCraft was fastest at exporting the three 4K game textures (2.1 seconds against 2.6 in ArmorPaint and 6.4 in Material Maker), while baking took 5.7 seconds in TextureCraft and 25 in Material Maker.\n\nTextureCraft had an A before ArmorPaint joined, because the score compares each app with the fastest one in each job. We didn’t time Substance 3D Painter because it needs an Adobe sign-in.";
const method =
  "We timed TextureCraft 0.7.4 and Material Maker 1.8 (five alternating rounds each) and ArmorPaint 1.1 (three rounds, timed separately on a second Linux machine of the same type after checking Material Maker on that machine against its earlier medians: 8.46 vs 8.51 s, 25.05 vs 24.94 s, and 6.40 vs 6.40 s, all within 0.7%), all on December 26, 2026. All three ran natively on Ubuntu 24.04 Linux with Vulkan on an NVIDIA L4 GPU (16 virtual CPUs, 62 GB of memory, 23 GB VRAM, driver 595.112.07, 1920x1080 Xorg display, no browser involved), one app open at a time in a fresh process with warm Vulkan shader caches, working on the same self-made 65,536-triangle sculpted sphere with deep flutes and cavities and full single-tile UVs. ArmorPaint 1.1 was our own Release build from its public source at tag 26.11 with Vulkan raytracing enabled and no code changes. Each app’s middle time counts, with a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more. Opening the mesh runs until the 2048-pixel paint viewport draws the sculpted model and settles: ArmorPaint and TextureCraft open the OBJ directly from a fresh launch (including startup), while Material Maker adds the two waits of its New paint project dialog at 2048x2048. Opening ends when the model is drawn and still and you can paint on it. For TextureCraft, we also waited for its shader message to disappear. In three extra check opens, it was already gone by then. Baking runs 64 Vulkan GPU rays per texel at 4096x4096 with no denoising or antialiasing, ending at a verified 8-bit 4096x4096 PNG on disk (ray distance 3.555 world units in TextureCraft and Material Maker, and 3.6 in ArmorPaint via Radius 0.36 because its slider takes two decimal places). In ArmorPaint’s Bake Mesh Maps plug-in, we chose the output folder before clicking Bake in every round, and waited for both the 4K PNG on disk and the dialog to return to idle; TextureCraft’s bake time adds baking to the 3D view plus exporting the 8-bit PNG. Exporting writes three 4096x4096 8-bit sRGB Unreal Engine PBR PNGs (Base Color or Albedo, Normal, and an ORM map with the baked 4K ambient occlusion in Red, roughness in Green and zero Metallic in Blue) until the files stop changing on disk.";
const limits =
  "We tested on Linux with an NVIDIA L4 graphics card, not on macOS or Windows. Substance 3D Painter needs an Adobe sign-in, so it wasn’t in this Linux test. ArmorPaint 1.1 was our own Linux build from public source at tag 26.11 with no code changes, timed separately on a second machine of the same type (three rounds against five for the other two apps). In ArmorPaint’s Bake Mesh Maps plug-in, choosing the output folder before pressing Bake is required for GPU baking, and its Radius slider takes two decimal places (3.6 world units instead of 3.555). Material Maker 1.8’s paint viewport caps at 2048 pixels by default (a 4096-pixel paint project drew a black silhouette), so all three apps opened the mesh for 2048-pixel painting. Material Maker 1.8’s paint project export always writes 128x128 PNGs regardless of project resolution (a bug in its paint export script), so Material Maker exported the same three 4096x4096 8-bit Unreal Engine 5 PBR maps from its material editor wired to the baked 4K ambient occlusion PNG. In all five rounds, our test set off a second export in Material Maker right after the one we timed. We only counted the first, and Material Maker stays D even if that export took twice as long. The ambient occlusion maps differ slightly in brightness because the apps calculate and save them differently (ArmorPaint mean 202.8, TextureCraft mean 208.2, Material Maker mean 230.0), and the apps pad map edges and offset rays from the surface differently. This test covers one 65,536-triangle single-tile mesh and one ambient occlusion bake; multi-UDIM props, curvature or thickness bakes, and heavy layer stacks may give different results.";

export const substance3dPainterTrial: Trial = {
  fullGroup: true,
  platform: "linux",
  ownSession: ["ArmorPaint"],
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/texturecraft-material-maker/README.md",
  gradeNotes: {
    "Substance 3D Painter":
      "We haven’t timed Substance 3D Painter. It needs an Adobe sign-in, so it wasn’t in our Linux test.",
    ArmorPaint:
      "We built ArmorPaint 1.1 ourselves from its public source at tag 26.11 with no code changes and timed three rounds natively on Linux (NVIDIA L4 Vulkan) on a second machine of the same type (verified within 0.7% on Material Maker). Opening includes launching the app; for GPU baking we chose the output folder before clicking Bake and set Radius to 0.36 (3.6 world units).",
    TextureCraft:
      "We timed TextureCraft 0.7.4 natively on Linux using Vulkan on the NVIDIA L4. Opening includes launching the app; baking includes exporting the 8-bit 4096-pixel ambient occlusion PNG.",
    "Material Maker":
      "We timed Material Maker 1.8 natively on Linux using Vulkan on the NVIDIA L4. Its 4K three-map Unreal export ran from its material editor wired to the baked 4K ambient occlusion map, because its paint project export is stuck at 128x128.",
  },
  images: [],
  runs: [
    {
      app: "ArmorPaint",
      tasks: [
        {
          task: "Open a 65,536-triangle sculpted mesh for 2K painting",
          ms: [1668.5, 1605.5, 1697.1],
          rounds: [1, 2, 3],
        },
        {
          task: "Bake a 4096-pixel 64-ray GPU ambient occlusion map to 8-bit PNG",
          ms: [2540.8, 2552.6, 2555.2],
          rounds: [1, 2, 3],
        },
        {
          task: "Export three 4096-pixel 8-bit Unreal Engine PBR maps",
          ms: [2630.7, 2627, 2628.3],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "TextureCraft",
      tasks: [
        {
          task: "Open a 65,536-triangle sculpted mesh for 2K painting",
          ms: [2374.7, 2628, 2600.1, 2595.5, 2605.5],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Bake a 4096-pixel 64-ray GPU ambient occlusion map to 8-bit PNG",
          ms: [5652, 5675, 6470.1, 5688.1, 5721.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export three 4096-pixel 8-bit Unreal Engine PBR maps",
          ms: [2093, 2102.2, 2096.7, 2096.1, 2097.1],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Material Maker",
      tasks: [
        {
          task: "Open a 65,536-triangle sculpted mesh for 2K painting",
          ms: [8648.1, 7647.1, 8660.7, 8494.1, 8511],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Bake a 4096-pixel 64-ray GPU ambient occlusion map to 8-bit PNG",
          ms: [24751.9, 24948.4, 24849.7, 24943.8, 24952.5],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export three 4096-pixel 8-bit Unreal Engine PBR maps",
          ms: [6404.8, 6496.5, 6396.3, 6394.7, 6494.2],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

export const substance3dPainterPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three 3D mesh, 4K GPU bake and 4K PBR export jobs on Linux (NVIDIA L4), five rounds for TextureCraft and Material Maker and three for ArmorPaint · December 26, 2026",
  evidence: "How we timed it, and every run",
};
