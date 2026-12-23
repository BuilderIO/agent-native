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
      caption:
        "Lightroom keeps the sliders on the right and the rest of the shoot below. **This heath began as a RAW file.** Small photos: indygnome (CC BY 2.0), ESA/Hubble (CC BY 4.0), Pablo Garcia Saldaña and Jonatan Pie.",
      credit: {
        text: "Photo: Kees, CC0",
        href: "https://discuss.pixls.us/t/13804",
      },
    },
    {
      src: "/store-preview/guides/lightroom/compare-lightroom.webp",
      alt: "Two sunrise photos of a heath side by side in Lightroom",
      caption:
        "Two shots from the same morning, side by side in Lightroom. **Rate each one without leaving the view.**",
      credit: {
        text: "Photo: Kees, CC0",
        href: "https://discuss.pixls.us/t/13804",
      },
    },
    {
      src: "/store-preview/guides/lightroom/mask-lightroom.webp",
      alt: "The heath photo in Lightroom with a red overlay across the sky and a list of masks",
      caption:
        "The red shows the part Lightroom will darken. **It fades out before the flowers,** so they keep their light.",
      credit: {
        text: "Photo: Kees, CC0",
        href: "https://discuss.pixls.us/t/13804",
      },
    },
    {
      src: "/store-preview/guides/lightroom/culling-lightroom.webp",
      alt: "A grid of studio portraits in Lightroom beside the Assisted Culling controls",
      caption:
        "Assisted Culling in Lightroom looks for blurry shots and closed eyes, **so you have fewer photos to go through**. Picture: Adobe.",
      source:
        "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
    },
    {
      src: "/store-preview/guides/lightroom/anywhere-lightroom.webp",
      alt: "The same photo of a shell open in Lightroom on a desktop, a tablet and a phone",
      caption:
        "The same Lightroom photo on a computer, tablet and phone. **LightCraft has nothing like this.** Picture: Adobe.",
      source:
        "https://apps.apple.com/us/app/adobe-lightroom/id1451544217?mt=12",
      width: 2000,
      height: 1083,
    },
  ],
  plans:
    "Lightroom costs **$11.99 a month on Adobe's one-year plan**, after a free week. That covers Lightroom on your computer, phone and the web, Lightroom Classic and 1 TB of online storage. Adobe also sells a month-to-month plan at a higher price. The Mac App Store sells Lightroom for $11.99 a month without the one-year commitment, or $118.99 a year. If you need Classic, buy from Adobe. The phone app is free to download, with paid upgrades. US prices checked in December 2026.",
  choices: [
    [
      "darktable",
      "https://www.darktable.org/",
      "for a long-established free RAW editor with deep controls",
    ],
    [
      "RawTherapee",
      "https://www.rawtherapee.com/",
      "for getting the most from single RAW files",
    ],
    [
      "digiKam",
      "https://www.digikam.org/",
      "for organizing a large photo collection",
    ],
  ],
  guideLink: "Compare free Lightroom alternatives",
  studies: [],
};
