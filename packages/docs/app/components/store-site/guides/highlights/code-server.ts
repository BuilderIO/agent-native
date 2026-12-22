import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about VS Code (OSS), most useful first. */
export const vsCodeOssHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "If you offload the computer to the cloud, and don't need to do anything graphically intense, it makes daily driving an underpowered tablet very easy.",
    source: "Hacker News, 2024",
    url: "https://news.ycombinator.com/item?id=41366672",
  },
  {
    kind: "good",
    text: "I use it a lot on my Boox tablet with a bluetooth keyboard and it works great.",
    source: "Hacker News, 2023",
    url: "https://news.ycombinator.com/item?id=37278264",
  },
  {
    kind: "good",
    text: 'I\'ve been running "VSCode" via code-server as a self-hosted solution so I can fire up an IDE on any device including my iPad.',
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=46502971",
  },
  {
    kind: "bad",
    text: "I had too many issues with code-server and vscodium and such when it came to proprietary extensions unfortunately, and my actual dev machine is in the cloud so I rely on the Remote Dev extension.",
    source: "Hacker News, 2023",
    url: "https://news.ycombinator.com/item?id=37402015",
  },
  {
    kind: "bad",
    text: "So when you switch from editor to webpage, it will often suspend your editor, forcing it to refresh when you flip back to it and you lose the ssh connection, debugger, or whatever else you have running.",
    source: "Hacker News, 2023",
    url: "https://news.ycombinator.com/item?id=36533442",
  },
  {
    kind: "bad",
    text: "Using code-server in iPad Safari means Cmd+N etc. won't work and also losing very precious display real estate to Safari's UI.",
    source: "Hacker News, 2021",
    url: "https://news.ycombinator.com/item?id=29027498",
  },
];
