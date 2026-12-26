import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "Pixelmator Pro opened our large two-layer picture and shrank it to half size faster than Compositor. Compositor was faster at exporting it as a PNG. That was the biggest gap, about 1.6 seconds in Compositor and 2.7 seconds in Pixelmator Pro. We timed Compositor 1.9.5.";
const method =
  "We timed each app on its own Mac mini of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2) on December 25, 2026. We used Pixelmator Pro 5.0 from the App Store and Compositor 1.9.5 in a separate test copy. We haven’t timed Compositor 2.1.1, the version used for most checks on this page. Each app did every job three times and the middle time counts. The clock stops when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. A separate reader checked the pictures of all rounds without seeing the times. The picture is one we made ourselves, a PSD of 10,240 by 7,680 pixels with two layers. Opening and resizing include a click on the other layer, so we know the app responds again. Exporting runs from the first click until the PNG is completely written. Typing a file’s location doesn’t count, and starting the app doesn’t either. Before the timed opening, the app had already opened this picture and a second one. We checked every result: the PNG had to match the original in every pixel, and the smaller picture had to have the right size and both layers. PhotoCraft wasn’t part of this test.";
const limits =
  "In our standard speed check, the two Macs’ processors were within 1% of each other. Writing to disk was about 5% slower on Compositor’s Mac. With either app 5% faster or slower, Pixelmator Pro gets 84.6 to 87.5 and Compositor 82.5 to 88.2, always a B. Leaving out any one round gives Pixelmator Pro 85.8 to 86.3 and Compositor 85.2 to 85.5. We allow a tenth of a second for each job. If we allowed it for each click, Compositor would get an A (94.1) and Pixelmator Pro would keep its B (89.2). Our clock ignores a change of up to 6 of 255 color levels. If Pixelmator Pro’s pictures had really ended 0.06 seconds later than our clock says, Compositor would get an A (93.1). We saw nothing above that limit after the clock stopped, in any round. For the resize we chose Nearest Neighbor in both apps. Pixelmator Pro normally uses Bilinear, and we set it back to that before every round. Choosing the method doesn’t count in either app. After the picture was finished, we waited two seconds before clicking the other layer. That pause is ours and doesn’t count. We added it because Compositor’s layer list sometimes didn’t have the keyboard focus when we clicked a layer right after opening. The layer was selected either way. Compositor shows a small “Working...” sign at the bottom right. It lay outside the area our timer checked, so our clock doesn’t wait for it to go away. Compositor’s PNG has a fourth channel for transparency, Pixelmator Pro’s doesn’t. Every pixel in both is fully opaque. Other programs used less than 9% of the Mac’s processor in every counted round. We set aside two earlier series of Pixelmator Pro. In the first, our own tool stopped both attempts before a timed job began. The second had three finished rounds, but we then added the two-second pause for both apps and measured again. We set aside three earlier series of Compositor. The first stopped before a timed job, because the layer list didn’t have the keyboard focus. The second stopped during the PNG job, because our own check was too strict about a slight flicker on the Save button. The third had three finished rounds, but our clock had waited for the same kind of flicker, so we had our timer check a smaller area and measured again. We never looked at the times of either finished series. One attempt in Compositor’s final series doesn’t count: Compositor drew its layer list one dot higher after opening, and our tool stopped before any job that counts.";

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
