import type { Trial } from "../store-fieldwork";

export const jpegPerformance = {
  summary:
    "MAZANOKE saved each JPEG in about 1.1 to 1.2 seconds. Squoosh took 2.7 to 3.3 seconds and TinyPNG took 25 to 30 seconds, including the upload, server work and download. TinyPNG made the smallest files and MAZANOKE made the largest.",
  scope: "Median of three rounds per job · Mac · December 27, 2026",
  method:
    "We used Chrome 159 on an M4 Mac with 16 GB of memory and macOS 26.3.1 (a). The connection measured about 736 Mbps up and 829 Mbps down. We timed each app from handing it a JPEG to saving the finished JPEG on disk, using its default settings. Each round used a fresh crop of the same photo, identical across the three apps. All 27 files opened at the original dimensions and were smaller than their inputs. The difference between TinyPNG’s fastest and slowest runs on the first image was 25.8% of the median. We kept all three runs.",
  limits:
    "The apps use different quality settings. These grades cover JPEG compression only. We timed the local WebP and PNG conversions separately.",
  evidence: "How we timed it, and every run",
};

export const jpegTrial = {
  fullGroup: true,
  platform: "mac",
  scope: jpegPerformance.scope,
  summary: jpegPerformance.summary,
  method: jpegPerformance.method + " " + jpegPerformance.limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/tinypng-jpeg/README.md",
  gradeNotes: {
    TinyPNG:
      "The time includes uploading the image, processing it on TinyPNG’s servers and downloading the result.",
    Squoosh:
      "We timed squoosh.app with its default JPEG settings. The Get button installs a modified version.",
    MAZANOKE: "MAZANOKE finished first and produced the largest JPEGs.",
  },
  images: [],
  runs: [
    {
      app: "TinyPNG",
      tasks: [
        {
          task: "Compress an 8000 × 4300 JPEG",
          ms: [23135.980708, 30490.256791, 28493.128792],
          rounds: [1, 2, 3],
        },
        {
          task: "Compress a 9000 × 4400 JPEG",
          ms: [25050.012833, 26538.090625, 24487.796167],
          rounds: [1, 2, 3],
        },
        {
          task: "Compress a 10000 × 4500 JPEG",
          ms: [31122.005625, 29622.832917, 28030.92775],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Squoosh",
      tasks: [
        {
          task: "Compress an 8000 × 4300 JPEG",
          ms: [2729.611, 2705.534084, 2735.76875],
          rounds: [1, 2, 3],
        },
        {
          task: "Compress a 9000 × 4400 JPEG",
          ms: [3175.979291, 3154.421667, 3191.638875],
          rounds: [1, 2, 3],
        },
        {
          task: "Compress a 10000 × 4500 JPEG",
          ms: [3240.551917, 3266.556833, 3263.3335],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "MAZANOKE",
      tasks: [
        {
          task: "Compress an 8000 × 4300 JPEG",
          ms: [1116.389375, 1109.0305, 1123.834416],
          rounds: [1, 2, 3],
        },
        {
          task: "Compress a 9000 × 4400 JPEG",
          ms: [1127.315917, 1149.448708, 1137.28925],
          rounds: [1, 2, 3],
        },
        {
          task: "Compress a 10000 × 4500 JPEG",
          ms: [1216.756667, 1220.52, 1241.520333],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;
