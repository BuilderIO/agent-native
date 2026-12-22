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
      alt: "The same sunset in Photoshop with the Curves properties open",
      caption:
        "Photoshop puts Curves in the same spot with a shorter graph, so more of the layer list stays in view.",
    },
    {
      src: "/store-preview/samples/riviera-photoshop.webp",
      alt: "Riviera poster with the same layers in Photoshop",
      caption:
        "Photoshop opens the same five layers. The title is an image in this file, so changing the wording means replacing the lettering.",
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
  performance: {
    summary:
      "Photoshop wrote the PNG in about half the time of either alternative. PhotoCraft came close to Photoshop when opening the large PSD, while Compositor 1.9.5 needed just over a second.",
    scope:
      "Graded on opening, saving and exporting a 340 MB PSD, plus blurring a separate 4K PNG, on one M4 Max. We haven’t timed saving or blur in Compositor.",
    method:
      "The grade covers opening, PNG export, saving a PSD and blur. Every editor needs all four, so Compositor isn’t graded until we time it on saving and blur. For each task we divide the editor’s median time by the fastest median. We combine those ratios with a geometric mean, and the score is 100 divided by that. Launch and layer shortcuts carry no weight. Each small chart compares speed within one task.",
    limits:
      "We tested on one M4 Max with warm caches. Compositor’s times are from version 1.9.5. The apps ran one after another, not in alternating rounds. That order, different zoom levels and low scratch space may have affected the results. PNG timing starts at the final Save confirmation, so it excludes earlier preparation. Photoshop showed a scratch space warning at every launch. The launch times include that delay and carry no weight in the grade.",
    evidence: "Test files and measurements",
    extraEvidence: "Layer shortcut tests",
    shortLabels: {
      "Open a 340 MB PSD": "Open PSD",
      "Write PNG after Save": "Write PNG",
      "Save a layered PSD": "Save PSD",
      "Repeat a 20 px Gaussian blur on a separate 4K PNG": "Blur",
    },
  },
  studies: [
    {
      kind: "images",
      id: "color-adjustments",
      heading: "How closely do the colors match?",
      body: "All three editors kept the 12 layers in this Hubble photograph. Only two kept its colors. Photoshop reproduced the original exactly, and we could barely tell PhotoCraft’s version apart. Compositor turned the nebula yellow. Every pixel in its PNG had a blue value of zero.",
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
        "A travel poster ought to be easy to reuse. Change the city, keep the design. When we changed Nice to Lyon on this poster, Photoshop and PhotoCraft exported the full name. Compositor’s PNG stopped at LYO.",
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
        body: "If a client needs to swap a product shot next week, a Smart Object keeps the original artwork available inside the layout. PhotoCraft preserved all 14 Smart Object placements in a 271-layer illustration we brought back to Photoshop. In a separate template, Compositor turned all 12 into ordinary image layers. You can still move the pictures, but you lose the link to the originals.",
        label: "See the layer comparison",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/visual/template-edits.md#opening-photocrafts-revision-in-photoshop",
      },
    },
  ],
};
