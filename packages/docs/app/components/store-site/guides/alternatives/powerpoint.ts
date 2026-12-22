import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const powerpointAlternatives: AlternativesGuide = {
  slug: "powerpoint",
  lead: "Most of us learned to present in PowerPoint, and most of the decks we get sent were made there. So the real question isn’t whether another app can make slides. It’s whether DeckCraft or Open Slide can take over the decks you already have, and whether your colleagues would notice.",
  original: {
    intro:
      "PowerPoint is the presentation app whose file format everyone else has to read, with the deepest set of slide tools of the three.",
    unique:
      "**It’s the one app your colleagues, clients and conference organizers already have**, so nothing changes on the way.",
    good: "It covers the whole job, from layouts and SmartArt to animations and presenter view on a second screen. Several people can work on one deck at the same time. The web version is free with a Microsoft account, and **that may be all an occasional presenter needs**.",
    bad: "The desktop app needs a subscription or a one-time purchase of Office. The web version is lighter than the desktop one, and **some people move back to desktop for serious work**.",
    slides: [
      {
        src: "/store-preview/guides/powerpoint/galaxy-powerpoint.webp",
        alt: "A galaxy slide from a NASA talk in PowerPoint for Mac, with the ribbon on top, thumbnails on the left and notes below.",
        caption:
          "PowerPoint keeps the ribbon on top, slide thumbnails on the left and your notes under the slide. Used with permission from Microsoft.",
      },
      {
        src: "/store-preview/guides/powerpoint/cover-powerpoint.webp",
        alt: "The cover of the NASA talk in PowerPoint for Mac.",
        caption:
          "PowerPoint shows the deck’s cover with its picture and speaker notes in place. Used with permission from Microsoft.",
      },
      {
        src: "/store-preview/guides/powerpoint/edit-powerpoint.webp",
        alt: "The title of the galaxy slide selected in PowerPoint for Mac, with its font shown in the ribbon.",
        caption:
          "PowerPoint shows the font and size of whatever you click in the ribbon above it. Used with permission from Microsoft.",
      },
      {
        src: "/store-preview/guides/powerpoint/sorter-powerpoint.webp",
        alt: "All 31 slides of the NASA deck as a grid in PowerPoint for Mac.",
        caption:
          "PowerPoint’s slide sorter puts the whole deck in one grid. Used with permission from Microsoft.",
      },
      {
        src: "/store-preview/guides/powerpoint/transitions-powerpoint.webp",
        alt: "The Transitions tab in PowerPoint for Mac with Fade chosen for the galaxy slide.",
        caption:
          "PowerPoint’s Transitions tab shows each effect as a small picture. Used with permission from Microsoft.",
      },
    ],
  },
  apps: {
    deckcraft: {
      intro:
        "DeckCraft is a free slide editor that opens PowerPoint files, looks like PowerPoint and saves back to the same format.",
      unique:
        "**Of the two alternatives here, DeckCraft is the one that opens the PowerPoint decks you already have**, with speaker notes, transitions and animations still in the file.",
      good: "Slides usually land where PowerPoint puts them. You get layouts, sections, a slide sorter, tables, charts, animations and comments, and you can export a PDF with notes or handouts. It runs without an account.",
      bad: "**DeckCraft is new.** It first came out in October 2026, and its makers still call it alpha and only about half ready for real work. It can’t open decks with macros, and two people can’t edit a deck together. Printing goes through a PDF, and presenter view opens as a window you drag to the right screen yourself.",
      slides: [
        {
          src: "/store-preview/guides/powerpoint/galaxy-deckcraft.webp",
          alt: "The same galaxy slide open in DeckCraft, with tabs across the top and thumbnails on the left.",
          caption:
            "DeckCraft opens the same PowerPoint file, with its slides and speaker notes in place.",
        },
        {
          src: "/store-preview/guides/powerpoint/cover-deckcraft.webp",
          alt: "The NASA cover slide in DeckCraft.",
          caption:
            "DeckCraft keeps the tabs, thumbnails and notes where PowerPoint users expect them.",
        },
        {
          src: "/store-preview/guides/powerpoint/edit-deckcraft.webp",
          alt: "A text box selected on a NASA slide in DeckCraft.",
          caption:
            "DeckCraft lets you click into a heading and change it in place.",
        },
        {
          src: "/store-preview/guides/powerpoint/sorter-deckcraft.webp",
          alt: "The NASA deck as a grid of thumbnails in DeckCraft.",
          caption:
            "DeckCraft’s slide sorter shows the whole deck, so you can drag slides into a new order.",
        },
        {
          src: "/store-preview/guides/powerpoint/transitions-deckcraft.webp",
          alt: "The Transitions tab in DeckCraft above a NASA slide.",
          caption:
            "DeckCraft keeps the transitions already in the file and lets you change them.",
        },
      ],
    },
    openslide: {
      intro:
        "Open Slide is a free slide maker where an AI agent writes each slide as code and you refine it in the browser.",
      unique:
        "You describe the deck, or click something and leave a comment, and **your own Claude Code or Codex makes the change**.",
      good: "You can still drag, resize and retype things directly. Presenter view is excellent, with the next slide, readable notes and a timer. A finished deck can be published as a website, or exported to PDF or PowerPoint.",
      bad: "**It can’t open a PowerPoint file.** An existing deck has to be rebuilt, and slides are always widescreen. Working with your agent takes a terminal install. The ready-made version in the Agent-Native Store skips that, but there you edit a starter deck by hand.",
      slides: [
        {
          src: "/store-preview/guides/powerpoint/cover-openslide.webp",
          alt: "The NASA cover slide open in Open Slide, with page thumbnails on the left and the Format panel on the right.",
          caption:
            "Open Slide keeps the pages, the slide and one formatting panel in view.",
        },
        {
          src: "/store-preview/guides/powerpoint/galaxy-openslide.webp",
          alt: "A galaxy slide with a white title in the Open Slide editor.",
          caption:
            "Open Slide shows each slide at full size while you retype or move things on it.",
        },
        {
          src: "/store-preview/guides/powerpoint/edit-openslide.webp",
          alt: "The galaxy slide in Open Slide with one word of the title selected and its font settings open.",
          caption:
            "Open Slide lets you click a word and retype or resize it. Installed from a terminal, it also takes comments for your agent.",
        },
        {
          src: "/store-preview/guides/powerpoint/overview-openslide.webp",
          alt: "All the slides of the NASA deck in a grid in Open Slide.",
          caption: "Open Slide’s overview shows the whole deck at once.",
        },
        {
          src: "/store-preview/guides/powerpoint/presenter-openslide.webp",
          alt: "Open Slide presenter view with the current slide, the next slide, notes and a timer.",
          caption:
            "Open Slide’s presenter view puts the next slide, your notes and a timer in front of you.",
        },
        {
          src: "/store-preview/guides/powerpoint/export-openslide.webp",
          alt: "The download menu in Open Slide with web page, PDF and PowerPoint choices.",
          caption: "Open Slide exports a web page, a PDF or a PowerPoint file.",
        },
      ],
    },
  },
};
