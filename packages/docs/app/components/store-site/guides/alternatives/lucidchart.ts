import {
  clipSlide,
  drawdbEdit,
  drawdbSchema,
  excalidrawPlan,
  excalidrawStroke,
} from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lucidchartAlternatives: AlternativesGuide = {
  slug: "lucidchart",
  lead: "Can you still edit **older Visio diagrams** in a free app? The answer depends on whether the file ends in .vsdx or .vdx.",
  quickTake:
    "**Lucidchart** for formal team diagrams and Visio exchange.\n**draw.io** for polished formal templates.\n**Excalidraw** for live sketches, even started from Mermaid text.",
  overview:
    "Excalidraw suits group sketches, while Mermaid Live Editor turns text you can track in code into diagrams. Choose drawDB for database tables or draw.io for formal diagrams you send to clients.",
  original: {
    intro:
      "Lucidchart gives teams **formal shapes and live editing** in a browser. You’ll need a paid plan for Visio export.",
    slides: [],
    review: {
      intro:
        "Lucidchart is the polished all-rounder here, with **formal icon packs and live team editing**, though everything we note about its features comes from Lucid’s own pages and users.",
      good: [
        "**Polished icons are ready to drag in.** Lucidchart lists libraries for flowcharts and cloud systems, and one user praises its built-in AWS icons. Some libraries need a paid plan.",
        "**Data can draw the diagram for you.** Even on the free plan, you can turn a spreadsheet into an org chart or import a database structure as tables.",
        "**Teams can comment on the exact step.** While teammates edit together, a reviewer can pin a comment to the shape that needs work.",
      ],
      bad: [
        "**The free plan stops at three editable diagrams**, so regular use pushes you to pay.",
        "**Version history costs extra.** You need the Team plan or higher.",
        "**Offline work takes planning.** Open the diagram before disconnecting and keep its tab open. You can’t open another while offline.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "Easily rearrange block diagrams",
          text: "Legible text as opposed to whiteboard scribble. Easily rearrange block diagrams.",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=27981122",
        },
        {
          kind: "good",
          emphasis: "worked well for me",
          text: "Lucidchart has worked well for me in the past, with built in AWS icon packs.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43343568",
        },
        {
          kind: "bad",
          emphasis: "takes more memory than my old PC",
          text: "Now a single tab of Lucidchart takes more memory than my old PC could even address…",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43785880",
        },
        {
          kind: "bad",
          emphasis: "is a pain",
          text: "Making heavy changes to a Visio/Lucidchart diag is a pain.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=34910002",
        },
      ],
      link: ["Visit Lucidchart", "https://www.lucidchart.com/"],
      questions: [
        {
          q: "Can I send a Visio file back to a colleague?",
          a: "You can view imported Visio files for free. Lucid lists editing and Visio export as paid features. Our new free account could still download Visio files in December 2026.",
          sources: [
            [
              "Lucid’s plan comparison",
              "https://help.lucid.co/hc/en-us/articles/360056903132-Lucid-Plans",
            ],
            [
              "Lucid on importing files",
              "https://help.lucid.co/hc/en-us/articles/16389149809428",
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
        "Excalidraw is a free browser whiteboard for **sketching a process together**.",
      slides: [clipSlide(excalidrawPlan), clipSlide(excalidrawStroke)],
      review: {
        intro:
          "Excalidraw is the quickest way here to sketch a flow with someone else, at the cost of a casual, hand-drawn look.",
        good: [
          "**There’s no login in the way.** People use it for interviews and quick meetings, and Excalidraw lists live collaboration on its free plan.",
          "**Rearranging stays easy.** Arrows stay attached when you drag a box, so you can reshape a flow as people talk.",
          "**It can start from Mermaid text.** Pasting a Mermaid flowchart gives you boxes and arrows you can then drag into place.",
        ],
        bad: [
          "**The look can feel too informal for clients.** One user keeps Lucidchart for formal presentations, though you can straighten lines and switch to a plain font.",
          "**Managing multiple drawings is clumsy.** The free editor holds one drawing at a time in your browser, and clearing browser data can erase it.",
          "**Shapes carry no data.** Unlike Lucidchart or drawDB, it can’t build an org chart from a spreadsheet or turn tables into SQL.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "selections work way better",
            text: "It has an excellent UI, selections work way better than Lucid or Figma etc…",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47571719",
          },
          {
            kind: "good",
            emphasis: "my quick go-to option",
            text: "I tend to switch between different digital boards, and I often find that Excalidraw is my quick go-to option.",
            source: "TidBITS Talk, 2025",
            url: "https://talk.tidbits.com/t/dia-browser-debuts-with-contextual-ai-chat-but-arc-users-feel-left-behind/31325/8",
          },
          {
            kind: "bad",
            emphasis: "Not suitable for proper technical diagrams",
            text: "Not suitable for proper technical diagrams (which to be fair it isn't intended to be).",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40804699",
          },
          {
            kind: "bad",
            emphasis: "easier to do manage multiple scenes",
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
        "Mermaid Live Editor suits **diagrams you update often**. Edit the text and the free editor rearranges the drawing for you.",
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
          credit: works.airlines,
        },
        {
          src: "/store-preview/guides/lucidchart-alternatives/export-mermaid.webp",
          alt: "Mermaid Live Editor’s buttons for saving a diagram as a picture or text",
        },
      ],
      review: {
        intro:
          "Mermaid Live Editor is best for diagrams that live alongside code or docs and change often, because you edit text instead of dragging boxes.",
        good: [
          "**Adding a step rearranges the diagram automatically.** Type the new step and the layout adjusts to make room, and you can track changes in version control like code.",
          "**Swimlane flowcharts are built in.** Start with the word “swimlane” and Mermaid sorts steps by team, covering a job many people open Lucidchart for.",
          "**No account is needed to export.** You can save a PNG or SVG for a document and keep the text for later revisions.",
        ],
        bad: [
          "**You give up fine visual control.** You can’t drag boxes into place, and a large flowchart can come out tangled, so skip it for anything you plan to print.",
          "**Sharing sends a snapshot, not a live doc.** Mermaid Live Editor’s documentation describes shared links as snapshots, so a team has to agree where the current text lives.",
          "**Styling takes reading.** Colors and icons are written in text, with no styling panel like Lucidchart’s.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "I can version control them",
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
      intro:
        "Choose drawDB to **lay out database tables and generate SQL** for free.",
      slides: [
        clipSlide(drawdbSchema),
        clipSlide(drawdbEdit),
        {
          src: "/store-preview/apps/drawdb-clip.webp",
          alt: "Eleven linked tables of a made-up botanic garden database in drawDB, with a list of the tables on the left and the diagram on the right",
          width: 1280,
          height: 800,
        },
        {
          src: "/store-preview/guides/drawdb-review/typing-drawdb.webp",
          alt: "A made-up flights database in drawDB as DBML text beside the diagram, with a crew_members table typed at the bottom",
          width: 2880,
          height: 1800,
        },
      ],
      review: {
        intro:
          "drawDB replaces only the database side of Lucidchart, and does that one job cleanly with SQL export included for free.",
        good: [
          "**Documentation travels with the tables.** Table and column notes come through when a sample database design is imported.",
          "**Crowded schemas can be tidied automatically.** Its layered layout arranges the tables for you, and hiding line labels makes connections easier to read.",
          "**It writes SQL as well as pictures.** drawDB’s free plan includes SQL export, plus PNGs for colleagues who only need to see the design.",
        ],
        bad: [
          "**It does databases and nothing else.** Flowcharts, org charts and architecture diagrams need another tool.",
          "**Large schemas get crowded.** Users say navigating many tables is hard and the left sidebar gets cluttered.",
          "**SQL imports can drop views with no warning.** drawDB can import the tables and leave out the view (ours did on PostgreSQL, and a SQLite user reported the same).",
        ],
        quotes: [
          {
            kind: "bad",
            emphasis: "Navigating large diagrams is hard",
            text: "Navigating large diagrams is hard currently.",
            source: "GitHub, 2026",
            url: "https://github.com/drawdb-io/drawdb/issues/1110",
          },
          {
            kind: "bad",
            emphasis: "cluttered and hard to navigate",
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
            a: "Not in our test. Our free Lucidchart account gave us no SQL file drawDB could use, and drawDB rejected the JSON export. Lucid says its SQL export omits relationships, so keep a copy of the diagram to reconnect the tables.\n\ndrawDB opened half the ten public SQL samples we tried. The rest hit syntax errors, and none came from Lucidchart.",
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
    drawio: {
      intro:
        "draw.io offers **free templates and shape libraries** for formal diagrams. Try a VSDX copy if you’re bringing work over from Lucidchart.",
      review: {
        intro: "**Use VSDX rather than the older VDX format.**",
        good: [
          "**Formal shapes that look finished.** draw.io is built around shape libraries and templates, so a flowchart or architecture diagram can look made for customers.",
          "**Free, with the source open.** The desktop app is free to use, and the editor source is open, so you can run draw.io on your own computer instead of keeping every diagram in Lucidchart’s cloud.",
          "**It can export by script.** The desktop app can export diagram files and folders from the command line without opening a window, which suits keeping finished diagrams with your documentation.",
        ],
        bad: [
          "**Live teamwork depends on where you save.** draw.io’s makers say people can edit together in real time on some platforms. The open-source edition on GitHub can’t do that.",
          "**draw.io can import Lucidchart JSON, but that file can be hard to get.** Its makers recommend copying and pasting the diagram with keyboard shortcuts.",
          "**SVG exports are for embedding, not for editing elsewhere.** draw.io’s makers warn that it is not an SVG editor and that SVG export is intended for embedding in web pages.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "draw provides the same functionality for free",
            text: "I love lucidchart but draw provides the same functionality for free",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40258829",
          },
        ],
        questions: [
          {
            q: "What is really free in draw.io, and where does it stop?",
            a: "**The desktop app and the editor source are free to use.** Its makers sell a paid version to organizations that run draw.io as their own production service.",
            sources: [
              [
                "draw.io editor collaboration and license",
                "https://github.com/jgraph/drawio",
              ],
              [
                "draw.io Desktop license",
                "https://github.com/jgraph/drawio-desktop",
              ],
            ],
          },
          {
            q: "Should I use the web app or the desktop app?",
            a: "**Both run the same editor.** The makers run the web version, and Desktop wraps the core editor for Windows, Mac and Linux. Choose Desktop to keep working in files on your computer.",
            sources: [
              ["draw.io editor project", "https://github.com/jgraph/drawio"],
              [
                "draw.io Desktop project",
                "https://github.com/jgraph/drawio-desktop",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "drawio",
      name: "draw.io",
      icon: "diagram.svg",
      href: "https://www.drawio.com/",
      action: "Visit draw.io",
    },
  ],
  compatibility: {
    heading: "Will your Lucidchart diagrams open?",
    table: {
      takeaway:
        "draw.io’s makers recommend copying and pasting the diagram with keyboard shortcuts.",
      columns: [
        "Lucidchart diagram in",
        "Database / SQL transfer",
        "What to expect",
      ],
      rows: [
        {
          app: "Excalidraw",
          cells: [
            { status: "missing", text: "Lucidchart files: pictures only" },
            { status: "missing", text: "Can’t write SQL" },
            "We tried exports from our own small Lucidchart diagrams. **SVG and PNG opened only as pictures**, with nothing to edit, and Excalidraw rejected the VSDX and JSON files. Separately, 10 published .mmd flowcharts, none from Lucidchart, opened as editable shapes. We didn’t try Lucid’s MCP route to Mermaid.",
          ],
        },
        {
          app: "Mermaid Live Editor",
          cells: [
            { status: "missing", text: "No Lucidchart file to open" },
            { status: "missing", text: "Draws tables, can’t write SQL" },
            "Our free Lucidchart account **offered no Mermaid or other diagram-text export**, so there was nothing to open here. Separately, all 10 published .mmd flowcharts we tried rendered; none came from Lucidchart. You change the diagram by editing the text, and you can’t drag the shapes. We didn’t try Lucid’s MCP route.",
          ],
        },
        {
          app: "drawDB",
          cells: [
            { status: "missing", text: "No usable Lucidchart file" },
            { status: "partial", text: "Reads SQL files" },
            "Our free Lucidchart account **gave us no SQL file drawDB could use**. We drew the tables as plain rectangles. drawDB also rejected Lucidchart’s JSON export. Only half the ten public SQL samples opened in drawDB. The others hit syntax errors, often beyond CREATE TABLE. One PostgreSQL view went missing. None of these files came from Lucidchart, and we checked opening only.",
          ],
        },
        {
          app: "draw.io",
          cells: [
            { status: "partial", text: "8 of 10 VSDX files passed" },
            {
              status: "partial",
              text: "Web editor imports SQL but can’t export it",
            },
            "All 10 VSDX files opened, but draw.io changed straight apostrophes to prime marks in two. **All ten older VDX files were rejected.** Our own two small diagrams, exported as VSDX, also **opened as editable shapes**, and connectors stayed attached when we moved a shape. We didn’t try copying and pasting, importing JSON or moving SQL from Lucidchart into draw.io.",
          ],
        },
      ],
      caption:
        "What we say about Lucidchart’s features comes from Lucid’s documentation. The opening grades use published Mermaid files for Excalidraw and Mermaid Live Editor, and sample SQL files for drawDB. None came from Lucidchart. We also tried exports from our own two small diagrams. Only the ten published Lucidchart VSDX exports count toward draw.io’s grade. The older VDX files are separate. We didn’t use Lucid’s MCP conversion.",
    },
    body: "**Expect some rework when you move.** You can try pasting a diagram into draw.io, though we haven’t tested that route.\n\nLucidchart can import draw.io files, but you need a paid plan to edit them or to bring Mermaid diagrams back. Swimlanes are missing from the 11 Mermaid types Lucidchart lists.",
    evidence: {
      label: "Lucidchart on Mermaid",
      href: "https://help.lucid.co/hc/en-us/articles/29549366940948-Diagram-as-code-with-Mermaid-in-Lucidchart",
    },
  },
};
