import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const acrobat: GuideData = {
  slug: "acrobat",
  grid: {
    apps: ["Adobe Acrobat", "PdfCraft"],
    rows: [
      {
        id: "edit-text",
        name: "Change existing text",
        values: ["unknown", "partial"],
        note: "PdfCraft’s command-line tool replaced a word in our test, but bullets and indents shifted on one page. It wouldn’t change a signed file. PdfCraft’s makers list reliable text editing as thin or missing.",
        sources: [
          "",
          "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
        ],
      },
      {
        id: "word-export",
        name: "Export to Word",
        values: ["unknown", "partial"],
        note: "PdfCraft’s Word files lose the layout, so expect to tidy up.",
        sources: [
          "",
          "https://github.com/storytold/pdfcraft/blob/main/docs/gaps.md",
        ],
      },
      {
        id: "permanent-redaction",
        name: "Permanent redaction",
        values: ["verified", "partial"],
        note: "In our test, PdfCraft took the word off the pages. Its Mac app also deleted a photo behind the word, and in a copy made with its command-line tool the word was still in hidden picture descriptions. Avoid it for scans, photos and anything truly sensitive. Acrobat kept the photo. With its normal cleanup on, it cleared the hidden word too, but turned most pages into pictures with no selectable text. With the cleanup off, the hidden word stayed.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/protect-documents/redact-pdfs/redacting-sanitizing.html",
          "https://github.com/storytold/pdfcraft/issues/283",
        ],
        tested: [0, 1],
      },
      {
        id: "ocr-corrections",
        name: "Correct misread words",
        values: ["verified", "partial"],
        note: "Acrobat points out words it was unsure of. PdfCraft colors them too, but only if you install Tesseract, a free text reader.",
        sources: [
          "https://helpx.adobe.com/nz/acrobat/desktop/create-documents/scan-documents-to-pdfs/fix-scanned-text.html",
          "https://github.com/storytold/pdfcraft/blob/v0.23.2/crates/ocr/README.md",
        ],
      },
      {
        id: "accented-text-recognition",
        name: "Accented letters in scans",
        values: ["verified", "partial"],
        note: "PdfCraft’s built-in reader misses accents, so check names like José. Installing Tesseract, a free text reader, adds more languages.",
        sources: [
          "https://helpx.adobe.com/acrobat/web/share-review-and-export/export-and-print/ocr-supported-languages.html",
          "https://github.com/storytold/pdfcraft/blob/v0.23.2/crates/ocr/README.md",
        ],
      },
      {
        id: "compare-versions",
        name: "Compare two versions",
        values: ["verified", "partial"],
        note: "PdfCraft shows two versions side by side but lumps images, comments and formatting together.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/share-and-review-documents/review-documents/compare-documents.html",
          "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/docs/gaps.md?plain=1#L401-L408",
        ],
      },
      {
        id: "trusted-timestamps",
        name: "Trusted timestamps",
        values: ["verified", "missing"],
        note: "PdfCraft can’t ask a timestamp server to confirm when you signed.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/e-sign-documents/fill-sign-documents/add-time-stamps.html",
          "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/crates/engine/src/catalog.rs#L383-L398",
        ],
      },
      {
        id: "direct-scanning",
        name: "Scan straight from a scanner",
        values: ["verified", "missing"],
        note: "Scan with another app first, then open the PDF in PdfCraft.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/create-documents/scan-documents-to-pdfs/scan.html",
          "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/docs/gaps.md?plain=1#L395-L398",
        ],
      },
      {
        id: "combine-pdfs",
        name: "Combine PDFs",
        values: ["verified", "verified"],
        note: "In our test, PdfCraft’s command-line tool gave each file a bookmark and kept the file’s own bookmarks underneath.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/edit-documents/combine-files/combine-files.html",
          "https://github.com/storytold/pdfcraft#readme",
        ],
        tested: [1],
      },
      {
        id: "organize-pages",
        name: "Rearrange, extract and split pages",
        values: ["verified", "verified"],
        note: "In PdfCraft, nothing changes in your file until you save.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/edit-documents/organize-pages/extract-pages.html",
          "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/README.md?plain=1#L202-L207",
        ],
        tested: [1],
      },
      {
        id: "fill-forms",
        name: "Fill in forms",
        values: ["unknown", "verified"],
        note: "PdfCraft’s command-line tool kept our answers in three ordinary forms. It doesn’t fully support the older kind some governments use.",
        sources: ["", "https://github.com/storytold/pdfcraft#readme"],
        tested: [1],
      },
      {
        id: "sign-documents",
        name: "Sign a document",
        values: ["unknown", "verified"],
        note: "PdfCraft can add a signature or sign with a certificate. A test certificate signature we made with its command-line tool was intact in another program, but other people’s PDF readers don’t trust a certificate you make yourself.",
        sources: [
          "",
          "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
        ],
        tested: [1],
      },
      {
        id: "review-comments",
        name: "Comments and markup",
        values: ["verified", "verified"],
        note: "Both let reviewers mark up a draft. A note and a highlight added with PdfCraft’s command-line tool showed up in another PDF reader.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/share-and-review-documents/review-documents/add-comments.html",
          "https://github.com/storytold/pdfcraft#readme",
        ],
        tested: [1],
      },
      {
        id: "searchable-scans",
        name: "Make scans searchable",
        values: ["verified", "verified"],
        note: "PdfCraft handles one PDF, or several you select, on your own computer.",
        sources: [
          "https://www.adobe.com/acrobat/online/ocr-pdf.html",
          "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/crates/ui-egui/src/workflows/ocr_web.rs#L444-L519",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Adobe Acrobat",
      love: "People keep Acrobat for **stubborn forms, odd files and accurate conversions**. Some still use an old version they bought years ago.",
      miss: "People are tired of **pop-ups and AI prompts**, slow starts and paying for a subscription.",
      quotes: [
        {
          text: "Tried three different PDF viewers that had different bugs or incompatibilities with the form. Finally had to start a Windows VM to run Acrobat, that was the only way to get it done",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35606288",
        },
        {
          text: "none matched the accuracy of Adobe Acrobat’s built-in solution",
          source: "Hacker News, 2025, on converting PDFs",
          href: "https://news.ycombinator.com/item?id=42958027",
        },
        {
          text: 'the minute you open a PDF it starts with a compulsory "AI assistant" popup, whether you like it or not',
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50070142",
        },
        {
          text: "Acrobat is indeed frustratingly slow just starting up without even rendering anything.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50737507",
        },
      ],
    },
    {
      name: "PdfCraft",
      love: "Early fans find PdfCraft **quick and good enough to replace Acrobat**. One has already cancelled.",
      miss: "People report **printing trouble, soft-looking pages and accented letters lost in scans**. Most of these come from PdfCraft’s public issue list, where people go when something breaks.",
      quotes: [
        {
          text: "PdfCraft works well enough for me that I cancelled my subscription",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50065902",
        },
        {
          text: "Since 0.23.0 page content renders soft.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/pdfcraft/issues/8820",
        },
        {
          text: "recognising a scanned German page turns every accented letter into „?“",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/pdfcraft/issues/524",
        },
      ],
    },
  ],
  questions: [
    [
      "Is there a free PDF editor as good as Acrobat?",
      "**For everyday jobs, PdfCraft comes close.** When we replaced a word with PdfCraft’s command-line tool, bullets and indents shifted on one page.",
      "PdfCraft’s features",
      "https://github.com/storytold/pdfcraft#readme",
    ],
    [
      "Can PdfCraft edit the text in a PDF?",
      "**Yes, but treat it as a tool for small fixes.** For a real rewrite, go back to the document the PDF was made from.",
      "PdfCraft’s known gaps",
      "https://github.com/storytold/pdfcraft/blob/main/docs/gaps.md",
    ],
    [
      "Is redaction in PdfCraft permanent?",
      "**On the page, yes, but the word can survive elsewhere in the file.** In our test with PdfCraft’s command-line tool, it was still in bookmark titles and in hidden picture descriptions. Remove hidden information deletes the bookmarks, all of them, but not the descriptions. PdfCraft’s Mac app also removed a photo behind the word, so don’t rely on it for anything sensitive.",
      "The open issue about photos",
      "https://github.com/storytold/pdfcraft/issues/283",
    ],
    [
      "Do my files get uploaded?",
      "**PdfCraft works on your computer and doesn’t need an account.**",
      "How PdfCraft works",
      "https://github.com/storytold/pdfcraft#readme",
    ],
    [
      "Can PdfCraft fill in and sign forms?",
      "**Yes, for ordinary forms.** PdfCraft’s command-line tool kept our answers in three of them. It doesn’t fully support the older kind some governments use. PdfCraft can also add a signature or sign with a certificate, but other people’s PDF readers don’t trust a certificate you make yourself.",
      "PdfCraft’s forms and signing",
      "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
    ],
  ],
  takeaway:
    "**Stay with Acrobat if you need trusted timestamps.** Adobe’s guide explains how to add one to a signature. **Don’t use PdfCraft to redact scans, pages with photos or anything truly sensitive.**\n\n**Choose PdfCraft** if your PDF work is reading, commenting, combining, rearranging and filling in ordinary forms. PdfCraft is still alpha, so install it, print something, use it for your next few documents, and cancel Acrobat only once nothing has sent you back.",
  method:
    "We opened 40 documents published by other people, 1,802 pages in all, with PdfCraft 0.23.2’s command-line tool on a Mac. The Store installs the web edition. We compared sample pages with a second PDF reader. They include a NASA picture book, US tax and immigration forms, a map, a research paper, an Arabic character chart and 30 presentations. Ten of the 40 were already PDFs, and we saved the other 30 as PDFs from their published presentations. We rotated and deleted pages in 35 of them with PdfCraft’s command-line tool, filled in three forms, combined two files, split the NASA book into ten and redacted one word throughout it, then reopened the results in other software. We also added comments and signed files, once with a test certificate. We also replaced a word on five pages in four files. Bullets and indents shifted on one page. PdfCraft wouldn’t replace text in a signed file we tried. PdfCraft also read ten English pages we’d turned into clean, scan-like pictures, and got about 95 of every 100 words right. Most of these jobs ran through PdfCraft’s command-line tool, not by clicking in its window. In Acrobat Pro we opened the same NASA book and ran the same redaction twice, with its hidden-information cleanup off and then on. Acrobat also removed neighboring text on two other pages. With cleanup on, Acrobat turned 155 of the book’s 200 pages into pictures. In Acrobat, we also opened the 35 PDFs we’d edited with PdfCraft’s command-line tool. We used Adobe’s help pages for the other features we could confirm. We couldn’t verify text editing, Word export, form filling or signing in Acrobat Pro.\n\nCompatibility is the percentage of the 35 documents edited with PdfCraft’s command-line tool that passed every check. All 35 documents were published by other people: 8 were already PDFs, and we saved the other 27 as PDFs from their published presentations. We turned the first page and deleted the second with PdfCraft’s command-line tool. Each copy had to open in Acrobat 26.003.22210 with no new error, repair message or question about saving, keep both changes, and look right in both Acrobat and PdfCraft. In Acrobat, we compared 139 of the 1,760 pages with the originals. A program compared the same pages as drawn by PdfCraft’s command-line tool, and we looked at the 24 biggest differences ourselves. Before the test, we decided that a message saying only that a signed file had changed wouldn’t count as a failure. Acrobat said the certification on the original PDF of the US Constitution was valid. On our copy it said the certification was invalid, because the document “has been altered or corrupted since the Certification was applied”. Our two edits did change it, so the copy passed under that rule. All 35 copies made with PdfCraft’s command-line tool passed, so PdfCraft gets an A. The test says nothing about edited text, forms or redaction. Acrobat’s A is for setting the PDF standard, because Adobe created PDF. We didn’t measure it.\n\nWe count Hacker News comments for Acrobat and PdfCraft, plus Linux app store reviews for PdfCraft. We quote GitHub issues to illustrate problems, but they don’t count toward a grade. Performance is ungraded because the demanding jobs haven’t been timed.",
};
