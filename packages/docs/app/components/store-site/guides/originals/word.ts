import type { OriginalGuide } from "../types";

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
      caption:
        "Microsoft Word checks spelling and grammar in a panel beside the page. Picture by Microsoft.",
      source: "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
    },
    {
      src: "/store-preview/guides/word/comments-microsoft-word.webp",
      alt: "Comments from two people beside an article in Microsoft Word for Mac",
      caption:
        "Microsoft Word shows comments beside the text and a co-editor’s place in it. Picture by Microsoft.",
      source: "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
    },
    {
      src: "/store-preview/guides/word/table-microsoft-word.webp",
      alt: "Table styles open above a table of coffee drinks in Microsoft Word for Mac",
      caption:
        "Microsoft Word previews dozens of table styles. Picture by Microsoft.",
      source: "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
    },
  ],
  plans:
    "Microsoft 365 Personal includes desktop Word and costs $9.99 a month or $99.99 a year for one person in the US. Word for the web is free with a Microsoft account.",
  choices: [],
  guideLink: "Compare free Microsoft Word alternatives",
  studies: [
    {
      kind: "images",
      id: "word-file-layout",
      heading: "Will your Word files look the same?",
      body: "**Check where the pages break.** We compared PDFs from each app’s command-line tool with PDFs the authors made in Word. WordCraft most often kept words close to their original positions. In this guide, LibreOffice Writer moved the first line to the previous page. In GenOffice Docs, check the first page of a letter for a missing letterhead.\n\n**Keep your original if you need to pass edits back and forth.** We checked the contents of the saved files. That doesn’t tell us how they’ll look in Word. In files saved from ONLYOFFICE’s desktop window, hidden comments sometimes lost their links to the page and words ran together in picture captions.",
      images: [
        {
          label: "Microsoft Word",
          src: "/store-preview/guides/word/word-file-microsoft-word.webp",
          alt: "Page 2 of a library’s licensing guide as Microsoft Word lays it out",
        },
        {
          label: "WordCraft",
          src: "/store-preview/guides/word/word-file-wordcraft.webp",
          alt: "The same page in WordCraft, with every line where Word puts it",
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
  ],
};
