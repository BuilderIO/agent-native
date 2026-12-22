import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const miro: GuideData = {
  slug: "miro",
  grid: {
    apps: ["Miro", "Excalidraw", "Mermaid Live Editor"],
    rows: [
      {
        id: "no-account",
        name: "Draw without an account",
        values: ["missing", "verified", "verified"],
        note: "Miro asks you to sign up before you can draw.",
        sources: [
          "https://miro.com/signup/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [0, 1, 2],
      },
      {
        id: "guests",
        name: "Guests can edit without an account",
        values: ["partial", "verified", "missing"],
        note: "Miro allows this from the Starter plan. On its free plan, visitors can only look. A Mermaid Live Editor link opens a copy instead.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [1],
      },
      {
        id: "together",
        name: "Draw together live",
        values: ["verified", "verified", "missing"],
        note: "In Mermaid Live Editor, two people can’t work in the same diagram.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [1],
      },
      {
        id: "votes",
        name: "Votes and a timer",
        values: ["partial", "missing", "missing"],
        note: "Miro includes both from the Starter plan.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [1, 2],
      },
      {
        id: "templates",
        name: "Ready-made boards",
        values: ["verified", "partial", "partial"],
        note: "Miro lists more than 7,000 templates. Excalidraw has shape libraries, and Mermaid Live Editor has a sample of each diagram type.",
        sources: [
          "https://miro.com/pricing/",
          "https://libraries.excalidraw.com/",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [2],
      },
      {
        id: "sticky-notes",
        name: "Sticky notes",
        values: ["verified", "verified", "missing"],
        note: "Excalidraw has its own sticky note tool. Mermaid Live Editor only draws diagrams.",
        sources: [
          "https://miro.com/online-sticky-notes/",
          "https://plus.excalidraw.com/changelog",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [1, 2],
      },
      {
        id: "freehand",
        name: "Draw freehand",
        values: ["verified", "verified", "missing"],
        note: "Miro and Excalidraw both have a pen.",
        sources: [
          "https://miro.com/whiteboard/",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [1, 2],
      },
      {
        id: "place-shapes",
        name: "Put a shape exactly where you want it",
        values: ["verified", "verified", "partial"],
        note: "In Mermaid Live Editor, you can type a row and column for a box, but you can’t drag it.",
        sources: [
          "https://miro.com/flowchart/",
          "https://github.com/excalidraw/excalidraw",
          "https://mermaid.js.org/syntax/grid-layout.html",
        ],
        tested: [1, 2],
      },
      {
        id: "from-text",
        name: "Turn Mermaid text into a diagram",
        values: ["verified", "verified", "verified"],
        note: "Paste Mermaid text into Miro or Excalidraw and it becomes shapes. Miro includes this on its free plan.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/37794558249234-Create-Mermaid-diagrams",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [1, 2],
      },
      {
        id: "keep-boards",
        name: "Keep a collection of boards",
        values: ["partial", "partial", "partial"],
        note: "Miro’s free plan keeps three boards editable. Free Excalidraw holds one at a time, and Plus adds folders. Mermaid Live Editor has a history in your browser.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [1],
      },
      {
        id: "docs",
        name: "Write documents beside the drawing",
        values: ["verified", "missing", "missing"],
        note: "Miro puts documents on the same board as your diagrams.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [1, 2],
      },
      {
        id: "tasks",
        name: "Track tasks on a board",
        values: ["verified", "missing", "partial"],
        note: "Miro has task boards you can work from. Mermaid Live Editor can draw one from text.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/pricing",
          "https://mermaid.js.org/syntax/kanban.html",
        ],
      },
      {
        id: "connect",
        name: "Connect to other work apps",
        values: ["verified", "partial", "missing"],
        note: "Miro lists more than 250 connections. Excalidraw lists a few, including Notion and Obsidian.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
      },
      {
        id: "comments",
        name: "Comments",
        values: ["verified", "partial", "missing"],
        note: "Excalidraw’s comments need Plus.",
        sources: [
          "https://miro.com/flowchart/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
      },
      {
        id: "present",
        name: "Present step by step",
        values: ["verified", "partial", "missing"],
        note: "Excalidraw’s presentations need Plus. Miro has slides.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
      },
      {
        id: "tables",
        name: "Put a table on the board",
        values: ["verified", "missing", "missing"],
        note: "Excalidraw lists tables on its roadmap. Mermaid Live Editor can draw database tables, but not a plain one.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/roadmap",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
      },
      {
        id: "sharp-export",
        name: "Save a sharp picture",
        values: ["partial", "verified", "verified"],
        note: "Miro’s high-resolution export starts with the Starter plan.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [1, 2],
      },
      {
        id: "ai",
        name: "Ask AI to draw",
        values: ["partial", "partial", "partial"],
        note: "Every free plan has a limit. Miro includes a small trial, Excalidraw allows ten requests a day, and Mermaid Live Editor asks you to make an account.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/pricing",
          "https://mermaid.ai/pricing",
        ],
      },
      {
        id: "offline",
        name: "Work offline",
        values: ["missing", "verified", "partial"],
        note: "Excalidraw opens and draws with no connection once you’ve visited it. Mermaid Live Editor needs its own copy running on your computer. Miro says it has no plans for an offline mode.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017731553-System-requirements",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [1],
      },
      {
        id: "open-source",
        name: "Open source",
        values: ["missing", "verified", "verified"],
        note: "Excalidraw and Mermaid Live Editor both use the MIT license.",
        sources: [
          "https://miro.com/legal/terms-of-service",
          "https://github.com/excalidraw/excalidraw/blob/master/LICENSE",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Miro",
      love: "**One place for everything.** People keep diagrams, retrospectives and early ideas on the same board, and remote teams say it helps everyone take part.",
      miss: "**Finding things again on a big board.** Others mention the price, slow loading and too many features.",
      quotes: [
        {
          text: "It was basically a swiss-army knife type tool which could be applied in so many situations.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49644282",
        },
        {
          text: "I can never find what others have drawn nearly as quickly as I can find test in a 1D document.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=34761577",
        },
        {
          text: "I use Miro at work and it is _awful_ on an unreliable internet connection, like on trains in the UK.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41133845",
        },
      ],
    },
    {
      name: "Excalidraw",
      love: "**Speed and calm.** People open it, sketch the idea and share it without asking anyone to sign up.",
      miss: "**More polish for detailed or formal diagrams** comes up most. Others want an easier way to keep many drawings organized, bold text and better-behaved arrows.",
      quotes: [
        {
          text: "No login required, so I've used it a lot for remote job interviews.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38002948",
        },
        {
          text: "In excalidraw I can be satisfied with good-enough design.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45613203",
        },
        {
          text: "I use excalidraw a lot and it's hard to manage different drawings.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47576371",
        },
        {
          text: "It also looks very unprofessional so if you ever have to write customer-facing diagrams, you have tool fragmentation.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47577014",
        },
      ],
    },
    {
      name: "Mermaid Live Editor",
      love: "**A finished diagram in minutes.** People open the page, type or ask AI for the text, and save the picture.",
      miss: "**Moving a box by hand.** When a flowchart comes out awkwardly, there’s nothing to drag.",
      quotes: [
        {
          text: "honestly I can go on mermaid.live and have a fairly complex flow sketched out in minutes",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/jaime-taco.bsky.social/post/3mezd2hfvbc2u",
        },
        {
          text: "I use Mermaid (live editor) to build my sequence diagrams.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/peccigabriel.bsky.social/post/3lyi7zce7vk2w",
        },
        {
          text: "If only I could drag and drop to reposition nodes in the preview window of the live editor.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/2gd4.me/post/3m6glkb7on22v",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Miro free?",
      "**Yes, with limits.** You can make as many Miro boards as you like, but only the three newest stay editable. Paid plans start at $8 a month per person, billed yearly.",
      "Miro’s prices",
      "https://miro.com/pricing/",
    ],
    [
      "Can I run a workshop without Miro?",
      "**A relaxed brainstorm works well in Excalidraw**, with sticky notes and live cursors. You’d count votes by hand and watch the clock yourself. Mermaid Live Editor suits the write-up afterward, not the session.",
      "What Miro’s plans include for workshops",
      "https://miro.com/pricing/",
    ],
    [
      "Can I move my Miro boards to Excalidraw?",
      "**Not directly.** Neither app lists a way to open a Miro board. Save old Miro boards as PDFs for your records, and redraw the ones you still use. Export before you cancel a paid plan, because free Miro exports are low resolution and carry a watermark.",
      "Excalidraw’s plans for migration tools",
      "https://plus.excalidraw.com/roadmap",
    ],
    [
      "Can I keep my work if I leave later?",
      "**Excalidraw and Mermaid Live Editor both give you files you can keep and edit.** Excalidraw saves its own file and pictures with the drawing inside. Mermaid Live Editor saves pictures and plain text.",
      "Excalidraw’s file format",
      "https://github.com/excalidraw/excalidraw",
    ],
    [
      "Which one works offline or on a private server?",
      "**Excalidraw works offline once you’ve opened it in that browser.** Excalidraw and Mermaid Live Editor can both run on your own server, though Excalidraw’s shared boards take extra setup. Miro says it has no plans for an offline mode.",
      "Running Excalidraw on your own server",
      "https://plus.excalidraw.com/docs/self-hosting/excalidraw-open-source-selfhosting",
    ],
    [
      "What does Miro’s new owner change?",
      "**Miro cut many jobs in December 2026, and says nothing changes for customers.** Bending Spoons, the company behind Evernote and WeTransfer, completed its purchase in October. We found no announced price change.",
      "Miro’s note about the job cuts",
      "https://miro.com/blog/important-update-miro-team/",
    ],
    [
      "Who should switch, and who should stay with Miro?",
      "**Switch to Excalidraw if you mostly sketch and explain things in small groups**, and to Mermaid Live Editor if your diagrams live next to documents or code. You can use both, because Excalidraw opens Mermaid text. **Stay with Miro if you run workshops** or keep boards a whole team lives in. Its votes, templates and connections to other apps have no free match here.",
      "Everything in Miro’s plans",
      "https://miro.com/pricing/",
    ],
  ],
  takeaway:
    "**Switch to Excalidraw** if you mostly sketch, explain and brainstorm in small groups.\n\n**Switch to Mermaid Live Editor** if your diagrams belong next to code or documents and change often.\n\n**Use both** if you think out loud first and write it down later. Excalidraw can open Mermaid’s text.\n\n**Stay with Miro** if you run workshops, invite many guests, or keep long-lived boards that a whole team relies on. Its votes, templates and connections to other tools have no free match here.",
};
