import { figmaPerformance } from "../figma-performance";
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
      credit: walletCredit,
    },
    {
      src: img + "component-figma.webp",
      width: 2880,
      height: 1800,
      alt: "A Download PDF button selected in Figma, with its component settings on the right",
      credit: walletCredit,
    },
    {
      src: img + "text-figma.webp",
      width: 2880,
      height: 1800,
      alt: "A page heading selected in Figma, with its text style on the right",
      credit: walletCredit,
    },
  ],
  plans:
    "Figma’s free plan includes unlimited drafts and a daily helping of AI credits. A Full design seat on the Professional plan is **$16 a month billed yearly, or $20 month to month**. Developer seats are $12 or $15, and Collab seats are $3 or $5. Full seats are $55 on Organization and $90 on Enterprise, both billed yearly. People who only view and comment are free. Checked December 2026.",
  choices: [
    {
      name: "Penpot",
      href: "https://penpot.app/",
      fit: "for teams that want an open-source design server and prototypes",
    },
  ],
  guideLink: "Compare the free Figma alternatives",
  performance: figmaPerformance,
  studies: [],
};
