import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const wordAlternatives: AlternativesGuide = {
  slug: "word",
  lead: "Could you stop paying for Word without anyone noticing? For a letter, almost certainly. For a contract that five people are marking up, it depends on which app you choose.",
  overview:
    "WordCraft, LibreOffice Writer, ONLYOFFICE and GenOffice Docs are all free, and all four open Word files. They differ in how faithfully they keep a page’s layout, whether two people can write at once, and how much they feel like Word. All four run on Mac, Windows and Linux.",
  original: {
    intro:
      "Microsoft Word is the word processor the other four have to work with, and the safest choice when many people edit the same file.",
    unique:
      "Word **decides how a Word file should look**. The other four apps are trying to match it.",
    good: "Word covers **long, formal documents** from styles and footnotes to citations and mail merge. Several people can edit one document at once when it’s stored in OneDrive or SharePoint. Copilot can draft and rewrite inside the page if your plan includes it.",
    bad: "**The desktop app costs money.** Microsoft 365 Personal is $9.99 a month or $99.99 a year in the US, or you can buy Office Home 2024 once for $179.99. Both include other Office apps. Word for the web is free, but it needs a browser and leaves out some features. With so many commands, a simple job can also take some hunting.",
  },
  apps: {
    wordcraft: {
      intro:
        "WordCraft is a free, open-source word processor written from scratch to look and work like Word.",
      unique:
        "WordCraft **feels the most like Word**. The tabs carry the same names in much the same order, so many of your habits should carry over.",
      good: "Everyday Word documents usually **keep their line and page breaks**. A small edit doesn’t usually shift the layout when you save the file and open it again in WordCraft.",
      bad: "WordCraft is young. **Its makers call it an alpha** and estimate it’s about 60% ready for real work. Its public issue list includes open reports of lost work, so keep a copy of anything important. One open report says saving with WordCraft’s command-line tool removed a file’s SVG graphics and left only lower-quality copies. Long documents full of tables can spill onto extra pages, and two people can’t type in one document together.",
      slides: [
        {
          src: "/store-preview/guides/word/report-wordcraft.webp",
          alt: "A travel report about Yosemite open in WordCraft",
          caption:
            "WordCraft uses Word’s tab names, so most commands are where you’d look for them.",
        },
        {
          src: "/store-preview/guides/word/contract-wordcraft.webp",
          alt: "A photography contract with tracked changes and comments in WordCraft",
          caption:
            "WordCraft marks insertions and deletions in the text and keeps comments in the margin.",
        },
        {
          src: "/store-preview/guides/word/contents-wordcraft.webp",
          alt: "The contents list and visitor chart of the same report in WordCraft",
          caption:
            "WordCraft lists the headings beside the page, so you can jump around a long report.",
        },
        {
          src: "/store-preview/guides/word/paper-wordcraft.webp",
          alt: "A research paper with equations in WordCraft",
          caption:
            "WordCraft shows Word’s equations in the page, with an equation editor on the Insert tab.",
        },
        {
          src: "/store-preview/guides/word/letter-wordcraft.webp",
          alt: "A newsletter with a wide nebula photograph in WordCraft",
          caption:
            "WordCraft keeps the photograph across the page and the columns below it.",
        },
      ],
    },
    "libreoffice-writer": {
      intro:
        "LibreOffice Writer is the long-established free word processor for books, theses and other long work.",
      unique:
        "LibreOffice Writer has **years of real books behind it**, and it runs many of the macros in older Word files.",
      good: "Styles, footnotes and contents lists are **strong enough for a dissertation**. The sidebar keeps styles and spacing in view, and mail merge can print or email letters.",
      bad: "LibreOffice Writer’s trouble starts **when a file goes back and forth with Word**. Lines break in different places, so pages can grow, and the layout can shift again after you save. Its rows of small buttons also take some learning if you know only Word’s tabs.",
      slides: [
        {
          src: "/store-preview/guides/word/report-libreoffice-writer.webp",
          alt: "A travel report about Yosemite open in LibreOffice Writer",
          caption:
            "LibreOffice Writer opens with two rows of buttons and a sidebar for styles and spacing.",
        },
        {
          src: "/store-preview/guides/word/contract-libreoffice-writer.webp",
          alt: "A photography contract with tracked changes and comments in LibreOffice Writer",
          caption:
            "LibreOffice Writer draws a line from each comment to the words it’s about.",
        },
        {
          src: "/store-preview/guides/word/contents-libreoffice-writer.webp",
          alt: "The visitor chart of the same report in LibreOffice Writer, with the Navigator open",
          caption:
            "LibreOffice Writer’s Navigator lists headings, tables, images and footnotes beside the page.",
        },
        {
          src: "/store-preview/guides/word/paper-libreoffice-writer.webp",
          alt: "A research paper with equations in LibreOffice Writer",
          caption: "LibreOffice Writer shows Word’s equations in the page.",
        },
        {
          src: "/store-preview/guides/word/letter-libreoffice-writer.webp",
          alt: "A newsletter with a wide nebula photograph in LibreOffice Writer",
          caption:
            "LibreOffice Writer keeps the photograph and heading in place.",
        },
      ],
    },
    onlyoffice: {
      intro:
        "ONLYOFFICE is a free office suite built around Microsoft’s own file formats.",
      unique:
        "ONLYOFFICE is **the only one of the four free apps with live editing**. You have to connect it to a cloud service or your own server first.",
      good: "ONLYOFFICE is **the calmest of the four to look at**, with short tabs and large style samples. Everyday Word files usually keep their page count, though lines can shift. A small edit doesn’t usually shift the layout when you save the file and open it again in ONLYOFFICE.",
      bad: "Formal documents with special first pages or tight spacing **can reflow, so page numbers move**. The desktop app has no mail merge for files on your computer, and Word’s macros need rewriting.",
      slides: [
        {
          src: "/store-preview/guides/word/report-onlyoffice.webp",
          alt: "A travel report about Yosemite open in ONLYOFFICE",
          caption:
            "ONLYOFFICE shows your styles as large samples along the top.",
        },
        {
          src: "/store-preview/guides/word/contract-onlyoffice.webp",
          alt: "A photography contract with tracked changes and comments in ONLYOFFICE",
          caption:
            "ONLYOFFICE lists the comments on the left, with the tracked changes in the page.",
        },
        {
          src: "/store-preview/guides/word/contents-onlyoffice.webp",
          alt: "The contents list and visitor chart of the same report in ONLYOFFICE",
          caption: "ONLYOFFICE opens headings from a narrow strip on the left.",
        },
        {
          src: "/store-preview/guides/word/paper-onlyoffice.webp",
          alt: "A research paper with equations in ONLYOFFICE",
          caption:
            "ONLYOFFICE keeps equations and page breaks on a short Insert tab.",
        },
        {
          src: "/store-preview/guides/word/letter-onlyoffice.webp",
          alt: "A newsletter with a wide nebula photograph in ONLYOFFICE",
          caption:
            "ONLYOFFICE puts columns, margins and line numbers together on the Layout tab.",
        },
      ],
    },
    "genoffice-docs": {
      intro:
        "GenOffice Docs is a free word processor with an AI assistant that edits the document itself.",
      unique:
        "GenOffice Docs is built around its assistant, which **sits open beside the page from the start**.",
      good: "You choose which AI company or local model does the work. The assistant can make its edits as tracked changes, so **you can accept or reject each one**. You can also close it and just write. The tabs will look familiar if you know Word, and saving leaves most of what you didn’t touch as it was.",
      bad: "**Check the pages before you send them.** Letterheads and special first pages can go missing, and a long report full of tables can run far past its original length. Two people can’t type in one document together.",
      slides: [
        {
          src: "/store-preview/guides/word/report-genoffice-docs.webp",
          alt: "A travel report about Yosemite open in GenOffice Docs",
          caption:
            "GenOffice Docs opens with its assistant on the left. You can close it and just write.",
        },
        {
          src: "/store-preview/guides/word/contract-genoffice-docs.webp",
          alt: "A photography contract with tracked changes and comments in GenOffice Docs",
          caption:
            "GenOffice Docs shows tracked changes in the page and comments beside it.",
        },
        {
          src: "/store-preview/guides/word/contents-genoffice-docs.webp",
          alt: "The contents list and visitor chart of the same report in GenOffice Docs",
          caption:
            "GenOffice Docs lists the headings beside the page and keeps the report’s chart.",
        },
        {
          src: "/store-preview/guides/word/paper-genoffice-docs.webp",
          alt: "A research paper with equations in GenOffice Docs",
          caption:
            "GenOffice Docs opens Word’s equations, but check the symbols. Here, the bar over the last y is out of place.",
        },
        {
          src: "/store-preview/guides/word/letter-genoffice-docs.webp",
          alt: "A newsletter with a wide nebula photograph in GenOffice Docs",
          caption: "GenOffice Docs keeps the photograph across the page.",
        },
      ],
    },
  },
  outside: [
    {
      id: "libreoffice-writer",
      name: "LibreOffice Writer",
      icon: "libreoffice-writer.png",
      href: "https://www.libreoffice.org/discover/writer/",
      action: "Visit LibreOffice Writer",
    },
    {
      id: "onlyoffice",
      name: "ONLYOFFICE Document Editor",
      icon: "onlyoffice.png",
      href: "https://www.onlyoffice.com/desktop.aspx",
      action: "Visit ONLYOFFICE",
    },
    {
      id: "genoffice-docs",
      name: "GenOffice Docs",
      icon: "genoffice.png",
      href: "https://github.com/genspark-ai/genoffice",
      action: "GenOffice on GitHub",
    },
  ],
};
