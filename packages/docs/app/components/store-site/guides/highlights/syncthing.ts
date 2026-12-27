import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about Syncthing, most useful first. */
export const syncthingHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "The way I use it, it's a 1:1 replacement for the way I used Dropbox: a directory of files that are continuously synced across different machines, with a durable central copy that gets regular snapshotted backups.",
    emphasis: "a durable central copy that gets regular snapshotted backups",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=48296473",
  },
  {
    kind: "good",
    text: "I actually moved from Dropbox to Syncthing as I found Syncthing more reliable, as Dropbox would sometimes generate spurious conflicts even between my desktop devices.",
    emphasis: "generate spurious conflicts even between my desktop devices",
    source: "Hacker News, 2023",
    url: "https://news.ycombinator.com/item?id=35583438",
  },
  {
    kind: "good",
    text: "I love syncthing, I have been using it for over a year to backup all my work to my server and never had issues. Except when I tried to run it on my stupid iPad",
    emphasis:
      "never had issues. Except when I tried to run it on my stupid iPad",
    source: "Bluesky, 2026",
    url: "https://bsky.app/profile/nataliethenerd.com/post/3mmttiwdgc22e",
  },
  {
    kind: "bad",
    text: "I get far more sync conflicts with SyncThing than I do with iCloud Drive.",
    emphasis: "far more sync conflicts with SyncThing",
    source: "Hacker News, 2023",
    url: "https://news.ycombinator.com/item?id=37626998",
  },
  {
    kind: "bad",
    text: "I lost my FFVI and Symphony of the night saves ages ago due to a bad Syncthing setup and I’ve not mentally recovered from that rlly",
    emphasis: "saves ages ago due to a bad Syncthing setup",
    source: "Bluesky, 2026",
    url: "https://bsky.app/profile/pfy.ch/post/3mwiqsgz4c22h",
  },
];
