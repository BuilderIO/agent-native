import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const onenoteAlternatives: AlternativesGuide = {
  slug: "onenote",
  credits: [
    {
      text: "AFFiNE board and page pictures: The launch plan is made up, and the catalogue plan including the suppliers and prices is made up.",
    },
  ],
  lead: "OneNote keeps typed notes and pen marks side by side. When you move a notebook to **NoteCraft** or **AFFiNE**, will the underlines still sit beneath the right words?",
  overview:
    "NoteCraft’s own desktop app puts a OneNote-style notebook over ordinary folders, so your pages stay readable without it. Pen marks can shift in the move, and we found no way back to an editable OneNote notebook. AFFiNE is a fresh start rather than a move: writing and whiteboard on one page, with no notebook structure to carry over. Either way, the originals stay in OneNote until a moved page checks out.",
  original: {
    intro:
      "Microsoft OneNote organizes notes into notebooks, sections and pages. The web app is free with a Microsoft account.",
    slides: [
      {
        src: "/store-preview/guides/onenote/official-onenote.webp",
        alt: "OneNote for Mac with handwritten notes around a hummingbird diagram",
        source:
          "https://support.microsoft.com/en-us/onenote/media/on16-onenote2016-mac-screenshot.png",
      },
    ],
    review: {
      intro:
        "OneNote feels like a ring binder with no lines on the paper: notebooks, sections and pages, saved as you work and synced across devices.",
      good: [
        "**You can share a whole notebook.** Keep a project in OneDrive and give your team access to the same pages.",
        "**Handwriting and typing share the page.** You can sketch a diagram beside your notes or circle a detail by hand.",
        "**You can keep a notebook for years.** One person has used the same one for 20 years and says it stays in step across computers and phones.",
      ],
      bad: [
        "**Getting a whole notebook out takes some work.** The website only exports notebooks kept in a personal OneDrive, not ones in a work or school account.",
        "**It’s easy to lose track of a page.** One person kept trying OneNote and found it hard to stay organized.",
      ],
      quotes: [
        {
          kind: "bad",
          text: "I've never gotten OneNote to work for me. I can't get organized within it. It seems to always turn into a mess, and I've tried many times",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=41001980",
        },
        {
          kind: "bad",
          text: "I used OneNote for some time but I realized there is a lock-in because it saves its notes in its proprietary format.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40956193",
        },
        {
          kind: "good",
          text: "My life is in there - 20 years worth of todos, lists, thoughts, ideas, etc.. always evolving, perfectly synchronized across computers and mobile",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=46236948",
        },
      ],
      questions: [
        {
          q: "How can I share one page without sharing the notebook?",
          a: "Send a PDF copy of the page. A link to a page only reaches people who already have access to the notebook, so it does not share a page outside the team.",
          sources: [
            [
              "Save a OneNote page as a PDF on Mac",
              "https://support.microsoft.com/en-us/onenote/onenote-for-mac-help-and-learning/export-notes-as-a-pdf-file-in-onenote-for-mac",
            ],
            [
              "Sharing a OneNote notebook",
              "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/how-to-share-a-onenote-notebook",
            ],
          ],
        },
        {
          q: "If I export a OneNote notebook, can I open it again later?",
          a: "Yes, on Windows. Unzip the download, then open the OneNote Table of Contents file in OneNote. NoteCraft’s desktop app can also convert OneNote section files and notebook packages.",
          sources: [
            [
              "Microsoft’s help page",
              "https://support.microsoft.com/en-us/office/export-and-import-onenote-notebooks-a4b60da5-8f33-464e-b1ba-b95ce540f309",
            ],
            [
              "NoteCraft’s guide to moving notes",
              "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/how-to/move-your-notes.md",
            ],
          ],
        },
        {
          q: "Why did OneNote make two copies of a page?",
          a: "Two people may have changed the same paragraph at once. Compare the pages and copy any missing text into the one you want to keep before deleting the other.",
          sources: [
            [
              "Microsoft’s help page",
              "https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/fix-issues-when-you-can-t-sync-onenote",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    notecraft: {
      intro:
        "NoteCraft’s own desktop app puts a familiar OneNote layout over ordinary folders on your computer.",
      slides: [
        {
          src: "/store-preview/guides/onenote/page-notecraft.webp",
          alt: "NoteCraft with two Hokusai prints, typed notes and “hang higher” written in red pen on one page",
        },
        {
          src: "/store-preview/guides/onenote/anywhere-notecraft.webp",
          alt: "NoteCraft with a new text box in an empty part of a page of prints",
        },
        {
          src: "/store-preview/guides/onenote/checklist-notecraft.webp",
          alt: "NoteCraft with a checklist, Hokusai’s Great Wave and a table of prints",
        },
        {
          src: "/store-preview/guides/onenote/search-notecraft.webp",
          alt: "NoteCraft with five search results for “mountain” beside a page",
        },
      ],
      review: {
        intro:
          "On a Mac, NoteCraft opens with a ribbon, colored sections and a page you can click anywhere to type. **In Agent-Native Desktop, NoteCraft keeps your notes on your Mac between starts.** They stay inside the app, not in files you can open.",
        good: [
          "**You can bring in old notebooks.** On a Mac, NoteCraft’s import tool converted all five OneNote notebooks we tried. The tool reported missing pictures or files in two notebooks, so check the pages you rely on.",
          "**You can read your notes without NoteCraft.** NoteCraft’s own desktop app saves each page in a folder with its text and pictures.",
          "**You choose where to keep each notebook.** In NoteCraft’s own desktop app, you can keep the folder on one computer or sync it through Dropbox or iCloud. You don’t need a NoteCraft account.",
        ],
        bad: [
          "**Handwriting can land in the wrong place.** In the notebook we opened in the Mac app, underlines and highlights sat about two lines above their words on both pages we checked.",
          "**The File menu stopped working in one version.** In our Desktop test with NoteCraft 0.0.34, opening File stopped the app from responding. The menu worked in web version 0.0.42. We couldn’t export a notebook from that Desktop version either. NoteCraft’s own desktop app saves pages as files.",
          "**Keep a backup.** NoteCraft’s makers call it an early version. If you share a notebook, take turns editing because NoteCraft can’t merge changes.",
          "**Keep the OneNote originals.** We found a way to import OneNote sections, but no way to send an editable notebook back.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "I've finally found an alternative to OneNote. Unfortunately, I can't really use it yet because the touch and pen support isn't working properly",
            source: "GitHub, 2026",
            url: "https://github.com/AlienTechSoftware/notecraft/issues/901",
          },
          {
            kind: "good",
            text: "I am loving notecraft and all the development and enhacements made over one note so far.",
            source: "GitHub, 2026",
            url: "https://github.com/AlienTechSoftware/notecraft/issues/314",
          },
          {
            kind: "bad",
            text: "Pages can have replicated titles, and the page content is that of a page previous.",
            source: "GitHub, 2026",
            url: "https://github.com/AlienTechSoftware/notecraft/issues/416",
          },
          {
            kind: "bad",
            text: "OneNote allows Left/Center/Right/Justification, I use it and I miss it here.",
            source: "GitHub, 2026",
            url: "https://github.com/AlienTechSoftware/notecraft/issues/934",
          },
        ],
        questions: [
          {
            q: "Does everything come across from OneNote to NoteCraft?",
            a: "No. NoteCraft’s own desktop app skips password-protected sections and page dates. Tags can disappear in sections with pictures, files or handwriting. Read the import messages and compare the pages you need with the originals.",
            sources: [
              [
                "NoteCraft’s documentation",
                "https://github.com/AlienTechSoftware/notecraft#status-and-what-is-missing",
              ],
            ],
          },
          {
            q: "Can I take handwritten notes in NoteCraft?",
            a: "You can draw an arrow or write in the margin. On a Mac, NoteCraft can’t sense how hard you press. One person using an earlier Windows version reported that their palm left marks as they wrote.",
            sources: [
              [
                "NoteCraft’s documentation",
                "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/how-to/draw-with-a-pen.md",
              ],
              [
                "A NoteCraft bug report",
                "https://github.com/AlienTechSoftware/notecraft/issues/901",
              ],
            ],
          },
          {
            q: "Can I share a NoteCraft notebook with someone?",
            a: "Yes, in NoteCraft’s own desktop app, if you take turns. Put the notebook in a shared folder and either of you can open it. NoteCraft can’t merge changes when you both edit the same page.",
            sources: [
              [
                "NoteCraft’s documentation",
                "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/feature-parity.md",
              ],
            ],
          },
        ],
      },
    },
    affine: {
      intro:
        "AFFiNE is a free workspace where a page can turn into a whiteboard and back again.",
      slides: [
        {
          src: "/store-preview/guides/tldraw/board-affine.webp",
          width: 1920,
          height: 959,
          alt: "A board called Spring launch plan in AFFiNE, with three colored notes, a checklist, a photo of an old bus and three boxes joined by arrows",
          caption: "The launch plan is made up.",
          credit: {
            text: "Photo: Pablo Garcia Saldaña, CC0",
            href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
          },
        },
        {
          src: "/store-preview/guides/notion/page-affine.webp",
          width: 1300,
          height: 959,
          alt: "A page called Spring catalogue plan in AFFiNE, with a checklist, a small price table and a photo of an old bus",
          caption:
            "We made up this catalogue plan, including the suppliers and prices.",
          credit: {
            text: "Photo: Pablo Garcia Saldaña, CC0",
            href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
          },
        },
      ],
      review: {
        intro:
          "AFFiNE combines documents and a whiteboard. Use a page for the details and the board to sketch how they fit together.",
        good: [
          "**You get the open canvas without the clutter.** Keep the page as a clean document, and switch to the board only when you want to sketch or spread things out.",
          "**You can work without an account.** The desktop app keeps a workspace on your computer.",
          "**Keep details together.** You can put a checklist and a table on the same page.",
        ],
        bad: [
          "**Keep the original notebook.** AFFiNE’s desktop app lists OneNote import as experimental. Try it with a copy.",
          "**Your notebook tabs don’t have a match.** There are no notebooks split into colored sections. You’d rebuild that order with folders, tags and links.",
        ],
        questions: [
          {
            q: "Can I write by hand in AFFiNE?",
            a: "You can draw on the whiteboard. If you write between lines of typed notes, OneNote is the closer fit.",
            sources: [
              ["AFFiNE’s download page", "https://affine.pro/download"],
            ],
          },
          {
            q: "Will my AFFiNE notes sync for free?",
            a: "Yes, once you make an account. The free plan gives you 10 GB, with a limit of 10 MB per file. A phone, a tablet and a computer fill all three device slots.",
            sources: [["AFFiNE’s pricing", "https://affine.pro/pricing"]],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you move a OneNote notebook to NoteCraft or AFFiNE?",
    table: {
      takeaway:
        "Move a copy, and keep the OneNote original until you have compared it page by page.",
      columns: ["OneNote notebook", "Back to OneNote", "What to expect"],
      rows: [
        {
          app: "NoteCraft",
          cells: [
            { status: "partial", text: "5 of 5 converted in our test" },
            { status: "missing", text: "No editable return found" },
            "The import reported missing pictures or files in two notebooks. In the one we opened, underlines and highlights sat about two lines above their words on both pages we checked.",
          ],
        },
        {
          app: "AFFiNE",
          cells: [
            { status: "unknown", text: "Import listed as experimental" },
            { status: "unknown", text: "Not tried" },
            "AFFiNE has no notebooks split into sections. Try it with a copy, and expect to rebuild the order with folders, tags and links.",
          ],
        },
      ],
      caption:
        "We found a way to import OneNote sections into NoteCraft, but no way to send an editable notebook back.",
    },
    body: "**Read NoteCraft’s import messages** and compare the pages you need with the originals.",
    evidence: {
      label: "NoteCraft’s guide to moving notes",
      href: "https://github.com/AlienTechSoftware/notecraft/blob/main/docs/how-to/move-your-notes.md",
    },
  },
  outside: [
    {
      id: "affine",
      name: "AFFiNE",
      icon: "affine.png",
      href: "https://affine.pro",
      action: "Visit AFFiNE",
    },
  ],
};
