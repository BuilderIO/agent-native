import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleDocs: OriginalGuide = {
  slug: "google-docs",
  name: "Google Docs",
  icon: "/store-preview/brands/google-docs.png",
  window: {
    src: "/store-preview/guides/google-docs/editor-google-docs.webp",
    width: 1368,
    height: 1000,
    alt: "A Google Docs page beside the choice between Pages and Pageless",
  },
  slides: [
    {
      src: "/store-preview/guides/google-docs/editor-google-docs.webp",
      alt: "A Google Docs page beside the choice between Pages and Pageless",
      source: "https://workspace.google.com/products/docs/",
    },
    {
      src: "/store-preview/guides/google-docs/working-together-google-docs.webp",
      alt: "Two named cursors in one Google Docs document during a video call",
      caption: "Some paid plans add video calls beside the page.",
      source: "https://workspace.google.com/products/docs/",
    },
    {
      src: "/store-preview/guides/google-docs/assign-comment-google-docs.webp",
      alt: "A comment in Google Docs assigned to a teammate",
      source: "https://workspace.google.com/products/docs/",
    },
    {
      src: "/store-preview/guides/google-docs/version-history-google-docs.webp",
      alt: "Earlier versions of a Google Docs document listed by author",
      source: "https://workspace.google.com/products/docs/",
    },
    {
      src: "/store-preview/guides/google-docs/sharing-google-docs.webp",
      alt: "The sharing window in Google Docs with viewer, commenter and editor roles",
      source: "https://workspace.google.com/products/docs/",
    },
  ],
  plans:
    "Google Docs is free with a Google Account. Some features, including Gemini, need a paid plan, which covers Google’s other work apps too. Checked in December 2026.",
  choices: [],
  guideLink: "Compare free Google Docs alternatives",
  studies: [
    {
      kind: "images",
      id: "wordcraft-long-documents",
      heading: "Can you keep your citations when you move a thesis?",
      body: "**Check which reference manager you use first.** WordCraft’s documentation lists Zotero support and rules out EndNote and Mendeley. WordCraft can build a contents list from headings and number footnotes. One reader reported a book with too many figures to open, so try a chapter with the pictures in place.",
      images: [
        {
          label: "A report",
          src: "/store-preview/guides/wordcraft/report-wordcraft.webp",
          alt: "The first page of a report in WordCraft, with a wide photo and three key figures.",
        },
        {
          label: "A paper",
          src: "/store-preview/guides/wordcraft/paper-wordcraft.webp",
          alt: "A short scientific paper in WordCraft with two equations and a table.",
        },
      ],
      credit: [
        "The report and paper are samples that use public visitor counts from the National Park Service. The report’s photo is by Carol M. Highsmith, Library of Congress. See the ",
        {
          text: "report about the book with figures",
          href: "https://github.com/storytold/wordcraft/issues/11409",
        },
        ".",
      ],
    },
  ],
};
