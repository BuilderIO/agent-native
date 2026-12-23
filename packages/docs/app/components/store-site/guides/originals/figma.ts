import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const img = "/store-preview/guides/figma-alternatives/";
const walletUrl = "https://github.com/italia/design-it-wallet-ux-resources";
const wallet = { text: "IT-Wallet by Designers Italia", href: walletUrl };
const walletCredit = {
  ...wallet,
  license: "https://creativecommons.org/licenses/by/4.0/",
};

export const figma: OriginalGuide = {
  slug: "figma",
  name: "Figma",
  icon: "/store-preview/brands/figma.png",
  window: {
    src: img + "it-wallet-figma.webp",
    width: 2880,
    height: 1800,
    alt: "A digital wallet web page open in Figma, with layers on the left and page settings on the right",
  },
  slides: [
    {
      src: img + "it-wallet-figma.webp",
      width: 2880,
      height: 1800,
      alt: "A digital wallet web page open in Figma",
      caption:
        "Figma keeps pages and layers on the left and settings on the right.",
      credit: walletCredit,
    },
    {
      src: img + "component-figma.webp",
      width: 2880,
      height: 1800,
      alt: "A Download PDF button selected in Figma, with its component settings on the right",
      caption:
        "Select a copy of a button in Figma and its options appear in the panel. Change the main button and the copies follow.",
      credit: walletCredit,
    },
    {
      src: img + "text-figma.webp",
      width: 2880,
      height: 1800,
      alt: "A page heading selected in Figma, with its text style on the right",
      caption:
        "Text styles in Figma keep headings the same across a whole product.",
      credit: walletCredit,
    },
  ],
  plans:
    "Figma’s free plan includes unlimited drafts and a daily helping of AI credits. A Full design seat on the Professional plan is **$16 a month billed yearly, or $20 month to month**. Developer seats are $12 or $15, and Collab seats are $3 or $5. Full seats are $55 on Organization and $90 on Enterprise, both billed yearly. People who only view and comment are free. Checked December 2026.",
  choices: [
    [
      "Penpot",
      "https://penpot.app/",
      "for teams that want an open-source design server and prototypes",
    ],
  ],
  guideLink: "Compare the free Figma alternatives",
  studies: [
    {
      kind: "images",
      id: "back-to-figma",
      heading: "What happens when the file goes back to Figma?",
      body: "We saved the same design from FigCraft and OpenPencil with their command-line tools, then opened both copies in Figma. **OpenPencil’s looked like the original** on the two screens we compared, with its text, components and layout in place. FigCraft’s lost its header, its text and most of its buttons, and its components became plain frames. Other files may do better or worse, so keep your original and check the copy.",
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
        {
          label: "FigCraft’s copy in Figma",
          src: img + "returned-copy-figcraft.webp",
          width: 2880,
          height: 1800,
          alt: "FigCraft’s saved copy open in Figma, nearly empty except for one blue button without a label",
        },
      ],
      credit: [wallet],
    },
    {
      kind: "images",
      id: "older-files",
      heading: "Will your older Figma files open?",
      body: "They should open in FigCraft and OpenPencil, but look closely in OpenPencil. **Files saved from Figma in 2022 or earlier often showed blank photos, missing icons or the wrong colors there.** FigCraft showed them properly. These pictures were exported with each app’s command-line tool, and each app’s web version showed this food app the same way as its own export. The files from 2023 and later that OpenPencil opened kept their pictures.",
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
      credit: [
        {
          text: "Social Food App by Daniyal Ahmadi for Tuts+, with photos from Unsplash",
          href: "https://github.com/tutsplus/free-ui-kit-social-food-app",
        },
      ],
    },
    {
      kind: "images",
      id: "auto-layout",
      heading: "Do the controls feel familiar?",
      body: "**If you know Figma’s auto layout panel, you already know FigCraft’s and OpenPencil’s.** Direction, size, gap and padding are all there. Figma labels each group of settings, while FigCraft and OpenPencil leave more of it to icons. FigCraft is shown in its web version, and OpenPencil in its Mac app.",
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
        {
          label: "OpenPencil",
          src: img + "closeup-auto-layout-openpencil.webp",
          width: 574,
          height: 724,
          alt: "OpenPencil’s auto layout panel with flow, size, direction, gap and padding",
        },
      ],
      credit: [wallet],
    },
  ],
};
