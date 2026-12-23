import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mermaid: AppGuide = {
  id: "mermaid",
  name: "Mermaid Live Editor",
  path: "/apps/reviews/mermaid/",
  title: "Mermaid Live Editor review: Can it replace Lucidchart?",
  description:
    "Mermaid Live Editor suits diagrams that change often, because you edit them as text. Keep Lucidchart to arrange shapes by hand or draw together.",
  edition: "December 2026 · Mermaid Live Editor in a browser",
  choice: "A free, open-source page that turns text into diagrams",
  reason:
    "Mermaid Live Editor is for diagrams that keep changing. **Edit a line of text and the whole picture rearranges itself.** Lucidchart is better when the layout itself matters, because you place every shape.",
  verdict: {
    intro:
      "When a flight runs late, who checks the crew’s hours and who tells the passengers? In Mermaid Live Editor you type each message in order and the browser lays out the diagram. **Add a step halfway through and everything moves to make room.**",
    good: [
      "**It’s at its best showing who does what, and when.** List the messages in order and the layout takes care of itself. Numbered steps, notes and “either this or that” boxes take a short line each.",
      "**Start with a working diagram.** Load a sample from the sidebar and replace its labels with your own. The picture changes as you type.",
      "**Keep the diagram with your documentation.** Save the Mermaid text alongside the instructions it explains. GitHub’s documentation shows how to display it in a Markdown file.",
      "**Drawing and downloading pictures are free.** You can save a PNG or SVG without an account. Lucidchart’s free plan lets you edit three diagrams.",
    ],
    bad: [
      "**You can’t drag a box out of the way.** When arrows take long detours, try a lane for each team. For finer control, switch to grid layout and type a row and column for the box.",
      "**A shared link is a snapshot.** The editor’s sharing notes say a link holds the diagram as it was when you shared it. After a change, send a new link.",
      "**Keep your Lucidchart originals.** Mermaid Live Editor needs text. Lucid describes a way to convert diagrams with an AI assistant, but we haven’t verified what survives the move.",
      "**There’s no PDF export.** If a colleague can’t open the SVG, send a PNG. One reader reported trouble using the SVG in PowerPoint and Inkscape.",
    ],
  },
  window: {
    src: "/store-preview/guides/mermaid-review/sequence-mermaid.webp",
    width: 2880,
    height: 1800,
    alt: "Mermaid Live Editor with typed lines on the left and a diagram of who tells whom about a late flight on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/mermaid-review/board-mermaid.webp",
      alt: "The late flight plan in Mermaid Live Editor, with its text on the left and a lane each for operations, crew and passengers on the right",
      caption:
        "Mermaid Live Editor gives each team a lane when you ask for one.",
    },
    {
      src: "/store-preview/guides/mermaid-review/database-mermaid.webp",
      alt: "Airports, flights, bookings and tickets as linked tables in Mermaid Live Editor",
      caption:
        "Links between tables in Mermaid Live Editor can carry plain phrases. The data is Postgres Professional’s Airlines demo.",
    },
    {
      src: "/store-preview/guides/mermaid-review/export-mermaid.webp",
      alt: "Mermaid Live Editor’s buttons for saving a diagram as a picture or text",
      caption:
        "Mermaid Live Editor saves pictures and text without an account.",
    },
  ],
  headline: "How does Mermaid Live Editor feel after Lucidchart?",
  body: "Lucidchart’s guides start with a canvas and a library of shapes. Mermaid Live Editor opens with text beside a drawing. **Try changing a name in a sample diagram.** The drawing updates as you type, so you can learn the syntax one line at a time.",
  result:
    "Add a step in the middle of a Mermaid diagram and everything else moves to make room.",
  snag: "A mistyped line freezes the Mermaid drawing until you fix it. The editor points to the line, but its AI repair needs an account.",
  comparison: "Features",
  tradeoff:
    "**Choose Mermaid Live Editor when the order of the steps matters more than the position of each box.** Lucidchart lists live collaboration, manual layout and PDF export, all useful if several people need to prepare a diagram for print.",
  compatibility: {
    heading: "Can I move diagrams between Mermaid Live Editor and Lucidchart?",
    body: "**Save the Mermaid text as well as the picture.** Lucid says paid Lucidchart users can paste supported Mermaid text and edit it as code. “Disconnect from code” turns the diagram into shapes they can move. Swimlanes aren’t on Lucid’s list of supported types. We haven’t tried importing the text or turning it into shapes in Lucidchart. Going back is harder because Lucidchart’s export menu doesn’t list Mermaid.",
    evidence: {
      label: "How Lucidchart handles Mermaid text",
      href: "https://help.lucid.co/hc/en-us/articles/29549366940948-Diagram-as-code-with-Mermaid-in-Lucidchart",
    },
  },
  takeaway:
    "**Switch to Mermaid Live Editor for sequences, database diagrams and small flowcharts that change often.** Keep the text with your project so the next person can update it. **Stay with Lucidchart if you need to arrange shapes by hand, exchange Visio files or edit together.**",
  feedback:
    "We used Mermaid Live Editor in a browser. The Lucidchart comparison comes from Lucid’s documentation and user reports. For feedback on the editor, we leave out posts about the Mermaid language alone.",
  original: "lucidchart",
  notes: {
    flowcharts: "Both editors draw flowcharts.",
    swimlanes: "Mermaid Live Editor builds the lanes from your text.",
    sequence: "Sequence diagrams show who tells whom, in order.",
    timelines: "Lucidchart’s timeline tool needs a paid plan.",
    database:
      "In Mermaid Live Editor, type or paste the tables, keys and links.",
    sql: "Lucidchart’s SQL leaves out the links between tables. Mermaid Live Editor doesn’t write SQL.",
    spreadsheet:
      "Lucidchart brings the data in once. Keeping it up to date needs the Enterprise plan.",
    icons:
      "Lucidchart’s premium shape sets need a paid plan. In Mermaid Live Editor, you type an icon’s name, such as fa:plane.",
    templates:
      "Lucidchart’s premium templates need a paid plan. Mermaid Live Editor has a sample of each diagram type.",
    "keep-many":
      "Lucidchart’s free plan lets you edit three diagrams. Mermaid Live Editor keeps a history in your browser.",
    together: "In Mermaid Live Editor, a link opens a copy.",
    comments: "Lucidchart supports comments. Mermaid Live Editor doesn’t.",
    "from-text":
      "Lucidchart needs a paid plan to turn Mermaid text into a diagram.",
    ai: "Lucidchart includes AI on every plan for now. Mermaid Live Editor asks you to make an account.",
    pdf: "Mermaid Live Editor saves PNG and SVG files. It has no PDF export.",
    history:
      "Lucidchart needs the Team plan. Mermaid Live Editor keeps a history in your browser.",
    offline:
      "In Lucidchart, open the diagram before you lose the connection and keep the tab open. Mermaid Live Editor needs a copy running on your computer.",
    phone:
      "Both editors open in a phone’s browser. Lucidchart’s iPhone and iPad app needs the Team plan.",
    confluence:
      "Lucidchart needs the Team plan. Mermaid’s makers have a separate Confluence app that asks for an account.",
    "open-source": "Mermaid Live Editor uses the MIT license.",
  },
  method: [
    [
      "What we say about moving a Lucidchart diagram to Mermaid comes from Lucid’s own pages. One lists ",
      {
        text: "the plans that can connect an AI assistant",
        href: "https://help.lucid.co/hc/en-us/articles/42578801807508-Integrate-Lucid-with-AI-tools-using-the-Lucid-MCP-server",
      },
      ". Another, from November 2026, says ",
      {
        text: "Lucid doesn’t currently export to Mermaid",
        href: "https://community.lucid.co/ideas/how-would-you-want-to-export-lucid-diagrams-as-text-mermaid-json-and-more-14264",
      },
      ".",
    ],
  ],
  stories: [
    {
      kind: "story",
      id: "sequence",
      heading: "Can Mermaid show who does what, and when?",
      blocks: [
        {
          text: [
            "Yes, and it’s what Mermaid does best. **The order of events gives it all the layout it needs**, so there’s nothing to untangle. Use one to explain a handover, an approval or how two systems talk.",
          ],
        },
        {
          images: [
            {
              label: "Mermaid Live Editor",
              src: "/store-preview/guides/mermaid-review/sequence-mermaid.webp",
              alt: "Mermaid Live Editor with typed lines on the left and a diagram of who tells whom about a late flight on the right",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "**Works well:** Numbered steps, notes and “either this or that” boxes each take a short line of text.",
          ],
        },
        {
          text: [
            "**Falls short:** A label can land on top of someone’s line when a message passes them or loops back to its sender. You can still read it, but you can’t move it.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "flowchart",
      heading: "Can Mermaid draw a tidy flowchart?",
      blocks: [
        {
          text: [
            "**Give each team a lane when a flowchart gets hard to follow.** Start with “swimlane LR” to run the steps from left to right. In our flight delay plan that made it easier to see who takes over at each decision.",
          ],
        },
        {
          images: [
            {
              label: "Mermaid Live Editor",
              src: "/store-preview/guides/mermaid-review/board-mermaid.webp",
              alt: "The late flight plan in Mermaid Live Editor, with its text on the left and a lane each for operations, crew and passengers on the right",
              width: 2880,
              height: 1800,
            },
            {
              label: "The flight plan in Excalidraw with “swimlane-beta”",
              src: "/store-preview/guides/mermaid-review/lanes-excalidraw.webp",
              alt: "The flight delay plan in Excalidraw after changing the first word to swimlane-beta, with three lanes and hand-drawn lines",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: ["**Works well:** Add a step and Mermaid makes room for it."],
        },
        {
          text: [
            "**Falls short:** You can’t drag a single box in Mermaid Live Editor. To move the shapes by hand in Excalidraw, change “swimlane” to “swimlane-beta” before pasting the text. That worked for our flight plan.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "database",
      heading: "Can Mermaid draw a database diagram?",
      blocks: [
        {
          text: [
            "**Mermaid is a good fit for explaining a database.** Type or paste the tables, keys and links into the editor to make a picture for your documentation. Lucidchart’s help shows how to build one from an existing database.",
          ],
        },
        {
          images: [
            {
              label: "Mermaid Live Editor",
              src: "/store-preview/guides/mermaid-review/database-mermaid.webp",
              alt: "Airports, flights, bookings and tickets as linked tables in Mermaid Live Editor",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "**Works well:** Each link can carry a phrase such as “departs from”, which helps people who don’t read SQL.",
          ],
        },
        {
          text: [
            "**Falls short:** It’s only a picture. Mermaid won’t write SQL or check your design, and drawDB does both.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Lucidchart’s guide to database diagrams",
          href: "https://help.lucid.co/hc/en-us/articles/16471565238292-Create-an-Entity-Relationship-Diagram-in-Lucidchart",
        },
        ", ",
        {
          text: "Airlines demo by Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "picture",
      heading: "Can I save a clean picture of a Mermaid diagram?",
      blocks: [
        {
          text: [
            "Yes, without an account. **The PNG is large and sharp, with only your diagram in it.** Choose a width if a slide or a document needs one, or copy the picture and paste it.",
          ],
        },
        {
          images: [
            {
              label: "Saving from Mermaid Live Editor",
              src: "/store-preview/guides/mermaid-review/export-mermaid.webp",
              alt: "Mermaid Live Editor with its buttons for saving a PNG, an SVG or the text, beside the late flight plan",
              width: 2880,
              height: 1800,
            },
            {
              label: "The picture you get",
              src: "/store-preview/guides/mermaid-review/picture-mermaid.webp",
              alt: "The late flight plan as a saved picture, with a lane each for operations, crew and passengers",
              width: 2880,
              height: 1272,
            },
          ],
        },
        {
          text: ["**Works well:** An SVG stays sharp at any size."],
        },
        {
          text: [
            "**Falls short:** One reader could open an SVG in a browser but couldn’t use it in PowerPoint or Inkscape. Try a PNG if that happens.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "One report about the SVG",
          href: "https://github.com/mermaid-js/mermaid-live-editor/issues/992",
        },
        ".",
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Is Mermaid Live Editor free?",
      "**You can draw and export pictures for free without signing in.** AI repair asks for an account. Mermaid AI is a separate service. Its pricing page lists three free diagrams and a Plus plan at $10 per person per month billed yearly.",
      "What Mermaid AI costs",
      "https://mermaid.ai/pricing",
    ],
    [
      "Do I need to know how to code?",
      "**No.** A simple flowchart is a list of steps with arrows typed between them. Start from a sample and change the words.",
      "How to write a Mermaid flowchart",
      "https://mermaid.js.org/syntax/flowchart.html",
    ],
    [
      "Can two people edit the same Mermaid diagram?",
      "**Not in Mermaid Live Editor.** Its link holds a copy of your diagram as it was when you shared it, so send a new link after each change. If several of you edit it, keep the text somewhere you can all reach.",
      "How sharing works in Mermaid Live Editor",
      "https://github.com/mermaid-js/mermaid-live-editor/pull/2155",
    ],
    [
      "Is my diagram private?",
      "**It stays in your browser and in the page’s address**, according to the editor’s own notice. Anyone who has that address can read the diagram. Some export buttons and the AI repair send it to other services, and the page marks those when you point at them.",
      "Mermaid Live Editor’s privacy notice",
      "https://github.com/mermaid-js/mermaid-live-editor/blob/develop/src/lib/components/Privacy.svelte",
    ],
    [
      "Can I open my Lucidchart diagrams in Mermaid?",
      "**There’s no direct export.** Lucid describes a separate option using an AI assistant connected to Lucidchart. On Team and Enterprise, an admin must allow the connection. Lucid’s FedRAMP accounts can’t use it. Ask the assistant for Mermaid text, paste that into the editor and check every branch against the original. We haven’t tested that route.",
      "Lucid on turning diagrams into Mermaid text",
      "https://community.lucid.co/community-news-and-announcements-9/new-capabilities-for-the-lucid-mcp-server-generate-mermaid-diagrams-timelines-and-more-14121",
    ],
    [
      "Can I run Mermaid Live Editor on my own server?",
      "**Yes.** The code is open under the MIT license, so a company can keep its own copy.",
      "Mermaid Live Editor’s code",
      "https://github.com/mermaid-js/mermaid-live-editor",
    ],
  ],
  reports: [
    {
      name: "Lucidchart",
      love: "**Finished-looking diagrams.** One user praises the built-in AWS icons. Another uses Lucidchart for formal presentations.",
      miss: "**The same thing for less.** One user says a free app covers the same work.",
      quotes: [
        {
          text: "Lucidchart has worked well for me in the past, with built in AWS icon packs.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43343568",
        },
        {
          text: "I love lucidchart but draw provides the same functionality for free",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40258829",
        },
        {
          text: "I use Excalidraw for live diagramming and use LucidChart for our external docs or more formal presentations.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37985950",
        },
      ],
    },
    {
      name: "Mermaid Live Editor",
      takeaway:
        "**Edit the text and the diagram updates.** Save the text as well as the picture.",
    },
  ],
};
