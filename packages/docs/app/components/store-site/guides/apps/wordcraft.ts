import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const wordcraft: AppGuide = {
  id: "wordcraft",
  name: "WordCraft",
  path: "/apps/reviews/wordcraft/",
  title: "WordCraft review: Can it replace Microsoft Word or Google Docs?",
  description:
    "WordCraft suits people who write ordinary documents on their own. Keep Microsoft Word if you run macros or if colleagues edit alongside you.",
  edition:
    "Reviewed December 2026 · WordCraft 0.21.0 on a Mac · With reports, contracts and published Word files",
  choice: "A free word processor that looks and works like Word",
  reason:
    "WordCraft puts Word’s tabs, styles and review tools in a free app, and ordinary Word files usually keep their pages. It’s an early release, so it isn’t ready for documents where a mistake would cost you.",
  window: {
    src: "/store-preview/guides/wordcraft/contents-wordcraft.webp",
    width: 2000,
    height: 1289,
    alt: "A report about Yosemite in WordCraft, with its headings on the left, a chart in the middle and a comment on the right.",
  },
  slides: [
    {
      src: "/store-preview/guides/wordcraft/letter-wordcraft.webp",
      alt: "A newsletter in WordCraft with a wide photo and two columns of text.",
      caption:
        "WordCraft sets a newsletter in two columns under a wide photo. Photo by NASA, ESA, CSA and STScI.",
    },
  ],
  verdict: {
    intro:
      "WordCraft gives you a Word-style window on Mac, Windows and Linux for free. It suits the letters, reports and essays you write on your own. It’s also an early release, so don’t start with the one document you can’t afford to lose.",
    good: [
      "**Your Word habits still work.** Footnotes are under References, tracked changes are under Review and equations are under Insert, just as you’d expect. Google Docs users have more to learn, because there are far more buttons.",
      "**Everyday Word files usually keep their pages.** Most of the published files we opened came out at the same length. After we edited and saved some, the text, comments and tracked changes were still there in the files. Before you rely on it, ask a colleague to open one in Word.",
      "**The tools for an essay or thesis are there.** WordCraft makes the contents list, numbers your footnotes and formats citations in styles such as APA and MLA. If you keep your sources in Zotero, you can use them here. EndNote and Mendeley don’t connect. Try one chapter first, because a finished thesis can change length when you move it over.",
    ],
    bad: [
      "**You need to keep your own copies.** WordCraft is an alpha, which means an early test version, and its makers guess it’s about 60% of the way to being ready for real work. People have reported it closing suddenly and losing changes, and some of those reports are still open. There’s no list of earlier versions to go back to, so save a copy under a new name before a big edit.",
      "**It’s for one writer at a time.** You can’t join someone in the same document, so you’d swap copies and combine the changes. Macros made in Word won’t run either. If you rely on live editing or Word macros, stay with what you have.",
      "**A long, formal document may not keep its pages.** A 44-page United Nations budget came out at 53 in WordCraft. Tables can be stubborn too, with styles that may not change and columns that shift. If anyone will refer to a page number, send a PDF as well.",
    ],
  },
  headline: "Does WordCraft feel like Microsoft Word?",
  body: "Yes, from the first click. Home, Insert, Layout, References, Mailings and Review are all there, in the order you know, and **the buttons on them are the ones you’d look for**. Styles sit along the top, comments sit in the margin and your headings can sit down the side. If you’re coming from Google Docs, expect many more buttons, and files on your computer in place of pages in a browser.",
  result:
    "What you gain is a way to stop paying without learning a new program. **WordCraft is free, works offline and keeps your documents on your own computer.** It opens Word files directly, so there’s nothing to convert.",
  snag: "WordCraft is young. Its makers call it an alpha and guess it’s **about 60% ready for real work**. That fits what people report: everyday documents go well, then a table or a picture won’t do as it’s told.",
  comparison: "Features",
  tradeoff:
    "WordCraft covers what one person needs: tracked changes, comments, comparing two drafts, PDFs and working offline. **What’s missing is live editing with other people, and Word’s own macros.** In Word and Google Docs, several of you can type in one document at once. In WordCraft you pass copies around. Word macros stay in the file but don’t run, though WordCraft can record its own. It has no AI help, dictation or translation built in, and no add-ins, online storage or phone app. It doesn’t keep earlier versions of a file, so save a copy before a big edit.",
  compatibility: {
    heading: "Can you send WordCraft files back to someone using Word?",
    body: "**We haven’t opened WordCraft’s files in Word.** Ask a colleague to check a test copy before you rely on it. We looked inside the files after an edit and found the text, comments, footnotes, tables and tracked changes still editable. WordCraft replaces theme fonts with fixed ones, so changing the theme later may leave the old font in place. One person saw shapes display incorrectly in Word and another reported a corrupt file.\n\nComing from Google Docs? Download your documents as Word files first. Your sharing links and earlier versions stay behind.",
    evidence: {
      label: "WordCraft’s own list of what it can’t do yet",
      href: "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
    },
  },
  takeaway:
    "**Switch to WordCraft if you mostly write and edit ordinary documents on your own** and want Word’s layout without the subscription. It’s an especially good fit on Linux, where Word has no desktop app. **Stay with Microsoft Word if a page number in the wrong place has consequences**, if you run macros, or if colleagues edit alongside you. **Stay with Google Docs if you write with other people most days.** You can try WordCraft without giving anything up: open copies of your own files in it for a week, then decide.",
  feedback:
    "WordCraft’s user feedback comes from Reddit and Hacker News. More than half of the Reddit reports are from its makers’ own community, which may be kinder than most, and many describe versions from October. WordCraft’s bug tracker and Word’s questions on Super User are left out, because people go there when something is broken. Speed and compatibility aren’t graded.",
  original: "word",
  method: [
    [
      "We changed and saved 28 published Word files with WordCraft’s command-line tool and inspected their contents. We didn’t open the copies in Word. The report of a corrupt file came in October and concerned the person’s first edited file.",
    ],
    [
      "We compared page layouts using the command-line tool. Of 22 published Word files, 18 kept their page count. Two more, in Arabic and Chinese, each gained a page. A budget grew from 44 pages to 53 in WordCraft and stayed at 44 in ONLYOFFICE. In a separate comparison of 88 public tender files, 64 matched Word’s page count. A larger outside test ranked ONLYOFFICE above an older WordCraft.",
    ],
  ],
  studies: {},
  stories: [
    {
      kind: "images",
      id: "word-files",
      heading: "Can WordCraft open Word files without changing the layout?",
      body: "Usually, though some lines can shift. **Send a PDF too if page numbers matter.** This library guide kept every line in place, but long, formal documents can gain pages. WordCraft usually placed the words closer to where Word had them than ONLYOFFICE did in our files. Try ONLYOFFICE too for a long formal document. It kept a budget at its original length when WordCraft didn’t.",
      images: [
        {
          label: "The original, made with Word",
          src: "/store-preview/guides/wordcraft/word-file-original.webp",
          alt: "A page of a university library guide, as its authors published it from Word.",
        },
        {
          label: "WordCraft",
          src: "/store-preview/guides/wordcraft/word-file-wordcraft.webp",
          alt: "The same page from WordCraft, with every line in the same place.",
        },
      ],
      credit: [
        "The guide is by the ",
        {
          text: "University of Alberta Library",
          href: "https://zenodo.org/records/15802038",
        },
        ", used under CC BY 4.0. The tender files are from ",
        {
          text: "a report to WordCraft’s makers",
          href: "https://github.com/storytold/wordcraft/issues/11088",
        },
        ". The outside test is ",
        {
          text: "a benchmark of 1,000 Word files",
          href: "https://github.com/jandira-tech/neurotic_docx_bench",
        },
        ", whose author also makes a competing tool.",
      ],
    },
    {
      kind: "images",
      id: "reviewing",
      heading: "Can WordCraft handle comments and tracked changes?",
      body: "Yes, for a contract or an essay with a few reviewers. Each person’s edits get their own color, deleted words are struck through and comments sit beside the words they’re about. **You can accept or reject each change**, or compare two drafts if somebody forgot to track theirs. What doesn’t work so well: people report comments that cover the text or can’t be read at all. One opened a work document with tracked changes and found broken formatting and controls that didn’t respond. With Word or Google Docs, reviewers can also work in the same file together. If you review crowded documents all day, stay where you are for now.",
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
      body: "For a report or a newsletter, yes. WordCraft has the table tools you’d use in Word: merge cells, sort rows, repeat the heading row on each page. Pictures can sit above columns or have text wrap around them. **Charts that came from Word can be seen but not edited**, though you can edit ones you make in WordCraft. Changing the look of an existing table is hard too. People report table styles that won’t change, column widths that move when they shouldn’t, and pictures that won’t go exactly where they’re dragged. Word users complain about moving pictures too. If brochures or forms are most of your work, build one real page in WordCraft before you cancel anything.",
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
      body: "It has the tools for one. WordCraft builds a contents list from your headings, numbers your footnotes and captions, and sets equations. It formats citations in APA, MLA, Chicago or IEEE style. **It works with Zotero, but not with EndNote or Mendeley.** What to watch is the finish. One person’s thesis came out a page longer than in Word. In November, another struggled to mix Roman and ordinary page numbers. A book full of figures was too big to open. WordCraft’s makers haven’t measured how it copes with 500 pages or more. Start something new in it if you like, but don’t move a finished thesis over in its last week.",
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
        "The report and paper are samples that use public visitor counts from the National Park Service. The report’s photo is by Carol M. Highsmith, Library of Congress. The thesis is from ",
        {
          text: "a comment on Reddit",
          href: "https://www.reddit.com/r/ArtCraftAI/comments/1xg2t81/comment/19rp1qrlp72iq/",
        },
        ".",
      ],
    },
  ],
  questions: [
    [
      "Is WordCraft really free?",
      "**Yes, for work too.** WordCraft is open source, with no paid version. Microsoft Word costs $9.99 a month or $99.99 a year with Microsoft 365 Personal, though a simpler version is free in the browser. Google Docs is free with a Google Account.",
      "WordCraft’s license and downloads",
      "https://github.com/storytold/wordcraft",
    ],
    [
      "Is WordCraft safe for important documents?",
      "**Keep a copy of anything you can’t lose.** On a computer, WordCraft saves recovery copies as you work and offers them after a crash, except for files with a password. In October, people reported early versions crashing at startup on a Windows PC with Intel graphics and on Intel Macs from around 2015. The makers say they’ve dealt with the Windows cause, but both reports are still open, so check that it runs well on yours first.",
      "How WordCraft recovers your work",
      "https://github.com/storytold/wordcraft/blob/main/docs/recovery.md",
    ],
    [
      "Does WordCraft work well on Linux?",
      "**For many people, yes, with some rough edges.** Several are happy with it there for everyday work. Others report trouble with copy and paste, on newer Linux desktops that use Wayland. It comes as an AppImage, a Flatpak, and packages for Debian, Ubuntu and Fedora.",
      "The open report about copy and paste",
      "https://github.com/storytold/wordcraft/issues/11428",
    ],
    [
      "Can WordCraft do a mail merge?",
      "**Yes, for letters, envelopes and labels.** Your list can be a spreadsheet, a CSV file or names you type in. WordCraft can’t take contacts from Outlook or send the results as emails, so keep Word for that.",
      "What WordCraft’s mail merge leaves out",
      "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
    ],
    [
      "Does WordCraft check spelling in my language?",
      "**English works from the start. Other languages need a dictionary or a language pack first.** That covers Spanish, Portuguese, Italian, Polish, Russian and many more, though most get spelling and no grammar check. One person couldn’t find a Turkish dictionary on Windows. If you write in Arabic or Chinese, try one of your own files first, because fonts and page breaks can change.",
      "WordCraft’s language support",
      "https://github.com/storytold/wordcraft/blob/main/docs/gaps.md",
    ],
    [
      "Can AI help me write in WordCraft?",
      "**There’s no assistant inside WordCraft.** You can let an AI agent such as Claude Code work in your document, after some setup. If you want help drafting inside the page, Word has Copilot on eligible plans and Google Docs has Gemini.",
      "How agents work with WordCraft",
      "https://github.com/storytold/wordcraft/blob/main/docs/mcp.md",
    ],
    [
      "What can mods add to WordCraft?",
      "**Two help you check a long document.** Check acronyms finds short forms you used before spelling them out. Find repeats jumps between copies of the same paragraph. Neither changes your text.",
      "WordCraft in the Store",
      "https://www.agent-native.com/apps/store/wordcraft/",
    ],
  ],
  notes: {
    "live-coauthoring":
      "In Word and Google Docs, several people can type in one shared document. With WordCraft, you pass files back and forth.",
    "existing-word-macros":
      "WordCraft keeps a file’s macros but can’t run them. It can record its own. Google Docs has its own scripts, so Word’s macros need rewriting.",
    "mail-merge":
      "Word can print or email merged letters. WordCraft creates the letters but doesn’t send them. Google Docs has no mail merge of its own, but add-ons from other companies can make the letters.",
    "ai-writing-help":
      "Copilot in Word and Gemini in Google Docs need an eligible plan. WordCraft has none of its own, but you can connect an outside one, such as Claude, with some technical setup.",
    "spelling-and-grammar":
      "All three check spelling. Word and Google Docs check grammar too. WordCraft has simpler grammar rules for a few languages.",
    dictation:
      "Word and Google Docs have dictation built in. WordCraft doesn’t support dictation yet, though your computer’s own dictation may work in it.",
    "document-translation":
      "Word and Google Docs can translate a document. WordCraft can’t.",
    "runs-on-linux":
      "WordCraft has a Linux version. Google Docs runs in a browser there. So does Word, in its simpler web version.",
    citations: "All three have citation tools built in.",
    "tracked-changes":
      "All three let you accept or reject each change. Google Docs calls them suggestions.",
    comments: "All three show who said what beside the text.",
    styles:
      "All three let you restyle headings throughout a document. Google Docs does it with its built-in titles and headings.",
    "multilevel-lists":
      "All three can nest numbered items, as contracts and outlines need.",
    "contents-list":
      "All three build the list from your headings and can refresh it.",
    footnotes: "All three number footnotes for you.",
    "headers-and-footers": "All three support headers and footers.",
    tables: "All three can merge cells for a heading.",
    pictures:
      "All three let you choose how text flows around a picture. Google Docs needs a document with pages for this, not a pageless one.",
    equations: "All three have an equation editor.",
    columns: "All three can set text in columns, as in a newsletter.",
    "find-and-replace": "All three can replace a word throughout a document.",
    "offline-writing":
      "Google Docs needs Chrome or Edge for offline work, and you turn it on before you lose your connection. Word’s desktop app and WordCraft are installed on your computer.",
    "pdf-export": "All three can make a PDF for readers who won’t be editing.",
  },
  reports: [
    {
      name: "Microsoft Word",
      love: "**Praise for Word is spread across single features.** One person likes working on a document together, another trading contracts with tracked edits, and others its mail merge, search or grammar check.",
      miss: "**Getting into Word is the biggest complaint in recent reviews**: subscriptions it doesn’t recognize and accounts that clash. Moving pictures is an old one.",
      quotes: [
        {
          text: "You can see every change that your co-editors make as they make it.",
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
      love: "**Writing with other people is why they stay with Google Docs.** An editor can suggest changes with no files going back and forth.",
      miss: "**Demanding layouts send people elsewhere.** Several draft in Google Docs, then finish in Word.",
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
      love: "**People like how quickly WordCraft opens and how familiar it looks.** Several use it for everyday work on Linux.",
      miss: "**Formatting is where WordCraft lets them down.** People describe damaged layouts, and stubborn tables and pictures. One saw it crash.",
      quotes: [
        {
          text: "Maybe it won't do everything Word does, but it did this task well.",
          source: "Hacker News, October 2026",
          href: "https://news.ycombinator.com/item?id=50260647",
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
