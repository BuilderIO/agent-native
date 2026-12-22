import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googleDocsAlternatives: AlternativesGuide = {
  slug: "google-docs",
  lead: "Google Docs made writing together feel effortless. So why leave? Usually because you want your files on your own computer, or because a thesis or contract needs more exact formatting.",
  overview:
    "WordCraft, LibreOffice Writer, ONLYOFFICE and GenOffice Docs are free and work without a Google Account. In return, most of them give up the thing Google Docs does best, which is letting several people type at once. We used the four desktop apps ourselves. For Google Docs we relied on Google’s own documentation and what people report.",
  original: {
    intro:
      "Google Docs is a free word processor in the browser, made for several people working on the same page.",
    unique:
      "In Google Docs, **everyone works in one live document**, so nobody has to ask which copy is the latest.",
    good: "There’s **nothing to install and nothing to pay** with a Google Account. Comments and suggested edits sit beside the text, and you can go back to earlier versions.",
    bad: "**Some people finish in Word** when a thesis or contract needs exact formatting. You also need a Google Account to create documents, and offline work needs Chrome or Edge and some setting up.",
  },
  apps: {
    wordcraft: {
      intro:
        "WordCraft is a free, open-source word processor for your computer, written from scratch to look and work like Word.",
      unique:
        "WordCraft gives you **Word-style control over the page** without a subscription or a browser.",
      good: "WordCraft has **the page, table and citation tools** a long document calls for, and it saves ordinary Word files. If you’ve used Word, you’ll know where to look.",
      bad: "**Two people can’t type in one WordCraft document together.** It’s also young. Its makers call it an alpha, and its public issue list includes open reports of lost work, so keep copies. Long documents full of tables can spill onto extra pages.",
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
        "LibreOffice Writer has **years of real books behind it**, with no cloud service attached.",
      good: "Styles, footnotes and contents lists are **strong enough for a dissertation**. The sidebar keeps styles and spacing in view while you write.",
      bad: "With LibreOffice Writer you’re back to **sending files to each other**. The layout can shift when a file passes between it and Word, and its rows of small buttons look busy after Google Docs.",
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
        "ONLYOFFICE is a free office suite for your computer that can also connect to a cloud service or your own server.",
      unique:
        "ONLYOFFICE is the one app here that **keeps live editing with other people**, and it can run on a server you control.",
      good: "ONLYOFFICE is **the calmest of the four to look at**, with short tabs and large style samples. Everyday Word files usually keep their page count.",
      bad: "**Working together takes setting up.** Everyone needs access to the same cloud service, or someone has to run a server. For a file on your own computer, ONLYOFFICE is for one person at a time. Formal documents with special first pages can also reflow.",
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
        "GenOffice Docs is a free word processor for your computer with an AI assistant that edits the document itself.",
      unique:
        "GenOffice Docs is built around its assistant, which **sits open beside the page from the start**.",
      good: "You choose which AI company or local model does the work. The assistant can make its edits as tracked changes, so **you can accept or reject each one**. Your files stay on your computer unless you ask an online assistant for help.",
      bad: "**Check the pages before you send them.** Letterheads and long tables can come out wrong. Two people can’t type in one GenOffice document together.",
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
