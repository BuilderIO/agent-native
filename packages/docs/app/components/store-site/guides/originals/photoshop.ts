import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const photoshop: OriginalGuide = {
  slug: "photoshop",
  name: "Photoshop",
  icon: "/store-preview/brands/photoshop.png",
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
      caption:
        "The title is an image in this file, so changing the wording means replacing the lettering.",
    },
  ],
  plans:
    "Adobe’s Photography plan includes Photoshop and Lightroom for $19.99 a month on an annual US plan, billed monthly. If you keep that plan for Lightroom, switching editors saves you nothing. Prices checked in December 2026.",
  choices: [
    [
      "Photopea",
      "https://www.photopea.com/",
      "for editing in a browser without installing anything",
    ],
    ["Krita", "https://krita.org/en/", "for drawing and digital painting"],
    [
      "GIMP",
      "https://www.gimp.org/",
      "for photo editing on Linux, macOS or Windows",
    ],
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
        {
          text: "Bug Nebula",
          href: "https://esahubble.org/projects/fits_liberator/ngc6302data/",
        },
        " · ",
        {
          text: "ESA",
          href: "https://www.esa.int/",
        },
        "/",
        {
          text: "NASA",
          href: "https://www.nasa.gov/",
        },
        " and Albert Zijlstra · ",
        {
          text: "CC BY 4.0",
          href: "https://creativecommons.org/licenses/by/4.0/",
        },
        " · Matching details from the unedited PSD. ",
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
        body: "If a client needs to swap a product shot next week, a Smart Object keeps the original artwork available inside the layout. PhotoCraft’s Mac app kept all 14 Smart Object placements when we hid a group in an illustration and reopened the PSD in Photoshop. In a different template, Compositor turned all 12 Smart Objects into ordinary image layers. You can still move the pictures, but you lose the link to the originals.",
        label: "See the layer comparison",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#opening-photocrafts-revision-in-photoshop",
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
      credit: [
        "Photo: ",
        {
          text: "Bubo bubo portrait",
          href: "https://commons.wikimedia.org/wiki/File:Bubo_bubo_portrait.jpg",
        },
        " by indygnome, ",
        {
          text: "CC BY 2.0",
          href: "https://creativecommons.org/licenses/by/2.0/",
        },
        ". Background removed.",
      ],
    },
    {
      kind: "images",
      id: "compositor-removing-objects",
      heading: "How much work is left after removing a large object?",
      body: "**Look at the hillside behind the bus.** Photoshop filled in the desert convincingly. Compositor cut the hill off sharply and smudged the sky. PhotoCraft repeated patches of rock and left an outline to clean up. Small bright stars against a soft background came out cleanly in all three Mac apps.",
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
      credit: [
        "Photo: ",
        {
          text: "Abandoned bus in San Pedro de Atacama",
          href: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg",
        },
        " by Pablo Garcia Saldaña, CC0, cropped and retouched.",
      ],
    },
  ],
};
