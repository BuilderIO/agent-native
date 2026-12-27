import { stackeditPerformance } from "../stackedit-zettlr-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const stackedit: AppGuide = {
  id: "stackedit",
  name: "StackEdit",
  path: "/apps/reviews/stackedit/",
  title:
    "StackEdit review: is it still a good free Typora alternative in 2027?",
  description:
    "StackEdit is a free Markdown editor in your browser, with your text and finished page side by side. Long documents and pictures stored beside your writing are where Typora differs.",
  intro:
    "StackEdit is a free Markdown editor in your browser, for short pieces you can finish in one tab. You write on the left while **the finished page builds beside it**, so mistakes are easy to spot.",
  verdict: {
    intro:
      "**With a long one, the last paragraph is the one to check.** StackEdit is a Markdown editor that runs in your browser, with the finished page beside your text. For a quick post, it’s handy.",
    good: [
      "**You see your text and the finished page side by side.** The preview keeps up as you type, and the two sides scroll together, so mistakes are easy to spot.",
      "**There’s nothing to install, and you can start without an account.** Writing and saving Markdown or a web page are free; saving PDF or Word needs a Google sign-in and a sponsorship from $5 for three months, while Typora costs $14.99 once.",
      "**You can write equations beside your text.** StackEdit’s math extension turns LaTeX commands into formulas in the preview.",
    ],
    bad: [
      "**Long files can lose their endings.** Documents are limited to 250,000 characters, so check the last paragraph before you replace the original, and a saved copy won’t bring the missing text back.",
      "**Diagrams, formulas and some links can come out wrong.** Compare each file with the original before you rely on the copy.",
      "**Don’t count on a quick fix.** StackEdit published no releases from December 2025 through November 2026, and users reported lost notes in 2025 and doubled letters with missing spaces in 2026.",
      "**Check that your backup works.** People have reported Google blocking access to Drive. Try syncing a short note you can afford to lose and check that you can open the copy.",
    ],
  },
  edition: "Tested December 2026 on the web, signed out",
  speed: stackeditPerformance.scope,
  performanceText: stackeditPerformance,
  performance: stackeditPerformance.summary,
  choice: "A free, open-source alternative to Typora",
  reason:
    "StackEdit opens in your browser with nothing to install and no account to make. Long manuscripts and files with pictures beside them are harder to keep there.",
  opensWithClip: true,
  slides: [],
  originalLead: "/store-preview/guides/typora/official-typora.webp",
  hideOriginalGallery: true,
  headline: "How does StackEdit feel next to Typora?",
  body: "Typora replaces Markdown symbols with formatting as you type on a single page. **StackEdit gives you two panes instead.**\n\n**StackEdit makes mistakes easier to spot, because what you typed stays visible beside the finished page.** The two scroll together.\n\nIf symbols distract you, Typora is calmer.",
  result: "StackEdit opens in a browser tab, ready to type.",
  snag: "If you import a Markdown file, pictures stored beside it don’t come with it.",
  comparison: "Features",
  tradeoff:
    "**For a table you’ll edit often, Typora is easier.** You edit cells directly in Typora.\n\nStackEdit can insert an empty table, but you type between the vertical bars to fill it in.",
  compatibility: {
    heading: "Can StackEdit open my Typora files?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Try a copy of one page first, and keep your working copy outside the browser.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Markdown files",
          cells: [
            { status: "partial", text: "11 of 20 passed" },
            "A pass needed the same edit to survive export and reopening, and the saved copy to look at least as good in Typora as the original.",
          ],
        },
        {
          app: "Long Markdown file in",
          cells: [
            { status: "partial", text: "Cut at 250,000 characters" },
            "Long files keep only the first 250,000 characters when signed out. **Check the end before replacing the original**.",
          ],
        },
        {
          app: "File with pictures stored beside it",
          cells: [
            { status: "partial", text: "Pictures do not come along" },
            "StackEdit imports one Markdown file at a time. A picture in a file supplied on its own did not show.",
          ],
        },
        {
          app: "Formulas, Mermaid and special marks",
          cells: [
            { status: "partial", text: "Several faults in test files" },
            "In one file, **all four Mermaid diagrams appeared as code**. One formula was replaced by an error message, and a GitHub note box showed its raw marker. (c) became © and two dots became three. Some HTML links looked like plain text, and one button example was missing.",
          ],
        },
        {
          app: "Copy saved outside the browser",
          cells: [
            { status: "verified", text: "Free as Markdown or a web page" },
            "PDF or Word needs a Google sign-in and a sponsorship, from $5 for three months. People have reported Google blocking Drive access, so check that backup copies open.",
          ],
        },
      ],
    },
    body: "",
    evidence: {
      label: "StackEdit’s import and export menu",
      href: "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue",
    },
  },
  method: [
    [
      "A script put Markdown files through the version hosted at stackedit.io in December 2026, in an automated browser with no visible window, on a Mac. We don’t know which version number the site was running. The script made one small edit in each file, exported it as Markdown and imported it again. We repeated three exports in a visible Chrome window on a Mac, signed out. All three matched the scripted copies byte for byte. StackEdit’s grade covers 20 public files from open-source projects. This isn’t the same set we used for MarkText, Zettlr and Typora. Their counts come from 18 of these files, without the two we added later. The two replaced Chinese and Arabic translations of another file, an introduction to Vue, and were chosen without knowing any results. One of the 20 is only a short footnote sample. A file passed if StackEdit’s reading view showed it correctly, the saved copy had our edit and no other change to what the page says or shows, and that copy looked as good in Typora 1.14.18 as the original does there. In StackEdit, we counted visible faults such as missing or wrong text, tables, links and code, even when Typora shows the same ones. We didn’t count things like differences in fonts, colors or spacing, pictures that weren’t supplied with the file or couldn’t load online, picture settings such as {width=200px}, or website-specific marks such as ::: boxes, which GitHub also shows as plain text. Two different AI models judged pictures of every file. Where they disagreed, a third model or our written rules decided. For most files, the models also compared the saved text with the original. For two very long files, our records don’t include an AI reading of StackEdit’s own view or a full text check. For the saved copies in Typora, two models saw pictures of five places and no text files, and both failed because StackEdit cut them off after 250,000 characters. We handled the two added files differently. We changed one word in each, while the other 18 got extra words in a heading. For those two, we blocked the network once StackEdit had loaded, so pictures from the web couldn’t appear there. In Typora the network wasn’t blocked, so we opened viewing copies of both the original and saved file with picture addresses replaced the same way. For those two files, the two models that compared the saved copies with the originals in Typora came from the same company. They had all the pictures and the text of both versions. We settled some details of our grading rules after seeing early results. Our first check of StackEdit left out problems that Typora has too, so we went through the files again. For Typora’s count, we used only the 18 older files. In Typora 1.14.18’s free trial on a Mac, we opened each one, changed its first heading, saved it and opened it again.",
    ],
    [
      "On December 23 we checked two of the 18 older files again in StackEdit’s reading view in a Chrome window on a Mac, signed out. For the feature table we used StackEdit’s public code, website and issue tracker. We didn’t verify whether the site runs that exact code.",
    ],
  ],
  takeaway:
    "**Choose StackEdit for short pieces you’ll save elsewhere**, such as a README, a blog post or a page of math. Stay with Typora if you keep pictures beside your files or work on long manuscripts.",
  original: "typora",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "preview-while-you-write",
      heading: "Can you see the finished page while you write?",
      blocks: [
        {
          text: [
            "**Yes, and the two sides scroll together.** You type Markdown on the left while the finished page updates on the right.",
          ],
        },
        {
          images: [
            {
              label: "StackEdit",
              src: "/store-preview/guides/stackedit/split-stackedit.webp",
              alt: "StackEdit with our fictional rooftop garden notes in Markdown on the left and the formatted page on the right, showing the same headings, bullet list and planting table",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "**Pictures stored beside a Markdown file don’t come along**, so check a page with pictures before you share it.",
          ],
        },
      ],
      credit: [
        "StackEdit hosted web editor on Linux, signed out, Dec 27, 2026. Our fictional rooftop garden notes; no account linked.",
      ],
    },
    {
      kind: "story",
      id: "preview-in-stackedit",
      heading: "Is StackEdit good for pages with pictures and diagrams?",
      blocks: [
        {
          text: [
            "**Not if they matter to the finished page.** StackEdit imports one Markdown file at a time, without the pictures stored beside it.",
          ],
        },
        {
          images: [
            {
              label: "StackEdit",
              src: "/store-preview/guides/stackedit/mermaid-stackedit.webp",
              alt: "StackEdit showing our fictional seedling care notes, with a simple Mermaid graph rendered as a branching diagram in the preview beside its Markdown source",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "In a simple example we typed in the hosted editor, a small Mermaid graph rendered as a branching diagram beside its source. That does not establish support for every diagram in an earlier imported file.",
          ],
        },
        {
          text: [
            "Mermaid diagrams can show up as code, as all four did in one of our files. Check the reading view before you share a page, and if you keep pictures next to your writing, Typora suits you better.",
          ],
        },
      ],
      credit: [
        "StackEdit hosted web editor on Linux, signed out, Dec 27, 2026. Our fictional notes; no account linked.",
      ],
    },
    {
      kind: "story",
      id: "math-in-stackedit",
      heading: "Can StackEdit show math equations?",
      blocks: [
        {
          text: [
            "**Yes, but check the result before sharing a page of math.** StackEdit’s math extension turns LaTeX commands into formulas beside your text.",
          ],
        },
        {
          images: [
            {
              label: "StackEdit",
              src: "/store-preview/guides/stackedit/math-stackedit.webp",
              alt: "StackEdit showing our fictional garden measurements, with inline and display LaTeX formulas rendered in the preview beside their Markdown source",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "Our simple garden measurements rendered inline and display formulas beside the source.",
          ],
        },
        {
          text: [
            "In one file, an error message appeared where a formula belonged. One user also reported that a shortcut defined in one equation didn’t work in the next.",
          ],
        },
      ],
      credit: [
        "StackEdit hosted web editor on Linux, signed out, Dec 27, 2026. Our fictional notes; no account linked.",
      ],
    },
    {
      kind: "story",
      id: "sync-in-stackedit",
      heading: "Does StackEdit sync with Google Drive or Dropbox?",
      blocks: [
        {
          text: [
            "**StackEdit lists both, but check the first copy before relying on sync.** Open Synchronize to see which accounts you can add. We didn’t connect an account or test a transfer.",
          ],
        },
        {
          images: [
            {
              label: "StackEdit",
              src: "/store-preview/guides/stackedit/sync-stackedit.webp",
              alt: "StackEdit's Synchronize panel beside our fictional rooftop garden notes, offering to add Dropbox, GitHub, GitLab or Google Drive accounts, with no account added",
              width: 2560,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "The menu lists Google Drive, Dropbox, GitHub and GitLab. Some users reported that Google blocked Drive access, so open a short note from the destination before moving more work.",
          ],
        },
      ],
      credit: [
        "StackEdit hosted web editor on Linux, signed out, Dec 27, 2026. Our fictional notes; no account linked.",
      ],
    },
    {
      kind: "story",
      id: "keeping-notes-safe-in-stackedit",
      heading: "Will my notes be safe in StackEdit?",
      blocks: [
        {
          text: [
            "**A backup helps only if it contains the whole document.** StackEdit’s public code sets a limit of 250,000 characters, so check the last paragraph against the original before replacing it.",
          ],
        },
        {
          text: [
            "StackEdit keeps notes in the browser where you wrote them. Save a Markdown copy elsewhere before you clear browser data or switch computers.",
          ],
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
      "StackEdit’s website says you can write offline. Save a Markdown copy before you clear the browser’s data.",
      "StackEdit’s website",
      "https://stackedit.io/",
    ],
    [
      "What’s different about the Agent-Native version of StackEdit?",
      "Two optional add-ons, called mods, let you paste spreadsheet cells as a table and find broken links to headings.",
      "StackEdit in Apps & Mods",
      "https://www.agent-native.com/apps/store/stackedit/",
    ],
  ],
  reports: [
    {
      name: "StackEdit",
      love: "**One person likes seeing the finished page beside their text in StackEdit**. Others like how simple it is to use. Several use it for math, or to keep notes in step with Google Drive or GitHub.",
      miss: "**Some writers had trouble syncing their notes.** They reported blocked access to Google Drive or text that appeared in the wrong place.",
      quotes: [
        {
          text: "StackEdit has fully taken over all of my Markdown note writing. It's a fabulous free little PWA that keeps things simple and gets the job done.",
          emphasis: "It's a fabulous free little PWA",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=32798041",
        },
        {
          text: "browser based, easy to use, and easy to sync with git repos.",
          emphasis: "easy to use, and easy to sync",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26508961",
        },
        {
          text: "stopped using it because of bugs when trying to edit on mobile. And it basically abandoned for the last 2 years",
          emphasis: "stopped using it because of bugs",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28735659",
        },
        {
          text: "new text I write is always spliced into incoherent places.",
          emphasis: "always spliced into incoherent places",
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
      note: "One person asked StackEdit for citations. Typora has no built-in Zotero link, but a free add-on offers one with extra setup.",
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
      note: "Both count words in a document. StackEdit’s status bar has no daily total, and neither does Typora itself: its guide lists only document counts. Its makers’ Writing Stats add-on counts the words you write each day, but it needs the Typora 2.0 beta.",
    },
    "mac-check": {
      value: "missing",
      source: "https://stackedit.io/",
      note: "StackEdit’s maker offers it as a website, with no Mac app for Apple to check.",
    },
    "format-in-place": {
      value: "partial",
      source:
        "https://github.com/benweet/stackedit/blob/6dce2a5e36b755a0c244522b48a06c91a2df0f59/src/components/Layout.vue#L16-L29",
      note: "StackEdit shows the finished page in a second pane. The pane you type in still shows the Markdown symbols.",
    },
    "export-pdf": {
      value: "partial",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/components/menus/ImportExportMenu.vue",
      note: "StackEdit asks for a sponsorship first, $5 for three months or $15 a year. We haven’t tried the paid export.",
    },
    phone: {
      value: "partial",
      source: "https://github.com/benweet/stackedit/issues/1903",
      note: "StackEdit opens in a phone’s browser, but people report typing trouble on Android.",
    },
    tables: {
      value: "partial",
      source:
        "https://github.com/benweet/stackedit/blob/6dce2a5e36b755a0c244522b48a06c91a2df0f59/src/data/pagedownButtons.js#L41-L43",
      note: "StackEdit has a button that adds an empty table. After that, you type between the bars.",
    },
    "search-folder": {
      value: "missing",
      source: "https://github.com/benweet/stackedit/issues/1347",
      note: "There’s a request for this in StackEdit’s issue tracker.",
    },
    outline: {
      value: "verified",
      source:
        "https://github.com/benweet/stackedit/blob/master/src/components/Toc.vue",
    },
    footnotes: {
      value: "verified",
      source:
        "https://github.com/benweet/stackedit/blob/6dce2a5e36b755a0c244522b48a06c91a2df0f59/src/extensions/markdownExtension.js#L4",
    },
    "paste-images": {
      value: "missing",
      source: "https://github.com/benweet/stackedit/issues/1852",
      note: "StackEdit asks for the picture’s web address, or for a Google Photos account, which someone says Google blocks too.",
    },
    math: {
      value: "verified",
      source:
        "https://github.com/benweet/stackedit/blob/6dce2a5e36b755a0c244522b48a06c91a2df0f59/src/extensions/katexExtension.js#L9-L23",
    },
    diagrams: {
      value: "verified",
      source:
        "https://github.com/benweet/stackedit/blob/6dce2a5e36b755a0c244522b48a06c91a2df0f59/src/extensions/mermaidExtension.js",
      note: "StackEdit’s code includes Mermaid diagrams. One person reported a missing box in a sequence diagram.",
    },
    "web-page": {
      value: "verified",
      source:
        "https://github.com/benweet/stackedit/blob/6dce2a5e36b755a0c244522b48a06c91a2df0f59/src/components/menus/ImportExportMenu.vue#L24-L31",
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
        "https://github.com/benweet/stackedit/blob/6dce2a5e36b755a0c244522b48a06c91a2df0f59/src/components/menus/ImportExportMenu.vue#L24-L31",
      note: "StackEdit keeps documents inside your browser. You can save each one as an ordinary file.",
    },
    linux: {
      value: "verified",
      source: "https://stackedit.io/",
      note: "StackEdit opens in a browser, so it works on Mac, Windows and Linux.",
    },
  },
};
