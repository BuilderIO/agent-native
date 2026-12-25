import { clipSlide, figcraftRadius, figcraftResize } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const fc =
  "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/";

export const figcraft: AppGuide = {
  id: "figcraft",
  name: "FigCraft",
  path: "/apps/reviews/figcraft/",
  title: "FigCraft review 2027: Can it replace Figma?",
  description:
    "FigCraft is a free, open-source design app that runs offline. It covers drawing, prototypes and developer handoff, but a Figma copy can lose notes and pattern fills.",
  intro:
    "Draw a screen, link it to the next one, hand it to a developer. In FigCraft your hands already know what to do, and there’s nothing to pay. So what happens when the rest of your team is still on Figma?",
  verdict: {
    intro:
      "FigCraft is a free design app for Mac, Windows and Linux. It runs on your own computer and works offline, with tools in familiar places. A team library, plugins and a Figma file at the end are where it can fall short.",
    good: [
      "**Show a client how the screens fit together.** FigCraft’s documentation explains how to link screens into a clickable prototype and share measurements and code with a developer.",
      "**Try a new layout without losing the old one.** FigCraft’s documentation says you can name and keep earlier versions in the same file.",
      "**Start without an account.** You can keep the design on your own computer and work offline.",
    ],
    bad: [
      "**Check what your developer needs.** FigCraft’s documentation says its Figma export leaves out measurements, developer notes and pattern fills.",
      "**The Share button has limits.** FigCraft suggests a public server, but the Agent-Native version blocks connections to it. We didn’t start a live session.",
      "**Figma’s plugins won’t run.** Before switching, check how you’d handle the jobs you use them for.",
    ],
  },
  edition: "Tested December 2026 · FigCraft web edition 0.20.0 · Alpha",
  choice: "A free, open-source design app for Mac, Windows and Linux",
  reason:
    "FigCraft’s guides cover drawing a screen, linking it to the next one and handing measurements and code to a developer. You can design offline.",
  slides: [
    clipSlide(figcraftResize),
    clipSlide(figcraftRadius),
    {
      src: "/store-preview/guides/figma-alternatives/figcraft-dev.webp",
      width: 1440,
      height: 900,
      alt: "FigCraft 0.20.0 in developer view with a Trail Pass Card component, a 28 px spacing guide on the canvas, and Layout sizes, Fills and CSS code in the right panel",
    },
  ],
  headline: "How does FigCraft feel next to Figma?",
  body: "One reviewer kept finding familiar tools where Figma puts them. **Sharing is the bigger change.** You can keep a design on your own computer, but the Agent-Native version cannot connect to a team server.",
  result:
    "In the web edition, we saw a Publish button beside a local component in Libraries. We didn’t try publishing it.",
  snag: "FigCraft’s documentation says exported prototypes leave out scrolling and overlays.",
  comparison: "Features",
  tradeoff:
    "**Get installs FigCraft’s web edition.** You’ll see sharing and library controls, but the Agent-Native version blocks connections to outside servers. You’ll need the desktop app for the Agent tab.",
  notes: {
    prototypes:
      "FigCraft’s guide describes linking screens and playing a prototype. The exported version leaves out scrolling and overlays.",
    plugins:
      "Figma’s plugins don’t run in FigCraft, which has a small plugin system of its own.",
    libraries:
      "The web edition shows a team library link and a Publish button. The Agent-Native version blocks connections to outside servers.",
    "live-editing":
      "Share offers to start a session or join one with a code. FigCraft says the web edition can’t host a session, and the Agent-Native version blocks outside servers.",
    "version-history":
      "FigCraft says it keeps named versions inside its own files.",
    handoff:
      "FigCraft has measurements, notes and code, but not every Dev Mode tool. Figma’s full Dev Mode needs a Dev or Full seat.",
    ai: "Figma’s AI has a credit limit. FigCraft’s desktop app has an Agent tab, where you connect your own AI account. The browser version and Agent-Native version don’t have it, and we haven’t tried it.",
    "own-ai":
      "We couldn’t confirm whether Figma works with your own AI account. FigCraft’s desktop app lets you connect your own AI account. In the web edition, selecting Agent settings didn’t open an assistant. We didn’t try connecting an account.",
    "own-files":
      "Figma keeps your files on its servers, and you can save copies. FigCraft keeps ordinary files on your computer.",
    "open-figma":
      "FigCraft can import a local Figma file. Keep the original so you can check the design alongside it.",
    "save-figma":
      "FigCraft’s documentation says its Figma export leaves out comments, developer notes, measurements and pattern fills.",
    components:
      "Change the main button and every copy follows, in Figma and in FigCraft.",
    "auto-layout": "Both can resize and space a design as its contents change.",
    comments:
      "FigCraft’s documentation says you can pin a comment to a spot on the design, as in Figma.",
    "shape-tools": "Both draw rectangles, ellipses, lines and custom shapes.",
  },
  compatibility: {
    heading: "Can you send your work back to Figma?",
    table: {
      rowLabel: "What you bring",
      takeaway: "Keep the .figcraft original beside any Figma copy you send.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Figma .fig file in",
          cells: [
            { status: "partial", text: "19 of 21 imported" },
            "FigCraft crashed while importing the other two. We could judge the first view for only 6 of the 19, and all six showed differences.",
          ],
        },
        {
          app: "Figma design edited in FigCraft and saved as .fig",
          cells: [
            { status: "partial", text: "5 of 19 matched apart from our edit" },
            "All 19 copies opened in Figma with our heading edit exact. The match covers only the views we checked. FigCraft’s notes say comments, developer notes, measurements and pattern fills are left out.",
          ],
        },
        {
          app: "Exported prototype (web page)",
          cells: [
            { status: "partial", text: "Listed in FigCraft’s guide" },
            "The guide says scrolling and overlays are left out of the exported version. We haven’t tried it.",
          ],
        },
      ],
    },
    body: "**Open the .fig copy in Figma before you send it.**",
    evidence: {
      label: "What FigCraft keeps in a Figma file",
      href: fc + "docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Switch to FigCraft if you design on your own and you’re starting something new.** A portfolio, a side project or an app idea is a great place to begin.\n\n**Stay with Figma if you rely on plugins, your team shares a library, or a client expects a Figma file at the end.** You’d have to check every file before it goes out.",
  feedback: "One reviewer kept finding tools where Figma keeps them.",
  method: [
    [
      "Figma is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We tried 21 Figma designs in FigCraft. It crashed while importing two designs. Figma opened all 19 returned copies without repair. The edited heading was exact, in place and still editable in each one. Apart from that edit, 5 of 19 matched the original in the views we checked in Figma. We could judge the first view in FigCraft for only 6 of 19, and all six showed differences. We can’t say how often a design looked right both ways.",
    ],
    [
      "We checked the originals and returned copies in Figma in Safari with Figma’s font helper running. We used Safari because we couldn’t complete desktop sign-in in our setup. For two designs, the Mac we used to edit them and the Mac we used to check them had different versions of Avenir and Avenir Next.",
    ],
    [
      "FigCraft’s Features grade fell from B to C because we now give half credit for its desktop assistant and connecting your own AI account.",
    ],
    [
      "The web edition (FigCraft 0.20.0) shows Share options and a local component with library and Publish controls. The Agent-Native version blocks outside server connections. We didn’t start a session or publish anything.",
    ],
    [
      "Our descriptions of prototypes, comments, developer tools, auto layout, the desktop Agent tab, plugins and version history come from ",
      { text: "FigCraft’s documentation", href: fc + "README.md" },
      ". We haven’t tried them.",
    ],
  ],
  credits: [
    {
      text: "Red hour clip: This is our own build with mods in it, not an untouched download. The pointer was drawn in and follows the real mouse.",
    },
    {
      text: "FigCraft developer-view picture: FigCraft 0.20.0, developer view with spacing guides and CSS code on our own card design.",
    },
  ],
  original: "figma",
  studies: {},
  questions: [
    [
      "Is FigCraft really free?",
      "**Yes.** It’s open source, with no seats to pay for and no account.",
      "FigCraft’s project page",
      fc + "README.md",
    ],
    [
      "Does FigCraft work offline?",
      "**Yes.** You can design offline and keep your files on your computer. Sharing online sends information to a server.",
      "FigCraft’s project page",
      fc + "README.md",
    ],
    [
      "Does FigCraft have AI built in?",
      "**Yes, in the desktop app.** Its Agent tab edits the open design, and you connect your own AI account or a model on your computer. The browser version and the Agent-Native version don’t have it. We haven’t tried it.",
      "FigCraft’s notes on the Agent tab",
      fc + "docs/harness.md",
    ],
    [
      "What can I export from FigCraft?",
      "**PNG, JPG, WebP, SVG and PDF**, according to its documentation. Text stays selectable in a PDF. In an SVG you can keep text as text or turn it into shapes, which helps when the other person doesn’t have your font.",
      "FigCraft’s file formats",
      fc + "docs/file-format-parity.md",
    ],
    [
      "Can I use FigCraft for paid work?",
      "**Yes.** Its open-source license allows commercial use. It’s still an alpha, so keep backups of anything a client is waiting for.",
      "FigCraft’s license",
      fc + "README.md",
    ],
    [
      "Does FigCraft support pattern fills?",
      "**Partly.** You can make them, but they’re left out when you save a Figma file.",
      "What FigCraft keeps in a Figma file",
      fc + "docs/file-format-parity.md",
    ],
  ],
};
