import { lightroomPerformance } from "../lightroom-performance";
import type { OriginalGuide } from "../types";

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
      credit: {
        text: "Photo: Kees, CC0. This heath began as a RAW file. Small photos: indygnome (CC BY 2.0), ESA/Hubble (CC BY 4.0), Pablo Garcia Saldaña and Jonatan Pie.",
        href: "https://discuss.pixls.us/t/13804",
      },
    },
    {
      src: "/store-preview/guides/lightroom/compare-lightroom.webp",
      alt: "Two sunrise photos of a heath side by side in Lightroom",
      credit: {
        text: "Photo: Kees, CC0",
        href: "https://discuss.pixls.us/t/13804",
      },
    },
    {
      src: "/store-preview/guides/lightroom/mask-lightroom.webp",
      alt: "The heath photo in Lightroom with a red overlay across the sky and a list of masks",
      credit: {
        text: "Photo: Kees, CC0",
        href: "https://discuss.pixls.us/t/13804",
      },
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
    "Adobe’s US annual plan costs **$11.99 a month** and includes Lightroom, Lightroom Classic and 1 TB of online storage. The phone app is free to download, with paid upgrades. Prices checked in December 2026.",
  choices: [
    {
      name: "RawTherapee",
      href: "https://www.rawtherapee.com/",
      fit: "for getting the most from single RAW files",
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
      credit: [
        "Photo: ",
        {
          text: "Kees, CC0",
          href: "https://discuss.pixls.us/t/13804",
        },
        ". Small photos: ",
        {
          text: "eagle owl by indygnome",
          href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
        },
        " (",
        {
          text: "CC BY 2.0",
          href: "https://creativecommons.org/licenses/by/2.0/",
        },
        "), ",
        {
          text: "Omega Nebula by ESA, NASA, J. Hester (Arizona State University)",
          href: "https://esahubble.org/images/heic0305a/",
        },
        " and ",
        {
          text: "Bug Nebula by ESA/NASA & Albert Zijlstra",
          href: "https://esahubble.org/images/heic0407a/",
        },
        " (both ",
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
        "), ",
        {
          text: "desert bus by Pablo Garcia Saldaña",
          href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
        },
        " and ",
        {
          text: "arctic fox by Jonatan Pie",
          href: "https://commons.wikimedia.org/wiki/File:Vulpes_lagopus_in_Iceland.jpg",
        },
        " (both CC0).",
      ],
    },
  ],
};
