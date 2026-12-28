import {
  clipSlide,
  wordcraftAlign,
  wordcraftItalic,
  wordcraftList,
  wordcraftLongDocuments,
  wordcraftLetter,
  wordcraftReportFull,
  wordcraftTable,
  wordcraftTrackedChanges,
} from "../clips";
import type { AppGuide } from "../types";
import { wordPerformance } from "../word-performance";
import { creditParts, libraryOfCongress } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const wordcraft: AppGuide = {
  id: "wordcraft",
  name: "WordCraft",
  path: "/apps/reviews/wordcraft/",
  quickTake:
    "Use **WordCraft** for solo drafts. Save before reloading the web edition because there’s no version history to fall back on.",
  title: "WordCraft review 2027: A free Microsoft Word alternative",
  description:
    "WordCraft is a free word processor with Word’s tabs, styles and review tools, for documents you write and edit on your own. It can’t run Word macros or edit live with colleagues.",
  edition:
    "Reviewed December 2026 · WordCraft 0.21.0 on a Mac · With reports, contracts and published Word files",
  choice: "A free Microsoft Word alternative",
  reason:
    "WordCraft puts Word’s tabs, styles and review tools in a free app. **It suits solo writers who don’t need exact page breaks.**",
  window: {
    src: "/store-preview/guides/word/wordcraft-report-clip.webp",
    width: 1280,
    height: 800,
    alt: "A report about Yosemite in WordCraft, with the Design tab open and a valley photo above the heading",
  },
  originalLead: "/store-preview/guides/word/comments-microsoft-word.webp",
  slides: [
    {
      src: "/store-preview/guides/wordcraft/contract-wordcraft.webp",
      alt: "Two reviewers’ comments beside a photography contract in WordCraft.",
    },
    clipSlide(wordcraftItalic),
    clipSlide(wordcraftAlign),
    clipSlide(wordcraftList),
    {
      src: "/store-preview/guides/wordcraft/letter-wordcraft.webp",
      alt: "A newsletter in WordCraft with a wide photo and two columns of text.",
      credit: { text: "NASA, ESA, CSA and STScI" },
    },
    clipSlide(wordcraftReportFull),
    clipSlide(wordcraftTable),
    clipSlide(wordcraftLetter),
  ],
  verdict: {
    intro:
      "Check page breaks before sending a report. Long tables can add pages to PDFs made with **WordCraft**’s command-line tool.",
    good: [
      "**Word’s tools are where you expect them.** Look under References for footnotes, Review for tracked changes and Insert for equations.",
      "**See who changed each passage.** Each reviewer gets a color, and you can accept or reject edits one at a time.",
      "**Organize a thesis by chapter.** WordCraft builds a contents list from headings and lists support for Zotero citations.",
    ],
    bad: [
      "**PDF export gave us no file in the version you install here.** It worked on a short document in WordCraft’s Mac app. Comparing two drafts needs the desktop app too.",
      "**Save a copy before you reload.** In WordCraft 0.21.0 on the web, AutoSave was off. We accepted the browser warning and lost our unsaved edit. There’s no version history to fall back on.",
      "**It’s for one writer at a time.** Keep Word if you need to edit together or run Word macros.",
      "**Page numbers can differ from Word’s.** Long tables stretched a budget by several pages.",
      "**Check a table after you paste it into another app.** One of the three tables we cut from WordCraft arrived as plain text. In NoteCraft, tables also took in the lines around them as extra rows.",
    ],
  },
  headline: "Does WordCraft feel like Microsoft Word?",
  body: "**Both apps put comments beside the draft.** The comments here are on a contract in WordCraft and an article in Word.\n\nWordCraft’s heading list also works much like Word’s. Coming from Google Docs, expect more buttons and a separate file for each draft.",
  result:
    "You can open Word documents directly. WordCraft’s makers say the desktop app works offline and keeps files on your computer.",
  snag: "Switching is harder if your team shares a single draft. In WordCraft, you’ll have to combine everyone’s edits yourself.",
  comparison: "Features",
  tradeoff:
    "**WordCraft’s desktop app lets you review changes offline.** WordCraft says you also need that app to compare drafts when someone forgets to track edits.\n\nKeep Word for automation. WordCraft says it preserves Word macros but runs only its own.",
  performance: wordPerformance.summary,
  compatibility: {
    heading: "What does WordCraft keep when you save a Word file?",
    table: {
      rowLabel: "What you bring",
      takeaway: "Page breaks can move even when the page count stays the same.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Word file saved by WordCraft, reopened in Word",
          cells: [
            { status: "partial", text: "9 of 12 came back right" },
            "**Only 4 of 12 looked right in both apps.** One table came back to Word with black headings on white instead of white on black.",
          ],
        },
        {
          app: "Google Docs document",
          cells: [
            { status: "partial", text: "Via a downloaded Word copy" },
            "Download a Word copy first. **Sharing links and version history stay with the original** in Google Docs.",
          ],
        },
        {
          app: "Long tables in a PDF",
          cells: [
            { status: "partial", text: "44 pages became 53" },
            "**Long tables can push text onto later pages.** A 44-page budget grew to 53 pages in WordCraft’s PDF.",
          ],
        },
      ],
    },
    body: "**Changing the theme can leave the old typeface in place.** WordCraft replaced theme fonts with fixed ones.",
    evidence: {
      label: "Limits on editing and export",
      href: "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
    },
  },
  takeaway:
    "**Choose WordCraft for solo writing** if you like Word’s layout and want a free desktop app, including on Linux.\n\n**Keep Word for precise page references or Word macros.** If several people write in the same draft every day, **Google Docs makes that easier** than passing copies around.",
  feedback:
    "We don’t count bug trackers or support forums here, because people usually go there to report problems. About half of WordCraft’s user feedback comes from posts on X.",
  original: "word",
  method: [
    [
      "The version you install here earned no points for PDF export or comparing two drafts. PDF export worked on a short document in the Mac app, but the web edition gave us no file. Comparing two drafts needs WordCraft’s desktop app. In a separate check, we ran WordCraft web 0.21.0 locally in Chrome on a Mac. We typed one word in a new document and reloaded without saving. After we confirmed the warning, WordCraft returned to the start screen with no recent files or recovery prompt.",
    ],
    [
      "Word is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "Homebrew lists a new version of Word for Mac in each of the 12 months we checked.",
    ],
    [
      "We tested Word 16.118 ourselves on December 23, 2026 for citations, its AI writing panel, text columns and find-and-replace. On December 24, we looked for the choice of pages in the print windows of Word, ONLYOFFICE 10.0.0 and GenOffice Docs 0.15.259, without printing. In Chrome, WordCraft printed pages 2 and 3 to a PDF. A signed build of Agent-Native opened WordCraft’s PDF in Preview, but we haven’t checked printing selected pages from there. Desktop Word has no Linux version from Microsoft, so Runs on Linux counts as zero for Word and leaves its Features letter unchanged.",
    ],
    [
      "We took 20 Word documents published on GOV.UK, the UK government’s website. An AI agent picked the web pages for 18 of them itself, and a fixed rule picked the other two. Of the 12 that count, the agent picked 11. Both lists of pages were fixed before any app saved a copy. We later replaced three documents that contained email addresses with others from the same page lists that passed our checks. Some apps had already saved copies of those three by then, but we hadn’t opened those three in Word. A script made one small edit in each document and saved it. We used WordCraft 0.21.0’s web edition, which Agent-Native installs. We opened the saved copies in Microsoft Word and compared their pages with the originals. Only 12 of the documents count, because the other eight use fonts that weren’t on both of our test Macs.",
    ],
    [
      "For all four apps, the original had to look right in the editor and the edited copy had to look right back in Word. AI models compared the returned pages without knowing which app had saved them. After our first count, we added a check. In eight of those 12 documents, the edit itself could have moved something, so we made the same edit in Word and compared again. A change that Word makes too doesn’t count against an app. We set that rule before we saw the new results. One AI model, Claude Opus 5.6, did this second comparison. In WordCraft, one more document passed and another failed, so the count stayed at nine.",
    ],
    [
      "In WordCraft itself, 5 of the 12 originals looked the way they do in Word. Of those five, four also came back right. For this check we used a WordCraft command that loads the Mac’s own fonts. You have to add it to the toolbar yourself.",
    ],
    [
      "In an earlier check, we changed and saved published Word files with WordCraft 0.21.0’s command-line tool on a Mac. We found the text, comments, footnotes, tables and tracked changes inside the saved files. We didn’t open those copies in Word. We tested the web edition’s Export menu separately. We also exported a short document to PDF in the Mac app, version 0.21.0.",
    ],
    [
      "To check page breaks separately, we compared PDFs made with WordCraft’s command-line tool on a Mac with PDFs the authors made in Word. Of 22 documents, 18 kept their page count. Long tables stretched a 44-page United Nations budget to 53 pages in WordCraft’s PDF. ONLYOFFICE kept it at 44. We couldn’t match the fonts for two additional files, one Arabic and one Chinese. Each gained a page. A ",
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
      kind: "images",
      id: "reviewing",
      heading: "Can WordCraft handle comments and tracked changes?",
      body: "**Reviewers can take turns marking up a draft.** You can see each person’s edits in a different color and accept or reject them one by one.\n\nOn a crowded page, one reviewer saw comments cover the text and couldn’t tell which passage they belonged to.\n\nTo work in the same file at once, use Word or Google Docs. In WordCraft, comparing untracked edits requires the desktop app.",
      images: [
        {
          label: "WordCraft",
          src: "/store-preview/guides/wordcraft/contract-wordcraft.webp",
          alt: "A contract in WordCraft with two reviewers’ edits in different colors and their comments in the margin.",
        },
      ],
      credit: [
        {
          text: "A reviewer’s report of comments covering the text",
          href: "https://github.com/storytold/wordcraft/issues/11389",
        },
      ],
      clip: wordcraftTrackedChanges,
    },
    {
      kind: "story",
      id: "word-files",
      heading: "Will table headings stay together at a page break?",
      blocks: [
        {
          text: [
            "**Check table headings at page breaks.** In one 13-page paper, Word kept the column headings together. WordCraft left ‘Percentage’ at the bottom of one page and ‘(%)’ at the top of the next.",
          ],
        },
        {
          text: [
            "A report can look right back in Word even if it breaks across pages differently in WordCraft.",
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "pictures-and-tables",
      heading: "Can WordCraft lay out pictures and tables?",
      body: "You can merge cells, sort rows and repeat headings. Users reported **shifting column widths and trouble changing table styles**.\n\nA wide photo can sit above two columns of text. WordCraft lists text wrapping around pictures, but it can only display a Word chart, not edit it.",
      images: [
        {
          label: "WordCraft",
          ...clipSlide(wordcraftTable),
          alt: "Widening the destination column in a rail itinerary in WordCraft",
          width: wordcraftTable.width,
          height: wordcraftTable.height,
        },
      ],
      credit: [
        "Open reports about the table problems include ",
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
      body: "WordCraft **builds a contents list from headings**, numbers footnotes and captions, and sets equations.\n\nWordCraft lists Zotero support and APA, MLA, Chicago and IEEE citations, but it doesn’t support EndNote or Mendeley.\n\nOne user couldn’t open a book full of illustrations.",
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
        ...creditParts([
          libraryOfCongress("https://www.loc.gov/item/2011634720/"),
        ]),
        ". See the ",
        {
          text: "report about the book with figures",
          href: "https://github.com/storytold/wordcraft/issues/11409",
        },
        ".",
      ],
      clip: wordcraftLongDocuments,
    },
  ],
  questions: [
    [
      "Is WordCraft really free?",
      "**Yes, for work too.** WordCraft is open source, with no paid version.\n\nMicrosoft 365 Personal costs $9.99 a month or $99.99 a year. Word for the web and Google Docs are free with their respective accounts.",
      "WordCraft’s license and downloads",
      "https://github.com/storytold/wordcraft",
    ],
    [
      "Is WordCraft safe for important documents?",
      "WordCraft says its desktop app **saves recovery copies except for password-protected files**. Our check covered an ordinary reload in the web app. We didn’t test crash recovery or turn AutoSave on.",
      "How WordCraft recovers your work",
      "https://github.com/storytold/wordcraft/blob/main/docs/recovery.md",
    ],
    [
      "Can I copy and paste on Linux?",
      "One user reported **trouble copying and pasting** with the Linux Flatpak on Wayland.",
      "The open report about copy and paste",
      "https://github.com/storytold/wordcraft/issues/11428",
    ],
    [
      "Can WordCraft do a mail merge?",
      "**You can prepare letters, envelopes and labels.** WordCraft lists spreadsheets, CSV files and typed lists as sources for names.\n\nYou can’t pull contacts from Outlook or send the merged letters by email.",
      "What WordCraft’s mail merge leaves out",
      "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
    ],
    [
      "Does WordCraft check spelling in my language?",
      "**English spelling is built in.** WordCraft lists dictionaries and language packs for other languages.\n\nOur Arabic and Chinese documents each gained a page when we couldn’t match the original fonts.",
      "WordCraft’s language support",
      "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
    ],
    [
      "Can AI help me write in WordCraft?",
      "**WordCraft has no built-in writing assistant.** It lists a way to connect an outside agent, while Google Docs offers Gemini on eligible plans.",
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
    "word-files": "Both can open, edit and save .docx files.",
    print:
      "Word lets you choose a page range. In Agent-Native, choose Print in WordCraft, then print from your PDF viewer. For selected pages, use Chrome’s print dialog. We haven’t verified page ranges through Agent-Native.",
    "live-coauthoring":
      "In Word, several people can type in one shared document. In WordCraft, you take turns editing copies.",
    "existing-word-macros":
      "WordCraft says it keeps Word’s VBA macros in the file. You still need desktop Word to run them.",
    "mail-merge":
      "WordCraft can make personalized letters. You’ll need Word to send the merged letters by email.",
    "ai-writing-help":
      "WordCraft lists a connection to an outside agent but no built-in writing assistant.",
    "spelling-and-grammar":
      "Both check spelling. WordCraft has simpler grammar rules for a few languages.",
    dictation:
      "Word has built-in dictation. In WordCraft, you can try your computer’s dictation tools.",
    "document-translation": "Word can translate a document. WordCraft can’t.",
    "runs-on-linux":
      "WordCraft offers a Linux desktop app. Desktop Word runs on Windows and Mac only, and there is no Linux version from Microsoft. Word on the web is a separate edition.",
    citations: "WordCraft lists APA, MLA, Chicago and IEEE citation styles.",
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
      "Saving a Word copy worked here, but Export to PDF produced no file. WordCraft’s Mac app exported a short document to PDF.",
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
          emphasis: "see every change that your co-editors make",
        },
        {
          text: "try moving an image in the word doc. I have been using MS word my entire life it seems, still don't know what the rules are lol.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48717420",
          emphasis: "still don't know what the rules are",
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
          emphasis: "enjoy the comment/live editing functionality",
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
          emphasis: "hasn't crashed on me",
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
