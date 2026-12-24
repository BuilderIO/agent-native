import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const powerpoint: OriginalGuide = {
  slug: "powerpoint",
  name: "Microsoft PowerPoint",
  icon: "/store-preview/brands/powerpoint.png",
  window: {
    src: "/store-preview/guides/powerpoint/galaxy-powerpoint.webp",
    width: 2000,
    height: 1250,
    alt: "A NASA galaxy slide open in PowerPoint for Mac, with the ribbon on top and thumbnails on the left",
  },
  slides: [
    {
      src: "/store-preview/guides/powerpoint/galaxy-powerpoint.webp",
      alt: "A galaxy slide from a NASA talk in PowerPoint for Mac, with the ribbon on top, thumbnails on the left and notes below.",
      caption:
        "PowerPoint keeps the ribbon on top, slide thumbnails on the left and your notes under the slide. Our own screenshot.",
    },
    {
      src: "/store-preview/guides/powerpoint/cover-powerpoint.webp",
      alt: "The cover of the NASA talk in PowerPoint for Mac.",
      caption:
        "PowerPoint shows the deck’s cover with its picture and speaker notes in place. Our own screenshot.",
    },
    {
      src: "/store-preview/guides/powerpoint/edit-powerpoint.webp",
      alt: "The title of the galaxy slide selected in PowerPoint for Mac, with its font shown in the ribbon.",
      caption:
        "Click any text and PowerPoint shows its font and size in the ribbon above. Our own screenshot.",
    },
    {
      src: "/store-preview/guides/powerpoint/sorter-powerpoint.webp",
      alt: "All 31 slides of the NASA deck as a grid in PowerPoint for Mac.",
      caption:
        "PowerPoint’s slide sorter puts the whole deck in one grid. Our own screenshot.",
    },
    {
      src: "/store-preview/guides/powerpoint/transitions-powerpoint.webp",
      alt: "The Transitions tab in PowerPoint for Mac with Fade chosen for the galaxy slide.",
      caption:
        "PowerPoint’s Transitions tab shows each effect as a small picture. Our own screenshot.",
    },
  ],
  plans:
    "Microsoft 365 Personal includes desktop PowerPoint for $9.99 a month or $99.99 a year. PowerPoint on the web is free. Checked December 2026.",
  choices: [
    [
      "LibreOffice Impress",
      "https://www.libreoffice.org/discover/impress/",
      "for a full free office suite that opens PowerPoint files",
    ],
    [
      "Google Slides",
      "https://workspace.google.com/products/slides/",
      "for editing together in a browser",
    ],
    [
      "Keynote",
      "https://www.apple.com/keynote/",
      "for polished talks on a Mac, iPhone or iPad",
    ],
  ],
  guideLink: "Compare PowerPoint alternatives",
  studies: [],
};
