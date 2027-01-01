import {
  clipSlide,
  notecraftOffsite,
  notecraftChecklist,
  notecraftSearchFivePages,
} from "../clips";
import { onenotePerformance } from "../onenote-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const notecraft: AppGuide = {
  id: "notecraft",
  name: "NoteCraft",
  path: "/apps/reviews/notecraft/",
  title: "NoteCraft review: can it replace OneNote?",
  description:
    "NoteCraft’s desktop app saves notes in ordinary folders. See what survives a move from OneNote and where pen marks and exports still break.",
  intro:
    "NoteCraft lets you arrange text, pictures and sketches anywhere on a notebook page. Can you **keep a copy you can read outside the app**?",
  edition:
    "Reviewed December 2026 · Mac (also available on Windows and Linux, with an Android test version)",
  choice: "A free, open-source Microsoft OneNote alternative",
  reason:
    "**NoteCraft’s own desktop app turns OneNote notebooks into ordinary files.** Pen marks can sit about two lines too high on imported pages.",
  window: {
    src: "/store-preview/guides/onenote/page-notecraft.webp",
    width: 1920,
    height: 1200,
    alt: "NoteCraft with two Hokusai prints, typed notes and “hang higher” written in red pen on one page",
  },
  slides: [
    {
      src: "/store-preview/guides/onenote/page-notecraft.webp",
      alt: "A handwritten arrow and note beside a Hokusai print in NoteCraft.",
    },
    clipSlide(notecraftChecklist),
    {
      src: "/store-preview/guides/onenote/checklist-notecraft.webp",
      alt: "NoteCraft with a checklist, Hokusai’s Great Wave and a table of prints",
    },
    clipSlide(notecraftOffsite),
  ],
  originalLead: "/store-preview/guides/onenote/official-onenote.webp",
  verdict: {
    intro:
      "**NoteCraft** gives you a free-form notebook in folders on your computer. Keep OneNote for notebooks you edit with other people.",
    good: [
      "**Use NoteCraft’s separate import tool for OneNote notebooks.** It converted every notebook we tried but flagged missing pictures or files in some, so keep the originals.",
      "**You can type anywhere on the page.** Text sits in movable boxes alongside pictures, with notebooks, sections and the ribbon where OneNote users expect them.",
      "**One search covers every notebook.** The results stay beside your page while you read, so you don’t lose your place.",
      "**You can read your notes without NoteCraft.** NoteCraft’s own desktop app saves each page in a folder with its text and pictures. To use a second computer, keep the notebook in a folder you sync through Dropbox or iCloud.",
    ],
    bad: [
      "**Exporting failed in Agent-Native.** The File menu froze, and deleting a page or section brought up a recycle bin error.",
      "**An underline can point to the wrong sentence.** Underlines and highlights can sit about two lines above the words they marked.",
      "**NoteCraft’s makers call it an early version.** Your computer may warn you about the download because it isn’t signed with a trusted certificate.",
      "**It’s hard to share or take with you.** In NoteCraft’s own desktop app, two people can use the same folder, but they have to take turns. There’s no iPhone or iPad app, and the Android one is a test version.",
      "**Keep the original notebook.** NoteCraft’s separate importer converts OneNote sections, but we found no way to send an editable notebook back.",
    ],
  },
  headline: "How does NoteCraft feel next to OneNote?",
  body: "**OneNote users will recognize the sections, pages and movable text boxes.** You can label a picture, move the label later and work without an account.",
  result:
    "On a Mac, colored sections separate the pages. Search results stay beside the open page so you can follow a topic across notebooks.",
  snag: "In Agent-Native, exporting a notebook failed, the File menu froze, and deleting a page or section brought up a recycle bin error. The File menu worked in the newer web version.",
  comparison: "Features",
  tradeoff:
    "**A shared folder works if you take turns.** NoteCraft’s desktop app can’t combine simultaneous edits.\n\n**Stay with OneNote if you share a notebook through OneDrive or write on an iPad.** NoteCraft has no iPhone or iPad app.",
  performance: onenotePerformance.summary,
  compatibility: {
    heading: "Can NoteCraft open my OneNote notebooks?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Importing files didn’t work in NoteCraft in Agent-Native.** The results below are for the separate import tool.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "OneNote notebooks (separate Mac importer)",
          cells: [
            { status: "partial", text: "Converted, check media" },
            "The Mac importer converted every notebook we tried, though it flagged **missing pictures or files** in some. Pen marks can sit about two lines too high.",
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
            {
              status: "missing",
              text: "No way back found",
              source:
                "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/how-to/move-your-notes.md",
            },
            "We found **no way to send an editable notebook back to OneNote**. NoteCraft’s Mac desktop app keeps each page in a local folder.",
          ],
        },
      ],
    },
    body: "**NoteCraft’s separate importer skips password-protected sections and original page dates.**",
    evidence: {
      label: "What NoteCraft brings in from OneNote",
      href: "https://github.com/AlienTechSoftware/notecraft#readme",
    },
  },
  takeaway:
    "**Try NoteCraft’s own desktop app if you mostly type and want local files.** We couldn’t export a notebook from NoteCraft in Agent-Native, so keep the OneNote originals.\n\nNoteCraft skips password-protected sections and page dates, and we found no way to send an editable notebook back.\n\n**Stay with OneNote if you annotate slides or edit together.** An underline that moves by two lines can change the meaning of a note.",
  feedback:
    "NoteCraft gets a C for Features. In Agent-Native, Send Page failed to export our notebook, and the app lacks audio recording and section locks.\n\nWe exclude bug reports from the feedback count because people usually file one when something breaks.",
  original: "onenote",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "typing-anywhere-in-notecraft",
      heading: "Can I put notes beside pictures?",
      body: "**You can move a label without moving the picture.** That leaves room for a caption under one print and a comment beside another.\n\nTyped notes stayed where we put them after a restart.",
      images: [
        {
          label: "NoteCraft, adding a caption below a print",
          src: "/store-preview/guides/onenote/anywhere-notecraft.webp",
          alt: "NoteCraft with a new text box in an empty part of a page of prints",
        },
      ],
    },
    {
      kind: "images",
      id: "writing-by-hand-in-notecraft",
      heading: "Can NoteCraft replace a handwritten notebook?",
      body: "**Use NoteCraft for quick annotations and OneNote for long stretches of handwriting.** Arrows and underlines stayed on the page when we reopened the notebook.\n\nNoteCraft can’t sense pen pressure on a Mac. One person using an earlier Windows release reported that their palm left marks and the pen button did nothing.",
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
      heading: "Can I search across pages without losing my place?",
      body: "**Search results stay beside the open page.** You can move between matches without starting over.\n\nThe version in Agent-Native can’t search text inside pictures because the text-reader files are missing.\n\nIn NoteCraft’s own desktop app with the text reader set up separately, picture search can find words inside an image, though it can miss them when the text is hard to read. A missing result doesn’t rule out a match.",
      images: [
        {
          label: "NoteCraft, five matches for “mountain”",
          src: "/store-preview/guides/onenote/search-notecraft.webp",
          alt: "NoteCraft with five search results for “mountain” beside a page",
        },
        {
          label: "NoteCraft with the text reader set up separately",
          src: "/store-preview/guides/notecraft/notecraft-ocr-search-results.webp?v=f9ac04a2cd",
          alt: "NoteCraft search box with QUERCUS typed, showing the single matching note Bench Scan under Bench Notebook > General with the snippet quercus 1 1",
          width: 412,
          height: 216,
        },
      ],
      clip: notecraftSearchFivePages,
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
      "Where does NoteCraft save my work?",
      "**In Agent-Native, text and pen marks survived a restart but stayed inside the app.** If you wrote in the built-in Welcome notebook, look under Welcome notes.\n\nFor folders you can open and back up yourself, get the desktop app from NoteCraft’s GitHub page.",
      "NoteCraft in Apps & Mods",
      "https://www.agent-native.com/apps/store/notecraft/",
    ],
  ],
  notes: {
    "open-onenote":
      "NoteCraft in Agent-Native couldn’t import files because the file picker never opened. NoteCraft’s separate Mac import tool converted every notebook we tried, though it flagged missing pictures or files in some. Pen marks can sit about two lines too high.",
    "take-out":
      "OneNote’s web export requires a personal OneDrive notebook. NoteCraft’s own desktop app keeps pages in folders, but Send Page failed to export a notebook in Agent-Native.",
    "ink-to-text":
      "Choosing Ink to Text crashed NoteCraft in Agent-Native on a Mac each time we tried it. Saved pen strokes survived, but they didn’t turn into text.",
    "search-pictures":
      "NoteCraft in Agent-Native can’t read text in pictures because the text-reader files are missing.",
    password:
      "NoteCraft skips password-protected OneNote sections during import.",
    "edit-together": "NoteCraft can’t merge two people’s edits.",
    "open-source": "",
    "write-anywhere": "",
    "record-audio": "",
    handwriting: "On a Mac, NoteCraft doesn’t sense how hard you press.",
    history:
      "In Agent-Native, edits survived a restart, but Page Versions listed only the current page, so we couldn’t restore an earlier copy.",
  },
  method: [
    [
      "In a separate test, we checked the text that NoteCraft 0.0.44’s command-line importer extracted on Linux from nine .one sections and one .onepkg notebook package in published test collections. All ten passed. We didn’t send copies back to OneNote.",
    ],
    [
      "In a separate Mac check, the separate importer converted 5 of 5 course notebooks and flagged missing pictures or files in two of five notebooks (two contained more than 1,000 pictures each). We checked pen placement on two pages in one notebook. With the text reader set up separately, NoteCraft 0.0.44 found a word that appeared only in a picture after misreading three earlier versions of the picture. In NoteCraft 0.0.42 in Agent-Native on a Mac, Ink to Text crashed both times.",
    ],
    [
      "NoteCraft 0.0.42 in Agent-Native couldn’t import files on our Macs. The file picker never opened. The File menu froze in NoteCraft 0.0.34 in Agent-Native Desktop 0.2.2099, and Send Page gave an export error; it worked in web version 0.0.42.",
    ],
    [
      "We used university guides and documentation for importing OneNote notebooks.",
    ],
    [
      "On December 26, 2026, we opened a fresh installation of OneNote 16.118.1 for Mac while signed out. The welcome screen offered only “Sign up for free” and “Sign in”.",
    ],
    [
      "The commands to open or create a notebook and add a page were disabled. We stopped there, so we didn’t check saving or reopening notes.",
    ],
    [
      "Homebrew lists a new version of OneNote for Mac in each of the 12 months we checked.",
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
      "We used NoteCraft 0.0.42 on a Mac in December 2026 with notes of our own. We also ran its import tool on five course notebooks that students had shared publicly, and opened one of them in NoteCraft. On December 24, 2026, we tried NoteCraft 0.0.34 in Agent-Native Desktop 0.2.2099 on a Mac. We quit and reopened it, clicked File and tried to export a notebook.",
    ],
  ],
};
