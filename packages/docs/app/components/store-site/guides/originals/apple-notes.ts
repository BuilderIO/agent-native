import { appleNotesPerformance } from "../apple-notes-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const appleNotes: OriginalGuide = {
  slug: "apple-notes",
  name: "Apple Notes",
  icon: "/store-preview/brands/apple-notes.png",
  performance: appleNotesPerformance,
  plans:
    "Apple Notes is free with every Mac, iPhone and iPad. **Extra iCloud storage costs more.** Checked December 2026.",
  slides: [
    {
      src: "/store-preview/guides/apple-notes/notes-checklist-photo.webp",
      width: 2032,
      height: 1072,
      alt: "Apple Notes on a Mac showing a checklist with two items ticked above a lighthouse photo",
    },
    {
      src: "/store-preview/guides/apple-notes/notes-tags-photo.webp",
      width: 2032,
      height: 1072,
      alt: "Apple Notes with #coast and #packing selected and two matching notes, Friday at the shore and Saturday picnic",
    },
  ],
  guideLink: "See Apple Notes alternatives",
  studies: [],
  choices: [
    {
      name: "Obsidian",
      href: "https://obsidian.md/",
      fit: "for free notes kept as Markdown files on your device; it isn’t open source",
    },
    {
      name: "Joplin",
      href: "https://joplinapp.org/",
      fit: "for free, open-source notes you can sync between devices",
    },
    {
      name: "Google Keep",
      href: "https://workspace.google.com/products/keep/",
      fit: "for free quick notes and shared lists; it isn’t open source",
    },
  ],
};
