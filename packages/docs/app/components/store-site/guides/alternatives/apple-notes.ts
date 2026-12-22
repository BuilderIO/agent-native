import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const appleNotesAlternatives: AlternativesGuide = {
  slug: "apple-notes",
  lead: "Apple Notes is already on your Mac and your phone, it costs nothing, and it’s better than most people give it credit for. That makes it hard to replace. The usual reasons to try are practical ones: a Windows or Android device joins the family, you want your notes kept somewhere you control, or the app has started to crash.",
  overview:
    "Memos is a private stream of quick notes that you host yourself and open in any browser that can reach it. AFFiNE is for notes that keep growing into plans, documents and drawings. **If everyone you share with uses Apple devices, neither is as effortless as Apple Notes.**",
  original: {
    intro:
      "Apple Notes is the notes app that comes with every Mac, iPhone and iPad.",
    unique:
      "Apple Notes is **already there**. You can start a note without even opening the app, and search finds words in your handwriting and in photos of receipts.",
    good: "Apple Notes **does far more than it lets on**. It scans paper with an iPhone or iPad, takes handwriting, records and transcribes speech, locks private notes and lets you share a list with someone.",
    bad: "Apple Notes **belongs to Apple’s world**. There’s no app for Windows or Android, only a website. Apple’s guide describes exporting one note at a time. People also report crashes and, less often, missing notes.",
    slides: [
      {
        src: "/store-preview/guides/apple-notes/official-apple-notes.webp",
        alt: "Apple Notes on an iPad with a camping trip plan, its checklist and a photo, next to a list of notes, folders and tags",
        caption:
          "Apple Notes on an iPad, a shared trip plan beside its folders and tags. This is the maker’s own picture.",
        source: "https://apps.apple.com/us/app/notes/id1110145109",
      },
      {
        src: "/store-preview/guides/apple-notes/handwriting-apple-notes.webp",
        alt: "Apple Notes on an iPad with a handwritten page about cinnamon rolls, a drawing and a row of pens and colors",
        caption:
          "Apple Notes on an iPad, a handwritten page with its drawing tools. This is the maker’s own picture.",
        source: "https://apps.apple.com/us/app/notes/id1110145109",
      },
      {
        src: "/store-preview/guides/apple-notes/tags-apple-notes.webp",
        alt: "Apple Notes on an iPad with nine notes that match the tags food and travel, and one about Tokyo open",
        caption:
          "Apple Notes on an iPad, notes narrowed down by two tags. This is the maker’s own picture.",
        source: "https://apps.apple.com/us/app/notes/id1110145109",
      },
    ],
  },
  apps: {
    memos: {
      intro:
        "Memos is a free, private place for quick notes that reads like a feed only you can see.",
      unique:
        "In Memos, **you never decide where a note goes**. Write it, save it, and it joins the stream. Tags and a calendar bring it back later.",
      good: "With Memos, **your notes live on a machine you choose**, and any device that can reach it opens them in a browser. Checklists, tables and pictures all look good. When you want out, one button in Memos saves every note and picture together.",
      bad: "**Someone has to run Memos, and that’s you.** That means setting it up, updating it and making backups. Notes are meant to be short. The standard limit is about 8,000 characters until you raise it in the settings.",
      slides: [
        {
          src: "/store-preview/guides/apple-notes/notes-memos.webp",
          alt: "Memos with exhibition notes, Hokusai’s Great Wave and a checklist in its stream",
          caption: "Memos, exhibition notes with a checklist.",
        },
        {
          src: "/store-preview/guides/apple-notes/pictures-memos.webp",
          alt: "Memos with every attached picture shown together",
          caption: "Memos, every picture in one place.",
        },
        {
          src: "/store-preview/guides/apple-notes/list-memos.webp",
          alt: "Memos with a wall label and a table of prints",
          caption: "Memos, a wall label and a table.",
        },
        {
          src: "/store-preview/guides/apple-notes/search-memos.webp",
          alt: "Memos showing search results with the word highlighted",
          caption: "Memos, a search with the word highlighted.",
        },
      ],
    },
    affine: {
      intro:
        "AFFiNE is a free workspace where a page can turn into a whiteboard and back again.",
      unique:
        "In AFFiNE, **a note can grow without moving house**. Start with a line of text, add a table or a task board, then spread it all out on a whiteboard.",
      good: "AFFiNE **works on Windows, Linux and Android as well as Apple devices**, and you can try it in a browser without an account. It opens Markdown, one of the two formats Apple Notes can export.",
      bad: "AFFiNE is **more app than a shopping list needs**. Your notes stay on one device until you sign in and turn on sync. The free plan holds 10 GB, syncs three devices and takes files up to 10 MB. More costs $6.75 a month, paid yearly.",
      slides: [
        {
          src: "/store-preview/guides/apple-notes/plan-affine.webp",
          alt: "AFFiNE with an exhibition plan titled Thirty-six Views of Mount Fuji and Hokusai’s Great Wave",
          caption: "AFFiNE, an exhibition plan with Hokusai’s Great Wave.",
        },
        {
          src: "/store-preview/guides/apple-notes/label-affine.webp",
          alt: "AFFiNE with Hokusai’s Red Fuji above its wall label",
          caption: "AFFiNE, a wall label under Red Fuji.",
        },
        {
          src: "/store-preview/guides/apple-notes/board-affine.webp",
          alt: "AFFiNE with the exhibition plan laid out on its whiteboard",
          caption: "AFFiNE, the same page on a whiteboard.",
        },
        {
          src: "/store-preview/guides/apple-notes/docs-affine.webp",
          alt: "AFFiNE’s list of all documents",
          caption: "AFFiNE, all documents.",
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
