import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**Pixelmator Pro opened and resized our large PSD faster**, so you spend less time waiting to start an edit. Compositor saved about a second on PNG export.\n\nWe timed an older version of Compositor than the one we used for most feature checks. PhotoCraft wasn’t in this comparison.\n\nOn December 27 we timed all three apps with a different picture. The apps sometimes kept working between clicks while saving. Counting that time changes every grade and which app saves fastest, so we left this second test ungraded.";
const method =
  "We timed each app on its own Mac mini of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2) on December 25, 2026. We used Pixelmator Pro 5.0 from the App Store and Compositor 1.9.5 in a separate test copy. We haven’t timed Compositor 2.1.1, the version used for most checks on this page. Each app did every job three times and the middle time counts. The clock stops when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. The picture is one we made ourselves, a PSD of 10,240 by 7,680 pixels with two layers. Opening and resizing include a click on the other layer, so we know the app responds again. Exporting runs from the first click until the PNG is completely written. Typing a file’s location doesn’t count, and starting the app doesn’t either. Before the timed opening, the app had already opened this picture and a second one. We checked every result: the PNG had to match the original in every pixel, and the smaller picture had to have the right size and both layers. PhotoCraft wasn’t part of this test.";
const limits =
  "In two of three rounds, Pixelmator Pro kept working for about 0.7 seconds after the time we counted for the PNG export. Adding that would lower its score to about 79, still a B. Its B is a close call: counting every small burst of activity while the save window was open, even redrawing the window, would bring it to about 72, a C. The apps ran on two Macs, and writing to disk was about 5% slower on Compositor’s Mac. Making either app’s times 5% faster or slower changes no letter. We allow a tenth of a second for each job. Counted for each click instead of each job, Compositor would get an A and Pixelmator Pro would stay a B. If Pixelmator Pro’s pictures really finished 0.06 seconds later than we measured, Compositor would get an A. For the resize we chose Nearest Neighbor in both apps. Pixelmator Pro normally uses Bilinear, and we set it back to that before every round. Choosing the method doesn’t count in either app. After the picture was finished, we waited two seconds before clicking the other layer. That pause doesn’t count. Compositor shows a small “Working...” sign at the bottom right. It lay outside the area we watched, so our clock doesn’t wait for it to go away. Compositor’s PNG has a fourth channel for transparency, Pixelmator Pro’s doesn’t. Every pixel in both is fully opaque.";

export const pixelmatorTrial: Trial = {
  fullGroup: true,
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
          ms: [2724.1, 2728.1, 2763],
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
          ms: [1667.8, 1631.8, 1635.7],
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
    "Median times for three jobs with one large two-layer picture, three rounds each · December 25, 2026",
  evidence: "How we timed it, and every run",
};
