import { clipSlide, excalidrawPlan, excalidrawStroke } from "../clips";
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
    "You’re on a call about a late flight that changes the crew’s plans. Can you move one step in the diagram without redrawing the connections? And where will you find the drawing after the call?",
  edition: "December 23, 2026 · Free Excalidraw web editor",
  choice: "A free, open-source whiteboard with a hand-drawn look",
  reason:
    "**You can rearrange a flowchart without redrawing its arrows.** Excalidraw suits a small group working out a plan. Miro lists votes and a timer on its paid plans.",
  verdict: {
    intro:
      "Excalidraw opens without an account. **Move a step in a flowchart and its arrows follow.** For a workshop with timed rounds and voting, Miro’s paid plans cover more of the meeting.",
    good: [
      "**You can start with text.** Type a short plan into the Mermaid tool and it comes back as boxes joined by arrows.",
      "**One step can stand out.** Turn one box blue, straighten its edges and switch to a plain font, and the other boxes keep their style.",
      "**Search finds a step by name.** Searching for “crew” picked out one box in our flight plan.",
      "**The browser remembers your work.** When we reloaded online, the box we’d moved was still in its new position and both arrows were attached.",
    ],
    bad: [
      "**Save a file before you start another board.** Free Excalidraw keeps one drawing in the browser, and clearing browser data can erase it. Excalidraw offers online folders with Plus.",
      "**A workshop needs extra tools.** Excalidraw’s free plan doesn’t list voting or a timer. You’ll need to count votes and keep time yourself.",
      "**Text formatting is limited.** You can straighten the lines and pick a plain font, but you can’t make one word bold inside a label.",
      "**Keep your Miro originals.** If you still need to change a board, keep it in Miro and start your next sketch in Excalidraw.",
    ],
  },
  slides: [clipSlide(excalidrawStroke)],
  headline: "How does Excalidraw feel next to Miro?",
  body: "**Excalidraw keeps the canvas clear until you select a shape to edit.** Miro lists tables and documents among its board tools. In Excalidraw you’ll need another place to track tasks after the meeting.",
  result:
    "Arrows in Excalidraw hold on to their boxes, so you can rearrange a plan without redrawing the lines.",
  snag: "One user reports arrows attaching to the wrong box. Excalidraw’s own tool hint suggests holding Ctrl to stop that.",
  comparison: "Features",
  tradeoff:
    "**Excalidraw covers the drawing part of a meeting.** Its project page lists shared drawing and sticky notes. Miro lists templates, task boards and slides as well, with voting and a timer from Starter up.",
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
            { status: "unknown", text: "Not tested" },
            "Our test account could only join an existing Miro team, so Miro files were not tested in Excalidraw.",
          ],
        },
        {
          app: "Mermaid text source after editing the drawing",
          cells: [
            { status: "missing", text: "Source didn’t update" },
            "We changed a label in a check with Excalidraw’s conversion library, and the original Mermaid text stayed the same.",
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
    "**Choose Excalidraw to work out a plan with a small group.** You can move the steps as the plan changes. Excalidraw lists live collaboration on its free plan. **Keep Miro for workshops with votes and a timer**, or when the team needs to return to a board full of tasks and documents.",
  feedback:
    "We used the free Excalidraw web editor without signing in. We drew a short flight plan of our own. For shared sessions and offline work, we checked Excalidraw’s documentation and code. What we say about Miro comes from its own pages and the people who use it. Prices come from each maker’s plans. Most of Excalidraw’s user feedback comes from Hacker News, where programmers gather.",
  method: [
    [
      "We removed Miro’s Development grade because we could verify releases for only eight of the past 12 months.",
    ],
    [
      "We couldn’t verify whether Miro lets you draw without an account, works offline or turns Mermaid text into a diagram. Those answers could change its Features grade, so we left Features and Overall ungraded.",
    ],
  ],
  original: "miro",
  stories: [
    {
      kind: "story",
      id: "join-without-signing-up",
      heading: "Can a team draw together in Excalidraw?",
      blocks: [
        {
          text: [
            "**Excalidraw lists live collaboration on its free plan.** One user describes using it for remote job interviews. Miro says visitors can look on its free plan and edit without an account from Starter up.",
          ],
        },
        {
          text: [
            "Excalidraw says the session is encrypted end to end, so the server can’t read the drawing.",
          ],
        },
        {
          text: [
            "**Falls short:** For a client who only needs to look, Excalidraw lists a read-only link. A live view-only link requires Plus.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "typed-flowchart",
      heading: "Can Excalidraw turn text into a flowchart?",
      blocks: [
        {
          text: [
            "Yes. **Enter a simple flowchart in the Mermaid tool and you can adjust the layout by hand.** Start with the steps you already have in your notes.",
          ],
        },
        {
          text: [
            "**Works well:** Move the middle box in a three-step flowchart and both arrows follow it.",
          ],
        },
        {
          text: [
            "**Falls short:** In a check with Excalidraw’s conversion library, changing a label didn’t update the original Mermaid text. Keep the source if a teammate maintains the diagram in a document.",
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
    },
    {
      kind: "story",
      id: "customer-ready",
      heading: "Can Excalidraw make a diagram for a customer?",
      blocks: [
        {
          text: [
            "**A sketch can invite useful feedback before the design is settled.** One Excalidraw user says the look “makes it clear designs are rough and not blueprints”. For a final handoff, you can straighten the lines and choose a plain font.",
          ],
        },
        {
          text: [
            "**Works well:** You can straighten the lines and change the font on just one box.",
          ],
        },
        {
          text: [
            "**Falls short:** You can’t bold one word in a label. If a deadline needs to stand out, put it in its own box.",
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
      id: "many-drawings",
      heading: "Can Excalidraw keep lots of drawings organized?",
      blocks: [
        {
          text: [
            "**Save a separate file for each drawing you want to keep.** Free Excalidraw remembers one drawing in the browser, and clearing browser data can erase it. Excalidraw lists folders and cloud storage under Plus. Miro’s free plan lets you edit three boards.",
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
    {
      kind: "story",
      id: "arrows-stay-attached",
      heading: "Can I rearrange a plan without redrawing its arrows?",
      blocks: [
        {
          text: [
            "**Yes - the arrows stay attached.** In the clip, a made-up launch plan’s Build box is dragged to the right and back, and its arrows stay attached.",
          ],
        },
        {
          text: [
            "**Falls short:** This covers moving a box on the board. Whether an exported PNG or SVG reopens for editing wasn’t checked, so send the drawing file itself to a teammate who needs to change it.",
          ],
        },
      ],
      clip: excalidrawPlan,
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
      "Excalidraw lists offline support for its web app. We couldn’t verify offline editing in Miro.",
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
      "**Excalidraw lists offline support for its web app.** We only checked that the drawing survived a reload while connected.",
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
      miss: "**One person wants a more polished look for clients.** Others want an easier way to organize their drawings, bold text and better-behaved arrows.",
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
