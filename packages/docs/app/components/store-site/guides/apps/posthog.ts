import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const posthog: AppGuide = {
  id: "posthog",
  name: "PostHog",
  path: "/apps/reviews/posthog/",
  title: "PostHog review: Can it replace Amplitude?",
  description:
    "PostHog suits teams where engineers own the analytics. Keep Amplitude if product managers and marketers do most of the exploring.",
  edition:
    "Reviewed December 2026 · PostHog Cloud · From its documentation and user reports, with pictures from our own copy",
  choice: "A mostly open source Amplitude alternative for engineering teams",
  reason:
    "PostHog suits teams where engineers own the analytics. Charts, recordings, error tracking and feature flags share one place, and most of the code is open.",
  window: {
    src: "/store-preview/guides/posthog/window-posthog.webp",
    width: 2400,
    height: 1844,
    alt: "A PostHog dashboard with demo data for a made-up file storage service: weekly signups, countries, a funnel and retention, beside PostHog’s long menu.",
  },
  slides: [
    {
      src: "/store-preview/guides/posthog/signup-funnel-posthog.webp",
      alt: "A PostHog funnel with demo data: 403 people viewed the home page, 42 viewed the signup page and 21 signed up.",
      caption:
        "PostHog counts the people you lose at each step. We took this picture in our own copy, with PostHog’s demo data.",
      width: 1590,
      height: 1080,
    },
    {
      src: "/store-preview/guides/posthog/first-steps-posthog.webp",
      alt: "The start of a PostHog paths chart with demo data, from the home page to files, pricing and login.",
      caption:
        "PostHog’s paths show where people go next. In its demo data, most go from the home page to files. The rest go to pricing or login.",
      width: 1330,
      height: 1480,
    },
    {
      src: "/store-preview/guides/posthog/flag-variants-posthog.webp",
      alt: "A feature flag in PostHog’s demo project that splits people between three versions: 34%, 33% and 33%.",
      caption:
        "A feature flag can show different people different versions. This one, from PostHog’s demo project, has three.",
      width: 900,
      height: 448,
    },
    {
      src: "/store-preview/guides/posthog/replay-player-posthog.webp",
      alt: "PostHog playing back a visit to a made-up file manager. The mouse pointer is on a file, above a timeline.",
      caption:
        "PostHog plays a visit back with the mouse pointer and a timeline. We recorded this one on a made-up site, with made-up files.",
      width: 2010,
      height: 1218,
    },
  ],
  originalLead: "/store-preview/guides/amplitude/home-amplitude.webp",
  verdict: {
    intro:
      "PostHog is analytics for the people who write the code. Charts, session recordings and a full error tracker sit in one app with feature flags, which let you turn something on for some people first. Most of its source code is open. The same breadth can make it hard going for everyone else on the team.",
    good: [
      "**You can follow a bad number to the bug behind it.** Open the recording of someone who gave up, find the error they hit and assign it to an engineer, all in PostHog. Amplitude has recordings too, but it doesn’t have that list of errors to assign and resolve.",
      "**You can start for free without risking a bill.** If you pass the free limit with no card on file, PostHog stops collecting until the next month. You get a gap in your data, not a bill. Test results are free too, so you can see which version of an A/B test won.",
      "**It’s open about its code and its prices.** Engineers can check how a number is worked out, because most of the source is public. If the rules say your data has to stay with you, there’s a free version to install yourself. The rates are published as well, so you can estimate a bill without a sales call.",
    ],
    bad: [
      "**There’s a lot to find your way around.** Charts share one long menu with tools for errors, surveys and moving data, and some people find it overwhelming. If product managers or marketers will use PostHog, have them build a chart in it before you decide.",
      "**Hosting it yourself makes you the administrator.** You install it, keep it updated and fix it when it breaks, because PostHog doesn’t offer support for your own copy. Some features are missing too, such as grouping your numbers by customer company. Past about 100,000 events a month, PostHog recommends moving to its hosted service.",
      "**Amplitude’s free plan covers more events.** It allows twice as many a month as PostHog’s. You also have to join a paid PostHog plan before you bring your Amplitude history over, though PostHog doesn’t charge for the import. Once you’re paying, events from signed-in people cost far more than anonymous ones, so check which kind you mostly have.",
    ],
  },
  headline: "Will PostHog feel like home after Amplitude?",
  body: "If you’re an engineer, it should. PostHog keeps **charts, recordings, errors and feature flags in one long menu**, with an SQL editor among them. The basics carry over from Amplitude: funnels, retention and paths work on the same idea of events and the people behind them. What changes is how much sits around them, from surveys to data pipelines.",
  result:
    "The payoff comes when a number looks wrong. Both apps can open the recordings of people who dropped out. **PostHog also gathers the errors they hit into a list your engineers can assign and resolve**, so the bug behind a drop doesn’t need a second tool.",
  snag: "PostHog’s size is a common complaint. One person **felt it was “a labyrinth”**. Another likes PostHog but is “overwhelmed by their huge UI”. Someone who chose it for its simplicity now asks an AI assistant to make the changes instead. Amplitude has the opposite reputation in places: one company says it’s the only analytics tool its whole team took to. If product managers do the exploring, let them try PostHog before you move.",
  comparison: "Features",
  tradeoff:
    "PostHog covers the everyday Amplitude charts. Amplitude has recordings and feature flags too, but PostHog goes further with errors, grouping them into issues you can assign and resolve. **Its free plan includes saved behavioral cohorts and a few alerts.** Amplitude adds those on its Plus plan, which is free up to 2 million events but needs a card. Hosting it yourself is the weak spot. PostHog aims that version at hobbyists, offers no paid support for it and leaves out features such as group analytics and dashboard subscriptions.",
  compatibility: {
    heading: "Can you bring your Amplitude history to PostHog?",
    body: "Yes, your events can move, but **PostHog asks you to join a paid plan before you import them**. The import itself is free. Each job covers up to a year. A very large history has to be exported and prepared by hand. Charts, dashboards and cohorts have to be made again. Don’t panic if PostHog shows fewer visitors afterwards. It blocks bots by default, and its guide says Amplitude doesn’t.",
    evidence: {
      label: "PostHog’s guide to moving from Amplitude",
      href: "https://posthog.com/docs/migrate/migrate-from-amplitude",
    },
  },
  takeaway:
    "**Switch to PostHog if engineers own your analytics** and you want recordings, errors and feature flags beside your charts. It can also save money if you mostly track anonymous visitors, as long as you set a billing limit for each product on the first day. **Stay with Amplitude if product managers and marketers do most of the exploring**, or if nearly all your events belong to signed-in people, because PostHog charges far more for those. Stay too if you’re under 2 million events a month and price is the only reason to go. Amplitude is still free there.",
  feedback:
    "PostHog’s user feedback comes from people describing their own use on public forums. Its bug tracker is left out, because people go there when something is broken. We haven’t loaded the same events into both, so neither app has a grade for speed.",
  original: "amplitude",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "funnels",
      heading: "Can PostHog show me where people give up?",
      body: "You won’t lose your funnels by moving. PostHog and Amplitude both show how many people reach each step of a signup or a purchase, how many leave and how long the rest take. Both also open recordings of the people who left. What Amplitude does better: **it can name the leakiest or slowest step for you**. What to watch in PostHog: it ignores any step after the end of your date range. If people take a day or two to buy, extend the dates and count only the people who started in the period you care about. Otherwise your PostHog conversion rate will look worse than it is.",
      images: [
        {
          label: "PostHog",
          src: "/store-preview/guides/posthog/signup-funnel-posthog.webp",
          alt: "PostHog’s funnel with demo data: from the home page to the signup page to signing up, with the people lost at each step.",
        },
        {
          label: "Amplitude",
          src: "/store-preview/guides/posthog/funnel-amplitude.webp",
          alt: "Amplitude’s illustration of a conversion funnel from a welcome page to an upgrade.",
        },
      ],
      credit: [
        "The pictures show different sample data. We took PostHog’s in our own copy, with its demo data: of 403 people who viewed the home page, 42 reached the signup page and 21 signed up. Amplitude’s is a simplified illustration from ",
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
      body: "A recording can settle an argument that a chart can’t. PostHog and Amplitude both play back a visit beside a list of what the person did, and both can show console messages and network requests. What works well: PostHog **hides what people type into forms** before it leaves their browser, and so does Amplitude unless you loosen its setting. What doesn’t: other text on the page stays visible in both until you mask it. The makers’ pictures here show typed text too, which a real recording hides unless you change that setting. PostHog’s free plan covers 5,000 recordings a month to Amplitude’s 10,000, and both keep them for about a month.",
      images: [
        {
          label: "PostHog",
          src: "/store-preview/guides/posthog/replay-posthog.webp",
          alt: "A recorded visit to a camper van site in PostHog, beside a timed list of pages and clicks.",
        },
        {
          label: "Amplitude",
          src: "/store-preview/guides/posthog/replay-amplitude.webp",
          alt: "Amplitude’s illustration of a recorded checkout beside a timed list of events.",
        },
      ],
      credit: [
        "Pictures by the makers, with different sample data. PostHog’s is from ",
        {
          text: "its session replay page",
          href: "https://posthog.com/session-replay",
        },
        ". Amplitude’s is an illustration from ",
        {
          text: "its session replay page",
          href: "https://amplitude.com/session-replay",
        },
        ".",
      ],
    },
    {
      kind: "images",
      id: "experiments",
      heading: "Can PostHog test a change before everyone gets it?",
      body: "This is where PostHog’s free plan gives you more. Both apps let you turn a feature on for some people first, and both let you start an A/B test for free. What works well: **PostHog’s free plan shows you which version won** and how sure it is, and you can run several tests at once. Amplitude’s Free and Plus plans run one at a time. Amplitude’s guide lists its statistical tests on every plan, but its price page only includes experiment results from Growth, which you buy through its sales team. Ask what you’ll see before you rely on it. What to watch: PostHog counts how often your app asks about its flags. A million requests a month are free, and a busy site can pass that.",
      images: [
        {
          label: "PostHog",
          src: "/store-preview/guides/posthog/running-test-posthog.webp",
          alt: "A running test in PostHog’s demo data: two new versions, red and blue, against the original on two measures. One comparison has no result yet.",
        },
      ],
      credit: [
        "We took this picture in our own copy of PostHog, with its demo data. The test had 648 people and was still running, and these results show no winner. PostHog explains the numbers in ",
        {
          text: "its guide to reading results",
          href: "https://posthog.com/docs/experiments/analyzing-results",
        },
        ". Amplitude’s limits are on ",
        {
          text: "its pricing page",
          href: "https://amplitude.com/pricing",
        },
        ".",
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
      "**It depends on whether you know who people are.** At 10 million events a month, PostHog lists $324 if they’re all anonymous and $1,080 if they’re all tied to known people. Events from your own servers count as known unless you change a setting. Amplitude lists $720, or $576 a month if you pay yearly. At 2 million, Amplitude is free and PostHog costs about $50 to $248.",
      "Amplitude’s prices by volume",
      "https://amplitude.com/pricing.md",
    ],
    [
      "Can PostHog’s AI answer questions about my data?",
      "**Yes, if you use PostHog Cloud.** Ask in plain English and it builds the chart, writes the SQL or finds the recording, then explains what it found. The free plan includes 500 credits a month, and after that each credit costs a cent. It isn’t in the version you host yourself. Amplitude has AI agents on every plan too, including the free one.",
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
      "Is all of PostHog open source?",
      "**No, but most of it is.** The code for its enterprise features sits in its own folder, under a separate, proprietary license. The version you host yourself also leaves out paid features, such as audit logs, SAML sign-in and group analytics. Those come only with PostHog Cloud.",
      "PostHog’s license",
      "https://github.com/PostHog/posthog/blob/master/LICENSE",
    ],
    [
      "Should I host PostHog myself?",
      "**Only if you’re happy to be its administrator.** PostHog suggests a server with 16 GB of memory, has no numbered releases for it and says it’s unlikely to grow past a few hundred thousand events without serious work.",
      "What to know before hosting PostHog",
      "https://posthog.com/docs/self-host/open-source/disclaimer",
    ],
    [
      "How long does PostHog keep my data?",
      "**A year of events and up to 30 days of recordings on the free plan.** Paying as you go raises that to two years and up to 90 days. Amplitude’s free plan also gives you a year of data and a month of recordings, but saves only 10 charts. Its Plus plan has no chart limit.",
      "PostHog’s prices and limits",
      "https://posthog.com/pricing",
    ],
    [
      "Do I need a PostHog account to use the app from this Store?",
      "**Yes, a PostHog Cloud account.** The app opens your own project, and you can add mods such as Pin baseline, which shows how each number has changed since you pinned it.",
      "PostHog in the Store",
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
      "PostHog offers no paid support for your own copy, and leaves out features such as group analytics, audit logs and SAML sign-in.",
  },
  reports: [
    {
      name: "Amplitude",
      love: "People like **exploring a question in Amplitude** rather than staring at a fixed dashboard, and its generous free plan. One company says it’s the only analytics tool its whole team took to.",
      miss: "They miss **a gentler step up from the free plan**. Several describe a steep jump in price. One spent days getting to a useful chart.",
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
      love: "People like PostHog’s **free plan and having everything in one place**. Several also praise its AI, including one who doesn’t usually want AI in their tools.",
      miss: "They miss **the simpler PostHog of a few years ago**. Others gave up on running it themselves, and a few found it slow. We haven’t timed it.",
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
