import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about MuseScore Studio, most useful first. */
export const musescoreHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "I've considered using Lilypond, but I really like the autoplay feature in Musescore, as well as the lack of delay between placing notes and seeing the result.",
    emphasis: "I really like the autoplay feature",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=48905377",
  },
  {
    kind: "bad",
    text: "…muse score is incredibly stubborn about making sure that you have exactly the number of notes and durations in each bar.",
    emphasis: "incredibly stubborn about making sure",
    source: "Hacker News, 2022",
    url: "https://news.ycombinator.com/item?id=33992469",
  },
];
