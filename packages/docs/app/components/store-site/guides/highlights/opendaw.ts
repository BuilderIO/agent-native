import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about openDAW, most useful first. */
export const opendawHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "The interface looks excellent, and I'm particularly impressed by the instruments, especially the physical modelling synthesis.",
    emphasis: "The interface looks excellent",
    source: "GitHub, 2026",
    url: "https://github.com/andremichelle/openDAW/issues/589",
  },
  {
    kind: "bad",
    text: "It's a neat idea although I don't see anything indicating it supports VST and I'm not sure if it is even possible in a browser app. I'd need that for it to be useful.",
    emphasis: "I don't see anything indicating it supports VST",
    source: "Hacker News, 2025",
    url: "https://news.ycombinator.com/item?id=45271311",
  },
];
