import { clipSlide, onlyofficeSchedule } from "../clips";
import type { AppGuide } from "../types";
import { wordPerformance } from "../word-performance";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const onlyoffice: AppGuide = {
  id: "onlyoffice",
  name: "ONLYOFFICE Document Editor",
  path: "/apps/reviews/onlyoffice/",
  title: "ONLYOFFICE review: Can it replace Microsoft Word for free?",
  description:
    "ONLYOFFICE lets you edit Word files offline for free. We checked what happened to page breaks, comments and tracked changes when we saved a copy for someone using Word.",
  edition:
    "Reviewed December 2026 · ONLYOFFICE Desktop Editors 10.0.0 on a Mac · With reports, contracts and published Word files",
  choice: "A free, tidy word processor for everyday Word files",
  reason:
    "ONLYOFFICE works in Word’s own format, and 18 of the 22 published Word files we converted with its command-line tool kept their page count. ONLYOFFICE says you can edit together through its cloud, another service or your own server.",
  verdict: {
    intro:
      "**ONLYOFFICE is a good fit if you often get Word files by email.** You can edit them on your computer without an account. Nine of the 12 documents we checked looked right when we reopened them in Word. Look closely at captions and comments before sending yours back. This review covers the document editor.",
    good: [
      "**Word files usually keep their length.** When we converted 22 published Word files to PDFs with ONLYOFFICE’s command-line tool, 18 kept the same page count as the publishers’ Word PDFs, though lines can still shift within a page. In a larger outside test, ONLYOFFICE’s server version scored higher than an older version of WordCraft, LibreOffice and GenOffice Docs.",
      "**It’s calm to work in.** Each style shows as a sample of itself, and comments and headings open from a narrow strip on the left.",
      "**You can write together without Microsoft or Google.** Co-authoring is documented through ONLYOFFICE’s cloud, Nextcloud or your own server.",
    ],
    bad: [
      "**Working together needs a shared online document.** Shared editing requires ONLYOFFICE’s cloud (free up to 2 GB), Nextcloud or your own server, which we didn’t test. Word requires OneDrive or SharePoint.",
      "**Some office jobs are missing on your computer.** Mail merge is documented only for online documents, and macros use JavaScript rather than Word’s VBA, so existing Word macros need rewriting.",
      "**Detailed styling may frustrate you.** One person says styles for single words or phrases don’t work properly. If you’re writing a thesis, test yours first. LibreOffice Writer has a built-in source list, and one person wrote a whole dissertation in it.",
    ],
  },
  window: {
    src: "/store-preview/guides/onlyoffice/report-onlyoffice.webp",
    width: 2000,
    height: 1250,
    alt: "A report about Yosemite in ONLYOFFICE, with short tabs and large style samples above the page.",
  },
  slides: [
    {
      src: "/store-preview/guides/onlyoffice/letter-onlyoffice.webp",
      alt: "A newsletter with a wide nebula photo in ONLYOFFICE.",
      credit: {
        text: "Photo by NASA, ESA, CSA and STScI.",
      },
    },
    clipSlide(onlyofficeSchedule),
  ],
  originalLead: "/store-preview/guides/word/comments-microsoft-word.webp",
  headline: "What is ONLYOFFICE like if you know Word?",
  body: "**Several documents can share a window**, each in its own tab. The ribbon looked less crowded than Word’s in Microsoft’s pictures. Tracked changes live under Collaboration.",
  result:
    "You get a free app that opens a Word file and saves it as a Word file, without an account. The same download also has spreadsheets and slides.",
  snag: "After a year of use, one person preferred ONLYOFFICE to LibreOffice but found few settings to adjust.",
  comparison: "Features",
  tradeoff:
    "Everyday tools like styles, contents lists, footnotes, tracked changes and PDFs are built in, **while many extras require plugins or online storage.** Citations (Zotero, Mendeley) and grammar checks are plugins, AI help requires your own account or local model, dictation doesn’t work on desktop, and version history applies only to online files.",
  performance: wordPerformance.summary,
  compatibility: {
    heading: "Can you send ONLYOFFICE files back to someone using Word?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Ask someone using Word to check your first edited copy, and keep the original if comments or tracked changes matter.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Edited Word files back in Word (.docx)",
          cells: [
            { status: "partial", text: "9 of 12 looked right" },
            "Nine of 12 documents looked right back in Word after editing in ONLYOFFICE’s desktop app. In one that didn’t, words were newly hyphenated throughout. We didn’t check the layout in ONLYOFFICE itself. In other files we saved, words ran together in some captions, tracked changes were split into smaller pieces and some hidden comments lost their links, so Word may not show them.",
          ],
        },
        {
          app: "Word to PDF layout (command-line tool)",
          cells: [
            { status: "partial", text: "18 of 22 kept page count" },
            "The other four were each off by one page. Lines can still move within a page when the page count matches.",
          ],
        },
        {
          app: "Word VBA macros",
          cells: [
            { status: "missing", text: "Won’t run" },
            "ONLYOFFICE’s help says macros use JavaScript rather than Word’s VBA, so existing macros need rewriting.",
          ],
        },
      ],
    },
    body: "Body text, tables and footnotes stayed intact in published Word files saved from ONLYOFFICE’s desktop app, and one user reports editing a résumé in both apps without formatting changes.",
    evidence: {
      label: "How ONLYOFFICE handles tracked changes",
      href: "https://helpcenter.onlyoffice.com/docs/userguides/document-editor/collaboration/review",
    },
  },
  takeaway:
    "**Choose ONLYOFFICE for everyday Word files** if you want to work offline for free. Try a document with comments and pictures. Open the saved copy in Word and check that the comments still point to the right passages and the captions read correctly.\n\n**Stay with Word for desktop mail merge or VBA macros**, or if your team already shares documents through OneDrive or SharePoint. **Try LibreOffice Writer for a thesis** if you want a built-in bibliography.",
  feedback:
    "Each app’s user feedback sources are listed with its reports. For ONLYOFFICE Document Editor, we left out reviews of the phone and tablet apps.",
  original: "word",
  method: [
    [
      "Word is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We took 20 Word documents published on GOV.UK, the UK government’s website. An AI agent picked the web pages for 18 of them itself, and a fixed rule picked the other two. Of the 12 that count, the agent picked 11. Both lists of pages were fixed before any app saved a copy. We later replaced three documents that contained email addresses with others from the same page lists that passed our checks. Some apps had already saved copies of those three by then, but we hadn’t opened those three in Word. A script made one small edit in each document and saved it. We used ONLYOFFICE 10.0.0’s own window. We opened the saved copies in Microsoft Word and compared their pages with the originals. Only 12 of the documents count, because the other eight use fonts that weren’t on both of our test Macs. An app needs 20 different files for a letter, so we show only the count.",
    ],
    [
      "The count shows whether a document came back right in Word, not whether it looked right in the app. AI models compared the pages without knowing which app had saved them. After our first count, we added a check. In eight of those 12 documents, the edit itself could have moved something, so we made the same edit in Word and compared again. A change that Word makes too doesn’t count against an app. We set that rule before we saw the new results. One AI model, Claude Opus 5.6, did this second comparison. It added one document to ONLYOFFICE’s count. We haven’t checked how the originals look in ONLYOFFICE itself.",
    ],
    [
      "We couldn’t verify a full year of dated releases for Word, so we removed its Development grade.",
    ],
    [
      "We tested Word 16.118 ourselves on December 23, 2026 for citations, its AI writing panel, text columns and find-and-replace. On December 24, we looked for the choice of pages in the print windows of Word, ONLYOFFICE 10.0.0 and GenOffice Docs 0.15.259, without printing. The same day, we tried printing from WordCraft 0.21.0’s web edition in Agent-Native Desktop 0.2.2068 and in Chrome. We couldn’t confirm whether Word runs on Linux. That counts as zero, and either answer leaves its Features letter the same.",
    ],
  ],
  studies: {},
  stories: [
    {
      kind: "images",
      id: "word-files",
      heading: "Will the page breaks match Word’s when I make a PDF?",
      body: "**Check the page numbers you give readers.** PDFs from ONLYOFFICE’s command-line tool matched the page count of the authors’ PDFs from Word in 18 of 22 cases. Each of the other four gained or lost just one page, yet in three of those four at least half the words ended up on a different page.\n\nWordCraft also kept 18 of 22 page counts, LibreOffice Writer kept 15 and GenOffice Docs kept 18 of the 21 it finished. WordCraft did better at keeping text in place. In 13 files, at least 95% of words stayed within about 2 mm of their original positions. ONLYOFFICE managed that in seven.\n\nWe made these PDFs with the apps’ command-line tools on a Mac, including WordCraft 0.21.0. Get installs WordCraft’s web edition. A separate test of 1,000 files ranked ONLYOFFICE’s server version ahead of WordCraft 0.19.1, LibreOffice and GenOffice Docs.",
      images: [
        {
          label: "The original, made with Word",
          src: "/store-preview/guides/onlyoffice/word-file-microsoft-word.webp",
          alt: "A page of a university library guide, as its authors published it from Word.",
        },
        {
          label: "ONLYOFFICE",
          src: "/store-preview/guides/onlyoffice/word-file-onlyoffice.webp",
          alt: "The same page from ONLYOFFICE, with every line in the same place.",
        },
      ],
      credit: [
        "The guide is by the ",
        {
          text: "University of Alberta Library",
          href: "https://zenodo.org/records/15802038",
        },
        ", used under CC BY 4.0. The outside test is ",
        {
          text: "a benchmark of 1,000 Word files",
          href: "https://github.com/jandira-tech/neurotic_docx_bench",
        },
        ", whose author also makes a competing tool. Our page counts exclude one Arabic document and one Chinese document because we couldn’t match their fonts.",
      ],
    },
    {
      kind: "images",
      id: "reviewing",
      heading: "Can ONLYOFFICE handle comments and tracked changes?",
      body: "**It’s easy to work through a draft one comment at a time.** A list on the left pairs each note with its passage, much like Word’s comments list. Each reviewer gets a color, with Accept and Reject above the page. You can also compare or combine two drafts.\n\n**Keep a copy before you combine edits.** In some files we saved, tracked changes split into smaller pieces and hidden comments lost their links to the page. One person said their team left a couple of years ago after problems with changes and versions cost them several days of work.",
      images: [
        {
          label: "Microsoft Word",
          src: "/store-preview/guides/onlyoffice/comments-microsoft-word.webp",
          alt: "Comments from two people beside an article in Microsoft Word for Mac.",
        },
        {
          label: "ONLYOFFICE",
          src: "/store-preview/guides/onlyoffice/contract-onlyoffice.webp",
          alt: "A contract in ONLYOFFICE with two reviewers’ comments listed on the left and their edits in different colors.",
        },
      ],
      credit: [
        "Word’s picture is ",
        {
          text: "Microsoft’s own",
          href: "https://apps.apple.com/us/app/microsoft-word/id462054704?mt=12",
        },
        " and shows a different document. The contract and the names in it are invented. The lost work is from ",
        {
          text: "a comment on Hacker News",
          href: "https://news.ycombinator.com/item?id=47632492",
        },
        ".",
      ],
    },
    {
      kind: "images",
      id: "writing-together",
      heading: "Can ONLYOFFICE replace Google Docs for writing together?",
      body: "It can, once you’ve set up somewhere to share. ONLYOFFICE’s help describes co-authoring through its free cloud, Nextcloud, Dropbox or your own server, **either live or each time someone saves.** One user praised a full year of team editing, while a 2023 update broke another team’s file-server connection. We didn’t test it ourselves, so try it with your team before moving over.",
      images: [],
      credit: [
        "The happy year is from ",
        {
          text: "one comment on Hacker News",
          href: "https://news.ycombinator.com/item?id=42838725",
        },
        ", and the broken connection from ",
        {
          text: "another",
          href: "https://news.ycombinator.com/item?id=38460048",
        },
        ".",
      ],
    },
    {
      kind: "images",
      id: "long-documents",
      heading: "Can ONLYOFFICE handle a thesis or a long report?",
      body: "**We’d use it for a long report.** In a 336-page book, a change made with Find and Replace throughout the book and a refreshed contents list both came out right. The command-line tool kept a United Nations budget at 44 pages, though text moved within pages.\n\n**For a thesis, try a chapter with citations first.** ONLYOFFICE documents footnotes, equations, a Headings panel and plugins for Zotero and Mendeley. One person had trouble styling individual words and phrases. LibreOffice Writer has a built-in bibliography, and another person used it for a dissertation.",
      images: [
        {
          label: "ONLYOFFICE: a paper",
          src: "/store-preview/guides/onlyoffice/paper-onlyoffice.webp",
          alt: "A short scientific paper in ONLYOFFICE with two equations.",
        },
        {
          label: "ONLYOFFICE: a report",
          src: "/store-preview/guides/onlyoffice/contents-onlyoffice.webp",
          alt: "A report in ONLYOFFICE with its headings listed on the left, a contents list and a chart.",
        },
      ],
      credit: [
        "The paper and report are samples that use public visitor counts from the National Park Service. The complaint about styles is from ",
        {
          text: "a comment on Hacker News",
          href: "https://news.ycombinator.com/item?id=48344413",
        },
        ". The dissertation writer described their experience in ",
        {
          text: "another comment on Hacker News",
          href: "https://news.ycombinator.com/item?id=48342551",
        },
        ".",
      ],
    },
  ],
  questions: [
    [
      "Is ONLYOFFICE really free?",
      "**Yes, on your own computer.** The desktop app is free and open source for Windows, Mac and Linux. The company sells paid cloud and server plans. Microsoft Word costs $9.99 a month or $99.99 a year with Microsoft 365 Personal. Word for the web is free with a Microsoft account.",
      "Download ONLYOFFICE",
      "https://www.onlyoffice.com/desktop.aspx",
    ],
    [
      "Do I need the cloud to use ONLYOFFICE?",
      "**No.** The desktop app opens and saves local files without an account or internet connection. Online storage (including a free cloud tier) is needed only for co-authoring, version history and mail merge.",
      "How to connect ONLYOFFICE’s cloud",
      "https://helpcenter.onlyoffice.com/desktop/connection/desktop-connect-saas.aspx",
    ],
    [
      "Will my Word macros run in ONLYOFFICE?",
      "**No, they need rewriting.** ONLYOFFICE macros use JavaScript rather than Word’s VBA. LibreOffice Writer runs some VBA macros, though many still need edits.",
      "Macros in ONLYOFFICE",
      "https://helpcenter.onlyoffice.com/docs/userguides/document-editor/tools-and-settings/using-macros",
    ],
    [
      "Is ONLYOFFICE or LibreOffice better for Word files?",
      "**ONLYOFFICE, if layout fidelity matters.** In our command-line check, ONLYOFFICE kept page counts in 18 of 22 files versus 15 for LibreOffice, and its server version also ranked higher in a 1,000-file outside benchmark. LibreOffice Writer is stronger for local mail merge and built-in bibliography management.",
      "The outside test",
      "https://github.com/jandira-tech/neurotic_docx_bench",
    ],
    [
      "Can AI help me write in ONLYOFFICE?",
      "**Yes, with your own AI service or local model.** Summarizing, translating and rewriting are documented once connected, though online providers may bill you. We didn’t test this.",
      "AI in the ONLYOFFICE document editor",
      "https://helpcenter.onlyoffice.com/ai/userguides/ai-in-the-document-editor",
    ],
  ],
  notes: {
    "mail-merge":
      "Word merges a list into letters or emails. ONLYOFFICE does it only for documents stored online, not for files on your computer.",
    "existing-word-macros":
      "ONLYOFFICE has its own macros, written in JavaScript. Word’s have to be rewritten.",
    citations: "ONLYOFFICE uses plugins for Zotero and Mendeley.",
    "ai-writing-help":
      "In ONLYOFFICE, you connect an AI service or set up a model on your own computer.",
    dictation:
      "Word has dictation built in. ONLYOFFICE has a plugin for it that works in the web version in Chrome, not in the desktop app.",
    "document-translation":
      "Word has a built-in document translation command. ONLYOFFICE’s free plugin translates text you select. Its help says it can also translate a whole document once you connect an AI.",
    "runs-on-linux": "ONLYOFFICE offers a Linux desktop app.",
    "live-coauthoring":
      "Word offers this for files in OneDrive or SharePoint. ONLYOFFICE offers it through its own cloud, a service such as Nextcloud or your own server.",
    "spelling-and-grammar":
      "Both check spelling. Word checks grammar too. ONLYOFFICE has a free LanguageTool plugin that checks the grammar of text you select.",
    "tracked-changes":
      "Both let you accept or reject each change in a returned draft.",
    comments: "Both show who said what beside the text.",
    "compare-drafts":
      "Useful when someone edits a copy without tracking changes.",
    "multilevel-lists":
      "Both can nest numbered items, as contracts and outlines need.",
    "contents-list":
      "Both build the list from your headings and can refresh it.",
    footnotes: "Both number footnotes for you.",
    "headers-and-footers": "Both support headers and footers.",
    tables: "Both can merge and split cells.",
    pictures: "Both let you choose how text flows around a picture.",
    equations: "Both have an equation editor.",
    columns: "ONLYOFFICE puts columns on the Layout tab.",
    "find-and-replace": "ONLYOFFICE can replace a word throughout a document.",
    "offline-writing":
      "Both work without a connection. Editing together needs one.",
    "pdf-export": "Both can make a PDF for readers who won’t be editing.",
  },
  reports: [
    {
      name: "Microsoft Word",
      love: "**Writing together.** One person says that, above all, is what can’t be replaced in Word.",
      miss: "**Moving pictures without the guesswork.** One person has used Word nearly all their life and still can’t say what the rules are.",
      quotes: [
        {
          text: "Word, especially co-authoring, can't be replaced.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=39669554",
        },
        {
          text: "try moving an image in the word doc. I have been using MS word my entire life it seems, still don't know what the rules are lol.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48717420",
        },
      ],
    },
    {
      name: "ONLYOFFICE Document Editor",
      love: "**People like how it handles Word files.** One person edits a résumé in both apps without seeing a difference in formatting.",
      miss: "**Reliable change tracking matters.** One person says their team left after losing several days of work a few years ago.",
      quotes: [
        {
          text: 'I edit things like "my resume" in both word and onlyoffice and see no formatting differences.',
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50531462",
        },
        {
          text: "We migrated off it a couple of years ago after losing several days of work",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47632492",
        },
      ],
    },
  ],
};
