import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tldrawAlternatives: AlternativesGuide = {
  slug: "tldraw",
  lead: "tldraw and Excalidraw look like twins. Both are free, both open straight to a blank canvas, and both make a rough idea look friendly. So what would you gain by moving?",
  overview:
    "Mostly, freedom. **Excalidraw lets you draw with other people without anyone making an account**, and its code is open for any use. tldraw gives you separate pages for free, and signing in adds comments and a list of your boards.",
  original: {
    intro:
      "tldraw is a quick, polished whiteboard that’s also a toolkit for developers.",
    unique:
      "**One tldraw file can hold many pages.** Give each group or topic its own page, and flip between them.",
    good: "**tldraw’s controls stay out of your way.** Sign in for free and you also get comments, shared workspaces, and links that let people look without touching anything. A free desktop app works on files with no account at all.",
    bad: "**You have to sign in before you can share a board from tldraw’s website.** There are only a dozen colors to pick from. If you want tldraw inside your own product, you need a license.",
    slides: [
      {
        src: "/store-preview/guides/tldraw/board-tldraw.webp",
        alt: "A plan for late flights in tldraw, with three teams and arrows between their steps.",
        caption: "tldraw gives a plan for late flights neat, even lines.",
      },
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
  },
  apps: {
    excalidraw: {
      intro:
        "Excalidraw is a free whiteboard that makes every drawing look sketched by hand.",
      unique:
        "**Anyone can start a live Excalidraw session with one link and no account.** The drawing is encrypted on the way, so its makers say even their server can’t read it.",
      good: "**Excalidraw is truly open source, and people build on it.** You can pick any color, borrow from shared shape libraries, turn Mermaid text into shapes, or add mods.",
      bad: "**Free Excalidraw holds one drawing at a time.** It has no pages, and folders and comments need the paid Plus plan. The sketchy look can also seem too casual for a customer.",
      slides: [
        {
          src: "/store-preview/guides/tldraw/board-excalidraw.webp",
          alt: "The same plan for late flights in Excalidraw, with a sketched look.",
          caption: "Excalidraw makes the same plan look drawn in pencil.",
        },
        {
          src: "/store-preview/guides/tldraw/pen-excalidraw.webp",
          alt: "A red pen circle around one decision in Excalidraw.",
          caption: "Excalidraw’s pen circles the same question.",
        },
        {
          src: "/store-preview/guides/tldraw/together-excalidraw.webp",
          alt: "A second person’s cursor and yellow note on an Excalidraw board.",
          caption:
            "Leo adds a note to Maya’s board in Excalidraw, with no account.",
        },
        {
          src: "/store-preview/guides/tldraw/export-excalidraw.webp",
          alt: "Excalidraw’s window for saving a board as an image.",
          caption: "Excalidraw shows you the picture before you save it.",
        },
      ],
    },
  },
};
