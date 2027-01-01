import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**Pixelmator Pro opened and resized our large PSD faster**, so you spend less time waiting to start an edit.\n\nThe speed grades cover Compositor 1.9.5 and Pixelmator Pro. Most Compositor features here are from 2.1.1.\n\nPhotoCraft’s speed letter comes from an earlier test with a smaller file.";
const method =
  "We timed opening and resizing on December 25, 2026, with each app on its own Mac mini of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We timed the PNG export again on December 28, with both apps on one M5 Mac with 48 GB of memory and macOS 27.2. Our first PNG times missed work Pixelmator Pro did while its save window was open and didn’t wait for Compositor’s “Working...” sign. We used Pixelmator Pro 5.0 from the App Store and Compositor 1.9.5 in a separate test copy. We haven’t timed Compositor 2.1.1, the version used for most checks on this page. Each app did every job three times and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. The picture is one we made ourselves, a PSD of 10,240 by 7,680 pixels with two layers. Opening and resizing include a click on the other layer, so we know the app responds again. Exporting runs from the first click until the PNG is completely written, the picture is still and no progress sign is showing. Entering the file’s name and folder doesn’t count unless the app is working during that time. Starting the app doesn’t count. Before the timed opening, the app had already opened this picture and a second one. We checked every result: the PNG had to match the original in every pixel, and the smaller picture had to have the right size and both layers. PhotoCraft wasn’t part of this test.";
const limits =
  "Pixelmator Pro was busy the whole time its save window waited for our file name, about half a second, and we counted that. Leaving it out keeps Pixelmator Pro at an A and brings Compositor to about 80, still a B. For opening and resizing, the apps ran on two Macs, and writing to disk was about 5% slower on Compositor’s Mac. Making either app’s times 5% faster or slower there changes no letter. We allow a tenth of a second for each job. Counted for each click instead, Compositor would get an A. If Pixelmator Pro’s pictures really finished 0.06 seconds later than we measured when opening and resizing, Compositor would also get an A. For the resize we chose Nearest Neighbor in both apps. Pixelmator Pro normally uses Bilinear, and we set it back to that before every round. Choosing the method doesn’t count in either app. When opening and resizing, we waited two seconds before clicking the other layer. That pause doesn’t count. Compositor’s “Working...” sign lay outside the area we watched for opening and resizing, so those times don’t wait for it. Compositor’s PNG has a fourth channel for transparency, Pixelmator Pro’s doesn’t. Every pixel in both is fully opaque.";

export const pixelmatorTrial: Trial = {
  fullGroup: true,
  separateGradeSources: {
    shared: "Compositor",
    other: "Pixelmator Pro",
    extra: "PhotoCraft",
    sentence:
      "The table compares Pixelmator Pro with Compositor. PhotoCraft’s speed letter comes from an earlier test with Compositor, which the newest test below doesn’t raise.",
  },
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pixelmator-compositor/README.md",
  timedVersions: [{ app: "Compositor", timed: "1.9.5", checked: "2.1.1" }],
  images: [],
  runs: [
    {
      app: "Pixelmator Pro",
      tasks: [
        {
          task: "Open a 10,240 × 7,680 PSD with two layers",
          ms: [1814.1, 1805.8, 1802.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Export it as a PNG",
          ms: [2879.8, 2689.1, 2778.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Shrink it to half its width and height",
          ms: [1191.1, 1205.6, 1183.8],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Compositor",
      tasks: [
        {
          task: "Open a 10,240 × 7,680 PSD with two layers",
          ms: [2662.5, 2601.4, 2643.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Export it as a PNG",
          ms: [2821.2, 2849, 2822.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Shrink it to half its width and height",
          ms: [1491.9, 1522.6, 1501.9],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const pixelmatorPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs with one large two-layer picture, three rounds each · December 25 and 28, 2026",
  evidence: "How we timed it, and every run",
};

export const layeredTrial: Trial = {
  platform: "mac",
  graded: true,
  apart: true,
  fullGroup: true,
  scope: "Three rounds on one M5 Mac · December 30, 2026",
  summary:
    "Pixelmator Pro opened the file soonest, sooner than Compositor or PhotoCraft. Compositor saved the layered PSD soonest. These results are separate from the main grades.",
  timesNote:
    "A newer test of Compositor and PhotoCraft on a Mac mini found Compositor faster at the PNG export.",
  method:
    "We opened the same synthetic 604 MB PSD (8192 × 6144, three raster layers) in Compositor 1.9.5 (build 91), Pixelmator Pro 5.0 (Creator Studio, build 5.0.97) and PhotoCraft 0.24.6 for the web, running locally in Chrome for Testing 159.0.8154.6, on one M5 Pro Mac with 48 GB of memory and macOS 27.2 on December 30, 2026. Each job ran three counted rounds, and the middle time counts. For opening, the apps took turns going first. Each time runs from the press that started the job until the screen showed the finished result and any saved file had stopped changing, whichever came later. Compositor’s export opens on PSD, so choosing PNG takes one extra click, which is included in its time. PhotoCraft still showed “Saving…” 90 seconds after it had written the PSD, so its save counts as more than 90 seconds. The file itself was complete.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pixelmator-compositor/README.md#separate-three-app-check-on-december-30-2026",
  images: [],
  runs: [
    {
      app: "Pixelmator Pro",
      tasks: [
        {
          task: "Open an 8,192 × 6,144 PSD",
          ms: [1910, 1885, 1838],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the full PNG",
          ms: [4340, 4470, 4860],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a layered PSD",
          ms: [8700, 8810, 8560],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Compositor",
      tasks: [
        {
          task: "Open an 8,192 × 6,144 PSD",
          ms: [2315, 2464, 2343],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the full PNG",
          ms: [4150, 4300, 4190],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a layered PSD",
          ms: [3710, 3610, 4040],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PhotoCraft",
      tasks: [
        {
          task: "Open an 8,192 × 6,144 PSD",
          ms: [3272, 3419, 3288],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the full PNG",
          ms: [3360, 3370, 3320],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a layered PSD",
          ms: [90000, 90000, 90000],
          rounds: [1, 2, 3],
          moreThan: [1, 2, 3],
        },
      ],
    },
  ],
};

export const compositorPhotocraftTrial: Trial = {
  // Shown with its own letters. The page’s PhotoCraft letter follows the rule in store-report.
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  metric: "Compositor and PhotoCraft on one Mac",
  scope: "Five rounds on one M4 Mac mini · December 31, 2026",
  summary:
    "**Compositor opened, exported and shrank a very large picture sooner than PhotoCraft.** In this test of the two on one Mac, Compositor got an A for speed and PhotoCraft a C. PhotoCraft’s C is close to a D.",
  method:
    "We ran Compositor 2.2.1 and PhotoCraft 0.24.6 with our changes for large files, the version our Store installs, on December 31, 2026, on one Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2. PhotoCraft ran inside Agent-Native Desktop 0.2.2733. Both used the 10,240 × 7,680 PSD with two layers from the Pixelmator Pro test. The apps took turns going first for five rounds, and the middle time counts. Opening and shrinking include a click on the other layer. The pause of about 16 seconds before that click isn’t counted. Work an app does between our clicks, such as while a save window is open, is counted. Each app gets a tenth of a second per job without a deduction. PhotoCraft showed a “Memory is nearly full” notice in all five rounds, from the PNG export through shrinking. Compositor never showed one.\n\nPhotoCraft scored 54.8, a C, and Compositor 100. The C isn’t firm: leaving out the shrinking job would give PhotoCraft a D, about 49. Without the work between clicks, PhotoCraft would score about 60. Leaving out the 40 milliseconds our clicks hold the button down would give it 54.2. Its shrinking times varied by more than 15%, from about 1.7 to 2.3 s, because of that work between clicks. PhotoCraft’s Export menu opened while the pointer rested on it, before the clock started, which helps PhotoCraft. Compositor’s “Working...” sign didn’t count while it waited for us in its own window. Two AI readers, who saw no times or scores, set where each step ended, and a third settled splits. When unsure, they read the way that was worse for PhotoCraft. Pixelmator Pro wasn’t in this test, so don’t compare these times with its older ones.\n\n**PhotoCraft’s web edition.** PhotoCraft’s own web edition, release 0.25.0, also opened the file, in Chrome on the same Mac. It isn’t graded. Counting the 40 milliseconds our clicks hold the button down, as for the two apps above, its middle times were 5.23 s to open, 3.86 s to export the PNG and 2.26 s to shrink, which works out to a score of 50.1. Our rule for this test, set before timing, leaves that press out: 5.15 s, 3.78 s and 2.10 s, a score of 49.5. The two scores fall on either side of the line between C and D, so the web edition gets no letter. Without the work between clicks, it would score about 64. The “Memory is nearly full” notice appeared in all five of its rounds too.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pixelmator-compositor/README.md",
  images: [],
  runs: [
    {
      app: "Compositor",
      tasks: [
        {
          task: "Open a 10,240 × 7,680 PSD with two layers",
          ms: [2087, 1989, 2026, 2044, 1978],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export it as a PNG",
          ms: [1787, 1761, 1816, 1805, 1796],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Shrink it to half its width and height",
          ms: [1323, 1320, 1318, 1319, 1298],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "PhotoCraft",
      tasks: [
        {
          task: "Open a 10,240 × 7,680 PSD with two layers",
          ms: [3812, 3796, 3985, 3904, 3860],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export it as a PNG",
          ms: [4374, 4287, 4367, 4320, 4397],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Shrink it to half its width and height",
          ms: [1758, 2293, 2070, 1742, 2065],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
