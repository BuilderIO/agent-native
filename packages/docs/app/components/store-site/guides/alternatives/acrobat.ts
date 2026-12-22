import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const acrobatAlternatives: AlternativesGuide = {
  slug: "acrobat",
  lead: "You probably need Acrobat for a few minutes at a time: sign this, combine those, black out an address. It’s a lot of subscription for a little work. PdfCraft offers to do the same jobs for nothing, so what do you give up when you cancel?",
  original: {
    intro:
      "Acrobat comes from the company that invented the PDF, and it’s still the one to beat when a file is old, odd or official.",
    unique:
      "**It copes with the difficult PDFs that stop other readers**, including government forms that insist on it.",
    good: "It covers nearly everything people do with a PDF. It reads scans in many languages, checks its own doubtful words and adds trusted timestamps to signatures. Redaction, forms, comments and combining files are all mature.",
    bad: "**You rent it, and most people use a sliver of it.** Editing needs an account and a subscription, and the app keeps suggesting extras along the way.",
    slides: [
      {
        src: "/store-preview/guides/acrobat/document-acrobat.webp",
        alt: "Two pages about Naples at night from NASA’s Earth at Night in Acrobat Pro for Mac, with bookmarks on the right.",
        caption:
          "Acrobat Pro puts the page in the middle, with a short tool strip on the left and bookmarks on the right.",
      },
      {
        src: "/store-preview/guides/acrobat/cover-acrobat.webp",
        alt: "The cover of Earth at Night in Acrobat Pro for Mac.",
        caption:
          "Acrobat Pro opens NASA’s 200-page book with its bookmarks ready to use.",
      },
      {
        src: "/store-preview/guides/acrobat/edit-acrobat.webp",
        alt: "Acrobat Pro in editing mode with boxes around the text and labels on a page about Mount Etna.",
        caption:
          "Acrobat Pro draws a box around text you can change, including labels on top of a photo.",
      },
      {
        src: "/store-preview/guides/acrobat/organize-acrobat.webp",
        alt: "Page thumbnails of Earth at Night in Acrobat Pro’s Organize pages view.",
        caption:
          "Acrobat Pro’s Organize pages lets you insert, replace, split, turn or delete pages.",
      },
    ],
  },
  apps: {
    pdfcraft: {
      intro:
        "PdfCraft is a free, very new PDF editor with an Acrobat-like layout that works on your own computer, without an account.",
      unique:
        "**It offers tools people usually pay for, such as page editing, forms and text recognition, for free.**",
      good: "Rearranging, combining and splitting files is easy to see and easy to undo. Bookmarks and page numbers survive in long books. You can also sign a document and fill in forms. It runs on Mac, Windows and Linux, and your documents stay on your computer.",
      bad: "**PdfCraft first came out in October 2026, and its makers still call it alpha.** They rate it about 55% ready for everyday work. Redaction can take a whole photo along with the words. Changing existing text can shift lists and indents, Word exports lose their layout, and the built-in text recognition misreads accented letters.",
      slides: [
        {
          src: "/store-preview/guides/acrobat/document-pdfcraft.webp",
          alt: "Two spreads of NASA’s Earth at Night in PdfCraft, with tools on the left and bookmarks on the right.",
          caption:
            "PdfCraft shows a long picture book with its bookmarks open.",
        },
        {
          src: "/store-preview/guides/acrobat/organize-pdfcraft.webp",
          alt: "Page thumbnails of Earth at Night in PdfCraft’s Organize pages view.",
          caption:
            "PdfCraft’s Organize pages lays a long book out so you can move, turn or remove pages.",
        },
        {
          src: "/store-preview/guides/acrobat/edit-pdfcraft.webp",
          alt: "PdfCraft in editing mode with boxes around each block of text on a page about Mount Etna.",
          caption:
            "PdfCraft draws a box around each block of text you can change.",
        },
        {
          src: "/store-preview/guides/acrobat/cover-pdfcraft.webp",
          alt: "The cover of Earth at Night in PdfCraft.",
          caption:
            "PdfCraft keeps its tools on the left and the document in the middle.",
        },
      ],
    },
  },
};
