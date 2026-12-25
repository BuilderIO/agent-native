import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const notecraft: AppGuide = {
  id: "notecraft",
  name: "NoteCraft",
  path: "/apps/reviews/notecraft/",
  title: "NoteCraft review: can it replace OneNote?",
  description:
    "NoteCraft’s own desktop app suits people who like OneNote’s pages but want files they can keep on their computer. Keep OneNote if you share notebooks or rely on handwriting.",
  intro:
    "If you underline a sentence in OneNote, will the line still be under the right words in NoteCraft? We opened a converted notebook on a Mac to find out.",
  edition:
    "Tested December 2026 · NoteCraft 0.0.42 on a Mac (also runs on Windows and Linux, with an Android test version)",
  choice: "A free, open-source notebook much like OneNote",
  reason:
    "**NoteCraft’s own desktop app turns OneNote notebooks into ordinary files.** Keep the originals, especially if you write by hand.",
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
    },
  ],
  originalLead: "/store-preview/guides/onenote/official-onenote.webp",
  verdict: {
    intro:
      "NoteCraft’s own Mac app mirrors OneNote’s notebook-and-page layout while saving each page in ordinary folders you control. The Agent-Native version keeps your notes inside the app instead, not as files you can open, and NoteCraft has no iPhone or iPad app. Two people can’t edit a notebook at the same time.",
    good: [
      "**You can bring in old notebooks.** On a Mac, NoteCraft’s import tool converted all five OneNote notebooks we tried. The tool reported missing pictures or files in two notebooks, so keep the originals and check the pages that matter to you.",
      "**You can type anywhere on the page.** Click an empty spot and start. Each piece of text gets its own box that you can move, and pictures go wherever you like. Notebooks, sections and the ribbon are where a OneNote user would look for them.",
      "**One search covers every notebook.** The results stay beside your page while you read, so you don’t lose your place.",
      "**You can read your notes without NoteCraft.** NoteCraft’s own desktop app saves each page in a folder with its text and pictures. To use a second computer, keep the notebook in a folder you sync through Dropbox or iCloud.",
    ],
    bad: [
      "**Handwriting can shift.** In the notebook we opened in the Mac app, underlines and highlights sat about two lines above their words on both pages we checked. Keep OneNote if you annotate slides.",
      "**Keep a backup.** The makers call NoteCraft an early version. Your computer may warn you about the download because it isn’t signed with a trusted certificate.",
      "**It’s hard to share or take with you.** In NoteCraft’s own desktop app, two people can use the same folder, but they have to take turns. There’s no iPhone or iPad app, and the Android one is a test version.",
      "**Sending a notebook back is a problem.** We found a way to import OneNote sections, but no way to send an editable notebook back.",
    ],
  },
  headline: "How does NoteCraft feel next to OneNote?",
  body: "**NoteCraft puts notebooks, sections and pages down the side, with pens, tags and checklists in the ribbon.** On a Mac, click beside a picture to add a label, then drag the label wherever it fits. You can start without a NoteCraft account.",
  result:
    "NoteCraft’s own Mac app keeps each page in a folder with its pictures.",
  snag: "In the Agent-Native version, clicking File stops the app, and anything you type after that is lost. You also can’t export a notebook, so keep a second copy of anything important. In our tests with NoteCraft 0.0.34 in Agent-Native Desktop 0.2.2099, deleting a notebook worked, while deleting a page or section gave a recycle bin error.",
  comparison: "Features",
  tradeoff:
    "NoteCraft’s own Mac app gives you OneNote’s layout in files you control. NoteCraft can’t merge simultaneous edits and has no iPhone or iPad app.",
  compatibility: {
    heading: "Can NoteCraft open my OneNote notebooks?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Check the pages that matter to you, especially pictures and handwriting, before you rely on an imported notebook.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "OneNote notebooks",
          cells: [
            { status: "partial", text: "5 of 5 converted" },
            "In our Mac test, two held over a thousand pictures each and the import tool reported missing pictures or files in two. Pen marks sat about two lines above their words on both pages we checked in the Mac app.",
          ],
        },
        {
          app: "Password-protected sections & page dates",
          cells: [
            { status: "missing", text: "Skipped" },
            "Neither password-protected sections nor original page dates come across on import.",
          ],
        },
        {
          app: "Sending an editable notebook back",
          cells: [
            { status: "unknown", text: "None found" },
            "We found no way to send an editable notebook back to OneNote. NoteCraft’s Mac desktop app keeps each page in a local folder.",
          ],
        },
      ],
    },
    body: "Keep a copy in OneNote, especially if you annotate by hand, use password-protected sections or need the original page dates.",
    evidence: {
      label: "What NoteCraft brings in from OneNote",
      href: "https://github.com/AlienTechSoftware/notecraft#readme",
    },
  },
  takeaway:
    "**Try NoteCraft’s own desktop app if you mostly type and want your notes in local files.** Keep OneNote if you annotate slides or share notebooks with other people.",
  feedback:
    "NoteCraft gets a C for Features. In the edition we offer, clicking File stops the app and Send Page can’t export, so we couldn’t get a notebook out. That edition also lacks audio recording and section locks.\n\nNoteCraft’s public list of bug reports is never scored, because people go there when something breaks.",
  original: "onenote",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "typing-anywhere-in-notecraft",
      heading: "Can I type anywhere on a NoteCraft page?",
      body: "Yes. **Click an empty spot in NoteCraft and start typing.** Each piece of text sits in its own box, which you can move, and pictures go wherever you like. In our test of the Agent-Native version (0.0.34 web edition), typed notes stayed saved across restarts, though clicking File stopped the app. We could paste a sentence and then type. When we typed a word first and then pasted, the app stopped responding both times.",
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
      body: "You can draw an arrow or underline a word. In NoteCraft’s own Mac app, our pen marks were still there after a restart. **NoteCraft can’t sense pen pressure on a Mac.** One person using an earlier Windows version reported that their palm left marks and the pen button did nothing.",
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
      body: "Yes. **Results stay beside your page while you read.** On a Mac, searching for “mountain” found all five pages that mentioned it. NoteCraft’s makers say it can also read printed words in Latin letters inside pictures after setup. We haven’t tried that.",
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
      "Not at the same time. In NoteCraft’s own desktop app, you can share a folder and take turns. In OneNote you can share a notebook through OneDrive.",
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
      "What’s different about the Agent-Native version of NoteCraft?",
      "In our Mac tests with Agent-Native Desktop 0.2.2099, NoteCraft kept text and pen lines between restarts, inside the app rather than as folders you can open. **Don’t click File there:** it stopped the app every time we tried, and anything typed afterward is lost. If you type in the built-in Welcome notebook, look for your text under Welcome notes the next time you start. If you want your notes as files you can open, get the full app from NoteCraft’s GitHub page.",
      "NoteCraft in Apps & Mods",
      "https://www.agent-native.com/apps/store/notecraft/",
    ],
  ],
  notes: {
    "open-onenote":
      "On a Mac, NoteCraft’s import tool converted all five notebooks. Pen marks sat about two lines too high on both pages we checked in the Mac app.",
    "take-out":
      "OneNote’s web export works only for notebooks in a personal OneDrive. NoteCraft’s own desktop app already keeps each page in a folder. In Agent-Native, clicking File stopped the app in our tests, and exporting from Send Page gave an error.",
    "ink-to-text":
      "NoteCraft’s text reader needs setup and is designed for print. We haven’t tried it on handwriting.",
    "search-pictures":
      "NoteCraft’s makers say it can find printed words in Latin letters after you set up its text reader. We haven’t tried it.",
    password:
      "NoteCraft skips password-protected OneNote sections during import.",
    "edit-together": "NoteCraft can’t merge two people’s edits.",
    "open-source": "",
    "write-anywhere": "",
    "record-audio": "",
    handwriting: "On a Mac, NoteCraft doesn’t sense how hard you press.",
    history: "",
  },
  method: [
    [
      "We removed OneNote’s Features grade because we couldn’t confirm 13 features, including audio recording and password protection.",
    ],
    [
      "We couldn’t verify a full year of dated releases for OneNote, so we removed its Development grade.",
    ],
    [
      "For other file formats, see ",
      {
        text: "what NoteCraft can export",
        href: "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/portable-export.md",
      },
      ".",
    ],
    [
      "We used NoteCraft 0.0.42 on a Mac in December 2026 with notes of our own. We also ran its import tool on five course notebooks that students had shared publicly, and opened one of them in NoteCraft. On December 24, 2026, we tried NoteCraft 0.0.34 in Agent-Native Desktop 0.2.2099 on a Mac. We quit and reopened it, clicked File and tried to export a notebook. In a browser running without a visible window, web version 0.0.42 froze every time we typed and then pasted, but its File menu worked again. We haven’t signed in to OneNote, so what we say about it comes from Microsoft’s help pages.",
    ],
  ],
  credits: [
    {
      text: "The exhibition is a sample plan. The prints are real works by Katsushika Hokusai.",
    },
    {
      text: "Prints: The Met’s Open Access collection",
      href: "https://www.metmuseum.org/art/collection/search/45434",
    },
  ],
};
