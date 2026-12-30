import { clipSlide, excalidrawPlan, excalidrawStroke } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const miroAlternatives: AlternativesGuide = {
  slug: "miro",
  lead: "Anyone can start a whiteboard in seconds. What happens when you need to **run the whole meeting** on it?",
  quickTake:
    "Choose **Miro** for facilitated workshops with timers, voting and many guests.\nSketch live in small groups with **Excalidraw**.\nKeep diagrams as text beside code in **Mermaid Live Editor**.",
  overview:
    "In Excalidraw’s free editor, everyone draws on the same canvas. A Mermaid Live Editor link gives each person a separate copy to change.",
  compatibility: {
    heading: "Can I keep editing a Miro board if I switch?",
    table: {
      takeaway:
        "**Neither alternative imports a whole Miro board.** Only Mermaid flowcharts (.mmd) come across as editable diagrams.",
      columns: ["Mermaid flowcharts", "What to expect"],
      rows: [
        {
          app: "Excalidraw",
          cells: [
            { status: "verified", text: "10 of 10 editable" },
            "Paste the text from the .mmd file into Excalidraw’s Mermaid tool to get editable boxes and arrows.",
          ],
        },
        {
          app: "Mermaid Live Editor",
          cells: [
            { status: "verified", text: "10 of 10 displayed" },
            "Open the .mmd file and edit the text to change the diagram. A shared link gives each person **a separate copy**.",
          ],
        },
      ],
      caption:
        "We opened the same 10 published Mermaid flowcharts in both apps. They use the .mmd format Miro exports. We didn’t export them from Miro or test a return trip.",
    },
    body: "**Whole Miro boards don’t transfer as editable files.** Neither Excalidraw nor Mermaid Live Editor imports a Miro board, so new live drawings start from scratch there.",
    evidence: {
      label: "Excalidraw’s plans for migration tools",
      href: "https://plus.excalidraw.com/roadmap",
    },
  },
  original: {
    intro:
      "Miro is a shared whiteboard for workshops. **Keep ideas and votes on the same board** with a paid plan.",
    slides: [],
    review: {
      intro: "The team can **keep the plan beside the ideas** that led to it.",
      good: [
        "**You can plan the next step in the meeting.** Miro lists task boards alongside its drawing tools. A remote team can collect suggestions on sticky notes and assign the work on the same board.",
        "**You rarely start from a blank page.** Miro lists more than 7,000 templates, so there’s probably a board for the meeting you’re about to run.",
        "**People can vote where the ideas are.** Miro lists voting and a timer from Starter up. You can give everyone a few minutes to choose which suggestions to discuss.",
      ],
      bad: [
        "**Inviting a team member can add to your bill.** Miro charges for member seats on paid plans, even when a visitor link would be enough for a client.",
        "**Finding an old idea can take longer.** One Miro user says it takes them longer to find a teammate’s drawing on the board than to find text in a document.",
        "**Visitors can only look on Free.** Miro lists visitor editing from Starter up, so clients can’t add ideas to a board on the free plan.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "a swiss-army knife type tool",
          text: "It was basically a swiss-army knife type tool which could be applied in so many situations.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49644282",
        },
        {
          kind: "good",
          emphasis: "particularly helpful for us as a remote team",
          text: "It's been particularly helpful for us as a remote team.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=33537679",
        },
        {
          kind: "good",
          emphasis: "love endless canvas tools like Miro",
          text: "I love endless canvas tools like Miro because I can actually work with ideas.",
          source: "Hacker News, 2023",
          url: "https://news.ycombinator.com/item?id=36724454",
        },
        {
          kind: "bad",
          emphasis: "buggier and less intuitive",
          text: "I hate to say it, but after a long time away from #Miro using #Figjam I find Miro buggier and less intuitive",
          source: "Mastodon, 2026-10-16",
          url: "https://mastodon.social/@edeverett/117450725855461547",
        },
        {
          kind: "bad",
          emphasis: "way too slow and clunky",
          text: "Miro is way too slow and clunky.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=40053536",
        },
      ],
      link: ["Visit Miro", "https://miro.com/"],
      questions: [
        {
          q: "How many Miro boards can I edit for free?",
          a: "The free plan lets you edit three boards. Save copies of anything you need before changing plans.",
          sources: [
            ["Miro’s free plan", "https://miro.com/pricing/?country=US"],
          ],
        },
        {
          q: "Do I pay for everyone I share a Miro board with?",
          a: "Miro charges for members on paid plans. A visitor opening a public link doesn’t take a seat. Miro says visitors can edit from Starter up, and Business adds guests for clients and partners.",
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
          a: "Miro lists a connection that lets AI assistants read boards and draw diagrams. One team describes drafting a solution that way and talking it through on the board.",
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
        "Excalidraw is a free whiteboard for sketching with guests. They can **join by link without signing up**.",
      slides: [clipSlide(excalidrawPlan), clipSlide(excalidrawStroke)],
      review: {
        intro:
          "Excalidraw leaves most of the window to the drawing. **Move one step and its arrows move with it**, so a plan can be rearranged in the meeting without redrawing the connections.",
        good: [
          "**Guests can rejoin a meeting with the same link.** A guest added a shape, left and came straight back to the updated drawing while the host was still there.",
          "**The rough look keeps people talking about the idea.** One person who uses it a lot at work says it makes clear that a design is a draft. That’s handy when you want opinions, not approval.",
          "**You can change the look of one step.** Give one box a fill, straight edges or a plain font and the rest of the board keeps its hand-drawn look.",
        ],
        bad: [
          "**You’ll run the workshop yourself.** Excalidraw’s free plan doesn’t list voting or a timer, so you count hands and watch the clock.",
          "**Free Excalidraw keeps only one drawing in the browser.** Clearing browser data can erase it; Excalidraw lists online folders under Plus.",
          "**Editable tables need a mod.** In Agent-Native, use Paste table to bring in owners and deadlines from a spreadsheet. Excalidraw lists built-in tables on its roadmap.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "No login required",
            text: "No login required, so I've used it a lot for remote job interviews.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=38002948",
          },
          {
            kind: "good",
            emphasis: "drawing sessions with my peers in realtime",
            text: "I can do back-of-the-napkin drawing sessions with my peers in realtime…",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=38504997",
          },
          {
            kind: "bad",
            emphasis: "really a very basic drawing program",
            text: "Yeah I used Excalidraw for a while, but once the novelty of the sketchy look wears off it's really a very basic drawing program.",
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
            q: "Do I need Excalidraw Plus?",
            a: "Excalidraw lists drawing and collaboration on its free plan. Pay for Plus, from $6 a month per person billed yearly, when you want your drawings kept in folders online, comments, or slides you can present.",
            sources: [
              ["Excalidraw’s plans", "https://plus.excalidraw.com/pricing"],
            ],
          },
          {
            q: "Can I make Excalidraw look less hand-drawn?",
            a: "Yes. Select a shape and choose the straightest line style, then switch the handwriting to a plain font.",
            sources: [
              [
                "Excalidraw’s project page",
                "https://github.com/excalidraw/excalidraw",
              ],
            ],
          },
          {
            q: "Who can edit an Excalidraw drawing?",
            a: "Excalidraw says people in a live session can draw together and that the session is encrypted end to end. If someone only needs to see the result, send a picture instead.",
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
        "Use Mermaid Live Editor for **diagrams that change often**. You edit the text and the free editor lays out the diagram.",
      slides: [
        {
          src: "/store-preview/guides/miro-alternatives/sequence-mermaid.webp",
          alt: "A Mermaid Live Editor diagram of who tells whom when a flight is late, in order",
        },
        {
          src: "/store-preview/guides/miro-alternatives/board-mermaid.webp",
          alt: "The late flight plan in Mermaid Live Editor, with its text on the left and a lane each for operations, crew and passengers on the right",
        },
        {
          src: "/store-preview/guides/miro-alternatives/database-mermaid.webp",
          alt: "The tables of an airline database and their links in Mermaid Live Editor",
          credit: works.airlines,
        },
        {
          src: "/store-preview/guides/miro-alternatives/export-mermaid.webp",
          alt: "Mermaid Live Editor’s buttons for saving a diagram as a picture or text",
        },
      ],
      review: {
        intro:
          "**It feels more like writing a list than using a whiteboard:** adding a step is editing a sentence, and the boxes place themselves.",
        good: [
          "**Changing a diagram is like fixing a sentence.** Add a step in the middle and everything else moves over to make room. You never nudge a box again.",
          "**Keep the Mermaid text with your notes.** GitHub’s documentation shows how a Mermaid block in a Markdown file displays as a diagram. You can update the diagram alongside the instructions.",
          "**You can sketch from the text.** Excalidraw’s Mermaid tool turns a simple flowchart into movable boxes and arrows. Keep the text for later edits in Mermaid Live Editor.",
        ],
        bad: [
          "**You can’t drag anything.** You can type a row and column for a box, but that’s fiddly, and a big flowchart can come out tangled.",
          "**It’s a page for one person.** There are no sticky notes, no pen and no shared cursors. If you send someone the link, they get their own copy.",
          "**A typo leaves the last drawing visible but dimmed.** Fix the line the editor marks before sharing the diagram.",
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
            q: "How can I share a Mermaid diagram as a picture?",
            a: "Save a PNG or SVG from Mermaid Live Editor. Keep the text too, so you can change the diagram later.",
            sources: [
              [
                "Mermaid Live Editor’s project page",
                "https://github.com/mermaid-js/mermaid-live-editor",
              ],
            ],
          },
          {
            q: "What goes into a Mermaid Live Editor link?",
            a: "The link contains the diagram, so treat it like a copy of your work. The editor’s privacy note says some actions, including AI repair and certain exports, send the diagram to outside services.",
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
