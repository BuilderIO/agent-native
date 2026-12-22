import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about PostHog, most useful first. */
export const posthogHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "Main advantage: we can have one tool for marketing analytics and product analytics.",
    source: "Bluesky, 2026",
    url: "https://bsky.app/profile/dumay-sacha.bsky.social/post/3mh6mmb6m552k",
  },
  {
    kind: "good",
    text: "I can ask it a product question, ask it to slice and dice data, etc and it does a really good job of sifting through my events, doing analysis, building dashboards, etc.",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=48848707",
  },
  {
    kind: "good",
    text: "Session replays — watching real users navigate TinyFormat is worth more than any survey. You see the exact moment someone gets confused and bounces.",
    source: "Bluesky, 2026",
    url: "https://bsky.app/profile/alvivanco.com/post/3mgiluplmv72m",
  },
  {
    kind: "bad",
    text: "I love PostHog (and using in almost all of our web assets/products) but it is overkill for most usage, especially small and personal projects/websites/apps.",
    source: "Hacker News, 2024",
    url: "https://news.ycombinator.com/item?id=40437019",
  },
  {
    kind: "bad",
    text: "Like the simplest queries can take a dozen seconds or so. Also, I seem to be losing a lot of screen recording for non-bot like traffic.",
    source: "Hacker News, 2025",
    url: "https://news.ycombinator.com/item?id=45217788",
  },
  {
    kind: "bad",
    text: "I recently had to turn off posthog on my app, it was collecting so much information that wasn't needed that it was making my app unusably slow.",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=48848400",
  },
];
