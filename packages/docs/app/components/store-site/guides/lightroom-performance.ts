import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "Lightroom Classic brightened 20 raw photos in about 2.5 seconds. RawTherapee took about 16.5 seconds. Exporting them as full-size JPEGs took about eight seconds in Lightroom Classic and just over a minute in RawTherapee. RawTherapee showed a new folder much sooner. It opened the folder directly, while Lightroom Classic added the photos to its catalog.";
const method =
  "We timed Lightroom Classic 16.1 on Dec 25, 2026, and RawTherapee 5.13 on Dec 24, 2026, on two Mac minis of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2). In a standard speed check, the two Macs were within 4% of each other. Each app got the same 20 raw photos from Canon, Sony, Nikon and Fujifilm cameras, did every job five times, and the middle time counts. JPEGs were saved at quality 90 in sRGB. The clock stops when the picture has stopped changing or the last file is complete. Each app gets a tenth of a second per job without a deduction. A separate reader checked the pictures without seeing the times.";
const limits =
  "Showing new photos runs until all 20 thumbnails are finished. RawTherapee opens the folder, and Lightroom Classic adds the photos to its catalog. Lightroom Classic’s time starts when our timer hands it the folder, because it doesn’t open the folder by itself. That handover counts in its time. RawTherapee’s starts with a click on its folder. The handover took 0.05 seconds. Without it, Lightroom Classic’s score is 37.7, still a D. Brightening means applying +1.00 to all 20 photos, until every thumbnail shows its new version. We emptied RawTherapee’s saved thumbnails before every round, and Lightroom Classic started every round with an empty catalog. We turned off Lightroom Classic’s tooltips, which otherwise appear while the pointer rests on a button. The apps’ JPEG quality scales differ, so quality 90 isn’t exactly the same setting in both. If one Mac were 5% faster than the other, both letters would stay the same.";

export const lightroomTrial: Trial = {
  fullGroup: true,
  timedAs: { "Adobe Lightroom": "Lightroom Classic" },
  gradeNotes: {
    "Lightroom Classic":
      "Lightroom Classic and RawTherapee both earned a D. Lightroom Classic took much longer to show a new folder, while RawTherapee took much longer to brighten and export the photos. We timed Lightroom Classic, the desktop app covered by the same Adobe plan. The newer Lightroom app wasn’t timed, because it opens the signed-in account’s own library. Lightroom Classic’s speed grade counts toward Lightroom’s overall score.",
  },
  translatedNotes: [
    "speed.lightroomClassicTimed",
    "speed.lightroomClassicGrade",
  ],
  untimedReviewNote:
    "This speed grade is for Lightroom Classic, which we timed beside RawTherapee. It counts toward Lightroom’s overall score. LightCraft wasn’t in that test.",
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/lightroom-classic-rawtherapee/README.md",
  images: [],
  runs: [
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
  ],
};

export const lightroomPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs with 20 raw photos, five rounds each · December 24 and 25, 2026",
  evidence: "How we timed it, and every run",
};
