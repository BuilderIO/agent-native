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
    review: {
      intro:
        "Lucidchart feels like office software for diagrams. You drag neat shapes from a library beside the page, and the lines between them stay connected as you move things around. **It’s made for work you’d show a customer or a manager.**",
      good: [
        "**The shapes you need are already there.** Look for a server, a decision box or an Amazon cloud icon, and it’s in the library. The fuller sets need a paid plan.",
        "**It can draw from what you already have.** Give it a spreadsheet of names and managers and it can build the org chart. Give it a database’s structure and it can draw the tables. Both work on the free plan.",
        "**Two people can work on one diagram.** You see each other’s changes live and leave comments beside a shape, so the diagram doesn’t go around by email.",
      ],
      bad: [
        "**The free plan ends sooner than you’d think.** You get three diagrams with 75 shapes in each. A single detailed process can use up its 75 before you’ve started a second one.",
        "**The $9 plan leaves out things you’d expect.** Going back to an earlier version, working inside Confluence and using the iPhone or iPad app all start with Team, at $10 a month per person. On cheaper plans, iPhone and iPad users have to use the browser. Both prices are for paying yearly. Check the smallest team size it’ll sell you before you buy.",
        "**A forgotten trial turns into a bill.** The paid plan starts when the seven days run out, and Lucid’s policy is not to give refunds. Put the end date in your calendar.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I just threw something together in 5 minutes that would have me gouging out my eyes if I had tried to do it in Visio.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/getwired.com/post/3lrqg33ghv22g",
        },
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
          q: "Do I need a credit card to try Lucidchart?",
          a: "It depends what you want to try. The free plan doesn’t need one. The seven-day trial of the paid features asks for a card, so cancel before the week is over if you don’t want to pay.",
          sources: [
            [
              "Lucidchart’s sign-up page",
              "https://www.lucidchart.com/users/registerLevel",
            ],
            [
              "Lucid on charges",
              "https://help.lucid.co/hc/en-us/articles/360049387092-Lucid-charges",
            ],
          ],
        },
        {
          q: "Can Lucidchart draw my database for me?",
          a: "Yes. You bring in the structure of your database and it draws the tables, even on the free plan. It can write SQL from a diagram too, but it leaves out the links between tables, so you’d add those yourself.",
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
        "Excalidraw is a free whiteboard that makes every drawing look sketched by hand.",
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
      review: {
        intro:
          "Excalidraw is a blank page with one short row of tools across the top. Whatever you draw comes out wobbly, as if you’d used a marker on a whiteboard. **Next to Lucidchart it looks unfinished, and that’s on purpose.**",
        good: [
          "**You can start before the other person has signed up.** Send a link and they’re drawing beside you, with no account and no plan to choose.",
          "**It still feels like drawing a diagram.** You put every box where you want it, and its arrows follow when you move it. That’s the part of Lucidchart most people use.",
          "**It turns typed text into shapes for free.** Paste in a Mermaid flowchart, perhaps from an AI assistant, and you get boxes you can move. Some other kinds arrive as a flat picture. Lucidchart charges for this.",
        ],
        bad: [
          "**It can look too casual.** You can straighten the lines and switch to a plain font, but nobody will mistake it for a formal document. One person sketches in Excalidraw and keeps Lucidchart for anything formal.",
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
            a: "Yes. Excalidraw has a public collection of shape libraries made by its users, and it includes sets for AWS, Azure and business process diagrams. Add one with a click and it stays beside your page.",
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
            a: "No, not directly. The free version saves PNG and SVG pictures, and PDF needs Plus. You can put the picture in a document and save that as a PDF instead.",
            sources: [
              ["Excalidraw’s plans", "https://plus.excalidraw.com/pricing"],
            ],
          },
          {
            q: "Can I present from Excalidraw?",
            a: "Yes, with Plus, which turns parts of your drawing into slides. It costs $6 a month per person, billed yearly. On the free version, share your screen and zoom in as you talk.",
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
      review: {
        intro:
          "Mermaid Live Editor is a page split in two, with your text on one side and the drawing on the other. Type that the picker tells the shipper, and two boxes with an arrow appear. After Lucidchart, **the odd part is that you never touch the shapes**.",
        good: [
          "**One more step doesn’t mean an afternoon of dragging.** Type the new step and the rest of the diagram moves to make room for it.",
          "**Each team gets its own lane.** Start your text with the word “swimlane” and Mermaid sorts the steps by who does them. That’s the kind of flowchart many people open Lucidchart for.",
          "**You can draw and save without an account.** There’s no shape limit, and a PNG or an SVG is ready as soon as it looks right. Only the AI help asks you to sign up.",
        ],
        bad: [
          "**You can’t drag anything.** You can type a row and column for a box, but that’s fiddly, and a big flowchart can come out tangled. For a diagram you’ll print and hang on a wall, use something else.",
          "**Nobody can work on it with you.** Your link gives the other person a copy, so you’d have to swap versions.",
          "**Styling takes reading.** Colors and icons are more words to type. There’s no panel of choices like Lucidchart’s.",
        ],
        quotes: [
          {
            kind: "good",
            text: "…it lets me generate my diagrams in code rather than drawing them out by hand, which means I can version control them…",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43351613",
          },
          {
            kind: "good",
            text: "I also find mermaid.live to be great for embedding diagrams in GitHub PRs.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/catharz.bsky.social/post/3lku7da4iwk2x",
          },
          {
            kind: "bad",
            text: "If only I could drag and drop to reposition nodes in the preview window of the live editor.",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/2gd4.me/post/3m6glkb7on22v",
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
            a: "Yes, if you pay for Lucidchart. It draws 11 kinds of Mermaid diagram. Edit the text to change one, or choose “Disconnect from code” to get shapes you can move. Flowcharts with lanes aren’t on its list.",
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
      intro: "drawDB is a free designer for databases, and only databases.",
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
      review: {
        intro:
          "drawDB is a drawing board for database tables and nothing else. Each table is a card you can drag, with its columns listed inside and lines running to the tables it depends on. If your Lucidchart account is mostly database diagrams, **you’ll feel at home quickly**.",
        good: [
          "**Your drawing becomes a working database.** drawDB writes the SQL for the tables and the links between them. Its PostgreSQL can rebuild your tables, keys and links. Check default values and indexes yourself.",
          "**It spots mistakes that a drawing app can’t.** Forget to give a table a primary key and drawDB lists it as a problem.",
          "**You can draw as many tables as you like.** There’s no shape limit and no account. We opened one with more than 150 tables.",
        ],
        bad: [
          "**It only does databases.** You’ll need another app for flowcharts, org charts and everything else you drew in Lucidchart.",
          "**Your work lives in one browser.** Clear it and your diagrams can go too, so save a file. Keeping them online costs $14 a month with Solo Pro.",
          "**It can miss parts of your database.** When you open a SQL file, drawDB brings in the tables but skips saved views. Count what arrived before you trust the picture.",
        ],
        quotes: [
          {
            kind: "good",
            text: "…could not find a tool to do it that didn't have a ridiculous limit of 10 Tables on the Free Tier. But this Project does it astoundingly well",
            source: "Bluesky, 2025",
            url: "https://bsky.app/profile/tomellm.bsky.social/post/3lnvj3wjbxk2l",
          },
          {
            kind: "good",
            text: "I'm really enjoying its simplicity. It is lightweight, looks great, and lets you export SQL scripts directly.",
            source: "LinkedIn, 2026",
            url: "https://www.linkedin.com/posts/jaci-turazzi-dba_drawdb-database-opensource-activity-7414330411679420416-9Agz",
          },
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
            a: "Yes. Open a SQL file, or run one read-only query that drawDB gives you and paste back the answer. It never connects to your database or asks for a password.",
            sources: [
              [
                "drawDB’s prices and questions",
                "https://www.drawdb.app/pricing",
              ],
            ],
          },
          {
            q: "Is it safe to share a private design from drawDB?",
            a: "No, not with the Share button. A copy can go online as soon as that window opens, and taking it down may not work. Send the saved file or a picture instead.",
            sources: [
              [
                "drawDB’s Share window code",
                "https://github.com/drawdb-io/drawdb/blob/main/src/components/EditorHeader/Modal/Share.jsx",
              ],
            ],
          },
          {
            q: "Can I bring a Lucidchart database diagram into drawDB?",
            a: "Yes, with some repair work. Export the SQL from Lucidchart and open it in drawDB. Lucidchart leaves out the links between tables, so you’ll need to draw those again.",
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
};
