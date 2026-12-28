import {
  clipSlide,
  figcraftCards,
  figcraftRadius,
  figcraftPrototype,
} from "../clips";
import { figmaPerformance } from "../figma-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const fc =
  "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/";

export const figcraft: AppGuide = {
  id: "figcraft",
  opensWithClip: true,
  name: "FigCraft",
  path: "/apps/reviews/figcraft/",
  quickTake:
    "The **FigCraft** alpha lets you link screens into a prototype. Without live collaboration, agree who keeps the latest file.",
  title: "FigCraft review 2027: Can it replace Figma?",
  description:
    "FigCraft is a free, open-source design app that runs offline. It covers drawing, prototypes and developer handoff, but a Figma copy can lose notes and pattern fills.",
  intro:
    "Your team changes the color of a button used across a dozen designs. **Will every copy update**, even in another file?",
  verdict: {
    intro:
      "Try a copy before taking a Figma project offline. Complex files can crash **FigCraft** during import.",
    good: [
      "**Try a flow before you build it.** Link your screens and click through them to spot a missing step.",
      "**Change a repeated part once.** Edit the main component and its linked copies follow.",
      "**Start without an account.** Your designs are ordinary files on your own computer.",
    ],
    bad: [
      "**A Figma copy can lose part of the design.** Icons can disappear, and FigCraft’s Figma export leaves out comments, measurements, developer notes and pattern fills.",
      "**Plan to take turns.** You can’t edit a shared canvas live here, so decide who has the latest copy.",
      "**Figma’s plugins won’t run.** FigCraft has only a small plugin system of its own.",
    ],
  },
  edition: "Reviewed December 2026 · Alpha",
  choice: "A free, open-source alternative to Figma",
  reason:
    "FigCraft’s guides cover drawing a screen, linking it to the next one and handing measurements and code to a developer. You can design offline.",
  hideOriginalGallery: true,
  slides: [
    clipSlide(figcraftCards),
    clipSlide(figcraftPrototype),
    {
      src: "/store-preview/guides/figcraft/figcraft-developer.webp",
      width: 2880,
      height: 1800,
      alt: "A coffee app screen in FigCraft’s developer view, with the selected button’s size, position, corner radius, color and CSS in the right panel",
    },
    {
      src: "/store-preview/guides/figcraft/figcraft-prototype-play-close.webp",
      alt: "The item screen, Pot of House Filter, open in FigCraft’s prototype player",
      width: 2880,
      height: 1692,
    },
    clipSlide(figcraftRadius),
  ],
  headline: "How does FigCraft feel next to Figma?",
  body: "**If you know Figma, you’ll feel at home drawing frames and linking screens.** Select a button and you’ll find its size, position and corner radius in the panel on the right.",
  result:
    "Sharing work takes more planning than in Figma. When you pass files back and forth, agree on who has the current copy.",
  snag: "FigCraft is still an alpha, and complex Figma files can crash it on import.",
  comparison: "Features",
  tradeoff:
    "**FigCraft covers drawing, components and layout.** Choose Figma for live teamwork and a fuller set of developer tools.",
  notes: {
    prototypes:
      "Link screens in FigCraft to play through a prototype. In the 0.21.0 web export, a tall screen scrolled as a whole, but overlays and scrolling within a screen were missing.",
    plugins:
      "Figma’s plugins don’t run in FigCraft, which has a small plugin system of its own.",
    libraries:
      "FigCraft supports libraries through a team server. The version Get installs blocks that connection, and we couldn’t attach a local library file.",
    "live-editing":
      "You can’t host a live session here or connect to an outside team server.",
    "version-history":
      "You can name earlier versions and keep them in the same FigCraft file.",
    handoff:
      "FigCraft has measurements, notes and code, but not every Dev Mode tool. Figma’s full Dev Mode needs a Dev or Full seat.",
    ai: "Figma’s AI has a credit limit. Only FigCraft’s desktop app has the Agent tab for your own AI account, which we haven’t tried.",
    "own-ai":
      "You can connect an outside AI agent to edit Figma designs. We couldn’t confirm that you can use your own account with Figma’s built-in AI. In FigCraft, only the desktop app lets you connect your own account. We haven’t tried that connection.",
    "own-files":
      "Figma keeps your files on its servers, and you can save copies. FigCraft keeps ordinary files on your computer.",
    "open-figma":
      "FigCraft can import a local Figma file, though layouts can look different on opening.",
    "save-figma":
      "FigCraft’s Figma export leaves out comments, developer notes, measurements and pattern fills.",
    components:
      "Change the main button and every copy follows, in Figma and in FigCraft.",
    "auto-layout": "Both can resize and space a design as its contents change.",
    comments: "You can pin a comment to a spot on the design, as in Figma.",
    "shape-tools": "Both draw rectangles, ellipses, lines and custom shapes.",
  },
  performance: figmaPerformance.summary,
  compatibility: {
    heading: "Can you send your work back to Figma?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Exporting to .fig drops notes, measurements and pattern fills**, and most returned layouts shifted visually (only 5 of 19 matched in Figma).",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Figma .fig file in",
          cells: [
            { status: "partial", text: "19 of 21 imported" },
            "**Complex Figma files can crash FigCraft on import** (two of 21 did), and the imports we could compare all looked different on opening.",
          ],
        },
        {
          app: "Figma design edited in FigCraft and saved as .fig",
          cells: [
            { status: "partial", text: "5 of 19 matched apart from the edit" },
            "Edited text stayed intact and editable in every copy, though most layouts shifted visually. The export **leaves out comments, developer notes, measurements and pattern fills**.",
          ],
        },
        {
          app: "Exported prototype (web page)",
          cells: [
            { status: "partial", text: "Simpler than in Figma" },
            "Navigation and Back worked in both web exports. Overlays and scrolling inside a screen worked only in the editor. A whole screen taller than its frame scrolled in the 0.21.0 export but not in 0.20.0.",
          ],
        },
      ],
    },
    body: "",
    evidence: {
      label: "What FigCraft keeps in a Figma file",
      href: fc + "docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Switch to FigCraft if you design on your own and you’re starting something new.** A portfolio, a side project or an app idea is a great place to begin.\n\n**Stay with Figma if you rely on plugins**, your team shares a library, or a client expects a Figma file at the end.",
  feedback:
    "One user said FigCraft had replaced Figma for most of their work after a couple of months.",
  method: [
    [
      "Figma is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "We changed a heading in each design FigCraft’s 0.20.0 web edition could import. Figma opened every returned copy without repair, with the heading in place.",
    ],
    [
      "Of 21 designs, two crashed on import, 14 looked different back in Figma and two more looked different in FigCraft. We left three out because we couldn’t check how they first looked in FigCraft.",
    ],
    [
      "We compared the originals and returned copies in Figma in Safari with Figma’s font helper running because desktop sign-in failed. For two designs, the editing and checking Macs had different versions of Avenir and Avenir Next.",
    ],
    [
      "FigCraft’s Features grade fell from B to C because we now give half credit for its desktop assistant and connecting your own AI account.",
    ],
    [
      "We didn’t try a live session or a team server. The browser let us publish a component inside one file but refused to attach a local library.",
    ],
    [
      "For MCP we checked ",
      {
        text: "FigCraft 0.20.0’s server code",
        href: "https://github.com/storytold/figcraft/blob/7caa0f2a188a0ce83e7d50562dfff50d81705d20/crates/mcp/src/lib.rs",
      },
      " and ",
      {
        text: "Figma’s MCP guide",
        href: "https://github.com/figma/mcp-server-guide",
      },
      ". We didn’t run either server. FigCraft’s command-line app runs the local server alongside its desktop app or without a window, separately from the web app Get installs.",
    ],
    [
      "We checked wrapping, layer resizing, developer view (including spacing), a change to a main component and a linked prototype on our own designs. In a separate test in FigCraft 0.21.0 for Mac, we typed a new width in the inspector for one imported Figma frame. The inspector showed Fill for both dimensions after import. The Wrap button looked off, but the items wrapped. With Clip content on, the frame grew from 100 to only 104 pixels tall, too little for the third row. We compared a prototype in the Mac editor with its exported web page in versions 0.20.0 and 0.21.0. We checked navigation, Back, overlays, scrolling inside a screen and scrolling the whole screen. Our descriptions of comments, the desktop Agent tab, plugins and version history come from ",
      { text: "FigCraft’s documentation", href: fc + "README.md" },
      ". We haven’t tried them.",
    ],
  ],
  original: "figma",
  stories: [
    {
      kind: "story",
      id: "back-in-figma",
      heading: "Can you send a finished design back to Figma?",
      blocks: [
        {
          text: [
            "**Keep the work in Figma if your client needs an editable Figma file.** In this phone screen, we could still edit the heading after the round trip, but the longer title was cut off and both colored buttons lost their icons.",
          ],
        },
        {
          images: [
            {
              label: "Original",
              detail: "viewed in Figma",
              src: "/store-preview/guides/figcraft/mentor-queue-original.webp?v=d138f2d36c",
              alt: "The original Mentor Queue phone screen in Figma, with an arrow on the green button, a person beside the number 6 and sliders on the yellow button",
              width: 400,
              height: 460,
            },
            {
              label: "Copy back from FigCraft",
              detail: "viewed in Figma",
              src: "/store-preview/guides/figcraft/mentor-queue-returned.webp?v=e27f619e49",
              alt: "The returned copy in Figma, with the longer heading cut off at the edge of the screen, blank green and yellow buttons and no person beside the number 6",
              width: 400,
              height: 460,
            },
          ],
        },
        {
          text: [
            "If you’ve already done the work in FigCraft, send a picture of the original screen alongside the editable file so the recipient can spot what changed.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "trip-card-layout",
      heading: "How well does FigCraft handle responsive layouts?",
      blocks: [
        {
          text: [
            "**FigCraft can rearrange a grid as you resize the page.** With wrapping on, the first two trips move below the title as the layout goes from four columns to two.",
          ],
        },
        {
          images: [
            {
              label: "Wide and narrow",
              detail: "FigCraft",
              src: "/store-preview/guides/figcraft/figcraft-cards-widths.webp",
              alt: "The Weekends outside travel page in FigCraft shown side by side at a wide four-column width and a narrow two-column wrapped width",
              width: 1922,
              height: 756,
            },
          ],
        },
        {
          text: [
            "In one frame imported from Figma, eight items formed two rows of four. When we narrowed the frame from 200 to 164 pixels in FigCraft 0.21.0 for Mac, the items wrapped into rows of three, three and two. The frame cut off the bottom row. Restoring the frame to 200 × 100 pixels brought back the two full rows.",
          ],
        },
      ],
      clip: figcraftCards,
    },
    {
      kind: "story",
      id: "change-every-button",
      heading: "Can you update a button everywhere it appears?",
      blocks: [
        {
          text: [
            "**A single button edit updated all four product cards.** There was no need to recolor each copy separately.",
          ],
        },
        {
          text: [
            "FigCraft keeps those copies in sync only within one file. Figma’s team libraries let you publish the change to other files.",
          ],
        },
        {
          images: [
            {
              label: "Before",
              detail: "FigCraft",
              src: "/store-preview/guides/figcraft/figcraft-component-before-close.webp",
              alt: "Four products in FigCraft, each with a white Add to bag button, and the main button selected below them",
              width: 1824,
              height: 1140,
            },
            {
              label: "After",
              detail: "FigCraft",
              src: "/store-preview/guides/figcraft/figcraft-component-after-close.webp",
              alt: "The same four products after the main button turns orange, with all four Add to bag buttons now orange too",
              width: 1824,
              height: 1140,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "developer-handoff",
      heading: "What can you hand off to a developer?",
      blocks: [
        {
          text: [
            "**A developer who opens the FigCraft file can copy CSS straight from the design.** For the coffee app’s order button, the panel gives the exact size, corner radius and background color.",
          ],
        },
        {
          text: [
            "Figma’s Dev Mode puts measurements and code beside the design for teammates with a Dev or Full seat. FigCraft is free, but its Figma export leaves out measurements and developer notes, so send those separately.",
          ],
        },
        {
          text: [
            "**Both support MCP, which lets an AI coding assistant read a design.** Figma’s server can connect designs to components in your codebase through Code Connect.",
          ],
        },
        {
          text: [
            "FigCraft needs a separate MCP setup to inspect layers and take screenshots.",
          ],
        },
        {
          images: [
            {
              label: "FigCraft",
              detail: "Selected button",
              src: "/store-preview/guides/figcraft/figcraft-order-button.webp",
              width: 676,
              height: 460,
              alt: "The coffee app’s Add to order button selected in FigCraft, with a size of 220 × 48 pixels.",
            },
            {
              label: "FigCraft",
              detail: "CSS for the button",
              src: "/store-preview/guides/figcraft/figcraft-button-css.webp",
              width: 478,
              height: 325,
              alt: "FigCraft’s CSS shows the same 220 × 48 size, a 24-pixel corner radius and background color #B5652B.",
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "clickable-prototype",
      heading: "Can you prototype a flow before building it?",
      blocks: [
        {
          text: [
            "**FigCraft is good enough for checking the order of your screens.** Link a button to the screen it should open, then play the flow to find a missing step before development starts.",
          ],
        },
        {
          text: [
            "It’s a weaker choice for a prototype you send to someone else. Stay with Figma if a client needs to open overlays or scroll within part of a screen. FigCraft 0.21.0 lets them scroll a whole tall screen in the web export.",
          ],
        },
        {
          images: [
            {
              label: "Linking the screens",
              detail: "FigCraft",
              src: "/store-preview/guides/figcraft/figcraft-prototype-link-close.webp",
              alt: "Three coffee app screens in FigCraft, with arrows from the Order button to the item screen and from Add to order to the cart",
              width: 1800,
              height: 1180,
            },
          ],
        },
      ],
    },
  ],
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
      "**Yes, you can design offline and keep your files on your computer.** Sharing online sends information to a server.",
      "FigCraft’s project page",
      fc + "README.md",
    ],
    [
      "Does FigCraft have AI built in?",
      "**Only the desktop app has the Agent tab.** It can edit your design using your own AI account or a local model, but we haven’t tried it.",
      "FigCraft’s notes on the Agent tab",
      fc + "docs/harness.md",
    ],
    [
      "What can I export from FigCraft?",
      "**You can export PNG, JPG, WebP, SVG and PDF.** PDFs keep selectable text, and SVGs can turn text into shapes if the recipient lacks the font.",
      "FigCraft’s file formats",
      fc + "docs/file-format-parity.md",
    ],
    [
      "Can I use FigCraft for paid work?",
      "**Yes.** Its open-source license allows commercial use.",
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
