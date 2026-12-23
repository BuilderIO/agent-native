import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const notecraft: AppGuide = {
  id: "notecraft",
  name: "NoteCraft",
  path: "/apps/reviews/notecraft/",
  title: "NoteCraft review: can it replace OneNote?",
  description:
    "NoteCraft suits people who like OneNote’s pages but want their notes on their own computer. Keep OneNote if you write by hand or need notes on your phone.",
  edition:
    "Tested December 2026 · NoteCraft 0.0.42 on a Mac (also runs on Windows and Linux, with an Android test version)",
  choice: "A free, open-source notebook much like OneNote",
  reason:
    "NoteCraft suits people who like OneNote’s pages but want their notes on their own computer. **It opens OneNote notebooks and turns them into ordinary files.**",
  window: {
    src: "/store-preview/guides/onenote/page-notecraft.webp",
    width: 1920,
    height: 1200,
    alt: "NoteCraft with two Hokusai prints, typed notes and “hang higher” written in red pen on one page",
  },
  slides: [
    {
      src: "/store-preview/guides/onenote/checklist-notecraft.webp",
      alt: "NoteCraft with a checklist, Hokusai’s Great Wave and a table of prints",
      caption: "NoteCraft puts checklists, pictures and tables on one page.",
    },
  ],
  originalLead: "/store-preview/guides/onenote/official-onenote.webp",
  verdict: {
    intro:
      "NoteCraft gives you OneNote’s layout on top of ordinary files. If you mostly type, you’ll feel at home right away, and your notes stay in folders you control. It’s also new and unfinished, so don’t keep your only copy in it.",
    good: [
      "**You can type anywhere on the page.** Click an empty spot and start. Each piece of text gets its own box that you can move, and pictures go wherever you like. Notebooks, sections and the ribbon are where a OneNote user would look for them.",
      "**It can bring in years of OneNote notes.** The desktop app opens exported notebooks with their typed notes, slides and pictures, even ones with more than a thousand pictures. A few pictures or files can go missing, and password-protected sections and page dates stay behind. Keep the original.",
      "**One search covers every notebook.** The results stay beside your page while you read, so you don’t lose your place.",
      "**Your notes don’t depend on NoteCraft.** Every page is a folder with its text and pictures inside, and you can read it without the app. Keep your notebooks in Dropbox or iCloud and you can use them on a second computer. There’s no account and nothing to pay.",
    ],
    bad: [
      "**Handwriting is the weak spot.** On a Mac, NoteCraft can’t tell how hard you press. On the marked-up pages we imported, underlines and highlights sat about two lines above their words. It’s fine for an arrow or a word in the margin, but OneNote is safer for whole pages.",
      "**It’s not ready to trust on its own.** Its makers call it an early version and tell you to keep a backup. Trouble installing or starting it came up most in the bug reports we read. Your computer may also warn you about the download, because it isn’t signed with a trusted certificate.",
      "**It’s hard to share or take with you.** Two people can use the same folder, but they have to take turns. There’s no iPhone or iPad app, and the Android one is a test version.",
      "**The browser version keeps nothing.** Your edits last only while the tab is open. The edition in our Store works the same way, so use it to look around and get the desktop app from GitHub for real notes.",
    ],
  },
  headline: "How does NoteCraft feel next to OneNote?",
  body: "Familiar from the first minute. **NoteCraft has notebooks, sections and pages down the side, and a ribbon with pens, tags and checklists.** It opens without an account. Every page is a folder with its text and pictures inside, which you can read without NoteCraft. To keep two computers in step, put your notebook in a folder you already sync, such as Dropbox or iCloud.",
  result: "In NoteCraft, you already know where everything is.",
  snag: "NoteCraft is an early version, and its makers tell you to keep a backup. Get the desktop app from GitHub for real notes. The edition in our Store keeps nothing once you close the tab.",
  comparison: "Features",
  tradeoff:
    "NoteCraft gives you OneNote’s layout in files you own. You give up shared editing, an iPhone or iPad app and dependable handwriting.",
  compatibility: {
    heading: "Can NoteCraft open my OneNote notebooks?",
    body: "Yes. **NoteCraft’s import tool converted all five real notebooks we gave it, and two of them held more than a thousand pictures each.** On both marked-up pages we checked, though, underlines and highlights sat about two lines above their words. A few pictures or files were missing from two of the notebooks. Password-protected sections and page dates don’t come across, and tags survive only in simple sections. To get a notebook out, use OneNote on the web for a personal account, or OneNote for Windows for a work or school one. On a Mac, copy a work notebook’s sections into a personal one first. Keep the original.",
    evidence: {
      label: "What NoteCraft brings in from OneNote",
      href: "https://github.com/AlienTechSoftware/notecraft#readme",
    },
  },
  takeaway:
    "**Switch to NoteCraft if you type more than you draw, want your notes as files on your own computer, and will keep a backup.** Stay with OneNote if you write by hand, share notebooks or need your notes on an iPhone or iPad.",
  feedback:
    "NoteCraft’s Features grade is a C because the edition in our Store loses your notes when you close the tab. Recording sound and locking sections with a password also need the desktop app.\n\nNoteCraft’s public list of bug reports is never scored, because people go there when something breaks.",
  original: "onenote",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "typing-anywhere-in-notecraft",
      heading: "Can I type anywhere on a NoteCraft page?",
      body: "Yes, just as in OneNote. **Click an empty spot in NoteCraft and start typing.** Each piece of text sits in its own box, which you can move, and pictures go wherever you like.",
      images: [
        {
          label: "NoteCraft, a new note in an empty spot",
          src: "/store-preview/guides/onenote/anywhere-notecraft.webp",
          alt: "NoteCraft with a new text box in an empty part of a page of prints",
        },
      ],
      credit: ["A sample exhibition plan with real prints by Hokusai"],
    },
    {
      kind: "images",
      id: "writing-by-hand-in-notecraft",
      heading: "Can I write with a pen in NoteCraft?",
      body: "This is where NoteCraft struggles. It has pens, pencils and highlighters, and what we drew was still there after a restart. **But on a Mac, NoteCraft can’t tell how hard you press.** It can on Windows and some Linux computers. One person on Windows says their palm leaves marks and the button on their pen does nothing. If you write pages by hand, OneNote is the safer choice.",
      images: [
        {
          label: "NoteCraft, a note in red pen",
          src: "/store-preview/guides/onenote/page-notecraft.webp",
          alt: "NoteCraft with “hang higher” and an arrow in red pen beside a print, and the pen tools open above",
        },
      ],
      credit: [
        {
          text: "Pens and pressure in NoteCraft",
          href: "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/how-to/draw-with-a-pen.md",
        },
        " · ",
        {
          text: "The report about palm and pen button trouble",
          href: "https://github.com/AlienTechSoftware/notecraft/issues/901",
        },
      ],
    },
    {
      kind: "images",
      id: "searching-in-notecraft",
      heading: "Can NoteCraft find my notes again?",
      body: "Yes. **One search covers every NoteCraft notebook, and the results stay beside your page while you read.** It found all five pages we were looking for. Its makers say it can also read printed words inside pictures, once you set that up. We haven’t tried that.",
      images: [
        {
          label: "NoteCraft search",
          src: "/store-preview/guides/onenote/search-notecraft.webp",
          alt: "NoteCraft with five search results for “mountain” beside a page",
        },
      ],
      credit: ["A sample notebook of our own"],
    },
  ],
  questions: [
    [
      "Is NoteCraft free?",
      "Yes. It’s open source, with no paid version and no account.",
      "NoteCraft on GitHub",
      "https://github.com/AlienTechSoftware/notecraft",
    ],
    [
      "Can two people edit a NoteCraft notebook together?",
      "Not at the same time. You can share a folder and take turns. OneNote lets several people work in one notebook at once.",
      "How NoteCraft compares, feature by feature",
      "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
    ],
    [
      "Is NoteCraft ready for important notes?",
      "Not on its own. Its makers call it an early version and tell you to keep a backup. Its downloads aren’t signed with a trusted certificate either, so your computer may warn you when you open it.",
      "NoteCraft on what’s missing",
      "https://github.com/AlienTechSoftware/notecraft#status-and-what-is-missing",
    ],
    [
      "Does NoteCraft work with a drawing pen?",
      "Yes, but it senses pressure only on Windows and some Linux computers, not on a Mac.",
      "Drawing with a pen in NoteCraft",
      "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/how-to/draw-with-a-pen.md",
    ],
    [
      "What’s different about NoteCraft in the Agent-Native Store?",
      "The Store edition runs in a tab, and your edits last only while that tab is open. Use it to look around. For notes you want to keep, get the full app from NoteCraft’s GitHub page.",
      "NoteCraft in our Store",
      "https://www.agent-native.com/apps/store/notecraft/",
    ],
  ],
  notes: {
    "open-onenote":
      "NoteCraft’s import tool converted all five real notebooks we gave it, but pen marks sat about two lines too high on both pages we checked.",
    "take-out":
      "OneNote saves notebooks in its own format. The web version does this for personal accounts only, and OneNote for Windows can do it for work and school ones. In NoteCraft, every page is already an ordinary file.",
    "edit-together": "NoteCraft can’t merge two people’s edits.",
    "open-source": "",
    "write-anywhere": "",
    "record-audio": "",
    handwriting: "On a Mac, NoteCraft doesn’t sense how hard you press.",
    history: "OneNote shows older versions of a page in a browser.",
  },
  method: [
    [
      "Compatibility with OneNote isn’t graded. NoteCraft can bring in OneNote notebooks, but it can’t save one that OneNote can open, so there’s no file to send back. Here’s ",
      {
        text: "what NoteCraft can export",
        href: "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/portable-export.md",
      },
      ".",
    ],
    [
      "We used NoteCraft 0.0.42 on a Mac in December 2026 with notes of our own. We also ran its import tool on five course notebooks that students had shared publicly, and opened one of them in NoteCraft. We haven’t signed in to OneNote, so what we say about it comes from Microsoft’s help pages.",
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
};
