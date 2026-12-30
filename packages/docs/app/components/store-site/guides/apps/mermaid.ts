import {
  clipSlide,
  mermaidFlowchartEdit,
  mermaidTickets,
  mermaidPicture,
  mermaidSequence,
  mermaidDatabase,
  mermaidPictureExport,
} from "../clips";
import type { AppGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const mermaid: AppGuide = {
  id: "mermaid",
  name: "Mermaid Live Editor",
  path: "/apps/reviews/mermaid/",
  title:
    "Mermaid Live Editor review 2027: A free Lucidchart alternative for diagrams you type",
  description:
    "Mermaid Live Editor turns text into sequence diagrams, flowcharts and database diagrams that rearrange themselves as you type. See where manual layout still wins.",
  edition: "December 2026 · Mermaid Live Editor in a browser",
  choice: "A free Lucidchart alternative for diagrams you type",
  reason:
    "For diagrams that keep changing, **edit a line of text and the whole picture rearranges itself.** Save the text with your documentation so the next person can update it.",
  verdict: {
    intro:
      "Change a diagram in **Mermaid Live Editor** and the preview updates instantly. Your team’s link still shows the old plan.",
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
    clipSlide(mermaidPicture),
    clipSlide(mermaidTickets),
    {
      src: "/store-preview/guides/mermaid-review/board-mermaid.webp",
      alt: "The late flight plan in Mermaid Live Editor, with its text on the left and a lane each for operations, crew and passengers on the right",
    },
    {
      src: "/store-preview/guides/mermaid-review/database-mermaid.webp",
      alt: "Airports, flights, bookings and tickets as linked tables in Mermaid Live Editor",
      credit: works.airlines,
    },
    {
      src: "/store-preview/guides/mermaid-review/export-mermaid.webp",
      alt: "Mermaid Live Editor’s buttons for saving a diagram as a picture or text",
    },
  ],
  headline: "How does Mermaid Live Editor feel after Lucidchart?",
  body: "**Mermaid redraws the diagram as you edit the text.** That saves you from moving boxes around when a step changes, but gives you less control over their positions than Lucidchart.",
  result:
    "Add a step in the middle of a Mermaid diagram and everything else moves to make room.",
  snag: "Watch for typos. The last drawing can stay on screen, dimmed, so fix the line the editor marks before sharing the diagram.",
  comparison: "Features",
  tradeoff:
    "**Choose Mermaid Live Editor when the order of the steps matters more than the position of each box.** Lucidchart lists live collaboration, manual layout and PDF export, all useful if several people need to prepare a diagram for print.",
  compatibility: {
    heading: "Can I move diagrams to and from Lucidchart?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "The grade covers only opening Mermaid files. We found no direct way to move a diagram here from Lucidchart.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Mermaid flowcharts (.mmd)",
          cells: [
            { status: "verified", text: "10 of 10 displayed" },
            "All ten published flowcharts rendered in Mermaid Live Editor. None came from Lucidchart.",
          ],
        },
        {
          app: "Mermaid text into Lucidchart",
          cells: [
            {
              status: "partial",
              text: "Paid plans, per Lucid",
              source:
                "https://help.lucid.co/hc/en-us/articles/29549366940948-Diagram-as-code-with-Mermaid-in-Lucidchart",
            },
            "Lucid says paid Lucidchart users can paste supported Mermaid text and edit it as code. “Disconnect from code” turns the diagram into shapes they can move. Swimlanes aren’t on Lucid’s supported list. We haven’t tested this.",
          ],
        },
        {
          app: "Lucidchart diagrams back to Mermaid",
          cells: [
            { status: "partial", text: "Via Lucid MCP, not tested" },
            "Lucidchart’s export menu doesn’t list Mermaid, and in our test there was no file this editor could open. Lucid’s MCP server can export a diagram as Mermaid code to save as .mmd, but we didn’t try that route.",
          ],
        },
        {
          app: "Shared Mermaid link",
          cells: [
            { status: "partial", text: "Snapshot at share time" },
            "The editor’s sharing notes say **a link holds the diagram as it was when you shared it**.",
          ],
        },
      ],
    },
    body: "**Save the Mermaid text as well as the picture**, so the next person can update it. There’s no PDF export, so send a PNG if a colleague can’t open the SVG.",
    evidence: {
      label: "How Lucidchart handles Mermaid text",
      href: "https://help.lucid.co/hc/en-us/articles/29549366940948-Diagram-as-code-with-Mermaid-in-Lucidchart",
    },
  },
  takeaway:
    "**Switch to Mermaid Live Editor for sequences, database diagrams and small flowcharts that change often.** Edit the text and the diagram rearranges itself.\n\nKeep the text with your project and send a fresh link after each change. A shared link is a snapshot.\n\n**Stay with Lucidchart if you need to arrange shapes by hand, exchange Visio files or edit together.**",
  feedback:
    "We used Mermaid Live Editor 13.0.0 in a browser. The Lucidchart comparison comes from Lucid’s documentation and user reports.",
  original: "lucidchart",
  notes: {
    visio:
      "Free Lucidchart can open a Visio file. Editing it or saving one needs a paid plan. Mermaid Live Editor takes text instead.",
    flowcharts: "Both editors draw flowcharts.",
    swimlanes: "Mermaid Live Editor builds the lanes from your text.",
    sequence: "Sequence diagrams show who tells whom, in order.",
    timelines: "Lucidchart’s timeline tool needs a paid plan.",
    "place-shapes":
      "Mermaid’s grid layout lets you place a box by row and column in the text.",
    database:
      "In Mermaid Live Editor, type or paste the tables, keys and links.",
    sql: "Lucidchart’s help says its SQL export leaves out the links between tables. Mermaid Live Editor draws a diagram from text.",
    spreadsheet:
      "Lucidchart brings the data in once. Keeping it up to date needs the Enterprise plan.",
    icons:
      "Lucidchart’s premium shape sets need a paid plan. In Mermaid Live Editor, you type an icon’s name, such as fa:plane.",
    templates:
      "Lucidchart’s premium templates need a paid plan. Mermaid Live Editor offers sample diagrams.",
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
      "In Lucidchart, open the diagram before you lose the connection and keep the tab open. To work offline in Mermaid Live Editor, run a local copy.",
    phone:
      "Lucidchart’s iPhone and iPad app needs the Team plan. Mermaid Live Editor lets you edit the diagram text on a phone.",
    confluence:
      "Lucidchart needs the Team plan. Mermaid’s makers have a separate Confluence app that asks for an account.",
    "open-source": "Mermaid Live Editor uses the MIT license.",
  },
  method: [
    [
      "For feedback on the editor, we leave out posts about the Mermaid language alone.",
    ],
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
      taskGuide: {
        path: "/apps/guides/mermaid-sequence-diagram/",
        task: "making a Mermaid sequence diagram",
      },
      id: "sequence",
      heading: "Can Mermaid show who does what, and when?",
      blocks: [
        {
          text: [
            "**Each handoff appears in the order you write it.** When a flight runs late, the diagram shows who checks the crew’s hours and who tells the passengers.",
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
            "Add a step without moving the later messages by hand. You can number the steps, add notes or show two possible outcomes with a short line of text each.",
          ],
        },
      ],
      clip: mermaidSequence,
    },
    {
      kind: "story",
      id: "flowchart",
      heading: "What happens when a team adds a step to a flowchart?",
      blocks: [
        {
          text: [
            "**Mermaid rearranges the boxes as you edit the text.** In this flight delay plan, separate lanes show what happens to operations, crew and passengers at each decision.",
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
          ],
        },
        {
          text: [
            "Lucidchart lets you position each box yourself. For a simple Mermaid flowchart, you can also ",
            {
              text: "move boxes in Excalidraw",
              href: "/apps/guides/mermaid-to-excalidraw/",
            },
            ". Keep the Mermaid source because edits on the canvas won’t update it.",
          ],
        },
      ],
      clip: mermaidFlowchartEdit,
    },
    {
      kind: "story",
      id: "database",
      taskGuide: {
        path: "/apps/guides/mermaid-er-diagram/",
        task: "writing a Mermaid ER diagram in Markdown",
      },
      heading: "Can Mermaid draw a database diagram?",
      blocks: [
        {
          text: [
            "**Mermaid works well when you can describe the tables, keys and links in text.** Lucidchart can build the diagram directly from the database.",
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
            "Each link can carry a phrase such as “departs from”, which helps people who don’t read SQL.",
          ],
        },
        {
          text: [
            "You can keep the Mermaid text alongside your code, but you still need to write SQL to create the tables.",
          ],
        },
      ],
      clip: mermaidDatabase,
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
            "**Use SVG when the diagram needs to scale, and PNG when the recipient’s software struggles with SVG.** Neither export requires a sign-in.",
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
          text: [
            "An SVG stays sharp at any size. Keep the Mermaid source so you can revise the diagram later.",
          ],
        },
        {
          text: [
            "One reader could open an SVG in a browser but couldn’t use it in PowerPoint or Inkscape. Try a PNG if that happens.",
          ],
        },
      ],
      clip: mermaidPictureExport,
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
      "**Anyone with the page address can read your diagram.** The editor stores it in your browser and in the address itself.\n\nAI repair and some export options send your diagram to other services. Point at a button to check before you use it.",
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
      love: "**Presentation-ready diagrams** and built-in AWS icons.",
      miss: "**A lower price** for work that free tools can also handle.",
      quotes: [
        {
          emphasis: "worked well for me",
          text: "Lucidchart has worked well for me in the past, with built in AWS icon packs.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43343568",
        },
        {
          emphasis: "draw provides the same functionality for free",
          text: "I love lucidchart but draw provides the same functionality for free",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40258829",
        },
        {
          emphasis:
            "use LucidChart for our external docs or more formal presentations",
          text: "I use Excalidraw for live diagramming and use LucidChart for our external docs or more formal presentations.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=37985950",
        },
      ],
    },
    {
      name: "Mermaid Live Editor",
      quotes: [
        {
          emphasis: "great for embedding diagrams in GitHub PRs",
          text: "I also find mermaid.live to be great for embedding diagrams in GitHub PRs.",
          source: "Bluesky, March 21, 2025",
          href: "https://bsky.app/profile/catharz.bsky.social/post/3lku7da4iwk2x",
        },
      ],
      takeaway:
        "**Edit the text and the diagram updates.** Save the text as well as the picture.",
    },
  ],
};
