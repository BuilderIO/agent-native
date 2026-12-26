import type { Trial } from "../store-fieldwork";

const summary =
  "TextureCraft was faster on all three jobs on Linux with an NVIDIA L4 graphics card. Opening a 65,536-triangle sculpted mesh for 2K painting took 2.6 seconds in TextureCraft and 8.5 seconds in Material Maker. Baking a 4096-pixel 64-ray GPU ambient occlusion map to 8-bit PNG took 5.7 seconds in TextureCraft and 24.9 seconds in Material Maker. Exporting three 4096-pixel 8-bit Unreal Engine PBR maps took 2.1 seconds in TextureCraft and 6.4 seconds in Material Maker. On our Linux test machine, ArmorPaint saved a solid black shading map from our 4K test, so we couldn’t compare its speed. Substance 3D Painter needs an Adobe sign-in, so it wasn’t in this Linux test.";
const method =
  "We timed TextureCraft 0.7.4 and Material Maker 1.8 (both native Linux builds using Vulkan on the NVIDIA L4, with no browser involved) on December 26, 2026, on the same Ubuntu 24.04 Linux machine (16 virtual CPUs, 62 GB of memory, NVIDIA L4 GPU with 23 GB VRAM, 1920x1080 Xorg display). Both apps worked on the same self-made 65,536-triangle sculpted sphere with deep flutes and cavities and full single-tile UVs. Each app ran all three jobs five times in alternating order, one app open at a time in a fresh process with warm Vulkan shader caches, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more. Opening the mesh runs until the 2048-pixel paint viewport draws the sculpted model and settles: TextureCraft opens the OBJ directly from a fresh launch (including startup), while Material Maker adds the two waits of its New paint project dialog at 2048x2048. Baking runs 64 Vulkan GPU rays per texel at 4096x4096 with ray distance 3.555 world units (the mesh’s full bounding-box diagonal) and no denoising or antialiasing, ending at a verified 8-bit 4096x4096 PNG on disk (TextureCraft’s time adds baking to the shaded 3D view plus exporting the 8-bit PNG). Exporting writes three 4096x4096 8-bit sRGB Unreal Engine PBR PNGs (Base Color or Albedo, Normal, and an ORM map with the baked 4K ambient occlusion in Red, mid-roughness in Green and zero Metallic in Blue) until the files stop changing on disk.";
const limits =
  "We tested on Linux with an NVIDIA L4 graphics card, not on macOS or Windows. Substance 3D Painter needs an Adobe sign-in, so it wasn’t in this Linux test. We built ArmorPaint 1.1 ourselves from its public source at tag 26.11 with Vulkan raytracing enabled; on our Linux test machine, ArmorPaint saved a solid black shading map from our 4K test (both at 64 rays and at its default 1,024 rays), so we couldn’t compare its speed. Material Maker 1.8’s paint viewport caps at 2048 pixels by default (a 4096-pixel paint project drew a black silhouette), so both apps opened the mesh for 2048-pixel painting. Material Maker 1.8’s paint project export always writes 128x128 PNGs regardless of project resolution (a bug in its paint export script), so Material Maker exported the same three 4096x4096 8-bit Unreal Engine 5 PBR maps from its material editor wired to the baked 4K ambient occlusion PNG. In all five rounds, our test set off a second export in Material Maker right after the one we timed. We only counted the first, and Material Maker stays D even if that export took twice as long. The two ambient occlusion maps look different in brightness because the apps calculate and save them differently: TextureCraft counts full ray hits and saves a linear 8-bit grayscale PNG, while Material Maker weights hits by surface angle and saves a brighter 8-bit sRGB PNG. The apps also pad map edges differently (32 pixels in TextureCraft, 1,024 in Material Maker, though the mesh covers the full UV square) and offset rays from the surface differently (TextureCraft’s own offset against 0.005 in Material Maker). This test covers one 65,536-triangle single-tile mesh and one ambient occlusion bake; multi-UDIM props, curvature or thickness bakes, and heavy layer stacks may give different results.";

export const substance3dPainterTrial: Trial = {
  fullGroup: true,
  platform: "linux",
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/texturecraft-material-maker/README.md",
  gradeNotes: {
    "Substance 3D Painter":
      "We haven’t timed Substance 3D Painter. It needs an Adobe sign-in, so it wasn’t in our Linux test.",
    ArmorPaint:
      "We built ArmorPaint 1.1 ourselves from its public source at tag 26.11. On our Linux test machine, ArmorPaint saved a solid black shading map from our 4K test, so we couldn’t compare its speed.",
    TextureCraft:
      "We timed TextureCraft 0.7.4 natively on Linux using Vulkan on the NVIDIA L4. Opening includes launching the app; baking includes exporting the 8-bit 4096-pixel ambient occlusion PNG.",
    "Material Maker":
      "We timed Material Maker 1.8 natively on Linux using Vulkan on the NVIDIA L4. Its 4K three-map Unreal export ran from its material editor wired to the baked 4K ambient occlusion map, because its paint project export is stuck at 128x128.",
  },
  images: [],
  runs: [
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
    "Median times for three 3D mesh, 4K GPU bake and 4K PBR export jobs on Linux (NVIDIA L4), five rounds each · December 26, 2026",
  evidence: "How we timed it, and every run",
};
