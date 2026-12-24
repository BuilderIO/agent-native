import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const amplitude: GuideData = {
  slug: "amplitude",
  grid: {
    apps: ["Amplitude", "PostHog"],
    rows: [
      {
        id: "event-charts",
        name: "Chart what people do",
        values: ["verified", "verified", "verified"],
        note: "Amplitude and PostHog chart how often an event happens over time and break it down by a property. Umami charts recorded events on the Events page and breaks custom properties down by value. Amplitude's free plan saves up to ten charts.",
        sources: [
          "https://amplitude.com/docs/analytics/charts/find-the-right-chart",
          "https://posthog.com/docs/product-analytics/trends/overview",
          "https://docs.umami.is/docs/track-events",
        ],
      },
      {
        id: "dashboards",
        name: "Dashboards",
        values: ["verified", "verified", "verified"],
        note: "Amplitude and PostHog keep several charts together on one page you can share with teammates. In Amplitude, public links for people without an account need a Startups, Growth or Enterprise plan. Umami boards keep several widgets together on one page and can be shared with the team or by public link.",
        sources: [
          "https://amplitude.com/docs/analytics/share-dashboards",
          "https://posthog.com/docs/product-analytics/dashboards",
          "https://docs.umami.is/docs/using-boards",
        ],
      },
      {
        id: "conversion-funnels",
        name: "Conversion funnels",
        values: ["verified", "verified"],
        note: "Match the step order and time window before comparing rates.",
        sources: [
          "https://amplitude.com/docs/analytics/charts/funnel-analysis/funnel-analysis-how-amplitude-computes-conversions",
          "https://posthog.com/docs/product-analytics/funnels",
        ],
      },
      {
        id: "retention-windows",
        name: "Retention",
        values: ["verified", "verified"],
        note: "Use the same starting event, return event and interval in both.",
        sources: [
          "https://amplitude.com/docs/analytics/product-analytics",
          "https://posthog.com/docs/product-analytics/retention",
        ],
      },
      {
        id: "user-paths",
        name: "User paths",
        values: ["verified", "partial"],
        note: "Amplitude calls this Journeys. PostHog’s free plan has basic paths. Choosing where a path ends, grouping similar pages or following more than five steps needs the paid plan.",
        sources: [
          "https://amplitude.com/docs/analytics/charts/journeys/journeys-understand-paths",
          "https://posthog.com/product-analytics/pricing",
        ],
      },
      {
        id: "behavioral-cohorts",
        name: "Behavioral cohorts",
        values: ["partial", "verified"],
        note: "Amplitude leaves saved behavioral cohorts out of its free plan.",
        sources: [
          "https://amplitude.com/pricing",
          "https://posthog.com/docs/data/cohorts",
        ],
      },
      {
        id: "session-replay",
        name: "Session replay",
        values: ["verified", "verified"],
        note: "Neither can replay a visit from before you turned recording on.",
        sources: [
          "https://amplitude.com/docs/session-replay",
          "https://posthog.com/docs/session-replay",
        ],
      },
      {
        id: "feature-flags",
        name: "Feature flags",
        values: ["verified", "verified"],
        note: "Both include them on the free plan.",
        sources: [
          "https://amplitude.com/pricing",
          "https://posthog.com/pricing",
        ],
      },
      {
        id: "error-tracking",
        name: "Error tracking",
        values: ["partial", "verified"],
        note: "Amplitude shows errors inside a recorded visit and in charts. PostHog has a separate error tracker, with 100,000 errors a month free.",
        sources: [
          "https://amplitude.com/docs/session-replay/inspect-replay-errors",
          "https://posthog.com/pricing",
        ],
      },
      {
        id: "replay-masking",
        name: "Hide private details in replays",
        values: ["verified", "verified"],
        note: "Check text and form fields separately before you record a form.",
        sources: [
          "https://amplitude.com/docs/session-replay/manage-privacy-settings-for-session-replay",
          "https://posthog.com/docs/session-replay/privacy",
        ],
      },
      {
        id: "self-hosting",
        name: "Run it on your own servers",
        values: ["missing", "partial"],
        note: "PostHog has a free version to run yourself, without support. It recommends its hosted service for most companies.",
        sources: [
          "https://amplitude.com/terms",
          "https://posthog.com/docs/self-host/open-source/disclaimer",
        ],
      },
      {
        id: "source-code",
        name: "Read the source code",
        values: ["missing", "verified"],
        note: "Amplitude’s service is closed, though its tracking code is public. Most of PostHog is MIT licensed, while its enterprise features have a separate paid license.",
        sources: [
          "https://amplitude.com/terms",
          "https://github.com/PostHog/posthog/blob/master/LICENSE",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Amplitude",
      love: "One team chose Amplitude for its **generous free plan** and stayed for its simple interface.",
      miss: "One person spent **days trying to get a useful chart** out of it.",
      quotes: [
        {
          text: "We got on for the generous free plan, stayed for the simple UX.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28371579",
        },
        {
          text: "Literally spent days on Amplitude trying to get out a useful chart instead of working on my product",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26159583",
        },
      ],
    },
    {
      name: "PostHog",
      love: "One person likes PostHog’s **generous free plan**. Another likes how well it answers questions about their data.",
      miss: "One person who uses PostHog in almost all their web products still finds it **too much for a small site**.",
      quotes: [
        {
          text: "I can ask it a product question, ask it to slice and dice data, etc and it does a really good job of sifting through my events",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48848707",
        },
        {
          text: "I'm a big fan of Posthog right now because they have both a generous free tier & a generous startup scholarship.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40275187",
        },
        {
          text: "I love PostHog (and using in almost all of our web assets/products) but it is overkill for most usage, especially small and personal projects/websites/apps.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40437019",
        },
      ],
    },
  ],
  questions: [
    [
      "Is PostHog really free?",
      "**Yes, up to 1 million events a month, with no card.** Without a card, collection stops at the limit and you aren’t charged.",
      "PostHog’s prices",
      "https://posthog.com/pricing",
    ],
    [
      "Which has the bigger free plan?",
      "**Amplitude, for events and session replays.** PostHog’s doesn’t list a limit on saved charts and includes a full error tracker.",
      "Amplitude’s plans",
      "https://amplitude.com/pricing",
    ],
    [
      "Can I import my Amplitude data into PostHog?",
      "**Yes, the events, up to a year at a time.** You need a paid PostHog plan to run the import, though the import itself is free. Charts, dashboards and cohorts have to be made again.",
      "Moving from Amplitude to PostHog",
      "https://posthog.com/docs/migrate/migrate-from-amplitude",
    ],
    [
      "Can I host PostHog myself?",
      "**Yes, for free, but without support.** PostHog recommends its hosted service for most companies.",
      "What to know before hosting PostHog",
      "https://posthog.com/docs/self-host/open-source/disclaimer",
    ],
    [
      "Can either one record private information?",
      "**Both can hide text and form fields in recordings.** Check those settings before you turn recording on.",
      "PostHog’s replay privacy settings",
      "https://posthog.com/docs/session-replay/privacy",
    ],
  ],
  takeaway:
    "**Stay with Amplitude** if product managers and marketers do most of the digging, if you fit in the free plan, or if your team already trusts its charts. Rebuilding that trust takes longer than moving the data.\n\n**Choose PostHog** if engineers will run it, if you want an error tracker beside your charts, or if you need the source code or your own servers. **Set a billing limit on the first day.**\n\n**If you’re leaving only because of price,** estimate both bills with last month’s event count first. The answer may surprise you.",
  method:
    "Features, limits and prices come from each company’s own documentation and pricing page. We haven’t loaded the same events into both apps.\n\nWe count Hacker News reports for PostHog. Support posts and bug reports don’t count toward a grade. The bill at 5 million events uses each company’s published rates.",
};
