import { pixelmatorPerformance } from "../pixelmator-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pixelmator: OriginalGuide = {
  slug: "pixelmator",
  name: "Pixelmator Pro",
  icon: "/store-preview/brands/pixelmator.png",
  window: {
    src: "/store-preview/guides/pixelmator/layers-pixelmator-5.webp",
    width: 2000,
    height: 1250,
    alt: "The Deep Sky poster in Pixelmator Pro 5.0, from Apple Creator Studio, with seven layers listed on the left and Arrange controls on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/pixelmator/layers-pixelmator-5.webp",
      alt: "The Deep Sky poster in Pixelmator Pro 5.0, from Apple Creator Studio, with seven layers listed on the left and Arrange controls on the right",
      caption: "This is Pixelmator Pro 5.0, from Apple Creator Studio.",
      width: 2000,
      height: 1250,
    },
    {
      src: "/store-preview/guides/pixelmator/owl-pixelmator-5.webp",
      alt: "An eagle owl in Pixelmator Pro 5.0 with the background removed and a checkerboard showing behind its feathers",
      caption: "This is Pixelmator Pro 5.0, from Apple Creator Studio.",
      width: 2000,
      height: 1250,
    },
    {
      src: "/store-preview/guides/pixelmator/curves-pixelmator-5.webp",
      alt: "The Deep Sky poster in Pixelmator Pro 5.0 with the Curves graph open under two rows of color looks",
      caption: "This is Pixelmator Pro 5.0, from Apple Creator Studio.",
      width: 2000,
      height: 1250,
    },
    {
      src: "/store-preview/guides/pixelmator/type-pixelmator-5.webp",
      alt: "The Deep Sky title selected in Pixelmator Pro 5.0 with its font, size and line height on the right",
      caption: "This is Pixelmator Pro 5.0, from Apple Creator Studio.",
      width: 2000,
      height: 1250,
    },
    {
      src: "/store-preview/guides/pixelmator/butterfly-pixelmator.webp",
      alt: "A butterfly photo in Pixelmator Pro 5.0 with Hue, Saturation and Vibrance controls open on the right",
      caption: "This is Pixelmator Pro 5.0, from Apple Creator Studio.",
      width: 2880,
      height: 1800,
    },
  ],
  plans:
    "Pixelmator Pro costs $49.99 once for the Mac, or comes with Apple Creator Studio for $12.99 a month or $129 a year. They are two separate apps. Apple released version 3.8 of the one-time Mac app in April 2026. We tested the subscription app, version 5.0. Apple Creator Studio includes the Warp tool. US prices checked in December 2026.",
  choices: [
    {
      name: "GIMP",
      href: "https://www.gimp.org/",
      fit: "for a long-established free editor on Mac, Windows or Linux",
    },
    {
      name: "Krita",
      href: "https://krita.org/en/",
      fit: "for drawing and digital painting",
    },
    {
      name: "Photopea",
      href: "https://www.photopea.com/",
      fit: "for a quick PSD edit in a browser",
    },
  ],
  guideLink: "Compare free Pixelmator Pro alternatives",
  performance: pixelmatorPerformance,
  studies: [
    {
      kind: "images",
      id: "photocraft-brush-strokes",
      heading: "Will a quick curve come out smooth?",
      body: "**Brush size made a difference in PhotoCraft for Mac.** A broad soft brush gave us a smooth stroke. With a small hard brush, a quick loop broke into short straight lines. We used a mouse, so this doesn’t tell you how a pen will behave.",
      images: [
        {
          label: "PhotoCraft",
          src: "/store-preview/guides/photocraft/photocraft-brush.webp",
          alt: "The same loops with visible corners above an equally soft wave in PhotoCraft",
          width: 2000,
          height: 1250,
        },
        {
          label: "PhotoCraft, up close",
          src: "/store-preview/guides/photocraft/photocraft-brush-close.webp",
          alt: "A close view of the PhotoCraft loops, made of short straight segments",
          width: 1280,
          height: 800,
        },
      ],
      credit: [
        "40-pixel hard brush and 300-pixel soft brush, with default smoothing and 60 mouse positions a second in PhotoCraft for Mac. A mouse or pen that sends more positions may draw smoother curves.",
      ],
    },
  ],
};
