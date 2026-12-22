import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const onenoteAlternatives: AlternativesGuide = {
  slug: "onenote",
  lead: "OneNote is the notebook many of us started in and never left. It’s free, it lets you write anywhere on the page, and it’s on your phone, tablet and computer. The trouble begins when you want to leave. Years of notes sit in a format that few other apps can read.",
  overview:
    "NoteCraft opens OneNote notebooks and turns them into ordinary folders on your computer, in a layout you’ll recognize at once. AFFiNE is the more modern choice, with documents and whiteboards in one place. **NoteCraft is the way out for old notebooks. It’s also young enough that you should keep the originals.**",
  original: {
    intro:
      "OneNote is a free notebook with sections and pages, where you can type, draw or drop something anywhere.",
    unique:
      "In OneNote, **the page has no rules**. Click anywhere and start typing, or pick up a pen and draw over what’s there.",
    good: "OneNote is **free, and it goes where you go**. Handwriting, recordings, pictures and typed notes share a page, and other people can work in the same notebook.",
    bad: "OneNote is **hard to leave**. The web version exports whole notebooks, but only from personal accounts. For a work or school notebook, use OneNote for Windows, or on a Mac copy its sections into a personal notebook first. Glitches, crashes and sync trouble are what people complain about most, and about half of those reports are about the iPhone and iPad app.",
    slides: [
      {
        src: "/store-preview/guides/onenote/official-onenote.webp",
        alt: "OneNote for Mac with handwritten notes around a hummingbird diagram",
        caption:
          "OneNote, handwriting over a diagram. Used with permission from Microsoft.",
        source:
          "https://support.microsoft.com/en-us/onenote/media/on16-onenote2016-mac-screenshot.png",
      },
    ],
  },
  apps: {
    notecraft: {
      intro:
        "NoteCraft is a free notebook app that looks and works much like OneNote, with your notes in ordinary folders.",
      unique:
        "NoteCraft **opens OneNote notebooks and gives you back normal files**. Each page becomes a folder with its text and pictures inside, which you can open without NoteCraft.",
      good: "In NoteCraft, **you already know your way around**. The ribbon, colored sections, tags and pens are where a OneNote user would expect. There’s no account, and your notes sync through any folder you already sync, such as Dropbox or iCloud.",
      bad: "NoteCraft **isn’t finished**. Its makers call it an early version, not a ready product, and tell you to keep a backup. Two people can’t edit a page together, and there’s no iPhone or iPad app. On a Mac it doesn’t sense how hard you press with a pen. The browser version, which is also the edition in our Store, keeps nothing once you close the tab unless you export it first, so get the desktop app for real notes.",
      slides: [
        {
          src: "/store-preview/guides/onenote/page-notecraft.webp",
          alt: "NoteCraft with two Hokusai prints, typed notes and “hang higher” written in red pen on one page",
          caption: "NoteCraft, two prints on one page with a handwritten note.",
        },
        {
          src: "/store-preview/guides/onenote/anywhere-notecraft.webp",
          alt: "NoteCraft with a new text box in an empty part of a page of prints",
          caption: "NoteCraft, typing in an empty part of the page.",
        },
        {
          src: "/store-preview/guides/onenote/checklist-notecraft.webp",
          alt: "NoteCraft with a checklist, Hokusai’s Great Wave and a table of prints",
          caption: "NoteCraft, a checklist, a picture and a table.",
        },
        {
          src: "/store-preview/guides/onenote/search-notecraft.webp",
          alt: "NoteCraft with five search results for “mountain” beside a page",
          caption: "NoteCraft, searching every notebook for “mountain”.",
        },
      ],
    },
    affine: {
      intro:
        "AFFiNE is a free workspace where a page can turn into a whiteboard and back again.",
      unique:
        "AFFiNE gives you **OneNote’s freedom without giving up tidy documents**. Write a normal page, then switch to an endless board to draw and arrange around it.",
      good: "AFFiNE is **good-looking and quick to pick up**. Pens, sticky notes, tables and task boards are all included, and you don’t need an account.",
      bad: "AFFiNE **isn’t a notebook in OneNote’s sense**. It doesn’t divide a notebook into colored sections. Bringing in OneNote notebooks is experimental, and only AFFiNE’s desktop app offers it.",
      slides: [
        {
          src: "/store-preview/guides/onenote/board-affine.webp",
          alt: "AFFiNE with the exhibition plan laid out on its whiteboard",
          caption: "AFFiNE, a page on its whiteboard.",
        },
        {
          src: "/store-preview/guides/onenote/plan-affine.webp",
          alt: "AFFiNE with an exhibition plan titled Thirty-six Views of Mount Fuji and Hokusai’s Great Wave",
          caption: "AFFiNE, the exhibition plan with Hokusai’s Great Wave.",
        },
        {
          src: "/store-preview/guides/onenote/table-affine.webp",
          alt: "AFFiNE with a table of prints, their sizes, rooms and status",
          caption: "AFFiNE, the table of prints.",
        },
        {
          src: "/store-preview/guides/onenote/label-affine.webp",
          alt: "AFFiNE with Hokusai’s Red Fuji above its wall label",
          caption: "AFFiNE, a wall label under Red Fuji.",
        },
      ],
    },
  },
  outside: [
    {
      id: "affine",
      name: "AFFiNE",
      icon: "affine.png",
      href: "https://affine.pro",
      action: "Visit AFFiNE",
    },
  ],
};
