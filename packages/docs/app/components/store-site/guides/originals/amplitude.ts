import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const amplitude: OriginalGuide = {
  slug: "amplitude",
  name: "Amplitude",
  icon: "/store-preview/brands/amplitude.png",
  slides: [
    {
      src: "/store-preview/guides/amplitude/home-amplitude.webp",
      alt: "Amplitude’s home screen with a large question box, shortcuts for creating charts and a dashboard showing active and new users",
      caption:
        "The dashboard version of Amplitude’s home screen, with sample numbers. Picture by Amplitude.",
      source: "https://amplitude.com/blog/ai-chat-box-tests",
      width: 2400,
      height: 1303,
    },
    {
      src: "/store-preview/guides/amplitude/chart-amplitude.webp",
      alt: "A bar chart of purchases by product category in Amplitude, using demo data.",
      caption:
        "One chart from Amplitude’s public demo, with made-up sales. It isn’t the full Amplitude window.",
      source:
        "https://app.amplitude.com/analytics/share/1117935ea5cd43948d81000491fc48f4",
    },
  ],
  plans:
    "Amplitude is **free up to 2 million events a month**, with 10,000 session replays, 10 saved charts and no limit on teammates. Plus needs a card and keeps the first 2 million events free. At 5 million events a month it costs $281 a month, or $225 a month paid yearly. Growth and Enterprise are priced by quote. Prices checked in December 2026.",
  choices: [
    [
      "Mixpanel",
      "https://mixpanel.com/",
      "for another hosted tool built around product questions",
    ],
    [
      "Matomo",
      "https://matomo.org/",
      "for website statistics on your own server",
    ],
    [
      "Plausible",
      "https://plausible.io/",
      "for simple website numbers without cookies",
    ],
  ],
  guideLink: "Compare Amplitude alternatives",
  studies: [],
};
