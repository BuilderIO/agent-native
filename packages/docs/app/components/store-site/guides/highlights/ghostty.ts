import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about Ghostty, most useful first. */
export const ghosttyHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "Most of my day lives in terminals, and Ghostty just feels fast, clean, and out of the way in the best possible sense.",
    emphasis: "feels fast, clean, and out of the way",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=47210436",
  },
  {
    kind: "good",
    text: "Just checked and the config file for my daily use terminal setup is 3 lines long.",
    emphasis: "my daily use terminal setup is 3 lines long",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=48631816",
  },
  {
    kind: "bad",
    text: "I’m probably going to move away from Ghostty because it crashes too much on Linux",
    emphasis: "going to move away from Ghostty because it crashes",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=50364866",
  },
  {
    kind: "bad",
    text: "I had to give up on Ghostty because of its memory leak issue.",
    emphasis: "give up on Ghostty because of its memory leak",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=46461108",
  },
  {
    kind: "bad",
    text: "I really liked ghostty but had to switch back to iTerm because (to my surprise) ghostty didn’t have persistent scrollback, or tmux support, or (I think) the background daemon that keeps iTerm’s UI app independent of its shell sessions and makes restart nondisruptive.",
    emphasis:
      "had to switch back to iTerm because (to my surprise) ghostty didn’t have persistent scrollback",
    source: "Lobsters, 2026",
    url: "https://lobste.rs/c/j5fqjx",
  },
];
