import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**Pixelmator Pro opened and resized our large PSD faster**, so you spend less time waiting to start an edit. Both apps exported the PNG in just under three seconds.\n\nThe speed grades cover Compositor 1.9.5 and Pixelmator Pro. Most Compositor features here are from 2.1.1.\n\nFor PhotoCraft, the speed grade reflects a different picture in a separate comparison.";
const method =
  "We timed opening and resizing on December 25, 2026, with each app on its own Mac mini of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We timed the PNG export again on December 28, with both apps on one M5 Mac with 48 GB of memory and macOS 27.2. Our first PNG times missed work Pixelmator Pro did while its save window was open and didn’t wait for Compositor’s “Working...” sign. We used Pixelmator Pro 5.0 from the App Store and Compositor 1.9.5 in a separate test copy. We haven’t timed Compositor 2.1.1, the version used for most checks on this page. Each app did every job three times and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. The picture is one we made ourselves, a PSD of 10,240 by 7,680 pixels with two layers. Opening and resizing include a click on the other layer, so we know the app responds again. Exporting runs from the first click until the PNG is completely written, the picture is still and no progress sign is showing. Entering the file’s name and folder doesn’t count unless the app is working during that time. Starting the app doesn’t count. Before the timed opening, the app had already opened this picture and a second one. We checked every result: the PNG had to match the original in every pixel, and the smaller picture had to have the right size and both layers. PhotoCraft wasn’t part of this test.";
const limits =
  "Pixelmator Pro was busy the whole time its save window waited for our file name, about half a second, and we counted that. Leaving it out keeps Pixelmator Pro at an A and brings Compositor to about 80, still a B. In the separate three-app test, the save window stayed open longer and this work added 6.7 seconds to Pixelmator Pro’s PNG export. For opening and resizing, the apps ran on two Macs, and writing to disk was about 5% slower on Compositor’s Mac. Making either app’s times 5% faster or slower there changes no letter. We allow a tenth of a second for each job. Counted for each click instead, Compositor would get an A. If Pixelmator Pro’s pictures really finished 0.06 seconds later than we measured when opening and resizing, Compositor would also get an A. For the resize we chose Nearest Neighbor in both apps. Pixelmator Pro normally uses Bilinear, and we set it back to that before every round. Choosing the method doesn’t count in either app. When opening and resizing, we waited two seconds before clicking the other layer. That pause doesn’t count. Compositor’s “Working...” sign lay outside the area we watched for opening and resizing, so those times don’t wait for it. Compositor’s PNG has a fourth channel for transparency, Pixelmator Pro’s doesn’t. Every pixel in both is fully opaque.";

export const pixelmatorTrial: Trial = {
  fullGroup: true,
  separateGradeSources: {
    shared: "Compositor",
    other: "Pixelmator Pro",
    extra: "PhotoCraft",
    sentence:
      "The table compares Pixelmator Pro with Compositor on one file and PhotoCraft with Compositor on another. The M5 test below uses the same file for all three and doesn’t affect Overall.",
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

const saveNote =
  "This letter depends on what we count. Pixelmator Pro and PhotoCraft kept working while the save window was open, and we count that work. Without it, Pixelmator Pro would get an A (100), and Compositor (74.5) and PhotoCraft (73.9) a C. We don’t know how much of that work a person would have to wait for.";
export const layeredTrial: Trial = {
  platform: "mac",
  graded: true,
  apart: true,
  fullGroup: true,
  scope: "Three rounds on one M5 Mac · December 27, 2026",
  summary:
    "PhotoCraft exported the full PNG fastest. Compositor saved the layered PSD fastest. These results are separate from the main grades.",
  method:
    "We opened the same three-layer PSD on an M5 Mac with 48 GB of memory and macOS 27.2. Opening included selecting another layer and confirming PhotoCraft’s memory prompt. We counted work during the save dialog through the last file change. All nine saved PSDs reopened with their three named layers.",
  gradeNotes: {
    "Pixelmator Pro": saveNote,
    Compositor: saveNote,
    PhotoCraft: saveNote,
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pixelmator-compositor/README.md#separate-three-app-check-on-december-27-2026",
  images: [],
  runs: [
    {
      app: "Pixelmator Pro",
      tasks: [
        {
          task: "Open an 8,192 × 6,144 PSD",
          ms: [2462.1, 2389.7, 2424.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the full PNG",
          ms: [9415, 9222.7, 9920.9],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a layered PSD",
          ms: [9792.5, 10581.3, 10659.3],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Compositor",
      tasks: [
        {
          task: "Open an 8,192 × 6,144 PSD",
          ms: [2541.4, 2538.3, 2616.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the full PNG",
          ms: [4261.6, 4212.8, 4350.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a layered PSD",
          ms: [3909.2, 4060.1, 4035.6],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PhotoCraft",
      tasks: [
        {
          task: "Open an 8,192 × 6,144 PSD",
          ms: [3116.5, 3137.4, 3193.2],
          rounds: [1, 2, 3],
        },
        {
          task: "Export the full PNG",
          ms: [3294.4, 3280, 3269],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a layered PSD",
          ms: [6957, 6524.6, 6511.3],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
