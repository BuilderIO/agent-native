import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about drawDB, most useful first. */
export const drawdbHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "I recently had to upgrade the DB schema of a small project of mine and could not find a tool to do it that didn't have a ridiculous limit of 10 Tables on the Free Tier. But this Project does it astoundingly well…",
    source: "Bluesky, 2025",
    url: "https://bsky.app/profile/tomellm.bsky.social/post/3lnvj3wjbxk2l",
  },
  {
    kind: "good",
    text: "However, there's another option that I find really nice: you can get a visual of the tables and relationships of any existing application in a few seconds from an .sql file that you import into drawdb-app.",
    source: "avonture.be, 2024",
    url: "https://www.avonture.be/blog/drawdb-app/",
  },
  {
    kind: "bad",
    text: "I tried it with a mysql project that has ~150 tables, which I have been struggling to find a good way to visualize in general, but it became extremely slow and overlapped a lot of information so it was basically unreadable/unusable.",
    source: "Hacker News, 2025",
    url: "https://news.ycombinator.com/item?id=43635494",
  },
];
