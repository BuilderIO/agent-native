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
      caption: "Our own screenshot.",
    },
    {
      src: "/store-preview/guides/powerpoint/cover-powerpoint.webp",
      alt: "The cover of the NASA talk in PowerPoint for Mac.",
      caption: "Our own screenshot.",
    },
    {
      src: "/store-preview/guides/powerpoint/edit-powerpoint.webp",
      alt: "The title of the galaxy slide selected in PowerPoint for Mac, with its font shown in the ribbon.",
      caption: "Our own screenshot.",
    },
    {
      src: "/store-preview/guides/powerpoint/sorter-powerpoint.webp",
      alt: "All 31 slides of the NASA deck as a grid in PowerPoint for Mac.",
      caption: "Our own screenshot.",
    },
    {
      src: "/store-preview/guides/powerpoint/transitions-powerpoint.webp",
      alt: "The Transitions tab in PowerPoint for Mac with Fade chosen for the galaxy slide.",
      caption: "Our own screenshot.",
    },
  ],
  plans:
    "Microsoft 365 Personal includes desktop PowerPoint for $9.99 a month or $99.99 a year. PowerPoint on the web is free. Checked December 2026.",
  choices: [
    {
      name: "LibreOffice Impress",
      href: "https://www.libreoffice.org/discover/impress/",
      fit: "for a full free office suite that opens PowerPoint files",
    },
    {
      name: "Google Slides",
      href: "https://workspace.google.com/products/slides/",
      fit: "for editing together in a browser",
    },
    {
      name: "Keynote",
      href: "https://www.apple.com/keynote/",
      fit: "for polished talks on a Mac, iPhone or iPad",
    },
  ],
  guideLink: "Compare PowerPoint alternatives",
  studies: [],
};
