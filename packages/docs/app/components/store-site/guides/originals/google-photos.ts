import { googlePhotosPerformance } from "../google-photos-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const googlePhotos: OriginalGuide = {
  slug: "google-photos",
  name: "Google Photos",
  icon: "/store-preview/brands/google-photos.png",
  window: {
    src: "/store-preview/guides/google-photos/phone-google-photos.webp",
    width: 568,
    height: 893,
    alt: "The Google Photos home screen on a phone, with memories above recent photos",
  },
  slides: [
    {
      src: "/store-preview/guides/google-photos/home-google-photos.webp",
      alt: "The Google Photos home screen on a phone, with memories above recent photos",
      source: "https://www.google.com/photos/about/",
      width: 1800,
      height: 993,
    },
    {
      src: "/store-preview/guides/google-photos/documents-google-photos.webp",
      alt: "The Documents page in Google Photos, with groups for receipts, notes and recipes",
      source: "https://www.google.com/photos/about/",
      width: 1168,
      height: 1000,
    },
  ],
  plans:
    "Google gives you **15 GB free**, shared with Gmail and Drive.\n\nIn the US, 100 GB costs $1.99 a month and 5 TB costs $19.99. Checked December 2026.",
  choices: [],
  guideLink: "Compare the free Google Photos alternative",
  performance: googlePhotosPerformance,
  studies: [
    {
      kind: "images",
      id: "immich-share-an-album",
      heading: "Can relatives add pictures without an account?",
      body: "Immich’s guide says you can let guests upload through a shared link. **Guest uploads start off, and everyone needs a way to reach your server.** You can give the link a password and an end date. The Agent-Native edition isn’t set up for other devices to connect, so relatives can’t use it that way.",
      images: [
        {
          label: "Immich",
          src: "/store-preview/guides/immich/shared-album-immich.webp",
          alt: "A shared Immich album with an arrow pointing to the Share button at the top",
          width: 1636,
          height: 1908,
        },
      ],
      credit: [
        { text: "Immich", href: "https://docs.immich.app/features/sharing" },
      ],
    },
  ],
};
