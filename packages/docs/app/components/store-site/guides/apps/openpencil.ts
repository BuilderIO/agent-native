import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const img = "/store-preview/guides/figma-alternatives/";
const op = "https://openpencil.dev/";
const wallet = {
  text: "IT-Wallet by Designers Italia",
  href: "https://github.com/italia/design-it-wallet-ux-resources",
};

export const openpencil: AppGuide = {
  id: "openpencil",
  name: "OpenPencil",
  path: "/apps/reviews/openpencil/",
  title: "OpenPencil review 2027: Can it replace Figma?",
  description:
    "OpenPencil suits people who need to check, tweak or export a Figma design. Stay with Figma if you present clickable prototypes or share a team library.",
  intro:
    "Someone sends you a Figma file, and all you need to do is fix the headline. OpenPencil opens it for free and saves it as a Figma file again. Can you send it back without disturbing the rest of the design?",
  verdict: {
    intro:
      "OpenPencil is a free design app for Mac, Windows, Linux and the browser. **It’s handy when people send you designs to check, tweak or export.** You’ll feel its limits when you present a flow or build a design system.",
    good: [
      "**There’s no conversion step.** OpenPencil works directly in Figma’s format. Use Save As to keep your changes separate from the original.",
      "**It’s easy to find your way around.** Layers and settings sit where a Figma user would look, and it works offline, according to its makers. Select a layer and you can copy its code.",
      "**The AI is there if you want it.** A chat sits beside the canvas, and its makers let you pick which model answers. You can connect a paid AI account of your own or, in the desktop app, your ChatGPT plan. You can also leave the chat alone.",
    ],
    bad: [
      "**Clients can’t click through your design.** There’s no way to link one screen to the next yet. Its makers say menus and switches can work in a preview, and that you can present slides, but neither walks someone through an app. FigCraft and Figma can both play a prototype.",
      "**Check complex designs before handing them back.** OpenPencil’s guide warns that text, colors and parts of components can change even if you didn’t edit them.",
      "**Building a design system takes extra work.** You can’t search and replace text across a design or create new text and color styles. Shared Figma libraries don’t connect either.",
    ],
  },
  edition: "Tested December 2026 · OpenPencil 0.18.0 on the web and Mac",
  choice:
    "A free, open-source design app for Mac, Windows, Linux and the browser",
  reason:
    "OpenPencil edits Figma files directly, so there’s nothing to convert. Use Save As to protect the original. It also puts an AI chat beside the canvas and lets you choose the model.",
  window: {
    src: img + "flickclean-openpencil.webp",
    width: 2880,
    height: 1800,
    alt: "Ten app store panels for a photo cleaner open in OpenPencil’s Mac app, with pages and layers on the left",
  },
  slides: [
    {
      src: img + "component-openpencil.webp",
      width: 2880,
      height: 1800,
      alt: "A digital wallet web page open in OpenPencil, with its header selected and the header’s options on the right",
      caption:
        "The wallet design in OpenPencil’s Mac app, with its header selected. The pink bands are the design’s own column guides.",
      credit: {
        ...wallet,
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: img + "text-openpencil.webp",
      width: 2880,
      height: 1800,
      alt: "A line of text selected on a digital wallet page in OpenPencil, with its font, size and spacing on the right",
      caption:
        "Select some text in OpenPencil’s Mac app and its font, size and spacing appear on the right.",
      credit: {
        ...wallet,
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
  ],
  headline: "How does OpenPencil feel next to Figma?",
  body: "Light and easy to follow. OpenPencil’s layout is close to Figma’s, with layers on one side and properties on the other. **It’s comfortable for editing a design and less so for building a whole system from nothing**, because there’s no find and replace and no panel for creating text and color styles.",
  result:
    "Select a heading in the web app and you can see its code beside the design.",
  snag: "There’s no full inspect view like Figma’s Dev Mode.",
  comparison: "Features",
  tradeoff:
    "OpenPencil covers auto layout, components, variables and code for the layer you select. **You can’t link one screen to another yet.** If you present flows to clients, that settles it. The edition in our Store also leaves out live rooms and hosted libraries.",
  notes: {
    prototypes:
      "OpenPencil can’t link one screen to another yet, though a single component, such as a switch, can respond.",
    plugins:
      "You can’t install Figma’s plugins in OpenPencil. Someone who codes can run small scripts written for Figma instead.",
    libraries:
      "Other people can use your library only through storage you set up or OpenPencil’s cloud service. The Store edition keeps libraries on your own computer.",
    "live-editing":
      "OpenPencil opens a live room from a link, without an account. We haven’t tried one, and the Store edition leaves them out.",
    "version-history":
      "OpenPencil has version history only for files on its cloud service, where it’s still a preview.",
    handoff:
      "OpenPencil shows code for a layer, without a full inspect view. Figma’s full Dev Mode needs a Dev or Full seat.",
    ai: "Figma’s AI has a credit limit. OpenPencil has a chat beside the canvas, which we haven’t tried.",
    "own-ai":
      "OpenPencil works with a paid AI account of your own, or your ChatGPT plan in the desktop app.",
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
  compatibility: {
    heading: "Can a teammate pick up the file in Figma?",
    body: "Yes, you can save a Figma file. **Use Save As and check the copy in Figma** before sending it. OpenPencil’s guide warns that colors, text and parts of components can change in complex designs.",
    evidence: {
      label: "OpenPencil’s note on Figma files",
      href: op + "reference/file-format",
    },
  },
  takeaway:
    "**Switch to OpenPencil if you mostly review designs, make small edits or export pictures.** You can work on a local Figma file without an account. **Stay with Figma if you present prototypes, rely on plugins or share a team library.**",
  feedback:
    "One designer uses OpenPencil in place of Figma. Another found it slow for sketching.",
  method: [
    [
      "We used OpenPencil 0.18.0. The code panel comes from its web version. The full windows and auto layout panel show its Mac app.",
    ],
    [
      "The AI chat, live rooms, libraries and version history come from ",
      {
        text: "OpenPencil’s documentation",
        href: op + "overview/comparison/figma",
      },
      ". We haven’t tried them.",
    ],
    [
      "Development is the share of full calendar months with a public release since the first one, counting at most the last 12. OpenPencil first came out on March 1, 2026, and had no release in June or July.",
    ],
  ],
  original: "figma",
  studies: {
    "auto-layout": {
      heading: "Will you need to learn new controls?",
      body: "No. OpenPencil labels fewer of the settings than Figma does, but **the ideas are the same.** This is its Mac app.",
      images: [
        {
          label: "Figma",
          src: img + "closeup-auto-layout-figma.webp",
          width: 480,
          height: 604,
          alt: "Figma’s auto layout panel with flow, dimensions, alignment, gap and padding",
        },
        {
          label: "OpenPencil",
          src: img + "closeup-auto-layout-openpencil.webp",
          width: 574,
          height: 724,
          alt: "OpenPencil’s auto layout panel with flow, size, direction, gap and padding",
        },
      ],
    },
  },
  stories: [
    {
      kind: "images",
      id: "handoff",
      heading: "Can a developer get what they need?",
      body: "Select a layer in OpenPencil’s web app and you see its code. Its documentation says you can switch to HTML, React or Vue. **There’s no full inspect view like Figma’s Dev Mode**, so expect a few more questions from your developer.",
      images: [
        {
          label: "Figma",
          src: img + "closeup-code-figma.webp",
          width: 640,
          height: 736,
          alt: "Figma’s Dev Mode panel with a heading’s style and CSS",
        },
        {
          label: "OpenPencil",
          src: img + "code-panel-openpencil.webp",
          width: 860,
          height: 989,
          alt: "OpenPencil’s code panel for the same heading",
        },
      ],
      credit: [wallet],
    },
  ],
  questions: [
    [
      "Are there two apps called OpenPencil?",
      "**Yes, and they aren’t related.** This one is at openpencil.dev and works with Figma files. The other uses its own file format, so check the address before you download.",
      "A developer on the two OpenPencils",
      "https://samwize.com/2026/12/19/trying-openpencil-as-a-free-design-mcp-tool/",
    ],
    [
      "Do I have to pay for the AI in OpenPencil?",
      "**It depends what you already have.** The app is free. You can connect a key from an AI service or a model on your computer. The desktop app can also use your ChatGPT plan or a coding assistant. OpenPencil’s cloud plans include credits. We haven’t tried the chat, and you can ignore it and just design.",
      "OpenPencil on AI services",
      op + "user-guide/models-and-providers",
    ],
    [
      "Can I make a clickable prototype in OpenPencil?",
      "**Not yet.** A single component, such as a switch, can respond in a preview, but you can’t link one screen to the next.",
      "OpenPencil’s Figma features",
      op + "reference/figma-compatibility",
    ],
    [
      "Can I move our design system to OpenPencil?",
      "**Partly.** The styles already in a file keep working, and you can use variables for new colors and sizes. You can’t make or edit a style yet, and Figma’s team libraries don’t connect. To share parts between files, you’d publish an OpenPencil library instead.",
      "OpenPencil on coming from Figma",
      op + "user-guide/coming-from-figma",
    ],
    [
      "What can I export from OpenPencil?",
      "**PNG, JPG, WebP, SVG, PDF and PowerPoint**, according to its documentation. We only checked pictures, so open a PDF or a presentation before you send it.",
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
      "**Yes, according to its documentation.** Send a link and you both edit. Anyone with the link can edit, and it only opens while someone who has the file is online. The edition in our Store leaves this out.",
      "OpenPencil on working together",
      op + "user-guide/collaboration",
    ],
  ],
};
