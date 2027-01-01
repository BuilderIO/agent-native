import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "For a tight deadline, we’d pick **Lightroom Classic**. It exported our JPEGs in about half the time darktable took. RawTherapee took longer still. LightCraft’s Agent-Native web edition took minutes for a job Classic finished in seconds.\n\nRawTherapee showed new photos first. It only had to open the folder. Lightroom Classic and darktable also added the photos to a library. Of the four, darktable was quickest at brightening the batch.";
const method =
  "We ran darktable 5.8.0, Lightroom Classic 16.1, RawTherapee 5.13 and LightCraft 0.23.0 on December 31, 2026, on one Mac mini with an M4 chip and 16 GB of memory, with a 1920 × 1080 screen. LightCraft ran in Google Chrome 159 as our own Agent-Native web build (published in Agent-Native Desktop 0.2.2731), which includes our patch for the large-RAW export crash; LightCraft’s own release doesn’t include that fix. Each app got the same 20 raw photos from Canon, Sony, Nikon and Fujifilm cameras; the smallest is 11.7 megapixels. The apps took turns in a rotating order for five rounds, and the middle time counts. JPEGs were saved at quality 90 in sRGB. The clock stops when the picture has stopped changing or the last file is complete. Notices that close by themselves don’t count. Each app gets a tenth of a second per job without a deduction.";
const limits =
  "darktable was quickest at brightening the photos, and Lightroom Classic at exporting them. Lightroom Classic took the longest to show a new folder, RawTherapee the longest to brighten the photos, and LightCraft by far the longest to export them. We used Lightroom Classic, the desktop app covered by the same Adobe plan. The newer Lightroom app isn’t here, because it opens the signed-in account’s own library. Lightroom Classic’s speed grade counts toward Lightroom’s overall score. Showing new photos runs until all 20 thumbnails are finished and sharp. RawTherapee only opens the folder. darktable and Lightroom Classic add the photos to their library. Each app reached the folder through its own commands, with real clicks and keys. Typing the folder’s path and moving the pointer didn’t count. Lightroom Classic’s import window needed one more click before it would respond. We left that click out of the time, which favors Lightroom Classic by one click. Brightening means pasting +1.00 exposure onto all 20 photos, until every thumbnail shows its new version. LightCraft saved its 20 JPEGs as one ZIP file, and its export runs until that file is complete. Its browser profile allowed automatic downloads. darktable, Lightroom Classic and LightCraft started every round with an empty library, and we emptied RawTherapee’s saved thumbnails. We turned off the tooltips in Lightroom Classic and darktable, showed eight photos in a row in darktable, and sorted LightCraft’s Square Grid by file name. The apps’ JPEG quality scales differ, so quality 90 isn’t exactly the same setting in all four. darktable’s C depends on leaving out its “imported 20 images” notice, which closes by itself. Our timer alone counted it, along with LightCraft’s “Added 1 photo” notice and a changing free-disk-space figure in Lightroom Classic. Its unchanged results are darktable D (36.4), Lightroom Classic D (34.9), RawTherapee D (26.0) and LightCraft D (8.9). A stricter reading, which counts that figure and faint fading in LightCraft, gives Lightroom Classic 34.9 instead of 35.0. RawTherapee’s times include a very faint fade in one panel. Without it, the scores would be darktable C (60.5), Lightroom Classic D (31.7), RawTherapee D (26.0) and LightCraft D (8.9). AI readers who saw no times or scores checked where each showing of new photos ended. They could see the apps’ windows, so they could tell which app was which. They didn’t check brightening or export. One reader’s Lightroom Classic answers were discarded, because a black bar we had put over the pictures hid its progress bar, and a new reader answered again. During the run we changed how we prepared the Mac, the same way for all four apps and without changing the clicks or stopping points. From the third try at round 2, we waited for the Mac to be quiet before each app’s turn. From the third try at round 3, we copied files before that wait. Rounds 4 and 5 also added a short quiet check before every job. Eight tries were thrown out and run again because macOS background work, mostly tracking file changes, was busy. This is a new test, not a correction. The December 24 to 26 test gave darktable C (67.9), Lightroom Classic D (32.2), RawTherapee D (23.2) and LightCraft D (7.3). It ran on four Macs, and our timer handed Lightroom Classic its folder instead of using its import window. Lightroom Classic, darktable and RawTherapee took longer to show the photos this time. We don’t know why darktable did.";

export const lightroomTrial: Trial = {
  fullGroup: true,
  timedAs: { "Adobe Lightroom": "Lightroom Classic" },
  gradeNotes: {
    "Lightroom Classic":
      "darktable earned a C, and Lightroom Classic, RawTherapee and LightCraft a D. These results cover Lightroom Classic, the desktop app included in the same Adobe plan.",
    LightCraft:
      "LightCraft’s speed grade covers the Agent-Native web edition with a fix for large RAW exports.",
  },
  detailNotes: {
    darktable:
      "darktable brightened 20 raw photos quickest, but needed about twice as long as Lightroom Classic to export them.",
    LightCraft: "20 JPEG · Chrome 159 · ≈ 6 min 30 s",
  },
  translatedNotes: [
    "speed.lightroomClassicTimed",
    "speed.lightroomClassicGrade",
  ],
  untimedReviewNote:
    "This speed grade is for Lightroom Classic, which we timed beside darktable and RawTherapee. It counts toward Lightroom’s overall score.",
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/lightroom-classic-darktable-rawtherapee/README.md",
  images: [],
  runs: [
    {
      app: "darktable",
      tasks: [
        {
          task: "Show 20 new raw photos",
          ms: [874, 933, 901, 962, 926],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [1935, 2133, 2100, 2034, 2012],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [16639, 17734, 17436, 16016, 16016],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Lightroom Classic",
      tasks: [
        {
          task: "Show 20 new raw photos",
          ms: [9013, 8854, 9124, 9142, 8963],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [2856, 2873, 2872, 2879, 2867],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [8952, 8747, 8952, 8746, 8561],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "RawTherapee",
      tasks: [
        {
          task: "Show 20 new raw photos",
          ms: [441, 421, 384, 419, 433],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [16368, 16188, 16166, 16210, 16185],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [66513, 66214, 66232, 66678, 66152],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "LightCraft",
      tasks: [
        {
          task: "Show 20 new raw photos",
          ms: [3765, 3709, 3664, 3637, 3694],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [7152, 7143, 7113, 7107, 7084],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [389002, 391262, 386963, 388578, 390454],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

export const lightroomPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs with 20 raw photos · five rounds each · December 31, 2026",
  evidence: "How we timed it, and every run",
};

export const rapidRawTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  scope: "20 RAW photos on one Mac · December 28, 2026",
  summary:
    "**RapidRAW exported the batch fastest.** RawTherapee showed the new photos first. RapidRAW’s exports looked a little brighter than darktable’s and LightCraft’s at the same setting.\n\nLightCraft Desktop is the maker’s Mac app. Get installs the web edition shown in the Lightroom comparison. Lightroom didn’t take part here.",
  method:
    "We alternated RapidRAW 1.7.5, darktable 5.8.0, RawTherapee 5.13 and LightCraft Desktop 0.24.0 on one Mac and used the median of five rounds. Each editor applied +1.00 to the same 20 photos, but the brightness controls differ. Each export produced 20 full-size files, 8-bit JPEGs or 16-bit TIFFs. The TIFF times varied most in darktable, from 24.7 to 34.3 seconds. The Lightroom comparison is a different run, with LightCraft’s web edition, 0.23.0.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/lightroom-classic-darktable-rawtherapee/rapidraw.md",
  images: [],
  runs: [
    {
      app: "RapidRAW",
      tasks: [
        {
          task: "Show 20 new raw photos",
          ms: [857, 855, 858, 840, 840],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [2174, 2113, 2361, 2038, 2073],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [14275, 14176, 14069, 14420, 14219],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size TIFFs",
          ms: [15253, 15046, 15279, 15151, 14715],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "darktable",
      tasks: [
        {
          task: "Show 20 new raw photos",
          ms: [424, 446, 424, 441, 424],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [3269, 2603, 3559, 2991, 3359],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [16205, 16141, 16259, 16285, 16228],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size TIFFs",
          ms: [24674, 34271, 26488, 25608, 24914],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "RawTherapee",
      tasks: [
        {
          task: "Show 20 new raw photos",
          ms: [189, 223, 188, 195, 227],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [16635, 16586, 16776, 16658, 16644],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [66494, 65385, 65658, 65358, 64905],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size TIFFs",
          ms: [67486, 71349, 70995, 66840, 68474],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "LightCraft Desktop",
      tasks: [
        {
          task: "Show 20 new raw photos",
          ms: [1488, 1496, 1458, 1517, 1467],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [2644, 2643, 3131, 2464, 2516],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [24905, 24890, 25172, 24983, 25059],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size TIFFs",
          ms: [23507, 23752, 23975, 23647, 23521],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
