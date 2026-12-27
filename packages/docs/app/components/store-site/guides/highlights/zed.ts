import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about Zed, most useful first. */
export const zedHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "I switched to Zed about three months ago, and honestly, I’m loving it. It just works, it doesn’t lag, and it doesn’t eat all my RAM.",
    emphasis: "It just works, it doesn’t lag",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=47952818",
  },
  {
    kind: "good",
    text: 'I switched from VSCode to Zed and clicked the "disable AI" button so gd fast. Bliss.',
    emphasis: "so gd fast. Bliss.",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=46499642",
  },
  {
    kind: "good",
    text: 'The multibuffer result is so nice for "hands-on" search and replace.',
    emphasis: "The multibuffer result is so nice",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=47949703",
  },
  {
    kind: "bad",
    text: "I really want to use Zed, their technical approach and product design seem great. However, I had to stop using it after a few months because the Typescript LSP was just unbearably slow. An order of magnitude slower than VSCode, often more than 10 seconds to typecheck a change.",
    emphasis: "the Typescript LSP was just unbearably slow",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=47958511",
  },
  {
    kind: "bad",
    text: "I really like Zed, and I want to use it but I keep going back to VSCode when I need to be productive on my code instead of messing with my editor.",
    emphasis: "keep going back to VSCode",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=46588830",
  },
  {
    kind: "bad",
    text: "Maybe I just need to get used to it but reviewing code with the git integration is just hard for me to follow; one giant editor with every change in it is just harder for me to grok than showing each file one by one; so it was tiring to review the big changes produced by LLMs.",
    emphasis: "reviewing code with the git integration is just hard",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=47960850",
  },
];
