import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pitch: OriginalGuide = {
  slug: "pitch",
  name: "Pitch",
  icon: "/store-preview/brands/pitch.png",
  window: {
    src: "/store-preview/guides/pitch/galaxy-pitch.webp",
    width: 2000,
    height: 1250,
    alt: "A NASA galaxy slide open in Pitch for Mac, with thumbnails on the left",
  },
  slides: [
    {
      src: "/store-preview/guides/pitch/galaxy-pitch.webp",
      alt: "A NASA galaxy slide in Pitch for Mac, with thumbnails on the left and a few tools around the slide.",
      caption:
        "Pitch keeps slides on the left and a few controls around the page. This deck was imported from PowerPoint.",
    },
    {
      src: "/store-preview/guides/pitch/edit-pitch.webp",
      alt: "The title of the galaxy slide selected in Pitch, with a small text toolbar above it.",
      caption: "Pitch puts a small toolbar above whatever text you click.",
    },
    {
      src: "/store-preview/guides/pitch/cover-pitch.webp",
      alt: "The imported NASA cover in Pitch, with a message where the telescope picture should be.",
      caption:
        "Pitch couldn’t import the big telescope picture on this PowerPoint cover, and the black background turned cream. The logo and title came through.",
    },
  ],
  plans:
    "Pitch is **free for up to five people**, with unlimited presentations. Plus is $13 a month for one person. Team is $19 and Business $25 a month for each person. All are paid yearly. Detailed view tracking starts at Team. Prices differ by country and were checked in December 2026.",
  choices: [
    [
      "Google Slides",
      "https://workspace.google.com/products/slides/",
      "for free live editing with anyone",
    ],
    [
      "Slidev",
      "https://sli.dev/",
      "for developers who prefer to write slides in Markdown",
    ],
    [
      "Keynote",
      "https://www.apple.com/keynote/",
      "for polished talks on a Mac, iPhone or iPad",
    ],
  ],
  guideLink: "Compare Pitch alternatives",
  studies: [],
};
