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
