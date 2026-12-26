import type { OriginalGuide } from "../types";
import { wordPerformance } from "../word-performance";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const word: OriginalGuide = {
  slug: "word",
  name: "Microsoft Word",
  icon: "/store-preview/brands/word.png",
  window: {
    src: "/store-preview/guides/word/editor-microsoft-word.webp",
    width: 2560,
    height: 1600,
    alt: "Microsoft Word for Mac checking spelling and grammar in an article about coffee",
  },
  slides: [
    {
      src: "/store-preview/guides/word/editor-microsoft-word.webp",
      alt: "Microsoft Word for Mac checking spelling and grammar in an article about coffee",
      source: "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
    },
    {
      src: "/store-preview/guides/word/comments-microsoft-word.webp",
      alt: "Comments from two people beside an article in Microsoft Word for Mac",
      source: "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
    },
    {
      src: "/store-preview/guides/word/table-microsoft-word.webp",
      alt: "Table styles open above a table of coffee drinks in Microsoft Word for Mac",
      source: "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
    },
  ],
  plans:
    "Microsoft 365 Personal includes desktop Word and costs $9.99 a month or $99.99 a year for one person in the US. Word for the web is free with a Microsoft account.",
  choices: [],
  guideLink: "Compare free Microsoft Word alternatives",
  performance: wordPerformance,
  studies: [
    {
      kind: "images",
      id: "word-file-layout",
      heading: "Will your Word files look the same?",
      body: "**Check where the pages break.** PDFs made from the same documents in each editor were compared with the Word originals. WordCraft most often kept words close to their original positions. LibreOffice Writer moved the first line to the previous page in one document here. Some GenOffice Docs PDFs lost their letterhead, so check the first page of a letter.\n\n**An edited copy can look different when it comes back to Word.** In one document edited and saved in LibreOffice Writer, the footnotes started at 8 instead of 1. In files saved from ONLYOFFICE, hidden comments sometimes lost their links to the page and words ran together in picture captions. Keep your original if you need to pass edits back and forth.",
      images: [
        {
          label: "Microsoft Word",
          src: "/store-preview/guides/word/word-file-microsoft-word.webp",
          alt: "Page 2 of a library’s licensing guide as Microsoft Word lays it out",
        },
        {
          label: "LibreOffice Writer",
          src: "/store-preview/guides/word/word-file-libreoffice-writer.webp",
          alt: "The same page in LibreOffice Writer, with its first line gone to the page before and a note at the bottom that Word puts on the next page",
        },
        {
          label: "ONLYOFFICE Document Editor",
          src: "/store-preview/guides/word/word-file-onlyoffice.webp",
          alt: "The same page in ONLYOFFICE, with every line where Word puts it",
        },
        {
          label: "GenOffice Docs",
          src: "/store-preview/guides/word/word-file-genoffice-docs.webp",
          alt: "The same page in GenOffice Docs, with every line where Word puts it",
        },
      ],
      credit: [
        {
          text: "Brief Guide to Creative Commons Licensing Options",
          href: "https://zenodo.org/records/15802038",
        },
        " · University of Alberta Libraries · ",
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
        " · ",
        {
          text: "Separate benchmark",
          href: "https://github.com/jandira-tech/neurotic_docx_bench",
        },
        ", whose author also makes a competing tool",
      ],
    },
    {
      kind: "images",
      id: "wordcraft-pictures-and-tables",
      heading: "What should you check in a WordCraft table?",
      body: "WordCraft can repeat a heading on each page, merge cells and sort rows. **Check the column widths before sending a report.** People have reported widths shifting and trouble changing table styles.",
      images: [
        {
          label: "WordCraft",
          src: "/store-preview/guides/wordcraft/table-wordcraft.webp",
          alt: "A table of travel dates in WordCraft, with the table tools open above it.",
        },
      ],
      credit: [
        "The Yosemite photo is by Carol M. Highsmith, Library of Congress. The table problems are open reports: ",
        {
          text: "table styles",
          href: "https://github.com/storytold/wordcraft/issues/10933",
        },
        " and ",
        {
          text: "column widths",
          href: "https://github.com/storytold/wordcraft/issues/11402",
        },
        ".",
      ],
    },
  ],
};
