import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tldraw: GuideData = {
  slug: "tldraw",
  grid: {
    apps: ["tldraw", "Excalidraw"],
    rows: [
      {
        id: "pen",
        name: "Pen that responds to pressure",
        values: ["verified", "verified"],
        note: "Excalidraw’s code includes a pressure setting for freehand lines.",
        sources: [
          "https://tldraw.dev/sdk-features/draw-shape",
          "https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/actions/actionProperties.tsx",
        ],
      },
      {
        id: "arrows",
        name: "Arrows that stay attached",
        values: ["verified", "verified"],
        note: "tldraw’s guide explains how to attach an arrow to a shape. In Excalidraw, the arrow follows the box when you move it.",
        sources: [
          "https://tldraw.dev/sdk-features/bindings",
          "https://github.com/excalidraw/excalidraw#readme",
        ],
        tested: [1],
      },
      {
        id: "sticky-notes",
        name: "Sticky notes",
        values: ["verified", "verified"],
        note: "Both have a sticky note tool.",
        sources: [
          "https://tldraw.dev/sdk-features/note-shape",
          "https://github.com/excalidraw/excalidraw#readme",
        ],
      },
      {
        id: "frames",
        name: "Frames",
        values: ["verified", "verified"],
        note: "A frame groups part of the canvas so you can move or export it alone.",
        sources: [
          "https://tldraw.dev/sdk-features/frame-shape",
          "https://github.com/excalidraw/excalidraw#readme",
        ],
      },
      {
        id: "images",
        name: "Add images",
        values: ["verified", "verified"],
        note: "Drop a picture onto either canvas.",
        sources: [
          "https://tldraw.dev/examples/local-images",
          "https://github.com/excalidraw/excalidraw#readme",
        ],
      },
      {
        id: "live",
        name: "Draw together live",
        values: ["verified", "verified"],
        note: "Guests don’t need an account in either app.",
        sources: [
          "https://tldraw.dev/blog/whats-new-2025",
          "https://github.com/excalidraw/excalidraw/blob/master/excalidraw-app/collab/Collab.tsx#L605-L668",
        ],
      },
      {
        id: "export-image",
        name: "Save as PNG or SVG",
        values: ["verified", "verified"],
        note: "We saved an SVG in tldraw. Its menu also offered PNG. Excalidraw’s menu offered both formats.",
        sources: [
          "https://tldraw.dev/sdk-features/image-export",
          "https://github.com/excalidraw/excalidraw#readme",
        ],
        tested: [0],
      },
      {
        id: "pages",
        name: "Several pages in one file",
        values: ["verified", "missing"],
        note: "It’s an open request for Excalidraw. Use a frame for each topic instead, and the Present frames mod to step through them.",
        sources: [
          "https://tldraw.dev/sdk-features/pages",
          "https://github.com/excalidraw/excalidraw/issues/6460",
        ],
      },
      {
        id: "any-color",
        name: "Pick any color",
        values: ["missing", "verified"],
        note: "tldraw has a set palette. Excalidraw accepts a color code.",
        sources: [
          "https://tldraw.dev/sdk-features/styles",
          "https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/components/ColorPicker/ColorInput.tsx",
        ],
      },
      {
        id: "rich-text",
        name: "Bold, lists and links in text",
        values: ["verified", "missing"],
        note: "It’s an open request for Excalidraw. The Highlight words mod can mark a few words in yellow.",
        sources: [
          "https://tldraw.dev/sdk-features/rich-text",
          "https://github.com/excalidraw/excalidraw/issues/6678",
        ],
      },
      {
        id: "libraries",
        name: "Shape libraries",
        values: ["missing", "verified"],
        note: "Excalidraw has a large public collection made by its users. tldraw is still building its own.",
        sources: [
          "https://github.com/tldraw/tldraw/pull/11707",
          "https://libraries.excalidraw.com",
        ],
      },
      {
        id: "comments",
        name: "Comments",
        values: ["verified", "partial"],
        note: "Excalidraw keeps comments for Plus.",
        sources: [
          "https://tldraw.dev/blog/building-with-the-tldraw-mcp",
          "https://plus.excalidraw.com/pricing",
        ],
      },
      {
        id: "view-only",
        name: "Look-only links",
        values: ["verified", "partial"],
        note: "Free Excalidraw sends a fixed copy. A look-only link that stays up to date needs Plus.",
        sources: [
          "https://tldraw.dev/blog/whats-new-2025",
          "https://github.com/excalidraw/excalidraw#readme",
        ],
      },
      {
        id: "board-list",
        name: "A saved list of your boards",
        values: ["verified", "partial"],
        note: "Free Excalidraw keeps one drawing in your browser. Plus adds unlimited drawings and folders.",
        sources: [
          "https://tldraw.dev/blog/whats-new-2025",
          "https://plus.excalidraw.com/pricing",
        ],
      },
      {
        id: "export-pdf",
        name: "Save as PDF",
        values: ["missing", "partial"],
        note: "It’s an open request for tldraw. Excalidraw keeps it for Plus.",
        sources: [
          "https://github.com/tldraw/tldraw/issues/10545",
          "https://plus.excalidraw.com/pricing",
        ],
      },
      {
        id: "mermaid",
        name: "Turn Mermaid text into shapes",
        values: ["verified", "verified"],
        note: "Paste Mermaid text into either app and edit the result.",
        sources: [
          "https://tldraw.dev/blog/turning-mermaid-code-into-shapes",
          "https://github.com/excalidraw/excalidraw#readme",
        ],
        tested: [1],
      },
      {
        id: "videos",
        name: "Add your own videos",
        values: ["verified", "missing"],
        note: "It’s an open request for Excalidraw.",
        sources: [
          "https://tldraw.dev/sdk-features/assets",
          "https://github.com/excalidraw/excalidraw/issues/5757",
        ],
      },
      {
        id: "web-embeds",
        name: "Show a website on the canvas",
        values: ["verified", "verified"],
        note: "Both turn links from a list of supported sites into live windows. tldraw can also show other sites if you paste their embed code.",
        sources: [
          "https://tldraw.dev/sdk-features/embed-shape",
          "https://github.com/excalidraw/excalidraw/blob/master/packages/element/src/embeddable.ts",
        ],
      },
      {
        id: "ai",
        name: "Draw from a written description",
        values: ["partial", "partial"],
        note: "Excalidraw has this built in, with ten free requests a day. Plus allows more. tldraw does it through your own AI app, such as ChatGPT.",
        sources: [
          "https://tldraw.dev/blog/introducing-tldraw-for-chatgpt-and-codex",
          "https://plus.excalidraw.com/pricing",
        ],
      },
      {
        id: "agents",
        name: "Works with AI agents",
        values: ["verified", "partial"],
        note: "An agent can open and edit your tldraw boards for free. Excalidraw’s free connection makes new drawings, and reaching your saved ones needs Plus.",
        sources: [
          "https://tldraw.dev/blog/building-with-the-tldraw-mcp",
          "https://github.com/excalidraw/excalidraw-mcp#readme",
        ],
      },
      {
        id: "encrypted",
        name: "Drawings the server can’t read",
        values: ["missing", "verified"],
        note: "Excalidraw encrypts live sessions from end to end. tldraw doesn’t promise this for its website, but its desktop app keeps files on your own computer.",
        sources: [
          "https://tldraw.dev/blog/tldraw-office",
          "https://github.com/excalidraw/excalidraw#readme",
        ],
      },
      {
        id: "offline",
        name: "Work offline",
        values: ["verified", "verified"],
        note: "For offline work, tldraw offers a desktop app. Excalidraw’s makers say its web app works offline.",
        sources: [
          "https://tldraw.dev/blog/tldraw-office",
          "https://github.com/excalidraw/excalidraw#readme",
        ],
      },
      {
        id: "no-account",
        name: "Draw without an account",
        values: ["verified", "verified"],
        note: "Both open straight to a blank canvas.",
        sources: [
          "https://tldraw.dev/blog/whats-new-2025",
          "https://plus.excalidraw.com/pricing",
        ],
        tested: [0, 1],
      },
      {
        id: "live-no-account",
        name: "Start a live session without an account",
        values: ["partial", "verified"],
        note: "tldraw’s website needs the owner to sign in. Its desktop app can share with people on the same network, no account needed.",
        sources: [
          "https://github.com/tldraw/tldraw-office/releases/tag/v1.13.0",
          "https://github.com/excalidraw/excalidraw/blob/master/excalidraw-app/collab/Collab.tsx#L605-L668",
        ],
      },
      {
        id: "self-host",
        name: "Run it on your own server",
        values: ["partial", "partial"],
        note: "tldraw’s server includes live drawing but is an early preview with a 90-day key. Excalidraw’s is free for good but leaves out live drawing.",
        sources: [
          "https://tldraw.dev/blog/tldraw-office",
          "https://plus.excalidraw.com/docs/sdk/development",
        ],
      },
      {
        id: "in-product",
        name: "Free to use in your own product",
        values: ["missing", "verified"],
        note: "Excalidraw is free in any product. tldraw needs a license once your product is live, though it may grant a free one for a non-commercial project.",
        sources: [
          "https://tldraw.dev/community/license",
          "https://github.com/excalidraw/excalidraw#readme",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "tldraw",
      love: "**People like how quickly they can start drawing in tldraw**, and how well it works with a pen. Two people describe sharing a canvas with coding agents.",
      miss: "**Finding and keeping old work is a sore spot.** Some people lost boards, including one who had just made an account.",
      quotes: [
        {
          text: "It has a nice nearly-hand-drawn feel that's casual and approachable for these kinds of sketches.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47303365",
        },
        {
          text: "excellent pen and touch support.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35439098",
        },
        {
          text: "I love tldraw, but I’ll admit that more than once I’ve had to go through my web history to find a project I forgot to bookmark",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=42484402",
        },
        {
          text: "Why is tldraw getting more and more centralized/requiring a special license...",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45294162",
        },
      ],
    },
    {
      name: "Excalidraw",
      love: "**People love how little there is to think about in Excalidraw.** Some like its sketchy style.",
      miss: "**Some outgrow it.** Others struggle to keep track of drawings. One person switched to draw.io because the look felt too casual for customers.",
      quotes: [
        {
          text: "its small set of tools and default colors are perfect for me when I need to sketch a diagram",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40848312",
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
  questions: [
    [
      "Is tldraw open source?",
      "**You can read tldraw’s code, but the license has limits.** Using it in a live product takes a trial, commercial or hobby license. Excalidraw’s MIT license has no such rule.",
      "tldraw’s license",
      "https://tldraw.dev/community/license",
    ],
    [
      "Do I need an account to use tldraw?",
      "**Not to draw or save an image.** You need a free one to share from tldraw’s website or keep your boards in a list. Save signed-out work as a file before you create the account, because boards kept in the browser can get lost on the way.",
      "What a tldraw account adds",
      "https://tldraw.dev/blog/whats-new-2025",
    ],
    [
      "Does Excalidraw have pages?",
      "**No.** Put each topic in its own frame on one large canvas. The Present frames mod lets you step through them with the arrow keys. Plus lets you keep separate drawings in folders.",
      "Get the Present frames mod",
      "https://www.agent-native.com/apps/?tab=mods&mod=excalidraw-slides",
    ],
    [
      "Where do my Excalidraw drawings live?",
      "**In your browser, one at a time.** Clearing the browser can erase it, so save anything you care about as a file. Plus adds folders and cloud storage for $7 a month per person, or $6 a month paid yearly.",
      "What Excalidraw Plus includes",
      "https://plus.excalidraw.com/pricing",
    ],
    [
      "Who should stay with tldraw?",
      "**Stay if you need to keep editing your existing boards, use separate pages, comment on each other’s work, or often send links that people should only look at.** tldraw is free, so there’s no bill to escape. Switch to Excalidraw if you want to draw with people right now without accounts, need any color, or are adding a whiteboard to your own product.",
      "Open Excalidraw",
      "https://excalidraw.com",
    ],
  ],
  takeaway:
    "**Switch to Excalidraw** if you want to draw with people right now without accounts, if you’re adding a whiteboard to your own product, or if you like a real pencil look.\n\n**Stay with tldraw** if you split your boards into pages, comment on each other’s work, or often send links that people should only look at. It’s free, so there’s no bill to escape.\n\nYou can start new drawings in Excalidraw and keep editing your existing boards in tldraw.",
  method:
    "tldraw sets the standard for its own files, so we didn’t measure its A for compatibility.\n\nOn December 23, 2026, we used tldraw in a browser without signing in. We saved three labeled boxes as an SVG. The menu also offered PNG.\n\nWe used Excalidraw 0.18.1, the version Get builds on. Its Open command rejected the original tldraw board we tried, so we copied 20 boards from tldraw and pasted them into Excalidraw. We rebuilt the 20 boards ourselves in tldraw from published diagrams. For board 18, we used the spare we’d chosen in advance because we couldn’t create the original in tldraw. We saved and reopened all 20 in Excalidraw. We pasted 19 back into tldraw and checked them there. A menu blocked that step for board 11, which had already lost its shapes in Excalidraw. Excalidraw can’t open tldraw files, which holds back its Overall grade. Excalidraw’s Features grade went from a C to a B because we now give half a point each for comments, a saved list of boards and PDF export, which its maker sells in Plus. AI drawing dropped from a full point to half, because the free version limits it to ten requests a day. Together, these changes moved its Overall grade from a D to a C. The free version didn’t change.\n\nQuotes link to the original posts. Prices come from each maker’s own page.",
};
