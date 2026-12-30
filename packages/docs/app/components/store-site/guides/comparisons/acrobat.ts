import { acrobatTrial, pdfEditorsTrial } from "../acrobat-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const acrobat: GuideData = {
  slug: "acrobat",
  trial: acrobatTrial,
  additionalTrials: [pdfEditorsTrial],
  grid: {
    apps: ["Adobe Acrobat", "PdfCraft", "ONLYOFFICE Document Editor"],
    rows: [
      {
        id: "fill-forms",
        name: "Fill in forms",
        values: ["verified", "verified", "verified"],
        note: "We filled out three ordinary forms with PdfCraft’s command-line tool. Support for older government forms is limited. In Acrobat Pro, a blank form filled with invented answers kept its text answers, one tick box and one list entry after saving and reopening, and the fields stayed fields. ONLYOFFICE lists filling out PDF forms among the things its free desktop suite does.",
        sources: [
          "",
          "https://github.com/storytold/pdfcraft#readme",
          "https://github.com/ONLYOFFICE/DesktopEditors/blob/v10.0.0/README.md",
        ],
        tested: [0, 1],
      },
      {
        id: "sign-documents",
        name: "Sign a document",
        values: ["verified", "verified", "partial"],
        note: "We signed PDFs with certificates in Acrobat Pro while signed in and in free Acrobat Reader while signed out. Each app marked our own signature as valid when we reopened the copy on the same Mac.\n\nA recipient’s PDF reader may not trust a certificate you create yourself.\n\nPdfCraft can add a signature or sign with a certificate. Another program confirmed that the signature we made with PdfCraft’s command-line tool was intact.\n\nONLYOFFICE inserts a drawn, typed or uploaded signature as a picture. We found no documentation for signing PDFs with a certificate in ONLYOFFICE.",
        sources: [
          "https://github.com/AdobeDocs/document-cloud-learn.en/blob/main/help/acrobat/getting-started/fill-and-sign.md",
          "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
          "https://helpcenter.onlyoffice.com/docs/userguides/pdf-editor/collaboration/adding-signature",
        ],
        tested: [0, 1],
      },
      {
        id: "edit-text",
        name: "Change existing text",
        values: ["verified", "partial", "verified"],
        tested: [0, 1],
        note: "On Mac, short edits in PdfCraft kept the bullets aligned until the text wrapped to a new line. Replacing a word with PdfCraft’s command-line tool shifted bullets and indents on one page. The tool couldn’t edit a signed file. PdfCraft’s makers list reliable text editing as thin or missing. In Acrobat Pro, we replaced one word in ordinary text and the change stayed after saving and reopening, with the same line breaks. We didn’t try columns, tables or scanned pages. ONLYOFFICE’s PDF Editor has an Edit Text button that marks up text boxes for editing.",
        sources: [
          "",
          "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
          "https://helpcenter.onlyoffice.com/docs/userguides/pdf-editor/basic-operations/edit-pdf",
        ],
      },
      {
        id: "review-comments",
        name: "Comments and markup",
        values: ["verified", "verified", "verified"],
        note: "PdfCraft and ONLYOFFICE let reviewers mark up a draft. A note and a highlight added with PdfCraft’s command-line tool showed up in another PDF reader. ONLYOFFICE lets you comment on a text passage and reply in threads, and the passage stays highlighted.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/share-and-review-documents/review-documents/add-comments.html",
          "https://github.com/storytold/pdfcraft#readme",
          "https://helpcenter.onlyoffice.com/docs/userguides/pdf-editor/collaboration/commenting",
        ],
        tested: [1],
      },
      {
        id: "organize-pages",
        name: "Rearrange, extract and split pages",
        values: ["verified", "verified", "verified"],
        note: "In PdfCraft, nothing changes in your file until you save. In two separate Chrome tests with PdfCraft web 0.23.2, saving pages 100–300 of a 600-page PDF produced no file or error message within 90 and 300 seconds, respectively. An earlier test saved 56 of 600 pages as a new PDF. ONLYOFFICE lets you insert, rotate and delete pages, and change their order by dragging thumbnails.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/edit-documents/organize-pages/extract-pages.html",
          "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/README.md?plain=1#L202-L207",
          "https://helpcenter.onlyoffice.com/docs/userguides/pdf-editor/basic-operations/edit-pdf",
        ],
        tested: [1],
      },
      {
        id: "combine-pdfs",
        name: "Combine PDFs",
        values: ["verified", "verified", "verified"],
        note: "In our test, PdfCraft’s command-line tool gave each file a bookmark and kept the file’s own bookmarks underneath. ONLYOFFICE’s makers say you can copy pages from one PDF file and paste them into another.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/edit-documents/combine-files/combine-files.html",
          "https://github.com/storytold/pdfcraft#readme",
          "https://helpcenter.onlyoffice.com/docs/userguides/pdf-editor/basic-operations/edit-pdf",
        ],
        tested: [1],
      },
      {
        id: "searchable-scans",
        name: "Make scans searchable",
        values: ["verified", "verified", "missing"],
        note: "PdfCraft handles one PDF, or several you select, on your own computer. ONLYOFFICE’s scan reader runs in Document Editor only, not in the PDF Editor. It pulls text out of a picture into a document. That does not add a searchable text layer to the PDF itself, so a scanned PDF stays made of pictures.",
        sources: [
          "https://www.adobe.com/acrobat/online/ocr-pdf.html",
          "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/crates/ui-egui/src/workflows/ocr_web.rs#L444-L519",
          "https://github.com/ONLYOFFICE/onlyoffice.github.io/blob/76ad7540cc0c600cce1eba14c814b8fea3c06cf1/sdkjs-plugins/content/ocr/config.json#L81",
        ],
      },
      {
        id: "word-export",
        name: "Export to Word",
        values: ["verified", "partial", "partial"],
        tested: [0],
        note: "PdfCraft’s Word files lose the layout, so expect to tidy up. We exported one simple two-page document from Acrobat Pro and opened it in Word. The text was editable and the line breaks and numbered list came through. The bold title line moved into the page header with automatic page numbers, so you change it there, not in the body. Our document had no columns, tables, pictures or scans. ONLYOFFICE lists Word among the formats a PDF can be downloaded as, through conversion, so check the layout in Word.",
        sources: [
          "",
          "https://github.com/storytold/pdfcraft/blob/main/docs/gaps.md",
          "https://helpcenter.onlyoffice.com/docs/userguides/pdf-editor/helpful-hints/supported-formats",
        ],
      },
      {
        id: "direct-scanning",
        name: "Scan straight from a scanner",
        values: ["verified", "missing", "missing"],
        note: "Scan in a separate app first, then open the PDF in PdfCraft. We found no scanner option in ONLYOFFICE’s Insert menu.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/create-documents/scan-documents-to-pdfs/scan.html",
          "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/docs/gaps.md?plain=1#L395-L398",
          "https://helpcenter.onlyoffice.com/docs/userguides/pdf-editor/program-interface/insert-tab",
        ],
      },
      {
        id: "ocr-corrections",
        name: "Correct misread words",
        values: ["verified", "partial", "missing"],
        note: "Acrobat points out words it was unsure of. PdfCraft colors them too, but only if you install Tesseract, a free text reader. ONLYOFFICE can’t do this in a PDF. Its scan reader only copies text from a picture into a document.",
        sources: [
          "https://helpx.adobe.com/nz/acrobat/desktop/create-documents/scan-documents-to-pdfs/fix-scanned-text.html",
          "https://github.com/storytold/pdfcraft/blob/v0.23.2/crates/ocr/README.md",
          "https://helpcenter.onlyoffice.com/docs/userguides/plugins/ocr",
        ],
      },
      {
        id: "compare-versions",
        name: "Compare two versions",
        values: ["verified", "partial", "missing"],
        note: "PdfCraft shows two versions side by side but lumps images, comments and formatting together. We found no command to compare two PDFs in ONLYOFFICE’s PDF Editor code.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/share-and-review-documents/review-documents/compare-documents.html",
          "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/docs/gaps.md?plain=1#L401-L408",
          "https://github.com/ONLYOFFICE/sdkjs/blob/9d2138866d929be32f1d107e8b5bfae36156e097/pdf/api.js",
        ],
      },
      {
        id: "accented-text-recognition",
        name: "Accented letters in scans",
        values: ["verified", "partial", "missing"],
        note: "PdfCraft’s built-in reader misses accents, so check names like José. Installing Tesseract, a free text reader, adds more languages. ONLYOFFICE doesn’t read scans in a PDF. Its scan reader only copies text from a picture into a document.",
        sources: [
          "https://helpx.adobe.com/acrobat/web/share-review-and-export/export-and-print/ocr-supported-languages.html",
          "https://github.com/storytold/pdfcraft/blob/v0.23.2/crates/ocr/README.md",
          "https://helpcenter.onlyoffice.com/docs/userguides/plugins/ocr",
        ],
      },
      {
        id: "permanent-redaction",
        name: "Permanent redaction",
        values: ["verified", "partial", "partial"],
        note: "In PdfCraft, click … and then Apply before you save, and search the saved copy for the word. Don’t use it on pages with photos. It can delete the whole picture. PdfCraft’s command-line tool removed the word from the page but left it in bookmarks and hidden picture descriptions. Acrobat kept the photo. With its normal cleanup on, it cleared the hidden word too, but turned most pages into pictures with no selectable text. With the cleanup off, the hidden word stayed. In one test PDF, ONLYOFFICE removed the text we marked. Even after Remove Hidden Information, the name remained in a picture’s hidden description. Check the saved copy before sharing it.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/protect-documents/redact-pdfs/redacting-sanitizing.html",
          "https://github.com/storytold/pdfcraft/issues/283",
          "https://helpcenter.onlyoffice.com/docs/userguides/pdf-editor/basic-operations/redact",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "trusted-timestamps",
        name: "Trusted timestamps",
        values: ["verified", "missing", "missing"],
        note: "PdfCraft can’t ask a timestamp server to confirm when you signed. ONLYOFFICE inserts a signature you draw, type or upload as a picture. Its signature help lists only those three ways, with no certificate and no timestamp server, so there is no trusted timestamp.",
        sources: [
          "https://helpx.adobe.com/acrobat/desktop/e-sign-documents/fill-sign-documents/add-time-stamps.html",
          "https://github.com/storytold/pdfcraft/blob/1955e5635f37405e001a086eb00f06762d3296a7/crates/engine/src/catalog.rs#L383-L398",
          "https://helpcenter.onlyoffice.com/docs/userguides/pdf-editor/collaboration/adding-signature",
        ],
      },
    ],
  },
  gridIntro:
    "Both free editors can rearrange pages and fill in forms. **Only Acrobat can add a trusted timestamp** to show when you signed.",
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
          emphasis: "the only way to get it done",
        },
        {
          text: "none matched the accuracy of Adobe Acrobat’s built-in solution",
          source: "Hacker News, 2025, on converting PDFs",
          href: "https://news.ycombinator.com/item?id=42958027",
          emphasis: "none matched the accuracy",
        },
        {
          text: 'the minute you open a PDF it starts with a compulsory "AI assistant" popup, whether you like it or not',
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50070142",
          emphasis: 'a compulsory "AI assistant" popup',
        },
        {
          text: "Acrobat is indeed frustratingly slow just starting up without even rendering anything.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50737507",
          emphasis: "frustratingly slow just starting up",
        },
      ],
    },
    {
      name: "PdfCraft",
      love: "Early fans like **PdfCraft’s speed** and the chance to drop an Acrobat subscription.",
      miss: "People report **printing trouble, soft-looking pages and accented letters lost in scans**. Most of these come from PdfCraft’s public issue list, where people go when something breaks.",
      quotes: [
        {
          text: "PdfCraft works well enough for me that I cancelled my subscription",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50065902",
          emphasis: "works well enough for me",
        },
        {
          text: "Since 0.23.0 page content renders soft.",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/pdfcraft/issues/8820",
          emphasis: "page content renders soft",
        },
        {
          text: "recognising a scanned German page turns every accented letter into „?“",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/pdfcraft/issues/524",
          emphasis: "turns every accented letter into „?“",
        },
      ],
    },
  ],
  questions: [
    [
      "Is there a free PDF editor as good as Acrobat?",
      "**For everyday jobs, PdfCraft comes close, and ONLYOFFICE edits PDF text in the free desktop app.** On Mac, short edits in PdfCraft kept the bullets aligned until the text wrapped to a new line. Replacing a word with PdfCraft’s command-line tool shifted bullets and indents on one page.",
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
      "**Marking a word doesn’t remove it.** In PdfCraft, click … and then Apply before you save, and search the saved copy for the word. Don’t use it on pages with photos. It can delete the whole picture.\n\nSaving before Apply left the word in the PDF without warning. After Apply, searching the saved copy found no matches.\n\nPdfCraft’s command-line tool removed the word from the page but left it in bookmarks and hidden picture descriptions. Cleanup deleted the bookmarks, but the descriptions still contained the word.",
      "The open issue about photos",
      "https://github.com/storytold/pdfcraft/issues/283",
    ],
    [
      "Can ONLYOFFICE edit the text in a PDF?",
      "**Yes.** ONLYOFFICE says the free desktop app includes Edit Text, so you can correct a few words without converting the PDF.",
      "ONLYOFFICE Desktop Editors changelog",
      "https://github.com/ONLYOFFICE/DesktopEditors/blob/v10.0.0/CHANGELOG.md",
    ],
    [
      "Is Preview on a Mac enough?",
      "**Yes, if you fill in forms, add notes and move pages around.** In our test, a line we redacted in Preview was gone from the saved file.\n\nPreview can’t change existing text, compare two versions or export to Word. When we joined two PDFs, the second one lost its bookmarks.",
      "Preview test results",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pdf-editors/features.md",
    ],
    [
      "Is Stirling PDF a good free alternative?",
      "**It covers a lot without an account.** We changed text, filled in a form, joined files and signed with a certificate.\n\nSaving from its page editor dropped every bookmark in our test. The separate tools for rotating and removing pages kept them. Reading scanned pages needs an account.",
      "Stirling PDF test results",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pdf-editors/features.md",
    ],
    [
      "Do my files get uploaded?",
      "**PdfCraft works on your computer and doesn’t need an account.**",
      "How PdfCraft works",
      "https://github.com/storytold/pdfcraft#readme",
    ],
    [
      "Can PdfCraft fill in and sign forms?",
      "**Yes, for ordinary forms.** Reopen your copy and check each answer before sending it. PdfCraft has limited support for some older government forms.\n\nPdfCraft can also add a signature or sign with a certificate. Other readers won’t trust a certificate you make yourself.",
      "PdfCraft’s forms and signing",
      "https://github.com/storytold/pdfcraft/blob/v0.23.2/README.md",
    ],
  ],
  takeaway:
    "**Choose PdfCraft for reading, commenting, combining files and ordinary forms.** It’s still in alpha, so try printing and saving your own documents before you switch.\n\n**Choose ONLYOFFICE to edit text, fill forms and rearrange pages** in one free desktop app. Its scan reader works in Document Editor and won’t make a scanned PDF searchable.\n\n**Keep Acrobat for trusted signing timestamps.** Don’t rely on PdfCraft to remove private details. In Acrobat, check hidden picture descriptions before sharing.",
  method:
    "The clips show PdfCraft’s web edition, and the stills show its Mac app. Acrobat Pro found all 17 matches for “Etna” across eight pages of the 200-page NASA book. With cleanup on, 155 pages lost selectable text.\n\nPdfCraft 0.23.2 in Agent-Native saved both edited copies to Downloads on a Mac. In a separate check, we inserted letters inside a word and extracted the text from the saved PDF to confirm they stayed. We didn’t check that file’s layout after reopening. Both PdfCraft’s desktop app and the web edition Get installs run locally without an account or upload. We read six fields on each of three forms saved by PdfCraft’s command-line tool. Our check in MuPDF accepted a match on the first character alone, so it couldn’t confirm every answer in full. We didn’t check the answers in Acrobat.\n\nAll 23 PDFs saved by ONLYOFFICE retained the original file inside the copy. We used ONLYOFFICE’s documentation and 10.0.0 changelog for Edit Text, OCR plugin scope (Document Editor only, extracting text from PNG/JPG) and signature options.\n\nWe opened 40 documents published by other people, 1,802 pages in all, with PdfCraft 0.23.2’s command-line tool on a Mac. We compared sample pages with a second PDF reader. They include a NASA picture book, US tax and immigration forms, a map, a research paper and 30 presentations. Ten of the 40 were already PDFs, and we saved the other 30 as PDFs from their published presentations. PdfCraft’s file count comes only from the web-edition test on 23 documents. As separate checks with the command-line version, and not part of that count, we filled in three forms, combined two files, split the NASA book into ten and redacted one word throughout it, then reopened the results in other software. In that command-line redaction copy, the word still appeared in bookmark titles and hidden picture descriptions; running Remove hidden information deleted all bookmarks but not the descriptions. In another separate command-line check, Acrobat marked a signed document’s certification invalid after we changed its pages. We also added comments and signed files, once with a test certificate. We also replaced a word on five pages in four files. Bullets and indents shifted on one page. PdfCraft wouldn’t replace text in a signed file we tried. PdfCraft also read ten English pages we’d turned into clean, scan-like pictures, and got about 95 of every 100 words right. Most of these separate checks ran through PdfCraft’s command-line tool, not by clicking in its window. In Acrobat Pro we opened the same NASA book and ran the same redaction twice, with its hidden-information cleanup off and then on. Acrobat also removed neighboring text on two other pages. With cleanup on, Acrobat turned 155 of the book’s 200 pages into pictures. In Acrobat, we also opened the 23 PDFs we’d edited in PdfCraft’s web edition. We used Adobe’s help pages for the other features we could confirm.\n\nOn December 23, 2026, we tried text editing, Word export and form filling in Acrobat Pro 26.003.22210, and all three worked. Our first attempt to create a digital ID stopped at the password step.\n\nOn December 26, 2026, we signed a test PDF in free Acrobat Reader 26.003.22210 for Mac without signing in. We used a certificate we created and saved to a file.\n\nOn December 27, we signed a separate PDF in Acrobat Pro for Mac while signed in, using a new certificate saved to a file. Both Pro and Reader marked our own signatures as valid on reopening and confirmed that the documents hadn’t changed.\n\nEach signing time came from the Mac’s clock. We didn’t check whether a recipient’s software would trust either certificate.\n\nWe left printing and making PDFs from other files out of the feature table, because we haven’t checked them in Acrobat.\n\nWe tested PdfCraft’s web edition on 23 documents published by other people. Three were already PDFs, and we saved the other 20 as PDFs from their published presentations. All 23 kept both page changes. In 10 the pages looked right in PdfCraft and Acrobat, six failed, and for seven our AI readers couldn’t tell. 16 files had clear results. The A came off because we gave it for tests with PdfCraft’s command-line tool, and we now test the web edition that Get installs. We turned the first page and deleted the second in PdfCraft’s web edition. Each copy had to open in Acrobat 26.003.22210 with no new error, repair message or question about saving, keep both changes, and look right in both Acrobat and PdfCraft. We compared 91 of the 886 pages with the originals. PdfCraft showed a white line up to two pixels wide at the edge of some pages, and Acrobat didn’t. We had decided before counting that this line alone doesn’t fail a page. No file passed because of that, but three ended as “couldn’t tell” instead of failing. We chose the first, third, middle and last page of each document, and three pages of the shortest one. AI readers compared the originals in PdfCraft and Acrobat, and the originals with the changed copies. In one document, regular text is light gray and thinner instead of nearly black. In one slide deck, a word in a logo was brighter turquoise instead of muted gray-blue. In another deck, small white text looks gray and thinner, including a line of text under a heading. In another deck, one thick black table line showed as two thin ones. In one form, PdfCraft drew blue outlines around the fields and a smaller dropdown arrow. The saved file still looked right in Acrobat. In the sixth, the differences were so small that a later check could hardly see them. Two of three readers failed it. That check looked at all six failed files again for mistakes in our test and found none. It used the same kind of AI model that had read them before. For seven files, our AI readers couldn’t agree on whether the pages matched. Those files don’t count as passed. After the first two readers disagreed about how smooth the letters looked, we decided that small smoothing differences don’t count as faults. A third AI model then read the disputed pages, and every page both had failed. This count is about page changes and how pages look. It says nothing about redaction. Adobe created PDF, so Acrobat’s Compatibility says Native. Overall leaves it out.\n\nEach app’s user feedback sources are listed with its reports. We quote GitHub issues to illustrate problems, but they don’t count toward a grade. We added ONLYOFFICE Document Editor on December 24, 2026. On December 28, we used Redact and Remove Hidden Information in ONLYOFFICE 10.0.0 for Mac on one test PDF. The invented name disappeared from the page text, bookmark and file details but remained in the picture’s hidden description. That day we also made the same two page changes in ONLYOFFICE 10.0.0 for Mac, on the same 23 PDFs. All 23 saved copies opened again in ONLYOFFICE with both changes. We compared the pages that were left with the originals in two other programs, Poppler and qpdf, and found no page that looked different and no link to another page that broke. In 20 files, a bookmark to the deleted page now leads nowhere. In the NASA book, 91 of 134 links now point to the top of their page. We also compared all 863 remaining pages in ONLYOFFICE with the corresponding original pages, allowing for the rotation. We saw no new differences after saving.\n\nOn the same 91 sample pages used for PdfCraft, 21 of 23 originals looked the same in ONLYOFFICE and Acrobat Pro. In ONLYOFFICE, the State dropdown arrow on Form I-9 was smaller and the fields had a different tint. On a slide about the microbiome, one thick table divider appeared as two thin lines. Both differences were visible in the originals before editing.\n\nWe reopened the ONLYOFFICE copies in free Acrobat Reader 26.003.22210. We used Acrobat Pro only as a reference for the originals. All 23 copies kept both changes and matched their originals in Reader after allowing for the edits. On 20 files, Reader reported a missing printer on both the original and the copy. No copy caused a new error, repair message or question about saving.\n\nOn the original PDFs, Reader matched Pro on 22 of 23 files. Reader showed a smaller State arrow on Form I-9 both before and after editing. That form already failed the comparison between ONLYOFFICE and Pro, so the difference between Adobe’s two views couldn’t change the result. The same 21 of 23 files passed every check, two failed and none were unclear. In all 23 copies, the complete original was still inside the file.\n\nIn PdfCraft installed through Agent-Native Desktop 0.2.2458, we marked a word and chose Apply from the … menu. Saving before Apply left the word in the PDF without warning. After Apply, searching the saved copy found no matches.",
};
