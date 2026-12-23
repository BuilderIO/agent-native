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
    "ONLYOFFICE works in Word’s own format, and 18 of the 22 published Word files we converted with its command-line tool kept their page count. You can also edit live with other people, once you all use ONLYOFFICE’s cloud, another service or a server of your own.",
  verdict: {
    intro:
      "ONLYOFFICE is the free word processor to try first if most of your documents arrive as Word files. The window is tidy and the tabs are easy to follow. It leaves out a few office jobs that Word does, and live editing needs an online account or a server. Here we review its document editor, not its spreadsheets or slides.",
    good: [
      "**Word files usually keep their length.** We used ONLYOFFICE’s command-line tool to turn 22 published Word files into PDFs, and 18 had the same number of pages as the PDFs their publishers made in Word. Lines can still move within a page. ONLYOFFICE’s server version also beat WordCraft, LibreOffice and GenOffice Docs in a larger outside test.",
      "**It’s calm to work in.** Each style shows as a sample of itself, and comments and headings open from a narrow strip on the left. Several people say they moved from LibreOffice because they prefer how it looks.",
      "**You can write together without Microsoft or Google.** Of the four free desktop apps we compared (ONLYOFFICE, WordCraft, LibreOffice Writer and GenOffice Docs), it’s the only one that lets several people type in one document. That can run through ONLYOFFICE’s own cloud, a service such as Nextcloud, or your own server.",
    ],
    bad: [
      "**Working together needs a shared online document.** ONLYOFFICE’s help says you can create its own cloud from the app, and there’s a free plan with 2 GB of storage. You can also connect a service such as Nextcloud, or run a server. We didn’t try any of these. Word asks for OneDrive or SharePoint.",
      "**Some office jobs are missing on your computer.** ONLYOFFICE’s help offers mail merge only for documents stored online. Word’s macros don’t run, because ONLYOFFICE writes its macros in another language. If you depend on either, keep Word.",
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
      caption:
        "ONLYOFFICE keeps margins, columns and spacing together on its Layout tab. Photo by NASA, ESA, CSA and STScI.",
    },
  ],
  originalLead: "/store-preview/guides/word/comments-microsoft-word.webp",
  headline: "What is ONLYOFFICE like if you know Word?",
  body: "Easy to settle into. Home, Insert, Layout and References are where you’d expect, and tracked changes are under Collaboration. **The tabs we compared with Microsoft’s pictures have fewer buttons than Word’s**, which may make the app feel less crowded. Several documents can sit in one window as tabs, like pages in a browser.",
  result:
    "You get a free app that opens a Word file and saves it as a Word file, with no converting and no account. The same download also has spreadsheets and slides.",
  snag: "There’s not much to adjust. One person who likes it far more than LibreOffice says, after a year, that it has almost no settings to change.",
  comparison: "Features",
  tradeoff:
    "ONLYOFFICE’s help covers the everyday work: styles, contents lists, footnotes, tracked changes and PDFs. **Many of the extras are plugins or need something connected.** Citations come from Zotero or Mendeley plugins, grammar checks are a plugin too, and AI help uses an account or a model you connect yourself. The dictation plugin doesn’t work in the desktop app. Earlier versions of a document are kept only when it’s stored online. That’s fine if you want a light app and add what you need. It’s a nuisance if you expect it all to be there on the first day.",
  compatibility: {
    heading: "Can you send ONLYOFFICE files back to someone using Word?",
    body: "ONLYOFFICE saves Word files, but **we haven’t opened its files in Word**, so ask someone who has Word to check the first one. We changed and saved 28 published Word files in ONLYOFFICE’s own window, then looked inside them. The words, tables and footnotes were still in the files. In one illustrated article, though, ONLYOFFICE dropped spaces from the picture captions, so words ran together. In all four files with heavy editing, ONLYOFFICE split tracked changes into smaller pieces, so there may be more to accept or reject. In two others, a hidden comment is still in the file but no longer linked to the page, so Word may not show it. We then used its command-line tool to compare the saved files with the originals, and 26 of the 28 looked the same. One person edits a résumé in both apps and sees no difference. If a file carries comments you can’t lose, keep a copy of the original.",
    evidence: {
      label: "How ONLYOFFICE handles tracked changes",
      href: "https://helpcenter.onlyoffice.com/docs/userguides/document-editor/collaboration/review",
    },
  },
  takeaway:
    "**Choose ONLYOFFICE if Word files come to you all the time** and you want to read, edit and return them without paying. It’s also the one to try if a small team wants to write together without Microsoft or Google. **Stay with Microsoft Word if you need mail merge or macros on your computer**, or if your team already shares files in OneDrive or SharePoint. **For a novel or a thesis, try LibreOffice Writer first.** Before you switch, open three files you’ve already finished in Word and compare the page counts. That tells you more than any review.",
  feedback:
    "ONLYOFFICE’s user feedback comes from Hacker News and Bluesky. Reviews of its phone and tablet app aren’t counted. Word’s questions on Super User are left out, because people go there when something is wrong. Speed, compatibility and the overall grade aren’t in yet.",
  original: "word",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "word-files",
      heading: "Can ONLYOFFICE open Word files without changing the layout?",
      body: "Usually, as long as you care about pages more than lines. ONLYOFFICE’s command-line tool kept the page count in 18 of 22 published Word files, the same as WordCraft and three more than LibreOffice. GenOffice Docs kept it in 18 of the 21 files it finished. The four that changed in ONLYOFFICE were each off by a single page, but in three of them at least half the words landed on a different page. Check page references before you print. **Inside a page, text moves more often.** This library guide is one of the best results, with every line where Word put it. In seven of the 22 files, nearly every word stayed within about 2 mm of its place. WordCraft managed that in 13. An outside test of 1,000 files, using ONLYOFFICE’s server version, scored it above WordCraft, LibreOffice and GenOffice Docs.",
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
      body: "Yes, and it keeps them tidy. Comments sit in a list on the left, each with the words it’s about, so you can work down them one by one. Each reviewer’s edits get a color, and **Accept and Reject are right above the page**. There are buttons to compare or combine two drafts. Word has a comments list too, so this should feel familiar. One person says they left ONLYOFFICE a couple of years ago after bugs in how it handled changes and versions cost them several days of work. They don’t know how it is now. Keep backups.",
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
      body: "It can, once everyone is online in the same place. That can be ONLYOFFICE’s own cloud, a service such as Nextcloud or Dropbox, or your own server. **Its help says you can see each other’s typing live or only when someone saves.** One person has written with others in it for a year and calls it great. Someone who runs their own file server said in 2023 that an update broke the connection until they changed a settings file. We didn’t try editing together ourselves. ONLYOFFICE suspended its partnership with Nextcloud in March 2026, but says it will keep supporting the connection. If you don’t want to run a server, start with ONLYOFFICE’s free cloud. If everyone already has a Google account, Google Docs is simpler.",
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
      body: "A report, yes. A thesis, probably. We ran a script in ONLYOFFICE’s window that replaced a word throughout a 336-page book and refreshed its contents list, and **both came out right**. Its help says it numbers footnotes and sets equations, and that you can jump between sections in the Headings panel. ONLYOFFICE’s command-line tool also kept a United Nations budget at 44 pages, though text moved within them. For sources you add a Zotero or Mendeley plugin, so set that up before you start writing. If your styles need to go down to single words and phrases, test that first, because one person couldn’t get it to work. LibreOffice Writer has a built-in source list, and one person wrote a whole dissertation in it.",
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
        ".",
      ],
    },
  ],
  questions: [
    [
      "Is ONLYOFFICE really free?",
      "**Yes, on your own computer.** The desktop app is free and open source for Windows, Mac and Linux. If you reuse its code, you also have to keep ONLYOFFICE’s legal notices, and some of its artwork has separate terms. The company sells paid cloud and server plans. Microsoft Word costs $9.99 a month or $99.99 a year with Microsoft 365 Personal, or $179.99 once with Office Home 2024. A simpler version is free in a browser.",
      "Download ONLYOFFICE",
      "https://www.onlyoffice.com/desktop.aspx",
    ],
    [
      "Do I need the cloud to use ONLYOFFICE?",
      "**No.** The desktop app opens and saves files on your computer, without an account or a connection. You need an online account or a server only to edit with other people, keep earlier versions or run a mail merge. ONLYOFFICE’s own cloud has a free plan.",
      "How to connect ONLYOFFICE’s cloud",
      "https://helpcenter.onlyoffice.com/desktop/connection/desktop-connect-saas.aspx",
    ],
    [
      "Will my Word macros run in ONLYOFFICE?",
      "**No, they need rewriting.** ONLYOFFICE’s help describes macros in JavaScript, which is a different language from Word’s. LibreOffice Writer can run some, but its help says you may have to edit them. If your work depends on macros, stay with Word.",
      "Macros in ONLYOFFICE",
      "https://helpcenter.onlyoffice.com/docs/userguides/document-editor/tools-and-settings/using-macros",
    ],
    [
      "Can AI help me write in ONLYOFFICE?",
      "**Yes, once you connect an AI service or a model on your own computer.** ONLYOFFICE’s help says its AI tools can then summarize, translate and rewrite text. An online service may charge you. We didn’t try this.",
      "AI in the ONLYOFFICE document editor",
      "https://helpcenter.onlyoffice.com/ai/userguides/ai-in-the-document-editor",
    ],
    [
      "Is ONLYOFFICE or LibreOffice better for Word files?",
      "**ONLYOFFICE, if the layout matters.** With each app’s command-line tool, ONLYOFFICE kept the page count in 18 of 22 files and LibreOffice in 15. ONLYOFFICE’s server version also did better in a larger outside test. LibreOffice Writer is the better choice for mail merge on your computer, and for long documents that need a built-in source list.",
      "The outside test",
      "https://github.com/jandira-tech/neurotic_docx_bench",
    ],
  ],
  notes: {
    "mail-merge":
      "Word merges a list into letters or emails. ONLYOFFICE does it only for documents stored online, not for files on your computer.",
    "existing-word-macros":
      "ONLYOFFICE has its own macros, written in JavaScript. Word’s have to be rewritten.",
    citations:
      "Word’s citation tools are built in. ONLYOFFICE relies on plugins for Zotero or Mendeley.",
    "ai-writing-help":
      "Word includes Copilot with eligible plans. In ONLYOFFICE, you connect an AI service yourself or set up a model on your own computer.",
    dictation:
      "Word has dictation built in. ONLYOFFICE has a plugin for it that works in the web version in Chrome, not in the desktop app.",
    "document-translation":
      "Word can translate a whole document. ONLYOFFICE’s free plugin translates text you select. Its help says it can also translate a whole document once you connect an AI.",
    "runs-on-linux":
      "ONLYOFFICE has a full Linux version. On Linux, Word means Word for the web in a browser.",
    "live-coauthoring":
      "Word offers this for files in OneDrive or SharePoint. ONLYOFFICE offers it through its own cloud, a service such as Nextcloud or your own server.",
    "spelling-and-grammar":
      "Both check spelling. Word checks grammar too. ONLYOFFICE has a free LanguageTool plugin that checks the grammar of text you select.",
    "tracked-changes":
      "Both let you accept or reject each change in a returned draft.",
    comments: "Both show who said what beside the text.",
    "multilevel-lists":
      "Both can nest numbered items, as contracts and outlines need.",
    "contents-list":
      "Both build the list from your headings and can refresh it.",
    footnotes: "Both number footnotes for you.",
    "headers-and-footers": "Both support headers and footers.",
    tables: "Both can merge and split cells.",
    pictures: "Both let you choose how text flows around a picture.",
    equations: "Both have an equation editor.",
    columns: "Both can set text in columns, as in a newsletter.",
    "find-and-replace": "Both can replace a word throughout a document.",
    "offline-writing":
      "Both work without a connection. Editing together needs one.",
    "pdf-export": "Both can make a PDF for readers who won’t be editing.",
  },
  reports: [
    {
      name: "Microsoft Word",
      love: "**People who like Word name what it’s hard to replace**: writing together, heading styles that hold a document together, and macros for repeated work.",
      miss: "**Many complaints are about interruptions.** People want Copilot and its suggestions out of the way, and some are asked to prove again that they paid. Others lost work or fought with a picture.",
      quotes: [
        {
          text: "Word, especially co-authoring, can't be replaced.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=39669554",
        },
        {
          text: "Its headlines and styles can do quite a lot surprisingly.",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/kathaja.com/post/3l3sq5vu4se2q",
        },
        {
          text: "I need Microsoft Word to stop trying to auto-fill my sentences as I type.",
          source: "Bluesky, 2024",
          href: "https://bsky.app/profile/draysongraves.bsky.social/post/3l3t7eotjgn2t",
        },
        {
          text: "love to buy a permanent license for microsoft word that for no clear reason demands regular online reauthentication",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/wiseposter.bsky.social/post/3mgq3qdtjws2w",
        },
      ],
    },
    {
      name: "ONLYOFFICE Document Editor",
      love: "**People like how ONLYOFFICE looks and how it handles Word files.** Many compare it with LibreOffice and prefer it.",
      miss: "**Complaints are scattered.** One person says bugs cost them several days of work a couple of years ago, a few find it slow to respond or say it froze, and another wants its AI tab gone.",
      quotes: [
        {
          text: 'I edit things like "my resume" in both word and onlyoffice and see no formatting differences.',
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50531462",
        },
        {
          text: "It is very interoperable and familiar, and I find it a lot more pleasant to use over LibreOffice at the moment.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45582368",
        },
        {
          text: "We migrated off it a couple of years ago after losing several days of work",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47632492",
        },
        {
          text: "OnlyOffice is a nice suit of products UX-wise but has a nasty habit of freaking out when resized, freezing",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/abysscreature.bsky.social/post/3lkcw2ojpc22m",
        },
      ],
    },
  ],
};
