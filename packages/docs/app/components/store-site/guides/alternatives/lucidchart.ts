import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lucidchartAlternatives: AlternativesGuide = {
  slug: "lucidchart",
  lead: "Lucidchart makes almost any diagram look ready for the boardroom. Then you start your fourth one and the free plan stops you. Before you pay, ask what you draw most, because a free app may already do that one job better.",
  overview:
    "Excalidraw is for sketching with other people. Mermaid Live Editor turns typing into flowcharts. drawDB designs databases. **None of them does all three**, so pick by the kind of diagram you draw most.",
  original: {
    intro:
      "Lucidchart is a web app for polished diagrams of almost every kind, built for teams.",
    unique:
      "Lucidchart puts **flowcharts, org charts, cloud systems and databases in one place**. It can also draw some of them for you from a spreadsheet or a database.",
    good: "Lucidchart’s **shapes and icons save hours of searching**. Lines connect neatly, colleagues can edit and comment with you, and AI help is on every plan for now.",
    bad: "Free Lucidchart stops at **three diagrams you can edit, with 75 shapes in each**. The premium shapes, Mermaid text and saving to Visio need a paid plan, from $9 a month paid yearly. Going back to an earlier version and using Lucidchart’s iPhone and iPad app need the Team plan.",
    slides: [
      {
        src: "/store-preview/guides/lucidchart-alternatives/swimlane-lucidchart.webp",
        alt: "An order-picking flowchart in Lucidchart, with a lane each for the supervisor, picker and shipper",
        caption:
          "Lucidchart keeps each team’s steps in its own lane. Lucidchart’s own illustration.",
        source: "https://lucid.co/diagram/flowchart",
        width: 1440,
        height: 1080,
      },
      {
        src: "/store-preview/guides/lucidchart-alternatives/shapes-lucidchart.webp",
        alt: "Lucidchart’s shape library open beside a flowchart with lanes",
        caption:
          "Lucidchart’s shapes wait in a library beside the page. Lucidchart’s own illustration.",
        source: "https://lucid.co/diagram/flowchart",
        width: 1440,
        height: 1080,
      },
      {
        src: "/store-preview/guides/lucidchart-alternatives/database-lucidchart.webp",
        alt: "Linked database tables in Lucidchart beside its library of shapes, with two people’s cursors",
        caption:
          "Lucidchart draws database tables from the same shape library. Lucidchart’s own illustration.",
        source: "https://lucid.co/diagram/erd",
        width: 1440,
        height: 1080,
      },
      {
        src: "/store-preview/guides/lucidchart-alternatives/ai-lucidchart.webp",
        alt: "A customer support flowchart in Lucidchart beside the request that made it",
        caption:
          "Lucidchart’s AI turns a request into a flowchart. Lucidchart’s own illustration.",
        source: "https://lucid.co/platform/intelligent-diagramming",
        width: 1360,
        height: 1020,
      },
      {
        src: "/store-preview/guides/lucidchart-alternatives/import-lucidchart.webp",
        alt: "Lucidchart’s window for importing a spreadsheet",
        caption:
          "Lucidchart can build a diagram from a spreadsheet. Lucidchart’s own illustration.",
        source: "https://lucid.co/platform/intelligent-diagramming",
        width: 1360,
        height: 1020,
      },
    ],
  },
  apps: {
    excalidraw: {
      intro:
        "Excalidraw is a free whiteboard that makes every drawing look sketched by hand.",
      unique:
        "In Excalidraw, **anyone you send the link to can draw with you**, and nobody needs an account. Lucidchart asks people to sign up first.",
      good: "Excalidraw lets you **place every shape yourself**, as you do in Lucidchart. Arrows stay attached when you move a box, and there are few enough tools to learn in one sitting.",
      bad: "**The sketchy look won’t suit every audience.** Free Excalidraw holds one drawing at a time in your browser, and clearing the browser can erase it, so save each one as a file. Folders, comments and PDF export need Plus, from $6 a month per person paid yearly.",
      slides: [
        {
          src: "/store-preview/guides/lucidchart-alternatives/board-excalidraw.webp",
          alt: "A late flight plan in Excalidraw, with colored rows for operations, crew and passengers",
          caption:
            "Excalidraw can lay out a plan in lanes, the way Lucidchart does.",
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/together-excalidraw.webp",
          alt: "The same plan in Excalidraw with a colleague’s named cursor beside a new sticky note",
          caption: "Two people on one Excalidraw drawing, with no account.",
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/style-excalidraw.webp",
          alt: "Excalidraw with one box selected and its color, line and font choices open on the left",
          caption:
            "Excalidraw can straighten its lines and swap the handwriting for a plain font.",
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/mermaid-import-excalidraw.webp",
          alt: "Ten lines of text on the left and the Excalidraw flowchart they make on the right",
          caption: "Excalidraw turns typed text into shapes you can move.",
        },
      ],
    },
    mermaid: {
      intro:
        "Mermaid Live Editor is a free page where you type a description and get a finished diagram.",
      unique:
        "A Mermaid diagram is **plain text, so it can live beside your documents**. GitHub and many note apps draw it for you.",
      good: "In Mermaid Live Editor, **you never line up a box again**. Change a step and everything moves to make room. It draws flowcharts with a lane for each team, step-by-step messages, timelines and databases, and an AI assistant can write the text for you.",
      bad: "**You can’t drag a shape to where you want it**, and a big Mermaid flowchart can tangle. A mistyped line freezes the drawing until you fix it. There’s no PDF export and no way for two people to edit together.",
      slides: [
        {
          src: "/store-preview/guides/lucidchart-alternatives/board-mermaid.webp",
          alt: "The late flight plan in Mermaid Live Editor, with its text on the left and a lane each for operations, crew and passengers on the right",
          caption:
            "Mermaid Live Editor gives each team a lane when you ask for one.",
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/sequence-mermaid.webp",
          alt: "A Mermaid Live Editor diagram of who tells whom when a flight is late, in order",
          caption:
            "Mermaid Live Editor is at its best when things happen in order.",
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/database-mermaid.webp",
          alt: "The tables of an airline database and their links in Mermaid Live Editor",
          caption:
            "Mermaid Live Editor also draws database tables. These come from Postgres Professional’s Airlines demo.",
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/export-mermaid.webp",
          alt: "Mermaid Live Editor’s buttons for saving a diagram as a picture or text",
          caption:
            "Mermaid Live Editor saves pictures and text without an account.",
        },
      ],
    },
    drawdb: {
      intro: "drawDB is a free designer for databases, and only databases.",
      unique:
        "drawDB **understands your tables, not only their shapes**. Draw the diagram and it writes the SQL to create them, links included.",
      good: "You can **bring in a database, change it and take the SQL away without an account**. drawDB points out slips as you go, such as a table with no primary key.",
      bad: "**drawDB can’t draw a flowchart or an org chart.** Your work stays in one browser unless you save a file or pay for Solo Pro, at $14 a month. Editing together needs Team Pro, at $17 a month per person. Avoid its Share button for private designs, because a copy can go online as soon as the window opens.",
      slides: [
        {
          src: "/store-preview/guides/lucidchart-alternatives/diagram-drawdb.webp",
          alt: "An airline’s bookings, flights and airports as linked tables in drawDB, with a list of tables on the left",
          caption:
            "drawDB lists every table beside the drawing. The data is Postgres Professional’s Airlines demo.",
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/table-drawdb.webp",
          alt: "drawDB with the flights table open and a button for each column setting",
          caption: "In drawDB, you can change a table with buttons.",
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/code-drawdb.webp",
          alt: "A crew table typed as text in drawDB, and the table it makes in the drawing",
          caption:
            "You can also type in drawDB. Both ways change the same drawing.",
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/sql-drawdb.webp",
          alt: "The SQL drawDB wrote for the airline tables, ready to copy",
          caption: "drawDB shows you the SQL before you save it.",
        },
      ],
    },
  },
};
