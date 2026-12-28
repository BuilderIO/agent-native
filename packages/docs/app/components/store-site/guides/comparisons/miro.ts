import { miroTrial } from "../miro-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const miro: GuideData = {
  slug: "miro",
  trial: miroTrial,
  grid: {
    apps: ["Miro", "Excalidraw", "Mermaid Live Editor"],
    rows: [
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
        tested: [1],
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
        id: "guests",
        name: "Guests can edit without an account",
        values: ["partial", "verified", "missing"],
        note: "Miro allows this from the Starter plan. On its free plan, visitors can only look. A Mermaid Live Editor link opens a copy instead.",
        sources: [
          "https://miro.com/pricing/",
          "https://github.com/excalidraw/excalidraw/blob/master/excalidraw-app/collab/Collab.tsx#L605-L668",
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
        tested: [2],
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
      },
      {
        id: "present",
        name: "Present step by step",
        values: ["verified", "partial", "missing"],
        note: "Excalidraw’s presentations need Plus. In the Agent-Native version, the Present frames mod lets you step through frames. Miro has slides.",
        sources: [
          "https://miro.com/pricing/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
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
        id: "tables",
        name: "Put a table on the board",
        values: ["verified", "mod", "missing"],
        note: "In the Agent-Native version of Excalidraw, the Paste table mod turns copied spreadsheet cells into an editable table. Mermaid Live Editor can draw database tables, but not a plain one.",
        sources: [
          "https://miro.com/pricing/",
          "https://www.agent-native.com/apps/mods/excalidraw-paste-table/",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        mod: "Paste table",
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
        id: "from-text",
        name: "Turn Mermaid text into a diagram",
        values: ["verified", "verified", "verified"],
        note: "All three can turn Mermaid text into a diagram. Miro and Excalidraw draw shapes you can move.",
        sources: [
          "https://miro.com/mermaid-diagram/",
          "https://github.com/excalidraw/excalidraw",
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
        note: "Miro says it isn’t planning an offline mode. Excalidraw’s makers say its web app works offline. Mermaid Live Editor needs its own copy running on your computer.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017731553-System-requirements",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
      },
      {
        id: "no-account",
        name: "Draw without an account",
        values: ["partial", "verified", "verified"],
        note: "Miro’s separate, simpler Web whiteboard needs no account. Its boards lock after 24 hours, and you sign up to keep editing. It doesn’t support Safari.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017557699-Web-whiteboard",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        tested: [1, 2],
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
  gridIntro:
    "**Miro has the widest range of workshop tools.** Excalidraw suits sketching together, while Mermaid keeps diagrams editable as text.",
  feedback: [
    {
      name: "Miro",
      love: "**One place for everything.** Teams use Miro for diagrams, retrospectives and sharing early ideas. People say it helps everyone take part.",
      miss: "**Finding things again on a big board can be hard.** One person disliked the pricing, one waited 15 seconds for a blank board and two felt Miro had too many features.",
      quotes: [
        {
          emphasis: "a swiss-army knife type tool",
          text: "It was basically a swiss-army knife type tool which could be applied in so many situations.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49644282",
        },
        {
          emphasis: "buggier and less intuitive",
          text: "I hate to say it, but after a long time away from #Miro using #Figjam I find Miro buggier and less intuitive",
          source: "Mastodon, 2026-10-16",
          href: "https://mastodon.social/@edeverett/117450725855461547",
        },
        {
          emphasis: "_awful_ on an unreliable internet connection",
          text: "I use Miro at work and it is _awful_ on an unreliable internet connection, like on trains in the UK.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41133845",
        },
      ],
    },
    {
      name: "Excalidraw",
      love: "**Speed and calm.** People open it, sketch the idea and share it without asking anyone to sign up.",
      miss: "**One person wants a more polished look for clients.** Others want an easier way to organize their drawings, bold text and better-behaved arrows.",
      quotes: [
        {
          emphasis: "No login required",
          text: "No login required, so I've used it a lot for remote job interviews.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38002948",
        },
        {
          emphasis: "satisfied with good-enough design",
          text: "In excalidraw I can be satisfied with good-enough design.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45613203",
        },
        {
          emphasis: "hard to manage different drawings",
          text: "I use excalidraw a lot and it's hard to manage different drawings.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47576371",
        },
        {
          emphasis: "looks very unprofessional",
          text: "It also looks very unprofessional so if you ever have to write customer-facing diagrams, you have tool fragmentation.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47577014",
        },
      ],
    },
    {
      name: "Mermaid Live Editor",
      takeaway:
        "**Edit the text and the diagram updates.** Save the text as well as the picture.",
    },
  ],
  questions: [
    [
      "Is Miro free?",
      "Yes, the free plan lets you edit three boards.",
      "Miro’s prices",
      "https://miro.com/pricing/?country=US",
    ],
    [
      "Can I run a workshop without Miro?",
      "**You can brainstorm together in Excalidraw.** Its documentation lists sticky notes and says people can draw together on the same canvas. You’d count votes by hand and watch the clock yourself. Mermaid Live Editor suits the write-up afterward, not the session.",
      "What Miro’s plans include for workshops",
      "https://miro.com/pricing/",
    ],
    [
      "Can I move my Miro boards to Excalidraw?",
      "**Not directly.** Neither app lists a way to open a Miro board. Save old Miro boards as PDFs for your records, and redraw the ones you still use.",
      "Excalidraw’s plans for migration tools",
      "https://plus.excalidraw.com/roadmap",
    ],
    [
      "Can I keep my work if I leave later?",
      "**Keep the text or drawing file alongside the picture.** Excalidraw’s PNG menu offers a switch to include the drawing data. In Mermaid Live Editor, save a PNG or SVG and keep a copy of the text so you can edit the diagram later.",
      "Excalidraw’s file format",
      "https://github.com/excalidraw/excalidraw",
    ],
    [
      "Which editors can I run on my own server?",
      "**You can run Excalidraw and Mermaid Live Editor on your own server.** Shared boards in Excalidraw take extra setup.",
      "Running Excalidraw on your own server",
      "https://plus.excalidraw.com/docs/self-hosting/excalidraw-open-source-selfhosting",
    ],
    [
      "Who owns Miro?",
      "Bending Spoons bought Miro on October 26, 2026.",
      "Bending Spoons’ acquisition announcement",
      "https://investors.bendingspoons.com/newsroom/bending-spoons-completes-the-acquisition-of-miro",
    ],
    [
      "What about tldraw as a Miro alternative?",
      "**tldraw is another free whiteboard**, with multiple pages in one drawing and a desktop app, though we haven’t tested it against Miro here.",
      "Our tldraw alternatives guide",
      "/apps/alternatives/tldraw/",
    ],
    [
      "Who should switch, and who should stay with Miro?",
      "**Switch to Excalidraw if you mostly sketch and explain things in small groups**, and to Mermaid Live Editor if your diagrams live next to documents or code. You can use both, because Excalidraw opens Mermaid text. **Stay with Miro if you run workshops** or keep boards a whole team lives in. Its votes, templates and connections to other apps have no free match here.",
      "Everything in Miro’s plans",
      "https://miro.com/pricing/",
    ],
  ],
  takeaway:
    "Switch to Excalidraw if you mostly sketch, explain and brainstorm in small groups. Guests can sketch together for free.\n\nSwitch to Mermaid Live Editor if your diagrams belong next to code or documents and change often.\n\nIf you already have a Mermaid flowchart, paste its text into Excalidraw so the group can rearrange the boxes together. Keep the original text because changes to the drawing won’t update it.\n\n**Stay with Miro if you run workshops**, invite many guests, or keep long-lived boards that a whole team relies on. Starter and higher plans include a timer and voting.\n\nThe free alternatives here don’t match Miro’s combination of workshop tools, templates and connections to other apps.",
  method:
    "For the Miro picture, we made a sample board and hid the avatar, promotion, AI prompt and meeting controls with CSS. Miro had updates in at least 11 of the 12 months. Homebrew records version 0.11.134 on March 1, 2026. We couldn’t verify January, but either way the grade is A.\n\nWe used the free web versions of Excalidraw and Mermaid Live Editor. We checked Miro’s features from its own pages. For moving and zooming, we used Miro’s public flowchart preview.",
};
