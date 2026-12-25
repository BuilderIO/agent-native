import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const amplitudeAlternatives: AlternativesGuide = {
  slug: "amplitude",
  credits: [
    {
      text: "PostHog funnel and dashboard pictures: PostHog’s own demo project with made-up data, on a server we ran ourselves (the self-hosted version), not PostHog Cloud. The version in our Store connects to PostHog Cloud instead.",
    },
    {
      text: "Umami dashboard, funnel and sources pictures: the shop and its numbers are made up, and the visits are made up.",
    },
  ],
  lead: "Amplitude’s free plan covers twice as many events as **PostHog’s**, and Umami charges nothing when you run it yourself. When signups drop, which one helps you find out whether a bug got in the way?",
  overview:
    "Amplitude and PostHog show how to go from a signup chart to a recorded visit. **Amplitude can show you which step lost the most people,** and PostHog groups errors into issues your engineers can pick up. Umami has funnels, retention charts and recordings too, and you can keep them all on your own server.",
  original: {
    intro:
      "Amplitude is a product analytics service for teams that want to know what people do before they sign up, stay or leave.",
    slides: [],
    review: {
      intro:
        "Start with a question like “Where do people give up during signup?” Once your team has set up tracking, you can change the chart to explore what happened.",
      good: [
        "**Follow the people who left.** Amplitude’s funnel guide shows how to see which paths people took instead of finishing signup.",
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
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=28371579",
        },
        {
          kind: "good",
          text: "We’ve gotten great mileage out of Amplitude’s support for feature flags and experiments.",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=41100777",
        },
        {
          kind: "bad",
          text: "Literally spent days on Amplitude trying to get out a useful chart instead of working on my product…",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=26159583",
        },
        {
          kind: "bad",
          text: "Partial or prefix searches (e.g., first name or email prefix) return no results, even when matching users exist.",
          source: "Amplitude community, 2026, on finding a person",
          url: "https://community.amplitude.com/discussion/16983/support-partial-matching-in-user-profile-search",
        },
      ],
      link: ["Visit Amplitude", "https://amplitude.com/"],
      questions: [
        {
          q: "Can I ask Amplitude questions from Claude or Cursor?",
          a: "**Yes, even on the free plan.** Connect Amplitude to Claude, Cursor or another tool that supports MCP, then ask about your data in plain words.",
          sources: [
            ["Amplitude’s plans and limits", "https://amplitude.com/pricing"],
          ],
        },
        {
          q: "Will Amplitude’s free plan be enough for my app?",
          a: "**Count your saved charts as well as your events.** Amplitude’s free plan allows 10 charts across the whole company. Plus also lets you save groups of people based on what they did and set alerts.",
          sources: [
            ["Amplitude’s plans and limits", "https://amplitude.com/pricing"],
          ],
        },
        {
          q: "Can I compare two full years on Amplitude’s free plan?",
          a: "**No.** The free plan reaches back one year, and Plus reaches back two. Recorded visits last a month on both.",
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
        "PostHog is a mostly open source toolkit for engineers that puts product analytics, session replay, feature flags and error tracking in one place. Its enterprise features have a separate, paid license, and PostHog Cloud includes them.",
      slides: [
        {
          src: "/store-preview/guides/amplitude/funnel-posthog.webp",
          alt: "A PostHog chart of how many people went from the homepage to the signup page and then signed up",
          caption:
            "This is PostHog’s own demo project, with made-up data, on a server we ran ourselves. The version in our Store connects to PostHog Cloud instead.",
          width: 1920,
          height: 1018,
        },
        {
          src: "/store-preview/guides/amplitude/dashboard-posthog.webp",
          alt: "A PostHog dashboard with a line of weekly signups, a map of signups by country, a three-step activation chart and a table of returning users",
          caption:
            "This is also PostHog’s demo project on our own server, not PostHog Cloud.",
          width: 1920,
          height: 1500,
        },
      ],
      review: {
        intro:
          "If signups fall, you can open a recording of a visit and look for an error. PostHog puts those tools beside your charts, along with feature flags for trying out a fix.",
        good: [
          "**Give the bug an owner.** Amplitude shows errors in recordings and charts. PostHog’s guide also explains how to group errors into issues and assign them to an engineer.",
          "**Ask for a chart in plain English.** PostHog says its Cloud assistant can build a chart from your events. One user who usually dislikes AI in products loves it here.",
          "**You can set spending limits by product.** Without a card, collection stops at the free limit. With one, you can set a spending limit on most products and get an email at 80% and 100%.",
        ],
        bad: [
          "**The menus can get in the way.** One user had trouble finding the right tools and asked Claude to make changes through PostHog’s MCP connection.",
          "**A limit can leave holes in your charts.** PostHog says it drops data over your spending limit after a short grace period. Check how much you collect before you set it.",
          "**Hosting it yourself takes work.** PostHog says it offers no paid support for the version you run yourself. One team switched to the cloud service after trying to run its own copy.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I'm normally not a fan of AI being shoved into products but I love it in PostHog.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48848707",
          },
          {
            kind: "bad",
            text: "…I used to love the simplicity of PostHog and that's why I pushed my team moving to it from Google Analytics. That has changed though.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48848623",
          },
        ],
        questions: [
          {
            q: "Will my numbers match when I move from Amplitude to PostHog?",
            a: "**PostHog may count fewer visitors.** Its migration guide says it filters out bots by default and Amplitude doesn’t. Run both side by side before you compare one month with the last.",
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
            q: "Which costs less at 5 million events a month?",
            a: "**It depends on how many events you tie to a person.** At published monthly rates, PostHog costs about $153 if all 5 million events are anonymous or $560 if all are identified. Amplitude Plus costs $281 for the same volume.",
            sources: [
              [
                "PostHog’s event rates",
                "https://posthog.com/product-analytics/pricing",
              ],
              ["Amplitude’s plans", "https://amplitude.com/pricing"],
            ],
          },
          {
            q: "Can PostHog surprise me with a big bill?",
            a: "**Without a card, collection stops at the free limit.** If you add one, set a spending limit for each product you use. PostHog says you can’t cap the cost of keeping logs longer.",
            sources: [
              [
                "PostHog on spending limits",
                "https://posthog.com/docs/billing/limits-alerts",
              ],
              ["PostHog’s prices", "https://posthog.com/pricing"],
            ],
          },
        ],
      },
    },
    umami: {
      intro:
        "Umami is a free, open-source analytics tool that works without cookies. Run it on your own server or use the hosted service.",
      slides: [
        {
          src: "/store-preview/guides/amplitude/dashboard-umami.webp",
          alt: "A week of visitors and page views in Umami for an invented furniture shop",
          caption: "The shop and its numbers are made up.",
        },
        {
          src: "/store-preview/guides/amplitude/funnel-umami.webp",
          alt: "A three-step signup funnel in Umami, from 794 visitors down to 249",
          caption: "The shop is made up.",
        },
        {
          src: "/store-preview/guides/amplitude/sources-umami.webp",
          width: 1600,
          height: 821,
          alt: "Two lists in Umami, with the most visited pages on the left and the sites visitors came from on the right",
          caption: "The visits are made up.",
        },
      ],
      review: {
        intro:
          "Umami starts from your website’s traffic and grows into product questions. Add events for steps like “Started signup”, then open a funnel, a saved cohort or a recording when numbers fall.",
        good: [
          "**Your data stays on your server for free.** Umami’s makers say self-hosting is always free, and the self-hosted version includes funnels, journeys, retention, simple cohorts and replays.",
          "**Recordings hide private details by default.** Umami masks every form field, and its strict setting masks all text on the page as well. You can also block whole sections from recording.",
          "**It’s simpler to run.** Umami needs one database, and it counts visits without cookies.",
        ],
        bad: [
          "**Retention only counts daily returns.** Umami groups people by the day they first visited. You can’t start a retention chart from a chosen event or switch it to weeks or months.",
          "**Journeys show the top paths only.** Umami’s journey report uses 3 to 7 steps you choose first, so it shows less of what people did before a signup than Amplitude’s Journeys.",
          "**There are no feature flags.** If you turn new features on for some people first, you need a separate tool for that.",
        ],
        questions: [
          {
            q: "Does Umami group errors into issues?",
            a: "**Yes, once you turn on error collection.** Umami groups errors into issues you can mark resolved or ignored, with a count of how often each one happened. We haven’t tried its error collection, so this comes from its code at version 3.5.1.",
            sources: [
              [
                "Umami’s error issues page in its code",
                "https://github.com/umami-software/umami/blob/v3.5.1/src/app/(main)/websites/%5BwebsiteId%5D/errors/ErrorsPage.tsx",
              ],
            ],
          },
          {
            q: "Can Umami’s retention chart start from a signup event?",
            a: "**No.** Umami groups visitors by the day of their first visit and shows returns on following days. Pick a month, and the chart fills in from there.",
            sources: [
              [
                "Umami’s retention guide",
                "https://docs.umami.is/docs/retention",
              ],
            ],
          },
          {
            q: "Can Umami show where people click on a page?",
            a: "**Yes, on your own server.** Umami’s comparison lists heatmaps as included in the self-hosted version since version 3.2, and on Business and Enterprise plans on Umami Cloud. On your own server you pay only for the server and database.",
            sources: [
              [
                "Umami’s cloud and self-hosted comparison",
                "https://docs.umami.is/docs/cloud",
              ],
            ],
          },
          {
            q: "Can I ask Umami questions from Claude or Cursor?",
            a: "**Yes, if you turn it on.** Umami’s guide explains how to connect Claude, ChatGPT and Cursor, AI tools that can read your traffic, events and funnels and answer in plain words. On your own server, this connection is off until you turn it on.",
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
        "Set up tracking in the new tool, and keep Amplitude until the new dashboards match.",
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
            "PostHog’s guide covers the event import. You need a paid PostHog plan to run it, though the import itself is free. Cohorts have to be made again too.",
          ],
        },
        {
          app: "Umami",
          cells: [
            { status: "unknown", text: "Not confirmed" },
            { status: "unknown", text: "Not confirmed" },
            "We haven’t confirmed a way to bring Amplitude data into Umami. Plan to add your events and build your funnels again.",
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
