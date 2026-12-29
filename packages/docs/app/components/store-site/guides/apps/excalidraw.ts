import {
  clipSlide,
  excalidrawAccess,
  excalidrawJoinLive,
  excalidrawManyDrawings,
  excalidrawCustomerReady,
  excalidrawPlan,
  excalidrawStroke,
  excalidrawTypedFlowchart,
} from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const excalidraw: AppGuide = {
  id: "excalidraw",
  name: "Excalidraw",
  path: "/apps/reviews/excalidraw/",
  title: "Excalidraw review 2027: Can it replace Miro?",
  description:
    "Excalidraw is a free whiteboard with a hand-drawn look that turns a short flowchart into boxes you can move. Miro offers voting and a timer for workshops on paid plans.",
  edition: "December 23, 2026 · Free Excalidraw web editor",
  choice: "A free, open-source Miro alternative with a hand-drawn look",
  reason:
    "**Choose Excalidraw for a quick sketch.** Miro has more tools for running a workshop and tracking the work afterward.",
  verdict: {
    intro:
      "**Excalidraw** is a good fit for sketching with teammates. For a workshop with votes and timers, you’ll need another tool alongside it.",
    good: [
      "**Guests join by link and draw without an account.**",
      "**Start from an outline.** Convert a short Mermaid flowchart into shapes you can edit.",
      "**Highlight one decision.** Change a single box’s color and outline without restyling the whole diagram.",
      "**Share a static copy.** PNG and SVG exports let someone see the diagram without opening the editor.",
      "**Pick up where you left off.** A moved box and its attached arrows stayed in place after an online reload.",
    ],
    bad: [
      "**Free Excalidraw keeps only one drawing in the browser.** Clearing browser data can erase it, and online folders require Plus.",
      "**A workshop needs extra tools.** Excalidraw’s free plan doesn’t list voting or a timer. You’ll need to count votes and keep time yourself.",
      "**Text formatting is limited.** You can straighten the lines and pick a plain font, but you can’t make one word bold inside a label.",
      "**Keep your Miro originals.** If you still need to change a board, keep it in Miro and start your next sketch in Excalidraw.",
    ],
  },
  slides: [
    {
      src: "/store-preview/guides/miro-alternatives/board-excalidraw.webp",
      alt: "An Excalidraw flowchart showing what operations, crew and passengers do when a flight runs late",
    },
    clipSlide(excalidrawPlan),
    clipSlide(excalidrawStroke),
    clipSlide(excalidrawAccess),
  ],
  headline: "How does Excalidraw feel next to Miro?",
  body: "**Excalidraw keeps the canvas clear until you select a shape to edit.** Miro lists tables and documents among its board tools, while Excalidraw leaves you to track tasks elsewhere after the meeting.",
  result:
    "Search helps you find the right step to revise without scanning the entire drawing.",
  snag: "One user reports arrows attaching to the wrong box. Excalidraw’s own tool hint suggests holding Ctrl to stop that.",
  comparison: "Features",
  tradeoff:
    "Excalidraw’s shape libraries give you a starting point for a sketch. **Miro goes further with templates, task boards and slides**, so a team can run more of the project on the same board.",
  compatibility: {
    heading: "Can a teammate pick up your Excalidraw drawing?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "The grade covers only opening Mermaid flowcharts. You can bring over a flowchart from Miro, but you can’t import a whole board.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Drawing sent to a teammate (PNG/SVG export)",
          cells: [
            {
              status: "verified",
              text: "Editable with Embed scene on",
              source:
                "https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/data/blob.ts",
            },
            "Drag the PNG or SVG onto a blank Excalidraw canvas. Without the embedded scene, the drawing moves as one image.",
          ],
        },
        {
          app: "Mermaid flowcharts (.mmd)",
          cells: [
            { status: "verified", text: "10 of 10 opened" },
            "Paste the text into Excalidraw’s Mermaid tool to get editable boxes and arrows. We used published files in the format Miro exports and didn’t test the return trip.",
          ],
        },
        {
          app: "Mermaid text source after editing the drawing",
          cells: [
            { status: "missing", text: "Source didn’t update" },
            "**Keep the Mermaid text up to date separately.** Editing a converted diagram won’t update the original Mermaid text (in our check with Excalidraw’s conversion library, changing a label left the source text unchanged).",
          ],
        },
      ],
    },
    body: "**Turn on Embed scene if a teammate needs to edit your PNG or SVG in Excalidraw.** With it on, we could change the text and move the rectangle separately in both formats. With it off, we could only move the drawing as a whole.",
    evidence: {
      label: "What each Excalidraw plan can export",
      href: "https://plus.excalidraw.com/pricing",
    },
  },
  takeaway:
    "**Choose Excalidraw to work out a plan with a small group.** Guests can join a free session by link without an account.\n\nYou can move the steps as the plan changes.\n\n**Keep Miro for workshops with votes and a timer**, or when the team needs to return to a board full of tasks and documents.",
  feedback:
    "We joined the same free drawing in two signed-out Chrome profiles on one Mac. The guest reopened the link within seconds while the host stayed connected. For offline work, we checked Excalidraw’s documentation and code.",
  method: [
    [
      "What we say about Miro comes from its own pages and the people who use it. Prices come from each maker’s plans.",
    ],
    [
      "Most of Excalidraw’s user feedback comes from Hacker News, where programmers gather.",
    ],
    [
      "Miro had updates in at least 11 of the 12 months. Homebrew records version 0.11.134 on March 1, 2026. We couldn’t verify January, but either way the grade is A.",
    ],
    [
      "We exported the same drawing as PNG and SVG with Embed scene on and off in the self-hosted web app. We started Chromium on Linux separately for each file and dropped it onto a blank canvas. We didn’t use File > Open. Only the Mermaid test counts toward the Compatibility grade.",
    ],
  ],
  original: "miro",
  performance:
    "Excalidraw reopened a crowded board almost instantly from the browser. Miro loaded it over the internet in just over three seconds. Smaller boards may feel much closer.",
  stories: [
    {
      kind: "story",
      id: "join-without-signing-up",
      heading: "Is the free version enough for a team meeting?",
      blocks: [
        {
          text: [
            "**Guests can join by link and draw without an account.** Excalidraw says it encrypts shared sessions end to end.",
          ],
        },
        {
          text: [
            "A shape the guest drew appeared on the host’s canvas. When the guest closed the tab and reopened the link, the shape was still there. The host stayed connected, so we can’t say what happens after everyone leaves.",
          ],
        },
        {
          text: [
            "Miro offers visitor editing from Starter up. Its paid workshop tools let you run a timer and collect votes.",
          ],
        },
        {
          text: [
            "For a client who only needs to look, Excalidraw offers a read-only link. A live view-only link requires Plus.",
          ],
        },
      ],
      clip: excalidrawJoinLive,
    },
    {
      kind: "story",
      taskGuide: {
        path: "/apps/guides/mermaid-to-excalidraw/",
        task: "editing a Mermaid flowchart in Excalidraw",
      },
      id: "typed-flowchart",
      heading: "Can you turn a written plan into an editable diagram?",
      blocks: [
        {
          text: [
            "**Excalidraw turns a simple Mermaid flowchart into editable shapes.** When we move the “Request access” box, the “No” arrow follows it.",
          ],
        },
        {
          text: [
            "For a presentation, you can finish the diagram on the canvas. If your team keeps the diagram in a document, edit the Mermaid text there first.",
          ],
        },
        {
          text: [
            "Canvas edits don’t update the Mermaid source. When we changed a label in Excalidraw’s conversion library, the original text stayed the same.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Excalidraw’s Mermaid converter",
          href: "https://github.com/excalidraw/mermaid-to-excalidraw",
        },
        ".",
      ],
      clip: excalidrawTypedFlowchart,
    },
    {
      kind: "story",
      taskGuide: {
        path: "/apps/guides/excalidraw-dark-mode/",
        task: "using Excalidraw dark mode without color issues",
      },
      id: "customer-ready",
      clip: excalidrawCustomerReady,
      heading: "Is a sketch clear enough to send to a client?",
      blocks: [
        {
          text: [
            "**A sketch invites feedback on an unfinished design.** One Excalidraw user says the look “makes it clear designs are rough and not blueprints”.",
          ],
        },
        {
          text: [
            "Here the first question for a client is who should handle an outage. For a final handoff, you can straighten the lines and choose a plain font. You can’t make one word bold inside a label, but you can highlight a whole step. Select two boxes and change the stroke color to tint both outlines and their labels at once.",
          ],
        },
        {
          images: [
            {
              label: "Excalidraw",
              detail: "who answers a support ticket during an outage",
              src: "/store-preview/samples/ticket-excalidraw.webp?v=0b9e372a2a",
              alt: "A support ticket goes to the on-call engineer during an outage and to the support queue otherwise. Both paths end with a reply to the customer.",
              width: 1100,
              height: 1100,
            },
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "The person who likes the rough look",
          href: "https://news.ycombinator.com/item?id=47571719",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "arrows-stay-attached",
      heading: "Do arrows stay connected when you move a step?",
      blocks: [
        {
          text: [
            "Move the Triage box up and **both arrows follow it.** The links to File report and Ship fix stay intact. Miro is a better fit if the team also needs to track the resulting tasks on the board.",
          ],
        },
        {
          images: [
            {
              label: "Excalidraw",
              src: "/store-preview/samples/excalidraw-moved.png",
              alt: "A three-step bug triage flowchart in Excalidraw after dragging the Triage box upward, with the arrows from File report and to Ship fix still attached",
              width: 2400,
              height: 1380,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "many-drawings",
      heading: "Where should you keep a collection of drawings?",
      blocks: [
        {
          text: [
            "**Miro’s free plan keeps three boards editable, making it easier to revisit them each week.** Free Excalidraw remembers only one drawing in the browser, while Plus adds online folders.",
          ],
        },
      ],
      clip: excalidrawManyDrawings,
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
  notes: {
    "from-text":
      "Both Miro and Excalidraw turn Mermaid text into a diagram with shapes you can move.",
    guests:
      "Excalidraw’s code lets a guest join by link without an account. Miro lists visitor editing from Starter up.",
    together: "Both let people draw on the same board at the same time.",
    templates:
      "Miro lists more than 7,000 templates. Excalidraw offers libraries of shapes.",
    "sticky-notes": "Both have a sticky note tool.",
    "place-shapes": "Both let you drag a box into place.",
    "keep-boards":
      "Miro’s free plan lets you edit three boards. Free Excalidraw keeps one drawing in the browser. Plus adds folders.",
    tasks: "Miro includes task boards.",
    tables:
      "Miro lists tables as a feature. In the Agent-Native version of Excalidraw, the Paste table mod turns copied spreadsheet cells into an editable table.",
    ai: "Excalidraw allows ten free requests a day.",
    offline:
      "Excalidraw lists offline support for its web app. Miro says it isn’t planning an offline mode.",
    "open-source": "Excalidraw uses the MIT license.",
  },
  studies: {},
  questions: [
    [
      "Is Excalidraw really free?",
      "**Yes.** You can start drawing without signing in. Excalidraw lists collaboration on its free plan. Excalidraw Plus costs $6 a month per person paid yearly, or $7 paid monthly. It adds folders, comments, presentations, cloud storage, and PDF and PowerPoint export.",
      "Excalidraw’s prices",
      "https://plus.excalidraw.com/pricing",
    ],
    [
      "Should a team choose Excalidraw Plus or Miro?",
      "**Choose by what your team needs.** Excalidraw Plus adds folders and comments. Miro lists voting and a timer from Starter up.",
      "Miro’s plans",
      "https://miro.com/pricing/",
    ],
    [
      "Can I lose my work in Excalidraw?",
      "**Yes, if you rely on the browser alone.** Clearing your browser’s data can erase the single drawing it keeps.",
      "What Excalidraw’s free version includes",
      "https://plus.excalidraw.com/pricing",
    ],
    [
      "Can I use Excalidraw for private work?",
      "Excalidraw says its live sessions are encrypted end to end. Keep the invitation within the group. Its self-hosting guide describes the extra setup for running shared sessions on your own server.",
      "Running Excalidraw on your own server",
      "https://plus.excalidraw.com/docs/self-hosting/excalidraw-open-source-selfhosting",
    ],
    [
      "Does Excalidraw work offline?",
      "**Excalidraw lists offline support for its web app.** Our drawing survived a reload while online, though we haven’t tested reloading offline.",
      "Excalidraw’s features",
      "https://github.com/excalidraw/excalidraw",
    ],
    [
      "Can AI draw for me in Excalidraw?",
      "The free version includes **ten AI requests a day**. You can also ask an assistant for Mermaid text and enter it in the Mermaid tool.",
      "Excalidraw’s AI limits",
      "https://plus.excalidraw.com/pricing",
    ],
  ],
  reports: [
    {
      name: "Miro",
      love: "**One place for everything.** Teams use Miro for diagrams, retrospectives and sharing early ideas. People say it helps everyone take part.",
      miss: "**Finding things on large boards.** Cost, loading times and the number of tools also draw criticism.",
      quotes: [
        {
          emphasis: "a swiss-army knife type tool",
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
          emphasis: "_awful_ on an unreliable internet connection",
          text: "I use Miro at work and it is _awful_ on an unreliable internet connection, like on trains in the UK.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41133845",
        },
      ],
    },
    {
      name: "Excalidraw",
      love: "**Speed and calm.** People open it, sketch the idea and share it without asking anyone to sign up.",
      miss: "**More polish for client work** and easier ways to organize drawings, style text and route arrows.",
      quotes: [
        {
          emphasis: "No login required",
          text: "No login required, so I've used it a lot for remote job interviews.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38002948",
        },
        {
          emphasis: "my quick go-to option",
          text: "I tend to switch between different digital boards, and I often find that Excalidraw is my quick go-to option.",
          source: "TidBITS Talk, 2025",
          href: "https://talk.tidbits.com/t/dia-browser-debuts-with-contextual-ai-chat-but-arc-users-feel-left-behind/31325/8",
        },
        {
          emphasis: "hard to manage different drawings",
          text: "I use excalidraw a lot and it's hard to manage different drawings.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47576371",
        },
        {
          emphasis: "looks very unprofessional",
          text: "It also looks very unprofessional so if you ever have to write customer-facing diagrams, you have tool fragmentation.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47577014",
        },
      ],
    },
  ],
};
