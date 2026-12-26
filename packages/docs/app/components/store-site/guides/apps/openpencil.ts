import { clipSlide, openpencilBadge } from "../clips";
import { figmaPerformance } from "../figma-performance";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const walletCredit = creditParts([
  { ...works.wallet, text: "IT-Wallet by Designers Italia" },
]);
const op = "https://openpencil.dev/";

export const openpencil: AppGuide = {
  id: "openpencil",
  name: "OpenPencil",
  path: "/apps/reviews/openpencil/",
  opensWithClip: true,
  title: "OpenPencil review 2027: Can it replace Figma?",
  description:
    "OpenPencil opens and saves local Figma (.fig) files for free across Mac, Windows, Linux and the browser, without clickable multi-screen prototypes, Figma plugins or shared team libraries.",
  intro:
    "If you use Figma, you’ll recognize the layers on the left and the settings for your selection on the right. You can edit a local .fig file without an account, but check the result in Figma before sending it back.",
  verdict: {
    intro:
      "OpenPencil is a free design app for Mac, Windows, Linux and the browser. **It’s handy when people send you designs to check, tweak or export.** You’ll feel its limits when you present a flow or build a design system.",
    good: [
      "**There’s no conversion step.** OpenPencil works directly in Figma’s format. Use Save As to keep your changes separate from the original.",
      "**You can work offline.** Local designs can be edited without signing in.",
      "**AI is optional.** OpenPencil’s guide says you can use your own paid AI key or, in the desktop app, a ChatGPT plan. We haven’t tried either, and you can leave AI chat off.",
    ],
    bad: [
      "**Clients can’t click through multi-screen flows.** Screen-to-screen prototype links aren’t supported yet. Single components like menus or switches can respond in preview and slides can present, but neither replaces a clickable prototype like Figma or FigCraft.",
      "**Check the design in Figma before signing off.** All 11 files we could judge looked different in OpenPencil, though 19 of 20 returned copies matched in Figma apart from our edit.",
      "**Pictures can go missing.** In one design, OpenPencil drew two pictures as gray boxes and left out the Figma logo. In another file, it showed five bicycle riders as black silhouettes, while FigCraft showed their colored shirts.",
      "**Building a design system takes extra work.** You can’t search and replace text across a design or create new text and color styles. Shared Figma libraries don’t connect either.",
    ],
  },
  edition:
    "December 2026 · File checks in OpenPencil 0.18.0’s desktop app. Get installs a web edition inside Agent-Native.",
  choice:
    "A free, open-source Figma alternative for reviewing and editing Figma files",
  reason:
    "OpenPencil is handy for editing a copy of a Figma file. Keep Figma for clickable prototypes and shared team libraries.",
  slides: [
    clipSlide(openpencilBadge),
    {
      src: "/store-preview/guides/figma-alternatives/mountain-weather-openpencil.webp?v=695a910b36",
      width: 2880,
      height: 1800,
      alt: "OpenPencil with three designs side by side on the canvas: an exhibition programme, a poster and a ticket, all showing Hokusai's print of Mount Fuji. The optional Export sets mod adds the PNG 1×, 2×, 3× and SVG button on the right.",
    },
  ],
  headline: "What changes when you switch from Figma?",
  body: "**Editing an existing design is easier than building a design system from scratch.** Existing styles in a file keep working and variables cover colors and sizes, but you can’t create new text or color styles yet.",
  result:
    "OpenPencil’s documentation lists code export for HTML, React and Vue.",
  snag: "There’s no full inspect view like Figma’s Dev Mode.",
  comparison: "Features",
  tradeoff:
    "Auto layout, components and variables are documented, **but screen-to-screen prototype links aren’t supported yet.** The Agent-Native version also leaves out live rooms and hosted libraries.",
  notes: {
    prototypes:
      "OpenPencil can’t link one screen to another yet, though a single component, such as a switch, can respond.",
    plugins:
      "You can’t install Figma’s plugins in OpenPencil. Someone who codes can run small scripts written for Figma instead.",
    libraries:
      "Other people can use your library only through storage you set up or OpenPencil’s cloud service. The Agent-Native version keeps libraries on your own computer.",
    "live-editing":
      "OpenPencil opens a live room from a link, without an account. We haven’t tried one, and the Agent-Native version leaves them out.",
    "version-history":
      "OpenPencil has version history only for files on its cloud service, where it’s still a preview.",
    handoff:
      "OpenPencil documents code export, but lacks a full inspect view. Figma’s full Dev Mode needs a Dev or Full seat.",
    ai: "Figma’s AI has a credit limit. OpenPencil documents an AI chat, which we haven’t tried.",
    "own-ai":
      "OpenPencil works with a paid AI account of your own, or your ChatGPT plan in the desktop app. We couldn’t confirm whether Figma works with your own AI account.",
    "own-files":
      "Figma keeps your files on its servers, and you can save copies. OpenPencil keeps ordinary files on your computer.",
    "open-figma":
      "OpenPencil works directly with local Figma files. Use Save As to keep the original.",
    "save-figma":
      "OpenPencil’s guide recommends checking complex designs in Figma before you send them back.",
    components:
      "Change the main button and every copy follows, in Figma and in OpenPencil.",
    "auto-layout": "Both can resize and space a design as its contents change.",
    comments: "Both let you pin a comment to the spot you mean.",
    "shape-tools": "Both draw rectangles, ellipses, lines and custom shapes.",
  },
  performance: figmaPerformance.summary,
  compatibility: {
    heading: "Can a teammate pick up the file in Figma?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Use Save As and check any complex .fig file back in Figma before sending it to a teammate.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Local Figma files (.fig, Mac app)",
          cells: [
            { status: "partial", text: "19 of 20 matched in Figma" },
            "Figma opened all 20 copies from OpenPencil 0.18.0 on the Mac, and 19 matched apart from our edit. All 11 designs we could judge on opening looked different in OpenPencil, and another design timed out in the Linux app.",
          ],
        },
        {
          app: "Styles & Figma team libraries",
          cells: [
            { status: "partial", text: "Styles stay, libraries don’t connect" },
            "OpenPencil’s guide says existing styles still work, but you can’t create new text or color styles. For updates across a team, stay with Figma because OpenPencil can’t connect to Figma’s shared libraries.",
          ],
        },
        {
          app: "Figma plugins",
          cells: [
            { status: "missing", text: "Not supported" },
            "You can’t install Figma’s plugins; someone who codes can run small Figma scripts instead.",
          ],
        },
      ],
    },
    body: "OpenPencil’s guide warns that colors, text and parts of components can change in complex designs even if you didn’t edit them.",
    evidence: {
      label: "OpenPencil’s note on Figma files",
      href: op + "reference/file-format",
    },
  },
  takeaway:
    "**Switch to OpenPencil if you mostly review designs, make small edits or export pictures.** You can work on a local Figma file without an account. **Stay with Figma if you present prototypes, rely on plugins or share a team library.**",
  feedback:
    "One person uses OpenPencil in place of Figma. Another found it slow for sketching.",
  method: [
    [
      "Figma is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We tried 21 designs in OpenPencil 0.18.0’s desktop app and saved 20 copies on the Mac. One design timed out on Linux, and we didn’t count its repeat.",
    ],
    [
      "Figma opened all 20 copies without repair and kept each edited heading exact, in place and editable. Apart from that edit, 19 of the 20 views matched the original in Figma.",
    ],
    [
      "All 11 designs we could judge on opening in OpenPencil looked different, so those and the timeout count as failures. We excluded the other nine because we couldn’t check how they first looked in OpenPencil.",
    ],
    [
      "We compared the originals and returned copies in Figma in Safari with Figma’s font helper running because desktop sign-in failed. For two designs, the editing and checking Macs had different versions of Avenir and Avenir Next.",
    ],
    [
      "We checked ",
      {
        text: "OpenPencil’s local MCP connection",
        href: "https://github.com/open-pencil/open-pencil/blob/c67206c77864d0c4cf45d5852e217cc20943f676/src/app/automation/mcp/runtime.ts",
      },
      " in the code and read ",
      {
        text: "Figma’s MCP guide",
        href: "https://github.com/figma/mcp-server-guide",
      },
      ". We didn’t run either server.",
    ],
    [
      "We based the feature ratings on ",
      {
        text: "OpenPencil’s documentation",
        href: op + "overview/comparison/figma",
      },
      " and the Agent-Native version’s settings. We didn’t test live editing or the AI chat.",
    ],
    [
      "Development is the share of full calendar months with a public release since the first one, counting at most the last 12. OpenPencil first came out on March 1, 2026, and had no release in June or July.",
    ],
  ],
  original: "figma",
  stories: [
    {
      kind: "story",
      id: "edit-a-figma-file",
      heading: "Can you fix something in a Figma file with OpenPencil?",
      blocks: [
        {
          text: [
            "**OpenPencil is a good choice for a quick wording change.** You can edit a local .fig file without an account and save a copy. Back in Figma, 19 of 20 copies matched the original apart from our edit.",
          ],
        },
        {
          text: [
            "All 11 designs we could judge looked different in OpenPencil, so check the final layout in Figma. In this IT-Wallet file, the Mac app flagged five missing or replaced fonts, which can change where a line breaks.",
          ],
        },
        {
          images: [
            {
              label: "OpenPencil",
              src: "/store-preview/guides/figma-alternatives/text-openpencil.webp",
              width: 2880,
              height: 1800,
              alt: "Text selected below the heading in IT-Wallet. OpenPencil warns that five font faces are unavailable or substituted.",
              detail: "Mac",
            },
          ],
        },
      ],
      credit: walletCredit,
    },
    {
      kind: "story",
      id: "design-system",
      heading: "Can you run a design system in OpenPencil?",
      blocks: [
        {
          text: [
            "**It’s easier to reuse a component than to manage a team library.** In this IT-Wallet header, the Mac app shows choices for Color, Navigation and User Status. OpenPencil also flagged five missing or replaced fonts in this file.",
          ],
        },
        {
          text: [
            "OpenPencil’s guide says existing styles still work, but you can’t create new text or color styles. If your team expects a change in one library to reach every file, stay with Figma. OpenPencil can’t connect to Figma’s shared libraries.",
          ],
        },
        {
          images: [
            {
              label: "OpenPencil",
              src: "/store-preview/guides/figma-alternatives/component-openpencil.webp",
              width: 2880,
              height: 1800,
              alt: "The IT-Wallet header selected in OpenPencil with Color, Navigation and User Status options and a warning about five missing or substituted fonts.",
              detail: "Mac",
            },
          ],
        },
      ],
      credit: walletCredit,
    },
    {
      kind: "story",
      id: "spacing",
      heading: "How familiar is auto layout if you use Figma?",
      blocks: [
        {
          text: [
            "**Figma makes the spacing controls easier to find.** Both apps have them, but Figma labels Gap and Padding while OpenPencil uses icons. That matters if you’re still learning the difference between spacing items apart and adding space around the edges.",
          ],
        },
        {
          text: [
            "Both pictures show zero spacing. We haven’t checked whether changing those values produces the same layout.",
          ],
        },
        {
          images: [
            {
              label: "Figma",
              src: "/store-preview/guides/figma-alternatives/closeup-auto-layout-figma.webp",
              width: 480,
              height: 604,
              alt: "Figma’s auto layout panel labels Gap and Padding. Both are set to zero.",
            },
            {
              label: "OpenPencil",
              src: "/store-preview/guides/figma-alternatives/closeup-auto-layout-openpencil.webp",
              width: 574,
              height: 724,
              alt: "OpenPencil’s Mac app shows icons beside the spacing fields, all set to zero.",
              detail: "Mac",
            },
          ],
        },
      ],
      credit: walletCredit,
    },
    {
      kind: "story",
      id: "developer-handoff",
      heading: "What can you hand to a developer?",
      blocks: [
        {
          text: [
            "**A developer can read the type settings in either app.** Both show the same 40-pixel heading, 48-pixel line height and dark gray.",
          ],
        },
        {
          text: [
            "Figma shows CSS, with the last line cut off here. OpenPencil’s web edition shows Design JSX.",
          ],
        },
        {
          text: [
            "For measurements across a layout, Figma has a fuller inspect view, and full Dev Mode requires a Dev or Full seat. OpenPencil documents HTML, React and Vue export, but we haven’t tried reusing that code.",
          ],
        },
        {
          text: [
            "**If you use an AI coding assistant, the edition matters.** Figma’s MCP server can pass it a design, while OpenPencil’s local MCP server needs the desktop app or a development setup and doesn’t run in the web edition Get installs.",
          ],
        },
        {
          images: [
            {
              label: "Figma",
              src: "/store-preview/guides/figma-alternatives/closeup-code-figma.webp",
              width: 640,
              height: 736,
              alt: "Figma’s Dev Mode shows the heading’s size, line height and color with a partially visible CSS listing.",
            },
            {
              label: "OpenPencil",
              src: "/store-preview/guides/figma-alternatives/code-panel-openpencil.webp",
              width: 860,
              height: 989,
              alt: "OpenPencil’s Design JSX for the same heading shows size 40, line height 48 and color #1A1A1A.",
              detail: "web",
            },
          ],
        },
      ],
      credit: walletCredit,
    },
  ],
  studies: {},
  questions: [
    [
      "Are there two apps called OpenPencil?",
      "**Yes, and they aren’t related.** This one is at openpencil.dev and works with Figma files. The other uses its own file format, so check the address before you download.",
      "A developer on the two OpenPencils",
      "https://samwize.com/2026/12/19/trying-openpencil-as-a-free-design-mcp-tool/",
    ],
    [
      "Can I move our design system to OpenPencil?",
      "**You can reuse existing styles and set variables for colors and sizes, but you can’t create or edit a style.** Figma’s team libraries don’t connect, so you’d need to publish an OpenPencil library to share parts across files.",
      "OpenPencil on coming from Figma",
      op + "user-guide/coming-from-figma",
    ],
    [
      "Can I make a clickable prototype in OpenPencil?",
      "**Not yet.** A single component, such as a switch, can respond in a preview, but you can’t link one screen to the next.",
      "OpenPencil’s Figma features",
      op + "reference/figma-compatibility",
    ],
    [
      "Do I have to pay for the AI in OpenPencil?",
      "**Designing is free.** For AI you can use your own service key, a local model or credits from an OpenPencil cloud plan.\n\nThe desktop app can also use a ChatGPT plan or coding assistant. We haven’t tried the chat.",
      "OpenPencil on AI services",
      op + "user-guide/models-and-providers",
    ],
    [
      "What can I export from OpenPencil?",
      "**PNG, JPG, WebP, SVG, PDF and PowerPoint**, according to its documentation.",
      "OpenPencil’s Figma features",
      op + "reference/figma-compatibility",
    ],
    [
      "Is OpenPencil free for paid work?",
      "**Yes.** The app is open source under a license that allows commercial use, with no limit on files. Its optional cloud plans add storage, more editors and AI credits.",
      "OpenPencil compared with Figma",
      op + "overview/comparison/figma",
    ],
    [
      "Do I need an account?",
      "**No, not to open and edit files on your computer.** You sign in only for OpenPencil’s cloud service.",
      "OpenPencil on working together",
      op + "user-guide/collaboration",
    ],
    [
      "Can someone edit a file with me?",
      "**The Agent-Native edition leaves live rooms out.** In the original app, OpenPencil says anyone with the link can edit without an account while someone with the file stays online.",
      "OpenPencil on working together",
      op + "user-guide/collaboration",
    ],
  ],
};
