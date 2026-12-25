import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const onlyoffice: AppGuide = {
  id: "onlyoffice",
  name: "ONLYOFFICE Document Editor",
  path: "/apps/reviews/onlyoffice/",
  title: "ONLYOFFICE review: Can it replace Microsoft Word for free?",
  description:
    "ONLYOFFICE works in Word’s own file format, looks familiar and costs nothing on your computer. Here’s how it handles real Word files, comments and shared editing, and who should stay with Word.",
  edition:
    "Reviewed December 2026 · ONLYOFFICE Desktop Editors 10.0.0 on a Mac · With reports, contracts and published Word files",
  choice: "A free, tidy word processor for everyday Word files",
  reason:
    "ONLYOFFICE works in Word’s own format, and 18 of the 22 published Word files we converted with its command-line tool kept their page count. ONLYOFFICE says you can edit together through its cloud, another service or your own server.",
  verdict: {
    intro:
      "ONLYOFFICE works in Word’s file format, in a tidy window with tabs, and you don’t need an account to use it on your computer. It leaves out a few office jobs that Word does, and its help says live editing needs an online account or a server. Here we review its document editor, not its spreadsheets or slides.",
    good: [
      "**Word files usually keep their length.** When we converted 22 published Word files to PDFs with ONLYOFFICE’s command-line tool, 18 kept the same page count as the publishers’ Word PDFs, though lines can still shift within a page. In a larger outside test, ONLYOFFICE’s server version scored higher than an older version of WordCraft, LibreOffice and GenOffice Docs.",
      "**It’s calm to work in.** Each style shows as a sample of itself, and comments and headings open from a narrow strip on the left.",
      "**You can write together without Microsoft or Google.** ONLYOFFICE’s help says several people can type in the same document through its cloud, a service such as Nextcloud or your own server.",
    ],
    bad: [
      "**Working together needs a shared online document.** ONLYOFFICE’s help says you can create its own cloud from the app, and there’s a free plan with 2 GB of storage. You can also connect a service such as Nextcloud, or run a server. We didn’t try any of these. Word asks for OneDrive or SharePoint.",
      "**Some office jobs are missing on your computer.** ONLYOFFICE’s help offers mail merge only for documents stored online. It also says ONLYOFFICE uses JavaScript for macros rather than Word’s VBA, so existing Word macros need rewriting.",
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
  ],
  originalLead: "/store-preview/guides/word/comments-microsoft-word.webp",
  headline: "What is ONLYOFFICE like if you know Word?",
  body: "Easy to settle into. Home, Insert, Layout and References are where you’d expect, and tracked changes are under Collaboration. **The tabs we compared with Microsoft’s pictures have fewer buttons than Word’s**, which may make the app feel less crowded. Several documents can sit in one window as tabs, like pages in a browser.",
  result:
    "You get a free app that opens a Word file and saves it as a Word file, without an account. The same download also has spreadsheets and slides.",
  snag: "After a year of use, one person preferred ONLYOFFICE to LibreOffice but found few settings to adjust.",
  comparison: "Features",
  tradeoff:
    "ONLYOFFICE’s help covers the everyday work: styles, contents lists, footnotes, tracked changes and PDFs. **Many of the extras are plugins or need something connected.** Citations come from Zotero or Mendeley plugins, grammar checks are a plugin too, and AI help uses an account or a model you connect yourself. The dictation plugin doesn’t work in the desktop app. Earlier versions of a document are kept only when it’s stored online. That’s fine if you want a light app and add what you need. It’s a nuisance if you expect it all to be there on the first day.",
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
            { status: "partial", text: "9 of 12 passed" },
            "In our 12-file desktop test, nine came back right in Word. We didn’t check how they looked in ONLYOFFICE itself. In one that failed, words were newly hyphenated throughout. In other files we saved, words ran together in some captions, tracked changes were split into smaller pieces and some hidden comments lost their links, so Word may not show them.",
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
    body: "When we looked inside published Word files saved from ONLYOFFICE’s desktop app, the words, tables and footnotes were still there. One person edits a résumé in both apps and sees no difference.",
    evidence: {
      label: "How ONLYOFFICE handles tracked changes",
      href: "https://helpcenter.onlyoffice.com/docs/userguides/document-editor/collaboration/review",
    },
  },
  takeaway:
    "**Choose ONLYOFFICE if Word files come to you all the time** and you want to read and edit them for free. Before sending an edited file back, ask the recipient to check a copy in Word. **Stay with Microsoft Word if you need mail merge or macros on your computer**, or if your team already shares files in OneDrive or SharePoint. **For a novel or a thesis, try LibreOffice Writer first.** Before you switch, open three files you’ve already finished in Word and compare the page counts. That tells you more than any review.",
  feedback:
    "Each app’s user feedback sources are listed with its reports. For ONLYOFFICE Document Editor, we left out reviews of the phone and tablet apps.",
  original: "word",
  method: [
    [
      "Word sets the standard for its own files, so we didn't measure its A for compatibility.",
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
      heading: "Can ONLYOFFICE open Word files without changing the layout?",
      body: "Usually, as long as you care about pages more than lines. Across 22 published Word files converted to PDFs via each app’s command-line tool on a Mac, ONLYOFFICE and WordCraft each matched the publisher’s page count in 18 files, LibreOffice Writer in 15, and GenOffice Docs in 18 of the 21 files it finished (Get installs WordCraft’s web edition, which we didn’t test here). The four that changed in ONLYOFFICE were each off by a single page, but in three of them at least half the words landed on a different page. Check page references before you print. **Inside a page, text moves more often.** This library guide is one of the best results, with every line where Word put it. At least 95% of the words stayed within about 2 mm of their original positions in seven of the 22 files for ONLYOFFICE and 13 for WordCraft. An outside test of 1,000 files ranked ONLYOFFICE’s server version ahead of WordCraft 0.19.1, LibreOffice and GenOffice Docs (our test used WordCraft 0.21.0).",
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
        ", whose author also makes a competing tool. For our page counts, we left out an Arabic and a Chinese file, because we couldn’t match their fonts.",
      ],
    },
    {
      kind: "images",
      id: "reviewing",
      heading: "Can ONLYOFFICE handle comments and tracked changes?",
      body: "Yes, and it keeps them tidy. Comments sit in a list on the left, each with the words it’s about, so you can work down them one by one. Each reviewer’s edits get a color, and **Accept and Reject are right above the page**. There are buttons to compare or combine two drafts. Word has a comments list too, so this should feel familiar. One person says they left ONLYOFFICE a couple of years ago after bugs in how it handled changes and versions cost them several days of work. Keep backups.",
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
      body: "ONLYOFFICE says you can work together through its own cloud, a service such as Nextcloud or Dropbox, or your own server. **Its help describes two ways to see changes.** You can follow each other’s typing live or see the changes when someone saves. One person has written with others in it for a year and calls it great. In 2023 another person said an update broke the connection to their file server. We didn’t try editing together ourselves. Check the connection with your team before you switch. If you don’t want to run a server, start with ONLYOFFICE’s free cloud. If everyone already has a Google account, Google Docs is simpler.",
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
      body: "A report, yes. A thesis, probably. In a 336-page book we tried, a document-wide find-and-replace and a contents-list refresh **both came out right**. Its help says it numbers footnotes and sets equations, and that you can jump between sections in the Headings panel. ONLYOFFICE’s command-line tool also kept a United Nations budget at 44 pages, though text moved within them. Its help lists plugins for Zotero and Mendeley. Set yours up before you start writing. If your styles need to go down to single words and phrases, test that first, because one person couldn’t get it to work. LibreOffice Writer has a built-in source list, and one person wrote a whole dissertation in it.",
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
      "**No.** The desktop app opens and saves files on your computer, without an account or a connection. ONLYOFFICE’s help says you need an online document to edit together, see earlier versions or run a mail merge. Its cloud has a free plan.",
      "How to connect ONLYOFFICE’s cloud",
      "https://helpcenter.onlyoffice.com/desktop/connection/desktop-connect-saas.aspx",
    ],
    [
      "Will my Word macros run in ONLYOFFICE?",
      "**No, they need rewriting.** ONLYOFFICE’s help describes macros in JavaScript, which is a different language from Word’s VBA. LibreOffice Writer can run some VBA macros, though its help says you may still have to edit them.",
      "Macros in ONLYOFFICE",
      "https://helpcenter.onlyoffice.com/docs/userguides/document-editor/tools-and-settings/using-macros",
    ],
    [
      "Is ONLYOFFICE or LibreOffice better for Word files?",
      "**ONLYOFFICE, if the layout matters.** With each app’s command-line tool, ONLYOFFICE kept the page count in 18 of 22 files and LibreOffice in 15. ONLYOFFICE’s server version also did better in a larger outside test. LibreOffice Writer is the better choice for mail merge on your computer, and for long documents that need a built-in source list.",
      "The outside test",
      "https://github.com/jandira-tech/neurotic_docx_bench",
    ],
    [
      "Can AI help me write in ONLYOFFICE?",
      "**Yes, once you connect an AI service or a model on your own computer.** ONLYOFFICE’s help says its AI tools can then summarize, translate and rewrite text. An online service may charge you. We didn’t try this.",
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
