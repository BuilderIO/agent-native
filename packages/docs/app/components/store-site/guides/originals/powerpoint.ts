import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const powerpoint: OriginalGuide = {
  slug: "powerpoint",
  name: "Microsoft PowerPoint",
  icon: "/store-preview/brands/powerpoint.png",
  window: {
    src: "/store-preview/guides/powerpoint/galaxy-powerpoint.webp",
    width: 2000,
    height: 1250,
    alt: "A NASA slide open in Microsoft’s free web viewer for PowerPoint",
  },
  slides: [
    {
      src: "/store-preview/guides/powerpoint/galaxy-powerpoint.webp",
      alt: "A galaxy slide from a NASA talk in Microsoft’s free web viewer for PowerPoint.",
      caption:
        "The NASA slide in Microsoft’s free web viewer, which shows PowerPoint decks but can’t edit them. Used with permission from Microsoft.",
    },
    {
      src: "/store-preview/guides/powerpoint/cover-powerpoint.webp",
      alt: "The cover of the NASA talk in Microsoft’s free web viewer for PowerPoint.",
      caption:
        "The deck’s cover in Microsoft’s free web viewer. PowerPoint’s own editor adds the ribbon and slide list. Used with permission from Microsoft.",
    },
    {
      src: "/store-preview/guides/powerpoint/notes-powerpoint.webp",
      alt: "A NASA slide in Microsoft’s free web viewer for PowerPoint with speaker notes below it.",
      caption:
        "Microsoft’s free web viewer can show a PowerPoint deck’s speaker notes under the slide. Used with permission from Microsoft.",
    },
  ],
  plans:
    "PowerPoint is **free in a browser** with a Microsoft account. The desktop app comes with Microsoft 365 Personal at $9.99 a month or $99.99 a year, with a one-month free trial. You can also buy Office Home once, for one computer, at $179.99. Prices checked in December 2026.",
  choices: [
    [
      "LibreOffice Impress",
      "https://www.libreoffice.org/discover/impress/",
      "for a full free office suite that opens PowerPoint files",
    ],
    [
      "Google Slides",
      "https://workspace.google.com/products/slides/",
      "for editing together in a browser",
    ],
    [
      "Keynote",
      "https://www.apple.com/keynote/",
      "for polished talks on a Mac, iPhone or iPad",
    ],
  ],
  guideLink: "Compare PowerPoint alternatives",
  studies: [
    {
      kind: "images",
      id: "opening-powerpoint-decks",
      heading: "What happens to a PowerPoint deck in DeckCraft?",
      body: "Slides, pictures, tables and notes arrive in DeckCraft in the right order. **The two things to check are charts and fonts.** Charts keep their numbers but can lose custom fills and label styling. If a deck uses a font you don’t have, DeckCraft picks a stand-in and text can spill out of its box, so install the font first.",
      images: [
        {
          label: "PowerPoint, photo slide",
          src: "/store-preview/guides/powerpoint/nasa-powerpoint.webp",
          alt: "A NASA slide as PowerPoint for the web draws it",
        },
        {
          label: "DeckCraft, photo slide",
          src: "/store-preview/guides/powerpoint/nasa-deckcraft.webp",
          alt: "The same NASA slide as DeckCraft draws it, nearly identical",
        },
        {
          label: "PowerPoint, chart",
          src: "/store-preview/guides/powerpoint/chart-powerpoint.webp",
          alt: "A pie chart with soft patterned slices and bold labels in PowerPoint for the web",
        },
        {
          label: "DeckCraft, chart",
          src: "/store-preview/guides/powerpoint/chart-deckcraft.webp",
          alt: "The same pie chart in DeckCraft with solid slices and small gray labels",
        },
        {
          label: "PowerPoint, missing font",
          src: "/store-preview/guides/powerpoint/text-powerpoint.webp",
          alt: "A text slide in PowerPoint for the web",
        },
        {
          label: "DeckCraft, missing font",
          src: "/store-preview/guides/powerpoint/text-deckcraft.webp",
          alt: "The same text slide in DeckCraft, where lines wrap and run past the box",
        },
      ],
      credit: [
        {
          text: "“Expanding Our View”, NASA and STScI",
          href: "https://svs.gsfc.nasa.gov/14175",
        },
        " · Chart: ICS course, nesfit, GPL-3.0 · Text: Caliptra workshop, CHIPS Alliance, Apache-2.0 · Used with permission from Microsoft.",
      ],
    },
  ],
};
