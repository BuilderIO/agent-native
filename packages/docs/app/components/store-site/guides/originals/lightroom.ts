import { lightroomPerformance } from "../lightroom-performance";
import type { OriginalGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const lightroom: OriginalGuide = {
  slug: "lightroom",
  name: "Adobe Lightroom",
  icon: "/store-preview/brands/lightroom.png",
  window: {
    src: "/store-preview/guides/lightroom/edit-lightroom.webp",
    width: 2160,
    height: 1350,
    alt: "A misty purple heath at sunrise in Lightroom with light and color sliders on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/lightroom/edit-lightroom.webp",
      alt: "A misty purple heath at sunrise in Lightroom with light and color sliders on the right",
      credit: [works.owl, works.omegaNebula, works.bugNebula],
    },
    {
      src: "/store-preview/guides/lightroom/compare-lightroom.webp",
      alt: "Two sunrise photos of a heath side by side in Lightroom",
    },
    {
      src: "/store-preview/guides/lightroom/mask-lightroom.webp",
      alt: "The heath photo in Lightroom with a red overlay across the sky and a list of masks",
    },
    {
      src: "/store-preview/guides/lightroom/culling-lightroom.webp",
      alt: "A grid of studio portraits in Lightroom beside the Assisted Culling controls",
      source:
        "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
    },
    {
      src: "/store-preview/guides/lightroom/anywhere-lightroom.webp",
      alt: "The same photo of a shell open in Lightroom on a desktop, a tablet and a phone",
      source:
        "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
      width: 2000,
      height: 1083,
    },
  ],
  plans:
    "Adobe’s US annual plan costs **$11.99 a month** and includes Lightroom, Lightroom Classic and 1 TB of online storage.\n\nThe phone app is free to download, with paid upgrades. Prices checked in December 2026.",
  choices: [
    {
      name: "RapidRAW",
      href: "https://github.com/CyberTimon/RapidRAW",
      fit: "for a free, open-source editor that says it imports Lightroom Classic catalogs, on Mac, Windows, Linux or Android",
    },
    {
      name: "digiKam",
      href: "https://www.digikam.org/",
      fit: "for organizing a large photo collection",
    },
  ],
  guideLink: "Compare free Lightroom alternatives",
  performance: lightroomPerformance,
  studies: [
    {
      kind: "images",
      id: "lightcraft-darken-the-sky",
      heading: "Can you darken the sky without touching the flowers?",
      body: "**A gradient lets the adjustment fade out above the flowers.** The red overlay in LightCraft for Mac shows where the sky will darken.",
      images: [
        {
          label: "LightCraft for Mac",
          src: "/store-preview/guides/lightroom/mask-lightcraft.webp",
          alt: "The heath photo in LightCraft with a red overlay across the sky and a panel of mask tools",
          width: 2160,
          height: 1350,
        },
      ],
      credit: [...creditParts([works.owl, works.omegaNebula, works.bugNebula])],
    },
  ],
};
