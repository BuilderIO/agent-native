import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tldraw: OriginalGuide = {
  slug: "tldraw",
  name: "tldraw",
  icon: "/store-preview/brands/tldraw.png",
  window: {
    src: "/store-preview/guides/tldraw/board-tldraw.webp",
    width: 2880,
    height: 1800,
    alt: "A plan for late flights in tldraw, with three teams and arrows between their steps",
  },
  slides: [
    {
      src: "/store-preview/guides/tldraw/pen-tldraw.webp",
      alt: "A red pen circle around one decision in tldraw.",
      caption: "tldraw’s pen circles the hard question.",
    },
    {
      src: "/store-preview/guides/tldraw/style-tldraw.webp",
      alt: "One selected box and the style panel in tldraw.",
      caption: "tldraw keeps color, fill and size in one small panel.",
    },
    {
      src: "/store-preview/guides/tldraw/export-tldraw.webp",
      alt: "tldraw’s menu for saving a board as an image.",
      caption: "tldraw saves the whole board as an image.",
    },
  ],
  plans:
    "tldraw’s whiteboard is **free**, on the web and as a desktop app. You need a free account to share boards from tldraw’s website. Developers who put tldraw in a live product need a license, with a free trial. Prices checked December 2026.",
  choices: [],
  guideLink: "Compare tldraw alternatives",
  studies: [
    {
      kind: "images",
      id: "drawing-by-hand",
      heading: "How different will my drawings look in Excalidraw?",
      body: "The look is the main difference. **tldraw draws neat, even lines, and Excalidraw looks like pencil on paper.** You can switch Excalidraw to cleaner lines and plain fonts. With a pen, tldraw’s line thickens as you press harder, and its fans praise it on drawing tablets. Excalidraw’s starts out even, and you can switch on pressure in the pen’s options. Excalidraw lets you use any color, where tldraw gives you twelve.",
      images: [
        {
          label: "tldraw",
          src: "/store-preview/guides/tldraw/pen-tldraw.webp",
          alt: "tldraw’s pen on a plan for late flights",
        },
        {
          label: "Excalidraw",
          src: "/store-preview/guides/tldraw/pen-excalidraw.webp",
          alt: "Excalidraw’s pen on the same plan",
        },
      ],
      credit: ["The plan for late flights is our own drawing."],
    },
    {
      kind: "images",
      id: "moving-a-board",
      heading: "Can I bring my tldraw boards with me?",
      body: "Only as pictures. **You’ll need to redraw any board you still want to edit.** Save it from tldraw as an SVG and drop that into Excalidraw. It looks right, and you can draw on top. Copy and paste brings only the words. Going the other way, Excalidraw’s boxes and arrows stay editable in tldraw. Finish old boards in tldraw and start the next one in Excalidraw.",
      images: [
        {
          label: "tldraw, the original",
          src: "/store-preview/guides/tldraw/board-tldraw.webp",
          alt: "A plan for late flights, still editable in tldraw",
        },
        {
          label: "Excalidraw, after the move",
          src: "/store-preview/guides/tldraw/from-tldraw-excalidraw.webp",
          alt: "The same tldraw plan in Excalidraw, now one flat picture",
        },
      ],
      credit: ["The plan for late flights is our own drawing."],
    },
  ],
};
