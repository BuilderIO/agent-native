import { evidenceUrl } from "./store-photo-report-data";

export const templateSource = evidenceUrl.replace(
  "README.md",
  "fieldwork/visual/template-edits.md",
);

const samplePath = "/store-preview/samples/psd/";
// i18n-ignore: Poster captions describe the English edition’s type comparison.
export const originalPoster = {
  download: samplePath + "riviera-type.psd",
  action: "Download the editable poster (PSD)",

  file: samplePath + "riviera-nice.webp",
  alt: "Riviera travel poster with NICE above the date, below the hills and setting sun",
};
const posterEdits = [
  {
    file: samplePath + "riviera-photoshop-label.webp",
    label: "Photoshop",
    alt: "LYON centered above the date in Photoshop",
  },
  {
    file: samplePath + "riviera-photocraft-label.webp",
    label: "PhotoCraft",
    alt: "All four letters of LYON above the date in PhotoCraft",
  },
  {
    file: samplePath + "riviera-compositor-label.webp",
    label: "Compositor",
    alt: "Only LYO appears above the date in Compositor",
  },
] as const;

// i18n-ignore: These studies appear only in the English reviews, en-US comparison and their Markdown editions.
export const templateStudies = {
  photoshop: {
    question: "Can you keep editing a Photoshop template?",
    images: posterEdits,
    result:
      "A travel poster ought to be easy to reuse. Change the city, keep the design. When we changed Nice to Lyon on this poster, Photoshop and PhotoCraft exported the full name. Compositor’s PNG stopped at LYO.",
    advice:
      "A missing font can change a layout in Photoshop, too. Here, Arial Bold was installed on the same Mac for all three apps. PhotoCraft’s PSD kept the name editable in Photoshop. Compositor turned it into an image, missing letter and all.",
    source: "Compare the original type and exports",
    href: templateSource + "#type-on-the-riviera-poster",
  },
  photocraft: {
    question: "Could a teammate pick up the PSD in Photoshop?",
    images: [posterEdits[0], posterEdits[1]],
    result:
      "Yes. The city name on this poster stayed editable in Photoshop, with its font, size and letter spacing intact. Look closely at the Y in Lyon. PhotoCraft set the word about three pixels farther left than Photoshop did.",
    advice:
      "That small shift matters more on a business card than on a travel poster. Once Photoshop refreshed the type, the two versions matched pixel for pixel. For a print job, proof the final layout in the app that will produce it.",
    source: "See the typography comparison",
    href: templateSource + "#type-on-the-riviera-poster",
  },
  compositor: {
    question: "Text and fonts",
    images: [posterEdits[0], posterEdits[2]],
    result:
      "We changed NICE to LYON on this travel poster. Compositor stored the full name, but the canvas and export both read LYO. Even the original NICE came through as NIC.",
    advice:
      "Arial Bold was installed, and Photoshop showed all four letters on the same Mac. The discrepancy affected less than half a percent of the poster’s pixels, yet you couldn’t send this version to print.",
    source: "Compare the type layers and exports",
    href: templateSource + "#type-on-the-riviera-poster",
  },
} as const;

export const layerStudy = {
  title: "Layers and Smart Objects", // i18n-ignore: English editorial edition only.
  evidence: "See the layer comparison",
  href: templateSource + "#opening-photocrafts-revision-in-photoshop",
  photocraft:
    "A Smart Object lets a designer reuse the same artwork at different sizes without losing the original. In a 271-layer illustration, all 14 placements still pointed to the right artwork when we took the PSD back to Photoshop. The groups and vector masks survived too. That’s encouraging if you’re revising a layout around a photo someone else will replace later.",
  photoshop:
    "If a client needs to swap a product shot next week, a Smart Object keeps the original artwork available inside the layout. PhotoCraft preserved all 14 Smart Object placements in a 271-layer illustration we brought back to Photoshop. In a separate template, Compositor turned all 12 into ordinary image layers. You can still move the pictures, but you lose the link to the originals.",
};

export function templateMarkdown(editor: keyof typeof templateStudies) {
  const study = templateStudies[editor];
  return [
    "## " + study.question,
    study.result,
    study.advice,
    "[" + originalPoster.action + "](" + originalPoster.download + ")",
    "[" + study.source + "](" + study.href + ")",
    ...(editor === "compositor"
      ? []
      : [
          "### " + layerStudy.title,
          layerStudy[editor],
          "[" + layerStudy.evidence + "](" + layerStudy.href + ")",
        ]),
  ].join("\n\n");
}

const colorEdit = {
  credit: "Bug Nebula",
  contributor: "and Albert Zijlstra",
  edits: "Cropped, with one color adjustment hidden in both edits.",
  methods: "See both color tests",
  heading: "Color adjustments", // i18n-ignore: English editorial edition only.
  body: "Changing a single Hue/Saturation layer turns the gold clouds in this Hubble photograph turquoise. Both editors preserved all 12 layers. The two edits of the Bug Nebula differed by at most one shade per color channel. On a second photograph, the Omega Nebula, the gap reached six shades. Both were hard to spot by eye.",
  images: [
    [
      "Original",
      "ngc-original",
      "Gold and olive clouds around the bright core of the Bug Nebula",
    ],
    [
      "Photoshop",
      "ngc-photoshop",
      "The golden clouds shift to turquoise in Photoshop",
    ],
    ["PhotoCraft", "ngc-photocraft", "The same turquoise shift in PhotoCraft"],
  ],
  source: "https://esahubble.org/projects/fits_liberator/ngc6302data/",
  proof: templateSource + "#color-adjustments",
} as const;

const colorImports = [
  [
    "Photoshop",
    "ngc-original",
    "Green and gold clouds in the Bug Nebula, identical to the original in Photoshop",
  ],
  [
    "PhotoCraft",
    "ngc-photocraft-import",
    "The same green shadows and gold highlights in PhotoCraft",
  ],
  [
    "Compositor",
    "ngc-compositor-import",
    "The clouds and shadows turn yellow in Compositor",
  ],
] as const;

const colorImport = {
  ...colorEdit,
  heading: "How closely do the colors match?", // i18n-ignore: English editorial edition only.
  body: "All three editors kept the 12 layers in this Hubble photograph. Only two kept its colors. Photoshop reproduced the original exactly, and we could barely tell PhotoCraft’s version apart. Compositor turned the nebula yellow. Every pixel in its PNG had a blue value of zero.",
  edits: "Matching details from the unedited PSD.",
  images: colorImports,
};

export const colorStudies = {
  photocraft: colorEdit,
  photoshop: colorImport,
  compositor: {
    ...colorImport,
    heading: "Color adjustments", // i18n-ignore: English editorial edition only.
    body: "See the green shadows around the bright clouds? They turned mustard yellow in Compositor. All 12 layers were there, and we could still switch the color adjustment on and off. But the exported image had no blue at all. For color work, compare the image with the original before you start editing.",
    images: [colorImports[0], colorImports[2]],
  },
} as const;

export function colorMarkdown(editor: keyof typeof colorStudies) {
  const study = colorStudies[editor];
  return [
    "## " + study.heading,
    study.body,
    ...study.images.map(
      ([label, id]) => "[" + label + " detail](" + samplePath + id + ".webp)",
    ),
    "[Bug Nebula](" +
      study.source +
      ") · ESA/NASA " +
      study.contributor +
      " · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · " +
      study.edits,
    "[Hubble PSD and color measurements](" + study.proof + ")",
  ].join("\n\n");
}
