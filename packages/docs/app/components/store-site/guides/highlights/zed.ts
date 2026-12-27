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
    text: "Been daily-driving Zed since the Linux release after years of Neovim - it's that good.",
    emphasis: "daily-driving Zed since the Linux release after years of Neovim",
    source: "Flathub, 2026",
    url: "https://flathub.org/apps/dev.zed.Zed",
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
    text: "Breaks every update especially remote.",
    emphasis: "Breaks every update especially remote",
    source: "Flathub, 2026",
    url: "https://flathub.org/apps/dev.zed.Zed",
  },
  {
    kind: "bad",
    text: "Maybe I just need to get used to it but reviewing code with the git integration is just hard for me to follow; one giant editor with every change in it is just harder for me to grok than showing each file one by one; so it was tiring to review the big changes produced by LLMs.",
    emphasis: "reviewing code with the git integration is just hard",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=47960850",
  },
];
