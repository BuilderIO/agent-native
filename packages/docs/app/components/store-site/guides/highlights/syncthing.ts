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
    text: "As side note, Syncthing is an amazing piece of software. I sync everything for my other devices into a central PC and from there I do the backups.",
    emphasis: "Syncthing is an amazing piece of software",
    source: "Hacker News, 2026",
    url: "https://news.ycombinator.com/item?id=48186974",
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
    text: "it's not perfect, pretty much needs a central server you manage",
    emphasis: "pretty much needs a central server you manage",
    source: "Hacker News, 2022",
    url: "https://news.ycombinator.com/item?id=32706097",
  },
];
