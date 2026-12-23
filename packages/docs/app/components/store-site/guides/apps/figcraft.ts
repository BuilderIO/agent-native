import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const img = "/store-preview/guides/figma-alternatives/";
const fc =
  "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/";
const food = {
  text: "Social Food App by Daniyal Ahmadi for Tuts+",
  href: "https://github.com/tutsplus/free-ui-kit-social-food-app",
};
const wallet = {
  text: "IT-Wallet by Designers Italia",
  href: "https://github.com/italia/design-it-wallet-ux-resources",
};

export const figcraft: AppGuide = {
  id: "figcraft",
  name: "FigCraft",
  path: "/apps/reviews/figcraft/",
  title: "FigCraft review 2027: Can it replace Figma?",
  description:
    "FigCraft suits someone designing a new project alone. Stay with Figma if your team shares a library or expects Figma files back.",
  intro:
    "Draw a screen, link it to the next one, hand it to a developer. In FigCraft your hands already know what to do, and there’s nothing to pay. So what happens when the rest of your team is still on Figma?",
  verdict: {
    intro:
      "FigCraft is a free design app for Mac, Windows and Linux. It feels a lot like Figma, but it runs on your own computer and works offline. **It’s a great fit for a new project that you’ll design by yourself.** Think harder if your team shares a library, or if someone expects a Figma file at the end.",
    good: [
      "**You can show how an app will work, not just how it looks.** In the web version, you can link two screens of a food app, press play and click from a recipe to its comments. Select a layer and a developer gets its size, font and color, with code to copy.",
      "**Try a new layout without losing the old one.** FigCraft’s documentation says you can name and keep earlier versions in the same file.",
      "**There’s very little to relearn.** The auto layout settings for direction, size, gap and padding sit where Figma puts them. You don’t have to make an account to start.",
    ],
    bad: [
      "**Check what your developer needs.** FigCraft’s documentation says its Figma export leaves out measurements, developer notes and pattern fills.",
      "**The Share button has limits.** FigCraft suggests a public server, but the Store blocks connections to it. We didn’t start a live session.",
      "**Figma’s plugins won’t run.** Before switching, check how you’d handle the jobs you use them for.",
    ],
  },
  edition:
    "Tested December 2026 · FigCraft web editions 0.20.0 and 0.21.0 · Alpha",
  choice: "A free, open-source design app for Mac, Windows and Linux",
  reason:
    "FigCraft covers the whole job in one free app. You can draw a screen, turn it into a clickable prototype and give a developer the measurements and code, all offline.",
  window: {
    src: img + "social-food-app-figcraft.webp",
    width: 1920,
    height: 1200,
    alt: "Three food app screens open in FigCraft, with layers on the left and styles on the right",
  },
  slides: [
    {
      src: img + "developer-view-figcraft.webp",
      width: 1920,
      height: 1200,
      alt: "A heading selected in FigCraft’s developer view, with its size, font, color and CSS",
      caption:
        "The developer view in FigCraft’s web version lists a layer’s size, font and color, with code to copy. The pink bands are the design’s own column guides.",
      credit: {
        ...wallet,
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: img + "flickclean-figcraft.webp",
      width: 1920,
      height: 1200,
      alt: "Ten app store panels for a photo cleaner open in FigCraft",
      caption:
        "A set of photo-heavy app store graphics, side by side in FigCraft’s web version.",
      credit: {
        text: "FlickClean by Olivier Lüthy",
        href: "https://github.com/olivierluethy/FlickClean-Docu",
        license: "https://spdx.org/licenses/MIT.html",
      },
    },
  ],
  originalLead: img + "text-figma.webp",
  headline: "How does FigCraft feel next to Figma?",
  body: "Familiar, with less polish. Pages and layers are on the left, settings are on the right and the tools sit along the bottom, so **you won’t need to relearn how to design.** What you notice is what isn’t there: no team space to land in, no Figma plugins to reach for. It’s just your files on your computer.",
  result:
    "We linked two screens in the web edition and clicked from a recipe to its comments.",
  snag: "FigCraft’s documentation says exported prototypes leave out scrolling and overlays.",
  comparison: "Features",
  tradeoff:
    "**Get installs FigCraft’s web edition.** You’ll see sharing and library controls, but the Store blocks connections to outside servers. You’ll need the desktop app for the Agent tab.",
  notes: {
    prototypes:
      "We linked two screens and played them in FigCraft’s web edition. FigCraft says a prototype exported as one file leaves out scrolling and overlays.",
    plugins:
      "Figma’s plugins don’t run in FigCraft, which has a small plugin system of its own.",
    libraries:
      "The web edition shows a team library link and a Publish button. The Store blocks connections to outside servers.",
    "live-editing":
      "Share offers to start a session or join one with a code. FigCraft says the web edition can’t host a session, and the Store blocks outside servers.",
    "version-history":
      "FigCraft says it keeps named versions inside its own files.",
    handoff:
      "FigCraft has measurements, notes and code, but not every Dev Mode tool. Figma’s full Dev Mode needs a Dev or Full seat.",
    ai: "Figma’s AI has a credit limit. FigCraft’s desktop app has an Agent tab, where you connect your own AI account. The browser version and Store edition don’t have it, and we haven’t tried it.",
    "own-ai":
      "FigCraft’s desktop app lets you connect your own AI account. In the web edition, selecting Agent settings didn’t open an assistant. We didn’t try connecting an account.",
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
      "Both let you pin a comment to the spot you mean. We left one in FigCraft’s web version.",
    "shape-tools": "Both draw rectangles, ellipses, lines and custom shapes.",
  },
  compatibility: {
    heading: "Can you send your work back to Figma?",
    body: "FigCraft can save a Figma file. **Keep the .figcraft original** if your team needs comments, developer notes, measurements or pattern fills. FigCraft’s own notes say those are left out of the Figma copy.",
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
      "In FigCraft 0.20.0, the web edition Get installs, we saw the Share options and a local component with library and Publish controls. We didn’t start a session or publish anything. The pictures, prototype, developer view and comment come from the 0.21.0 web edition.",
    ],
    [
      "Our descriptions of the desktop Agent tab, plugins and version history come from ",
      { text: "FigCraft’s documentation", href: fc + "README.md" },
      ". We haven’t tried them.",
    ],
  ],
  original: "figma",
  studies: {
    "auto-layout": {
      heading: "Will you need to learn new controls?",
      body: "No. Direction, size, gap and padding sit where Figma puts them. **If you know Figma’s auto layout, you know FigCraft’s**, shown here in its web version.",
      images: [
        {
          label: "Figma",
          src: img + "closeup-auto-layout-figma.webp",
          width: 480,
          height: 604,
          alt: "Figma’s auto layout panel with flow, dimensions, alignment, gap and padding",
        },
        {
          label: "FigCraft",
          src: img + "closeup-auto-layout-figcraft.webp",
          width: 476,
          height: 572,
          alt: "FigCraft’s auto layout panel with direction, size, gap and padding",
        },
      ],
    },
  },
  stories: [
    {
      kind: "images",
      id: "prototype",
      heading: "Can you make a clickable prototype?",
      body: "Yes. Drag from one screen to the next, choose what a click does and press play. We did it in FigCraft’s web version, and **it works well for showing a flow on your own computer.** To send it to a client, export it as one web page file. It opens offline, without FigCraft or an account. FigCraft’s documentation says screens change instantly there, and scrolling and overlays are left out. Figma gives you a link that stays up to date.",
      images: [
        {
          label: "Link the screens",
          src: img + "prototype-link-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "An arrow joining a recipe screen to a comments screen in FigCraft",
        },
        {
          label: "Press play",
          src: img + "prototype-play-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "The recipe screen playing in FigCraft",
        },
        {
          label: "Click through",
          src: img + "prototype-after-click-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "The comments screen after a click in FigCraft",
        },
      ],
      credit: [food],
    },
    {
      kind: "images",
      id: "handoff",
      heading: "Can a developer get what they need?",
      body: "Yes, for most questions. Select a layer in FigCraft and you see its size, font and color, with notes and code to copy, all for free. We used its web version. **Figma’s free viewers can also check sizes and copy code**, and its full Dev Mode needs a paid seat.",
      images: [
        {
          label: "Figma",
          src: img + "closeup-code-figma.webp",
          width: 640,
          height: 736,
          alt: "Figma’s Dev Mode panel with a heading’s style and CSS",
        },
        {
          label: "FigCraft",
          src: img + "closeup-code-figcraft.webp",
          width: 476,
          height: 506,
          alt: "FigCraft’s developer panel for the same heading, with its size, font and color",
        },
      ],
      credit: [wallet],
    },
    {
      kind: "images",
      id: "teamwork",
      heading: "Can a team work on the same file?",
      body: "You can pin a comment to a screen, as we did in the web edition. **The Store blocks connections to the public server shown in Share.** FigCraft’s documentation says the web edition can’t host a live session. We didn’t try joining one.",
      images: [
        {
          label: "Leave a comment",
          src: img + "comment-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "A comment pinned to a recipe screen in FigCraft",
        },
        {
          label: "Share a file",
          src: img + "share-figcraft.webp",
          width: 1920,
          height: 1200,
          alt: "FigCraft’s Share window, with a Start sharing button, an expiry for links and a box for entering someone else’s code",
        },
      ],
      credit: [food],
    },
  ],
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
      "**Yes, in the desktop app.** Its Agent tab edits the open design, and you connect your own AI account or a model on your computer. The browser version and our Store edition don’t have it. We haven’t tried it.",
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
