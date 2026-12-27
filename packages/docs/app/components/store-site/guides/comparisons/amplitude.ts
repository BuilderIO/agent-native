import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const amplitude: GuideData = {
  slug: "amplitude",
  gridIntro:
    "All three cover event charts, dashboards, conversion funnels and session replays with privacy masking. **PostHog matches Amplitude most closely**, adding built-in feature flags and a separate error tracker.\n\nUmami includes funnels, error issues and replays for free on your own server, though it leaves out feature flags and only tracks daily retention after a first visit.",
  grid: {
    apps: ["Amplitude", "PostHog", "Umami"],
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
        id: "user-activity",
        name: "Look up one person’s activity",
        values: ["verified", "verified", "verified"],
        note: "All three open one person and list their events. Amplitude groups them by session, newest first. PostHog also lets you search and filter them.",
        sources: [
          "https://amplitude.com/docs/analytics/user-data-lookup",
          "https://github.com/PostHog/posthog.com/blob/9bd16eba5da7ec64812c5ddefbab5299a548cf25/contents/docs/data/persons.mdx#L115",
          "https://docs.umami.is/docs/sessions",
        ],
      },
      {
        id: "conversion-funnels",
        name: "Conversion funnels",
        values: ["verified", "verified", "verified"],
        note: "Match the step order and time window before comparing rates. Umami counts a conversion only when the steps happen in order.",
        sources: [
          "https://amplitude.com/docs/analytics/charts/funnel-analysis/funnel-analysis-how-amplitude-computes-conversions",
          "https://posthog.com/docs/product-analytics/funnels",
          "https://docs.umami.is/docs/funnel",
        ],
      },
      {
        id: "retention-windows",
        name: "Retention",
        values: ["verified", "verified", "partial"],
        note: "For a comparison that includes Umami, measure daily returns after a first visit. Umami doesn’t let you choose the starting event or a weekly period.",
        sources: [
          "https://amplitude.com/docs/analytics/product-analytics",
          "https://posthog.com/docs/product-analytics/retention",
          "https://docs.umami.is/docs/retention",
        ],
      },
      {
        id: "export-data",
        name: "Export chart data",
        values: ["verified", "verified", "partial"],
        note: "Amplitude and PostHog export a chart’s numbers as a CSV file. Umami lets you download a breakdown report or an expanded metrics table as a CSV.",
        sources: [
          "https://amplitude.com/docs/analytics/charts/review-chart-data",
          "https://posthog.com/docs/getting-started/data-import-export",
          "https://github.com/umami-software/umami/blob/v3.5.1/src/components/metrics/MetricsExpandedTable.tsx#L27-L69",
        ],
      },
      {
        id: "user-paths",
        name: "User paths",
        values: ["verified", "partial", "partial"],
        note: "Amplitude calls this Journeys. PostHog’s free plan has basic paths. Advanced path features, such as grouping similar pages, need the paid plan. Umami shows the top journeys in 3 to 7 steps you choose first.",
        sources: [
          "https://amplitude.com/docs/analytics/charts/journeys/journeys-understand-paths",
          "https://posthog.com/product-analytics/pricing",
          "https://docs.umami.is/docs/journey",
        ],
      },
      {
        id: "behavioral-cohorts",
        name: "Behavioral cohorts",
        values: ["partial", "verified", "partial"],
        note: "Amplitude leaves saved behavioral cohorts out of its free plan. Umami lets you save a group who visited a URL or triggered an event in a date range, including on your own server. That is narrower than PostHog’s saved cohorts, which can build a group from several actions.",
        sources: [
          "https://amplitude.com/pricing",
          "https://posthog.com/docs/data/cohorts",
          "https://docs.umami.is/docs/cohorts",
        ],
      },
      {
        id: "session-replay",
        name: "Session replay",
        values: ["verified", "verified", "verified"],
        note: "No app here can replay a visit from before you turned recording on. Umami records session replays, including on your own server.",
        sources: [
          "https://amplitude.com/docs/session-replay",
          "https://posthog.com/docs/session-replay",
          "https://docs.umami.is/docs/replays",
        ],
      },
      {
        id: "feature-flags",
        name: "Feature flags",
        values: ["verified", "verified", "missing"],
        note: "Amplitude and PostHog include feature flags on their free plans. Umami has no feature flags, so a separate tool covers them if you need them.",
        sources: [
          "https://amplitude.com/pricing",
          "https://posthog.com/pricing",
          "https://umami.is/pricing",
        ],
      },
      {
        id: "error-tracking",
        name: "Error tracking",
        values: ["partial", "verified", "verified"],
        note: "Amplitude shows errors inside a recorded visit and in charts. PostHog has a separate error tracker, with 100,000 errors a month free. Umami groups errors into issues you can mark resolved or ignored, once you turn on error collection.",
        sources: [
          "https://amplitude.com/docs/session-replay/inspect-replay-errors",
          "https://posthog.com/pricing",
          "https://github.com/umami-software/umami/blob/v3.5.1/src/app/(main)/websites/%5BwebsiteId%5D/errors/ErrorsPage.tsx",
        ],
      },
      {
        id: "replay-masking",
        name: "Hide private details in replays",
        values: ["verified", "verified", "verified"],
        note: "Check text and form fields separately before you record a form. Umami masks all form fields by default, and its strict level masks all page text too.",
        sources: [
          "https://amplitude.com/docs/session-replay/manage-privacy-settings-for-session-replay",
          "https://posthog.com/docs/session-replay/privacy",
          "https://docs.umami.is/docs/replays",
        ],
      },
      {
        id: "self-hosting",
        name: "Run it on your own servers",
        values: ["missing", "partial", "verified"],
        note: "PostHog has a free version to run yourself, without support. It recommends its hosted service for most companies. Umami is free to run yourself, and its makers say the hosted and self-hosted versions share the same analytics features.",
        sources: [
          "https://amplitude.com/terms",
          "https://posthog.com/docs/self-host/open-source/disclaimer",
          "https://docs.umami.is/docs/cloud",
        ],
      },
      {
        id: "source-code",
        name: "Read the source code",
        values: ["missing", "verified", "verified"],
        note: "Amplitude’s service is closed, though its tracking code is public. Most of PostHog is MIT licensed, while its enterprise features have a separate paid license. Umami’s whole platform is MIT licensed.",
        sources: [
          "https://amplitude.com/terms",
          "https://github.com/PostHog/posthog/blob/master/LICENSE",
          "https://github.com/umami-software/umami/blob/v3.5.1/LICENSE",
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
          emphasis: "generous free plan, stayed for the simple UX",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28371579",
        },
        {
          text: "Literally spent days on Amplitude trying to get out a useful chart instead of working on my product",
          emphasis: "Literally spent days on Amplitude",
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
          emphasis: "it does a really good job",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48848707",
        },
        {
          text: "I'm a big fan of Posthog right now because they have both a generous free tier & a generous startup scholarship.",
          emphasis: "I'm a big fan of Posthog right now",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=40275187",
        },
        {
          text: "I love PostHog (and using in almost all of our web assets/products) but it is overkill for most usage, especially small and personal projects/websites/apps.",
          emphasis: "but it is overkill for most usage",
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
      "Which has the bigger free hosted plan, Amplitude or PostHog?",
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
      "Can I run Umami on my own server for free?",
      "**Yes, with the same analytics features.** Umami’s makers say self-hosting is always free, and funnels, journeys, retention, cohorts and replays are included in the self-hosted version.",
      "Umami’s cloud and self-hosted comparison",
      "https://docs.umami.is/docs/cloud",
    ],
    [
      "Can I host PostHog myself?",
      "**Yes, for free, but without support.** PostHog recommends its hosted service for most companies.",
      "What to know before hosting PostHog",
      "https://posthog.com/docs/self-host/open-source/disclaimer",
    ],
    [
      "Can PostHog and Umami hide private information in recordings?",
      "**Yes, both can hide text and form fields.** Check those settings before you turn recording on. Amplitude has privacy settings for recordings too.",
      "PostHog’s replay privacy settings",
      "https://posthog.com/docs/session-replay/privacy",
    ],
  ],
  takeaway:
    "**Stay with Amplitude** if product managers and marketers do most of the digging, if you fit in the free plan, or if your team already trusts its charts. Rebuilding that trust takes longer than moving the data.\n\n**Choose PostHog** if engineers will run it, or if you want an error tracker and feature flags beside your charts. Its cohorts and retention charts are more flexible than Umami’s.\n\n**Choose Umami** if you want a lighter tool on your own server with funnels, error issues and replays and no event bill. Pair it with a separate tool if you need feature flags or weekly retention.\n\n**If you’re leaving only because of price**, estimate Amplitude’s and PostHog’s bills with last month’s event count first. The answer may surprise you.",
  method:
    "Features, limits and prices come from each company’s own documentation and pricing page. For bringing history over, we made 10 events in Amplitude’s Export API format and tried them on Linux on December 26, 2026. PostHog’s parser converted all 10 and kept their times and properties. Its separate grade covers only that conversion and doesn’t affect the rankings. We didn’t run a PostHog server to check storage. Umami has no way to import Amplitude events.\n\nWe timed self-hosted PostHog (build 91bf421c) and Umami 3.5.1 with 78,750 made-up page views. Both ran locally with Chromium 156 on one Linux machine with 16 virtual CPU cores and 61 GiB of memory. We took the median of three rounds for each task. These times don’t measure the cloud services.\n\nOpening a report again took 1.0 s in PostHog and 0.6 s in Umami for a 90-day table of page views. For a three-step signup funnel, it took 1.1 s in PostHog and 89.7 s in Umami. PostHog showed results it had saved minutes earlier, while Umami calculated each report again.\n\nCalculating it fresh took 205 ms in PostHog and 624 ms in Umami for the table, and 278 ms in PostHog and 89.8 s in Umami for the funnel. The clock started when we clicked Refresh in an open PostHog report or opened the report in Umami, so only Umami’s times include loading the page. Umami rounds the funnel counts on screen. We checked the exact counts in its report response. With 315,000 page views, Umami’s funnel was still running after five minutes.\n\nNarrowing the table to 30 days took 0.45 s in PostHog and 0.21 s in Umami. Both times were under one second, leaving only two of the three tasks we need for a speed grade.\n\nMost of PostHog’s user feedback comes from Hacker News. Support posts and bug reports don’t count toward a grade. The bill at 5 million events uses Amplitude’s and PostHog’s published rates. Umami’s rows come from its own documentation, pricing page and code at version 3.5.1. For Umami’s pictures, we ran version 3.5.1 ourselves and filled it with made-up visits. We haven’t tried its error collection or recordings. PostHog’s pictures show a December 2026 build that we ran on our own server on December 23, 2026, with the demo data it comes with. The guide describes PostHog Cloud, which our Store’s version connects to.",
};
