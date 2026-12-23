import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const amplitudeAlternatives: AlternativesGuide = {
  slug: "amplitude",
  lead: "Price is a common reason to look beyond Amplitude, so here’s a surprise: its free plan now covers more events than PostHog’s. That makes choosing between them more interesting. Is this about price, or about how you like to work?",
  overview:
    "Amplitude suits people who start with a question and keep changing the chart until it’s answered. PostHog puts charts, recorded visits and error reports side by side, which suits engineers. **In either app, you can watch a recorded visit to see where someone got stuck.**",
  original: {
    intro:
      "Amplitude is a product analytics service for teams that want to know what people do before they sign up, stay or leave.",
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
    review: {
      intro:
        "Amplitude is made for poking around. You begin with a question, such as where people give up during sign-up, then keep changing the chart until it answers you. Designers and product managers can do that themselves, once someone has set up what gets tracked.",
      good: [
        "**One answer leads to the next question.** You can go from a funnel to the paths people took instead, without starting over in a different tool.",
        "**You can bring the whole team.** Even the free plan has no limit on teammates, and one company says it’s the only analytics tool its engineers, designers and operators all took to.",
        "**A small product may never pay.** The free plan covers 2 million events and 10,000 recorded visits a month. Startups with under 20 people and under $10 million raised can ask for a free year of the Growth plan.",
      ],
      bad: [
        "**You may hit the chart limit before the event limit.** The free plan keeps 10 saved charts for the whole company, so a second team soon runs out of room.",
        "**The top plans don’t show a price.** Plus does, up to 70 million events a month: $281 a month at 5 million, or $225 a month paid yearly. Growth and Enterprise are by quote. In 2021, one person wrote that their company went from years of free use to $40,000 a year.",
        "**Your first useful chart can take a while.** One person building their own product lost days to it. Pick two or three questions before you start, or the choice of charts gets in the way.",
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
          text: "And I prefer analytics uis that support exploration and not just dashboards. That’s why I prefer to work with Amplitude.",
          source: "Bluesky, 2025",
          url: "https://bsky.app/profile/timodechau.bsky.social/post/3lfb4qfnmn223",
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
          a: "**It depends on how many people need answers.** The event allowance is generous. You’re more likely to leave because you need an 11th chart, a saved group of users, an alert or help from support.",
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
        "PostHog is an open source toolkit for engineers that puts product analytics, session replay, feature flags and error tracking in one place. Its enterprise features have a separate, proprietary license, and PostHog Cloud includes them.",
      slides: [
        {
          src: "/store-preview/guides/amplitude/dashboard-posthog.webp",
          alt: "A PostHog dashboard for a made-up video service, with trends and a funnel.",
          caption:
            "PostHog fits trends and a funnel on one dashboard. The picture is PostHog’s own, from 2024, and HogFlix is its made-up demo company.",
          source: "https://posthog.com/docs/product-analytics/dashboards",
        },
      ],
      review: {
        intro:
          "PostHog feels like a workshop where every tool is on the wall. Charts, recorded visits, feature flags and error reports sit side by side, and engineers tend to feel at home. If you can’t find something, you can ask its AI assistant in plain English.",
        good: [
          "**The bug and the lost customer show up in one place.** When people leave at a step, PostHog’s error tracker can tell you whether something broke, and a recorded visit shows you what they saw. Amplitude has recordings too, but no separate error tracker.",
          "**You can ask instead of building a chart.** PostHog’s AI finds the data, builds the chart and adds it to a dashboard. One person who’s normally no fan of AI in products loves it here.",
          "**You can put a ceiling on the bill.** Without a card, collection stops at the free limit. With one, you can set a spending limit on most products and get an email at 80% and 100%.",
        ],
        bad: [
          "**It’s a lot of tool for a small site.** One person who uses it almost everywhere still calls it overkill for a personal project. Another, who moved a whole team to it for its simplicity, says that’s gone.",
          "**Forget the spending limit and a mistake can be expensive.** One newcomer reported a bill of more than $10,000 in half a day in 2024. PostHog says it nearly always refunds an unexpected bill. A limit is safer, though data that arrives after you pass it can be gone for good.",
          "**Running your own copy is a job.** One person says it works fine. Another couldn’t get it running and moved to the hosted version. PostHog doesn’t offer support for it.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I'm normally not a fan of AI being shoved into products but I love it in PostHog.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48848707",
          },
          {
            kind: "good",
            text: "You see the exact moment someone gets confused and bounces.",
            source: "Bluesky, 2026, on recorded visits",
            url: "https://bsky.app/profile/alvivanco.com/post/3mgiluplmv72m",
          },
          {
            kind: "bad",
            text: "But the product is too complex for me, at this stage..",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/martintale.com/post/3mg4a7a7ois2a",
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
            a: "**No, expect PostHog’s to be lower.** It leaves out visits from bots by default and Amplitude doesn’t. Run both for a while before you compare one month with the last.",
            sources: [
              [
                "PostHog on moving from Amplitude",
                "https://posthog.com/docs/migrate/migrate-from-amplitude",
              ],
            ],
          },
          {
            q: "Is PostHog too much for a small website?",
            a: "**Yes, if you only want visitor numbers.** Plausible or another simple counter is easier to live with. PostHog makes sense once you want to know why people leave.",
            sources: [
              [
                "A user on PostHog for small sites",
                "https://news.ycombinator.com/item?id=40437019",
              ],
              ["Plausible", "https://plausible.io/"],
            ],
          },
          {
            q: "Can PostHog surprise me with a big bill?",
            a: "**It depends on whether you’ve added a card.** Without one, it can’t. With one, it can unless you set limits. Each product has its own limit, so set them all on day one. Keeping logs for longer than usual is the one cost you can’t cap.",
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
  },
};
