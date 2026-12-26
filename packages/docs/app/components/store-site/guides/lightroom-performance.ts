import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "darktable brightened 20 raw photos in about a second and a half, a second quicker than Lightroom Classic. Exporting them as full-size JPEGs took about 16 seconds in darktable and about eight in Lightroom Classic. RawTherapee was far behind in both, with about sixteen and a half seconds and a little over a minute. Lightroom Classic took about five and a half seconds to show the new photos. RawTherapee and darktable took half a second or less. RawTherapee only opens the folder, while darktable and Lightroom Classic add the photos to their library. LightCraft showed the new photos in about 4.4 seconds, quicker than Lightroom Classic, and brightened them in about six, quicker than RawTherapee. It took about six and a half minutes to export all 20 as full-size JPEGs. For a big export, Lightroom Classic saves the most time.";
const method =
  "We timed darktable 5.8.0 and Lightroom Classic 16.1 on Dec 25, 2026, and RawTherapee 5.13 on Dec 24, 2026, on three Mac minis of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2). We timed our own Agent-Native web build of LightCraft 0.23.0 (published in Agent-Native Desktop 0.2.2233), which includes our patch for the large-RAW export crash; LightCraft’s own release doesn’t include that fix, and Get on this page is still paused. We ran it in Google Chrome 159.0.8154.113 on Dec 26, 2026, on a fourth Mac mini of the same model. In a standard speed check across all four Macs, processor speed stayed within 0.6% (0.05% single-core, 0.59% multi-core) and disk writes within 8.0%, inside our limits of 5% for the processor and 25% for the disk. RawTherapee was timed with an earlier build of our timer, with the same rules. Each app got the same 20 raw photos from Canon, Sony, Nikon and Fujifilm cameras. The middle time counts. All four apps did every job five times. JPEGs were saved at quality 90 in sRGB. The clock stops when the picture has stopped changing or the last file is complete. Each app gets a tenth of a second per job without a deduction. A separate reader checked the pictures from darktable, Lightroom Classic and RawTherapee without seeing the times. We checked LightCraft’s end pictures and exported files before opening its times.";
const limits =
  "Showing new photos runs until all 20 thumbnails are finished. RawTherapee only opens the folder. darktable and Lightroom Classic add the photos to their library. Lightroom Classic’s time starts when our timer hands it the folder, because it doesn’t open the folder by itself. That handover counts in its time. RawTherapee’s starts with a click on its folder, and darktable’s with “add to library...”. The handover took 0.05 seconds. Without it, Lightroom Classic’s score is 32.3, still a D. Brightening means pasting +1.00 onto all 20 photos, until every thumbnail shows its new version. darktable shows the brighter photos as 1.70, because it gives every raw photo 0.70 by itself. We emptied RawTherapee’s saved thumbnails before every round. Lightroom Classic and darktable started every round with an empty library. LightCraft ran in Google Chrome 159.0.8154.113 as its web edition, starting with an empty library in Square Grid sorted by file name. We applied +1.00 exposure to one photo and pasted it onto all 20. It exported full-size sRGB JPEGs at quality 90 with no sharpening. We turned off the tooltips in Lightroom Classic and darktable, which otherwise appear while the pointer rests on a button. We chose eight photos in a row in darktable instead of its usual five, so that all 20 were on screen. The apps’ JPEG quality scales differ, so quality 90 isn’t exactly the same setting in all four. If any of the Macs were 5% faster or slower, all letters would stay the same. The timer was set to stop if another app took over, but we didn’t record whether something briefly covered the window. Lightroom Classic’s import settings were checked in practice, not again in every round.";

export const lightroomTrial: Trial = {
  fullGroup: true,
  ownSession: ["LightCraft"],
  timedAs: { "Adobe Lightroom": "Lightroom Classic" },
  gradeNotes: {
    "Lightroom Classic":
      "darktable earned a C, and Lightroom Classic, RawTherapee and LightCraft a D. darktable was quickest at brightening the photos, and Lightroom Classic at exporting them. Lightroom Classic took the longest to show a new folder, RawTherapee the longest to brighten the photos, and LightCraft by far the longest to export them. We timed Lightroom Classic, the desktop app covered by the same Adobe plan. The newer Lightroom app wasn’t timed, because it opens the signed-in account’s own library. Lightroom Classic’s speed grade counts toward Lightroom’s overall score.",
    darktable:
      "darktable brightened 20 raw photos quickest, but needed about twice as long as Lightroom Classic to export them.",
    LightCraft:
      "LightCraft showed the new photos quicker than Lightroom Classic and brightened them quicker than RawTherapee, but exporting 20 full-size JPEGs in Google Chrome 159.0.8154.113 took about six and a half minutes. We timed our own Agent-Native web build of LightCraft 0.23.0 (published in Agent-Native Desktop 0.2.2233), which includes our patch for the large-RAW export crash; LightCraft’s own release doesn’t include that fix, and Get on this page is still paused.",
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
          ms: [506, 489, 485, 500, 495],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [1410, 1527, 1592, 1492, 1743],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [16073, 15986, 15956, 16375, 16355],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Lightroom Classic",
      tasks: [
        {
          task: "Show 20 new raw photos",
          ms: [5525, 5508, 5586, 5579, 5591],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [2569, 2612, 2595, 2592, 2512],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [8629, 8270, 8313, 8460, 8314],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "RawTherapee",
      tasks: [
        {
          task: "Show 20 new raw photos",
          ms: [202, 177, 196, 185, 205],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [16444, 16586, 16554, 16581, 16574],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [65960, 66256, 66147, 66213, 66337],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "LightCraft",
      tasks: [
        {
          task: "Show 20 new raw photos",
          ms: [4441, 4449, 4461, 4447, 4437],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Brighten 20 raw photos by one stop",
          ms: [5975, 6008, 5884, 5892, 5981],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 20 raw photos as full-size JPEGs",
          ms: [391252, 389830, 389834, 392901, 393278],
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
    "Median times for three jobs with 20 raw photos · five rounds each · December 24 to 26, 2026",
  evidence: "How we timed it, and every run",
};
