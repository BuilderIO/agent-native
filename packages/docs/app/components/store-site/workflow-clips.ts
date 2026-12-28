export const cadcraftGroupCircles = {
  src: "/store-preview/mods/cadcraft-group-circles.mp4?v=c7aa99f172",
  width: 1280,
  height: 800,
  alone: {
    poster:
      "/store-preview/mods/cadcraft-group-circles-result.webp?v=9d096466aa",
    alt: "CADCraft groups 11 circles by their four diameters.",
  },
};

export const gridcraftUnpivot = {
  src: "/store-preview/mods/gridcraft-unpivot-columns.mp4?v=de4fc62eb5",
  width: 1280,
  height: 800,
  alone: {
    poster:
      "/store-preview/mods/gridcraft-unpivot-columns-result.webp?v=0980cb7496",
    alt: "GridCraft turns three monthly columns into nine rows on a new sheet and leaves the original intact.",
  },
};

export const solidcraftCheckBedFit = {
  src: "/store-preview/mods/solidcraft-check-bed-fit.mp4?v=c3e68ec271",
  width: 1280,
  height: 800,
  alone: {
    poster:
      "/store-preview/mods/solidcraft-check-bed-fit-result.webp?v=c4a35a6940",
    alt: "A plate with holes in SolidCraft. Check bed fit shows that the part fits the printer bed in all six positions. The clearance is changed to 25 mm, then the dialog closes.",
  },
};

export const univerQuickPivot = {
  src: "/store-preview/mods/univer-quick-pivot.mp4?v=49d4290e1a",
  width: 1280,
  height: 800,
  alone: {
    poster: "/store-preview/mods/univer-quick-pivot-result.webp?v=b6c944e0d7",
    alt: "Univer Sheets with a made-up warehouse supply table and the Quick pivot panel open. Switching to the Quick pivot tab shows case totals by warehouse and item, then Sheet1 comes back.",
  },
};

export const deckcraftFlagOverflow = {
  src: "/store-preview/mods/deckcraft-flag-overflow.mp4?v=be56bc0fe0",
  width: 1280,
  height: 800,
  alone: {
    poster:
      "/store-preview/mods/deckcraft-flag-overflow-result.webp?v=07b1a5afba",
    alt: "DeckCraft’s built-in Northern Lights deck in the Slide Sorter. Flag overflow lists one text box that is too tall, on slide 1. Clicking it opens the slide with that subtitle selected, its second line below the box. Then the slides come back.",
  },
};

export const lightcraftBlinkCompare = {
  src: "/store-preview/mods/lightcraft-blink-compare.mp4?v=59d6e8979c",
  width: 1280,
  height: 800,
  alone: {
    poster:
      "/store-preview/mods/lightcraft-blink-compare-result.webp?v=257cd1ed24",
    alt: "LightCraft showing the Matterhorn side by side in black and white and in color. Blink Compare alternates the two at full size in the same spot, then returns to side by side.",
  },
};

export const texturecraftBudgetMaps = {
  src: "/store-preview/mods/texturecraft-budget-maps.mp4?v=c9c480664f",
  width: 1280,
  height: 800,
  alone: {
    poster:
      "/store-preview/mods/texturecraft-budget-maps-result.webp?v=dd7de98d36",
    alt: "In TextureCraft, Budget maps lists how much memory the texture maps of a brick vase and its stand need. Choosing compressed formats without mip levels lowers the total from 29.33 MB to 7 MB. Then the window closes.",
  },
};

export const squooshBatch = {
  src: "/store-preview/mods/squoosh-batch-compression.mp4?v=56e3c84188",
  width: 1280,
  height: 800,
  alone: {
    poster:
      "/store-preview/mods/squoosh-batch-compression-result.webp?v=6313cb90b4",
    alt: "Squoosh landing page, three photos dropped in, batch sheet compressing them from 2.06 MB to 558 kB and holding on the results, then closing back to the landing page.",
  },
};

export const squooshLimit = {
  src: "/store-preview/mods/squoosh-limit-size.mp4?v=e5f7097063",
  width: 1280,
  height: 800,
  alone: {
    poster: "/store-preview/mods/squoosh-limit-size-result.webp?v=9ae4292812",
    alt: "In Squoosh, a photo of an old bus in the desert with a 200 KB limit drops to quality 10 and 193 kB, then returns to its earlier settings.",
  },
};

export const verticalTabs = {
  src: "/store-preview/mods/code-server-vertical-tabs.mp4?v=1a3735ecd8",
  width: 1280,
  height: 800,
  alone: {
    poster:
      "/store-preview/mods/code-server-vertical-tabs-result.webp?v=be5a12baf1",
    alt: "Five made-up TypeScript files open in VS Code (OSS). Typing .test in the Tabs sidebar narrows the list to cart.test.ts and tax.test.ts. With the filter cleared, clicking cart.test.ts opens that file, then the file explorer comes back.",
  },
};

/** Use the mod’s result frame for the same demonstration in a review. */
export function workflowImage({ alone, ...video }: typeof squooshBatch) {
  return {
    src: alone.poster,
    alt: alone.alt,
    width: video.width,
    height: video.height,
    clip: { ...video, ...alone },
  };
}
