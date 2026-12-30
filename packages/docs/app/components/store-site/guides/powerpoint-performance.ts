import type { Trial } from "../store-fieldwork";

const summary =
  "**Google Slides saved a long presentation as a PDF much sooner than DeckCraft.** For a PowerPoint file, the advantage flipped, and DeckCraft saved far sooner.";
export const googleSlidesTrial: Trial = {
  summary,
  graded: true,
  metric: "Opening and exporting a 465-slide presentation",
  fullGroup: true,
  platform: "mac",
  // DeckCraft ran a day after Google Slides, on another Mac of the same model.
  ownSession: ["DeckCraft"],
  scope:
    "Three rounds for opening and five for each export · Mac · December 27 and 28, 2026",
  method:
    "We opened fresh copies of the same 465-slide PowerPoint presentation in Chrome 159. Google Slides ran online and DeckCraft web 0.20.0 ran locally. Google Slides’ times are from December 27, 2026 and DeckCraft’s from December 28, on two Mac minis of the same model, each with an M4 chip and 16 GB of memory.\n\nBoth apps ran on December 27, but DeckCraft in the edition its makers publish. Get installs Agent-Native’s own build, which makes PDFs in about half the time, so we timed that one instead. To compare the two Macs, we first ran the makers’ edition once on the second one. It made the PDF in 195.9 seconds, against 196.7 on the first Mac, and the other two jobs were also close.\n\nGoogle converted the file before timing and lost 310 slide numbers. DeckCraft substituted fonts. On the pages we compared, the pictures in the two DeckCraft PDFs looked the same at 200% zoom. Get’s build uses a bolder font, so some labels wrap onto an extra line. We stopped when the last slide and its logo appeared with its thumbnail selected. For exports we timed through the completed download, and every counted file had 465 pages or slides. We retried a placeholder PDF from Google in round one. We ran three rounds and added two for both exports, because Google’s times varied by more than 15%. Google’s PowerPoint download included the network wait and ranged from 5.1 to 9.1 seconds. The range divided by the median was 65.4% for that download, 23.3% for Google’s PDF and 28.4% for its opening. For DeckCraft it was 12.2% for the PowerPoint file and under 1% for the PDF.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-slides-deckcraft/README.md",
  images: [],
  runs: [
    {
      app: "Google Slides",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [2056.697, 2725, 2352],
          rounds: [1, 2, 3],
        },
        {
          task: "Download a PDF",
          ms: [22395.119, 19014.267, 17897.731, 19320.28, 21398.197],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Download a PowerPoint file",
          ms: [5143.06, 5707.388, 6420.918, 9140.878, 6111.533],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "DeckCraft",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [2506, 2550, 2467],
          rounds: [1, 2, 3],
        },
        {
          task: "Download a PDF",
          ms: [100263, 100441, 100577, 100031, 100596],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Download a PowerPoint file",
          ms: [178, 194, 180, 199, 177],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
  apart: true,
};

const powerpointSummary =
  "**PowerPoint saves a long presentation as a PDF far sooner than DeckCraft’s web edition, and opens the deck a little sooner.** DeckCraft duplicates every slide much faster. DeckCraft’s PDF export has since become faster.";

const powerpointScope = "Five rounds for each job · Mac · December 27, 2026";

export const powerpointTrial: Trial = {
  retiming: "open",
  fullGroup: true,
  platform: "mac",
  scope: powerpointScope,
  graded: true,
  apart: true,
  metric: "PowerPoint and DeckCraft’s web edition, with duplicating",
  summary: powerpointSummary,
  method:
    "December 27, 2026 · We used PowerPoint for Mac 16.118 and DeckCraft’s web edition 0.20.0 in Chrome, running locally, on one Mac with an M4 Max. Both opened fresh copies of the same 465-slide presentation, and we alternated which app went first. We used the middle time for each job.\n\nOpening is two timed steps added together: opening the file, then pressing End until slide 465 was drawn. Duplicating started with Command-D in PowerPoint and a click on Duplicate Selected Slides in DeckCraft, and ended when the screen stopped changing. The PDF ended when the complete file was saved. Every PDF had 465 pages.\n\nPowerPoint offers two kinds of PDF. We counted “Best for printing”, which it makes on the Mac. In five earlier rounds our click missed that choice and Microsoft’s online service made the file, in 20 to 58 seconds. We don’t count those times, and both grades would be the same with them.\n\nOther work was running on this Mac, so we started a job only when the processor was at least half idle. We ran five rounds because times varied by more than 15%. The range divided by the median was 43.2% for PowerPoint’s duplicating, 20.6% for DeckCraft’s and 15.5% for PowerPoint’s PDF. Saving and undoing took under a second in both apps, too quick to grade.\n\nAfter this test, DeckCraft got a new PDF export. We tried it on December 28 on a different, slower Mac, where the same 465 slides took about 104 seconds. That time isn’t part of the grade.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/powerpoint-deckcraft-web/README.md",
  images: [],
  runs: [
    {
      app: "Microsoft PowerPoint",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [2271, 2383, 2297, 2168, 2126],
          rounds: [2, 3, 4, 5, 6],
        },
        {
          task: "Duplicate all 465 slides",
          ms: [2138, 2001, 3009, 2334, 2340],
          rounds: [2, 3, 4, 5, 6],
        },
        {
          task: "Save as a PDF",
          ms: [4166, 4907, 4287, 4773, 4900],
          rounds: [6, 7, 8, 9, 10],
        },
      ],
    },
    {
      app: "DeckCraft",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [3163, 3217, 3201, 3360, 3206],
          rounds: [2, 3, 4, 5, 6],
        },
        {
          task: "Duplicate all 465 slides",
          ms: [562, 506, 495, 460, 473],
          rounds: [2, 3, 4, 5, 6],
        },
        {
          task: "Save as a PDF",
          ms: [219899, 220932, 220190, 221704, 222179],
          rounds: [6, 7, 8, 9, 10],
        },
      ],
    },
  ],
};

const threeSummary =
  "**PowerPoint made a PDF of a very long deck soonest**, ahead of Open Slide, with DeckCraft’s web edition far behind. DeckCraft saved a PowerPoint file a little sooner than PowerPoint, and PowerPoint opened the deck first. DeckCraft’s PDF export has since become faster.";

const threeScope =
  "Three or five rounds for each job · Mac · December 27 and 28, 2026";

export const powerpointThreeTrial: Trial = {
  retiming: "open",
  fullGroup: true,
  platform: "mac",
  noSeparateNote: true,
  // Open Slide ran the first two jobs a day after the other two apps.
  ownSession: ["Open Slide"],
  scope: threeScope,
  summary: threeSummary,
  method:
    "We timed PowerPoint for Mac 16.118, DeckCraft’s web edition 0.20.0 and Open Slide 2.6.0 on one Mac with an M4 Max, with a 465-slide presentation, and used the middle time for each job. Opening and jumping to the last slide, and saving a PDF, were timed for PowerPoint and DeckCraft on December 27 over five rounds. Open Slide’s runs of those jobs, and every app’s PowerPoint file save, ran on December 28.\n\nThe first plan’s third job was duplicating every slide. Open Slide can’t do that, so saving a .pptx copy replaced it, chosen before anyone timed the save. PowerPoint’s and DeckCraft’s duplicating times, 2,334 and 495 milliseconds, were already known, and PowerPoint lost that job.\n\nOpen Slide can’t open .pptx files, so it used a copy of the deck rebuilt from the same slides, on its local development server. Its opening takes one more click. Font embedding was off in PowerPoint’s copy, so it saved without asking a question.\n\nSave times varied by 74% in PowerPoint, 95% in DeckCraft and 21% in Open Slide. We repeated two save rounds because other work on the Mac differed too much between the apps, by a limit set beforehand and checked after the times were recorded. Leaving out one of the five save rounds, or counting the two we repeated, would give PowerPoint a B. Google Slides was timed against DeckCraft in a separate test, so it wasn’t compared with PowerPoint directly. After this test, DeckCraft got a new PDF export. We tried it on December 28 on a different, slower Mac, where the same 465 slides took about 104 seconds. That time isn’t part of the grade.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/powerpoint-three-apps/README.md",
  images: [],
  runs: [
    {
      app: "Microsoft PowerPoint",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [2271, 2383, 2297, 2168, 2126],
          rounds: [2, 3, 4, 5, 6],
        },
        {
          task: "Save as a PDF",
          ms: [4166, 4907, 4287, 4773, 4900],
          rounds: [6, 7, 8, 9, 10],
        },
        {
          task: "Save a .pptx copy",
          ms: [450, 513, 831, 570, 506],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "DeckCraft",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [3163, 3217, 3201, 3360, 3206],
          rounds: [2, 3, 4, 5, 6],
        },
        {
          task: "Save as a PDF",
          ms: [219899, 220932, 220190, 221704, 222179],
          rounds: [6, 7, 8, 9, 10],
        },
        {
          task: "Save a .pptx copy",
          ms: [255, 385, 239, 535, 312],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Open Slide",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [3444, 3459, 3557],
          rounds: [1, 2, 3],
        },
        {
          task: "Save as a PDF",
          ms: [8811, 8758, 8823],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a .pptx copy",
          ms: [2286, 2304, 2310, 2398, 2763],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

const macAppSummary =
  "**DeckCraft duplicated slides much sooner than PowerPoint.** PowerPoint saved the file sooner. Both opened it about equally fast.";

export const deckcraftMacTrial: Trial = {
  graded: true,
  metric:
    "Opening, duplicating and saving a 31-slide presentation in DeckCraft’s Mac app",
  fullGroup: true,
  platform: "mac",
  scope:
    "Three rounds for saving and five for opening and duplicating · Mac · December 27, 2026",
  summary: macAppSummary,
  method:
    "December 27, 2026 · We used PowerPoint for Mac 16.118 and DeckCraft’s Mac app 0.20.0 on one Mac with an M4 Max. Both opened fresh copies of the same 66 MB presentation with 31 slides, and we alternated which app went first. We used the middle time for each job.\n\nOpening ended when the first slide and the slide list were fully drawn. We read that from the saved screen recordings, because DeckCraft’s update notice and a PowerPoint welcome tip sometimes changed the screen later. In round 11 the notice arrived with the finished slide, so DeckCraft’s time includes it. Duplicating started with Command-D in PowerPoint and a click on Duplicate Selected Slides in DeckCraft, and ended when the slide list stopped changing. For saving, we changed a word throughout the deck, pressed Command-S and waited for the finished file.\n\nOther work was running on this Mac. We planned to count a round only if the processor was at least half idle before each job. We dropped rounds 8 and 9 for that reason, and round 6 was incomplete. We ran five rounds for opening and duplicating because their times varied by more than 15%. We kept round 13 for duplicating even though the Mac was busier than our limit before DeckCraft’s turn. Without it, both grades stay the same. We also tried replacing a word throughout the deck, but both apps finished in under 0.4 seconds, too quick to grade.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/powerpoint-deckcraft/README.md",
  images: [],
  runs: [
    {
      app: "Microsoft PowerPoint",
      tasks: [
        {
          task: "Open a 31-slide presentation",
          ms: [3133, 2990, 2795, 3551, 3885],
          rounds: [2, 3, 4, 10, 11],
        },
        {
          task: "Duplicate all 31 slides",
          ms: [3127.3, 3135.1, 1536, 1604.5, 1735.6],
          rounds: [5, 7, 10, 13, 14],
        },
        {
          task: "Save the changed presentation",
          ms: [604.3, 682.6, 653.3],
          rounds: [2, 3, 4],
        },
      ],
    },
    {
      app: "DeckCraft",
      tasks: [
        {
          task: "Open a 31-slide presentation",
          ms: [2786, 2848, 962, 2730, 3058],
          rounds: [2, 3, 4, 10, 11],
        },
        {
          task: "Duplicate all 31 slides",
          ms: [579.5, 598.8, 574.3, 550.7, 572],
          rounds: [5, 7, 10, 13, 14],
        },
        {
          task: "Save the changed presentation",
          ms: [1465.2, 1313.3, 1292.1],
          rounds: [2, 3, 4],
        },
      ],
    },
  ],
  apart: true,
};

export const powerpointPerformance = {
  summary: threeSummary,
  method: powerpointThreeTrial.method,
  limits:
    "This is one long, picture-heavy deck. With 31 slides, PowerPoint and DeckCraft’s Mac app opened in about the same time. We didn’t compare playing a slide show.",
  scope: threeScope,
  evidence: "How we timed it, and every run",
};

const impressSummary =
  "**LibreOffice Impress made a PDF of a very long deck much sooner than DeckCraft**, and Open Slide was sooner still. DeckCraft was first to open the deck and reach the last slide, followed by Impress and then Open Slide, and DeckCraft was quickest to save a PowerPoint copy. Impress and Open Slide came out about level overall. PowerPoint wasn’t timed in this test, so don’t compare Impress’s grade with PowerPoint’s.";

export const impressTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  metric: "LibreOffice Impress, DeckCraft and Open Slide",
  scope: "Three rounds for each job · Mac · December 30, 2026",
  summary: impressSummary,
  method:
    "December 30, 2026 · We used LibreOffice Impress 26.8.4.1, the edition of DeckCraft 0.20.0 that Get installs and Open Slide 2.6.0 on one Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2. DeckCraft and Open Slide ran in Chrome 159.0.8154.113, from the same Mac. The apps took turns for three rounds, and we used the middle time for each job. The most any job varied was 3%.\n\nImpress and DeckCraft opened a fresh copy of the same 465-slide PowerPoint file each time. Open Slide can’t open those, so it used a copy of the deck rebuilt in its own format. We added up the time to open the deck and the time to jump to the last slide. Open Slide needed one more click for the jump. Together, the two took DeckCraft 2.7 seconds, Impress 3.9 and Open Slide 4.6. Timing started when a key went down or a click was pressed, so click times include the roughly 35 ms the button was held. Opening and jumping ended when the slide, every visible thumbnail and the rest of the app window had finished changing. Both exports ended when the finished file stopped growing. Every PDF had 465 pages and every PowerPoint copy 465 slides.\n\nWe left PowerPoint out because this Mac had no license for it. PowerPoint’s own times on this page come from a faster Mac, so the times can’t be compared directly. The PDFs were 38 MB from Impress, 55 MB from Open Slide and 285 MB from DeckCraft. Leaving out any one round gives the same letters.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/impress-deckcraft-open-slide/README.md",
  images: [],
  runs: [
    {
      app: "LibreOffice Impress",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [3874, 3918, 3919],
          rounds: [1, 2, 3],
        },
        {
          task: "Save as a PDF",
          ms: [29763, 29846, 29791],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a .pptx copy",
          ms: [687, 682, 680],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "DeckCraft",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [2744, 2798, 2736],
          rounds: [1, 2, 3],
        },
        {
          task: "Save as a PDF",
          ms: [99277, 99481, 99451],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a .pptx copy",
          ms: [411, 414, 425],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Open Slide",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [4562, 4557, 4578],
          rounds: [1, 2, 3],
        },
        {
          task: "Save as a PDF",
          ms: [7853, 7767, 7782],
          rounds: [1, 2, 3],
        },
        {
          task: "Save a .pptx copy",
          ms: [2259, 2245, 2244],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
