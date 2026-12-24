import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const indesign: GuideData = {
  slug: "indesign",
  grid: {
    apps: ["Adobe InDesign", "DesignCraft"],
    rows: [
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
        id: "paragraph-and-character-styles",
        name: "Paragraph and character styles",
        values: ["verified", "verified"],
        note: "In DesignCraft, changing a style updated the text that used it. Both apps also document styling text by pattern, such as every price.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/format-and-style-text/text-styles/create-grep-styles.html",
          "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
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
        id: "warnings-before-you-print-and-packaging",
        name: "Warnings before you print, and packaging",
        values: ["verified", "verified"],
        note: "Both list missing fonts, missing pictures and text that doesn’t fit, and can gather everything into one folder.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/print/preflight/create-and-manage-preflight-profiles.html",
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
          "https://github.com/storytold/designcraft/issues/4194",
        ],
        tested: [1],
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
        note: "Both can make an ebook. In DesignCraft’s web edition, both of our chapters appeared in the contents after we set the heading style to export as h1, turned on Split Document in that style, and split the book by export tags. If you need fixed pages, DesignCraft saves each one as a picture. Check the reading order separately from the print version.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/save-export-and-publish/export-to-epub/export-to-epub.html",
          "https://github.com/storytold/designcraft#readme",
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
        id: "personalized-copies-from-a-spreadsheet",
        name: "Personalized copies from a spreadsheet",
        values: ["verified", "partial"],
        note: "Both call this Data Merge. It fills names, addresses or pictures into a template. In the web edition that Get installs, we couldn’t choose a spreadsheet file. The maker offers this in its desktop app.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/automation-and-scripting/merge-data/merge-data.html",
          "https://github.com/storytold/designcraft/blob/v0.22.0/docs/target-app-parity.md#L285",
        ],
        tested: [1],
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
    ],
  },
  gridIntro:
    "The daily tools match up well. **The gaps are in long books, big tables and working with other people.** We tried linked frames, styles, data merge and EPUB in the web edition Get installs. We tried opening .indd files and PDF/X only with DesignCraft’s command-line tool.",
  feedback: [
    {
      name: "Adobe InDesign",
      love: "**Control over long documents and good-looking text.**",
      miss: "**A fair price for occasional use, and fewer crashes.** One person still has their InDesign files but can no longer open them.",
      quotes: [
        {
          text: "All the documents I created in InDesign are as good as gone. I still have the files, but they're locked behind proprietary software that I couldn't use even if I wanted to.",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=30521882",
        },
      ],
    },
    {
      name: "DesignCraft",
      love: "**Simple layouts and fillable PDF forms.**",
      miss: "**Reliable saving and fonts.** These problems come from its public bug list, where people go when something breaks.",
      quotes: [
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
      "Export IDML and ask them to check it, because only 5 of the 16 layouts we sent back that way passed. DesignCraft can’t save .indd, so keep the original too.",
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
      "Both are free. Affinity is a polished design app whose code isn't public. Scribus is open source, with a long history and its own way of doing things. This guide covers apps you can get and change in Apps & Mods.",
      "Affinity",
      "https://www.affinity.studio/",
    ],
  ],
  takeaway:
    "**Stay with InDesign if layout is your job.** Magazines, textbooks, catalogs and shared agency files need the parts DesignCraft hasn't finished.\n\n**Choose DesignCraft for your own simple layouts.** A flyer, a zine, a menu or a small booklet is a fair first project, as long as nobody needs the .indd file back.\n\n**Use DesignCraft to rescue old work.** If you've stopped paying Adobe and need the text and pictures from an old layout, **it may open the file you thought was locked away.**\n\nBefore you cancel, export every layout you care about as both PDF and IDML. You'll have something that prints and something other apps can open.",
  method:
    "InDesign sets the standard for its own files, so we didn’t measure its A for compatibility.\n\nWe used DesignCraft 0.23.0 at the command line. Get installs the 0.22.0 web edition, where we tried linked frames, styles, data merge and EPUB. If only the maker’s desktop app has a feature, it counts as partly.\n\nWe opened four InDesign documents, from one page to 28, with DesignCraft 0.23.0’s command-line tool. All four opened. For the 28-page booklet we had the original fonts and pictures, and compared all of them with the PDF that InDesign made. The biggest difference was 6.8% of the pixels on one page. On a typical page it was between 2% and 3%. The other three files were opened without their original fonts, and all four lost some text. The converter DesignCraft uses was developed with files from the same public collection, so your own files may do worse. We exported EPUBs with DesignCraft’s command-line tool and in the web edition. We haven’t tried exporting PowerPoint slides.\n\nWe count months with a dated release over the last year. An app with fewer than six full months of release history also needs two public updates after its first release, at least two weeks apart.\n\nFor features, a full yes counts as one, partly as half and no as nothing.\n\nFor user feedback, we read firsthand reports on Hacker News. A product only gets a grade when we have at least 40 of them in total. We don't turn public bug lists into scores, because people go there to report problems.\n\nFor the layout count, we opened InDesign’s IDML exchange files in DesignCraft’s 0.22.0 web edition, made one planned text change in each and saved IDML again. InDesign opened the files by script; we didn’t open them by hand. We compared with InDesign’s own reopened copy, so changes InDesign made itself are not counted against DesignCraft. 5 of 16 layouts passed. One of the eleven that failed did so because InDesign crashed both times we opened the file DesignCraft saved.",
};
