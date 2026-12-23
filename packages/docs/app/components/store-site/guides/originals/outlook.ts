import type { OriginalGuide } from "../types";
// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const outlook: OriginalGuide = {
  slug: "outlook",
  name: "Microsoft Outlook",
  icon: "/store-preview/brands/outlook.png",
  slides: [
    {
      src: "/store-preview/interfaces/notesui-outlook.webp",
      alt: "Microsoft Outlook’s Message List settings with Focused and Other selected",
      caption:
        "Microsoft Outlook’s Message List settings show where to split incoming mail into Focused and Other. Picture by Microsoft.",
      source:
        "https://support.microsoft.com/en-us/outlook/media/email-settings-focused-updated.png",
      width: 1800,
      height: 414,
    },
  ],
  plans:
    "Outlook for Mac is free for personal use. Microsoft offers ad-free email for a fee. Microsoft 365 Personal includes Word and Excel and costs $9.99 a month or $99.99 a year in the US. Prices checked December 2026.",
  choices: [
    [
      "Thunderbird",
      "https://www.thunderbird.net/",
      "for free desktop mail with a longer track record",
    ],
    [
      "eM Client",
      "https://www.emclient.com/",
      "for mail and calendar with its own phone apps",
    ],
    [
      "Zoho Mail",
      "https://www.zoho.com/mail/",
      "for moving a small company’s mail off Microsoft",
    ],
  ],
  guideLink: "See free Outlook alternatives",
  studies: [],
};
