import {
  clipSlide,
  excalidrawMermaid,
  excalidrawPlan,
  excalidrawStroke,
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
  intro:
    "Excalidraw turns a simple Mermaid flowchart into boxes and arrows your team can rearrange. That makes it handy for working out a plan together. Miro has more tools for turning the plan into a board of tasks.",
  edition: "December 23, 2026 · Free Excalidraw web editor",
  choice: "A free, open-source Miro alternative with a hand-drawn look",
  reason:
    "**Choose Excalidraw for a quick sketch.** Miro has more tools for running a workshop and tracking the work afterward.",
  verdict: {
    intro:
      "Excalidraw is a shared whiteboard for quick sketches. A team needs **an easy way in for today’s guests** and a way back to the same drawing next week.",
    good: [
      "**Start from an outline.** Convert a short Mermaid flowchart into shapes you can edit.",
      "**Highlight one decision.** Change a single box’s color and outline without restyling the whole diagram.",
      "**Share a static copy.** PNG and SVG exports let someone see the diagram without opening the editor.",
      "**Pick up where you left off.** A moved box and its attached arrows stayed in place after an online reload.",
    ],
    bad: [
      "**Save a file before you start another board.** Free Excalidraw keeps one drawing in the browser, and clearing browser data can erase it. Excalidraw offers online folders with Plus.",
      "**A workshop needs extra tools.** Excalidraw’s free plan doesn’t list voting or a timer. You’ll need to count votes and keep time yourself.",
      "**Text formatting is limited.** You can straighten the lines and pick a plain font, but you can’t make one word bold inside a label.",
      "**Keep your Miro originals.** If you still need to change a board, keep it in Miro and start your next sketch in Excalidraw.",
    ],
  },
  slides: [clipSlide(excalidrawMermaid), clipSlide(excalidrawStroke)],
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
        "Send the drawing file itself, because we didn’t check whether an exported picture reopens for editing.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Drawing sent to a teammate (PNG/SVG export)",
          cells: [
            { status: "unknown", text: "Reopening not checked" },
            "Export offers PNG and SVG, with an option to include drawing data in the PNG.",
          ],
        },
        {
          app: "Miro board files",
          cells: [
            { status: "verified", text: "Opens Miro .mmd flowcharts" },
            "Miro exports a Mermaid diagram as a .mmd file. Paste its text into Excalidraw’s Mermaid tool and Insert gives editable boxes and arrows. All 10 published .mmd flowcharts we tried opened this way. Opening only: there’s still no way to import a general Miro board.",
          ],
        },
        {
          app: "Mermaid text source after editing the drawing",
          cells: [
            { status: "missing", text: "Source didn’t update" },
            "**Keep the Mermaid text up to date separately**. When we edited a label after converting a diagram with Excalidraw’s library, the source text stayed the same.",
          ],
        },
      ],
    },
    body: "",
    evidence: {
      label: "What each Excalidraw plan can export",
      href: "https://plus.excalidraw.com/pricing",
    },
  },
  takeaway:
    "**Choose Excalidraw to work out a plan with a small group.** Guests can join a free session by link without an account.\n\nYou can move the steps as the plan changes. **Keep Miro for workshops with votes and a timer**, or when the team needs to return to a board full of tasks and documents.",
  feedback:
    "We used the free Excalidraw web editor without signing in. For shared sessions and offline work, we checked Excalidraw’s documentation and code.",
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
  ],
  original: "miro",
  stories: [
    {
      kind: "story",
      id: "join-without-signing-up",
      heading: "Is the free version enough for a team meeting?",
      blocks: [
        {
          text: [
            "**Excalidraw is easier for a quick sketch with guests.** They can join by link and draw without an account.",
          ],
        },
        {
          text: [
            "We haven’t checked whether guests can return later to edit the same drawing. Miro lists visitor editing from Starter up, and its paid workshop tools save you from keeping time and counting votes by hand.",
          ],
        },
        {
          text: [
            "Excalidraw documents end-to-end encryption for shared sessions. We checked its documentation and code without running a shared session.",
          ],
        },
        {
          text: [
            "For a client who only needs to look, Excalidraw offers a read-only link. A live view-only link requires Plus.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "typed-flowchart",
      heading: "Can you turn a written plan into an editable diagram?",
      blocks: [
        {
          text: [
            "**Yes, for a simple Mermaid flowchart.** In this event plan, you can move and rename the step for booking the hall without redrawing the arrows.",
          ],
        },
        {
          text: [
            "For a presentation, you can finish the diagram on the canvas. For a diagram that lives in a document, keep the Mermaid text as your master copy.",
          ],
        },
        {
          text: [
            "If you change the plan, update that text and convert it again. Edits to labels didn’t flow back to the source in our check with Excalidraw’s conversion library.",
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
      clip: excalidrawMermaid,
    },
    {
      kind: "story",
      id: "customer-ready",
      heading: "Is a sketch clear enough to send to a client?",
      blocks: [
        {
          text: [
            "**A sketch invites feedback on an unfinished design.** One Excalidraw user says the look “makes it clear designs are rough and not blueprints”.",
          ],
        },
        {
          text: [
            "For a final handoff, you can straighten the lines and choose a plain font. You can’t make one word bold inside a label, so give a deadline its own box if it needs to stand out.",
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
      heading: "How easy is it to rearrange a flowchart?",
      blocks: [
        {
          text: [
            "**Move a step in a flowchart without reconnecting the arrows.** Miro is a better fit if the team also needs to track the resulting tasks on the board.",
          ],
        },
      ],
      clip: excalidrawPlan,
    },
    {
      kind: "story",
      id: "many-drawings",
      heading: "Where should you keep a collection of drawings?",
      blocks: [
        {
          text: [
            "**Miro’s free plan keeps three boards editable, making it easier to revisit them each week.** Free Excalidraw remembers one drawing in the browser, so save a file for each project or use Plus for online folders.",
          ],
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
  notes: {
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
      "**Yes, if you rely on the browser alone.** Clearing your browser’s data can erase the drawing it was keeping. Save a file when you finish something you care about.",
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
      "**Excalidraw lists offline support for its web app.** Our drawing survived a reload while we were online. We didn’t try reloading offline.",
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
      miss: "**Finding things again on a big board can be hard.** One person disliked the pricing, one waited 15 seconds for a blank board and two felt Miro had too many features.",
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
      miss: "**One person wants a more polished look for clients.** Others want an easier way to organize their drawings, bold text and better-behaved arrows.",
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
