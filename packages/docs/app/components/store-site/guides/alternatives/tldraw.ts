import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tldrawAlternatives: AlternativesGuide = {
  slug: "tldraw",
  lead: "Open **tldraw** or **Excalidraw** in a browser and you can start sketching for free. What changes when you invite someone in or come back to the board next week?",
  overview:
    "**Excalidraw turns a typed flowchart into boxes you can move.** In tldraw you can split one board into pages. Its free account adds comments and a list of boards.",
  compatibility: {
    heading: "Can I keep editing a tldraw board if I paste it into Excalidraw?",
    body: "**Keep the original in tldraw.** Pasting into Excalidraw left only plain text. If you want to move a box or reconnect an arrow there, you’ll need to redraw it.",
    evidence: {
      label: "How we grade whiteboard transfers",
      href: "/oss-benchmarks/methodology/#scoring",
    },
  },
  original: {
    intro:
      "tldraw is a free whiteboard that lets you keep several pages in one drawing.",
    slides: [],
    review: {
      intro:
        "**You can start drawing before you sign in.** tldraw opens to a blank canvas with the tools at the bottom and style controls on the right.",
      good: [
        "**You can give each idea a page.** Keep alternatives side by side in the same file without zooming out to hunt for them.",
        "**A free account adds comments.** tldraw also lists a board library and view-only links that reflect later edits. Excalidraw reserves those features for Plus.",
        "**There’s an offline option.** tldraw says its free desktop app works with files on your computer without an account.",
      ],
      bad: [
        "**Save your drawing before you sign up.** One user reported losing the files in browser storage when they joined tldraw’s cloud service.",
        "**Bookmark boards you want to revisit.** One user had to search their browser history for a project they forgot to bookmark.",
        "**You choose from a set palette.** If a diagram needs your company’s exact colors, Excalidraw lets you enter a color code.",
      ],
      quotes: [
        {
          kind: "good",
          text: "It has a nice nearly-hand-drawn feel that's casual and approachable for these kinds of sketches.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47303365",
        },
        {
          kind: "good",
          text: "I've been a happy user of tldraw as a whiteboard for ages.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48941150",
        },
        {
          kind: "bad",
          text: "I just signed up to the tldraw cloud and lost all the files from browser storage :'(",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45300211",
        },
        {
          kind: "bad",
          text: "I love tldraw, but I'll admit that more than once I’ve had to go through my web history to find a project I forgot to bookmark",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=42484402",
        },
      ],
      link: ["Visit tldraw", "https://www.tldraw.com/"],
      questions: [
        {
          q: "Does tldraw work offline?",
          a: "tldraw says its free desktop app works offline. If you’ll be away from Wi-Fi, save a local file before you leave.",
          sources: [
            [
              "tldraw on its desktop app",
              "https://tldraw.dev/blog/tldraw-office",
            ],
          ],
        },
        {
          q: "Can I save a tldraw board as a PDF?",
          a: "The web export menu offers SVG and PNG. tldraw’s code also lists a Print command, so look for Save as PDF in your computer’s print dialog.",
          sources: [
            [
              "The request for PDF export",
              "https://github.com/tldraw/tldraw/issues/10545",
            ],
            [
              "tldraw’s list of commands",
              "https://github.com/tldraw/tldraw/blob/main/packages/tldraw/src/lib/ui/context/actions.tsx",
            ],
          ],
        },
        {
          q: "Can a team run tldraw privately?",
          a: "tldraw describes a server for teams to run on their own network. Its announcement calls this an early release and gives the free license key a 90-day term.",
          sources: [
            [
              "tldraw on its desktop app",
              "https://tldraw.dev/blog/tldraw-office",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    excalidraw: {
      intro:
        "Excalidraw is a free browser whiteboard that opens without an account. It gets a C overall, held back because it can’t open tldraw files.",
      slides: [],
      review: {
        intro:
          "Excalidraw puts the tools at the top. **Select a box to change its look.** We turned one box blue, straightened its edges and switched to a plain font.",
        good: [
          "**Arrows follow the boxes.** We moved the middle box in a flowchart, and both arrows stayed connected.",
          "**Its makers say they can’t read a live session.** Excalidraw says the drawing is encrypted end to end.",
          "**You can put the editor in your own product.** Excalidraw uses the MIT license. tldraw’s licensing guide requires a key for live products, including hobby projects.",
        ],
        bad: [
          "**Free Excalidraw keeps one drawing at a time.** Plus adds a saved list of boards. There are no pages. Saving files is your job.",
          "**Labels have fewer formatting options.** tldraw documents bold text, lists and links within a label. In Excalidraw you can’t make just one word bold.",
          "**Keep your original tldraw boards.** When we pasted them into Excalidraw, the boxes and arrows disappeared.",
        ],
        quotes: [
          {
            kind: "good",
            text: "The draft style of Excalidraw helps me to express the idea of informality…",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40848312",
          },
          {
            kind: "good",
            text: "…the sketchy look makes it clear designs are rough and not blueprints, it's private and loads instantly.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47571719",
          },
          {
            kind: "good",
            text: "I closed a tab and reopened it and my drawing was still there, presumably from localStorage.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47571904",
          },
          {
            kind: "bad",
            text: "It would have been great if Excalidraw made it easier to do manage multiple scenes.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47576890",
          },
          {
            kind: "bad",
            text: "Yeah I used Excalidraw for a while, but once the novelty of the sketchy look wears off it's really a very basic drawing program.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40804699",
          },
        ],
        questions: [
          {
            q: "Can I send an Excalidraw link that people can only look at?",
            a: "Excalidraw lists read-only links in the free editor. Its plans put live view-only links under Plus.",
            sources: [
              [
                "Excalidraw’s project page",
                "https://github.com/excalidraw/excalidraw",
              ],
              ["Excalidraw’s plans", "https://plus.excalidraw.com/pricing"],
            ],
          },
          {
            q: "Can I keep editing a PNG I send from Excalidraw?",
            a: "The PNG menu offers “Include drawing data”. We didn’t check whether the PNG would reopen for editing. Keep your drawing file, too.",
            sources: [
              [
                "How an Excalidraw user keeps a PNG editable",
                "https://news.ycombinator.com/item?id=37696358",
              ],
            ],
          },
          {
            q: "Does Excalidraw work offline?",
            a: "Excalidraw’s project page lists offline support for its web app.",
            sources: [
              [
                "Excalidraw’s project page",
                "https://github.com/excalidraw/excalidraw",
              ],
            ],
          },
        ],
      },
    },
  },
};
