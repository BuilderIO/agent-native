import type { ReviewQuote } from "../types";

// i18n-raw-literal-disable-file: Exact quotes, published in English only.

/** What people say about Compositor, most useful first. */
export const compositorHighlights: ReviewQuote[] = [
  {
    kind: "good",
    text: "In an amazing example of the power of modern open source development, I requested the addition of Filter Layers, (like adjustment layers but for blurs and sharpening) and it was added to the app within a day.",
    emphasis: "added to the app within a day",
    source: "ProVideo Coalition, 2026",
    url: "https://www.provideocoalition.com/roundup-new-software-for-video-editors/",
  },
  {
    kind: "bad",
    text: "It appears that the developer has specifically decided not to support Sequoia OS 15.x, so Compositor will not run on my M1 iMac right now, in spite of it’s being Universal binary.",
    emphasis: "Compositor will not run on my M1 iMac",
    source: "OSXDaily, 2026",
    url: "https://osxdaily.com/2026/09/21/check-out-compositor-for-mac-a-free-lightweight-photoshop-alternative/#comment-12833666",
  },
];
