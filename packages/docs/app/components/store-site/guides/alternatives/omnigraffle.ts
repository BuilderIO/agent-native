import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const omnigraffleAlternatives: AlternativesGuide = {
  slug: "omnigraffle",
  lead: "OmniGraffle has made Mac diagrams look good for decades. The Mac app costs $149.99 to buy, or $129.99 a year with Pro included, and it only runs on Apple devices. How much of it do you use?",
  overview:
    "OmniGraffle does two jobs: you can draw by hand with great control, and it can untangle a messy diagram for you. Excalidraw covers quick drawing by hand. Graphviz Online covers the untangling. **Neither one draws to scale**, so floor plans and precise templates still need something like OmniGraffle.",
  original: {
    intro:
      "OmniGraffle is a precise drawing app for diagrams, wireframes and plans on the Mac, iPhone and iPad.",
    unique:
      "OmniGraffle lets you **draw to scale**. Set the units, choose a scale, and plan a room or a whole building with real measurements.",
    good: "The Omni Group lists **guides, layers and connection points for lining everything up**. One file can hold many canvases, and you can reuse shapes that other people share for free. We haven’t used OmniGraffle ourselves, so this comes from its maker.",
    bad: "OmniGraffle **only runs on Apple devices**, and its maker lists no way for two people to edit at once. Visio files, SVG export, tables and presentations need the Pro version, which costs $249.99 once for the Mac or $129.99 a year on Mac, iPhone and iPad.",
    slides: [
      {
        src: "/store-preview/guides/omnigraffle-alternatives/process-omnigraffle.webp",
        alt: "A large, color-coded process diagram in OmniGraffle, with rulers along the edges",
        caption:
          "A large process diagram in OmniGraffle, lined up in columns. Maker’s own illustration, courtesy of the Omni Group.",
        source: "https://www.omnigroup.com/omnigraffle",
      },
      {
        src: "/store-preview/guides/omnigraffle-alternatives/wireframe-omnigraffle.webp",
        alt: "Three phone screens drawn in OmniGraffle, with a list of canvases and layers on the left",
        caption:
          "One OmniGraffle file can hold several canvases, each with its own layers. Maker’s own illustration, courtesy of the Omni Group.",
        source: "https://www.omnigroup.com/omnigraffle",
      },
      {
        src: "/store-preview/guides/omnigraffle-alternatives/inspector-omnigraffle.webp",
        alt: "OmniGraffle’s side panel with units, scale, grid and automatic layout settings beside a logo",
        caption:
          "OmniGraffle’s side panel sets the units, the scale and the automatic layout. Maker’s own illustration, courtesy of the Omni Group.",
        source: "https://www.omnigroup.com/omnigraffle",
      },
    ],
  },
  apps: {
    excalidraw: {
      intro:
        "Excalidraw is a free whiteboard that makes every drawing look sketched by hand.",
      unique:
        "With Excalidraw, **a shared drawing is one link away, on any computer**. Nobody needs an account or a Mac.",
      good: "In Excalidraw, **you move things by hand, as you do in OmniGraffle**. Arrows stay attached to their boxes. There’s so little to learn that a colleague can help the first time they see it.",
      bad: "Excalidraw **isn’t made for precision**. It has no real-world units or layers, and the lines look hand drawn. The free version holds one drawing at a time in your browser, and clearing the browser can erase it, so save each one as a file.",
      slides: [
        {
          src: "/store-preview/guides/omnigraffle-alternatives/board-excalidraw.webp",
          alt: "A late flight plan in Excalidraw, with colored rows for operations, crew and passengers",
          caption: "Excalidraw is comfortable for everyday flowcharts.",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/together-excalidraw.webp",
          alt: "The same plan in Excalidraw with a colleague’s named cursor beside a new sticky note",
          caption:
            "Two people on one Excalidraw drawing, with no account and no Mac needed.",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/style-excalidraw.webp",
          alt: "Excalidraw with one box selected and its color, line and font choices open on the left",
          caption:
            "Excalidraw shows its style choices when you select something.",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/export-excalidraw.webp",
          alt: "Excalidraw’s export window with PNG and SVG choices",
          caption:
            "Excalidraw saves SVG for free. OmniGraffle needs Pro for that.",
        },
      ],
    },
    graphviz: {
      intro:
        "Graphviz Online is a free page that turns a list of connections into a finished map.",
      unique:
        "In Graphviz Online, **one list gives you several pictures**. Pick a circle, a tree or a loose network from a menu and it redraws the whole map.",
      good: "Graphviz Online **untangles maps you’d never want to arrange by hand**. OmniGraffle’s automatic layout uses the same engine, so here you get that part for free, and your text opens in any other Graphviz tool. Save the result as PNG or SVG.",
      bad: "**You have to learn a small language, and you can’t drag anything.** The arrangement can surprise you, and fixing one corner takes patience. The page’s code last changed in March 2026, and it carries its own copy of the engine, so newer Graphviz versions don’t reach it by themselves.",
      slides: [
        {
          src: "/store-preview/guides/omnigraffle-alternatives/circle-graphviz.webp",
          alt: "Eighteen airports placed in a circle in Graphviz Online, with lines for the airline routes between them",
          caption:
            "Graphviz Online in a circle, which makes each city’s routes easier to follow. The routes come from Postgres Professional’s Airlines demo.",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/network-graphviz.webp",
          alt: "The same cities in Graphviz Online as a loose network, with linked cities close together",
          caption: "The same list in Graphviz Online as a network.",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/spread-graphviz.webp",
          alt: "The same cities in Graphviz Online, spaced out so that no two circles touch",
          caption:
            "Graphviz Online can also space things out so labels are easy to read.",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/flowchart-graphviz.webp",
          alt: "The late flight plan in Graphviz Online, with groups for operations, crew and passengers",
          caption:
            "Graphviz Online can draw a flowchart, though the lines take long detours.",
        },
      ],
    },
  },
};
