import type { Trial } from "../store-fieldwork";

const linuxSummary =
  "**ArmorPaint was quickest at all three jobs on Linux.** TextureCraft’s desktop app, which Get doesn’t install, exported sooner.\n\nThe TextureCraft you get from Get took about 47 minutes to bake the 4096 ambient occlusion map on Linux; ArmorPaint needed 2 seconds.\n\nOn a Mac, ArmorPaint opened and baked sooner; TextureCraft’s Mac app exported sooner. Get doesn’t install that Mac app.";
const linuxMethod =
  "We timed ArmorPaint 1.1, TextureCraft’s 0.7.3 web edition and Material Maker 1.8 in three rounds each on one Linux machine on December 30, 2026: Ubuntu 24.04 with an NVIDIA L4 graphics card (16 virtual CPUs, 62 GB of memory, driver 595.112.13, 1920x1080 display), one app at a time in a fresh process, on the same self-made 65,536-triangle sculpted sphere. The web edition is what Get installs, and it ran inside Agent-Native Desktop 0.2.2671. ArmorPaint was our own build from its public source at tag 26.11 with no code changes, and Material Maker was its maker’s Linux download. Neither came from Get. Files were opened in each app’s own picker, and times were read from screen recordings by a reader who didn’t see our times. Each job counts the middle of three times, with a tenth of a second without a deduction. Opening adds the app’s start (for TextureCraft, starting Desktop and opening TextureCraft in it), the wait after choosing the file and the wait until the model is drawn and ready to paint. Baking uses 64 ambient occlusion rays at 4096x4096 with no denoising or antialiasing and ends when the 8-bit PNG is saved (ray distance 3.555 world units, 3.6 in ArmorPaint). Exporting writes three 4096x4096 8-bit Unreal Engine maps, in a zip file in the web edition.";
const linuxLimits =
  "The grades come from Linux with an NVIDIA L4 graphics card, not from macOS or Windows. Substance 3D Painter needs an Adobe sign-in, so it wasn’t in this Linux test. TextureCraft’s web edition drew with the graphics card but baked on one processor core. TextureCraft’s 0.7.4 desktop app was timed on the same machine and isn’t graded. Material Maker 1.8’s paint viewport caps at 2048 pixels by default, so every app opened the mesh for 2048-pixel painting. Its paint export always writes 128x128 images, so it exported the same three maps from its material editor. It exported a second time right after the export we timed, and we counted only the first. The apps calculate and save ambient occlusion differently, so their maps differ slightly in brightness. This test covers one single-tile mesh and one bake, and other projects may give different results. On an M4 Mac (macOS 26.6.2) and an M1 Mac (macOS 26.7.1), Material Maker 1.8 opened the test model but quit during the 4,096-pixel ambient occlusion bake at default settings, so it wrote no ambient occlusion map.";

export const substance3dPainterLinuxTrial: Trial = {
  apart: true,
  graded: true,
  fullGroup: true,
  platform: "linux",
  metric: "TextureCraft, ArmorPaint and Material Maker on Linux",
  scope:
    "Median times for three 3D mesh, 4K bake and 4K PBR export jobs on Linux (NVIDIA L4), three rounds each · December 30, 2026",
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
          ms: [1234, 1234, 1200],
          rounds: [1, 2, 3],
        },
        {
          task: "Bake a 4096-pixel 64-ray ambient occlusion map to 8-bit PNG",
          ms: [2000, 2100, 2033],
          rounds: [1, 2, 3],
        },
        {
          task: "Export three 4096-pixel 8-bit Unreal Engine PBR maps",
          ms: [2867, 2934, 2900],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "TextureCraft (Linux)",
      tasks: [
        {
          task: "Open a 65,536-triangle sculpted mesh for 2K painting",
          ms: [13866, 13833, 14000],
          rounds: [1, 2, 3],
        },
        {
          task: "Bake a 4096-pixel 64-ray ambient occlusion map to 8-bit PNG",
          ms: [2791951, 2793459, 2814676],
          rounds: [1, 2, 3],
        },
        {
          task: "Export three 4096-pixel 8-bit Unreal Engine PBR maps",
          ms: [23800, 24034, 24134],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Material Maker",
      tasks: [
        {
          task: "Open a 65,536-triangle sculpted mesh for 2K painting",
          ms: [12533, 12667, 12800],
          rounds: [1, 2, 3],
        },
        {
          task: "Bake a 4096-pixel 64-ray ambient occlusion map to 8-bit PNG",
          ms: [25167, 25267, 25200],
          rounds: [1, 2, 3],
        },
        {
          task: "Export three 4096-pixel 8-bit Unreal Engine PBR maps",
          ms: [7200, 7267, 7600],
          rounds: [1, 2, 3],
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
  gradeNotes: {
    "TextureCraft Mac app":
      "This grade is for TextureCraft’s Mac app. Get installs the slower web edition, which earned a D for speed against the Mac app.",
  },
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
  "**The TextureCraft web version in this comparison was far slower than the maker’s Mac app at all three jobs**, about 29 times slower at baking. The web version in our test baked on one processor core. We haven’t timed the new version yet. Painter wasn’t in this comparison.";

export const textureWebTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  scope:
    "New test: five rounds on one Mac mini with an M4 chip · December 30, 2026",
  summary: webSummary,
  method:
    "We compared TextureCraft 0.7.3 in both versions: the web version Get installs, opened inside our desktop app, Agent-Native Desktop 0.2.2685, and the maker’s Mac app. The maker has since updated the Mac app to 0.7.4, which this comparison didn’t time. Both ran on one Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2, five rounds each, taking turns. The middle time to create a project was 5.2 seconds on the web and half a second in the Mac app. Baking took about 11 minutes on the web and 23 seconds in the Mac app, and exporting 18 images took 26 seconds and 3.3 seconds. The web version baked on one processor core with the graphics chip almost idle. Each clock starts at the press and stops when the screen is finished for the last time, or when the last file is complete. Web bake rounds 1 and 2 ran after round 5: a settings check of ours had left the web version on another panel, so those starts were refused before anything was timed. The web version opens a Save box when it exports, and we left out our own wait before pressing Save. The windows opened at different sizes (web page 1204x854, Mac app 1600x960). Height maps export at 16 bits and the other images at 8 bits in both. After creating a project, the web version redraws the 3D model once more, and we counted it. If creating and baking end when only a few pixels still change, and exporting when the screen finishes, the middle times are 4.0, 654 and 28 seconds on the web and 0.5, 23 and 3.4 seconds in the Mac app, with the same grades. The Mac app updated itself to 0.7.4 during practice, so we put 0.7.3 back and blocked updates for every counted run.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/painter-texturecraft/README.md#web-and-mac-editions",
  images: [],
  runs: [
    {
      app: "TextureCraft",
      tasks: [
        {
          task: macCreate,
          ms: [5147, 5120, 5199, 5204, 5217],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: macBake,
          ms: [654278, 658962, 651701, 654520, 655837],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: macExport,
          ms: [26100, 26086, 26321, 26372, 26413],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "TextureCraft Mac app",
      tasks: [
        {
          task: macCreate,
          ms: [495, 651, 501, 487, 487],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: macBake,
          ms: [22844, 22793, 22814, 22816, 22831],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: macExport,
          ms: [3326, 3290, 3255, 3335, 3310],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
