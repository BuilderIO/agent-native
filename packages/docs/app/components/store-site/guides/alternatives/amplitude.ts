import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const amplitudeAlternatives: AlternativesGuide = {
  slug: "amplitude",
  credits: [
    {
      text: "PostHog pictures: self-hosted version with demo data, not PostHog Cloud.",
    },
    {
      text: "Umami pictures: sample data from a made-up furniture shop.",
    },
  ],
  lead: "Switching analytics tools can mean **rebuilding your dashboards**. Starting fresh gives you more freedom to choose what to track.",
  quickTake:
    "Keep **Amplitude** for existing charts and cohorts.\nChoose **PostHog** for feature flags and error tracking.\nHost **Umami** yourself for funnels and replays without per-event fees.",
  overview:
    "Amplitude and PostHog show how to go from a signup chart to a recorded visit. **Amplitude can show you which step lost the most people,** and PostHog groups errors into issues your engineers can pick up. Umami has funnels, retention charts and recordings too, and you can keep them all on your own server.",
  original: {
    intro:
      "Amplitude is a product analytics service for **tracing what people do before they sign up, stay or leave**.",
    slides: [],
    review: {
      intro:
        "**Amplitude suits teams where product managers and marketers do most of the digging**, but the free plan’s chart cap may bite before you run out of events.",
      good: [
        "**Follow the people who left.** Amplitude says its funnel charts show which paths people took instead of finishing signup.",
        "**You can bring the whole team.** Even the free plan has no limit on teammates, and one company says it’s the only analytics tool its engineers, designers and operators all took to.",
        "**A small product may never pay.** The free plan covers 2 million events and 10,000 recorded visits a month. Startups with under 20 people and under $10 million raised can ask for a free year of the Growth plan.",
      ],
      bad: [
        "**You may hit the chart limit before the event limit.** Amplitude allows 10 saved charts across the whole company. Count the ones your teams rely on before you choose the free plan.",
        "**The price gets harder to predict as you grow.** Amplitude lists a price for Plus, but you’ll need a quote for Growth or Enterprise.",
        "**Your first useful chart can take a while.** One person building their own product spent days on it. Pick two or three questions before you start.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Amplitude has been the only analytics product that we've gotten the whole team using (operators, engineers, designers, product).",
          emphasis:
            "the whole team using (operators, engineers, designers, product)",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=28371579",
        },
        {
          kind: "good",
          text: "We’ve gotten great mileage out of Amplitude’s support for feature flags and experiments.",
          emphasis: "support for feature flags and experiments",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=41100777",
        },
        {
          kind: "bad",
          text: "Literally spent days on Amplitude trying to get out a useful chart instead of working on my product…",
          emphasis: "Literally spent days on Amplitude",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=26159583",
        },
        {
          kind: "bad",
          text: "Partial or prefix searches (e.g., first name or email prefix) return no results, even when matching users exist.",
          emphasis: "return no results, even when matching users exist",
          source: "Amplitude community, 2026, on finding a person",
          url: "https://community.amplitude.com/discussion/16983/support-partial-matching-in-user-profile-search",
        },
      ],
      link: ["Visit Amplitude", "https://amplitude.com/"],
      questions: [
        {
          q: "Can you ask Amplitude questions in plain words?",
          a: "**Yes, even on the free plan.** Connect Amplitude to Claude, Cursor or another tool that supports MCP, then ask about your data in plain words.",
          sources: [
            ["Amplitude’s plans and limits", "https://amplitude.com/pricing"],
          ],
        },
        {
          q: "How far does Amplitude’s free plan go?",
          a: "**Far on events, less far on charts and history.** It allows 10 saved charts across the whole company and reaches back one year, so you can’t compare two full years. Plus reaches back two, and lets you save groups of people based on what they did and set alerts. Recorded visits last a month on both.",
          sources: [
            ["Amplitude’s plans and limits", "https://amplitude.com/pricing"],
          ],
        },
      ],
    },
  },
  apps: {
    posthog: {
      intro:
        "PostHog is a mostly open-source toolkit for engineers that puts **product analytics, session replay, feature flags and error tracking in one place**. Its enterprise features have a separate paid license, included in PostHog Cloud.",
      slides: [
        {
          src: "/store-preview/guides/amplitude/funnel-posthog.webp?v=9e04fce4cda8",
          alt: "A PostHog chart of how many people went from the homepage to the signup page and then signed up",
          caption: "Signup funnel from homepage to completed signup.",
          width: 1624,
          height: 928,
        },
        {
          src: "/store-preview/guides/amplitude/dashboard-posthog.webp?v=dabfa6ce3f2f",
          alt: "A PostHog dashboard with a line of weekly signups, a map of signups by country, a three-step activation chart and a table of returning users",
          caption:
            "Dashboard with weekly signups, countries, activation and retention.",
          width: 1632,
          height: 1388,
        },
      ],
      review: {
        intro:
          "**PostHog is the closer match for most teams leaving Amplitude, especially if engineers will run it**, but its menus and billing need more care.",
        good: [
          "**Give the bug an owner.** Amplitude shows errors in recordings and charts. PostHog says you can also group errors into issues and assign them to an engineer.",
          "**Ask for a chart in plain English.** PostHog says its Cloud assistant can build a chart from your events. One user who usually dislikes AI in products loves it here.",
          "**You can set spending limits by product.** Without a card, collection stops at the free limit. With one, you can set a spending limit on most products and get an email at 80% and 100%.",
        ],
        bad: [
          "**The menus can get in the way.** One user had trouble finding the right tools and asked Claude to make changes through PostHog’s MCP connection.",
          "**A limit can leave holes in your charts.** PostHog says it drops data over your spending limit after a short grace period.",
          "**Hosting it yourself takes work.** PostHog says it offers no paid support for the version you run yourself. One team switched to the cloud service after trying to run its own copy.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I'm normally not a fan of AI being shoved into products but I love it in PostHog.",
            emphasis: "I love it in PostHog",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48848707",
          },
          {
            kind: "bad",
            emphasis: "used to love the simplicity of PostHog",
            text: "…I used to love the simplicity of PostHog and that's why I pushed my team moving to it from Google Analytics. That has changed though.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48848623",
          },
        ],
        questions: [
          {
            q: "Will your numbers match after the move?",
            a: "**Not at first, because PostHog may count fewer visitors.** Its migration guide says it filters out bots by default and Amplitude doesn’t. Run both side by side before you compare one month with the last.",
            sources: [
              [
                "PostHog on moving from Amplitude",
                "https://posthog.com/docs/migrate/migrate-from-amplitude",
              ],
            ],
          },
          {
            q: "Is PostHog too much for a small website?",
            a: "**Yes, if you only want visitor numbers.** Umami on your own server is lighter for basic product questions, or Plausible is easier still for a simple counter. PostHog makes sense once you want to know why people leave.",
            sources: [
              [
                "A user on PostHog for small sites",
                "https://news.ycombinator.com/item?id=40437019",
              ],
              [
                "Umami’s cloud and self-hosted comparison",
                "https://docs.umami.is/docs/cloud",
              ],
              ["Plausible", "https://plausible.io/"],
            ],
          },
          {
            q: "Is PostHog cheaper than Amplitude?",
            a: "**It depends on how many events you tie to a person.** At published monthly rates for 5 million events, PostHog costs about $153 if all are anonymous or $560 if all are identified, against $281 for Amplitude Plus. Without a card, collection stops at the free limit. With one, set a spending limit for each product you use, though PostHog says you can’t cap the cost of keeping logs longer.",
            sources: [
              [
                "PostHog’s event rates",
                "https://posthog.com/product-analytics/pricing",
              ],
              ["Amplitude’s plans", "https://amplitude.com/pricing"],
              [
                "PostHog on spending limits",
                "https://posthog.com/docs/billing/limits-alerts",
              ],
            ],
          },
        ],
      },
    },
    umami: {
      intro:
        "Umami is a free, open-source analytics tool that **works without cookies on your own server** or as a hosted service.",
      slides: [
        {
          src: "/store-preview/guides/amplitude/dashboard-umami.webp?v=c338d3186ec7",
          alt: "A week of visitors and page views in Umami for an invented furniture shop",
          caption: "Weekly visitors and page views.",
        },
        {
          src: "/store-preview/guides/amplitude/funnel-umami.webp?v=1c5d6af78f57",
          alt: "A three-step signup funnel in Umami, from 794 visitors down to 249",
          caption: "Three-step signup funnel.",
        },
        {
          src: "/store-preview/guides/amplitude/sources-umami.webp",
          width: 1600,
          height: 821,
          alt: "Two lists in Umami, with the most visited pages on the left and the sites visitors came from on the right",
          caption: "Top pages and referring sites.",
        },
      ],
      review: {
        intro:
          "**Umami suits a site that wants funnels and recordings on its own server without an event bill**, but its retention and journey reports are basic next to Amplitude’s.",
        good: [
          "**Your data stays on your server for free.** Umami’s makers say self-hosting is always free, and the self-hosted version includes funnels, journeys, retention, simple cohorts and replays.",
          "**Umami masks form fields by default.** Turn on strict masking to hide other text on the page, which can also contain private details. You can also block whole sections from recording.",
          "**It’s simpler to run.** Umami needs one database, and it counts visits without cookies.",
        ],
        bad: [
          "**Retention only counts daily returns.** Umami groups people by the day they first visited. You can’t start a retention chart from a chosen event or switch it to weeks or months.",
          "**Journeys show the top paths only.** Umami’s journey report uses 3 to 7 steps you choose first, so it shows less of what people did before a signup than Amplitude’s Journeys.",
          "**There are no feature flags.** If you turn new features on for some people first, you need a separate tool for that.",
        ],
        questions: [
          {
            q: "Can Umami help you track down errors?",
            a: "**On paper, yes, once you turn on error collection.** Its code groups errors into issues you can mark resolved or ignored, with a count of how often each one happened. We haven’t tried it.",
            sources: [
              [
                "Umami’s error issues page in its code",
                "https://github.com/umami-software/umami/blob/v3.5.1/src/app/(main)/websites/%5BwebsiteId%5D/errors/ErrorsPage.tsx",
              ],
            ],
          },
          {
            q: "How useful is Umami’s retention chart?",
            a: "**It only tracks daily returns.** Umami groups visitors by the day of their first visit and shows returns on the following days, so you can’t start from a signup event. Pick a month, and the chart fills in from there.",
            sources: [
              [
                "Umami’s retention guide",
                "https://docs.umami.is/docs/retention",
              ],
            ],
          },
          {
            q: "Can Umami show where people click on a page?",
            a: "**Yes, and on your own server it costs nothing extra.** Umami includes heatmaps in the self-hosted version, and on Business and Enterprise plans on Umami Cloud.",
            sources: [
              [
                "Umami’s cloud and self-hosted comparison",
                "https://docs.umami.is/docs/cloud",
              ],
            ],
          },
          {
            q: "Can you ask Umami questions from Claude or Cursor?",
            a: "**Yes, once you turn it on.** Umami says you can connect Claude, ChatGPT and Cursor so they can read your traffic, events and funnels and answer in plain words. On your own server, the connection stays off until you enable it.",
            sources: [
              [
                "Umami’s guide to connecting AI tools",
                "https://docs.umami.is/docs/mcp",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you bring your Amplitude setup with you?",
    table: {
      takeaway:
        "Set up tracking in the new tool, and **keep Amplitude until the new dashboards match**.",
      columns: [
        "Tracked events",
        "Saved charts and dashboards",
        "What to expect",
      ],
      rows: [
        {
          app: "PostHog",
          cells: [
            { status: "verified", text: "Import, up to a year at a time" },
            { status: "missing", text: "Make them again" },
            "PostHog can import past events on a paid plan, though the import itself is free. **Check visitor OS version data after an import.** Every event we imported into self-hosted PostHog ended up with the importer’s own OS version. **Cohorts have to be made again too.**",
          ],
        },
        {
          app: "Umami",
          cells: [
            { status: "missing", text: "No event import" },
            { status: "missing", text: "Make them again" },
            "Umami **can’t import past Amplitude events**. Set up tracking in Umami and rebuild your funnels there. Keep Amplitude for your earlier reports.",
          ],
        },
      ],
      caption:
        "These tools read activity from a website or app, so there’s no project file to move between them.",
    },
    body: "**Set a spending limit before you add a card to PostHog.** A busy site can pass the free limit sooner than you expect.",
    evidence: {
      label: "PostHog’s guide to migrating from Amplitude",
      href: "https://posthog.com/docs/migrate/migrate-from-amplitude",
    },
  },
  outside: [
    {
      id: "umami",
      name: "Umami",
      icon: "umami.png?v=690c9f7baf",
      href: "https://umami.is/",
      action: "Visit Umami",
    },
  ],
};
