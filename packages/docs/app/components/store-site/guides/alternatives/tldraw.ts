import { clipSlide, excalidrawPlan, excalidrawStroke } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tldrawAlternatives: AlternativesGuide = {
  slug: "tldraw",
  credits: [
    {
      text: "AFFiNE board picture: The launch plan is made up.",
    },
    {
      text: "Excalidraw launch-plan clip: The launch plan is made up.",
    },
  ],
  lead: "Open **tldraw** or **Excalidraw** in a browser and you can start sketching for free. **AFFiNE** keeps the board in a workspace with your docs. What changes when you invite someone in or come back to the board next week?",
  overview:
    "**Excalidraw turns a typed flowchart into boxes you can move.** In tldraw you can split one board into pages. AFFiNE keeps the drawing and your written notes in one doc.",
  compatibility: {
    heading: "Can I keep editing a tldraw board if I paste it into Excalidraw?",
    table: {
      takeaway: "Keep editing the original board in tldraw.",
      columns: ["Pasted board", "What to expect"],
      rows: [
        {
          app: "Excalidraw",
          cells: [
            { status: "missing", text: "Shapes lost" },
            "Only plain text arrived when we pasted tldraw boards. Boxes and arrows need redrawing there.",
          ],
        },
        {
          app: "AFFiNE",
          cells: [
            { status: "unknown", text: "Not tried" },
            "We haven’t tried moving a tldraw board into AFFiNE.",
          ],
        },
      ],
    },
    body: "**If someone only needs to see the board, send a picture.** tldraw’s web export menu offers SVG and PNG.",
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
      slides: [clipSlide(excalidrawPlan), clipSlide(excalidrawStroke)],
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
    affine: {
      intro:
        "AFFiNE is a free workspace where each doc can switch between a page and a whiteboard, and the board keeps your notes, pictures and links together.",
      slides: [
        {
          src: "/store-preview/guides/tldraw/board-affine.webp",
          width: 1920,
          height: 959,
          alt: "A board called Spring launch plan in AFFiNE, with three colored notes, a checklist, a photo of an old bus and three boxes joined by arrows",
          caption: "The launch plan is made up.",
          credit: {
            text: "Photo: Pablo Garcia Saldaña, CC0",
            href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
          },
        },
      ],
      review: {
        intro:
          "AFFiNE puts the board inside your workspace. **Switch a doc to Edgeless, its whiteboard mode,** and the page becomes an endless canvas with frames, arrows and notes. We only made the board in the picture. The rest comes from its makers’ docs and code.",
        good: [
          "**Notes and sketches share one doc.** Turn a page into a whiteboard and back, so the plan and the drawing stay together.",
          "**Your boards live in a workspace list.** They can stay on your computer, or up to three people can draw together live in a free cloud workspace.",
          "**You can run it on your own server.** That’s free for up to ten people. Most of AFFiNE is open source under the MIT license, including the whiteboard. The server and some desktop parts have AFFiNE’s own license, and bigger teams need a paid one.",
        ],
        bad: [
          "**Guests need an account to draw.** You invite them by email. A link alone only lets people look.",
          "**AI is a paid add-on.** AFFiNE AI for docs and whiteboards costs $8.90 a month billed yearly.",
          "**Templates, not shape libraries.** AFFiNE offers ready-made board templates to duplicate. Excalidraw has a public library of shape sets people share.",
        ],
        questions: [
          {
            q: "Can people draw on my AFFiNE board from a link?",
            a: "Not without joining. Invite people by email to the workspace and they accept to become members. Anyone with the link can view a shared page while logged out.",
            sources: [
              [
                "How AFFiNE workspaces work",
                "https://docs.affine.pro/core-concepts/elements-of-affine/workspaces",
              ],
              [
                "AFFiNE issue tracker on logged-out link viewing",
                "https://github.com/toeverything/AFFiNE/issues/12821",
              ],
            ],
          },
          {
            q: "Does AFFiNE work offline?",
            a: "Its makers describe the desktop client as offline-enabled, with your data stored on your device.",
            sources: [
              ["AFFiNE’s download page", "https://affine.pro/download"],
            ],
          },
          {
            q: "Can I save an AFFiNE board as a PDF?",
            a: "Yes. The editor saves a PDF of the board. The page holds a picture of the canvas, not editable shapes.",
            sources: [
              [
                "AFFiNE editor’s board export code",
                "https://github.com/toeverything/AFFiNE/blob/v0.27.4/blocksuite/affine/blocks/surface/src/extensions/export-manager/export-manager.ts",
              ],
            ],
          },
        ],
      },
    },
  },
  outside: [
    {
      id: "affine",
      name: "AFFiNE",
      icon: "affine.png",
      href: "https://affine.pro",
      action: "Visit AFFiNE",
    },
  ],
};
