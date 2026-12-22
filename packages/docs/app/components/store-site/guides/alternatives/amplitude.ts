import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const amplitudeAlternatives: AlternativesGuide = {
  slug: "amplitude",
  lead: "Price is a common reason to look beyond Amplitude, so here’s a surprise: its free plan now covers more events than PostHog’s. That makes choosing between them more interesting. Is this about price, or about how you like to work?",
  original: {
    intro:
      "Amplitude is a product analytics service for teams that want to know what people do before they sign up, stay or leave.",
    unique:
      "**Amplitude’s free plan includes twice as many events and session replays as PostHog’s.** For a small product that can mean no bill at all.",
    good: "The free plan covers the core charts, session replay and feature flags, with no limit on teammates. You can ask questions in plain language. Startups that qualify get a year of Growth free.",
    bad: "**The free plan stops at 10 saved charts** and leaves out saved groups of users, alerts, custom formulas and customer support. Prices for Growth and Enterprise aren’t published, so you have to talk to sales.",
    slides: [
      {
        src: "/store-preview/guides/amplitude/chart-amplitude.webp",
        alt: "A bar chart of purchases by product category in Amplitude, using demo data.",
        caption:
          "One chart from Amplitude’s public demo, with made-up sales. It isn’t the full Amplitude window.",
        source:
          "https://app.amplitude.com/analytics/share/1117935ea5cd43948d81000491fc48f4",
      },
    ],
  },
  apps: {
    posthog: {
      intro:
        "PostHog is an open source toolkit for engineers that puts product analytics, session replay, feature flags and error tracking in one place.",
      unique:
        "**You can read PostHog’s source code, change it and run your own copy.** It also has a full error tracker beside its charts, session replays and feature flags.",
      good: "Prices are public, down to the event. The free allowance renews every month, and collection stops when you reach it unless you add a card. You can run a free version yourself if your data can’t leave your servers.",
      bad: "There’s a lot of it, and the menus show it. **Running your own copy is real work**. PostHog doesn’t support it and suggests its hosted service once you pass about 100,000 events a month. The free plan allows one project.",
      slides: [
        {
          src: "/store-preview/guides/amplitude/dashboard-posthog.webp",
          alt: "A PostHog dashboard for a made-up video service, with trends and a funnel.",
          caption:
            "PostHog fits trends and a funnel on one dashboard. The picture is PostHog’s own, from 2024, and HogFlix is its made-up demo company.",
          source: "https://posthog.com/docs/product-analytics/dashboards",
        },
      ],
    },
  },
};
