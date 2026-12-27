import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about Helio, most useful first. */
export const helioHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "I must say, my favourite feature so far is the chord suggestion wheel (dunno if this interface has a name).",
    emphasis: "my favourite feature so far",
    source: "Hacker News, 2017",
    url: "https://news.ycombinator.com/item?id=14216491",
  },
  {
    kind: "good",
    text: "I really liked the UI of this app. It feels very smooth and looks amazing.",
    emphasis: "feels very smooth and looks amazing",
    source: "Hacker News, 2021",
    url: "https://news.ycombinator.com/item?id=28384515",
  },
  {
    kind: "bad",
    text: "Even with all these esoteric features, there is no such thing as, say, Eb. There is only D#.",
    emphasis: "there is no such thing as, say, Eb",
    source: "Hacker News, 2024",
    url: "https://news.ycombinator.com/item?id=38946459",
  },
  {
    kind: "bad",
    text: "I'm trying to get Vital to work with Helio, but this seems to crash the application when I try to run the VST version of the plugin from the app",
    emphasis: "this seems to crash the application",
    source: "GitHub, 2025",
    url: "https://github.com/helio-fm/helio-sequencer/issues/352",
  },
];
