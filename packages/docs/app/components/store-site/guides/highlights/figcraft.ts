import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about FigCraft, most useful first. */
export const figcraftHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "Ive been using Figcraft for a couple months now and its largely replaced Figma. The MCP is solid and Its at the point where Im seriously considering ditching my figma subscription…",
    source: "Bluesky, 2026",
    url: "https://bsky.app/profile/realtechtalk.bsky.social/post/3n54pjqdaz22w",
  },
  {
    kind: "good",
    text: "Most of my time so far spent in this tool was reaching for my regular tools and finding them where Figma keeps them.",
    source: "XDA Developers, 2026",
    url: "https://www.xda-developers.com/ditched-figma-for-free-open-source-clone/",
  },
  {
    kind: "bad",
    text: 'Immediately I import my Figma project into FigCraft (the vibe-coded clone), it says it doesn\'t support patterns, which I am making HEAVY use of in my design; and there is no "keyboard zooms into selection" option. Those are my dealbreakers.',
    source: "Bluesky, 2026",
    url: "https://bsky.app/profile/procodesoftware.bsky.social/post/3n2zle5e6ec23",
  },
  {
    kind: "bad",
    text: "The importer ignores an instance’s own size and its children’s geometry and takes the main component’s.",
    source: "Guillaume Ojardias, 2026",
    url: "https://guillaume.ojardias.info/en/blog/transfer-design-penpot-figcraft-mcp/",
  },
];
