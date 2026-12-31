import type { Trial } from "../store-fieldwork";

const summary =
  "**Squoosh compressed the JPEG far sooner than TinyPNG**, while TinyPNG was a little quicker on the PNG. MAZANOKE was fastest at all three jobs but made the largest JPEGs. TinyPNG made the smallest. The quality settings differed.";
export const compressionPerformance = {
  summary,
  scope: "Median of five rounds per job · Mac · December 30, 2026",
  method:
    "We timed each job five times in Chrome 159 on one M4 Mac with 16 GB of memory. We used the middle time from handing over the file to saving the result on disk. TinyPNG’s times include upload, server work and download on a fast connection (about 720 to 800 Mbps up, 710 to 840 Mbps down). Squoosh and MAZANOKE worked locally. We chose OxiPNG and WebP after opening the file in Squoosh and set the other apps up beforehand. OxiPNG timed out after 90 seconds at 8000 × 4200, so we used the same synthetic 6000 × 3200 PNG in all three apps. We used three crops of Hannes Röst’s Fronalpstock photo (CC BY-SA 3.0), taking turns over the five rounds and identical across apps within each round.",
  limits:
    "All 45 files opened at the original dimensions and took less space. The quality settings and file sizes differed. TinyPNG made the smallest compressed JPEGs and MAZANOKE the largest. Only the three jobs all three apps completed count toward these grades. We checked for the end of TinyPNG’s and MAZANOKE’s PNG and WebP jobs twice a second, so those times may be up to half a second too long. Squoosh’s score of 50.2 sits right on the C line, which starts at 50. When we recalculated from random mixes of the five rounds, it came out D about one time in nine. TinyPNG’s times varied the most, as its work happens over the internet. We closed and reopened Chrome once partway through, and this Mac ran a newer version of macOS than in our December 27 test. We also ran the jobs with real clicks and file choosing, leaving out the time our script took to click each button after it appeared. That gave MAZANOKE an A (100), Squoosh a C (62.5) and TinyPNG a D (16.6).",
  evidence: "How we timed it, and every run",
};

export const compressionTrial = {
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
          ms: [24299.682, 24853.457, 29391.679, 25856.536, 24890.011],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Compress a 6000 × 3200 PNG",
          ms: [5390.664, 7429.841, 5387.894, 6420.324, 5398.664],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Convert an 8700 × 4300 JPEG to WebP",
          ms: [27819.799, 27880.526, 28366.666, 27914.263, 26326.342],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Squoosh",
      tasks: [
        {
          task: "Compress a 9000 × 4400 JPEG",
          ms: [3304.007, 2857.124, 2841.882, 2815.351, 2792.711],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Compress a 6000 × 3200 PNG",
          ms: [7324.569, 6599.243, 6609.043, 6717.687, 6742.64],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Convert an 8700 × 4300 JPEG to WebP",
          ms: [3118.288, 3126.433, 3119.054, 3131.331, 3136.494],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "MAZANOKE",
      tasks: [
        {
          task: "Compress a 9000 × 4400 JPEG",
          ms: [1161.499, 1156.974, 1157.253, 1154.815, 1170.975],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Compress a 6000 × 3200 PNG",
          ms: [2070.381, 2060.278, 2030.756, 2046.898, 2043.453],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Convert an 8700 × 4300 JPEG to WebP",
          ms: [2700.511, 2701.302, 2700.072, 2702.887, 2701.552],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
} satisfies Trial;
