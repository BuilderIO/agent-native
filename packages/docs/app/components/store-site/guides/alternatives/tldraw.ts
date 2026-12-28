import { clipSlide, excalidrawPlan, excalidrawStroke } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tldrawAlternatives: AlternativesGuide = {
  slug: "tldraw",
  lead: "**Want just one word in a label to stand out?** You can bold it in tldraw, but Excalidraw styles the whole label.",
  quickTake:
    "Choose **tldraw** for pages within one board and live view-only links. Sketch instantly with guests or embed it in a product with **Excalidraw**. Keep boards beside notes with **AFFiNE**.",
  overview:
    "Keep several pages in one tldraw drawing or turn a typed flowchart into movable boxes in Excalidraw. AFFiNE keeps your drawing and written notes together in one document.",
  compatibility: {
    heading: "Can I paste an editable board into Excalidraw?",
    table: {
      takeaway:
        "**Keep editing the original board in tldraw**, because neither alternative opens tldraw files.",
      columns: ["Pasted board", "What to expect"],
      rows: [
        {
          app: "Excalidraw",
          cells: [
            { status: "missing", text: "Shapes lost" },
            "Pasting a tldraw board **brings across plain text only** (none of our 20 pasted boards kept shapes). You’ll need to redraw the boxes and arrows in Excalidraw.",
          ],
        },
        {
          app: "AFFiNE",
          cells: [
            { status: "missing", text: "Can’t open tldraw files" },
            "AFFiNE’s Import menu **doesn’t list tldraw**, and feeding a .tldr file to its Markdown importer created no document.",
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
      "tldraw is a free whiteboard that lets you **keep several pages in one drawing**.",
    slides: [
      {
        src: "/store-preview/guides/tldraw/board-tldraw.webp",
        width: 2880,
        height: 1800,
        alt: "A tldraw whiteboard titled When a flight runs late with Operations, Crew, and Passengers swimlanes, connected flowchart boxes, style palette on the right, and drawing tools along the bottom",
      },
    ],
    review: {
      intro: "You can **start drawing before you sign in**.",
      good: [
        "**You can give each idea a page.** Keep alternatives side by side in the same file without zooming out to hunt for them.",
        "**A free account adds comments.** tldraw also lists a board library and view-only links that reflect later edits. Excalidraw reserves those features for Plus.",
        "**There’s an offline option.** tldraw says its free desktop app works with files on your computer without an account.",
      ],
      bad: [
        "**Live products need a license key**, even hobby projects. Excalidraw’s MIT license has no such rule.",
        "**Browser-saved drawings can vanish on sign-up.** One user reported losing the files in browser storage when they joined tldraw’s cloud service.",
        "**Bookmark boards you want to revisit.** One user had to search their browser history for a project they forgot to bookmark.",
        "**You choose from a set palette.** If a diagram needs your company’s exact colors, Excalidraw lets you enter a color code.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "casual and approachable for these kinds of sketches",
          text: "It has a nice nearly-hand-drawn feel that's casual and approachable for these kinds of sketches.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47303365",
        },
        {
          kind: "good",
          emphasis: "happy user of tldraw",
          text: "I've been a happy user of tldraw as a whiteboard for ages.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48941150",
        },
        {
          kind: "bad",
          emphasis: "lost all the files from browser storage",
          text: "I just signed up to the tldraw cloud and lost all the files from browser storage :'(",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45300211",
        },
        {
          kind: "bad",
          emphasis: "had to go through my web history",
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
        "Excalidraw is a free whiteboard for **sketching together without accounts**. Keep existing boards in tldraw because Excalidraw can’t open its files.",
      slides: [clipSlide(excalidrawPlan), clipSlide(excalidrawStroke)],
      review: {
        intro: "",
        good: [
          "**You can rearrange a flowchart without reconnecting the arrows.** Drag a box to a new spot and its attached arrows follow.",
          "**Excalidraw says it can’t read a live session.** Live drawings are encrypted end to end.",
          "**You can put the editor in your own product.** Excalidraw uses the MIT license, while tldraw requires a license key for live products, including hobby projects.",
        ],
        bad: [
          "**Free Excalidraw keeps one drawing at a time with no pages.** Plus adds a saved list of boards, so otherwise saving files is your job.",
          "**Labels have fewer formatting options.** tldraw supports bold text, lists and links within a label, while Excalidraw can’t bold a single word.",
          "**Keep editing existing boards in tldraw.** Pasting a tldraw board into Excalidraw drops the boxes and arrows, leaving plain text.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "my quick go-to option",
            text: "I tend to switch between different digital boards, and I often find that Excalidraw is my quick go-to option.",
            source: "TidBITS Talk, 2025",
            url: "https://talk.tidbits.com/t/dia-browser-debuts-with-contextual-ai-chat-but-arc-users-feel-left-behind/31325/8",
          },
          {
            kind: "good",
            emphasis: "helps me to express the idea of informality",
            text: "The draft style of Excalidraw helps me to express the idea of informality…",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40848312",
          },
          {
            kind: "good",
            emphasis: "it's private and loads instantly",
            text: "…the sketchy look makes it clear designs are rough and not blueprints, it's private and loads instantly.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47571719",
          },
          {
            kind: "good",
            emphasis: "my drawing was still there",
            text: "I closed a tab and reopened it and my drawing was still there, presumably from localStorage.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47571904",
          },
          {
            kind: "bad",
            emphasis: "easier to do manage multiple scenes",
            text: "It would have been great if Excalidraw made it easier to do manage multiple scenes.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47576890",
          },
          {
            kind: "bad",
            emphasis: "really a very basic drawing program",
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
            a: "**Yes, if you embed the drawing when you export it.** In the self-hosted web app on Linux, we turned on Embed scene and dropped the exported PNG onto a blank Excalidraw canvas. We could edit the text and move the rectangle separately. With Embed scene off, the drawing moved as one image.",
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
        "AFFiNE lets you **keep notes and sketches together** for free. Switch the same document between a page and a whiteboard.",
      slides: [
        {
          src: "/store-preview/guides/tldraw/board-affine.webp",
          width: 1920,
          height: 959,
          alt: "A board called Spring launch plan in AFFiNE, with three colored notes, a checklist, a photo of an old bus and three boxes joined by arrows",
        },
        {
          src: "/store-preview/guides/notion/page-affine.webp",
          width: 1300,
          height: 959,
          alt: "A page called Spring catalogue plan in AFFiNE, with a checklist, a small price table and a photo of an old bus",
        },
      ],
      review: {
        intro:
          "AFFiNE puts an Edgeless whiteboard inside your workspace, with frames, arrows and notes alongside your pages.",
        good: [
          "**Notes and sketches share one doc.** Turn a page into a whiteboard and back, so the plan and the drawing stay together.",
          "**Your boards live in a workspace list.** They can stay on your computer, or up to three people can draw together live in a free cloud workspace.",
          "**You can run it on your own server**, free for up to ten people. The whiteboard editor is MIT licensed, while the server and some desktop parts use AFFiNE’s own license.",
        ],
        bad: [
          "**Guests need an account to draw.** You invite them by email. A link alone only lets people look.",
          "**AI is a paid add-on.** AFFiNE AI for docs and whiteboards costs $8.90 a month billed yearly.",
          "**Templates, not shape libraries.** AFFiNE offers ready-made board templates to duplicate. Excalidraw has a public library of shape sets people share.",
        ],
        questions: [
          {
            q: "Can people draw on my AFFiNE board from a link?",
            a: "Not without joining the workspace via an email invite. Anyone with the link can view a shared page while logged out.",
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
