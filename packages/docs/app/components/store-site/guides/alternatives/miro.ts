import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const miroAlternatives: AlternativesGuide = {
  slug: "miro",
  lead: "What do you really use Miro for? If the answer is sketching an idea with a few people, a free app can take over today. If you run workshops with votes, a timer and ready-made boards, Miro is still hard to replace.",
  overview:
    "Excalidraw is an open page you draw on together. Mermaid Live Editor suits a different habit: you type a few lines and it draws the diagram for you. **Neither one replaces Miro’s workshop tools**, and that’s the main thing to weigh.",
  original: {
    intro:
      "Miro is a shared whiteboard with nearly everything a workshop needs, from sticky notes to votes.",
    unique:
      "Miro **runs the whole workshop**. Votes, a timer and thousands of ready-made boards sit next to your notes and diagrams.",
    good: "One Miro board can hold **the whole project**: notes, diagrams, tables, slides and tasks. Miro also connects to tools such as Slack and Google.",
    bad: "Miro’s free plan keeps only **your three newest boards editable**. Voting, timers and letting guests edit without an account need a paid plan, from $8 a month per person paid yearly. Miro was bought by Bending Spoons in October 2026 and cut many jobs in December. It says nothing changes for customers, but check your price at renewal.",
    slides: [
      {
        src: "/store-preview/guides/miro-alternatives/sticky-notes-miro.webp",
        alt: "Miro with rows of colored sticky notes and three named cursors",
        caption:
          "Miro shows who is moving which note. Miro’s own illustration.",
        source: "https://miro.com/brainstorming/",
        width: 1600,
        height: 1200,
      },
      {
        src: "/store-preview/guides/miro-alternatives/flowchart-miro.webp",
        alt: "An order flowchart in Miro with purple, blue and yellow shapes",
        caption:
          "Miro’s flowchart shapes look finished from the start. Miro’s own illustration.",
        source: "https://miro.com/flowchart/",
        width: 1600,
        height: 1200,
      },
      {
        src: "/store-preview/guides/miro-alternatives/templates-miro.webp",
        alt: "Miro’s template window open on the ideation and brainstorming section",
        caption:
          "Miro’s templates give a workshop a starting point. Miro’s own illustration.",
        source: "https://miro.com/whiteboard/",
        width: 1600,
        height: 1200,
      },
      {
        src: "/store-preview/guides/miro-alternatives/vote-timer-miro.webp",
        alt: "Miro with a timer counting down above colored sticky notes that people are voting on",
        caption: "Miro runs a vote against the clock. Miro’s own illustration.",
        source: "https://miro.com/whiteboard/",
        width: 792,
        height: 528,
      },
    ],
  },
  apps: {
    excalidraw: {
      intro:
        "Excalidraw is a free whiteboard that makes every drawing look sketched by hand.",
      unique:
        "Excalidraw’s **sketchy look tells people an idea is still open to change**. Nobody mistakes the drawing for a final plan.",
      good: "Send a link and **anyone can draw with you**, with no account and no limit on how many people join. Arrows stay attached when you move a box, and there are few enough tools to learn in one sitting. You can keep drawing offline, too.",
      bad: "Free Excalidraw holds **one board at a time**, in your browser, and clearing your browser can erase it. Save each drawing as a file. Folders, comments and presentations need Plus, from $6 a month per person paid yearly. Excalidraw has no voting or timer, and the sketchy look isn’t right for every customer.",
      slides: [
        {
          src: "/store-preview/guides/miro-alternatives/board-excalidraw.webp",
          alt: "A late flight plan in Excalidraw, with colored rows for operations, crew and passengers",
          caption: "Excalidraw gives nearly the whole window to your drawing.",
        },
        {
          src: "/store-preview/guides/miro-alternatives/together-excalidraw.webp",
          alt: "The same plan in Excalidraw with a colleague’s named cursor beside a new sticky note",
          caption: "Two people on one Excalidraw board, with no account.",
        },
        {
          src: "/store-preview/guides/miro-alternatives/mermaid-import-excalidraw.webp",
          alt: "Ten lines of text on the left and the Excalidraw flowchart they make on the right",
          caption: "Excalidraw turns typed text into shapes you can move.",
        },
        {
          src: "/store-preview/guides/miro-alternatives/export-excalidraw.webp",
          alt: "Excalidraw’s export window with PNG and SVG choices",
          caption: "Excalidraw can hide the editable drawing inside a picture.",
        },
      ],
    },
    mermaid: {
      intro:
        "Mermaid Live Editor is a free page where you type a description and get a finished diagram.",
      unique:
        "In Mermaid Live Editor, **the diagram is plain text**. You can keep it beside your documents and see exactly what changed from one version to the next.",
      good: "In Mermaid Live Editor, **the arranging is done for you**. Change one line and the whole diagram makes room. It’s at its best when things have an order or an owner, such as who tells whom, or a flowchart with a lane for each team. The same text works on GitHub and in many note apps, and an AI assistant can write it for you.",
      bad: "**You can’t drag a box to where you want it**, and big Mermaid flowcharts can get tangled. A mistyped line freezes the drawing until you fix it. Mermaid Live Editor isn’t a whiteboard, so there are no sticky notes, no freehand lines and no way for two people to edit together.",
      slides: [
        {
          src: "/store-preview/guides/miro-alternatives/sequence-mermaid.webp",
          alt: "A Mermaid Live Editor diagram of who tells whom when a flight is late, in order",
          caption:
            "Mermaid Live Editor is at its best when things happen in order.",
        },
        {
          src: "/store-preview/guides/miro-alternatives/board-mermaid.webp",
          alt: "The late flight plan in Mermaid Live Editor, with its text on the left and a lane each for operations, crew and passengers on the right",
          caption:
            "Mermaid Live Editor gives each team a lane when you ask for one.",
        },
        {
          src: "/store-preview/guides/miro-alternatives/database-mermaid.webp",
          alt: "The tables of an airline database and their links in Mermaid Live Editor",
          caption:
            "Mermaid Live Editor also draws database tables. These come from Postgres Professional’s Airlines demo.",
        },
        {
          src: "/store-preview/guides/miro-alternatives/export-mermaid.webp",
          alt: "Mermaid Live Editor’s buttons for saving a diagram as a picture or text",
          caption:
            "Mermaid Live Editor saves pictures and text without an account.",
        },
      ],
    },
  },
};
