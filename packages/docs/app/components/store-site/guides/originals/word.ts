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
    "Microsoft 365 Personal costs $9.99 a month or $99.99 a year in the US, for one person. It includes desktop Word and the other Office apps. Microsoft was offering a lower first-year price when we checked in December 2026. Office Home 2024 is a one-time purchase of $179.99 for one PC or Mac, with Word, Excel, PowerPoint and OneNote. Word for the web is free with a Microsoft account and has fewer features.",
  choices: [],
  guideLink: "Compare free Microsoft Word alternatives",
  studies: [
    {
      kind: "images",
      id: "word-file-layout",
      heading: "Will your Word files look the same?",
      body: "All four free apps open ordinary Word files with the words, pictures and tables in place. Most differences are in the layout. We ran each app’s command-line tool on published Word files and compared the pages with the PDFs their authors had made in Word. WordCraft and ONLYOFFICE kept the page count in 18 of 22 files, GenOffice Docs in 18 of the 21 it finished, and LibreOffice Writer in 15 of 22. We left out an Arabic and a Chinese file, because we couldn’t match their fonts. WordCraft most often kept each line in place. GenOffice Docs can go badly wrong on formal documents with special first pages. This page shifts more than most in LibreOffice Writer: its first line moves back to the page before, so the note under the last heading fits too. Of these four, a separate benchmark scores ONLYOFFICE highest and WordCraft second. When you save, tracked changes, comments and footnotes normally stay in the file, though in two documents ONLYOFFICE kept a hidden comment but lost its link to the page. In another, it dropped spaces from the picture captions, so words ran together. We haven’t yet reopened the saved files in Word, so send your colleague one test document before you rely on any of them.",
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
