import {
  clipSlide,
  drawdbEdit,
  drawdbSchema,
  excalidrawPlan,
  excalidrawStroke,
} from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lucidchartAlternatives: AlternativesGuide = {
  slug: "lucidchart",
  credits: [
    {
      text: "drawDB pictures: We made up the botanic garden and flights databases. The clip of the hosts table shows drawDB’s own sample.",
    },
    {
      text: "Excalidraw launch-plan clip: The launch plan is made up.",
    },
  ],
  lead: "A flowchart for a meeting, a diagram in a manual and a database plan all fit in Lucidchart. What happens to each when you move to **Excalidraw**, **Mermaid Live Editor** or **drawDB**?",
  overview:
    "In Excalidraw, you move each box by hand. In Mermaid Live Editor, you change the text and the diagram rearranges itself. In drawDB, you add tables and link them. If you trade Visio files, Lucidchart still has the edge, though saving one needs a paid plan.",
  original: {
    intro:
      "Lucidchart is a web app for polished diagrams of almost every kind, built for teams.",
    slides: [],
    review: {
      intro:
        "Lucidchart lets you group the steps in a flowchart by team. Give each team a lane and connect the steps with arrows. **The same diagram can show what happens and who does it.**",
      good: [
        "**You can reuse familiar symbols.** Lucidchart lists libraries for flowcharts and cloud systems. One user singles out the AWS icons. Some libraries need a paid plan.",
        "**A spreadsheet can become an org chart.** Lucid’s guide says you can import names and managers on Free. You can also bring in a database structure to draw its tables.",
        "**The team can work on one copy.** Lucid’s guide describes live editing and comments beside shapes, so a reviewer can point to the exact step that needs work.",
      ],
      bad: [
        "**Lucidchart’s free plan lets you edit three diagrams.**",
        "**Version history costs extra.** Lucid’s plan table lists it from Team up.",
        "**Offline work takes planning.** Lucid says to open the diagram before you disconnect and keep its tab open. You can’t open another diagram while offline.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Legible text as opposed to whiteboard scribble. Easily rearrange block diagrams.",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=27981122",
        },
        {
          kind: "good",
          text: "Lucidchart has worked well for me in the past, with built in AWS icon packs.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43343568",
        },
        {
          kind: "bad",
          text: "Now a single tab of Lucidchart takes more memory than my old PC could even address…",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43785880",
        },
        {
          kind: "bad",
          text: "Making heavy changes to a Visio/Lucidchart diag is a pain.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=34910002",
        },
      ],
      link: ["Visit Lucidchart", "https://www.lucidchart.com/"],
      questions: [
        {
          q: "Can I send a Visio file back to a colleague?",
          a: "Lucid lists Visio import on every plan. To export a Visio file, you need a paid plan.",
          sources: [
            [
              "Lucid’s plan comparison",
              "https://help.lucid.co/hc/en-us/articles/360056903132-Lucid-Plans",
            ],
          ],
        },
        {
          q: "Can Lucidchart draw my database for me?",
          a: "Lucid says you can import the structure of a database to draw its tables on Free. Its SQL export leaves out relationships, so save the diagram as a reference for reconnecting them.",
          sources: [
            [
              "Lucidchart on database diagrams",
              "https://help.lucid.co/hc/en-us/articles/16471565238292-Create-an-Entity-Relationship-Diagram-in-Lucidchart",
            ],
          ],
        },
        {
          q: "Is Lucidchart the same as Lucidspark?",
          a: "No. Lucidchart is for finished diagrams, and Lucidspark is the same company’s whiteboard for brainstorming. If sticky notes are what you’re after, compare Lucidspark with Excalidraw instead.",
          sources: [
            [
              "Lucid’s guide to Lucidchart",
              "https://lucid.co/blog/the-ultimate-lucidchart-guide",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    excalidraw: {
      intro:
        "Excalidraw is a free browser whiteboard for sketching a process together.",
      slides: [clipSlide(excalidrawPlan), clipSlide(excalidrawStroke)],
      review: {
        intro:
          "Excalidraw opens to a blank canvas with a short row of tools. **You decide where every step goes.** Select a box to change its color, lines or font.",
        good: [
          "**You can draw without signing up.** Excalidraw also lists live collaboration on its free plan.",
          "**The connections stay put.** Move a box and the attached arrows follow it. You can rearrange the steps as people suggest changes.",
          "**You can start with a Mermaid flowchart.** We typed the steps of a flight plan into the Mermaid tool and got three boxes and two arrows.",
        ],
        bad: [
          "**A sketch can look too casual.** One user keeps Lucidchart for formal work. You can straighten the lines and choose a plain font if the handwriting distracts from the steps.",
          "**You have to look after your own files.** The free version holds one drawing at a time in your browser, and clearing the browser can erase it.",
          "**It doesn’t know what your shapes mean.** An Excalidraw org chart is only boxes and lines. It can’t build one from a spreadsheet or turn database tables into SQL.",
        ],
        quotes: [
          {
            kind: "good",
            text: "It has an excellent UI, selections work way better than Lucid or Figma etc…",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47571719",
          },
          {
            kind: "good",
            text: "In excalidraw I can be satisfied with good-enough design.",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=45613203",
          },
          {
            kind: "bad",
            text: "Not suitable for proper technical diagrams (which to be fair it isn't intended to be).",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40804699",
          },
          {
            kind: "bad",
            text: "It would have been great if Excalidraw made it easier to do manage multiple scenes.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47576890",
          },
        ],
        questions: [
          {
            q: "Can I get AWS or Azure icons in Excalidraw?",
            a: "Yes. Excalidraw’s library directory lists sets for AWS, Azure and business process diagrams.",
            sources: [
              [
                "Excalidraw’s shape libraries",
                "https://libraries.excalidraw.com/",
              ],
              [
                "How the shape libraries work",
                "https://github.com/excalidraw/excalidraw-libraries",
              ],
            ],
          },
          {
            q: "Can I save an Excalidraw drawing as a PDF for free?",
            a: "No, not directly. The free editor offers PNG and SVG. Excalidraw lists PDF export under Plus. You can put the picture in a document and save that as a PDF instead.",
            sources: [
              ["Excalidraw’s plans", "https://plus.excalidraw.com/pricing"],
            ],
          },
          {
            q: "Can I present from Excalidraw?",
            a: "Yes, with Plus, which turns parts of your drawing into slides. It costs $6 a month per person, billed yearly. On the free version, share your screen and zoom in as you talk. In the Agent-Native version, the Present frames mod lets you step through frames.",
            sources: [
              ["Excalidraw’s plans", "https://plus.excalidraw.com/pricing"],
            ],
          },
        ],
      },
    },
    mermaid: {
      intro:
        "Mermaid Live Editor is a free page where you type a description and get a finished diagram.",
      slides: [
        {
          src: "/store-preview/guides/lucidchart-alternatives/board-mermaid.webp",
          alt: "The late flight plan in Mermaid Live Editor, with its text on the left and a lane each for operations, crew and passengers on the right",
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/sequence-mermaid.webp",
          alt: "A Mermaid Live Editor diagram of who tells whom when a flight is late, in order",
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/database-mermaid.webp",
          alt: "The tables of an airline database and their links in Mermaid Live Editor",
          credit: {
            text: "Airlines demo database by Postgres Professional, MIT",
          },
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/export-mermaid.webp",
          alt: "Mermaid Live Editor’s buttons for saving a diagram as a picture or text",
        },
      ],
      review: {
        intro:
          "Mermaid Live Editor is a page split in two, with your text on one side and the drawing on the other. In the flight plan, the question “Can this crew still fly?” becomes a diamond with arrows for yes and no. After Lucidchart, **the odd part is that you never touch the shapes**.",
        good: [
          "**One more step doesn’t mean an afternoon of dragging.** Type the new step and the rest of the diagram moves to make room for it.",
          "**Each team gets its own lane.** Start your text with the word “swimlane” and Mermaid sorts the steps by who does them. That’s the kind of flowchart many people open Lucidchart for.",
          "**You can save a picture without signing up.** Export a PNG or SVG for the manual and keep the Mermaid text so you can revise the diagram later.",
        ],
        bad: [
          "**You can’t drag anything.** You can type a row and column for a box, but that’s fiddly, and a big flowchart can come out tangled. For a diagram you’ll print and hang on a wall, use something else.",
          "**A link gives your teammate a copy.** Mermaid Live Editor’s documentation describes a snapshot. Agree on where to keep the current text so edits don’t get lost.",
          "**Styling takes reading.** Colors and icons are more words to type. There’s no panel of choices like Lucidchart’s.",
        ],
        quotes: [
          {
            kind: "good",
            text: "…it lets me generate my diagrams in code rather than drawing them out by hand, which means I can version control them…",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43351613",
          },
        ],
        questions: [
          {
            q: "Is Mermaid Live Editor the same as mermaid.ai?",
            a: "No. Mermaid Live Editor is free and open source, and it needs no account. mermaid.ai is a separate service with accounts, shared editing and AI. Its free plan stops at three diagrams, so check which one a button is taking you to.",
            sources: [
              [
                "Mermaid Live Editor’s project page",
                "https://github.com/mermaid-js/mermaid-live-editor",
              ],
              ["mermaid.ai’s prices", "https://mermaid.ai/pricing"],
            ],
          },
          {
            q: "Do I need to know how to code to use Mermaid?",
            a: "No. You learn a few symbols, such as an arrow made from dashes. The page has a sample of every kind of diagram, so you can load one and swap in your own words.",
            sources: [
              [
                "Mermaid Live Editor’s project page",
                "https://github.com/mermaid-js/mermaid-live-editor",
              ],
              [
                "Mermaid’s flowchart guide",
                "https://mermaid.js.org/syntax/flowchart.html",
              ],
            ],
          },
          {
            q: "Can I paste a Mermaid diagram into Lucidchart?",
            a: "Lucid’s documentation lists 11 kinds of Mermaid diagram on paid plans. Edit the text to change the diagram or choose “Disconnect from code” to move the shapes yourself. Swimlanes aren’t on the list.",
            sources: [
              [
                "Lucidchart on Mermaid",
                "https://help.lucid.co/hc/en-us/articles/29549366940948-Diagram-as-code-with-Mermaid-in-Lucidchart",
              ],
              [
                "Lucid on its Mermaid diagrams",
                "https://community.lucid.co/community-news-and-announcements-9/create-editable-lucidchart-diagrams-from-mermaid-syntax-13659",
              ],
              [
                "Lucid’s plans",
                "https://help.lucid.co/hc/en-us/articles/360056903132-Lucid-Plans",
              ],
            ],
          },
        ],
      },
    },
    drawdb: {
      intro: "drawDB is a free editor for database diagrams.",
      slides: [
        clipSlide(drawdbSchema),
        clipSlide(drawdbEdit),
        {
          src: "/store-preview/apps/drawdb-clip.webp",
          alt: "Eleven linked tables of a made-up botanic garden database in drawDB, with a list of the tables on the left and the diagram on the right",
          caption: "The database is made up.",
          width: 1280,
          height: 800,
        },
        {
          src: "/store-preview/guides/drawdb-review/typing-drawdb.webp",
          alt: "A made-up flights database in drawDB as DBML text beside the diagram, with a crew_members table typed at the bottom",
          caption: "The database is made up.",
          width: 2880,
          height: 1800,
        },
      ],
      review: {
        intro:
          "In drawDB, each card is a table and the lines show how the tables connect. **You can add a table with the mouse or type it out.** In a made-up database, we typed a crew table and linked it to the flights table.",
        good: [
          "**You can keep notes with the diagram.** Table and column notes came through when we imported a sample database design.",
          "**You can untangle a crowded drawing.** The layered layout arranges the tables for you. Hide the labels on the lines to see the connections more clearly.",
          "**You can share a picture.** Save a PNG for a colleague who only needs to see the design.",
        ],
        bad: [
          "**It only does databases.** You’ll need another app for flowcharts, org charts and everything else you drew in Lucidchart.",
          "**Big diagrams can be hard to navigate.** One user says the list of tables gets crowded as the diagram grows.",
          "**Check for missing views.** drawDB imported the two tables from our PostgreSQL file but left out the view. A SQLite user reported the same problem.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "Navigating large diagrams is hard currently.",
            source: "GitHub, 2026",
            url: "https://github.com/drawdb-io/drawdb/issues/1110",
          },
          {
            kind: "bad",
            text: "When there are a large number of tables in the diagram, the table list on the left sidebar becomes cluttered and hard to navigate.",
            source: "GitHub, 2025",
            url: "https://github.com/drawdb-io/drawdb/issues/574",
          },
        ],
        questions: [
          {
            q: "Can drawDB draw a database I already have?",
            a: "Open a SQL file in drawDB. Its documentation also describes a query you can run yourself, then paste the results into the editor.",
            sources: [
              [
                "drawDB’s prices and questions",
                "https://www.drawdb.app/pricing",
              ],
            ],
          },
          {
            q: "Is it safe to share a private design from drawDB?",
            a: "For a private design, send the file through a channel your team trusts. drawDB’s code shows that opening Share can put a copy online before you send the link.",
            sources: [
              [
                "drawDB’s Share window code",
                "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorHeader/Modal/Share.jsx",
              ],
            ],
          },
          {
            q: "Can I bring a Lucidchart database diagram into drawDB?",
            a: "Lucidchart can export SQL and drawDB can read it, but we haven’t verified that transfer. Lucid says its export omits relationships. Keep a copy of the diagram so you can reconnect the tables.",
            sources: [
              [
                "Lucidchart on database diagrams",
                "https://help.lucid.co/hc/en-us/articles/16471565238292-Create-an-Entity-Relationship-Diagram-in-Lucidchart",
              ],
              [
                "drawDB’s prices and questions",
                "https://www.drawdb.app/pricing",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Will your Lucidchart diagrams open?",
    table: {
      takeaway:
        "None of the three opens a Lucidchart diagram directly, so keep the original and check anything you move.",
      columns: [
        "Lucidchart diagram in",
        "Database / SQL transfer",
        "What to expect",
      ],
      rows: [
        {
          app: "Excalidraw",
          cells: [
            { status: "unknown", text: "Only as Mermaid text, not tried" },
            { status: "missing", text: "Can’t write SQL" },
            "Lucid says an AI assistant connected to Lucidchart can turn a diagram into Mermaid text, which you could paste into Excalidraw. You’d get plain boxes and lines.",
          ],
        },
        {
          app: "Mermaid Live Editor",
          cells: [
            { status: "unknown", text: "Only as Mermaid text, not tried" },
            { status: "missing", text: "Draws tables, can’t write SQL" },
            "You could paste the same Mermaid text here. You change the diagram by editing the text, and you can’t drag the shapes.",
          ],
        },
        {
          app: "drawDB",
          cells: [
            { status: "unknown", text: "Only as SQL, not tried" },
            { status: "partial", text: "Reads SQL files" },
            "Lucidchart's SQL export omits relationships, so keep the diagram to reconnect tables. Check for missing views too. In our test, drawDB left out the view in a PostgreSQL file.",
          ],
        },
      ],
      caption:
        "What we say about Lucidchart comes from Lucid’s documentation. We haven’t tried moving a Lucidchart diagram into any of the three.",
    },
    body: "**Going back is limited too.** Lucidchart accepts 11 kinds of Mermaid diagram, all on paid plans, and swimlanes aren’t on the list.",
    evidence: {
      label: "Lucidchart on Mermaid",
      href: "https://help.lucid.co/hc/en-us/articles/29549366940948-Diagram-as-code-with-Mermaid-in-Lucidchart",
    },
  },
};
