import type { OriginalGuide } from "../types";
import { creditParts, libraryOfCongress } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleDocs: OriginalGuide = {
  slug: "google-docs",
  name: "Google Docs",
  icon: "/store-preview/brands/google-docs.png",
  window: {
    src: "/store-preview/guides/google-docs/docs-picture-1228.png",
    width: 3172,
    height: 1510,
    alt: "Google Docs with an illustrated weekend itinerary and a table of plans",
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
      caption: "Only some paid plans have the video calls.",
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
    "**Google Docs is free with a Google Account.** Some features, including Gemini, need a paid plan, which covers Google’s other work apps too. Checked in December 2026.",
  choices: [
    {
      name: "CryptPad",
      href: "https://cryptpad.org/",
      fit: "for open-source, end-to-end encrypted documents that people edit together; free public servers are available",
    },
  ],
  guideLink: "Compare free Google Docs alternatives",
  studies: [
    {
      kind: "images",
      id: "wordcraft-long-documents",
      heading: "Can WordCraft handle a thesis?",
      body: "WordCraft lists **support for Zotero** but rules out EndNote and Mendeley.\n\nYou can build a contents list from headings and number footnotes. One reader couldn’t open a book full of illustrations.",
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
        ...creditParts([
          libraryOfCongress("https://www.loc.gov/item/2011634720/"),
        ]),
        ". See the ",
        {
          text: "report about the book with figures",
          href: "https://github.com/storytold/wordcraft/issues/11409",
        },
        ".",
      ],
    },
  ],
};
