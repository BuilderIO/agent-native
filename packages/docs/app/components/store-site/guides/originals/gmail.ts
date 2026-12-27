import { mailPerformance } from "../gmail-mail";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const gmail: OriginalGuide = {
  performance: mailPerformance,
  slug: "gmail",
  name: "Gmail",
  icon: "/store-preview/brands/gmail.png",
  window: {
    src: "/store-preview/guides/originals/gmail.jpg",
    alt: "An unsent Gmail draft with an agenda for a design workshop",
    width: 1320,
    height: 825,
  },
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
      fit: "for a new mailbox at a new address",
      compared:
        "If you want to keep using your Gmail address, Thunderbird and Agent-Native Mail open your existing inbox.",
      free: "The free plan has one address and allows 150 messages a day. Storage starts at 500 MB and can grow to 1 GB if you complete the Mail setup steps.",
      source: [
        "Proton’s plan details",
        "https://proton.me/support/proton-plans",
      ],
      checked: "December 2026",
      tested: false,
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
