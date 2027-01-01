import { tldrawTrial } from "../tldraw-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tldraw: GuideData = {
  slug: "tldraw",
  trial: tldrawTrial,
  grid: {
    apps: ["tldraw", "Excalidraw", "AFFiNE"],
    rows: [
      {
        id: "arrows",
        name: "Arrows that stay attached",
        values: ["verified", "verified", "verified"],
        note: "tldraw’s guide explains how to attach an arrow to a shape. In Excalidraw and AFFiNE, arrows stay attached when you move a box.",
        sources: [
          "https://tldraw.dev/sdk-features/bindings",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/blocksuite/affine/model/src/elements/connector/connector.ts",
        ],
        tested: [1],
      },
      {
        id: "sticky-notes",
        name: "Sticky notes",
        values: ["verified", "verified", "verified"],
        note: "All three have a sticky note tool.",
        sources: [
          "https://tldraw.dev/sdk-features/note-shape",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/README.md",
        ],
      },
      {
        id: "rich-text",
        name: "Bold, lists and links in text",
        values: ["verified", "missing", "verified"],
        note: "It’s an open request for Excalidraw. The Highlight words mod can mark a few words in yellow. AFFiNE text supports bold, lists and links.",
        sources: [
          "https://tldraw.dev/sdk-features/rich-text",
          "https://github.com/excalidraw/excalidraw/issues/6678",
          "https://docs.affine.pro/core-concepts/elements-of-affine/blocks",
        ],
      },
      {
        id: "frames",
        name: "Frames",
        values: ["verified", "verified", "verified"],
        note: "A frame groups part of the canvas so you can move or export it alone. AFFiNE has frames too.",
        sources: [
          "https://tldraw.dev/sdk-features/frame-shape",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://docs.affine.pro/core-concepts/elements-of-affine/frames-and-groups",
        ],
      },
      {
        id: "images",
        name: "Add images",
        values: ["verified", "verified", "verified"],
        note: "Drop a picture onto any of the three canvases.",
        sources: [
          "https://tldraw.dev/examples/local-images",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://docs.affine.pro/core-concepts/elements-of-affine/page-mode",
        ],
      },
      {
        id: "live",
        name: "Draw together live",
        values: ["verified", "verified", "verified"],
        note: "Guests don’t need an account in tldraw or Excalidraw. In AFFiNE, up to three people can draw together live in a free cloud workspace, and each needs an account.",
        sources: [
          "https://tldraw.dev/blog/whats-new-2025",
          "https://github.com/excalidraw/excalidraw/blob/master/excalidraw-app/collab/Collab.tsx#L605-L668",
          "https://affine.pro/pricing",
        ],
      },
      {
        id: "export-image",
        name: "Save as PNG or SVG",
        values: ["verified", "verified", "verified"],
        note: "tldraw saves SVG, Excalidraw offers PNG and SVG, and AFFiNE’s editor export saves a PNG of the board.",
        sources: [
          "https://tldraw.dev/sdk-features/image-export",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/blocksuite/affine/blocks/surface/src/extensions/export-manager/file-exporter.ts",
        ],
        tested: [0],
      },
      {
        id: "pen",
        name: "Pen that responds to pressure",
        values: ["verified", "verified", "verified"],
        note: "Excalidraw’s code includes a pressure setting for freehand lines. So does AFFiNE’s.",
        sources: [
          "https://tldraw.dev/sdk-features/draw-shape",
          "https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/actions/actionProperties.tsx",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/blocksuite/affine/gfx/brush/src/brush-tool.ts",
        ],
      },
      {
        id: "pages",
        name: "Several pages in one file",
        values: ["verified", "missing", "missing"],
        note: "It’s an open request for Excalidraw. Use a frame for each topic instead, and the Present frames mod to step through them. AFFiNE keeps several separate docs in one workspace, not pages inside one board file.",
        sources: [
          "https://tldraw.dev/sdk-features/pages",
          "https://github.com/excalidraw/excalidraw/issues/6460",
          "https://docs.affine.pro/core-concepts/elements-of-affine/workspaces",
        ],
      },
      {
        id: "any-color",
        name: "Pick any color",
        values: ["missing", "verified", "verified"],
        note: "tldraw has a set palette. Excalidraw accepts a color code. AFFiNE’s shape color picker accepts a custom color.",
        sources: [
          "https://tldraw.dev/sdk-features/styles",
          "https://github.com/excalidraw/excalidraw/blob/master/packages/excalidraw/components/ColorPicker/ColorInput.tsx",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/blocksuite/affine/gfx/shape/src/toolbar/config.ts",
        ],
      },
      {
        id: "libraries",
        name: "Shape libraries",
        values: ["missing", "verified", "partial"],
        note: "Excalidraw has a large public collection made by its users. tldraw is still building its own. AFFiNE offers ready-made board templates to duplicate, not a public library of shape sets.",
        sources: [
          "https://github.com/tldraw/tldraw/pull/11707",
          "https://libraries.excalidraw.com",
          "https://affine.pro/templates",
        ],
      },
      {
        id: "comments",
        name: "Comments",
        values: ["verified", "partial", "verified"],
        note: "Excalidraw keeps comments for Plus. In AFFiNE, turn on sync first.",
        sources: [
          "https://tldraw.dev/blog/building-with-the-tldraw-mcp",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/desktop/pages/workspace/detail-page/detail-page.tsx#L127-L130",
        ],
      },
      {
        id: "view-only",
        name: "Look-only links",
        values: ["verified", "partial", "verified"],
        note: "tldraw view-only links reflect later edits. Free Excalidraw sends a fixed copy. AFFiNE lets anyone with the link view a shared page while logged out.",
        sources: [
          "https://tldraw.dev/blog/whats-new-2025",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://github.com/toeverything/AFFiNE/issues/12821",
        ],
      },
      {
        id: "board-list",
        name: "A saved list of your boards",
        values: ["verified", "partial", "verified"],
        note: "Free Excalidraw keeps one drawing in your browser. Plus adds unlimited drawings and folders. AFFiNE lists your docs and boards in a workspace on your device or in the cloud.",
        sources: [
          "https://tldraw.dev/blog/whats-new-2025",
          "https://plus.excalidraw.com/pricing",
          "https://docs.affine.pro/core-concepts/elements-of-affine/workspaces",
        ],
      },
      {
        id: "export-pdf",
        name: "Save as PDF",
        values: ["missing", "partial", "verified"],
        note: "It’s an open request for tldraw. Excalidraw keeps it for Plus. AFFiNE saves a PDF, but the page holds a picture of the board, not editable shapes.",
        sources: [
          "https://github.com/tldraw/tldraw/issues/10545",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/blocksuite/affine/blocks/surface/src/extensions/export-manager/export-manager.ts",
        ],
      },
      {
        id: "mermaid",
        name: "Turn Mermaid text into shapes",
        values: ["verified", "verified", "partial"],
        note: "Paste Mermaid text into tldraw or Excalidraw and edit the result. AFFiNE shows a Mermaid preview in a code block, not boxes you can move.",
        sources: [
          "https://tldraw.dev/blog/turning-mermaid-code-into-shapes",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/packages/frontend/core/src/blocksuite/view-extensions/code-block-preview/mermaid-preview.ts",
        ],
        tested: [1],
      },
      {
        id: "videos",
        name: "Add your own videos",
        values: ["verified", "missing", "verified"],
        note: "It’s an open request for Excalidraw. AFFiNE plays a small video file on the canvas.",
        sources: [
          "https://tldraw.dev/sdk-features/assets",
          "https://github.com/excalidraw/excalidraw/issues/5757",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/blocksuite/affine/blocks/attachment/src/embed.ts",
        ],
      },
      {
        id: "web-embeds",
        name: "Show a website on the canvas",
        values: ["verified", "verified", "verified"],
        note: "All three turn links from supported sites into live windows. AFFiNE also embeds web pages such as YouTube and Figma.",
        sources: [
          "https://tldraw.dev/sdk-features/embed-shape",
          "https://github.com/excalidraw/excalidraw/blob/master/packages/element/src/embeddable.ts",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/README.md",
        ],
      },
      {
        id: "ai",
        name: "Draw from a written description",
        values: ["partial", "partial", "partial"],
        note: "Excalidraw has this built in, with ten free requests a day. Plus allows more. tldraw does it through your own AI app, such as ChatGPT. AFFiNE AI is a paid add-on for docs and whiteboards.",
        sources: [
          "https://tldraw.dev/blog/introducing-tldraw-for-chatgpt-and-codex",
          "https://plus.excalidraw.com/pricing",
          "https://affine.pro/pricing",
        ],
      },
      {
        id: "agents",
        name: "Works with AI agents",
        values: ["verified", "partial", "partial"],
        note: "An agent can open and edit your tldraw boards for free. Excalidraw’s free connection makes new drawings, and reaching your saved ones needs Plus. AFFiNE lets an AI agent create blocks on the canvas, but it cannot choose where they go yet.",
        sources: [
          "https://tldraw.dev/blog/building-with-the-tldraw-mcp",
          "https://github.com/excalidraw/excalidraw-mcp#readme",
          "https://github.com/toeverything/AFFiNE/issues/14448",
        ],
      },
      {
        id: "encrypted",
        name: "Drawings the server can’t read",
        values: ["missing", "verified", "missing"],
        note: "Excalidraw encrypts live sessions from end to end. tldraw doesn’t promise this for its website, but its desktop app keeps files on your own computer. For AFFiNE, encrypting files on your computer is still an open request.",
        sources: [
          "https://tldraw.dev/blog/tldraw-office",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://github.com/toeverything/AFFiNE/issues/5491",
        ],
      },
      {
        id: "offline",
        name: "Work offline",
        values: ["verified", "verified", "verified"],
        note: "For offline work, tldraw offers a desktop app. Excalidraw’s makers say its web app works offline. AFFiNE’s desktop app works offline with files on your device.",
        sources: [
          "https://tldraw.dev/blog/tldraw-office",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://affine.pro/download",
        ],
      },
      {
        id: "no-account",
        name: "Draw without an account",
        values: ["verified", "verified", "verified"],
        note: "tldraw and Excalidraw open straight to a blank canvas. AFFiNE’s free desktop app draws in a local workspace without an account. Its web app asks you to sign in.",
        sources: [
          "https://tldraw.dev/blog/whats-new-2025",
          "https://plus.excalidraw.com/pricing",
          "https://docs.affine.pro/core-concepts/elements-of-affine/workspaces",
        ],
        tested: [0, 1],
      },
      {
        id: "live-no-account",
        name: "Start a live session without an account",
        values: ["partial", "verified", "partial"],
        note: "tldraw’s website needs the owner to sign in. Its desktop app can share with people on the same network, no account needed. In AFFiNE, people join a cloud workspace by email and need an account.",
        sources: [
          "https://github.com/tldraw/tldraw-office/releases/tag/v1.13.0",
          "https://github.com/excalidraw/excalidraw/blob/master/excalidraw-app/collab/Collab.tsx#L605-L668",
          "https://docs.affine.pro/core-concepts/elements-of-affine/workspaces",
        ],
      },
      {
        id: "self-host",
        name: "Run it on your own server",
        values: ["partial", "partial", "partial"],
        note: "tldraw’s server includes live drawing but is an early preview with a 90-day key. Excalidraw’s is free for good but leaves out live drawing. AFFiNE’s server is a separate edition you install yourself. It’s free for up to ten people.",
        sources: [
          "https://tldraw.dev/blog/tldraw-office",
          "https://plus.excalidraw.com/docs/sdk/development",
          "https://docs.affine.pro/self-host-affine/features/basic-user-quota",
        ],
      },
      {
        id: "in-product",
        name: "Free to use in your own product",
        values: ["missing", "verified", "partial"],
        note: "Excalidraw is free in any product. tldraw needs a license once your product is live, though it may grant a free one for a non-commercial project. AFFiNE’s editor is MIT licensed, but its server code and some native desktop code use AFFiNE’s own license.",
        sources: [
          "https://tldraw.dev/community/license",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://github.com/toeverything/AFFiNE/blob/v0.27.4/LICENSE",
        ],
      },
    ],
  },
  gridIntro:
    "**Use tldraw to keep several pages in one drawing.** Excalidraw turns a typed flowchart into movable boxes, while AFFiNE keeps formatted notes with your board.",
  feedback: [
    {
      name: "tldraw",
      love: "**People like how quickly they can start drawing in tldraw**, and how well it works with a pen. Two people describe sharing a canvas with coding agents.",
      miss: "**Finding and keeping old boards.** Some people reported losing work.",
      quotes: [
        {
          emphasis: "casual and approachable for these kinds of sketches",
          text: "It has a nice nearly-hand-drawn feel that's casual and approachable for these kinds of sketches.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47303365",
        },
        {
          emphasis: "excellent pen and touch support",
          text: "excellent pen and touch support.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35439098",
        },
        {
          emphasis: "had to go through my web history",
          text: "I love tldraw, but I’ll admit that more than once I’ve had to go through my web history to find a project I forgot to bookmark",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=42484402",
        },
        {
          emphasis: "more and more centralized",
          text: "Why is tldraw getting more and more centralized/requiring a special license...",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45294162",
        },
      ],
    },
    {
      name: "Excalidraw",
      love: "**People love how little there is to think about in Excalidraw.** Some like its sketchy style.",
      miss: "**Keeping track of drawings** as projects grow.",
      quotes: [
        {
          emphasis: "my quick go-to option",
          text: "I tend to switch between different digital boards, and I often find that Excalidraw is my quick go-to option.",
          source: "TidBITS Talk, 2025",
          href: "https://talk.tidbits.com/t/dia-browser-debuts-with-contextual-ai-chat-but-arc-users-feel-left-behind/31325/8",
        },
        {
          emphasis: "default colors are perfect for me",
          text: "its small set of tools and default colors are perfect for me when I need to sketch a diagram",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40848312",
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
    { name: "AFFiNE" },
  ],
  questions: [
    [
      "Is tldraw open source?",
      "**You can read tldraw’s code, but the license has limits.** Using it in a live product takes a trial, commercial or hobby license. Excalidraw’s MIT license has no such rule. Most of AFFiNE, including the whiteboard editor, is MIT licensed, but its server code and some native desktop code use AFFiNE’s own license.",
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
      "https://www.agent-native.com/apps/mods/excalidraw-slides/",
    ],
    [
      "Where do my Excalidraw drawings live?",
      "**In your browser, one at a time.** Clearing the browser can erase it, so save anything you care about as a file. Plus adds folders and cloud storage for $7 a month per person, or $6 a month paid yearly.",
      "What Excalidraw Plus includes",
      "https://plus.excalidraw.com/pricing",
    ],
    [
      "Who should stay with tldraw?",
      "**Stay if you need to keep editing your existing boards, use separate pages, or send live view-only links.** tldraw is free, so there’s no bill to escape.\n\nSwitch to Excalidraw to draw without accounts, pick any color, or embed a whiteboard in your own product. Choose AFFiNE to keep boards alongside notes in a workspace you can run yourself, free for up to ten people.",
      "Open Excalidraw",
      "https://excalidraw.com",
    ],
    [
      "Does AFFiNE need an account?",
      "**Not for local drawing.** AFFiNE’s desktop app keeps a local workspace on your device. Drawing together in a cloud workspace needs a free account and an email invite.",
      "How AFFiNE workspaces work",
      "https://docs.affine.pro/core-concepts/elements-of-affine/workspaces",
    ],
  ],
  takeaway:
    "**Switch to Excalidraw to draw with people right now without accounts**, add a whiteboard to your own product, or get a sketchy pencil look.\n\n**Choose AFFiNE if you want boards to live with your notes** or want to run a workspace on your own server (free for up to ten people). Its AI is a paid add-on, and guests need an account to draw.\n\n**Stay with tldraw if you split boards into pages**, need live view-only links, or must keep editing your existing tldraw boards. It’s free, so there’s no bill to escape.",
  method:
    "We tested Excalidraw with boards from tldraw. tldraw is the reference for its own format, so its Compatibility says Native. Overall leaves it out. AFFiNE’s Import list has Markdown, HTML, Notion, Obsidian, Bear, OneNote, Docx and Snapshot, with no tldraw entry; feeding a .tldr board file to its Markdown import in a local workspace failed with “No file selected”, leaving no new document.\n\nOn December 23, 2026, we used tldraw in a browser without signing in. We saved three labeled boxes as an SVG. The menu also offered PNG.\n\nWe used Excalidraw 0.18.1, the version Get builds on. Its Open command rejected the original tldraw board we tried, so we copied 20 boards from tldraw and pasted them into Excalidraw. We rebuilt the 20 boards ourselves in tldraw from published diagrams. For board 18, we used the spare we’d chosen in advance because we couldn’t create the original in tldraw. We saved and reopened all 20 in Excalidraw. We pasted 19 back into tldraw and checked them there. A menu blocked that step for board 11, which had already lost its shapes in Excalidraw. Excalidraw can’t open tldraw files. Separately, in self-hosted Excalidraw on Linux, turning on Embed scene kept exported PNG text and rectangles editable when dropped onto a blank canvas, while exporting with Embed scene off moved the drawing as one flat image. Excalidraw’s Features grade went from a C to a B because we now give half a point each for comments, a saved list of boards and PDF export, which its maker sells in Plus. AI drawing dropped from a full point to half, because the free version limits it to ten requests a day. The free version didn’t change.\n\nQuotes link to the original posts. Prices, licensing terms and untested features (including tldraw’s rich-text labels and licensing rules) come from each maker’s own pages and documentation.\n\nWe only made the board in the AFFiNE picture (in AFFiNE 0.27.4 on a Mac) and moved a box to see whether its arrow followed; everything else about AFFiNE comes from its makers’ docs, code, pricing page and issue tracker, checked on December 24, 2026.",
};
