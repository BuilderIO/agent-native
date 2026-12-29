import { figmaPerformance } from "../figma-performance";
import type { OriginalGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const img = "/store-preview/guides/figma-alternatives/";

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
      credit: works.wallet,
    },
    {
      src: img + "component-figma.webp",
      width: 2880,
      height: 1800,
      alt: "A Download PDF button selected in Figma, with its component settings on the right",
      credit: works.wallet,
    },
    {
      src: img + "text-figma.webp",
      width: 2880,
      height: 1800,
      alt: "A page heading selected in Figma, with its text style on the right",
      credit: works.wallet,
    },
  ],
  plans:
    "You can **view and comment for free**. Figma’s free plan also includes unlimited drafts and a daily allowance of AI credits.\n\nOn Professional, a Full design seat costs $16 a month billed yearly or $20 month to month. A Dev seat costs $12 a month billed yearly or $15 month to month, and a Collab seat costs $3 or $5 on the same terms.\n\nA Full seat costs $55 a month on Organization or $90 on Enterprise, both billed yearly. Checked December 2026.",
  choices: [
    {
      name: "Penpot",
      href: "https://penpot.app/",
      fit: "for teams that want an open-source design server, shared libraries and clickable prototypes",
      compared:
        "Penpot doesn’t open .fig files natively: you convert each file inside Figma with Penpot’s Exporter plugin, which brings over editable text, auto layout and components, but leaves out prototype links. Penpot exports .penpot, SVG and PDF rather than saving a .fig copy back to Figma.",
      source: [
        "Penpot Exporter plugin limitations",
        "https://github.com/penpot/penpot-exporter-figma-plugin#limitations",
      ],
      checked: "December 2026",
    },
  ],
  guideLink: "Compare the free Figma alternatives",
  performance: figmaPerformance,
  studies: [],
};
