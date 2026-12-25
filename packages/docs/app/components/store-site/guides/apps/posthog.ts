import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const posthog: AppGuide = {
  id: "posthog",
  name: "PostHog",
  path: "/apps/reviews/posthog/",
  title: "PostHog review: Can it replace Amplitude?",
  description:
    "PostHog suits teams where engineers own the analytics. Keep Amplitude if your team relies on its dashboards or wants more free recordings.",
  edition:
    "Reviewed December 2026 · PostHog Cloud · Documentation and user reports",
  choice: "A mostly open source Amplitude alternative for engineering teams",
  reason:
    "PostHog puts recordings, errors and feature flags beside your charts. If you move from Amplitude, plan time to rebuild the dashboards your team uses.",
  slides: [],
  verdict: {
    intro:
      "Signups fall after a release. Was it a broken form or a change people didn’t like? **PostHog puts the signup funnel, recorded visits and error reports in one place.** That helps engineers investigate, though the long menu can take time to learn.",
    good: [
      "**You can assign an error to an engineer.** Both services document how to open recordings from a funnel. PostHog’s error tracker also groups errors into issues your team can assign and resolve.",
      "**You can start without a card.** PostHog’s pricing page says collection stops at the free limit if you haven’t added one. You won’t get a bill, but you can lose data until the allowance renews.",
      "**You can run your own copy.** Most of PostHog’s code is public under the MIT license. If your data has to stay on your servers, check which features you need before you install it.",
    ],
    bad: [
      "**A simple dashboard comes with a long menu.** Charts share space with surveys, feature flags and error tracking. If you only need a visitor count, that can be a lot to learn.",
      "**Hosting it yourself makes you the administrator.** You install it, keep it updated and fix it when it breaks, because PostHog doesn’t offer paid support for your own copy. Some features are missing too, such as grouping your numbers by customer company. PostHog recommends its hosted service for most companies and says your own copy is unlikely to cope with more than a few hundred thousand events without a lot of extra work.",
      "**Moving your history takes more than a free account.** PostHog requires a paid plan to import Amplitude events, even though the import itself is free. You’ll need to rebuild saved charts and dashboards.",
    ],
  },
  headline: "Will PostHog feel like home after Amplitude?",
  body: "You’ll recognize the funnels, retention charts and paths. PostHog puts them in a menu that also includes recordings, errors and feature flags. **Start with the funnel to see where signups fell.**",
  result:
    "A recording can show what happened on the page just before someone gave up. The error tracker gives engineers a place to follow up.",
  snag: "One user who persuaded their team to switch to PostHog for its simplicity later struggled to find the controls and asked Claude to make changes. Before moving, have someone who uses your Amplitude dashboard try rebuilding a chart.",
  comparison: "Features",
  tradeoff:
    "**Consider which people you want to follow.** PostHog’s free plan lets you save groups based on what people did, such as visiting the signup page without finishing. Amplitude lists saved groups on Plus. PostHog’s free plan has basic paths. Advanced path features, such as grouping similar pages, need the paid plan, so check whether the basic view shows the journey you want to see.",
  compatibility: {
    heading: "Can you bring your Amplitude history to PostHog?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Your events can move, but plan time to rebuild your charts, dashboards and saved groups.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Historical Amplitude events",
          cells: [
            { status: "partial", text: "Paid plan required" },
            "PostHog’s migration guide says each import covers up to a year and requires a paid plan (the import itself is free); large projects may need a manual export.",
          ],
        },
        {
          app: "Saved charts, dashboards & groups",
          cells: [
            { status: "missing", text: "Must rebuild" },
            "You’ll need to build these again in PostHog.",
          ],
        },
      ],
    },
    body: "Run both services side by side before you compare totals. PostHog’s guide says it filters out bots by default while Amplitude doesn’t, so visitor counts can differ.",
    evidence: {
      label: "PostHog’s guide to moving from Amplitude",
      href: "https://posthog.com/docs/migrate/migrate-from-amplitude",
    },
  },
  takeaway:
    "**Choose PostHog if engineers investigate problems in your signup flow.** They can check recordings, assign errors and try a fix with a feature flag. Before switching, estimate the bill using the share of events tied to identified people.\n\n**Stay with Amplitude if the team already relies on its dashboards** and the free plan covers your needs. You can record more visits for free, and you won’t have to rebuild those charts.",
  feedback:
    "We used the makers’ documentation for PostHog Cloud and Amplitude features, prices and migration limits. Amplitude published the funnel and checkout illustrations. User feedback excludes bug trackers. Last updated December 2026.",
  original: "amplitude",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "funnels",
      heading: "Can PostHog show me where people give up?",
      body: "**A funnel shows where people leave.** For a shop, compare how many people view a product, add it to their cart and check out. Both services document how to open recordings of the people who left.\n\nWhen rebuilding an Amplitude funnel, check the dates. PostHog’s guide says it ignores steps after the end date. If someone starts on Friday and buys on Saturday, a chart ending on Friday misses the sale. Extend the dates and compare the same group of starters.",
      images: [
        {
          label: "Amplitude",
          src: "/store-preview/guides/posthog/funnel-amplitude.webp",
          alt: "Amplitude’s illustration of a conversion funnel from a welcome page to an upgrade.",
        },
      ],
      credit: [
        "Amplitude’s funnel illustration comes from ",
        {
          text: "its website",
          href: "https://amplitude.com/web-analytics",
        },
        ".",
      ],
    },
    {
      kind: "images",
      id: "session-replay",
      heading: "Can PostHog show me what went wrong?",
      body: "**A recording can show what happened between two steps.** Both companies show how to follow a visit beside a list of events.\n\nBoth companies say their default settings hide what people type into forms. Text elsewhere on the page can still show up. Check a sample recording with made-up details before you turn replay on for customers.",
      images: [
        {
          label: "Amplitude",
          src: "/store-preview/guides/posthog/replay-amplitude.webp",
          alt: "Amplitude’s illustration of a recorded checkout beside a timed list of events.",
        },
      ],
      credit: [
        "Amplitude’s checkout illustration comes from ",
        {
          text: "its session replay page",
          href: "https://amplitude.com/session-replay",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "experiments",
      heading: "Can PostHog test a change before everyone gets it?",
      blocks: [
        {
          text: [
            "**Use a feature flag to show a change to just some visitors.** ",
            {
              text: "PostHog’s experiment guide",
              href: "https://posthog.com/docs/experiments/analyzing-results",
            },
            " shows how to compare results. PostHog’s free allowance covers a million flag requests a month.",
          ],
        },
        {
          text: [
            "Amplitude lists one active experiment at a time on Free and Plus. Its guide to experiment results and its ",
            { text: "pricing page", href: "https://amplitude.com/pricing" },
            " offer the results chart only on Growth and Enterprise. Check which results you’ll see before you move a test.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "What happens when I pass PostHog’s free limit?",
      "**Without a card, PostHog stops collecting and you aren’t charged.** With a card, you pay for the extra unless you set a billing limit. Set one for each PostHog product you use. Anything over your limit is lost for good once a short grace period ends.",
      "PostHog’s billing limits",
      "https://posthog.com/docs/billing/limits-alerts",
    ],
    [
      "Will PostHog cost less than Amplitude?",
      "**Check how many events are tied to a person.** At 5 million events a month, PostHog’s published rates work out to about $153 if all are anonymous or $560 if all are identified. Server events count as identified by default. Amplitude lists $281 per month for the same volume, or $225 a month billed yearly.",
      "PostHog’s event rates",
      "https://posthog.com/product-analytics/pricing",
    ],
    [
      "How long does PostHog keep my data?",
      "**A year of events and up to 30 days of recordings on the free plan.** Paying as you go raises that to two years and up to 90 days. Amplitude’s free plan also gives you a year of data and a month of recordings, but saves only 10 charts. Its Plus plan has no chart limit.",
      "PostHog’s prices and limits",
      "https://posthog.com/pricing",
    ],
    [
      "Is all of PostHog open source?",
      "**Most of it is.** PostHog publishes its core under the MIT license. The enterprise features in its ee folder have a separate, proprietary license.",
      "PostHog’s license",
      "https://github.com/PostHog/posthog/blob/master/LICENSE",
    ],
    [
      "Should I host PostHog myself?",
      "**Only if you can look after the installation.** PostHog recommends its hosted service for most companies and says growing past a few hundred thousand events takes a lot of extra work. Its self-hosted version leaves out features such as group analytics and dashboard subscriptions.",
      "What to know before hosting PostHog",
      "https://posthog.com/docs/self-host/open-source/disclaimer",
    ],
    [
      "Can PostHog’s AI answer questions about my data?",
      "**Yes, if your organization has enabled PostHog AI on PostHog Cloud.** PostHog’s guide says you can ask in plain English to build a chart, write SQL or find a recording. The free plan includes 500 credits a month, and after that each credit costs a cent. It isn’t in the version you host yourself. Amplitude has AI agents on every plan too, including the free one.",
      "What PostHog AI can do",
      "https://posthog.com/docs/posthog-ai",
    ],
    [
      "Does PostHog train AI on my data?",
      "**On its US servers it can, unless you opt out.** An administrator can turn that off in the organization’s settings. It’s off by default on the EU servers. PostHog says it makes that data anonymous first and doesn’t let other companies train on it. Its AI features do pass your data to Anthropic, OpenAI and Google, and an administrator can turn them off. Amplitude says it doesn’t use your data to train generative AI or models shared between customers.",
      "PostHog on training AI models",
      "https://posthog.com/blog/training-ai-models",
    ],
    [
      "Do I need a PostHog account to use the Agent-Native version?",
      "**Yes, a PostHog Cloud account.** On a dashboard, the Pin baseline mod lets you compare loaded number tiles with their values when you pinned them. Changing dates or leaving the dashboard clears the comparison.",
      "PostHog in Apps & Mods",
      "https://www.agent-native.com/apps/store/posthog/",
    ],
  ],
  notes: {
    "behavioral-cohorts":
      "Amplitude leaves saved behavioral cohorts out of its free plan. Plus includes 20.",
    "error-tracking":
      "Amplitude shows errors inside a recording and lets you chart them. PostHog also groups them into issues you can assign and resolve.",
    "source-code":
      "Most of PostHog is MIT licensed. Its enterprise features have a separate, proprietary license.",
    "self-hosting":
      "PostHog offers no paid support for your own copy, and leaves out features such as group analytics and dashboard subscriptions.",
  },
  reports: [
    {
      name: "Amplitude",
      love: "One company got **the whole team using Amplitude**, from engineers to designers. Another user liked the generous free plan.",
      miss: "One person found the **jump in price** steep. Another spent days trying to make a useful chart.",
      quotes: [
        {
          text: "Amplitude has been the only analytics product that we've gotten the whole team using (operators, engineers, designers, product).",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28371579",
        },
        {
          text: "The only negative I have found is their pricing which is free up to quite a generous level to be honest but then it suddenly becomes really expensive.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35465785",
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
      love: "One startup relies on **the free plan**. Another user liked PostHog’s AI despite usually disliking AI additions to other products.",
      miss: "One person struggled to **find the tools they needed**. Another switched to PostHog Cloud after trouble running it on their own servers.",
      quotes: [
        {
          text: "We use it at a startup I'm involved in (~5k MAU) and we have never paid a penny which I am constantly surprised by since it's such a backbone for us.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50396423",
        },
        {
          text: "I'm normally not a fan of AI being shoved into products but I love it in PostHog.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48848707",
        },
        {
          text: "Last time I used PH, I found myself not finding the things I needed so ended up connecting the mcp and asking claude to change things for me.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48848623",
        },
        {
          text: "My experience with self-hosted solution (Posthog) was really bad and we had to switch to their cloud-based option.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35567433",
        },
      ],
    },
  ],
};
