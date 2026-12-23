import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const acrobatAlternatives: AlternativesGuide = {
  slug: "acrobat",
  lead: "Acrobat Pro charges a subscription for tools like combining PDFs and blacking out names. **PdfCraft** offers both for free, but what happens to the rest of the page when you remove a name?",
  overview:
    "In Acrobat Pro and PdfCraft for Mac, the tools sit on the left and bookmarks open on the right. **Organize pages gives you a thumbnail of each page** so you can spot an upside-down scan or a duplicate. The Store installs PdfCraft’s web edition, which runs on your computer.",
  original: {
    intro:
      "Adobe’s paid PDF editor lets you browse a book by chapter and black out names across many pages.",
    slides: [
      {
        src: "/store-preview/guides/acrobat/document-acrobat.webp",
        alt: "Two pages about Naples at night from NASA’s Earth at Night in Acrobat Pro for Mac, with bookmarks on the right.",
        caption:
          "Acrobat Pro for Mac shows Naples across two pages of NASA’s Earth at Night. The bookmarks on the right take you to another chapter.",
      },
      {
        src: "/store-preview/guides/acrobat/cover-acrobat.webp",
        alt: "The cover of Earth at Night in Acrobat Pro for Mac.",
        caption:
          "Acrobat Pro keeps the cover in view while you browse the book’s chapters.",
      },
      {
        src: "/store-preview/guides/acrobat/edit-acrobat.webp",
        alt: "Acrobat Pro in editing mode with boxes around the text and labels on a page about Mount Etna.",
        caption:
          "In Edit mode, Acrobat Pro draws boxes around the text, even on top of the Mount Etna photo.",
      },
      {
        src: "/store-preview/guides/acrobat/organize-acrobat.webp",
        alt: "Page thumbnails of Earth at Night in Acrobat Pro’s Organize pages view.",
        caption:
          "Acrobat Pro’s Organize pages lets you insert, replace, split, turn or delete pages.",
      },
    ],
    review: {
      intro:
        "We tried Acrobat Pro on a 200-page NASA book. Finding every mention of Etna was straightforward. Removing just the name took more care.",
      good: [
        "**You can keep your place.** In Acrobat Pro for Mac, we could browse the book’s chapters in the bookmarks panel with the current page still in view.",
        "**It’s careful with scans.** Adobe’s documentation says Acrobat reads many languages and points out the words it wasn’t sure of, so you can check those first.",
        "**One search found all 17 matches.** Acrobat Pro marked “Etna” for redaction across eight pages, including a label on a photo.",
      ],
      bad: [
        "**Opening a PDF can come with interruptions.** One person describes an AI assistant prompt appearing as soon as the file opens.",
        "**The monthly price comes with a yearly commitment.** Check your plan’s cancellation terms before you subscribe.",
        "**Redacting can change more than you expect.** In our Mac test, Acrobat Pro kept the photo under a label but removed nearby words on other pages. With the default cleanup on, we lost selectable text on most pages of the book.",
      ],
      quotes: [
        {
          kind: "good",
          text: "…I also depend on a paid subscription to Adobe Acrobat to do things with PDFs that free tools can't match or can't do well",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=26753802",
        },
        {
          kind: "bad",
          text: "It's way more fiddly and easy to screw up than one would expect.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46379465",
        },
        {
          kind: "bad",
          text: "I mainly use simple PDFs, but Acrobat is indeed frustratingly slow just starting up without even rendering anything.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50737507",
        },
        {
          kind: "bad",
          text: '…the minute you open a PDF it starts with a compulsory "AI assistant" popup, whether you like it or not',
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50070142",
        },
      ],
      link: ["Visit Adobe Acrobat", "https://www.adobe.com/acrobat.html"],
      questions: [
        {
          q: "How much does Acrobat Pro cost?",
          a: "Acrobat Pro costs $19.99 a month on a yearly plan billed monthly.",
          sources: [
            [
              "Adobe’s Acrobat plans",
              "https://www.adobe.com/acrobat/plans.html?country=US",
            ],
          ],
        },
        {
          q: "Does blacking out a name in Acrobat Pro remove it everywhere?",
          a: "**Check the hidden information too.** When we turned off Acrobat Pro’s cleanup, the name stayed in hidden picture descriptions. With cleanup on, the name disappeared everywhere we checked, but 155 of 200 pages lost selectable text.",
          sources: [
            [
              "Adobe on redaction and cleanup",
              "https://helpx.adobe.com/acrobat/desktop/protect-documents/redact-pdfs/redacting-sanitizing.html",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    pdfcraft: {
      intro:
        "PdfCraft is a free, open-source PDF editor that runs locally without an account.",
      slides: [
        {
          src: "/store-preview/guides/acrobat/document-pdfcraft.webp",
          alt: "Two spreads of NASA’s Earth at Night in PdfCraft, with tools on the left and bookmarks on the right.",
          caption:
            "PdfCraft for Mac shows the same Naples spread from NASA’s Earth at Night, with more pages below it.",
        },
        {
          src: "/store-preview/guides/acrobat/organize-pdfcraft.webp",
          alt: "Page thumbnails of Earth at Night in PdfCraft’s Organize pages view.",
          caption:
            "In PdfCraft for Mac, select a thumbnail to turn a page or remove it.",
        },
        {
          src: "/store-preview/guides/acrobat/edit-pdfcraft.webp",
          alt: "PdfCraft in editing mode with boxes around each block of text on a page about Mount Etna.",
          caption:
            "PdfCraft for Mac outlines the blocks of text on the Mount Etna page.",
        },
        {
          src: "/store-preview/guides/acrobat/cover-pdfcraft.webp",
          alt: "The cover of Earth at Night in PdfCraft.",
          caption:
            "PdfCraft for Mac shows the cover and title page beside the list of bookmarks.",
        },
      ],
      review: {
        intro:
          "If you mainly combine reports or rearrange pages, you’ll recognize the controls in PdfCraft for Mac. Try the Store’s web edition on a copy of your own document before you cancel Acrobat.",
        good: [
          "**Long documents are easy to navigate.** When we combined two PDFs with PdfCraft’s command-line tool on a Mac, each got its own bookmark.",
          "**You can work offline.** PdfCraft’s desktop app doesn’t require an upload or an account.",
          "**You can fill in ordinary forms.** Answers we saved with PdfCraft’s command-line tool on a Mac were still there when we opened the forms in another reader.",
        ],
        bad: [
          "**Don’t rely on it to redact private details.** Removing a label in PdfCraft for Mac took out the entire photo. In a copy made with its command-line tool on a Mac, the word survived in hidden picture descriptions even after cleanup.",
          "**Try your printer first.** One person got color pages with grayscale switched on. Another got A3 paper instead of A4.",
          "**Small text edits can disturb the layout.** Replacing a word with PdfCraft’s command-line tool on a Mac shifted bullets and indents on one page.",
        ],
        quotes: [
          {
            kind: "good",
            text: "…PdfCraft works well enough for me that I cancelled my subscription",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50065902",
          },
          {
            kind: "bad",
            text: "Since 0.23.0 page content renders soft. 0.22.0 with the same file and zoom is sharp, so I went back to 0.22.0 for now.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/pdfcraft/issues/8820",
          },
          {
            kind: "bad",
            text: "but it would be convenient if the print in grayscale works fine",
            source: "GitHub, 2026, on printing in gray",
            url: "https://github.com/storytold/pdfcraft/issues/9275",
          },
        ],
        questions: [
          {
            q: "Does printing work in PdfCraft?",
            a: "**It depends on your setup.** One person got color with grayscale switched on, until they chose mono in the printer’s own settings. Print two pages of something real first.",
            sources: [
              [
                "A bug report about grayscale printing",
                "https://github.com/storytold/pdfcraft/issues/9275",
              ],
            ],
          },
          {
            q: "Can PdfCraft read a scan that isn’t in English?",
            a: "**Check names and accents carefully.** One person reported question marks in place of accented letters. On desktop, installing Tesseract adds more languages.",
            sources: [
              [
                "A bug report about accented letters",
                "https://github.com/storytold/pdfcraft/issues/524",
              ],
              [
                "PdfCraft on reading scans",
                "https://github.com/storytold/pdfcraft/blob/v0.23.2/crates/ocr/README.md",
              ],
            ],
          },
          {
            q: "Will a form I fill in with PdfCraft open for the other person?",
            a: "Answers saved with PdfCraft’s command-line tool on a Mac showed up in MuPDF. **We didn’t check those answers in Acrobat.** If the recipient uses Acrobat, reopen the form there before sending it.",
            sources: [
              [
                "PdfCraft on what’s missing",
                "https://github.com/storytold/pdfcraft/blob/main/docs/gaps.md",
              ],
              [
                "A report about missing form answers",
                "https://github.com/storytold/pdfcraft/issues/3441",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you send a PDF from PdfCraft to someone who uses Acrobat?",
    table: {
      columns: [
        "Opens cleanly in Acrobat",
        "Both changes kept",
        "Sample pages looked right in both",
        "How we saved it",
      ],
      graded: 2,
      rows: [{ app: "PdfCraft", cells: [35, 35, 35, "Command-line tool"] }],
      caption:
        "Each column covers the same 35 PDFs, changed with PdfCraft’s command-line tool on a Mac. Eight were already PDFs, and we saved the other 27 as PDFs from their published presentations. We compared pictures of 139 of the 1,760 pages. A file had to pass all three checks to count.",
    },
    body: "**Yes, for the two page changes we tried.** PdfCraft’s command-line tool on a Mac rotated the first page and deleted the second. Acrobat opened all 35 copies made with PdfCraft’s command-line tool without a repair prompt and kept both edits intact.\n\n**Keep the signed original.** Acrobat marked one document’s certification invalid because we’d changed its pages. Make changes before anyone signs.\n\nCheck text changes, forms and redactions separately. We made these edits with PdfCraft’s command-line tool, not the web edition that Get installs.",
    evidence: {
      label: "How the Government Publishing Office signs its PDFs",
      href: "https://www.govinfo.gov/about/authentication",
    },
  },
};
