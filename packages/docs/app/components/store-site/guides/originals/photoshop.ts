import { photoshopPerformance } from "../photoshop-performance";
import type { OriginalGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const photoshop: OriginalGuide = {
  slug: "photoshop",
  name: "Photoshop",
  icon: "/store-preview/brands/photoshop.png",
  performance: photoshopPerformance,
  window: {
    src: "/store-preview/samples/lake-photoshop-window.webp",
    width: 3110,
    height: 1952,
    alt: "Photoshop with the same alpine lake photograph open",
  },
  slides: [
    {
      src: "/store-preview/samples/curves-photoshop-window.webp",
      alt: "A sunset in Photoshop with the Curves properties open",
    },
    {
      src: "/store-preview/samples/riviera-photoshop.webp",
      alt: "Riviera poster with the same layers in Photoshop",
    },
  ],
  plans:
    "Adobe’s Photography plan includes Photoshop and Lightroom for **$19.99 a month** in the US, billed monthly with an annual commitment.\n\nIf you keep that plan for Lightroom, switching photo editors saves you nothing. Prices checked in December 2026.",
  choices: [
    {
      name: "Affinity",
      href: "https://www.affinity.studio/",
      fit: "for editing a PSD and delivering a finished image. The only editable text in our poster turned into pixels when we exported it back to PSD. Affinity is free for individuals, is closed source and requires a Canva account. Generative AI needs a premium plan",
    },
    {
      name: "Photopea",
      href: "https://www.photopea.com/",
      fit: "for editing in a browser without installing anything",
    },
    {
      name: "Krita",
      href: "https://krita.org/en/",
      fit: "for drawing and digital painting",
    },
  ],
  guideLink: "Compare free Photoshop alternatives",
  studies: [
    {
      kind: "images",
      id: "color-adjustments",
      heading: "How closely do the colors match?",
      body: "All three Mac apps kept the 12 layers in this Hubble photograph. Only two kept its colors. Photoshop reproduced the original exactly, and we could barely tell PhotoCraft’s version apart. Compositor turned the nebula yellow. Every pixel in its PNG had a blue value of zero.",
      images: [
        {
          label: "Photoshop",
          src: "/store-preview/samples/psd/ngc-original.webp",
          alt: "Green and gold clouds in the Bug Nebula, identical to the original in Photoshop",
        },
        {
          label: "PhotoCraft",
          src: "/store-preview/samples/psd/ngc-photocraft-import.webp",
          alt: "The same green shadows and gold highlights in PhotoCraft",
        },
        {
          label: "Compositor",
          src: "/store-preview/samples/psd/ngc-compositor-import.webp",
          alt: "The clouds and shadows turn yellow in Compositor",
        },
      ],
      credit: [
        ...creditParts([works.bugNebulaFiles]),
        " · ",
        {
          text: "See both color tests",
          href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#color-adjustments",
        },
      ],
    },
    {
      kind: "edit",
      id: "template-test",
      heading: "Can you keep editing a Photoshop template?",
      result:
        "A travel poster ought to be easy to reuse. Change the city, keep the design. When we changed Nice to Lyon in the Mac apps, Photoshop and PhotoCraft exported the full name. Compositor’s PNG stopped at LYO.",
      advice:
        "A missing font can change a layout in Photoshop, too. Here, Arial Bold was installed on the same Mac for all three apps. PhotoCraft’s PSD kept the name editable in Photoshop. Compositor 1.9.5 turned it into an image, missing letter and all.",
      original: {
        src: "/store-preview/samples/psd/riviera-nice.webp",
        alt: "Riviera travel poster with NICE above the date, below the hills and setting sun",
        download: "/store-preview/samples/psd/riviera-type.psd",
        action: "Download the editable poster (PSD)",
      },
      images: [
        {
          label: "Photoshop",
          src: "/store-preview/samples/psd/riviera-photoshop-label.webp",
          alt: "LYON centered above the date in Photoshop",
        },
        {
          label: "PhotoCraft",
          src: "/store-preview/samples/psd/riviera-photocraft-label.webp",
          alt: "All four letters of LYON above the date in PhotoCraft",
        },
        {
          label: "Compositor",
          src: "/store-preview/samples/psd/riviera-compositor-label.webp",
          alt: "Only LYO appears above the date in Compositor",
        },
      ],
      evidence: {
        label: "Compare the original type and exports",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#type-on-the-riviera-poster",
      },
      more: {
        heading: "Layers and Smart Objects",
        body: "If a client needs to swap a product shot next week, a Smart Object keeps the original artwork available inside the layout. In the two small sample files with Smart Objects, PhotoCraft kept them as Smart Objects. Compositor turned them into ordinary image layers. You can still move the pictures, but you lose the link to the originals.",
        label: "See the file results",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/psd-import/mac-apps/README.md#results",
      },
    },
    {
      kind: "images",
      id: "photocraft-cutouts",
      heading: "Which cutout keeps the fine feathers?",
      body: "Photoshop kept the wispy feathers around the owl’s face in one click. **PhotoCraft left much of the background in place.** Drawing a box around the owl helped but clipped fine feathers. Compositor removed nearly all the background, leaving a thin rim and a patch between the ear feathers. These are the Mac apps, PhotoCraft 0.24.6 and Compositor 2.1.1.",
      images: [
        {
          label: "Photoshop, one click",
          src: "/store-preview/guides/photocraft/photoshop-cutout.webp",
          alt: "An owl cut out cleanly in Photoshop, with its layer mask showing in the Properties panel",
          width: 2000,
          height: 1250,
        },
        {
          label: "PhotoCraft, one click",
          src: "/store-preview/guides/photocraft/photocraft-cutout.webp",
          alt: "The same owl in PhotoCraft after one click, with most of the background still attached",
          width: 2000,
          height: 1250,
        },
        {
          label: "PhotoCraft, with a box",
          src: "/store-preview/guides/photocraft/photocraft-cutout-box.webp",
          alt: "The owl in PhotoCraft after drawing a box around it, with background left behind the head and between the ears",
          width: 2000,
          height: 1250,
        },
        {
          label: "Compositor, Remove Background, Basic",
          src: "/store-preview/guides/compositor/cutout.webp",
          alt: "The same owl cut out in Compositor, with a patch of background left between the feathers of the left ear",
          width: 2000,
          height: 1250,
        },
      ],
      credit: [...creditParts([works.owl])],
    },
    {
      kind: "images",
      id: "compositor-removing-objects",
      heading: "How much work is left after removing a large object?",
      body: "**The hillside behind the bus gave away the edit** in both free apps. Compositor cut the hill off sharply and smudged the sky, while PhotoCraft repeated patches of rock and left an outline.\n\nPhotoshop’s desert looked mostly believable. All three Mac apps removed small bright stars cleanly against a soft background.",
      images: [
        {
          label: "Original",
          src: "/store-preview/guides/compositor/remove-before.webp",
          alt: "An abandoned bus in the desert, outlined with the Lasso in Compositor",
          width: 2000,
          height: 1250,
        },
        {
          label: "Photoshop",
          src: "/store-preview/guides/photocraft/photoshop-remove-after.webp",
          alt: "The bus replaced with desert ground in Photoshop",
          width: 2000,
          height: 1250,
        },
        {
          label: "Compositor",
          src: "/store-preview/guides/compositor/remove-after.webp",
          alt: "The bus replaced with desert ground in Compositor, with a hill cut off sharply and a pale, smudged patch of sky",
          width: 2000,
          height: 1250,
        },
        {
          label: "PhotoCraft",
          src: "/store-preview/guides/photocraft/photocraft-remove-after.webp",
          alt: "The bus covered with rough, repeated rock in PhotoCraft",
          width: 2000,
          height: 1250,
        },
      ],
      credit: [...creditParts([works.desertBus])],
    },
  ],
};
