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
    review: {
      intro:
        "Miro is one huge board that never runs out of room. You put sticky notes, arrows, documents and tables wherever you like, and other people’s cursors move around you as they work. There’s a lot of it, so **expect to ignore half the buttons at first**.",
      good: [
        "**A meeting and its results stay in one place.** Collect ideas on sticky notes, group them, then turn the best ones into a table or a task board without opening another app. Remote teams use it this way for planning and for looking back on a project.",
        "**You rarely start from a blank page.** Miro lists more than 7,000 templates, so there’s probably a board for the meeting you’re about to run.",
        "**Its arrows go where you want them.** One person reckons they lost hundreds of hours to arrows in draw.io, and says that in Miro “they always just work”.",
      ],
      bad: [
        "**An invitation can add to your bill.** On a paid plan, each person who joins your team takes a paid seat, and some people only noticed when the bill came. Ask who’s allowed to invite others before you share a board widely.",
        "**Big boards turn into a maze.** When a dozen people have added notes in every direction, there’s no top or bottom to scan. You zoom out, squint and zoom back in.",
        "**A bad connection stops you.** Miro says it has no plans to work offline, so don’t count on it for a train ride or a venue with weak Wi-Fi.",
      ],
      quotes: [
        {
          kind: "good",
          text: "It was basically a swiss-army knife type tool which could be applied in so many situations.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49644282",
        },
        {
          kind: "good",
          text: "It's been particularly helpful for us as a remote team.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=33537679",
        },
        {
          kind: "good",
          text: "I love endless canvas tools like Miro because I can actually work with ideas.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=36724454",
        },
        {
          kind: "bad",
          text: "I can never find what others have drawn nearly as quickly as I can find test in a 1D document.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=34761577",
        },
        {
          kind: "bad",
          text: "Miro is way too slow and clunky.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40053536",
        },
      ],
      link: ["Visit Miro", "https://miro.com/"],
      questions: [
        {
          q: "Will I lose my Miro boards if I stop paying?",
          a: "No, but most of them will lock. On the free plan you can only edit your team’s three newest boards, and the rest are there to look at. Private boards lock too. Save sharp copies before your plan ends, because free exports are low resolution.",
          sources: [
            [
              "Miro on leaving a paid plan",
              "https://help.miro.com/hc/en-us/articles/26543985153298-Downgrade-your-plan-reference",
            ],
            [
              "Miro on locked boards",
              "https://help.miro.com/hc/en-us/articles/360017731453-The-board-is-locked",
            ],
            [
              "Miro on exporting",
              "https://help.miro.com/hc/en-us/articles/360017572754-How-to-export-your-board",
            ],
          ],
        },
        {
          q: "Do I pay for everyone I share a Miro board with?",
          a: "It depends how you share it. A person who joins your team takes a paid seat. Someone who opens a public link as a visitor doesn’t, and visitors can edit from the Starter plan up. The Business plan adds free guests for clients and partners.",
          sources: [
            ["Miro’s prices", "https://miro.com/pricing/"],
            [
              "A Hacker News post",
              "https://news.ycombinator.com/item?id=38651722",
            ],
          ],
        },
        {
          q: "Can ChatGPT or Claude work with my Miro boards?",
          a: "Yes. Miro has a connection for AI apps, so an assistant can read a board or draw a diagram on it. The daily limit is 100 requests on Free, 500 on Starter and more above that. One team drafts a solution this way, then talks it through on the board.",
          sources: [
            ["Miro’s prices", "https://miro.com/pricing/"],
            [
              "A Hacker News post",
              "https://news.ycombinator.com/item?id=47110882",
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
      review: {
        intro:
          "Excalidraw is a blank page with one short row of tools across the top. Whatever you draw comes out wobbly, as if you’d used a marker on a whiteboard. After Miro, **it can feel like someone cleared the room**.",
        good: [
          "**Nobody has to sign up to help you.** Send a link, and a client or a colleague is drawing beside you a moment later. However many people join, there’s no seat to pay for.",
          "**The rough look keeps people talking about the idea.** One person who uses it a lot at work says it makes clear that a design is a draft. That’s handy when you want opinions, not approval.",
          "**The picture you send can still be changed.** Turn on “Include drawing data” when you save a PNG. Drop that picture back into Excalidraw later and every shape is editable again.",
        ],
        bad: [
          "**You’ll run the workshop yourself.** Excalidraw has no votes and no timer, so you count hands and watch the clock.",
          "**It won’t look after your old boards.** The free version holds one drawing at a time in your browser, and clearing the browser can erase it. If you leave Miro with 40 boards, you’ll need a folder of files or the paid Plus plan.",
          "**Text and tables are basic.** You can’t make one word bold, and there’s no table to drop in. Both are on the makers’ list, but they aren’t here yet.",
        ],
        quotes: [
          {
            kind: "good",
            text: "No login required, so I've used it a lot for remote job interviews.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=38002948",
          },
          {
            kind: "good",
            text: "I can do back-of-the-napkin drawing sessions with my peers in realtime…",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=38504997",
          },
          {
            kind: "bad",
            text: "Yeah I used Excalidraw for a while, but once the novelty of the sketchy look wears off it's really a very basic drawing program.",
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
            q: "Do I need Excalidraw Plus?",
            a: "No, not to draw or to work with other people. Pay for Plus, from $6 a month per person billed yearly, when you want your drawings kept in folders online, comments, or slides you can present.",
            sources: [
              ["Excalidraw’s plans", "https://plus.excalidraw.com/pricing"],
            ],
          },
          {
            q: "Can I make Excalidraw look less hand-drawn?",
            a: "Yes, partly. Select a shape to straighten its lines, and pick the plain font for text. It gets tidier, though it still won’t look like Miro’s finished shapes.",
            sources: [
              [
                "Excalidraw’s project page",
                "https://github.com/excalidraw/excalidraw",
              ],
            ],
          },
          {
            q: "Is my drawing private in Excalidraw?",
            a: "Yes, in the free version. A drawing you make alone stays in your browser. Live sessions are encrypted so that even Excalidraw’s server can’t read them, but anyone who has the link can join. Plus stores your drawings on its own servers.",
            sources: [
              [
                "Excalidraw’s project page",
                "https://github.com/excalidraw/excalidraw",
              ],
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
      review: {
        intro:
          "Mermaid Live Editor is a page split in two, with your text on one side and the drawing on the other. Type that the crew tells the gate, and two boxes with an arrow appear. **It feels more like writing a list than using a whiteboard.**",
        good: [
          "**Changing a diagram is like fixing a sentence.** Add a step in the middle and everything else moves over to make room. You never nudge a box again.",
          "**The diagram can live inside your documents.** Paste the same text into a page on GitHub and it shows up as a drawing. Your team can then update the words and the picture together.",
          "**An AI assistant can write the first draft.** Ask for your process as Mermaid text, paste it in, and correct what it got wrong.",
        ],
        bad: [
          "**You can’t drag anything.** You can type a row and column for a box, but that’s fiddly, and a big flowchart can come out tangled.",
          "**It’s a page for one person.** There are no sticky notes, no pen and no shared cursors. If you send someone the link, they get their own copy.",
          "**One typo stops the drawing.** The last good version fades until you fix the line it points to. That’s a nuisance with a whole team watching your screen.",
        ],
        quotes: [
          {
            kind: "good",
            text: "…honestly I can go on mermaid.live and have a fairly complex flow sketched out in minutes",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/jaime-taco.bsky.social/post/3mezd2hfvbc2u",
          },
          {
            kind: "good",
            text: "…it lets me generate my diagrams in code rather than drawing them out by hand, which means I can version control them…",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=43351613",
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
            q: "Can I use a Mermaid diagram in Miro?",
            a: "Yes. Paste the text into Miro and it draws the diagram, even on the free plan. Miro keeps its own layout until you switch the diagram to free-form. Then you can move a flowchart’s shapes, but editing the text no longer updates them.",
            sources: [
              [
                "Miro on Mermaid",
                "https://help.miro.com/hc/en-us/articles/37794558249234-Create-Mermaid-diagrams",
              ],
              ["Miro’s Mermaid page", "https://miro.com/mermaid-diagram/"],
            ],
          },
          {
            q: "Is what I type in Mermaid Live Editor private?",
            a: "Yes, mostly. Your diagram stays in your browser and in the page’s link, so be careful who gets that link. A few buttons, such as the AI repair and some export links, send it to other services. The page marks them when you point at them.",
            sources: [
              [
                "Mermaid Live Editor’s privacy note",
                "https://github.com/mermaid-js/mermaid-live-editor/blob/develop/src/lib/components/Privacy.svelte",
              ],
            ],
          },
        ],
      },
    },
  },
};
