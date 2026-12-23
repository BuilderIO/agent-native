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
