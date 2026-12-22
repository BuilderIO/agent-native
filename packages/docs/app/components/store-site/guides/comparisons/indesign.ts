import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const indesign: GuideData = {
  slug: "indesign",
  grid: {
    apps: ["Adobe InDesign", "DesignCraft"],
    rows: [
      {
        id: "save-indd-files",
        name: "Save .indd files",
        values: ["verified", "missing"],
        note: "DesignCraft saves its own format and exports IDML, the exchange format.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/get-started/system-and-product-info/supported-file-formats.html",
          "https://github.com/storytold/designcraft#readme",
        ],
      },
      {
        id: "open-indd-files",
        name: "Open .indd files",
        values: ["verified", "partial"],
        note: "DesignCraft converts the file as it opens it. All four files we opened lost some text, and three of them were missing their fonts. Endnotes are dropped without a warning.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/get-started/system-and-product-info/supported-file-formats.html",
          "https://github.com/storytold/designcraft/issues/3941",
        ],
        tested: [1],
      },
      {
        id: "open-and-save-idml",
        name: "Open and save IDML",
        values: ["verified", "partial"],
        note: "IDML is the exchange format for moving a layout between the two. DesignCraft’s makers say the return trip isn’t proven on real files, and DesignCraft drops endnotes when it opens an IDML file.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/get-started/system-and-product-info/supported-file-formats.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#3-idml-round-trip-isnt-proven-on-real-files-ff",
          "https://github.com/storytold/designcraft/issues/3941",
        ],
      },
      {
        id: "tables",
        name: "Tables",
        values: ["verified", "partial"],
        note: "DesignCraft handles headers, merged cells and tables that run over several pages. Some of InDesign’s table options are missing.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/add-tables-and-data/format-tables/combine-tables.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#12-tables-in-depth-f",
        ],
      },
      {
        id: "contents-indexes-and-multi-file-books",
        name: "Contents, indexes and multi-file books",
        values: ["verified", "partial"],
        note: "DesignCraft can join chapters into a book and make one table of contents. It can’t build one index across the book.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/indexes-and-references/add-a-table-of-contents/generate-maintain-tocs.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#15-long-documents-in-depth-f",
        ],
      },
      {
        id: "spelling-and-hyphenation-in-many-languages",
        name: "Spelling and hyphenation in many languages",
        values: ["verified", "partial"],
        note: "DesignCraft has an English spelling dictionary. Other languages need a dictionary you install, and hyphenation covers about two dozen languages.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/language-and-proofing/spell-check/check-spelling.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#13-hyphenation-and-spelling-languages-t-l",
        ],
      },
      {
        id: "indesign-plug-ins-and-scripts",
        name: "InDesign plug-ins and scripts",
        values: ["verified", "missing"],
        note: "DesignCraft has its own scripts and lets AI agents control it, but tools made for InDesign don’t run.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/app-integrations/install-plugins.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#22-indesign-scripting-compatibility-e",
        ],
      },
      {
        id: "share-a-link-for-comments",
        name: "Share a link for comments",
        values: ["verified", "missing"],
        note: "InDesign can collect comments on a web link. With DesignCraft, send a PDF.",
        sources: [
          "https://helpx.adobe.com/sg/indesign/desktop/collaborate-and-review/share-and-collaborate/share-for-review-overview.html",
          "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
        ],
      },
      {
        id: "pdf-x-files-for-printers",
        name: "PDF/X files for printers",
        values: ["verified", "partial"],
        note: "Ordinary photos pass in DesignCraft’s PDF/X-4. RGB (screen) colors you pick in the layout, or RGB inside a placed PDF, can fail its check. The older PDF/X-1a converts RGB for you, but an open report describes gray or brown bands in pictures with blue gradients. Ask your printer which one they take, and check a proof.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/print/print-production-and-file-creation/produce-print-ready-pdf-files.html",
          "https://github.com/storytold/designcraft/blob/v0.23.0/crates/pdf/src/pdfx/tests.rs",
          "https://github.com/storytold/designcraft/issues/4194",
        ],
        tested: [1],
      },
      {
        id: "text-that-flows-from-frame-to-frame",
        name: "Text that flows from frame to frame",
        values: ["verified", "verified"],
        note: "Both can run one story through linked frames. In DesignCraft, automatic page creation can leave extra pages that are hard to delete, so link frames by hand.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/add-and-manage-text/add-and-import-text/thread-text-frames.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md",
        ],
        tested: [1],
      },
      {
        id: "parent-pages",
        name: "Parent pages",
        values: ["verified", "verified"],
        note: "Put page numbers and repeating artwork on a parent page and every page follows.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/create-and-organize-pages/create-and-manage-parent-pages/about-parent-pages.html",
          "https://github.com/storytold/designcraft#readme",
        ],
        tested: [1],
      },
      {
        id: "paragraph-and-character-styles",
        name: "Paragraph and character styles",
        values: ["verified", "verified"],
        note: "Both can also style text by pattern, such as every price or every phone number.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/format-and-style-text/text-styles/create-grep-styles.html",
          "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
        ],
        tested: [1],
      },
      {
        id: "personalized-copies-from-a-spreadsheet",
        name: "Personalized copies from a spreadsheet",
        values: ["verified", "verified"],
        note: "Both call this Data Merge. It fills names, addresses or pictures into a template.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/automation-and-scripting/merge-data/merge-data.html",
          "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
        ],
        tested: [1],
      },
      {
        id: "warnings-before-you-print-and-packaging",
        name: "Warnings before you print, and packaging",
        values: ["verified", "verified"],
        note: "Both list missing fonts, missing pictures and text that doesn’t fit, and can gather everything into one folder.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/print/preflight/create-and-manage-preflight-profiles.html",
          "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
        ],
        tested: [1],
      },
      {
        id: "see-each-ink-before-printing",
        name: "See each ink before printing",
        values: ["verified", "verified"],
        note: "Both can show one ink at a time, including spot colors.",
        sources: [
          "https://helpx.adobe.com/indesign/using/preparing-print-separations.html",
          "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
        ],
      },
      {
        id: "epub-books",
        name: "EPUB books",
        values: ["verified", "verified"],
        note: "Both can make an ebook. If you need fixed pages, DesignCraft saves each one as a picture. Check the reading order separately from the print version.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/save-export-and-publish/export-to-epub/export-to-epub.html",
          "https://github.com/storytold/designcraft#readme",
        ],
        tested: [1],
      },
    ],
  },
  gridIntro:
    "The daily tools match up well. **The gaps are in long books, big tables and working with other people.**",
  feedback: [
    {
      name: "Adobe InDesign",
      love: "**Control over long documents and good-looking text.** Some people who dropped the rest of Adobe kept this one.",
      miss: "**A fair price for occasional use, and fewer crashes.** Old files stay locked away once the payments stop.",
      quotes: [
        {
          text: "i’ve weaned myself off everything adobe except indesign, there just doesn’t seem to be an alternative w all the functionality i need",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/mollybrooks.bsky.social/post/3lryc5jiiqs2w",
        },
        {
          text: "InDesign is better for typography and layout for text imo.",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/dominiqueramseyart.bsky.social/post/3l47j2jysi52l",
        },
        {
          text: "All the documents I created in InDesign are as good as gone. I still have the files, but they're locked behind proprietary software that I couldn't use even if I wanted to.",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=30521882",
        },
        {
          text: "InDesign constantly crashes on me and does this thing now where the text just vanishes until I grab the text box and move it.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/wandawalker.bsky.social/post/3mcnjqckg6s2q",
        },
      ],
    },
    {
      name: "DesignCraft",
      love: "**Simple layouts and fillable PDF forms** that get finished in an evening.",
      miss: "**Reliable pasting, saving and fonts.** These problems come from its public bug list, where people go when something breaks.",
      quotes: [
        {
          text: "I'm impressed. Not perfect, but damn close and achieved exactly what I wanted it to do tonight.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/bluedonkey.mastodon.social.ap.brid.gy/post/3n3oe7ne66ms2",
        },
        {
          text: "I've used it for a few things, mostly making form fillable pdfs with designcraft. Seems pretty cool.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50053116",
        },
      ],
    },
  ],
  questions: [
    [
      "Can DesignCraft open my .indd files?",
      "Yes, but check every page. Some text may no longer fit, and endnotes disappear without a warning. Install the original fonts first, and keep a PDF from InDesign to compare.",
      "The open report about endnotes",
      "https://github.com/storytold/designcraft/issues/3941",
    ],
    [
      "Can I send my work back to someone with InDesign?",
      "Export IDML and ask them to check it, because that trip hasn't been proven on real files. DesignCraft can't save .indd, so keep the original too.",
      "Moving files between the two",
      "https://github.com/storytold/designcraft/blob/main/docs/file-format-parity.md",
    ],
    [
      "Is it ready for paid print work?",
      "For a simple flyer or booklet, with a printed proof, it can be. Its makers still call it an early test version.",
      "What DesignCraft still lacks",
      "https://github.com/storytold/designcraft/blob/main/docs/gaps.md",
    ],
    [
      "Can I open my old files after I cancel Adobe?",
      "Not in InDesign. DesignCraft may open them, and saving PDF and IDML copies before you cancel is safer.",
      "DesignCraft's supported formats",
      "https://github.com/storytold/designcraft#readme",
    ],
    [
      "What about Affinity or Scribus?",
      "Both are free. Affinity is a polished design app whose code isn't public. Scribus is open source, with a long history and its own way of doing things. This guide covers apps you can get and change through our Store.",
      "Affinity",
      "https://www.affinity.studio/",
    ],
  ],
  takeaway:
    "**Stay with InDesign if layout is your job.** Magazines, textbooks, catalogs and shared agency files need the parts DesignCraft hasn't finished.\n\n**Choose DesignCraft for your own simple layouts.** A flyer, a zine, a menu or a small booklet is a fair first project, as long as nobody needs the .indd file back.\n\n**Use DesignCraft to rescue old work.** If you've stopped paying Adobe and need the text and pictures from an old layout, **it may open the file you thought was locked away.**\n\nBefore you cancel, export every layout you care about as both PDF and IDML. You'll have something that prints and something other apps can open.",
  method:
    "We opened four InDesign documents, from one page to 28, with DesignCraft 0.23.0’s command-line tool. All four opened. For the 28-page booklet we had the original fonts and pictures, and compared all of them with the PDF that InDesign made. The page that changed most was the one shown above, at 6.8%. On a typical page it was between 2% and 3%. The other three files were opened without their original fonts, and all four lost some text. The converter DesignCraft uses was developed with files from the same public collection, so your own files may do worse. There's no compatibility grade until we've tried more.\n\nSpeed isn't graded yet, so there's no overall grade.\n\nThe development grade is the share of full months, over the last year, with a dated public release. DesignCraft first came out in October 2026 and has had a release in its only full month since. InDesign had them in 10 of the last 12 months.\n\nFor features, a full yes counts as one, partly as half and no as nothing. InDesign scores 16 of 16 and DesignCraft 10.\n\nFor user feedback, we read firsthand reports from public forums and social posts. A product only gets a grade when we have at least 40 of them in total. We don't turn public bug lists into scores, because people go there to report problems.\n\nThe booklet in our pictures is the Connected Interaction Kit by TU Delft, with layout and graphic design by Adriaan Bernstein, Frederik Ueberschär and Yeun Kim, shared under the CERN Open Hardware Licence.",
};
