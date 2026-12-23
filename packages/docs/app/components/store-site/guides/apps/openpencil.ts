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
    "OpenPencil suits people who are sent recent Figma files to check, tweak or export. Stay with Figma if you present prototypes or keep old files.",
  intro:
    "Someone sends you a Figma file, and all you need to do is fix the headline. OpenPencil opens it for free and saves it as a Figma file again. Can you send it back without disturbing the rest of the design?",
  verdict: {
    intro:
      "OpenPencil is a free design app for Mac, Windows, Linux and the browser that opens Figma files and saves in the same format. **It’s handy when people send you recent designs to check, tweak or export.** You’ll feel its limits when you present a flow to a client or build a design system from nothing.",
    good: [
      "**You can edit a file and still have a Figma file.** With OpenPencil’s command-line tool, 19 of the 21 public designs we tried opened. After saving, none had lost layers, text or component copies when we opened them there again. We checked one in Figma itself, and the two screens we compared looked right. Its makers warn that complex files can change, so keep the original.",
      "**It’s easy to find your way around.** Layers and settings sit where a Figma user would look, and it works offline, according to its makers. Select a layer and you can copy its code.",
      "**The AI is there if you want it.** A chat sits beside the canvas, and its makers let you pick which model answers. You can connect a paid AI account of your own or, in the desktop app, your ChatGPT plan. We haven’t tried the chat, and you can leave it alone.",
    ],
    bad: [
      "**Clients can’t click through your design.** There’s no way to link one screen to the next yet. Its makers say menus and switches can work in a preview, and that you can present slides, but neither walks someone through an app. FigCraft and Figma can both play a prototype.",
      "**Check how a design looks before you rely on it.** Only 8 of the 21 designs we put through the command-line tool looked right. Most of the trouble was in files from 2022 or earlier, and in newer ones that came out with stripes. We tested 0.18.0, and its makers say the 0.19.0 beta fixes the stripes. A food app showed blank spaces where its photos should be, in the web version too. The photos were still in the file. FigCraft showed them, so try your older files there.",
      "**It’s missing tools you’d want for a design system.** You can’t search and replace text across a design or create new text and color styles. Two big kits didn’t open in the command-line tool. One was a government design system, and the other ran out of memory until we raised the limit. If you work with shared Figma libraries, those don’t connect either.",
    ],
  },
  edition:
    "Tested December 2026 · OpenPencil 0.18.0, command-line tool and web version, with a few Mac app pictures",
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
    "We changed a line of text with its command-line tool in 18 designs. When we opened the saved copies there again, no layers, text or components were missing. In one more, it refused the change because the font wasn’t installed.",
  snag: "Figma files from 2022 or earlier can show blank photos and the wrong button colors in OpenPencil, and some design kits won’t open.",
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
      "Figma lets you choose from its own list of models. OpenPencil works with a paid AI account of your own, or your ChatGPT plan in the desktop app.",
    "own-files":
      "Figma keeps your files on its servers, and you can save copies. OpenPencil keeps ordinary files on your computer.",
    "open-figma":
      "Some kits don’t open in OpenPencil, and files from 2022 or earlier can show blank photos and the wrong button colors. It replaces a font you don’t have.",
    "save-figma":
      "In our command-line tests, OpenPencil’s copies kept their layers, and the one we opened in Figma looked right on the two screens we compared. Its own guide warns that complex files can still change.",
    components:
      "Change the main button and every copy follows, in Figma and in OpenPencil.",
    "auto-layout": "Both can resize and space a design as its contents change.",
    comments: "Both let you pin a comment to the spot you mean.",
    "shape-tools": "Both draw rectangles, ellipses, lines and custom shapes.",
  },
  compatibility: {
    heading: "Can a teammate pick up the file in Figma?",
    body: "Probably, but check it first. In the designs we saved with OpenPencil’s command-line tool, **no layers, text or components were missing when we opened the copies there again.** That doesn’t prove every picture matches. The one we opened in Figma looked right on the two screens we compared. OpenPencil’s own guide warns that colors, text and parts of components can change in complex files, even if you didn’t edit them. OpenPencil’s makers suggest using Save As, keeping the original and checking the copy in Figma. Figma treats the file you send back as a new one, so comments and links to the old file won’t follow.",
    evidence: {
      label: "OpenPencil’s note on Figma files",
      href: op + "reference/file-format",
    },
  },
  takeaway:
    "**Switch to OpenPencil if people send you recent Figma files and you mostly review them, make small edits or export pictures.** It’s also a good way to open a saved Figma file without an account.\n\n**Stay with Figma if you present prototypes, rely on plugins or keep an archive of old files.** If you want one free app for a new project from first sketch to handoff, look at FigCraft first.",
  feedback:
    "People who like OpenPencil talk about bringing Figma work over intact. They miss clickable prototypes, and one found it laggy.",
  method: [
    [
      "We tried OpenPencil 0.18.0 in three ways. We tried opening 21 public Figma files with its command-line tool, saved copies of the 19 that opened and exported the pictures we compared. The code panel close-up and the food app check come from its web version. The large window pictures and the auto layout close-up are its Mac app, which warned that some fonts in the wallet design were missing or had been replaced. We haven’t repeated the file checks there.",
    ],
    [
      "In each of those 19 we tried to change one line of text, then saved a new Figma file and opened that copy in OpenPencil again. All 19 had the same number of layers, text layers and component copies as before. In 8, the part we compared also looked right. The most common problems were stripes over the design, and blank photo areas and missing colors in older files. OpenPencil’s makers say the 0.19.0 beta fixes the stripes, which we haven’t checked. Version 0.18.0 refused one text change because the font was missing. An 86 MB kit ran out of memory until we raised the limit. We opened one saved copy in Figma itself and compared two screens.",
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
    "back-to-figma": {
      heading: "What does an OpenPencil file look like in Figma?",
      body: "This is the same page before and after, saved with OpenPencil’s command-line tool. **The copy looked like the original** on the two screens we compared, with its text, components and layout in place. Complex files can still change, so keep your original.",
      images: [
        {
          label: "Original in Figma",
          src: img + "it-wallet-figma.webp",
          width: 2880,
          height: 1800,
          alt: "The original wallet page in Figma, with a blue header, a heading and three buttons",
        },
        {
          label: "OpenPencil’s copy in Figma",
          src: img + "returned-copy-openpencil.webp",
          width: 2880,
          height: 1800,
          alt: "OpenPencil’s saved copy open in Figma, with the same header, heading and buttons",
        },
      ],
    },
    "older-files": {
      heading: "Can you open your older Figma files?",
      body: "Be careful. **Older designs can show blank photos, missing icons or the wrong colors in OpenPencil.** In our tests that happened with files from 2022 or earlier. This food app showed blank spaces instead of photos, in the web version and in these command-line exports. The photos were still in the file, and FigCraft showed them. The files from 2023 and later that OpenPencil opened kept their pictures.",
      images: [
        {
          label: "FigCraft",
          src: img + "food-app-figcraft.webp",
          width: 1652,
          height: 849,
          alt: "Four food app screens exported from FigCraft with photos of pancakes, salads and soups",
        },
        {
          label: "OpenPencil",
          src: img + "food-app-openpencil.webp",
          width: 1652,
          height: 849,
          alt: "The same four food app screens exported from OpenPencil, with blank areas where the photos should be",
        },
      ],
    },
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
      id: "stripes",
      heading: "Why are there stripes in your export?",
      body: "They’re the design’s layout columns. We tested OpenPencil 0.18.0, and its command-line tool printed them over this picture. **Switch off the layout guide on each frame before you export, and the stripes go away.** We did that with OpenPencil’s scripting tool. Its makers say the 0.19.0 beta fixes this. Our Store has that beta, but we haven’t checked the fix.",
      images: [
        {
          label: "Guide on",
          src: img + "column-guides-on-openpencil.webp",
          width: 1600,
          height: 960,
          alt: "A green cover exported from OpenPencil with vertical stripes across it",
        },
        {
          label: "Guide off",
          src: img + "column-guides-off-openpencil.webp",
          width: 1600,
          height: 960,
          alt: "The same green cover exported from OpenPencil without stripes",
        },
      ],
      credit: [
        {
          text: "Comuni component library by Designers Italia",
          href: "https://github.com/italia/design-comuni-ui-kit",
        },
      ],
    },
    {
      kind: "images",
      id: "handoff",
      heading: "Can a developer get what they need?",
      body: "The basics, yes. Select a layer in OpenPencil’s web version and you see its code. The picture shows a format of its own, and its documentation says you can switch to HTML, React or Vue. It also says holding Option on a Mac shows the distance to the next layer. **There’s no full inspect view like Figma’s Dev Mode**, so expect a few more questions from your developer.",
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
          src: img + "closeup-code-openpencil.webp",
          width: 254,
          height: 300,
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
