import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const amplitude: GuideData = {
  slug: "amplitude",
  grid: {
    apps: ["Amplitude", "PostHog"],
    rows: [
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
        id: "source-code",
        name: "Read the source code",
        values: ["missing", "verified"],
        note: "Amplitude’s service is closed, though its tracking code is public. Most of PostHog is MIT licensed.",
        sources: [
          "https://amplitude.com/terms",
          "https://github.com/PostHog/posthog/blob/master/LICENSE",
        ],
      },
      {
        id: "self-hosting",
        name: "Run it on your own servers",
        values: ["missing", "partial"],
        note: "PostHog has a free version to run yourself, without support. It suggests moving to its hosted service above about 100,000 events a month.",
        sources: [
          "https://amplitude.com/terms",
          "https://github.com/PostHog/posthog#readme",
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
        id: "feature-flags",
        name: "Feature flags",
        values: ["verified", "verified"],
        note: "Both include them on the free plan.",
        sources: [
          "https://amplitude.com/pricing",
          "https://posthog.com/pricing",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Amplitude",
      love: "People like **exploring questions in Amplitude**, its generous free plan and how easily a whole team can use it.",
      miss: "People miss **clear prices for the bigger plans**, lower bills as they grow and quicker routes to a useful chart.",
      quotes: [
        {
          text: "And I prefer analytics uis that support exploration and not just dashboards. That’s why I prefer to work with Amplitude.",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/timodechau.bsky.social/post/3lfb4qfnmn223",
        },
        {
          text: "We got on for the generous free plan, stayed for the simple UX.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28371579",
        },
        {
          text: 'Amplitude & Mixpanel lean a bit more into the "contact us" flow aimed at enterprise orgs.',
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=43477316",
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
      love: "People like PostHog’s **free plan, its AI helper and having everything in one place**.",
      miss: "Some find PostHog **too much for a small project**, and running it on your own servers is hard. Others report slow queries.",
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
        {
          text: "I was planning to self-host PostHog but can't get it to work :/ So I switched to the cloud version",
          source: "Bluesky, 2025",
          href: "https://bsky.app/profile/ayaz-ac.bsky.social/post/3lj2ycbtdyc2g",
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
      "**Yes, for free, but without support.** PostHog recommends its hosted service above about 100,000 events a month.",
      "PostHog on GitHub",
      "https://github.com/PostHog/posthog#readme",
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
    "Features, limits and prices come from each company’s own documentation and pricing page. We haven’t loaded the same events into both apps. Amplitude supplied the picture of its home screen, and we captured a chart from its public shopping demo. For PostHog, we ran our own copy on Linux with made-up activity for a file storage service. Captions name any other pictures from the makers.\n\nUser comments come from Hacker News, Bluesky and TrustRadius. Counts leave out bug trackers and support forums, where people go when something is wrong. The bill at 5 million events uses each company’s published rates.",
};
