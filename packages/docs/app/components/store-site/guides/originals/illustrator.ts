import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const illustrator: OriginalGuide = {
  slug: "illustrator",
  name: "Adobe Illustrator",
  icon: "/store-preview/brands/illustrator.png",
  window: {
    src: "/store-preview/guides/illustrator/denali-map-window-illustrator.webp",
    width: 2200,
    height: 1375,
    alt: "National Park Service map of the Denali visitor area open in Adobe Illustrator",
  },
  slides: [
    {
      src: "/store-preview/guides/illustrator/denali-map-window-illustrator.webp",
      alt: "National Park Service map of the Denali visitor area open in Adobe Illustrator",
      caption:
        "This is the original park map in Illustrator. **Tools sit on the left and properties on the right.**",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/layers-illustrator.webp",
      alt: "The Denali map in Illustrator with its list of 24 layers open",
      caption:
        "Illustrator lists the map's 24 layers by name, **so you can hide the trails or lock the rivers**.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/curves-illustrator.webp",
      alt: "A river selected in Illustrator with hundreds of points along its banks",
      caption:
        "Click the river in Illustrator and **every point along its banks is there to move**.",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
    {
      src: "/store-preview/guides/illustrator/inks-illustrator.webp",
      alt: "Illustrator's Separations Preview beside the Denali map",
      caption:
        "Illustrator's Separations Preview lists each ink. **Turn one off to check what the others will print.**",
      width: 2200,
      height: 1375,
      credit: {
        text: "Map: U.S. National Park Service",
        href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
      },
    },
  ],
  plans:
    "Illustrator costs $22.99 a month on a yearly plan in the US, with a 7-day free trial. Checked December 2026.",
  choices: [
    [
      "Inkscape",
      "https://inkscape.org/",
      "for a long-established free drawing program with its own way of working",
    ],
  ],
  guideLink: "Compare all the free Illustrator alternatives",
  studies: [
    {
      kind: "images",
      id: "denali-map",
      heading: "The same Illustrator map, opened in VectorCraft",
      body: "About 1% of the picture changed when VectorCraft opened this map. Most of that is lettering that moved slightly. **Look near the bottom for the label that runs into its road sign.** We made the VectorCraft copy with its command-line tool.",
      images: [
        {
          label: "Original",
          src: "/store-preview/guides/illustrator/denali-map-original.webp",
          alt: "The National Park Service’s own PDF of the Denali map",
          width: 3200,
          height: 2295,
        },
        {
          label: "VectorCraft",
          src: "/store-preview/guides/illustrator/denali-map-vectorcraft.webp",
          alt: "The same map exported from VectorCraft",
          width: 3200,
          height: 2294,
        },
        {
          label: "What changed",
          src: "/store-preview/guides/illustrator/denali-map-difference.webp",
          alt: "The differences between the two maps marked in red",
          width: 3200,
          height: 2295,
        },
      ],
      credit: [
        "Map: ",
        {
          text: "U.S. National Park Service",
          href: "https://www.nps.gov/subjects/hfc/npmaps.htm",
        },
        ", public domain.",
      ],
    },
  ],
};
