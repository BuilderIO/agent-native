import type { Trial } from "../store-fieldwork";

const summary =
  "Google Slides made the PDF in 19 seconds. DeckCraft took over three minutes, but saved a PowerPoint file in 0.18 seconds against Google’s 6.11 seconds.";
export const googleSlidesTrial: Trial = {
  summary,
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
  gradeNotes: {
    "Google Slides":
      "We timed opening and exporting a 465-slide deck against DeckCraft on one Mac. Google Slides ran online and DeckCraft ran locally. PowerPoint was outside this test.",
  },
  apart: true,
};
