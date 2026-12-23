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
      "Mermaid Live Editor asks you to describe a diagram, not draw it. Each step is a line of text, and the picture beside it changes to match. If you’ve ever spent an afternoon nudging boxes into rows, **that’s a job you can stop doing**.",
    good: [
      "**It’s at its best showing who does what, and when.** List the messages in order and the layout takes care of itself. Numbered steps, notes and “either this or that” boxes take a short line each.",
      "**You never face an empty page.** Buttons load a working sample of each kind of diagram, so you can swap in your own words. An AI assistant can write a first version too.",
      "**Your diagram stays easy to update.** It’s a few lines of text, so you can keep it with the document it explains and fix it when something changes. GitHub draws it right on the page.",
      "**Drawing and downloading pictures are free.** You don’t need an account, and the PNG and SVG files hold the diagram and nothing else. Lucidchart’s free plan stops at three diagrams.",
    ],
    bad: [
      "**You give up control of the layout.** With a dozen steps and a few decisions, an ordinary flowchart sends lines on long loops. Lanes help, and you can type a row and column for a box, but you can’t drag the one that’s in the way.",
      "**Nobody can work on it with you.** A link holds your diagram as it was when you shared it. Change a line and you have to send a new link.",
      "**You can’t open a Lucidchart file here.** Lucid says an AI assistant connected to Lucidchart can turn a diagram into Mermaid text for you to paste in. We haven’t tried it, so check one diagram before you move the rest.",
      "**There’s no PDF, and the SVG can be fussy.** Some people can’t open the SVG in other apps, though it opens in a browser. If you’re not sure what someone will open it with, send a PNG.",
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
  body: "Mermaid Live Editor feels strange for ten minutes, then hard to give up. Lucidchart gives you a page and a library of shapes. Mermaid Live Editor gives you a text box, and **you never line up a box again**. Buttons along the side load a sample of every diagram type, which is the quickest way to learn.",
  result:
    "Add a step in the middle of a Mermaid diagram and everything else moves to make room.",
  snag: "A mistyped line freezes the Mermaid drawing until you fix it. The editor points to the line, but its AI repair needs an account.",
  comparison: "Features",
  tradeoff:
    "Mermaid Live Editor covers more kinds of diagram than most people will ever need. **What you give up is moving things by hand**, along with editing together and PDF export. Lucidchart has all three, plus a big library of business shapes, though its free plan stops at three diagrams.",
  compatibility: {
    heading: "Can people who use Lucidchart open your Mermaid diagram?",
    body: "Yes, if they have a paid Lucidchart plan. **They paste in your text and Lucidchart draws it.** They can keep editing the text, or choose “Disconnect from code” to get shapes they can move by hand. Lucidchart lists 11 kinds of Mermaid diagram, and flowcharts with lanes aren’t among them. You can also send anyone a PNG or SVG, and GitHub and many note apps draw Mermaid text by themselves. Going the other way is harder. Mermaid Live Editor can’t open a Lucidchart file. Lucid says an AI assistant connected to Lucidchart can turn a diagram into Mermaid text for you to paste in. We haven’t tried it, so keep the original until you’ve checked the copy.",
    evidence: {
      label: "How Lucidchart handles Mermaid text",
      href: "https://help.lucid.co/hc/en-us/articles/29549366940948-Diagram-as-code-with-Mermaid-in-Lucidchart",
    },
  },
  takeaway:
    "**Switch to Mermaid Live Editor for step-by-step diagrams, database pictures and small flowcharts that change often.** In two years you’ll still be able to update them, because each one is a few lines of text. **Stay with Lucidchart for large, formal diagrams you arrange by hand**, Visio files, and anything two people need to draw at once.",
  feedback:
    "Mermaid Live Editor’s user feedback isn’t graded yet. We leave out posts about Mermaid, the language it uses. We haven’t used Lucidchart ourselves, so what we say about it comes from its own pages and the people who use it. Some other grades are missing too, so both overall scores say “so far”.",
  original: "lucidchart",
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
            "Yes, if you pick the right kind. **Start with the word “swimlane” and each team gets its own lane**, with the steps lined up inside it. An ordinary Mermaid flowchart sends lines in long loops once it has a dozen steps and a few decisions.",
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
              label: "Lucidchart’s own illustration",
              src: "/store-preview/guides/mermaid-review/swimlane-lucidchart.webp",
              alt: "An order-picking flowchart in Lucidchart, with each team’s steps in its own lane",
              width: 1440,
              height: 1080,
            },
            {
              label: "The same Mermaid text, opened in Excalidraw",
              src: "/store-preview/guides/mermaid-review/lanes-excalidraw.webp",
              alt: "The same plan in Excalidraw after its Mermaid text was pasted in, with its three lanes and hand-drawn lines",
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
            "**Falls short:** You can’t drag the one box that’s in the way, though you can type a row and column for it in an ordinary flowchart. To finish by hand, paste the text into Excalidraw. If it has lanes, change the first word to “swimlane-beta” first.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Lucidchart picture from its maker",
          href: "https://lucid.co/diagram/flowchart",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "database",
      heading: "Can Mermaid draw a database diagram?",
      blocks: [
        {
          text: [
            "Yes, for people to read. **Tables, keys and links are clear enough to drop into a project’s documents.** Lucidchart can build the diagram from a real database, and Mermaid Live Editor needs you to type it.",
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
            {
              label: "Lucidchart’s own illustration",
              src: "/store-preview/guides/mermaid-review/database-lucidchart.webp",
              alt: "Linked database tables in Lucidchart beside its library of shapes",
              width: 1440,
              height: 1080,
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
          text: "Lucidchart picture from its maker",
          href: "https://lucid.co/diagram/erd",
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
            "**Falls short:** There’s no PDF, and some people couldn’t open the SVG in apps such as PowerPoint or Inkscape. Send those a PNG.",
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
      "**Yes, all of it, with no account.** Mermaid AI is a separate service from the same makers. It’s free for three diagrams, then $10 a month per person paid yearly. Buttons such as Save diagram and Edit visually lead there, and you can ignore them.",
      "What Mermaid AI costs",
      "https://mermaid.ai/pricing",
    ],
    [
      "Do I need to know how to code?",
      "**No.** A simple flowchart is a list of steps with arrows typed between them. Start from a sample and change the words, or ask an AI assistant for a first version.",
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
      "**Not directly.** Lucidchart’s export menu doesn’t offer Mermaid. Lucid says you can connect an AI assistant, such as Claude or ChatGPT, and have it turn a diagram into Mermaid text to paste in. Any Lucid plan can connect one, even the free one, though on Team and Enterprise an admin has to allow it first. Lucid’s FedRAMP accounts can’t. A later Lucid post says Lucidchart can’t export to Mermaid yet, but doesn’t mention the AI option. We haven’t tried it, so start with one diagram. If it doesn’t work for you, flowcharts are quick to retype, because you list the steps and skip the arranging.",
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
      love: "**Finished-looking diagrams.** People praise the ready-made icons, the lines that stay connected and how easy it is to work on a diagram with a colleague.",
      miss: "**The same thing for less.** Some moved to a free app, and others ran into the free plan’s limits or fought to line shapes up.",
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
};
