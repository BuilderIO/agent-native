import type { Trial } from "../store-fieldwork";

const summary =
  "For a PDF of the 465-slide deck, Google Slides finished in under 20 seconds and DeckCraft needed over three minutes. Saving a PowerPoint file reversed the result. DeckCraft finished almost instantly and Google Slides needed about six seconds.";
export const googleSlidesTrial: Trial = {
  summary,
  graded: true,
  metric: "Opening and exporting a 465-slide presentation",
  fullGroup: true,
  platform: "mac",
  scope:
    "Three rounds for opening and five for each export · Mac · December 27, 2026",
  method:
    "We opened fresh copies of the same 465-slide PowerPoint presentation in Chrome 159 on one Mac. Google Slides ran online and DeckCraft web 0.20.0 ran locally. Google converted the file before timing and lost 310 slide numbers. DeckCraft substituted fonts. We stopped when the last slide and its logo appeared with its thumbnail selected. For exports we timed through the completed download. We retried a placeholder PDF from Google in round one. All 20 completed exports had 465 pages or slides and matched the text each app had imported. We alternated which app went first, starting with Google. We ran three rounds and added two for both exports because times varied by more than 15%. Google’s PowerPoint download included the network wait and ranged from 5.1 to 9.1 seconds. The range divided by the median was 65.4% for that download, 23.3% for Google’s PDF and 15.2% for DeckCraft’s PowerPoint file.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-slides-deckcraft/README.md",
  images: [],
  runs: [
    {
      app: "Google Slides",
      tasks: [
        {
          task: "Open and jump to slide 465",
          ms: [2056.697, 2358.988, 2218.162],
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
  "**DeckCraft duplicated 31 slides in about a third of the time PowerPoint needed.** PowerPoint saved the file in half the time. Both opened it in about three seconds.";

export const powerpointTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  scope:
    "Three rounds for saving and five for opening and duplicating · Mac · December 27, 2026",
  gradeNotes: {
    "Microsoft PowerPoint":
      "The Mac comparison covers opening, duplicating and saving a 31-slide presentation in PowerPoint and DeckCraft.",
    DeckCraft:
      "DeckCraft’s grade applies to the Mac app alongside PowerPoint for Mac. Agent-Native installs the web edition.",
    "Google Slides":
      "This comparison covers opening and exporting a 465-slide deck on one Mac. Google Slides ran online and DeckCraft ran locally. PowerPoint was outside this comparison.",
  },
  separateGradeSources: {
    shared: "DeckCraft",
    other: "Microsoft PowerPoint",
    extra: "Google Slides",
    sentence:
      "PowerPoint’s grade compares it with DeckCraft’s Mac app. Google Slides’ grade compares it with DeckCraft’s web edition on a 465-slide deck. You can’t compare the two grades directly.",
  },
  summary: powerpointSummary,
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
};
