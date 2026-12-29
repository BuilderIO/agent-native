// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { tldrawExcalidrawGuide } from "../../task-pages";
import type { VersusGuide } from "./types";

const tldrawSite = "https://www.tldraw.com/";
const tldrawDocs = "https://tldraw.dev/";
const tldrawLicense = "https://tldraw.dev/community/license";
const excalidrawRepo = "https://github.com/excalidraw/excalidraw";
const excalidrawPricing = "https://plus.excalidraw.com/pricing";
const feedbackEvidence =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/community/december/feedback-counts.json";

function clip(name: string, alt: string, caption?: string) {
  const path = "/store-preview/guides/tldraw-vs-excalidraw/" + name;
  return {
    src: path + ".mp4",
    poster: path + ".webp",
    width: 1280,
    height: 800,
    alt,
    ...(caption && { caption }),
  };
}

export const tldrawVsExcalidraw: VersusGuide = {
  ...tldrawExcalidrawGuide,
  slug: "tldraw-vs-excalidraw",
  heading: "tldraw vs Excalidraw",
  lead: "Both whiteboards start hand-drawn and keep arrows attached when you move boxes. **Pick tldraw to keep a project’s pages and comments in one board. Pick Excalidraw to send a link and draw together with no account.**",
  quickTake:
    "**Choose tldraw** for **several pages and comments in one board** on a free account.\n**Choose Excalidraw** for **instant shared rooms with no sign-in** and an open-source editor you can customize with mods.",
  interfaceIntro:
    "Two people can edit the same board live in both. Excalidraw skips the sign-in.",
  compatibility: "none",
  apps: [
    {
      id: "tldraw",
      name: "tldraw",
      outside: {
        icon: "tldraw.png",
        href: tldrawSite,
        action: "Visit tldraw",
        price: {
          label: "Free",
          note: "Free web and desktop whiteboards. Embedding the tldraw SDK in a live product requires a license.",
          url: tldrawLicense,
        },
      },
      reports: {
        name: "tldraw",
        period: "2023 to December 2026",
        sources: [
          { label: "Hacker News", counts: [24, 6, 7] },
          { label: "LinuxFr.org", counts: [0, 1, 0] },
          { label: "TabNews", counts: [1, 0, 0] },
          { label: "YouTube", counts: [1, 0, 0] },
          { label: "X", counts: [2, 0, 0] },
        ],
        href: feedbackEvidence,
        love: "People like how quickly tldraw starts drawing, its clean hand-drawn feel and its responsive pen and touch canvas.",
        miss: "Critics cite finding older browser-saved boards, a report of losing local drafts after cloud sign-up and the commercial SDK license.",
      },
      opening: clip(
        "tldraw-draw-branch",
        "Drawing an Import data branch at factory default settings on tldraw.com and dragging Workspace upward while all three connected arrows stay bound.",
        "Default drawing on tldraw.com: adding Import data and dragging Workspace upward with all three bound arrows following.",
      ),
      interfaceClip: clip(
        "tldraw-multiplayer",
        "Two isolated browser sessions editing the same onboarding flow live in tldraw while a teammate moves Import data and adds a Skip if solo sticky note.",
        "Live multiplayer in tldraw’s official sync demo across two browser sessions (tldraw.com asks the host to sign in first).",
      ),
      text: {
        intro:
          "tldraw pairs a subtle hand-drawn canvas with an always-visible style palette, multiple pages per board and rich formatting inside shape labels.",
        good: [
          "**Multiple pages and rich text in one file.** Keep onboarding steps, empty states and billing flows on separate pages, and format bold text, lists or links inside labels.",
          "**Free account adds boards, comments and live view-only links.** A saved board list, comments and live view-only links come with a free account, alongside a free offline desktop app.",
        ],
        bad: [
          "**Sharing on tldraw.com requires an account.** You can draw signed out, but starting a live web room asks you to sign in, and one user reported losing browser-saved boards after signing up.",
          "**Fixed palette and licensed SDK.** Colors come from a preset 12-color swatch rather than custom hex codes. Building a canvas into your own product? Check tldraw’s license.",
        ],
        clip: clip(
          "tldraw-pages-style",
          "Highlighting Workspace with a solid straight outline and blue fill in tldraw, then adding and naming a Billing page inside the same board.",
          "Switching Workspace to straight solid lines and adding a Billing page inside the same board in tldraw’s official sync demo.",
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            emphasis: "casual and approachable for these kinds of sketches",
            text: "It has a nice nearly-hand-drawn feel that\u2019s casual and approachable for these kinds of sketches.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47303365",
          },
          {
            kind: "good",
            emphasis: "excellent pen and touch support",
            text: "excellent pen and touch support.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=35439098",
          },
          {
            kind: "bad",
            emphasis: "lost all the files from browser storage",
            text: "I just signed up to the tldraw cloud and lost all the files from browser storage :\u0027(",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=45300211",
          },
          {
            kind: "bad",
            emphasis: "had to go through my web history",
            text: "I love tldraw, but I\u2019ll admit that more than once I\u2019ve had to go through my web history to find a project I forgot to bookmark",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=42484402",
          },
        ],
      },
    },
    {
      id: "excalidraw",
      name: "Excalidraw",
      opening: clip(
        "excalidraw-draw-branch",
        "Drawing an Import data branch at factory default settings on excalidraw.com and dragging Workspace upward while all three connected arrows stay bound.",
        "Default drawing on excalidraw.com: adding Import data and dragging Workspace upward with all three bound arrows following.",
      ),
      interfaceClip: clip(
        "excalidraw-multiplayer",
        "Two isolated browser sessions editing the same onboarding flow live on excalidraw.com with no account while a teammate moves Import data and adds a Skip if solo sticky note.",
        "Live multiplayer on excalidraw.com across two browser sessions with no sign-in.",
      ),
      text: {
        intro:
          "Excalidraw keeps the canvas uncluttered until you select a shape, ships under the MIT license and opens a large library of community shapes and mods.",
        good: [
          "**Zero-account encrypted collaboration.** Click Share, copy the link and draw with guests immediately in an end-to-end encrypted session.",
          "**Custom hex colors, shape libraries and editable exports.** Switch to straight lines, pick any hex color, drop in community shapes and turn on Include drawing data so exported PNGs or SVGs stay editable.",
          "**Tidy diagram mod for instant cleanup.** When a quick flow turns messy, run the Tidy diagram mod to align boxes and route arrows cleanly in one step.",
        ],
        bad: [
          "**Free Excalidraw keeps one scene in browser storage.** Unlimited scenes, cloud folders, comments, read-only links and PDF/PPTX export live in paid Excalidraw Plus rather than the free tier.",
          "**Simpler label formatting.** You can change the font or color for a whole label, but you cannot bold a single word or add inline lists inside a box.",
        ],
        clip: clip(
          "excalidraw-polish-export",
          "Switching the onboarding flow to straight lines in Excalidraw, tinting Workspace blue and turning on Include drawing data in the Export dialog.",
          "Switching to straight lines, highlighting Workspace and turning on Include drawing data before exporting from Excalidraw.",
        ),
        questions: [],
        quotes: [
          {
            kind: "good",
            emphasis: "No login required",
            text: "No login required, so I\u2019ve used it a lot for remote job interviews.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=38002948",
          },
          {
            kind: "good",
            emphasis: "my quick go-to option",
            text: "I tend to switch between different digital boards, and I often find that Excalidraw is my quick go-to option.",
            source: "TidBITS Talk, 2025",
            url: "https://talk.tidbits.com/t/dia-browser-debuts-with-contextual-ai-chat-but-arc-users-feel-left-behind/31325/8",
          },
          {
            kind: "bad",
            emphasis: "hard to manage different drawings",
            text: "I use excalidraw a lot and it\u2019s hard to manage different drawings.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47576371",
          },
          {
            kind: "bad",
            emphasis: "looks very unprofessional",
            text: "It also looks very unprofessional so if you ever have to write customer-facing diagrams, you have tool fragmentation.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47577014",
          },
        ],
      },
    },
  ],
  stories: [],
  gridIntro:
    "Both whiteboards bind arrows to boxes, start with hand-drawn strokes and switch to straight lines. The rows below show where they split.",
  grid: {
    apps: ["tldraw", "Excalidraw"],
    rows: [
      {
        id: "core-canvas",
        name: "Bound arrows, straight-line toggle and live cursors",
        values: ["verified", "verified"],
        note: "Both bind arrows to moving boxes, start hand-drawn with a straight-line option and sync live cursors and sticky notes.",
        sources: [
          tldrawDocs + "sdk-features/bindings",
          excalidrawRepo + "#readme",
        ],
      },
      {
        id: "no-account-room",
        name: "Start a live web room without an account",
        values: ["partial", "verified"],
        note: "Excalidraw starts a shareable live session with no login. tldraw.com asks the host to sign in first; tldraw’s desktop app supports account-free local network sharing.",
        sources: [
          "https://github.com/tldraw/tldraw-office/releases/tag/v1.13.0",
          excalidrawRepo + "/blob/master/excalidraw-app/collab/Collab.tsx",
        ],
      },
      {
        id: "e2e-encryption",
        name: "End-to-end encrypted live sessions",
        values: ["missing", "verified"],
        note: "Excalidraw encrypts live rooms end to end. tldraw does not advertise E2E encryption on tldraw.com, though its desktop app stores local files on your device.",
        sources: [
          tldrawDocs + "blog/tldraw-office",
          excalidrawRepo + "#readme",
        ],
      },
      {
        id: "pages",
        name: "Multiple pages in one board",
        values: ["verified", "missing"],
        note: "tldraw supports multiple pages inside one file. Free Excalidraw uses frames on one canvas (the Present frames mod steps through them); Excalidraw Plus adds unlimited scenes and cloud folders.",
        sources: [
          tldrawDocs + "sdk-features/pages",
          "https://github.com/excalidraw/excalidraw/issues/6460",
        ],
      },
      {
        id: "rich-text",
        name: "Rich text inside shape labels",
        values: ["verified", "missing"],
        note: "tldraw supports bold words, lists and links inside shapes. Excalidraw applies one style across an entire text label.",
        sources: [
          tldrawDocs + "sdk-features/rich-text",
          "https://github.com/excalidraw/excalidraw/issues/6678",
        ],
      },
      {
        id: "comments-boards",
        name: "Free saved boards, comments and read-only links",
        values: ["verified", "partial"],
        note: "Included with a free tldraw account. Free Excalidraw keeps one scene in browser storage; Excalidraw Plus ($6/user/mo billed annually) adds unlimited cloud scenes, comments and read-only links.",
        sources: [tldrawDocs + "blog/whats-new-2025", excalidrawPricing],
      },
      {
        id: "offline-desktop",
        name: "Free offline desktop app",
        values: ["verified", "missing"],
        note: "tldraw ships a free standalone desktop app for local files. Excalidraw runs in the browser (or as a PWA) without an official standalone desktop app.",
        sources: [
          tldrawDocs + "blog/tldraw-office",
          excalidrawRepo + "#readme",
        ],
      },
      {
        id: "editable-export",
        name: "Editable PNG and SVG exports",
        values: ["missing", "verified"],
        note: "Excalidraw’s Include drawing data toggle embeds editable scene state inside exported PNG or SVG files. tldraw exports static PNG/SVG images and saves editable files separately as .tldr.",
        sources: [
          tldrawDocs + "sdk-features/image-export",
          excalidrawRepo + "/blob/master/packages/excalidraw/data/blob.ts",
        ],
      },
      {
        id: "mit-embed",
        name: "MIT license for embedding in your own product",
        values: ["missing", "verified"],
        note: "Excalidraw is MIT licensed for any product. Embedding the tldraw SDK in a live product requires a tldraw license key.",
        sources: [tldrawLicense, excalidrawRepo + "#readme"],
      },
    ],
  },
  prices:
    "Both web apps are free to use. A free tldraw account adds saved boards, comments and web sharing, while embedding the tldraw SDK in a live product requires a commercial license. Free Excalidraw gives you one browser scene and live rooms; Excalidraw Plus ($6/user/mo billed annually, 14-day trial) adds unlimited cloud scenes, comments, read-only links and PDF/PPTX export.",
  method: [
    [
      "Live web checks. On December 29, 2026 we verified factory defaults, connected-branch dragging, styling and two-session collaboration across tldraw and Excalidraw in clean Chromium 156 contexts at 1280×800 on the same four-step SaaS onboarding flow.",
    ],
    [
      "Grades and sources. Compatibility is left Not tested for both apps here because Excalidraw’s standalone review grades Mermaid import against Miro, and neither whiteboard opens the other’s native file format (.tldr or .excalidraw). User feedback uses 42 counted tldraw reports alongside Excalidraw’s review sample, and Active development counts 26 weeks of commits (June 29 to December 27, 2026) from tldraw/tldraw and excalidraw/excalidraw. Primary pricing and licensing sources checked December 29, 2026: ",
      { text: "tldraw license", href: tldrawLicense },
      " and ",
      { text: "Excalidraw Plus pricing", href: excalidrawPricing },
      ".",
    ],
  ],
  related: [
    {
      name: "Excalidraw review",
      path: "/apps/reviews/excalidraw/",
      icon: "/store-preview/icons/excalidraw.svg",
    },
    {
      name: "Turn a Mermaid flowchart into an Excalidraw drawing",
      path: "/apps/guides/mermaid-to-excalidraw/",
      icon: "/store-preview/icons/excalidraw.svg",
    },
    {
      name: "tldraw alternatives",
      path: "/apps/alternatives/tldraw/",
      icon: "/store-preview/icons/tldraw.png",
    },
  ],
};
