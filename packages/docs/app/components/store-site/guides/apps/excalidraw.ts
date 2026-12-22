import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const excalidraw: AppGuide = {
  id: "excalidraw",
  name: "Excalidraw",
  path: "/apps/reviews/excalidraw/",
  title: "Excalidraw review: Can it replace Miro?",
  description:
    "Why would anyone want their diagrams to look unfinished? Because people argue with a sketch and nod along to a polished slide. Here’s how far Excalidraw’s rough look can take you, and when Miro is still worth paying for.",
  edition: "December 2026 · Excalidraw in a browser",
  choice: "A free, open-source whiteboard with a hand-drawn look",
  reason:
    "Excalidraw is the quickest way to draw something with other people. **You send a link and they join, with no account.** Miro does more once a workshop needs votes and a timer.",
  verdict: {
    intro:
      "Open Excalidraw and you’re drawing. There’s no sign-up page and no gallery to choose from, only a white page and a row of tools. Everything looks sketched by hand, including what your colleagues add beside you. **It’s made for working something out, not for presenting the answer.**",
    good: [
      "**The people you invite can draw too.** They open your link and a cursor with a name on it appears on the page. They don’t need an account or an app, and drawing together is free. One person says they’ve used it a lot for remote job interviews.",
      "**You can rearrange as you think.** Drag a step somewhere else and its arrows come along. Colors, line styles and fonts stay out of sight until you select something.",
      "**Typed text can give you a head start.** Paste in Mermaid text, perhaps from an AI assistant, and you get real shapes to move around. That works for flowcharts, sequences, Gantt charts and database tables.",
      "**It keeps going when the internet doesn’t.** Once you’ve opened Excalidraw in a browser, you can reload it without a connection and carry on alone. Miro says it has no plans to work offline.",
    ],
    bad: [
      "**A free drawing is only as safe as your browser.** Excalidraw keeps one there, and clearing your browser’s data can erase it. Save a file of anything you’d hate to redraw, or pay for Plus to get folders and online storage.",
      "**A big session needs a referee.** Nothing in Excalidraw counts votes or keeps time, and everyone with the live link can change the drawing. If some people should only watch, you need Plus or a separate copy.",
      "**It never looks finished.** You can straighten the lines and pick a plain font, but you can’t make one word bold. A customer or an auditor will still see a sketch.",
      "**Moving in means redrawing.** Neither Miro nor Excalidraw offers a way to move a whole board over, and a picture saved from another app arrives as one flat image. Mermaid text is the exception.",
    ],
  },
  window: {
    src: "/store-preview/guides/excalidraw-review/board-excalidraw.webp",
    width: 2880,
    height: 1800,
    alt: "A late flight plan in Excalidraw, with colored rows for operations, crew and passengers and two sticky notes",
  },
  slides: [
    {
      src: "/store-preview/guides/excalidraw-review/together-excalidraw.webp",
      alt: "The same plan in Excalidraw with a colleague’s named cursor beside a new sticky note",
      caption: "In Excalidraw, a named cursor shows who added the note.",
    },
    {
      src: "/store-preview/guides/excalidraw-review/style-excalidraw.webp",
      alt: "Excalidraw with one box selected and its color, line and font choices open on the left",
      caption: "Excalidraw shows its style choices when you select something.",
    },
    {
      src: "/store-preview/guides/excalidraw-review/pen-excalidraw.webp",
      alt: "A red pen circle around a question in the Excalidraw plan",
      caption: "Excalidraw’s pen is handy for circling the hard question.",
    },
  ],
  headline: "How does Excalidraw feel next to Miro?",
  body: "Excalidraw has almost nothing to learn. One short row of tools runs across the top, and the page is yours. **Style choices appear when you select something and leave when you don’t.** Miro keeps documents, tables, slides and votes on the same board. If you’re used to having those around, Excalidraw’s empty page can take a moment to accept.",
  result:
    "Arrows in Excalidraw hold on to their boxes, so you can rearrange a plan without redrawing the lines.",
  snag: "Excalidraw’s arrows can be too keen and grab a shape you didn’t mean. Hold Ctrl while you draw to stop that.",
  comparison: "Features",
  tradeoff:
    "Sketching, sharing and simple flowcharts are all in Excalidraw. **What’s missing is everything around the drawing**: votes, a timer, thousands of templates and a place to keep fifty boards. Miro has those, though several need a paid plan.",
  compatibility: {
    heading: "Can a teammate pick up your Excalidraw drawing?",
    body: "If they use Excalidraw, yes, completely. **The saved file opens with every shape still editable**, and a picture can carry the drawing inside it if you turn on “Include drawing data”. For anyone else, send a PNG or an SVG. **Neither maker offers a way to move a whole board between Miro and Excalidraw**, though a diagram made from Mermaid text can cross as text. Shapes copied from tldraw arrive as plain words, and an SVG or PNG from another app arrives as one flat picture. Save old Miro boards as PDFs and redraw the ones you still use. Do that before you cancel a paid plan, because free Miro exports are low resolution and carry a watermark.",
    evidence: {
      label: "What each Excalidraw plan can export",
      href: "https://plus.excalidraw.com/pricing",
    },
  },
  takeaway:
    "**Switch to Excalidraw for thinking, explaining and small-group sketching.** It asks nothing of the people you invite, and that matters more than any missing feature. **Stay with Miro for workshops** with votes, timers and a crowd, or for a board a team will live in for months. Miro changed owners in October 2026 and cut many jobs in December, though it says nothing changes for customers. If that worries you, try your next small meeting in Excalidraw.",
  feedback:
    "Excalidraw’s user feedback grade comes from Hacker News, where programmers gather. People who run workshops for a living may see Miro differently. What we say about Miro comes from its own pages and the people who use it, because we haven’t used it ourselves. Some grades are still missing, so there’s no overall grade.",
  original: "miro",
  stories: [
    {
      kind: "story",
      id: "join-without-signing-up",
      heading: "Can someone join your Excalidraw board without signing up?",
      blocks: [
        {
          text: [
            "Yes, and this is the best reason to use Excalidraw. **You send a link, they open it, and you’re drawing together.** That suits a job interview, a client call or a quick question from another team. In Miro, guests can only look on the free plan, and editing without an account starts with Starter.",
          ],
        },
        {
          images: [
            {
              label: "Excalidraw",
              src: "/store-preview/guides/excalidraw-review/together-excalidraw.webp",
              alt: "The same plan in Excalidraw with a colleague’s named cursor beside a new sticky note",
              width: 2880,
              height: 1800,
            },
            {
              label: "Miro",
              src: "/store-preview/guides/excalidraw-review/sticky-notes-miro.webp",
              alt: "Miro’s own picture of a brainstorm, with rows of colored sticky notes and three named cursors",
              width: 1600,
              height: 1200,
            },
          ],
        },
        {
          text: [
            "**Works well:** Excalidraw’s sessions are encrypted, and its makers say even their server can’t read your drawing.",
          ],
        },
        {
          text: [
            "**Falls short:** Everyone with the live link can edit. If people should only look, send a fixed copy or pay for Plus.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Miro picture from its maker",
          href: "https://miro.com/brainstorming/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "typed-flowchart",
      heading: "Can Excalidraw turn text into a flowchart?",
      blocks: [
        {
          text: [
            "Yes. Paste a few lines of Mermaid text and Excalidraw turns them into shapes. **You skip the tedious first draft and keep control of the final layout.** It’s also a neat way to use a diagram an AI assistant wrote for you.",
          ],
        },
        {
          images: [
            {
              label: "Excalidraw",
              src: "/store-preview/guides/excalidraw-review/mermaid-import-excalidraw.webp",
              alt: "Excalidraw’s Mermaid window, with ten lines of text on the left and the flowchart they make on the right",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "**Works well:** Flowcharts, sequences, database tables and several other types become real shapes with real text.",
          ],
        },
        {
          text: [
            "**Falls short:** In Excalidraw, it’s a one-way trip. Change the drawing and your original text stays as it was. Miro accepts Mermaid text too, and says it can turn your edits back into text, so it’s the better fit if you need to keep both in step.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "How Miro handles Mermaid text",
          href: "https://miro.com/mermaid-diagram/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "customer-ready",
      heading: "Can Excalidraw make a diagram for a customer?",
      blocks: [
        {
          text: [
            "This is where people disagree. **You can straighten the lines and pick a plain font, but the result never looks like a formal document.** For a workshop or a design review, that’s a strength. One person who draws at work says the look “makes it clear designs are rough and not blueprints”. Miro’s shapes look finished from the start.",
          ],
        },
        {
          images: [
            {
              label: "Excalidraw",
              src: "/store-preview/guides/excalidraw-review/board-excalidraw.webp",
              alt: "A late flight plan in Excalidraw, with colored rows for operations, crew and passengers and two sticky notes",
              width: 2880,
              height: 1800,
            },
            {
              label: "Miro",
              src: "/store-preview/guides/excalidraw-review/flowchart-miro.webp",
              alt: "Miro’s own picture of an order flowchart with neat purple, blue and yellow shapes",
              width: 1600,
              height: 1200,
            },
          ],
        },
        {
          text: [
            "**Works well:** You control every position, line and color in Excalidraw.",
          ],
        },
        {
          text: [
            "**Falls short:** You can’t make one word bold inside a box. For a contract or an audit, use a formal diagram app.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Miro picture from its maker",
          href: "https://miro.com/flowchart/",
        },
        ", ",
        {
          text: "The person who likes the rough look",
          href: "https://news.ycombinator.com/item?id=47571719",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "many-drawings",
      heading: "Can Excalidraw keep lots of drawings organized?",
      blocks: [
        {
          text: [
            "Only if you do the organizing, or pay. **Free Excalidraw keeps one drawing in your browser, and clearing your browser can erase it.** Save each one as a file in a folder you trust. Plus adds folders and cloud storage, which is the real reason to pay for it. Miro’s free plan keeps your three newest boards editable.",
          ],
        },
        {
          images: [],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "What Excalidraw’s free version and Plus include",
          href: "https://plus.excalidraw.com/pricing",
        },
        ", ",
        {
          text: "Miro’s plans",
          href: "https://miro.com/pricing/",
        },
        ".",
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Is Excalidraw really free?",
      "**Yes. Drawing, saving pictures and working together are free, with no account.** Excalidraw Plus costs $6 a month per person paid yearly, or $7 paid monthly. It adds folders, comments, presentations, cloud storage, and PDF and PowerPoint export.",
      "Excalidraw’s prices",
      "https://plus.excalidraw.com/pricing",
    ],
    [
      "Is Excalidraw Plus or Miro better value for a team?",
      "**The prices are close.** Miro’s Starter plan costs $8 a month per person paid yearly and includes votes and a timer. Excalidraw Plus is a little cheaper and simpler.",
      "Miro’s prices",
      "https://miro.com/pricing/",
    ],
    [
      "Can I lose my work in Excalidraw?",
      "**Yes, if you rely on the browser alone.** Clearing your browser’s data can erase the drawing it was keeping. Save a file when you finish something you care about.",
      "What Excalidraw’s free version includes",
      "https://plus.excalidraw.com/pricing",
    ],
    [
      "Can I use Excalidraw for private work?",
      "Live sessions are encrypted, according to its makers. A company can also run Excalidraw on its own server, though **live sharing there takes extra setup** and some people struggle with it.",
      "Running Excalidraw on your own server",
      "https://plus.excalidraw.com/docs/self-hosting/excalidraw-open-source-selfhosting",
    ],
    [
      "Does Excalidraw work offline?",
      "**Yes, once you’ve opened it in that browser.** You can reopen the page with no connection and keep drawing. Drawing together still needs the internet.",
      "Excalidraw’s features",
      "https://github.com/excalidraw/excalidraw",
    ],
    [
      "Can AI draw for me in Excalidraw?",
      "The free version includes **ten AI requests a day**. You can also ask any assistant for Mermaid text and paste that in.",
      "Excalidraw’s AI limits",
      "https://plus.excalidraw.com/pricing",
    ],
  ],
  reports: [
    {
      name: "Miro",
      love: "**One place for everything.** People keep diagrams, retrospectives and early ideas on the same board, and remote teams say it helps everyone take part.",
      miss: "**Finding things again on a big board.** Others mention the price, slow loading and too many features.",
      quotes: [
        {
          text: "It was basically a swiss-army knife type tool which could be applied in so many situations.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49644282",
        },
        {
          text: "I can never find what others have drawn nearly as quickly as I can find test in a 1D document.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=34761577",
        },
        {
          text: "I use Miro at work and it is _awful_ on an unreliable internet connection, like on trains in the UK.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41133845",
        },
      ],
    },
    {
      name: "Excalidraw",
      love: "**Speed and calm.** People open it, sketch the idea and share it without asking anyone to sign up.",
      miss: "**More polish for detailed or formal diagrams** comes up most. Others want an easier way to keep many drawings organized, bold text and better-behaved arrows.",
      quotes: [
        {
          text: "No login required, so I've used it a lot for remote job interviews.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38002948",
        },
        {
          text: "In excalidraw I can be satisfied with good-enough design.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45613203",
        },
        {
          text: "I use excalidraw a lot and it's hard to manage different drawings.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47576371",
        },
        {
          text: "It also looks very unprofessional so if you ever have to write customer-facing diagrams, you have tool fragmentation.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47577014",
        },
      ],
    },
  ],
};
