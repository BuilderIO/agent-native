import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const gmail: OriginalGuide = {
  slug: "gmail",
  name: "Gmail",
  icon: "/store-preview/brands/gmail.png",
  slides: [
    {
      src: "/store-preview/guides/gmail-alternatives/gmail-compose-by-google.webp",
      alt: "Google’s illustration of the Gmail compose window with a message being written",
      source: "https://workspace.google.com/products/gmail/",
    },
  ],
  plans:
    "Gmail is free with 15 GB of storage, shared with Google Drive and Google Photos. 100 GB costs $1.99 a month. For work, Google Workspace starts at $7 per person a month, billed yearly. US prices, checked December 2026.",
  choices: [
    {
      name: "Proton Mail",
      href: "https://proton.me/mail",
      fit: "for encrypted mail at a new address",
    },
    {
      name: "Fastmail",
      href: "https://www.fastmail.com/",
      fit: "for paid mail without ads",
    },
  ],
  guideLink: "See free Gmail alternatives",
  studies: [],
};
