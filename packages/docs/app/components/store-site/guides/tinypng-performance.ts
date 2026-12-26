import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "MAZANOKE saved a 51-megapixel photo as WebP faster than Squoosh: 2.7 seconds against 4.4 at full size. PNG is the other way round. Squoosh needed about 2 seconds, MAZANOKE about 1 minute 45 seconds. The two files aren’t the same, though: Squoosh keeps every pixel, while MAZANOKE reduces the colors and saves a file a third the size. That one job decides MAZANOKE’s D: without it, MAZANOKE would get an A and Squoosh a C. Squoosh’s PNG was 75.1 MB and MAZANOKE’s 25.1 MB. For the PNG we used Squoosh’s Browser PNG, because OxiPNG gave no file within three minutes in two of two tries with this photo.";
const method =
  "We timed Squoosh (squoosh.app) and MAZANOKE 1.1.7 on Dec 25, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2) in Chrome 159. Both got the same photo, a 51-megapixel JPEG of 10 MB, and worked without a network connection once loaded. Each app did every job three times, and the middle time counts. No job varied by more than 3% between rounds. Each app gets a tenth of a second per job without a deduction.";
const limits =
  "Every job runs from handing over the photo until the finished file is on disk. Both full-size jobs keep the photo at 8,256 x 6,192 pixels. The third makes it 6,000 x 4,500. Both WebP jobs use quality 80. The two PNG files aren’t the same work: Squoosh keeps every pixel, and MAZANOKE reduces the colors. If you convert to WebP, the PNG times don’t matter to you. Squoosh forgets its settings with every new photo, so choosing them is part of its time. Our script did that as soon as the photo was shown. MAZANOKE keeps its settings and starts at once, so we set them beforehand. Our script’s own checks took about 0.2 seconds of each Squoosh time. Without them, both letters stay the same. For PNG we used Squoosh’s “Browser PNG”. Quality 80 doesn’t mean the same in the two apps. The WebP files came out almost equally big: 2.9 MB at full size and 1.6 MB at 6,000 pixels. We also checked that the finished pictures looked alike. The pictures we took didn’t show MAZANOKE’s settings, so our script read them before each job instead. We chose these larger jobs after most jobs in an earlier version finished in under a second. We knew from untimed looks that MAZANOKE’s PNG takes long. An earlier test had made Squoosh wait longer than a person has to. We threw those times out and tested again. We checked that the app was in front before our actions, but didn’t record the screen throughout, so a brief interruption could have gone unnoticed.";

export const tinypngTrial: Trial = {
  fullGroup: true,
  gradeNotes: {
    TinyPNG:
      "TinyPNG shrinks pictures on its own servers, so we only timed apps that work on your own computer.",
    Squoosh:
      "The PNG job decides this grade. Without it, Squoosh would get a C. We timed squoosh.app, not the slightly changed copy that Get installs.",
    MAZANOKE:
      "The PNG job decides this grade. Without it, MAZANOKE would get an A, and its Overall would be a C instead of a D.",
  },
  translatedNotes: ["speed.imageShrinkersTimed"],
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/squoosh-mazanoke/README.md",
  images: [],
  runs: [
    {
      app: "Squoosh",
      tasks: [
        {
          task: "Save as PNG, 51 megapixels",
          ms: [2128, 2118, 2147],
          rounds: [1, 2, 3],
        },
        {
          task: "Save as WebP, 51 megapixels",
          ms: [4303, 4397, 4361],
          rounds: [1, 2, 3],
        },
        {
          task: "Shrink to 6,000 pixels and save as WebP",
          ms: [2543, 2580, 2552],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "MAZANOKE",
      tasks: [
        {
          task: "Save as PNG, 51 megapixels",
          ms: [104963, 105553, 105464],
          rounds: [1, 2, 3],
        },
        {
          task: "Save as WebP, 51 megapixels",
          ms: [2715, 2730, 2749],
          rounds: [1, 2, 3],
        },
        {
          task: "Shrink to 6,000 pixels and save as WebP",
          ms: [1580, 1596, 1594],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const tinypngPerformance = {
  summary,
  method,
  limits,
  scope: "Median times for three jobs, three rounds each · December 25, 2026",
  evidence: "How we timed it, and every run",
};
