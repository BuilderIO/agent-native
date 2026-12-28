import { cloudPerformance } from "../amplitude-cloud";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const amplitude: OriginalGuide = {
  slug: "amplitude",
  name: "Amplitude",
  icon: "/store-preview/brands/amplitude.png",
  window: {
    src: "/store-preview/guides/originals/amplitude.jpg",
    alt: "Amplitude’s funnel shows 53.3% of visitors reaching activation after signing up",
    width: 1392,
    height: 870,
  },
  slides: [],
  performance: {
    summary: cloudPerformance.summary,
    scope: cloudPerformance.scope,
    method: cloudPerformance.method,
    limits:
      "We timed self-hosted versions of PostHog and Umami on Linux. The Store connects to PostHog Cloud. We didn’t have an Amplitude account to test.",
    evidence: "How we timed it, and every run",
  },
  plans:
    "Amplitude is **free up to 2 million events a month**, with 10,000 session replays, 10 saved charts and no limit on teammates. Plus needs a card and keeps the first 2 million events free. At 5 million events a month it costs $281 a month, or $225 a month paid yearly. Growth and Enterprise are priced by quote. Prices checked in December 2026.",
  choices: [
    {
      name: "Mixpanel",
      href: "https://mixpanel.com/",
      fit: "for another hosted tool built around product questions",
    },
    {
      name: "Matomo",
      href: "https://matomo.org/",
      fit: "for website statistics on your own server",
    },
    {
      name: "Plausible",
      href: "https://plausible.io/",
      fit: "for simple website numbers without cookies",
    },
  ],
  guideLink: "Compare Amplitude alternatives",
  studies: [
    {
      kind: "images",
      id: "posthog-funnels",
      heading: "Why might a conversion disappear from a funnel?",
      body: "Suppose someone signs up on Friday and upgrades on Saturday. **A PostHog funnel ending Friday misses the upgrade.** Extend the date range to include Saturday before comparing totals with your Amplitude chart.",
      images: [
        {
          label: "Amplitude",
          src: "/store-preview/guides/posthog/funnel-amplitude.webp",
          alt: "Amplitude’s illustration of a conversion funnel from a welcome page to an upgrade.",
        },
      ],
    },
  ],
};
