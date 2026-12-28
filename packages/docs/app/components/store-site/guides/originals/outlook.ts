import { outlookPerformance } from "../outlook-performance";
import type { OriginalGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const outlook: OriginalGuide = {
  slug: "outlook",
  name: "Microsoft Outlook",
  icon: "/store-preview/brands/outlook.png",
  window: {
    src: "/store-preview/guides/outlook/northpier-inbox.png",
    width: 1311,
    height: 967,
    alt: "Outlook for Mac showing the Northpier Ferry inbox with a message about spring sailings open on the right.",
  },
  slides: [
    {
      src: "/store-preview/interfaces/notesui-outlook.webp",
      alt: "Microsoft Outlook’s Message List settings with Focused and Other selected",
      source:
        "https://support.microsoft.com/en-us/outlook/media/email-settings-focused-updated.png",
      width: 1800,
      height: 414,
    },
  ],
  plans:
    "Outlook for Mac is free for personal use. Microsoft offers ad-free email for a fee. Microsoft 365 Personal includes Word and Excel and costs $9.99 a month or $99.99 a year in the US. Prices checked December 2026.",
  choices: [
    {
      name: "eM Client",
      href: "https://www.emclient.com/",
      fit: "for mail and calendar with its own phone apps",
    },
    {
      name: "Zoho Mail",
      href: "https://www.zoho.com/mail/",
      fit: "for moving a small company’s mail off Microsoft",
    },
  ],
  guideLink: "See free Outlook alternatives",
  performance: outlookPerformance,
  studies: [],
};
