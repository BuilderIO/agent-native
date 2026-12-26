import {
  clipSlide,
  figcraftCards,
  figcraftRadius,
  figcraftResize,
  figcraftPrototype,
} from "../clips";
import { figmaPerformance } from "../figma-performance";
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
      "If you’re used to Figma, the tools feel familiar and you can design offline. **The bigger adjustment comes when you share work with a team or send designs back to Figma.**",
    good: [
      "**Try a flow before you build it.** Link your screens and click through them to spot a missing step.",
      "**Change a repeated part once.** Edit the main component and its linked copies follow.",
      "**Start without an account.** Your designs are ordinary files on your own computer.",
    ],
    bad: [
      "**A Figma copy can lose part of the design.** Icons can disappear, and FigCraft says its Figma export leaves out comments, measurements, developer notes and pattern fills.",
      "**Don’t plan on designing together live in the Agent-Native web edition.** FigCraft says its web edition can’t host a session, and the Agent-Native version blocks outside servers.",
      "**Figma’s plugins won’t run.** Before switching, check how you’d handle the jobs you use them for.",
    ],
  },
  edition: "Tested December 2026 · FigCraft web edition 0.20.0 · Alpha",
  choice: "A free, open-source Figma alternative for Mac, Windows and Linux",
  reason:
    "FigCraft’s guides cover drawing a screen, linking it to the next one and handing measurements and code to a developer. You can design offline.",
  slides: [
    clipSlide(figcraftRadius),
    clipSlide(figcraftPrototype),
    clipSlide(figcraftCards),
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
  ],
  headline: "How does FigCraft feel next to Figma?",
  body: "**Working together means sending files.** In the Agent-Native web edition, there’s no shared canvas that everyone has open, so agree on who has the current copy.",
  result: "A shared component library isn’t an option there either.",
  snag: "FigCraft is still an alpha. Keep backups of anything a client is waiting for.",
  comparison: "Features",
  tradeoff:
    "**FigCraft covers drawing, components and layout, but not every Dev Mode tool.** Its AI assistant needs the desktop app, so the Agent-Native web edition doesn’t have it.",
  notes: {
    prototypes:
      "FigCraft’s guide describes linking screens and playing a prototype. The exported version leaves out scrolling and overlays.",
    plugins:
      "Figma’s plugins don’t run in FigCraft, which has a small plugin system of its own.",
    libraries:
      "The Agent-Native edition can’t connect to a team server, so you can’t rely on it for a shared library.",
    "live-editing": "FigCraft says the web edition can’t host a session.",
    "version-history":
      "FigCraft says it keeps named versions inside its own files.",
    handoff:
      "FigCraft has measurements, notes and code, but not every Dev Mode tool. Figma’s full Dev Mode needs a Dev or Full seat.",
    ai: "Figma’s AI has a credit limit. FigCraft’s desktop app has an Agent tab, where you connect your own AI account. The browser version and Agent-Native version don’t have it, and we haven’t tried it.",
    "own-ai":
      "We couldn’t confirm whether Figma works with your own AI account. FigCraft’s desktop app lets you connect your own, though we haven’t tried it. The browser version doesn’t have the assistant.",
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
  performance: figmaPerformance.summary,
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
            "Check the layout before you start editing. All six designs we could compare on opening looked different. We couldn’t judge the other 13 imports, and two more files crashed FigCraft on import.",
          ],
        },
        {
          app: "Figma design edited in FigCraft and saved as .fig",
          cells: [
            { status: "partial", text: "5 of 19 matched apart from our edit" },
            "Our heading stayed editable and read exactly as we wrote it in all 19 copies. The comparison covers only the views we checked. FigCraft says it leaves out comments, developer notes, measurements and pattern fills.",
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
    body: "",
    evidence: {
      label: "What FigCraft keeps in a Figma file",
      href: fc + "docs/file-format-parity.md",
    },
  },
  takeaway:
    "**Switch to FigCraft if you design on your own and you’re starting something new.** A portfolio, a side project or an app idea is a great place to begin.\n\n**Stay with Figma if you rely on plugins, your team shares a library, or a client expects a Figma file at the end.**",
  feedback: "One reviewer kept finding tools where Figma keeps them.",
  method: [
    [
      "Figma is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "For the Figma file test, we changed one heading in each design FigCraft could import and sent the copy back. Figma opened every returned copy without repair, with the heading in place. Of 21 published designs, two crashed on import, 14 looked different back in Figma and two more looked different in FigCraft. We left three out because we couldn’t check how they first looked in FigCraft. We used FigCraft 0.20.0’s web edition on rented Macs.",
    ],
    [
      "We checked the originals and returned copies in Figma in Safari with Figma’s font helper running. We used Safari because we couldn’t complete desktop sign-in in our setup. For two designs, the Mac we used to edit them and the Mac we used to check them had different versions of Avenir and Avenir Next.",
    ],
    [
      "FigCraft’s Features grade fell from B to C because we now give half credit for its desktop assistant and connecting your own AI account.",
    ],
    [
      "We didn’t start a live session or publish a library from the web edition, so we can’t say whether either works.",
    ],
    [
      "We checked wrapping, layer resizing, developer view (including spacing), a change to a main component and a linked prototype on our own designs. Our descriptions of exported prototypes, comments, the desktop Agent tab, plugins and version history come from ",
      { text: "FigCraft’s documentation", href: fc + "README.md" },
      ". We haven’t tried them.",
    ],
  ],
  credits: [{ text: "Red hour clip: our own build with mods in it." }],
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
            "**FigCraft handles a grid of cards well when you build it from scratch.** As the page goes from four columns to two, the first two trips move below the title. With wrapping on, you can change the width without moving each card by hand.",
          ],
        },
        {
          text: [
            "We tried this on a page built in FigCraft. If you’re bringing a layout over from Figma, check it at each width you plan to use.",
          ],
        },
        {
          images: [
            {
              label: "FigCraft",
              detail: "Wide and narrow layouts",
              src: "/store-preview/guides/figcraft/figcraft-cards-widths.webp",
              alt: "Shore and Bloom sit beside the title in the four-column layout and move below it in the two-column layout.",
              width: 1922,
              height: 756,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "change-every-button",
      heading: "How easy is it to update a design?",
      blocks: [
        {
          text: [
            "**FigCraft makes repeated changes easy within one design.** As in Figma, you edit the main component once and its linked copies update together. A new button color doesn’t mean hunting for every button. You can also resize artwork without disturbing text on its own layer.",
          ],
        },
        {
          text: [
            "For parts that a whole team shares across files, Figma is the safer choice.",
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
      clip: figcraftResize,
    },
    {
      kind: "story",
      id: "developer-handoff",
      heading: "What can you hand off to a developer?",
      blocks: [
        {
          text: [
            "**Handoff works best when your developer can open FigCraft too.** In this coffee app, the developer can read the selected button’s dimensions, corner radius, color and CSS in one panel. FigCraft is free. Figma’s full Dev Mode requires a Dev or Full seat.",
          ],
        },
        {
          text: [
            "If your developer works in Figma, send measurements and notes separately. FigCraft says its Figma export leaves both out.",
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
            "It’s a weaker choice for a prototype you send to someone else. FigCraft says the exported version leaves out scrolling and overlays, so stay with Figma if a client needs to try those.",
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
