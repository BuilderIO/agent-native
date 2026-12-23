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
      caption:
        "Writing a message in Gmail. This is Google’s own illustration, not a screenshot.",
      source: "https://workspace.google.com/products/gmail/",
    },
  ],
  plans:
    "Gmail is free with 15 GB of storage, shared with Google Drive and Google Photos. 100 GB costs $1.99 a month. For work, Google Workspace starts at $7 per person a month, billed yearly. US prices, checked December 2026.",
  choices: [
    [
      "Proton Mail",
      "https://proton.me/mail",
      "for encrypted mail at a new address",
    ],
    ["Fastmail", "https://www.fastmail.com/", "for paid mail without ads"],
    [
      "Thunderbird",
      "https://www.thunderbird.net/",
      "for several accounts together in a desktop app",
    ],
  ],
  guideLink: "See free Gmail alternatives",
  studies: [],
};
