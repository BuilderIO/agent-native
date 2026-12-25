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
  studies: [],
};
