import {
  clipSlide,
  wordcraftAlign,
  wordcraftItalic,
  wordcraftList,
} from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const wordcraft: AppGuide = {
  id: "wordcraft",
  name: "WordCraft",
  path: "/apps/reviews/wordcraft/",
  title: "WordCraft review: Can it replace Microsoft Word or Google Docs?",
  description:
    "WordCraft is a free word processor with Word’s tabs, styles and review tools, for documents you write and edit on your own. It can’t run Word macros or edit live with colleagues.",
  edition:
    "Reviewed December 2026 · WordCraft 0.21.0 on a Mac · With reports, contracts and published Word files",
  choice: "A free word processor with familiar Word tabs",
  reason:
    "WordCraft puts Word’s tabs, styles and review tools in a free app. **It suits a solo writer who can check page breaks before sharing a finished draft.**",
  window: {
    src: "/store-preview/guides/word/wordcraft-report-clip.webp",
    width: 1280,
    height: 800,
    alt: "A report about Yosemite in WordCraft, with the Design tab open and a valley photo above the heading",
  },
  slides: [
    clipSlide(wordcraftItalic),
    clipSlide(wordcraftAlign),
    clipSlide(wordcraftList),
    {
      src: "/store-preview/guides/wordcraft/letter-wordcraft.webp",
      alt: "A newsletter in WordCraft with a wide photo and two columns of text.",
      credit: {
        text: "Photo by NASA, ESA, CSA and STScI.",
      },
    },
  ],
  verdict: {
    intro:
      "If you know where to find Track Changes in Word, you’ll find it in WordCraft too. **It suits a letter or report you write on your own, but check the page breaks.** A paragraph can move without adding a page, and one long budget gained nine pages in our PDF test. Word macros don’t run, and you can’t edit live with other people.",
    good: [
      "**Your Word habits still work.** Footnotes are under References, tracked changes are under Review and equations are under Insert, just as you’d expect. Google Docs users have more to learn, because there are far more buttons.",
      "**Most documents kept their page count.** We compared PDFs made by WordCraft’s command-line tool with the authors’ PDFs from Word. Check line breaks too, because a paragraph can move without adding a page.",
      "**You can organize a thesis by chapter.** WordCraft builds a contents list from your headings. Its documentation lists APA and MLA citations and support for Zotero. Try one chapter before moving a whole thesis.",
    ],
    bad: [
      "**Keep your own copies.** WordCraft’s makers call it an alpha. People have reported crashes, and there’s no version history to fall back on. Save a dated copy before a big edit.",
      "**It’s for one writer at a time.** You can’t join someone in the same document, so you’d swap copies and combine the changes. Macros made in Word won’t run either. If you rely on live editing or Word macros, stay with what you have.",
      "**Long tables can add pages.** WordCraft’s command-line tool turned a 44-page United Nations budget into a 53-page PDF. Check the page numbers in your contents list before you print.",
    ],
  },
  headline: "Does WordCraft feel like Microsoft Word?",
  body: "Home, Insert, Layout, References, Mailings and Review are all there. **Styles sit along the top, comments in the margin and headings down the side.** If you’re coming from Google Docs, expect more buttons and a separate file for each draft.",
  result:
    "You can open Word documents directly. WordCraft’s makers say the desktop app works offline and keeps files on your computer.",
  snag: "Switching is harder if your team shares a single draft. In WordCraft, you’ll have to combine everyone’s edits yourself.",
  comparison: "Features",
  tradeoff:
    "WordCraft shows tracked edits and comments beside your draft. Its documentation says the desktop app works offline and can compare two drafts. **Keep Word if you edit together or run Word macros.** In WordCraft you pass copies around. Its makers say WordCraft can record its own macros and preserve Word’s, but it can’t run Word’s macros. Save a copy before a big edit because there’s no version history.",
  compatibility: {
    heading: "What does WordCraft keep when you save a Word file?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Check the page breaks before you print or share a WordCraft-saved file.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Word file saved by WordCraft, reopened in Word",
          cells: [
            { status: "partial", text: "9 of 12 came back right" },
            "We made one small edit in each of 12 GOV.UK documents with the web edition. Nine came back right in Word. In one that didn’t, a table lost its black shading, so white headings came back to Word black on white.",
          ],
        },
        {
          app: "Google Docs document",
          cells: [
            { status: "partial", text: "Via a downloaded Word copy" },
            "Download a Word copy first. Sharing links and version history stay with the original in Google Docs.",
          ],
        },
        {
          app: "Long, table-heavy document (our PDF test)",
          cells: [
            { status: "partial", text: "44 pages became 53" },
            "WordCraft’s command-line tool turned a 44-page United Nations budget into a 53-page PDF. Check the page numbers in your contents list.",
          ],
        },
      ],
    },
    body: "**We found the text, comments, footnotes, tables and tracked changes inside the files saved by WordCraft’s command-line tool.** The layout can still change. WordCraft replaced theme fonts with fixed ones, so changing the theme later may leave the old font in place.",
    evidence: {
      label: "WordCraft’s own list of what it can’t do yet",
      href: "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
    },
  },
  takeaway:
    "**Switch to WordCraft if you mostly write and edit ordinary documents on your own** and want Word’s layout without the subscription. WordCraft also has a Linux edition. **Stay with Microsoft Word if a page number in the wrong place has consequences**, if you run macros, or if colleagues edit alongside you. **Stay with Google Docs if you write with other people most days.** You can try WordCraft without giving anything up: open copies of your own files in it for a week, then decide.",
  feedback:
    "We don’t count bug trackers or support forums here, because people usually go there to report problems. Most of WordCraft’s user feedback comes from Hacker News.",
  original: "word",
  method: [
    [
      "WordCraft’s Features grade went from a B to a C because PDF export and comparing two drafts now count as partly there. PDF export worked on a short document in the Mac app, but the web edition gave us no file. Comparing two drafts needs WordCraft’s desktop app.",
    ],
    [
      "Word sets the standard for its own files, so we didn't measure its A for compatibility.",
    ],
    [
      "We couldn’t verify a full year of dated releases for Word, so we removed its Development grade.",
    ],
    [
      "We tested Word 16.118 ourselves on December 23, 2026 for citations, its AI writing panel, text columns and find-and-replace. On December 24, we looked for the choice of pages in the print windows of Word, ONLYOFFICE 10.0.0 and GenOffice Docs 0.15.259, without printing. The same day, we tried printing from WordCraft 0.21.0’s web edition in Agent-Native Desktop 0.2.2068 and in Chrome. We couldn’t confirm whether Word runs on Linux. That counts as zero, and either answer leaves its Features letter the same.",
    ],
    [
      "We took 20 Word documents published on GOV.UK, the UK government’s website. An AI agent picked the web pages for 18 of them itself, and a fixed rule picked the other two. Of the 12 that count, the agent picked 11. Both lists of pages were fixed before any app saved a copy. We later replaced three documents that contained email addresses with others from the same page lists that passed our checks. Some apps had already saved copies of those three by then, but we hadn’t opened those three in Word. A script made one small edit in each document and saved it. We used WordCraft 0.21.0’s web edition, which Agent-Native installs. We opened the saved copies in Microsoft Word and compared their pages with the originals. Only 12 of the documents count, because the other eight use fonts that weren’t on both of our test Macs. An app needs 20 different files for a letter, so we show only the count.",
    ],
    [
      "The count shows whether a document came back right in Word, not whether it looked right in the app. AI models compared the pages without knowing which app had saved them. After our first count, we added a check. In eight of those 12 documents, the edit itself could have moved something, so we made the same edit in Word and compared again. A change that Word makes too doesn’t count against an app. We set that rule before we saw the new results. One AI model, Claude Opus 5.6, did this second comparison. In WordCraft, one more document passed and another failed, so the count stayed at nine.",
    ],
    [
      "In WordCraft itself, 5 of the 12 originals looked the way they do in Word. Of those five, four also came back right. For this check we used a WordCraft command that loads the Mac’s own fonts. You have to add it to the toolbar yourself.",
    ],
    [
      "In an earlier check, we changed and saved published Word files with WordCraft 0.21.0’s command-line tool on a Mac. We inspected the contents of the saved files but didn’t open them in Word. We tested the web edition’s Export menu separately. We also exported a short document to PDF in the Mac app, version 0.21.0.",
    ],
    [
      "To check page breaks separately, we compared the command-line tool’s PDFs with PDFs the authors made in Word. Of 22 documents, 18 kept their page count. We couldn’t match the fonts for two additional files, one Arabic and one Chinese. Each gained a page. A ",
      {
        text: "separate benchmark of 1,000 Word files",
        href: "https://github.com/jandira-tech/neurotic_docx_bench",
      },
      " by the maker of a competing tool ranked ONLYOFFICE’s server edition ahead of an older WordCraft, version 0.19.1.",
    ],
  ],
  studies: {},
  stories: [
    {
      kind: "story",
      id: "word-files",
      heading: "Can WordCraft open Word files without changing the layout?",
      blocks: [
        {
          text: [
            "**Check the page breaks before you print.** For a University of Alberta library guide, the PDF from WordCraft’s command-line tool matched the original line for line. When we made PDFs with each app’s command-line tool, a budget gained nine pages in WordCraft and kept its original length in ONLYOFFICE.",
          ],
        },
      ],
      credit: [
        "The guide is by the ",
        {
          text: "University of Alberta Library",
          href: "https://zenodo.org/records/15802038",
        },
        ", used under CC BY 4.0.",
      ],
    },
    {
      kind: "images",
      id: "reviewing",
      heading: "Can WordCraft handle comments and tracked changes?",
      body: "Yes, for a contract or an essay with a few reviewers. Each person’s edits get their own color, deleted words are struck through and comments sit beside the words they’re about. **You can accept or reject each change.** WordCraft says you need its desktop app to compare two drafts if someone forgot to track their edits. One reviewer reported that comments covered the text, making it hard to tell which passage each note referred to. With Word or Google Docs, reviewers can also work in the same file together. If you review crowded documents all day, stay where you are for now.",
      images: [
        {
          label: "WordCraft",
          src: "/store-preview/guides/wordcraft/contract-wordcraft.webp",
          alt: "A contract in WordCraft with two reviewers’ edits in different colors and their comments in the margin.",
        },
      ],
      credit: [
        "The contract and the names in it are invented. The comment problem is ",
        {
          text: "an open report",
          href: "https://github.com/storytold/wordcraft/issues/11389",
        },
        ".",
      ],
    },
    {
      kind: "images",
      id: "pictures-and-tables",
      heading: "Can WordCraft lay out pictures and tables?",
      body: "For a report or a newsletter, yes. WordCraft lets you merge cells, sort rows and repeat a table’s heading on each page. You can put a wide photo above two columns of text. WordCraft’s documentation explains how to wrap text around a picture and says **you can view a chart from Word, but you can’t edit it**. People have reported trouble changing table styles and keeping column widths in place. If brochures or forms are most of your work, build one real page in WordCraft before you cancel anything.",
      images: [
        {
          label: "WordCraft",
          src: "/store-preview/guides/wordcraft/table-wordcraft.webp",
          alt: "A table of travel dates in WordCraft, with the table tools open above it.",
        },
      ],
      credit: [
        "The Yosemite photo is by Carol M. Highsmith, Library of Congress. The table problems are open reports: ",
        {
          text: "table styles",
          href: "https://github.com/storytold/wordcraft/issues/10933",
        },
        " and ",
        {
          text: "column widths",
          href: "https://github.com/storytold/wordcraft/issues/11402",
        },
        ".",
      ],
    },
    {
      kind: "images",
      id: "long-documents",
      heading: "Can WordCraft handle a thesis or a long report?",
      body: "It has the tools for one. WordCraft builds a contents list from your headings, numbers your footnotes and captions, and sets equations. WordCraft’s documentation lists APA, MLA, Chicago and IEEE citation styles and says **it works with Zotero, but not with EndNote or Mendeley**. One user reported that a book full of figures was too large to open. Try your longest chapter with its figures in place before you move the whole thesis.",
      images: [
        {
          label: "A report",
          src: "/store-preview/guides/wordcraft/report-wordcraft.webp",
          alt: "The first page of a report in WordCraft, with a wide photo and three key figures.",
        },
        {
          label: "A paper",
          src: "/store-preview/guides/wordcraft/paper-wordcraft.webp",
          alt: "A short scientific paper in WordCraft with two equations and a table.",
        },
      ],
      credit: [
        "The report and paper are samples that use public visitor counts from the National Park Service. The report’s photo is by Carol M. Highsmith, Library of Congress. See the ",
        {
          text: "report about the book with figures",
          href: "https://github.com/storytold/wordcraft/issues/11409",
        },
        ".",
      ],
    },
  ],
  questions: [
    [
      "Is WordCraft really free?",
      "**Yes, for work too.** WordCraft is open source, with no paid version. Microsoft Word costs $9.99 a month or $99.99 a year with Microsoft 365 Personal. Word for the web is free with a Microsoft account. Google Docs is free with a Google Account.",
      "WordCraft’s license and downloads",
      "https://github.com/storytold/wordcraft",
    ],
    [
      "Is WordCraft safe for important documents?",
      "**Keep a separate copy of important work.** WordCraft’s documentation says its desktop app saves recovery copies except for password-protected files. We haven’t checked recovery in the web edition that Get installs.",
      "How WordCraft recovers your work",
      "https://github.com/storytold/wordcraft/blob/main/docs/recovery.md",
    ],
    [
      "Does WordCraft work well on Linux?",
      "**Try copying and pasting before you switch.** One user reported clipboard trouble with the Linux Flatpak on Wayland. Try moving text between your browser and WordCraft.",
      "The open report about copy and paste",
      "https://github.com/storytold/wordcraft/issues/11428",
    ],
    [
      "Can WordCraft do a mail merge?",
      "**For letters, envelopes and labels, yes.** WordCraft’s documentation says it takes names from a spreadsheet, a CSV file or a list you type in. It can’t use Outlook contacts or send the results by email.",
      "What WordCraft’s mail merge leaves out",
      "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
    ],
    [
      "Does WordCraft check spelling in my language?",
      "**English spelling is built in.** WordCraft’s documentation lists dictionaries and language packs for other languages. If you work in Arabic or Chinese, check the page breaks too. We couldn’t match the original fonts in the two documents we tried.",
      "WordCraft’s language support",
      "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
    ],
    [
      "Can AI help me write in WordCraft?",
      "**WordCraft has no built-in writing assistant.** Its documentation explains how to connect an outside AI agent. Google Docs offers Gemini on eligible plans.",
      "How agents work with WordCraft",
      "https://github.com/storytold/wordcraft/blob/main/docs/mcp.md",
    ],
    [
      "What can mods add to WordCraft?",
      "**Two mods can help you check a long document.** Apps & Mods has Check acronyms for spotting short forms you haven’t explained yet and Find repeats for finding duplicate paragraphs.",
      "WordCraft in Apps & Mods",
      "https://www.agent-native.com/apps/store/wordcraft/",
    ],
  ],
  notes: {
    "live-coauthoring":
      "In Word, several people can type in one shared document. In WordCraft, you take turns editing copies.",
    "existing-word-macros":
      "Desktop Word runs VBA macros. WordCraft’s documentation says it keeps them in the file but can only run its own macros.",
    "mail-merge":
      "WordCraft can make personalized letters. You’ll need Word to send the merged letters by email.",
    "ai-writing-help":
      "WordCraft has no built-in writing assistant. Its documentation explains how to connect an outside one.",
    "spelling-and-grammar":
      "Both check spelling. WordCraft has simpler grammar rules for a few languages.",
    dictation:
      "Word has built-in dictation. In WordCraft, you can try your computer’s dictation tools.",
    "document-translation": "Word can translate a document. WordCraft can’t.",
    "runs-on-linux": "WordCraft offers a Linux desktop app.",
    citations:
      "WordCraft’s documentation lists APA, MLA, Chicago and IEEE citation styles.",
    "tracked-changes": "Both let you accept or reject each change in a draft.",
    comments: "Both show comments beside the text.",
    styles: "Change a heading style once to update every heading that uses it.",
    "multilevel-lists":
      "Both can number sections and subsections in an outline.",
    "contents-list":
      "Both build a table of contents from your headings and can refresh it.",
    footnotes: "Both number footnotes for you.",
    "headers-and-footers": "Both support headers and footers.",
    tables: "Both can merge cells for a heading.",
    pictures: "Both let you wrap text around a picture.",
    equations: "Both have an equation editor.",
    columns: "WordCraft can put two columns of text below a wide photo.",
    "find-and-replace": "WordCraft can replace a word throughout a document.",
    "offline-writing":
      "The desktop editions of Word and WordCraft let you write offline.",
    "pdf-export":
      "In our test, WordCraft’s Mac app exported a short document to PDF. In the web edition, exporting to PDF did nothing, though saving as .docx worked.",
  },
  reports: [
    {
      name: "Microsoft Word",
      love: "**Seeing a co-editor’s changes live.** One person likes that every change appears as it’s made.",
      miss: "**Moving pictures without the guesswork.** One person has used Word nearly all their life and still can’t say what the rules are.",
      quotes: [
        {
          text: "You can see every change that your co-editors make as they make it. You can work on one file on two different devices at the same time. That is the kind of sync that I’d like.",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=34074135",
        },
        {
          text: "try moving an image in the word doc. I have been using MS word my entire life it seems, still don't know what the rules are lol.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48717420",
        },
      ],
    },
    {
      name: "Google Docs",
      love: "**Writing with other people.** One person prefers its comments and live editing to Word’s.",
      miss: "**Finishing the layout.** One person regularly moves documents to another app, such as LibreOffice, to format them.",
      quotes: [
        {
          text: "I've come to enjoy the comment/live editing functionality of Google Docs more than Word.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46192605",
        },
        {
          text: "I regularly have to export documents out of Google Docs and use an office suite like LibreOffice to format documents",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=24601405",
        },
      ],
    },
    {
      name: "WordCraft",
      love: "**One person reports no crashes.** They estimate WordCraft already has 90% of the features.",
      miss: "**Fewer crashes and formatting snags.** One person’s copy crashed when they turned some text into a headline. Another couldn’t remove the space after paragraphs.",
      quotes: [
        {
          text: "hasn't crashed on me and has 90% of the features already there.",
          source: "Hacker News, October 2026",
          href: "https://news.ycombinator.com/item?id=50046901",
        },
        {
          text: "it should not be used for absolutely critical work unless you can verify the functions you need are fine.",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50487056",
        },
      ],
    },
  ],
};
