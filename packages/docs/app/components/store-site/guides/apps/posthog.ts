import { cloudPerformance } from "../amplitude-cloud";
import { posthogSignupFunnel } from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const posthog: AppGuide = {
  id: "posthog",
  name: "PostHog",
  path: "/apps/reviews/posthog/",
  quickTake:
    "Estimate **PostHog** Cloud costs using the share of events tied to known users. Anonymous events cost less.",
  title: "PostHog review: Can it replace Amplitude?",
  description:
    "PostHog helps engineers trace a drop in signups from a chart to a recorded visit and assign an error to a teammate.",
  edition:
    "Reviewed December 2026 · PostHog Cloud · Documentation, user reports and self-hosted speed tests",
  choice: "A mostly open source Amplitude alternative for engineering teams",
  reason:
    "PostHog is an analytics service for engineering teams: charts, session recordings, error tracking and feature flags in one place. It suits teams whose engineers investigate problems in their signup flow, because a funnel step links straight to the recording of someone who left. Moving from Amplitude means rebuilding your saved charts and dashboards.",
  window: {
    src: "/store-preview/apps/posthog.webp",
    width: 1644,
    height: 1164,
    alt: "PostHog’s HogFlix documentation dashboard with active viewers, viewing trends and a free-trial funnel (example data)",
    caption: "PostHog’s documentation dashboard (example data).",
  },
  slides: [
    {
      src: "/store-preview/guides/posthog/dashboard-posthog.webp?v=8ba03473d9ed",
      alt: "A PostHog dashboard with weekly signups, signups by country, an activation chart and a new-user retention table (example data)",
      caption: "Key metrics dashboard (example data).",
      width: 1632,
      height: 1020,
    },
  ],
  verdict: {
    intro:
      "A funnel shows where signups drop off. **PostHog** lets you watch a recording of what happened at that step.",
    good: [
      "**You can assign an error to an engineer.** Both services let you jump from a funnel to session recordings, and PostHog also groups errors into assignable issues.",
      "**You can start without a card.** Collection stops at the free limit with no card on file, preventing surprise bills (though new events are dropped until the allowance renews).",
      "**Most of the code is MIT licensed.** You can self-host PostHog if data must stay on your servers, though several enterprise features are excluded.",
    ],
    bad: [
      "**A simple dashboard comes with a long menu.** Charts share space with surveys, feature flags and error tracking. If you only need a visitor count, that can be a lot to learn.",
      "**Hosting it yourself makes you the administrator.** You install it, keep it updated and fix it when it breaks, because PostHog doesn’t offer paid support for your own copy. Some features are missing too, such as grouping your numbers by customer company.\n\nPostHog recommends its hosted service for most companies and says your own copy is unlikely to cope with more than a few hundred thousand events without a lot of extra work.",
      "**Moving your history takes more than a free account.** PostHog requires a paid plan to import Amplitude events, even though the import itself is free. You’ll need to rebuild saved charts and dashboards.",
    ],
  },
  hideOriginalGallery: true,
  headline: "Will PostHog feel like home after Amplitude?",
  body: "**The charts will look familiar to Amplitude users.** The harder part is finding them among PostHog’s tools for recordings, errors and feature flags.",
  result:
    "If signups fall after a release, start with the funnel. Find the step where people left, then watch a recording to see what happened just before they gave up.",
  snag: "One user who had recommended PostHog for its simplicity later found it easier to ask Claude to make changes than to find the controls. Ask a teammate who uses Amplitude every day to try rebuilding one chart in PostHog.",
  comparison: "Features",
  tradeoff:
    "**Consider which people you want to follow.** PostHog’s free plan lets you save groups based on what people did, such as visiting the signup page without finishing. Amplitude lists saved groups on Plus.\n\nPostHog’s free plan has basic paths. Advanced path features, such as grouping similar pages, need the paid plan, so check whether the basic view shows the journey you want to see.",
  performance: cloudPerformance.summary,
  compatibility: {
    heading: "Can you bring your Amplitude history to PostHog?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**You’ll need a paid PostHog plan to bring over past events.** Even then, you’ll have to rebuild charts, dashboards and saved groups.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Historical Amplitude events",
          cells: [
            { status: "partial", text: "Paid plan required" },
            "**PostHog says the import itself is free** and covers up to a year at a time. Large projects may need a manual export.",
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
    body: "**Self-hosted PostHog took in our made-up Amplitude export.** All 10 events and all 5 users arrived, and all 248 property checks passed, dates included. Times were stored a few milliseconds late. Every event showed the importer’s own system version (12.0.0) as the visitor’s OS version, so OS version data is wrong after an import. We added the import worker by hand and used our own local file storage, so a standard install may behave differently. We didn’t test Amplitude’s direct API route, PostHog Cloud, groups or importing twice.\n\n**Run both services side by side before you compare totals.** PostHog says it filters out bots by default while Amplitude doesn’t, so visitor counts can differ.",
    evidence: {
      label: "PostHog’s guide to moving from Amplitude",
      href: "https://posthog.com/docs/migrate/migrate-from-amplitude",
    },
  },
  takeaway:
    "**Choose PostHog if engineers investigate problems in your signup flow.** They can check recordings, assign errors and try a fix with a feature flag.\n\nBefore switching, estimate the bill using the share of events tied to identified people. Self-hosted PostHog passed 263 of 273 import checks, but all 10 events showed the importer’s OS version instead of the visitor’s.\n\n**Stay with Amplitude if the team already relies on its dashboards** and the free plan covers your needs. You can record more visits for free, and you won’t have to rebuild those charts.",
  feedback:
    "We used the makers’ documentation for PostHog Cloud and Amplitude features, prices and migration limits. The Amplitude import result comes from a copy of PostHog we host ourselves. The replay and funnel pictures are captures from our own server running PostHog's demo project with sample data.\n\nUser feedback excludes bug trackers. Last updated December 2026.",
  original: "amplitude",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "funnels",
      heading: "Where do people drop out of signup?",
      body: "**The biggest drop in PostHog’s sample funnel comes before the signup form.** Of 403 homepage visitors, 42 reached the signup page and 21 signed up.\n\nFrom that first drop, you can open recordings of visits that ended before signup and see what people clicked on the homepage.\n\n**Don’t expect your numbers to match Amplitude’s at first.** PostHog ignores steps completed after the chart’s end date, so a Friday signup that converts on Saturday drops out of a chart ending Friday.",
      images: [
        {
          label: "PostHog",
          detail: "Homepage to signup funnel (sample data)",
          src: "/store-preview/guides/amplitude/funnel-posthog.webp?v=9e04fce4cda8",
          alt: "A PostHog chart of how many people went from the homepage to the signup page and then signed up",
          width: 1624,
          height: 928,
        },
      ],
      clip: posthogSignupFunnel,
    },
    {
      kind: "story",
      id: "experiments",
      heading: "Can PostHog test a change before everyone gets it?",
      blocks: [
        {
          text: [
            "**Yes, and PostHog’s free plan is the easier place to start.** A feature flag shows a change to just some visitors, and PostHog shows ",
            {
              text: "how to compare the results",
              href: "https://posthog.com/docs/experiments/analyzing-results",
            },
            ". Its free allowance covers a million flag requests a month.",
          ],
        },
        {
          text: [
            "Amplitude lists one active experiment at a time on Free and Plus. Its ",
            { text: "pricing page", href: "https://amplitude.com/pricing" },
            " offers the results chart only on Growth and Enterprise.",
          ],
        },
        {
          text: [
            "The picture shows PostHog’s own results screen, running locally on made-up sample data: the original checkout converted at 25.00%, a one-step variant at 32.95% and an express variant at 29.55%. The figures illustrate the screen, not real shoppers.",
          ],
        },
        {
          images: [
            {
              label: "PostHog",
              detail: "Experiment results (sample data)",
              src: "/store-preview/guides/posthog/posthog-experiment.png",
              alt: "PostHog experiment results titled Checkout layouts (sample data), comparing the original checkout at 25.00% completed with a one-step variant at 32.95% and an express variant at 29.55%",
              width: 1432,
              height: 1078,
            },
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "session-replay",
      heading: "Can I jump to the click that went wrong?",
      body: "**PostHog marks clicks on the orange timeline.** Select a recording from the list beside the player and jump straight to a click.\n\nBoth PostHog and Amplitude mask what people type into forms by default, while other text on the page can still appear.\n\nWe ran PostHog locally with sample data. Four seconds into this eleven-second visit, the pointer is on the file the visitor opened.",
      images: [
        {
          label: "PostHog",
          src: "/store-preview/guides/posthog/replay-posthog.webp",
          alt: "PostHog session replay of a made-up Hedgebox file-manager visit beside the recordings list, paused at 00:04 of 00:11 with click marks on the timeline (sample data)",
        },
      ],
    },
  ],
  questions: [
    [
      "What happens when I pass PostHog’s free limit?",
      "**Without a card, PostHog stops collecting and you aren’t charged.** With a card, you pay for extra usage. Set a billing limit for each product that allows one.\n\nPostHog says you can’t cap the cost of keeping logs longer. Anything over your limit is lost for good once a short grace period ends.",
      "PostHog’s billing limits",
      "https://posthog.com/docs/billing/limits-alerts",
    ],
    [
      "Will PostHog cost less than Amplitude?",
      "**Identified events cost more than anonymous ones.** At 5 million events a month, PostHog’s published rates work out to about $153 if all are anonymous or $560 if all are identified. Server events count as identified by default.\n\nAmplitude lists $281 per month for the same volume, or $225 a month billed yearly.",
      "PostHog’s event rates",
      "https://posthog.com/product-analytics/pricing",
    ],
    [
      "How long does PostHog keep my data?",
      "**A year of events and up to 30 days of recordings on the free plan.** Paying as you go raises that to two years and up to 90 days. Amplitude’s free plan also gives you a year of data and a month of recordings, but saves only 10 charts.\n\nIts Plus plan has no chart limit.",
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
      "**Yes, on PostHog Cloud** once an administrator enables PostHog AI. It builds charts, writes SQL and finds recordings from plain-English questions, with 500 free credits a month and 1¢ per extra credit.\n\nIt isn’t available in the self-hosted edition. Amplitude includes AI agents on every plan, including Free.",
      "What PostHog AI can do",
      "https://posthog.com/docs/posthog-ai",
    ],
    [
      "Does PostHog train AI on my data?",
      "**On its US servers it can, unless you opt out.** An administrator can turn that off in the organization’s settings. It’s off by default on the EU servers.\n\nPostHog says it makes that data anonymous first and doesn’t let other companies train on it. Its AI features do pass your data to Anthropic, OpenAI and Google, and an administrator can turn them off.\n\nAmplitude says it doesn’t use your data to train generative AI or models shared between customers.",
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
    "event-charts":
      "Amplitude and PostHog chart how often an event happens over time and break it down by a property. Amplitude\u2019s free plan saves up to ten charts.",
    dashboards:
      "Amplitude and PostHog keep several charts together on one page you can share with teammates. In Amplitude, public links for people without an account need a Startups, Growth or Enterprise plan.",
    "conversion-funnels":
      "Match the step order and time window before comparing rates.",
    "retention-windows": "Amplitude and PostHog both have retention charts.",
    "export-data":
      "Amplitude and PostHog export a chart\u2019s numbers as a CSV file.",
    "user-paths":
      "Amplitude calls this Journeys. PostHog\u2019s free plan has basic paths. Advanced path features, such as grouping similar pages, need the paid plan.",
    "session-replay":
      "No app here can replay a visit from before you turned recording on.",
    "feature-flags":
      "Amplitude and PostHog include feature flags on their free plans.",
    "replay-masking":
      "Both PostHog and Amplitude mask what people type into forms by default, while other text on the page can still appear.",
    "behavioral-cohorts":
      "Amplitude lists saved cohorts as a paid feature, but we saved one in a new free workspace on December 28.",
    "error-tracking":
      "Amplitude shows errors inside a recording and lets you chart them. PostHog also groups them into issues you can assign and resolve.",
    "user-activity":
      "Both open one person and list their events. Amplitude groups them by session, newest first. PostHog also lets you search and filter them.",
    "source-code":
      "Most of PostHog is MIT licensed. Its enterprise features have a separate, proprietary license.",
    "self-hosting":
      "PostHog offers no paid support for your own copy, and leaves out features such as group analytics and dashboard subscriptions.",
  },
  reports: [
    {
      name: "Amplitude",
      love: "One company got **the whole team using Amplitude**, from engineers to designers. Another user liked the generous free plan.",
      miss: "One person found the **jump in price** steep. Another found partial name searches returning no results even when matches exist.",
      quotes: [
        {
          text: "Amplitude has been the only analytics product that we've gotten the whole team using (operators, engineers, designers, product).",
          emphasis:
            "the whole team using (operators, engineers, designers, product)",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28371579",
        },
        {
          text: "The only negative I have found is their pricing which is free up to quite a generous level to be honest but then it suddenly becomes really expensive.",
          emphasis: "then it suddenly becomes really expensive",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35465785",
        },
        {
          text: "Partial or prefix searches (e.g., first name or email prefix) return no results, even when matching users exist.",
          emphasis: "return no results, even when matching users exist",
          source: "Amplitude community, 2026, on finding a person",
          href: "https://community.amplitude.com/discussion/16983/support-partial-matching-in-user-profile-search",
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
          emphasis: "we have never paid a penny",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50396423",
        },
        {
          text: "I'm normally not a fan of AI being shoved into products but I love it in PostHog.",
          emphasis: "I love it in PostHog",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48848707",
        },
        {
          text: "Last time I used PH, I found myself not finding the things I needed so ended up connecting the mcp and asking claude to change things for me.",
          emphasis: "I found myself not finding the things I needed",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48848623",
        },
        {
          text: "My experience with self-hosted solution (Posthog) was really bad and we had to switch to their cloud-based option.",
          emphasis: "was really bad and we had to switch",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35567433",
        },
      ],
    },
  ],
};
