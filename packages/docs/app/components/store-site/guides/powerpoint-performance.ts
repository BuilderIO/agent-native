import type { Trial } from "../store-fieldwork";

const summary =
  "**Google Slides saved a long presentation as a PDF much sooner than DeckCraft.** For a PowerPoint file, the advantage flipped, and DeckCraft saved far sooner.";
export const googleSlidesTrial: Trial = {
  summary,
  graded: true,
  metric: "Opening and exporting a 465-slide presentation",
  fullGroup: true,
  platform: "mac",
  scope:
    "Three rounds for opening and jumping and five for each export · Mac · December 27, 2026",
  method:
    "We opened fresh copies of the same 465-slide PowerPoint presentation in Chrome 159 on one Mac. Google Slides ran online and DeckCraft web 0.20.0 ran locally. Google converted the file before timing and lost 310 slide numbers. DeckCraft substituted fonts. Each open was one timed step. We opened the presentation, pressed End about two seconds later, while Google Slides was still loading, and stopped when slide 465 and its logo appeared with its thumbnail selected and, in Google Slides, the button beside the title had appeared. This times opening and jumping to the last slide together, not opening alone. For exports we timed through the completed download. We retried a placeholder PDF from Google in round one. All 20 completed exports had 465 pages or slides and matched the text each app had imported. We alternated which app went first, starting with Google. We ran three rounds and added two for both exports because times varied by more than 15%. Google’s PowerPoint download included the network wait and ranged from 5.1 to 9.1 seconds. The range divided by the median was 65.4% for that download, 23.3% for Google’s PDF and 15.2% for DeckCraft’s PowerPoint file.\n\nDeckCraft was timed in the web edition its makers publish. Get installs Agent-Native’s own build of the same version. It made PDFs faster when we later timed it by itself, so those times don’t count here.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-slides-deckcraft/README.md",
  images: [],
  runs: [
    {
      app: "Google Slides",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [3475, 3246, 3570],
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
          ms: [2429.437, 2441.247, 2426.728],
          rounds: [1, 2, 3],
        },
        {
          task: "Download a PDF",
          ms: [195480.171, 196412.441, 196967.862, 196690.034, 197904.056],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Download a PowerPoint file",
          ms: [181.431, 154.433, 159.035, 181.798, 182.023],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
  apart: true,
};

const powerpointSummary =
  "**PowerPoint saves a long presentation as a PDF far sooner than DeckCraft’s web edition.** DeckCraft duplicates every slide much faster. The two took about the same time to open the deck and reach the last slide. DeckCraft’s PDF export has since become faster.";

const powerpointScope = "Three rounds for each job · Mac · December 30, 2026";

export const powerpointTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  scope: powerpointScope,
  graded: true,
  apart: true,
  metric: "PowerPoint and DeckCraft’s web edition, with duplicating",
  summary: powerpointSummary,
  method:
    "December 30, 2026 · We used PowerPoint for Mac 16.118 and DeckCraft’s web edition 0.20.0 in Chrome, running locally, on one Mac with an M4 Max, with the same 465-slide presentation. We ran three rounds for each job and used the middle time.\n\nOpening is two timed steps added together: opening the file, then pressing End until slide 465 and the slide thumbnails were drawn. Both apps were started fresh for each opening. Duplicating started with Command-D in PowerPoint and a click on Duplicate Selected Slides in DeckCraft, and ended when the thumbnails and slide count had changed. In all three rounds PowerPoint’s thumbnail and slide count were right, but the main view kept showing a different slide. The PDF ended when the complete file was saved. Every PDF had 465 pages.\n\nEach job’s clock starts at the event the app acts on: key presses count from the key going down, and clicks from the button’s release. We counted PowerPoint’s “Best for printing” PDF, which it makes on the Mac.\n\nAfter this test, DeckCraft got a new PDF export. We tried it on December 28 on a different, slower Mac, where the same 465 slides took about 104 seconds. That time isn’t part of the grade.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/powerpoint-deckcraft-web/README.md",
  images: [],
  runs: [
    {
      app: "Microsoft PowerPoint",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [3400, 3381, 3149],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate all 465 slides",
          ms: [1847, 1738, 1838],
          rounds: [2, 3, 5],
        },
        {
          task: "Save as a PDF",
          ms: [3996, 3913, 3924],
          rounds: [2, 3, 5],
        },
      ],
    },
    {
      app: "DeckCraft",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [3068, 3161, 3056],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate all 465 slides",
          ms: [484, 551, 493],
          rounds: [2, 3, 5],
        },
        {
          task: "Save as a PDF",
          ms: [212851, 215928, 219258],
          rounds: [2, 3, 5],
        },
      ],
    },
  ],
};

const threeSummary =
  "**PowerPoint made a PDF of a very long deck soonest**, ahead of Open Slide, with DeckCraft’s web edition far behind. All three were close at opening the deck and reaching the last slide. DeckCraft finished slightly ahead, but that depends on whether we wait for PowerPoint’s Copilot button to appear, so we don’t name a winner. DeckCraft’s PDF export has since become faster.";

const threeScope = "Five rounds for each job · Mac · December 30, 2026";

export const powerpointThreeTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  noSeparateNote: true,
  gradeNotes: {
    "Microsoft PowerPoint":
      "PowerPoint is just under an A. It was an A in our last test. It would be an A if saves were timed until the finished file appears.",
  },
  scope: threeScope,
  summary: threeSummary,
  method:
    "December 30, 2026 · We timed PowerPoint for Mac 16.118, DeckCraft’s web edition 0.20.0 and Open Slide 2.6.0 on one Mac with an M4 Max, with a 465-slide presentation. All three ran in one session. We ran five rounds for each job, changed which app went first and used the middle time.\n\nThis is a new test. In our last one, PowerPoint was already running while the web apps opened in a fresh browser. This time all three started fresh for every round. Each app saved its PDF without duplicating or undoing anything first.\n\nOpening is two timed steps added together: opening the file, then pressing End until slide 465 and the slide thumbnails were drawn and sharp. PowerPoint’s Copilot button appears after that, and we waited for it. Open Slide takes one more click. Clocks start when a key goes down or a click is released. DeckCraft’s notice about missing fonts stays up for about 10 seconds. We didn’t count its disappearance. Both saves end when the file is last written. Every PDF had 465 pages and every PowerPoint copy 465 slides.\n\nIn our last test, saving a .pptx copy replaced duplicating every slide, which Open Slide can’t do. PowerPoint’s and DeckCraft’s duplicating times, 2,334 and 495 milliseconds, were already known then, and PowerPoint lost that job.\n\nOpen Slide can’t open .pptx files, so it used a copy of the deck rebuilt from the same slides, on its local development server. Font embedding was off in PowerPoint’s copy, so it saved without asking a question.\n\nPowerPoint is just under an A. It was an A in our last test. It would be an A if saves were timed until the finished file appears. Google Slides was timed against DeckCraft in a separate test, so it wasn’t compared with PowerPoint directly. Since the version we timed, DeckCraft has a new PDF export. We tried it on December 28 on a different, slower Mac, where the same 465 slides took about 104 seconds. That time isn’t part of the grade.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/powerpoint-three-apps/README.md",
  images: [],
  runs: [
    {
      app: "Microsoft PowerPoint",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [2948, 3392, 3268, 3086, 3334],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save as a PDF",
          ms: [3723, 4032, 3796, 3625, 3915],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save a .pptx copy",
          ms: [481, 528, 460, 583, 585],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "DeckCraft",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [2975, 2950, 3094, 2962, 3004],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save as a PDF",
          ms: [207668, 207982, 205667, 210847, 207237],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save a .pptx copy",
          ms: [231, 321, 272, 241, 289],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Open Slide",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [3340, 3510, 3366, 3348, 3383],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save as a PDF",
          ms: [8620, 9056, 8686, 8542, 8790],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Save a .pptx copy",
          ms: [2119, 2182, 2124, 2217, 2308],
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
