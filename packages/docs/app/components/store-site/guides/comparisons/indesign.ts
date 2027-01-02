import { indesignTrial } from "../indesign-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const indesign: GuideData = {
  slug: "indesign",
  trial: indesignTrial,
  grid: {
    apps: ["Adobe InDesign", "DesignCraft", "Scribus"],
    rows: [
      {
        id: "open-indd-files",
        name: "Open .indd files",
        values: ["verified", "partial", "missing"],
        note: "DesignCraft kept our headline edit in its own format on Linux, but the flyer’s text overflowed with substitute fonts. Its separate command-line tool lost text in every .indd file we tried, even one with the original fonts. DesignCraft also drops endnotes without warning. Scribus needs an IDML copy, and even then most layouts needed repairs or opened empty.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/get-started/system-and-product-info/supported-file-formats.html",
          "https://github.com/storytold/designcraft/issues/3941",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/readme.html",
        ],
        tested: [1],
      },
      {
        id: "text-that-flows-from-frame-to-frame",
        name: "Text that flows from frame to frame",
        values: ["verified", "verified", "verified"],
        note: "All three can run one story through linked frames. In DesignCraft, automatic page creation can leave extra pages that are hard to delete, so link frames by hand. Scribus flows text between frames by hand, automatically, or with fixed pages.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/add-and-manage-text/add-and-import-text/thread-text-frames.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/specs.html",
        ],
        tested: [1],
      },
      {
        id: "paragraph-and-character-styles",
        name: "Paragraph and character styles",
        values: ["verified", "verified", "verified"],
        note: "Changing a style in DesignCraft updates the text that uses it. InDesign and DesignCraft also document styling text by pattern, such as every price. Scribus has paragraph styles for a whole paragraph and character styles for the selected text.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/format-and-style-text/text-styles/create-grep-styles.html",
          "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/WwStyles.html",
        ],
        tested: [1],
      },
      {
        id: "parent-pages",
        name: "Parent pages",
        values: ["verified", "verified", "verified"],
        note: "Put page numbers and repeating artwork on a parent page and every page follows. Scribus calls these master pages.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/create-and-organize-pages/create-and-manage-parent-pages/about-parent-pages.html",
          "https://github.com/storytold/designcraft#readme",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/pagetemplate1.html",
        ],
      },
      {
        id: "tables",
        name: "Tables",
        values: ["verified", "partial", "verified"],
        note: "DesignCraft handles headers, merged cells and tables that run over several pages. Some of InDesign’s table options are missing. Scribus lists merged cells and styles for tables and cells.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/add-tables-and-data/format-tables/combine-tables.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#12-tables-in-depth-f",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/specs.html",
        ],
      },
      {
        id: "warnings-before-you-print-and-packaging",
        name: "Warnings before you print, and packaging",
        values: ["verified", "verified", "verified"],
        note: "InDesign and DesignCraft list missing fonts, missing pictures and text that doesn’t fit, and can gather everything into one folder. Scribus warns about missing pictures and text that doesn’t fit before you print or export. It can also gather everything into one folder.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/print/preflight/create-and-manage-preflight-profiles.html",
          "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/specs.html",
        ],
      },
      {
        id: "pdf-x-files-for-printers",
        name: "PDF/X files for printers",
        values: ["verified", "partial", "verified"],
        note: "We checked DesignCraft’s PDF/X files only with the command-line tool. Ordinary photos passed its PDF/X-4 check, but RGB colors in the layout or a placed PDF can fail it. PDF/X-1a converts RGB automatically, though a user reported gray or brown bands in blue gradients. Scribus exports PDF/X-1a, PDF/X-3 and PDF/X-4.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/print/print-production-and-file-creation/produce-print-ready-pdf-files.html",
          "https://github.com/storytold/designcraft/issues/4194",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/specs.html",
        ],
        tested: [1],
      },
      {
        id: "spelling-and-hyphenation-in-many-languages",
        name: "Spelling and hyphenation in many languages",
        values: ["verified", "partial", "partial"],
        note: "DesignCraft has an English spelling dictionary. Other languages need a dictionary you install, and hyphenation covers about two dozen languages. Scribus spellchecks with Hunspell dictionaries you install. For less common languages its makers say you may need to seek dictionaries from other sources.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/language-and-proofing/spell-check/check-spelling.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#13-hyphenation-and-spelling-languages-t-l",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/hyphenator.html",
        ],
      },
      {
        id: "save-indd-files",
        name: "Save .indd files",
        values: ["verified", "missing", "missing"],
        note: "DesignCraft saves its own format and exports IDML, the exchange format. Scribus saves its own .sla file, and its export list has no InDesign format.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/get-started/system-and-product-info/supported-file-formats.html",
          "https://github.com/storytold/designcraft#readme",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/specs.html",
        ],
      },
      {
        id: "share-a-link-for-comments",
        name: "Share a link for comments",
        values: ["verified", "missing", "missing"],
        note: "InDesign can collect comments on a web link. With DesignCraft, send a PDF. Scribus’s data sheet lists no sharing link or online collaboration, so send a PDF for comments.",
        sources: [
          "https://helpx.adobe.com/sg/indesign/desktop/collaborate-and-review/share-and-collaborate/share-for-review-overview.html",
          "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/specs.html",
        ],
      },
      {
        id: "see-each-ink-before-printing",
        name: "See each ink before printing",
        values: ["verified", "verified", "verified"],
        note: "All three can show one ink at a time, including spot colors. Scribus can show CMYK and spot colors on screen, and you can switch any one ink on or off.",
        sources: [
          "https://helpx.adobe.com/indesign/using/preparing-print-separations.html",
          "https://github.com/storytold/designcraft/blob/main/docs/target-app-parity.md",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/print2.html",
        ],
      },
      {
        id: "epub-books",
        name: "EPUB books",
        values: ["verified", "verified", "missing"],
        note: "In DesignCraft, use File → Export EPUB → Choose to pick a cover. Our ebook kept the original image. In DesignCraft’s web edition, both chapters appeared in the ebook’s contents once we set the heading style to export as h1, turned on Split Document in that style and split the book by export tags. If you need fixed pages, DesignCraft saves each one as a picture rather than live text. Scribus exports PDF, PostScript and XPS, with no EPUB export.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/save-export-and-publish/export-to-epub/export-to-epub.html",
          "https://github.com/storytold/designcraft#readme",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/specs.html",
        ],
        tested: [1],
      },
      {
        id: "open-and-save-idml",
        name: "Open and save IDML",
        values: ["verified", "partial", "partial"],
        note: "DesignCraft can send an editable IDML file back to InDesign, but most layouts we tried changed on return. DesignCraft silently drops endnotes on import. Scribus can import IDML but can’t export it.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/get-started/system-and-product-info/supported-file-formats.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#3-idml-round-trip-isnt-proven-on-real-files-ff",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/specs.html",
        ],
      },
      {
        id: "contents-indexes-and-multi-file-books",
        name: "Contents, indexes and multi-file books",
        values: ["verified", "partial", "partial"],
        tested: [1],
        note: "In DesignCraft, choose New Book, add each chapter and use Update Numbering. Page numbers continued across chapters in our PDF. We didn’t test a shared index. Scribus builds a table of contents, but its stable data sheet lists neither an index nor a way to sync chapters across files.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/indexes-and-references/add-a-table-of-contents/generate-maintain-tocs.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#15-long-documents-in-depth-f",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/specs.html",
        ],
      },
      {
        id: "personalized-copies-from-a-spreadsheet",
        name: "Personalized copies from a spreadsheet",
        values: ["verified", "missing", "partial"],
        note: "InDesign and DesignCraft call this Data Merge. It fills names, addresses or pictures into a template. In DesignCraft 0.22.0 installed here, Data Merge opened but Select Data Source didn’t let us choose our address list. Its desktop app lists CSV import, but we haven’t verified that it can complete a mailing. Scribus itself has no spreadsheet merge, but the separate Scribus Generator add-on fills a template from spreadsheet data, so it needs an extra download.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/automation-and-scripting/merge-data/merge-data.html",
          "https://github.com/storytold/designcraft/blob/v0.22.0/docs/target-app-parity.md#L285",
          "https://github.com/berteh/ScribusGenerator/blob/2b2f1ffd142de19a78686dffa2fe16a27d5d1982/README.md",
        ],
        tested: [1],
      },
      {
        id: "indesign-plug-ins-and-scripts",
        name: "InDesign plug-ins and scripts",
        values: ["verified", "missing", "missing"],
        note: "DesignCraft has its own scripts and lets AI agents control it, but tools made for InDesign don’t run. Scribus has its own Python scripting. Tools made for InDesign do not run in it.",
        sources: [
          "https://helpx.adobe.com/indesign/desktop/app-integrations/install-plugins.html",
          "https://github.com/storytold/designcraft/blob/main/docs/gaps.md#22-indesign-scripting-compatibility-e",
          "https://github.com/scribusproject/scribus/blob/ee8a92217bca87f25f70949d93923df0b59c0365/doc/en/scripter1.html",
        ],
      },
    ],
  },
  gridIntro:
    "All three apps handle everyday page layout. **InDesign pulls ahead** for long books, big tables and team reviews.\n\nIf you need to return an editable .indd file, keep InDesign. DesignCraft’s web edition kept our edits in its own copies and substituted missing fonts. It can’t save .indd. Our DesignCraft PDF/X results cover only the command-line tool.",
  feedback: [
    {
      name: "Adobe InDesign",
      love: "**Control over long documents and good-looking text.**",
      miss: "**A better price for occasional use** and fewer crashes.",
      quotes: [
        {
          text: "All the documents I created in InDesign are as good as gone. I still have the files, but they're locked behind proprietary software that I couldn't use even if I wanted to.",
          emphasis: "locked behind proprietary software",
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
          emphasis: "Seems pretty cool",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50053116",
        },
      ],
    },
    { name: "Scribus" },
  ],
  questions: [
    [
      "Can DesignCraft open my .indd files?",
      "**Yes, some of them. Try a copy before you cancel.** DesignCraft’s web edition kept our edits in its own files. On Linux, our flyer had missing fonts and overflowing text. The separate command-line tool lost text in every file we tried, even a booklet with its original fonts installed. DesignCraft also drops endnotes without warning.",
      "The open report about endnotes",
      "https://github.com/storytold/designcraft/issues/3941",
    ],
    [
      "Can I send my work back to someone with InDesign?",
      "DesignCraft can send back an IDML file, but it can’t save .indd. Most layouts changed when reopened in InDesign, and one file made InDesign crash.",
      "Moving files between the two",
      "https://github.com/storytold/designcraft/blob/main/docs/file-format-parity.md",
    ],
    [
      "Is DesignCraft ready for paid print work?",
      "For a simple flyer or booklet, it can be. Get a printed proof first, because DesignCraft is still pre-alpha. We checked PDF/X only with the command-line tool. RGB colors or a placed PDF can fail its PDF/X-4 check, and a user reported banding in blue gradients with PDF/X-1a.",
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
      "What about Affinity?",
      "It’s free and imports IDML files, but its code isn’t public, so it isn’t graded here.",
      "Affinity",
      "https://www.affinity.studio/",
    ],
  ],
  takeaway:
    "**Keep InDesign if a client needs an editable .indd file back.** Its tools for long books, catalogs and team reviews also make it the safer choice for daily production.\n\nChoose Scribus for new print work. It supports three common PDF/X standards for printers. Its low score comes partly from opening InDesign files badly, which matters less for a new job.\n\nTry DesignCraft for a familiar way to lay out articles, make a simple ebook or recover an old .indd file, though it’s still pre-alpha and imported text can go missing.",
  method:
    "InDesign is the reference for its own format, so its Compatibility says Native. Overall leaves it out.\n\nWe checked .indd import and PDF/X in DesignCraft 0.23.0 at the command line. In a separate test, we opened the Neddy flyer from OpenPreserve in DesignCraft 0.23.0 for Linux. Four fonts were missing. We used the app’s controls to replace “Neddy” with “Proof” in one headline, saved a .designcraft copy and reopened it. The edit was still there. With substitute fonts, the app flagged overflow in all 28 blocks of text. On a Mac, we opened Kenneth Ormandy’s proof.indd in the web edition installed through Get. The file had one page of text and no pictures. DesignCraft kept the page size and text and flagged two missing fonts it replaced. We edited the text, saved a .designcraft copy and reopened it in DesignCraft. The edit was still there. An eight-page brochure opened with all eight pages and its pictures. The first page matched the reference PDF. DesignCraft replaced six fonts and kept our edit after we saved and reopened its own file. Our automated session produced neither a PDF nor an IDML file. We didn’t try exporting those imported layouts by hand. On a Mac with Agent-Native Desktop 0.2.2508, we installed DesignCraft through Get, added two chapters from the file picker and reopened the exported book PDF with all eight pages. The cover image inside the exported EPUB matched the file we chose byte for byte. We also tried linked frames, styles, data merge and EPUB in that web edition (0.22.0). If only the maker’s desktop app has a feature, it counts as partly.\n\nWe opened four InDesign documents, from one page to 28, with DesignCraft 0.23.0’s command-line tool. All four opened. For the 28-page booklet we had the original fonts and pictures, and compared all of them with the PDF that InDesign made. The biggest difference was 6.8% of the pixels on one page. On a typical page it was between 2% and 3%. The other three files were opened without their original fonts, and all four lost some text. The converter DesignCraft uses was developed with files from the same public collection, so your own files may do worse. We exported EPUBs with DesignCraft’s command-line tool and in the web edition. We haven’t tried exporting PowerPoint slides.\n\nFor features, a full yes counts as one, partly as half and no as nothing.\n\nEach app’s user feedback sources are listed with its reports. A product needs at least 3 reports to get a grade. We don't turn public bug lists into scores, because people go there to report problems.\n\nFor the layout count, we opened InDesign’s IDML exchange files in DesignCraft’s 0.22.0 web edition, made one planned text change in each and saved IDML again. InDesign opened the files by script; we didn’t open them by hand. We compared with InDesign’s own reopened copy, so changes InDesign made itself are not counted against DesignCraft. 5 of 16 layouts passed. We chose 20, but four have no result. For three, InDesign’s own reopened copy hid over half a page or cut off over half the text, so we had nothing fair to compare with. For the fourth, we weren’t allowed to take pictures. We left out each of the four before it had a result. Its grade covers 16 layouts. Scribus’s score counts its 20 layouts. One of the eleven that failed did so because InDesign crashed both times we opened the file DesignCraft saved.\n\nFor Scribus, the answers come from its makers’ manual and feature list for version 1.6.7. We made the newsletter in the pictures with version 1.6.3 on Linux, using a script.\n\nWe also opened InDesign’s IDML files in Scribus 1.6.3 on Linux, Debian’s package, not the newest version. We count 20 layouts, all made by other people and all with the fonts their visible text uses. We first chose 20 and tried them, but left out six because they need fonts our Linux system doesn’t have. We replaced those with six others, picked before Scribus opened any of those six. We compared pages, text, fonts, frames, pictures and colors with the IDML file itself, because we had no PDF from InDesign. Unlike the DesignCraft test, this one only opened the files, because Scribus can’t save IDML. One of the 20 came in without mistakes, 18 had mistakes and one was empty. Fifteen showed text in the wrong font although the right one was installed. Even without that font fault, too few layouts would pass for a better letter than D. Some lost text or had it cut off, and some of that may happen in InDesign too. Four had shapes turned red. In three, text from the parent pages was printed over the page or missing. The D is for opening InDesign’s layouts, not for the quality of what you make in Scribus.\n\nScribus 1.6 can only search and replace in one linked text at a time, so it couldn’t replace the 52 separate labels in our 112-page Mac book. We timed Scribus 1.6.1 against DesignCraft 0.22.0 in a separate Mac test, opening, exporting and saving that book.",
};
