import type { Trial } from "../store-fieldwork";

const linuxSummary =
  "**ArmorPaint feels fastest overall**, especially when opening a detailed model and baking a 4K map. TextureCraft exports finished 4K game textures slightly quicker, while Material Maker lags far behind on baking.\n\nSpeed can differ on heavier multi-tile projects.";
const linuxMethod =
  "We timed TextureCraft 0.7.4 and Material Maker 1.8 (five alternating rounds each) and ArmorPaint 1.1 (three rounds, timed separately on a second Linux machine of the same type after checking Material Maker on that machine against its earlier medians: 8.46 vs 8.51 s, 25.05 vs 24.94 s, and 6.40 vs 6.40 s, all within 0.7%), all on December 26, 2026. All three ran natively on Ubuntu 24.04 Linux with Vulkan on an NVIDIA L4 GPU (16 virtual CPUs, 62 GB of memory, 23 GB VRAM, driver 595.112.07, 1920x1080 Xorg display, no browser involved), one app open at a time in a fresh process with warm Vulkan shader caches, working on the same self-made 65,536-triangle sculpted sphere with deep flutes and cavities and full single-tile UVs. ArmorPaint 1.1 was our own Release build from its public source at tag 26.11 with Vulkan raytracing enabled and no code changes. Each app’s middle time counts, with a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more. Opening the mesh runs until the 2048-pixel paint viewport draws the sculpted model and settles: ArmorPaint and TextureCraft open the OBJ directly from a fresh launch (including startup), while Material Maker adds the two waits of its New paint project dialog at 2048x2048. Opening ends when the model is drawn and still and you can paint on it. For TextureCraft, we also waited for its shader message to disappear. In three extra check opens, it was already gone by then. Baking runs 64 Vulkan GPU rays per texel at 4096x4096 with no denoising or antialiasing, ending at a verified 8-bit 4096x4096 PNG on disk (ray distance 3.555 world units in TextureCraft and Material Maker, and 3.6 in ArmorPaint via Radius 0.36 because its slider takes two decimal places). In ArmorPaint’s Bake Mesh Maps plug-in, we chose the output folder before clicking Bake in every round, and waited for both the 4K PNG on disk and the dialog to return to idle; TextureCraft’s bake time adds baking to the 3D view plus exporting the 8-bit PNG. Exporting writes three 4096x4096 8-bit sRGB Unreal Engine PBR PNGs (Base Color or Albedo, Normal, and an ORM map with the baked 4K ambient occlusion in Red, roughness in Green and zero Metallic in Blue) until the files stop changing on disk.";
const linuxLimits =
  "The grades come from Linux with an NVIDIA L4 graphics card, not from macOS or Windows. Substance 3D Painter needs an Adobe sign-in, so it wasn’t in this Linux test. ArmorPaint 1.1 was our own Linux build from public source at tag 26.11 with no code changes, timed separately on a second machine of the same type (three rounds against five for the other two apps). In ArmorPaint’s Bake Mesh Maps plug-in, choosing the output folder before pressing Bake is required for GPU baking, and its Radius slider takes two decimal places (3.6 world units instead of 3.555). Material Maker 1.8’s paint viewport caps at 2048 pixels by default (a 4096-pixel paint project drew a black silhouette), so all three apps opened the mesh for 2048-pixel painting. Material Maker 1.8’s paint project export always writes 128x128 PNGs regardless of project resolution (a bug in its paint export script), so Material Maker exported the same three 4096x4096 8-bit Unreal Engine 5 PBR maps from its material editor wired to the baked 4K ambient occlusion PNG. In all five rounds, our test set off a second export in Material Maker right after the one we timed. We only counted the first, and Material Maker stays D even if that export took twice as long. The ambient occlusion maps differ slightly in brightness because the apps calculate and save them differently (ArmorPaint mean 202.8, TextureCraft mean 208.2, Material Maker mean 230.0), and the apps pad map edges and offset rays from the surface differently. This test covers one 65,536-triangle single-tile mesh and one ambient occlusion bake; multi-UDIM props, curvature or thickness bakes, and heavy layer stacks may give different results. The Linux times came from two identical machines, and we kept no screen recordings of them. On an M4 Mac (macOS 26.6.2) and an M1 Mac (macOS 26.7.1), Material Maker 1.8 opened the test model but quit during the 4,096-pixel ambient occlusion bake at default settings, so it wrote no ambient occlusion map. We also timed ArmorPaint, built from tag 26.11, and TextureCraft 0.7.4 on an M4 Mac with macOS 26.6.2 on December 30, 2026, with matched bake settings. These times aren’t graded. The middle of three times for opening, baking and exporting was 0.56, 1.99 and 1.06 seconds in ArmorPaint, and 1.27, 9.98 and 0.64 seconds in TextureCraft.";

export const substance3dPainterLinuxTrial: Trial = {
  retiming: "painting",
  apart: true,
  graded: true,
  fullGroup: true,
  platform: "linux",
  metric: "TextureCraft, ArmorPaint and Material Maker on Linux",
  scope:
    "Median times for three 3D mesh, 4K GPU bake and 4K PBR export jobs on Linux (NVIDIA L4), five rounds for TextureCraft and Material Maker and three for ArmorPaint · December 26, 2026",
  ownSession: ["ArmorPaint"],
  summary: linuxSummary,
  method: linuxMethod + " " + linuxLimits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/texturecraft-material-maker/README.md",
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
      app: "TextureCraft (Linux)",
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

const macSummary =
  "**TextureCraft created a project and baked its maps sooner than Substance 3D Painter** on a Mac, where Painter bakes on the processor. Painter exported the textures much sooner.\n\nThe B beside Painter is for the TextureCraft Mac app. Get installs the slower web edition, which earned a D against the Mac app.";

export const substance3dPainterPerformance = {
  summary: macSummary,
  method:
    "We ran the Mac apps of Substance 3D Painter 12.2.1 and TextureCraft 0.7.4 on one Mac mini with an Apple M4 chip, 16 GB of memory and macOS 26.6.2, on December 30, 2026. Our test sphere has a low-detail model with 12,288 faces and a high-detail one with 589,824. The jobs were creating a project at 4,096 pixels from the low-detail model with three texture sets, baking the normal, ambient occlusion and curvature maps of the sphere as one texture set at 4,096 pixels without anti-aliasing, and exporting 18 PNG files at 4,096 pixels and 8 bits. The bake used 64 ambient occlusion rays. We closed and reopened each app before every run, with only that app open apart from Adobe Creative Cloud, which ran in the background with its window closed. Each clock starts at the press that starts the job and stops when the result is complete and readable on screen. The bake ends when all three maps are finished and visible, and the export when the last file is written or its result is complete on screen, whichever is later. Notices that go away by themselves, success messages and faint changes of 8 or less out of 255 in any pixel didn’t count. One such change is a redraw of Painter’s window about a second after each export. With it, Painter’s export would take about 2.57 seconds instead of 1.55. We alternated which app went first and used the middle time of three rounds. One Painter export, from the first round, was timed about 22 minutes after the rest of its round. Each app gets a tenth of a second per job without a deduction.",
  limits:
    "Painter baked on the processor, because it doesn’t offer baking on the graphics chip of this Mac. TextureCraft baked on the graphics chip. TextureCraft’s 18 files were 26% larger in total, because it also fills the empty parts of some maps. ArmorPaint and Material Maker were timed on Linux, Painter and TextureCraft on a Mac.",
  scope:
    "Median times for three jobs on one Mac with an M4 chip · December 30, 2026",
  evidence: "How we timed it, and every run",
};

const macCreate = "Create a project from a 3D model";
const macBake = "Bake the model’s maps";
const macExport = "Export 18 texture files";

export const substance3dPainterTrial: Trial = {
  graded: true,
  fullGroup: true,
  platform: "mac",
  noSeparateNote: true,
  timedAs: { TextureCraft: "TextureCraft Mac app" },
  metric: "Substance 3D Painter and TextureCraft on a Mac",
  scope: substance3dPainterPerformance.scope,
  summary: substance3dPainterPerformance.summary,
  method:
    substance3dPainterPerformance.method +
    " " +
    substance3dPainterPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/painter-texturecraft/README.md",
  images: [],
  runs: [
    {
      app: "Substance 3D Painter",
      tasks: [
        {
          task: macCreate,
          ms: [1126.9, 1127.7, 1128],
          rounds: [1, 2, 3],
        },
        { task: macBake, ms: [36445.7, 36361.4, 36444.5], rounds: [1, 2, 3] },
        {
          task: macExport,
          ms: [1539.9, 1560.1, 1549.5],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "TextureCraft Mac app",
      tasks: [
        { task: macCreate, ms: [489.8, 489.3, 500.8], rounds: [1, 2, 3] },
        { task: macBake, ms: [22660.2, 22801.3, 22645.7], rounds: [1, 2, 3] },
        {
          task: macExport,
          ms: [3407.8, 3404.9, 3421.4],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

const webSummary =
  "**The Mac app baked the maps far sooner than TextureCraft in a browser.** It also imported the model and exported the images faster. Painter wasn’t in this comparison.";

export const textureWebTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  scope: "Three rounds on one Mac · December 28, 2026",
  summary: webSummary,
  method:
    "Get installs TextureCraft 0.7.3 for the web. We compared it with the maker’s Mac app 0.7.4 in three alternating rounds on one Mac with an M4 chip and 16 GB of memory. Chrome used the graphics chip. The middle time for baking was about 11 minutes on the web and 23 seconds in the app. Exporting 18 images took about 26 seconds and 3.5 seconds respectively, and importing took 5.3 and 0.5 seconds. The web page froze while baking, so we used a stopwatch until Bake finished appeared. The Mac time includes returning to painting mode. Web export times are approximate. We used the visible finish before a late redraw. The recorder flagged one run because the button changed color before the click.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/painter-texturecraft/README.md#web-and-mac-editions",
  images: [],
  runs: [
    {
      app: "TextureCraft",
      tasks: [
        { task: macCreate, ms: [5303, 5302, 5244], rounds: [4, 5, 6] },
        { task: macBake, ms: [679925, 684247, 682267], rounds: [1, 2, 3] },
        { task: macExport, ms: [25512, 25551, 25606], rounds: [4, 5, 6] },
      ],
    },
    {
      app: "TextureCraft Mac app",
      tasks: [
        { task: macCreate, ms: [498.5, 500.5, 495.6], rounds: [4, 5, 6] },
        { task: macBake, ms: [23018.7, 23150.6, 23094], rounds: [1, 2, 3] },
        { task: macExport, ms: [3604.8, 3537.2, 3538], rounds: [4, 5, 6] },
      ],
    },
  ],
};
