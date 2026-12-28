import { clipSlide, openpencilBadge, openpencilEditText } from "../clips";
import { figmaPerformance } from "../figma-performance";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const wallet = { ...works.wallet, text: "IT-Wallet by Designers Italia" };
const walletCredit = creditParts([wallet]);
const walletText = {
  src: "/store-preview/guides/figma-alternatives/text-openpencil.webp",
  width: 2880,
  height: 1800,
  alt: "Text selected below the heading in IT-Wallet. OpenPencil warns that five font faces are unavailable or substituted.",
};
const op = "https://openpencil.dev/";

export const openpencil: AppGuide = {
  id: "openpencil",
  name: "OpenPencil",
  path: "/apps/reviews/openpencil/",
  opensWithClip: true,
  quickTake:
    "Use **OpenPencil** for offline design without an account. Keep Figma for prototypes that link whole screens.",
  title: "OpenPencil review 2027: Can it replace Figma?",
  description:
    "OpenPencil lets you edit local Figma files for free. See how it handles design changes and where you’ll miss prototypes, plugins and team libraries.",
  intro:
    "You only need to change a heading. **What else changes** when the file goes back to Figma?",
  verdict: {
    intro:
      "A design can look wrong in **OpenPencil** and still come back intact when your teammate opens it in Figma.",
    good: [
      "**No conversion is needed.** Use Save As to keep your edits in a separate Figma file.",
      "**You can work offline.** Local designs can be edited without signing in.",
      "**AI is optional.** You can use a paid service key or connect the desktop app to ChatGPT. We haven’t tried either.",
    ],
    bad: [
      "**Clients can’t click through a flow.** Switches and menus can respond in a preview and you can present slides, but use Figma or FigCraft to link whole screens.",
      "**OpenPencil’s preview can be misleading.** A logo disappeared in one design, yet almost every copy looked right when reopened in Figma.",
      "**Pictures can disappear or lose color.** Imported images can turn into gray boxes, lose embedded logos or flatten into black silhouettes.",
      "**Building a design system takes extra work.** You can’t replace text across a design, create new text and color styles or connect to Figma’s libraries.",
    ],
  },
  edition: "Reviewed December 2026",
  choice: "A free, open-source Figma alternative for editing .fig files",
  reason:
    "OpenPencil is handy for editing a copy of a Figma file. Keep Figma for clickable prototypes and shared team libraries.",
  originalLead: "/store-preview/guides/figma-alternatives/text-figma.webp",
  slides: [
    { ...walletText, credit: wallet },
    clipSlide(openpencilBadge),
    {
      src: "/store-preview/guides/figma-alternatives/mountain-weather-openpencil.webp?v=695a910b36",
      width: 2880,
      height: 1800,
      alt: "OpenPencil with three designs side by side on the canvas: an exhibition programme, a poster and a ticket, all showing Hokusai's print of Mount Fuji. The optional Export sets mod adds the PNG 1×, 2×, 3× and SVG button on the right.",
    },
  ],
  headline: "What changes when you switch from Figma?",
  body: "**The layers on the left and selection settings on the right will look familiar.** You can reuse existing styles and set variables for colors and sizes, but you can’t create new text or color styles.",
  result:
    "Select text to see its size, line height and color. OpenPencil shows Design JSX where Figma shows CSS.",
  snag: "There’s no full inspect view like Figma’s Dev Mode.",
  comparison: "Features",
  tradeoff:
    "**You can’t link screens into a prototype.** You can use auto layout, components and variables here, but live rooms and hosted libraries are unavailable.",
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
      "We found no version history for local files in the OpenPencil that Agent-Native installs. Its cloud service offers a preview of version history.",
    handoff:
      "OpenPencil documents code export, but lacks a full inspect view. Figma’s full Dev Mode needs a Dev or Full seat.",
    ai: "Figma’s AI has a credit limit. OpenPencil documents an AI chat, which we haven’t tried.",
    "own-ai":
      "OpenPencil works with a paid AI account of your own, or your ChatGPT plan in the desktop app. You can connect an outside AI agent to edit Figma designs. We couldn’t confirm that you can use your own account with Figma’s built-in AI.",
    "own-files":
      "Figma keeps your files on its servers, and you can save copies. OpenPencil keeps ordinary files on your computer.",
    "open-figma":
      "OpenPencil works directly with local Figma files. Use Save As to keep the original.",
    "save-figma":
      "Colors, text and parts of components can change in complex designs.",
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
        "**Check the finished design in Figma.** Every design we could judge looked different in OpenPencil, even though nearly all the saved copies matched in Figma.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Local Figma files (.fig)",
          cells: [
            { status: "partial", text: "19 of 20 matched in Figma" },
            "Figma reopened all 20 copies cleanly, and **19 matched apart from the edit**. Every design we could judge on opening looked different inside OpenPencil itself, and one timed out on Linux.",
          ],
        },
        {
          app: "Styles & Figma team libraries",
          cells: [
            { status: "partial", text: "Styles stay, libraries don’t connect" },
            "Existing styles still work, but you can’t create new text or color styles. For updates across a team, stay with Figma because OpenPencil **can’t connect to Figma’s shared libraries**.",
          ],
        },
        {
          app: "Figma plugins",
          cells: [
            { status: "missing", text: "Not supported" },
            "**You can’t install Figma’s plugins.** Someone who codes can run small Figma scripts instead.",
          ],
        },
      ],
    },
    body: "**Colors, text and parts of components can change** in complex designs even if you didn’t edit them.",
    evidence: {
      label: "OpenPencil’s note on Figma files",
      href: op + "reference/file-format",
    },
  },
  takeaway:
    "**Choose OpenPencil for small edits and exports** from local Figma files without an account, though complex designs can still shift.\n\nKeep Figma for prototypes, plugins and shared libraries.",
  feedback:
    "One person uses OpenPencil in place of Figma. Another found it slow for sketching.",
  method: [
    [
      "Figma is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "Get installs the web app. For a separate code check, we copied a 320 × 148 pixel card from the web demo in CSS mode. We opened the HTML, mounted the React component with its supplied CSS module and compiled the Vue file. We left the generated code unchanged. In Chromium at a window width of 390 pixels, all three versions matched the original’s three lines of text, 24-pixel padding, 12-pixel gaps and 16-pixel corner radius. Inter was installed locally. We didn’t test responsive resizing or desktop code export. We tried 21 designs in OpenPencil 0.18.0’s desktop app and saved 20 copies on the Mac. One design timed out on Linux, and we didn’t count its repeat.",
    ],
    [
      "Figma opened all 20 copies without repair and kept each edited heading exact, in place and editable. Apart from that edit, 19 of the 20 views matched the original in Figma.",
    ],
    [
      "All 11 designs we could judge on opening in OpenPencil looked different, so those and the timeout count as failures. For example, one design showed two gray boxes and a missing Figma logo, and another turned five colored cyclists into black silhouettes. We excluded the other nine because we couldn’t check how they first looked in OpenPencil.",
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
      ". OpenPencil’s local server needs the desktop app or a development setup. It doesn’t run in the version you install here. We didn’t run either server.",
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
      heading: "Can you change text in a Figma file?",
      blocks: [
        {
          text: [
            "**OpenPencil works well for quick wording changes.** Every changed heading stayed editable when our copies went back to Figma.",
          ],
        },
        {
          text: [
            "Files can look different in OpenPencil than in Figma, and missing or substituted fonts can shift line breaks.",
          ],
        },
        {
          images: [
            {
              label: "OpenPencil",
              ...walletText,
              detail: "Mac",
            },
          ],
        },
      ],
      clip: openpencilEditText,
      credit: walletCredit,
    },
    {
      kind: "story",
      id: "returned-to-figma",
      heading: "Does an edited file come back intact in Figma?",
      blocks: [
        {
          text: [
            "**A design can look wrong in OpenPencil and still come back intact in Figma.** Figma reopened all 20 copies with editable headings. In 19, only our edit changed the design.",
          ],
        },
        {
          text: [
            "All 11 designs we could check in OpenPencil looked different there. A logo disappeared from one, and five cyclists turned into black silhouettes in another.",
          ],
        },
        {
          images: [
            {
              label: "Figma",
              detail: "original",
              src: "/store-preview/guides/figma-alternatives/it-wallet-figma.webp",
              width: 2880,
              height: 1800,
              alt: "The original IT-Wallet page open in Figma, with the blue header, heading and three buttons",
            },
            {
              label: "OpenPencil",
              detail: "copy reopened in Figma",
              src: "/store-preview/guides/figma-alternatives/returned-copy-openpencil.webp",
              width: 2880,
              height: 1800,
              alt: "OpenPencil’s saved copy of IT-Wallet reopened in Figma, with the same header, heading, buttons and developer note",
            },
          ],
        },
      ],
      credit: walletCredit,
    },
    {
      kind: "story",
      id: "design-system",
      heading: "Can I reuse Figma components across a team?",
      blocks: [
        {
          text: [
            "**You can reuse an imported component, but OpenPencil can’t connect to Figma’s team libraries.** The IT-Wallet header still offers Color, Navigation and User Status options, alongside warnings about five fonts.",
          ],
        },
        {
          text: [
            "You can apply existing styles but can’t create new text or color styles. Publish an OpenPencil library to reuse components on this computer. Keep the team’s shared library in Figma.",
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
      id: "developer-handoff",
      heading: "What type settings can a developer read?",
      blocks: [
        {
          text: [
            "**A developer can inspect the same type size, line height and color in either app.**",
          ],
        },
        {
          text: [
            "Figma shows those values as CSS, while OpenPencil shows Design JSX.",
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
        {
          text: [
            "For measurements across a layout, Figma has a fuller inspect view, and full Dev Mode requires a Dev or Full seat. In OpenPencil’s web demo, we copied one static card as HTML, React and Vue. All three kept the text, size, spacing and rounded corners. For React, we had to split the copied code into a component and a CSS module.",
          ],
        },
        {
          text: [
            "**OpenPencil needs a separate setup for MCP.** Figma and OpenPencil both offer MCP servers that can pass a design to an AI coding assistant.",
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
      "**Yes, the editor at openpencil.dev works with Figma files.** The unrelated app uses its own format, so check the address before downloading.",
      "A developer on the two OpenPencils",
      "https://samwize.com/2026/12/19/trying-openpencil-as-a-free-design-mcp-tool/",
    ],
    [
      "Can I move our design system to OpenPencil?",
      "**You can reuse existing styles and set variables for colors and sizes, but you can’t create or edit a style.** Figma’s team libraries don’t connect. Publishing an OpenPencil library here lets you reuse parts across files on the same computer.",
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
      "You can export **PNG, JPG, WebP, SVG, PDF and PowerPoint**.",
      "OpenPencil’s Figma features",
      op + "reference/figma-compatibility",
    ],
    [
      "Is OpenPencil free for paid work?",
      "**Yes, the open-source license allows paid work with no file limit.** Optional cloud plans add storage, editors and AI credits.",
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
      "**Live rooms aren’t available here.** In OpenPencil’s own app, anyone with the link can edit without an account while someone with the file stays online.",
      "OpenPencil on working together",
      op + "user-guide/collaboration",
    ],
  ],
};
