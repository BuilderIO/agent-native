import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const stackedit: AppGuide = {
  id: "stackedit",
  name: "StackEdit",
  path: "/apps/reviews/stackedit/",
  title:
    "StackEdit review: is it still a good free Typora alternative in 2027?",
  description:
    "StackEdit suits short Markdown notes and equations in a browser. Keep Typora for long documents or pictures you store beside your writing.",
  intro:
    "StackEdit is a free Markdown editor that runs in your browser. Unlike Typora, it shows the writing pane and the finished page side by side.",
  verdict: {
    intro:
      "StackEdit works well for a README, a blog post or a page of math. **Save a copy outside the browser.** When we opened Moby-Dick, StackEdit stopped in the middle of a sentence without warning.",
    good: [
      "**You see your text and the finished page side by side.** The preview keeps up as you type, and the two sides scroll together, so mistakes are easy to spot.",
      "**There’s nothing to install, and you can start without an account.** It’s free to write in and to save as Markdown or a web page. Saving a PDF or a Word document needs a Google sign-in and a sponsorship, from $5 for three months, while Typora costs $14.99 once.",
      "**Formulas are easy to check.** Type one in LaTeX, a way of writing math as text, and StackEdit draws it beside your words. Our square root and fraction came out right.",
    ],
    bad: [
      "**Long files can lose their endings.** StackEdit limits a document to 250,000 characters. In a headless browser on our Mac, we saw only about a fifth of Moby-Dick. Keep the original and check the last line before you edit.",
      "**Don’t count on a quick fix.** StackEdit published no releases from December 2025 through November 2026. A user reported losing notes in 2025 and another reported scrambled text in 2026.",
      "**Check that your backup works.** People have reported Google blocking access to Drive. Try syncing a short note you can afford to lose and check that you can open the copy.",
    ],
  },
  edition:
    "Tested December 2026 · StackEdit 5.15.4 · In a headless browser on a Mac",
  choice: "A free, open-source Markdown editor in your browser",
  reason:
    "StackEdit suits people who want to write a page of Markdown right now, on any computer. **There’s nothing to install and no account to make.**",
  window: {
    src: "/store-preview/guides/stackedit/plan-stackedit.webp",
    width: 1920,
    height: 1200,
    alt: "StackEdit with Hokusai’s Great Wave and an exhibition plan, the Markdown on the left and the finished page on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/stackedit/table-stackedit.webp",
      alt: "StackEdit with a table of prints typed in Markdown on the left and drawn as a table on the right",
      caption:
        "StackEdit shows a table twice, as you typed it and as it will look.",
    },
    {
      src: "/store-preview/guides/stackedit/export-stackedit.webp",
      alt: "StackEdit with its import and export menu open, and red sponsor labels beside PDF and Pandoc",
      caption:
        "StackEdit’s ways to save. The ones marked in red need a paid sponsorship.",
    },
  ],
  originalLead: "/store-preview/guides/typora/plan-typora.webp",
  headline: "How does StackEdit feel next to Typora?",
  body: "Typora’s guide shows how formatting replaces Markdown symbols as you type on a single page. StackEdit gives you two. **You write on the left and see the finished page on the right**, and the two scroll together. If you like seeing exactly what you typed, StackEdit makes mistakes easy to spot. If symbols distract you, Typora is calmer.",
  result: "StackEdit opens in a browser tab, ready to type.",
  snag: "A local picture beside our Markdown file didn’t appear in StackEdit. A picture linked from the web did.",
  comparison: "Features",
  tradeoff:
    "StackEdit lets you write for free in a browser with a preview beside your text. Typora’s guides show how to edit tables directly and keep pictures beside the files in your own folders.",
  compatibility: {
    heading: "Can StackEdit open my Typora files?",
    body: "**Try a copy of one page first.** Our exhibition plan opened in StackEdit on a Mac with its headings, checklist and table in place. A picture stored beside the Markdown file didn’t appear. StackEdit can export Markdown, but check the last line before you replace a long original.",
    evidence: {
      label: "StackEdit’s import and export menu",
      href: "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue",
    },
  },
  method: [
    [
      "We used StackEdit 5.15.4 in a headless browser on a Mac in December 2026. In a file with a footnote and a local picture, the footnote appeared and the picture didn’t. We opened an exhibition plan, a page of math and Moby-Dick, saved a Markdown file and a web page, and wrote with the connection cut. We didn’t link a cloud account or buy a sponsorship. We opened the same plan in the free trial of Typora 1.14.18.",
    ],
    [
      "The exhibition is a sample plan. The prints are real works by Katsushika Hokusai, from ",
      {
        text: "The Met’s Open Access collection",
        href: "https://www.metmuseum.org/art/collection/search/45434",
      },
      ".",
    ],
  ],
  takeaway:
    "**Choose StackEdit for short pieces you’ll save elsewhere**, such as a README, a blog post or a page of math. Stay with Typora if you keep pictures beside your files or work on long manuscripts.",
  original: "typora",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "preview-in-stackedit",
      heading: "Can I see the finished page while I write in StackEdit?",
      body: "**The preview scrolls with your text, so you can check a table as you fill it in.** StackEdit adds an empty table with a button. You type between the vertical bars on the left and check the columns on the right. Typora’s table guide shows how to type straight into the cells.",
      images: [
        {
          label: "StackEdit, the text and the result",
          src: "/store-preview/guides/stackedit/table-stackedit.webp",
          alt: "StackEdit with a table of prints typed in Markdown on the left and drawn as a table on the right",
        },
        {
          label: "Typora, the same table",
          src: "/store-preview/guides/stackedit/table-typora.webp",
          alt: "Typora with the same table of prints and no symbols showing",
        },
      ],
      credit: [
        {
          text: "Prints by Katsushika Hokusai, The Metropolitan Museum of Art",
          href: "https://www.metmuseum.org/art/collection/search/45434",
        },
      ],
    },
    {
      kind: "images",
      id: "math-in-stackedit",
      heading: "Can StackEdit show math equations?",
      body: "**Type a formula in LaTeX and StackEdit draws it beside your text.** You can check the square root and fraction in the example as you write. A user reported that a shortcut defined in one formula didn’t carry over to the next. Typora’s math guide shows the formula on the same page as your writing.",
      images: [
        {
          label: "StackEdit, a formula and a table",
          src: "/store-preview/guides/stackedit/math-stackedit.webp",
          alt: "StackEdit with a formula for the speed of a wave typed on the left and drawn on the right",
        },
      ],
      credit: [
        {
          text: "How shortcuts in formulas work",
          href: "https://github.com/benweet/stackedit/issues/1371",
        },
      ],
    },
    {
      kind: "images",
      id: "sync-in-stackedit",
      heading: "Does StackEdit sync with Google Drive or Dropbox?",
      body: "StackEdit offers Google Drive, Dropbox, GitHub and GitLab. **Choosing a service doesn’t mean every document is backed up.** StackEdit’s welcome page describes how to use Save on for individual documents. StackEdit’s menu also offers separate GitHub and GitLab workspaces to sync a whole collection. People have reported Google blocking access to Drive and text getting scrambled during sync. We didn’t link an account. Keep a separate copy until you’ve opened the saved file and checked it.",
      images: [
        {
          label: "StackEdit’s storage choices",
          src: "/store-preview/guides/stackedit/sync-stackedit.webp",
          alt: "StackEdit with its Synchronize menu open, offering Dropbox, GitHub, GitLab and Google Drive",
        },
      ],
      credit: [
        {
          text: "Notes kept in step with GitHub",
          href: "https://news.ycombinator.com/item?id=26508961",
        },
        {
          text: "People blocked by Google",
          href: "https://github.com/benweet/stackedit/issues/1860",
        },
        {
          text: "A document ruined, February 2026",
          href: "https://github.com/benweet/stackedit/issues/1876",
        },
      ],
    },
    {
      kind: "images",
      id: "keeping-notes-safe-in-stackedit",
      heading: "Will my notes be safe in StackEdit?",
      body: "**Keep a copy outside your browser.** StackEdit kept only about the first fifth of Moby-Dick on our Mac. StackEdit’s code limits a document to 250,000 characters. A short note survived going offline and reloading, but clearing the browser’s data can erase your only copy.",
      images: [
        {
          label: "StackEdit, where the novel stops",
          src: "/store-preview/guides/stackedit/cutoff-stackedit.webp",
          alt: "StackEdit with Moby-Dick ending in the middle of a sentence, and 250001 bytes in the bar below",
        },
      ],
      credit: [
        "Text from Moby-Dick by Herman Melville, public domain. ",
        {
          text: "The limit in StackEdit’s code",
          href: "https://github.com/benweet/stackedit/blob/6dce2a5e36b755a0c244522b48a06c91a2df0f59/src/data/constants.js#L25",
        },
        {
          text: "The 2025 report about lost notes",
          href: "https://github.com/benweet/stackedit/issues/1879",
        },
      ],
    },
  ],
  questions: [
    [
      "Is StackEdit free?",
      "Yes, and it’s open source. Saving a PDF or a Word document straight from StackEdit takes a sponsorship, $5 for three months or $15 a year, and a Google sign-in. Saving Markdown or a web page is free.",
      "StackEdit on GitHub",
      "https://github.com/benweet/stackedit",
    ],
    [
      "Has StackEdit had a recent release?",
      "StackEdit’s public release history shows no releases from December 2025 through November 2026. If a bug gets in your way, check that you can work around it before moving your notes.",
      "StackEdit’s releases",
      "https://github.com/benweet/stackedit/releases",
    ],
    [
      "Where does StackEdit keep my documents?",
      "StackEdit keeps your documents in the browser where you wrote them. Save each one as a Markdown file or sync it elsewhere before clearing that browser’s data.",
      "StackEdit’s own welcome page",
      "https://github.com/benweet/stackedit/blob/master/src/data/welcomeFile.md",
    ],
    [
      "Does StackEdit work offline?",
      "Yes, once you’ve opened it in that browser. We cut the connection, reloaded the page and kept writing, and our text was still there afterwards.",
      "StackEdit’s website",
      "https://stackedit.io/",
    ],
    [
      "What’s different about StackEdit in the Agent-Native Store?",
      "Two optional add-ons, called mods, let you paste spreadsheet cells as a table and find broken links to headings.",
      "StackEdit in our Store",
      "https://www.agent-native.com/apps/store/stackedit/",
    ],
  ],
  reports: [
    {
      name: "StackEdit",
      love: "**People like seeing the finished page beside their text in StackEdit**, and how simple it is to start. Several use it for math, or to keep notes in step with Google Drive or GitHub.",
      miss: "**Some writers had trouble syncing their notes.** They reported blocked access to Google Drive or text that appeared in the wrong place.",
      quotes: [
        {
          text: "StackEdit has fully taken over all of my Markdown note writing. It's a fabulous free little PWA that keeps things simple and gets the job done.",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=32798041",
        },
        {
          text: "browser based, easy to use, and easy to sync with git repos.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26508961",
        },
        {
          text: "stopped using it because of bugs when trying to edit on mobile. And it basically abandoned for the last 2 years",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28735659",
        },
        {
          text: "new text I write is always spliced into incoherent places.",
          source: "GitHub, 2025",
          href: "https://github.com/benweet/stackedit/issues/1882",
        },
      ],
    },
  ],
  features: {
    "open-source": {
      value: "verified",
      source: "https://github.com/benweet/stackedit",
    },
    "export-word": {
      value: "partial",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue",
      note: "Typora needs a free helper called Pandoc. StackEdit asks for a sponsorship, $5 for three months or $15 a year.",
    },
    slides: {
      value: "missing",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/components/modals/PandocExportModal.vue",
      note: "Typora can do this with Pandoc, a separate free tool. StackEdit’s list of ways to save has no slides.",
    },
    citations: {
      value: "missing",
      source: "https://github.com/benweet/stackedit/issues/1580",
      note: "People have asked StackEdit for citations. Typora has no built-in Zotero link, but a free add-on offers one with extra setup.",
    },
    "one-document": {
      value: "missing",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue",
      note: "Both save one document at a time.",
    },
    "daily-count": {
      value: "missing",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/components/StatusBar.vue",
      note: "Both count words in a document. StackEdit’s status bar has no daily total. Typora’s guide doesn’t mention one and its code isn’t public, so we couldn’t confirm it there.",
    },
    "mac-check": {
      value: "missing",
      source: "https://stackedit.io/",
      note: "StackEdit’s maker offers it as a website, with no Mac app for Apple to check.",
    },
    "format-in-place": {
      value: "partial",
      source: "https://stackedit.io/",
      note: "StackEdit shows the finished page in a second pane. The pane you type in still shows the Markdown symbols.",
      tested: true,
    },
    "export-pdf": {
      value: "partial",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue",
      note: "StackEdit asks for a sponsorship first, $5 for three months or $15 a year. We didn’t buy one.",
    },
    phone: {
      value: "partial",
      source: "https://github.com/benweet/stackedit/issues/1903",
      note: "StackEdit opens in a phone’s browser, but people report typing trouble on Android and a hidden sync button on an iPhone.",
    },
    tables: {
      value: "partial",
      source: "https://stackedit.io/",
      note: "StackEdit has a button that adds an empty table. After that, you type between the bars.",
      tested: true,
    },
    "search-folder": {
      value: "missing",
      source: "https://github.com/benweet/stackedit/issues/1347",
      note: "People have asked StackEdit for this since 2014.",
    },
    outline: {
      value: "verified",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/components/Toc.vue",
    },
    footnotes: {
      value: "verified",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/extensions/markdownExtension.js",
      tested: true,
    },
    "paste-images": {
      value: "missing",
      source: "https://github.com/benweet/stackedit/issues/1852",
      note: "StackEdit asks for the picture’s web address, or for a Google Photos account, which someone says Google blocks too.",
    },
    math: {
      value: "verified",
      source: "https://stackedit.io/",
      tested: true,
    },
    diagrams: {
      value: "verified",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/extensions/mermaidExtension.js",
      note: "StackEdit’s code includes Mermaid diagrams. Some people report missing or misplaced parts.",
    },
    "web-page": {
      value: "verified",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue",
      tested: true,
    },
    themes: {
      value: "partial",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/data/defaults/defaultSettings.yml",
      note: "StackEdit has a light and a dark look, and you can change how saved web pages look.",
    },
    "plain-files": {
      value: "partial",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue",
      note: "StackEdit keeps documents inside your browser. You can save each one as an ordinary file.",
      tested: true,
    },
    linux: {
      value: "verified",
      source: "https://stackedit.io/",
      note: "StackEdit opens in a browser, so it works on Mac, Windows and Linux.",
    },
  },
};
