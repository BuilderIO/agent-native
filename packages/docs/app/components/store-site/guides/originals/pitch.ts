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
    },
    {
      src: "/store-preview/guides/pitch/edit-pitch.webp",
      alt: "The title of the galaxy slide selected in Pitch, with a small text toolbar above it.",
    },
  ],
  plans:
    "Pitch is **free for up to five people**, with unlimited presentations. Plus is $13 a month for one person. Team is $19 and Business $25 a month for each person. All are paid yearly. Detailed view tracking starts at Team. Prices differ by country and were checked in December 2026.",
  choices: [
    {
      name: "Google Slides",
      href: "https://workspace.google.com/products/slides/",
      fit: "for free live editing with anyone",
    },
    {
      name: "Slidev",
      href: "https://sli.dev/",
      fit: "for developers who prefer to write slides in Markdown",
    },
    {
      name: "Keynote",
      href: "https://www.apple.com/keynote/",
      fit: "for polished talks on a Mac, iPhone or iPad",
    },
  ],
  guideLink: "Compare Pitch alternatives",
  studies: [
    {
      kind: "images",
      id: "deckcraft-fonts-in-deckcraft",
      heading: "Will the headings still fit on every slide?",
      body: "Scan the thumbnails for tight headings, then open those slides at full size. **DeckCraft for Mac uses installed fonts.** Its documentation warns that the web edition can display boxes instead of Arabic or Hebrew letters. One Mac user also reported trouble with an Arabic font.",
      images: [
        {
          label: "DeckCraft for Mac with the whole talk in view",
          src: "/store-preview/guides/powerpoint/sorter-deckcraft.webp",
          alt: "The NASA deck as a grid of thumbnails in DeckCraft",
        },
      ],
      credit: [
        {
          text: "“Expanding Our View”, NASA and STScI",
          href: "https://svs.gsfc.nasa.gov/14175",
        },
        " · ",
        "The picture shows DeckCraft for Mac.",
        " · ",
        {
          text: "A font that isn’t recognized",
          href: "https://github.com/storytold/deckcraft/issues/2479",
        },
        " · ",
        {
          text: "DeckCraft’s web fonts and language support",
          href: "https://github.com/storytold/deckcraft/blob/v0.20.0/docs/gaps.md#localization",
        },
      ],
    },
  ],
};
