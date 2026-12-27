import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about Memos, most useful first. */
export const memosHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "It's the first note taking app I've went all in on that seems to make time a first-class feature",
    source: "Hacker News, 2025",
    url: "https://news.ycombinator.com/item?id=43434536",
    emphasis: "make time a first-class feature",
  },
  {
    kind: "good",
    text: "This is just personal twitter which is lovely for quick notes and thoughts.",
    source: "Bluesky, March 2025",
    url: "https://bsky.app/profile/vivianlobo.bsky.social/post/3ljwp7seebg26",
    emphasis: "lovely for quick notes and thoughts",
  },
  {
    kind: "good",
    text: "I've been self hosting https://usememos.com/ for the past 6 months on my Tailnet and its been working great without issues",
    source: "Lemmy, September 2026",
    url: "https://lemmy.world/comment/25912321",
    emphasis: "working great without issues",
  },
  {
    kind: "bad",
    text: "Last time I tried usememos I couldn't figure out how you can export the notes, which gave me a bad feeling",
    source: "Lemmy, August 2025",
    url: "https://lemmy.world/comment/19115760",
    emphasis: "couldn't figure out how you can export the notes",
  },
  {
    kind: "bad",
    text: "Recently discovered that other users on my memos instance can't edit notes I've shared to them. They can't even mark checkmarks in lists",
    source: "GitHub, 2026",
    url: "https://github.com/usememos/memos/issues/5994",
    emphasis: "can't even mark checkmarks in lists",
  },
];
