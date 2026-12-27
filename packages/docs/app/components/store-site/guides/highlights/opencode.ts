import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about OpenCode, most useful first. */
export const opencodeHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "I use opencode with local Qwen 3.6 or GLM 4.7 models, running in llama.cpp, and am very happy with it for a lot of coding and code analysis work.",
    emphasis: "am very happy with it",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=48223128",
  },
  {
    kind: "good",
    text: "We finally have unit and integration testing. I've been meaning to set that up for the last 5 years. My take: No one is replacing devs with this anytime soon. You still need a vauge understanding of what you want to achieve to get anything remotely useful out of it.",
    emphasis: "We finally have unit and integration testing",
    source: "Mastodon, 2026",
    url: "https://mastodon.social/@dugite_code/117834492985220407",
  },
  {
    kind: "bad",
    text: "I used to use OpenCode for my API usage, but there are too many issues which have gone unfixed and too many weird issues that I became tired of working around, so I switched to Oh my Pi.",
    emphasis: "too many issues which have gone unfixed",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=50375312",
  },
  {
    kind: "bad",
    text: "Last time I tried OpenCode was on a tiny VPS which stopped responding when OpenCode tried to eat over 2GB of RAM in launch.",
    emphasis: "tried to eat over 2GB of RAM in launch",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=50098853",
  },
];
