import type { Trial } from "../store-fieldwork";

const summary =
  "**Squoosh compressed the JPEG far sooner than TinyPNG**, while TinyPNG was a little quicker on the PNG. MAZANOKE was fastest at all three jobs but made the largest JPEGs. TinyPNG made the smallest. The quality settings differed.";
export const compressionPerformance = {
  summary,
  scope: "Median of three rounds per job · Mac · December 27, 2026",
  method:
    "We timed each job three times in Chrome 159 on one M4 Mac with 16 GB of memory. We used the middle time from handing over the file to saving the result on disk. TinyPNG’s times include upload, server work and download on a fast connection (736 Mbps up, 829 Mbps down). Squoosh and MAZANOKE worked locally. We chose OxiPNG and WebP after opening the file in Squoosh and set the other apps up beforehand. OxiPNG timed out after 90 seconds at 8000 × 4200, so we used the same synthetic 6000 × 3200 PNG in all three apps. We used fresh crops of Hannes Röst’s Fronalpstock photo (CC BY-SA 3.0), identical across apps within each round.",
  limits:
    "All 27 files opened at the original dimensions and took less space. The quality settings and file sizes differed. TinyPNG made the smallest compressed JPEGs and MAZANOKE the largest. Only the three jobs all three apps completed count toward these grades. We checked for the end of TinyPNG’s and MAZANOKE’s PNG and WebP jobs twice a second, so those times may be up to half a second too long.",
  evidence: "How we timed it, and every run",
};

export const compressionTrial = {
  retiming: "retest",
  fullGroup: true,
  platform: "mac",
  scope: compressionPerformance.scope,
  summary: compressionPerformance.summary,
  method: compressionPerformance.method + " " + compressionPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/tinypng-compression/README.md",
  gradeNotes: {
    TinyPNG:
      "TinyPNG’s time includes uploading the picture and downloading the result.",
    Squoosh:
      "The times for squoosh.app include choosing OxiPNG and WebP after opening the file. Get installs a modified version.",
    MAZANOKE:
      "MAZANOKE finished all three jobs fastest and produced the largest compressed JPEGs. Its slow export of very large PNGs isn’t counted here.",
  },
  images: [],
  runs: [
    {
      app: "TinyPNG",
      tasks: [
        {
          task: "Compress a 9000 × 4400 JPEG",
          ms: [25050.013, 26538.091, 24487.796],
          rounds: [1, 2, 3],
        },
        {
          task: "Compress a 6000 × 3200 PNG",
          ms: [5310.306, 5795.413, 5271.278],
          rounds: [1, 2, 3],
        },
        {
          task: "Convert an 8700 × 4300 JPEG to WebP",
          ms: [27668.866, 26662.431, 28093.068],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Squoosh",
      tasks: [
        {
          task: "Compress a 9000 × 4400 JPEG",
          ms: [3175.979, 3154.422, 3191.639],
          rounds: [1, 2, 3],
        },
        {
          task: "Compress a 6000 × 3200 PNG",
          ms: [6778.572, 7379.036, 6616.801],
          rounds: [1, 2, 3],
        },
        {
          task: "Convert an 8700 × 4300 JPEG to WebP",
          ms: [3301.807, 3318.038, 3327.469],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "MAZANOKE",
      tasks: [
        {
          task: "Compress a 9000 × 4400 JPEG",
          ms: [1127.316, 1149.449, 1137.289],
          rounds: [1, 2, 3],
        },
        {
          task: "Compress a 6000 × 3200 PNG",
          ms: [2273.175, 2132.941, 2040.337],
          rounds: [1, 2, 3],
        },
        {
          task: "Convert an 8700 × 4300 JPEG to WebP",
          ms: [2711.747, 2715.969, 2729.045],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
