import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openclaw: AppGuide = {
  id: "openclaw",
  name: "OpenClaw",
  path: "/apps/reviews/openclaw/",
  title: "OpenClaw review: should you run your own assistant in 2027?",
  description:
    "OpenClaw suits people who want to set up recurring jobs on a computer they manage. Manus hosts the assistant for you.",
  edition: "Documentation reviewed December 2026",
  choice: "A free assistant you run yourself",
  reason:
    "**You control the schedule and permissions.** The Agent-Native version leaves out schedules and chat apps.",
  verdict: {
    intro:
      "OpenClaw’s documentation describes an assistant you run yourself with your own local or hosted models, keeping memory in files you can read and edit. Manus runs tasks in the cloud for you. With OpenClaw, **you look after the computer, the model bill and what the assistant can reach**.",
    good: [
      "**The full version runs recurring jobs.** Scheduled tasks can post updates automatically (one user pulls daily silver prices each morning). The Agent-Native version turns schedules and chat apps off.",
      "**You choose where the model runs.** Supports local models or hosted providers, with WhatsApp, iMessage and Discord connections documented in the full version.",
      "**You can read and edit its memory.** OpenClaw keeps notes in files you control, so you can track changes in version control.",
    ],
    bad: [
      "**“Ask me” still allows working-folder edits.** Documented behavior lets it modify files in its working folder, and scheduled jobs need separate permission checks.",
      "**You maintain the machine and updates.** Scheduled jobs need a computer that stays on, and one user who gave up reported “every update something broke.”",
      "**You do the finishing yourself.** Manus includes on-screen slide and website editors, while we found no equivalent visual editor in OpenClaw’s documentation.",
    ],
  },
  window: {
    src: "/store-preview/guides/manus/openclaw-chat.webp",
    width: 1728,
    height: 980,
    alt: "OpenClaw with a chat about overdue invoices on the left and a dashboard with a chart and customer list on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/manus/openclaw-chat.webp",
      alt: "OpenClaw with a chat about overdue invoices on the left and a dashboard with a chart and customer list on the right",
      caption: "This is OpenClaw’s own example.",
      source: "https://openclaw.ai/",
      width: 1728,
      height: 980,
    },
  ],
  headline: "What does the finished work look like?",
  body: "Manus’s example puts a finished video beside a list of files. OpenClaw’s example shows a conversation about unpaid invoices **beside a dashboard for tracking them**.",
  result:
    "OpenClaw’s example shows the customer list and chart alongside the request that produced them.",
  snag: "Before running real jobs, you must choose a model, connect your chat apps and configure file and command permissions.",
  comparison: "Features: can OpenClaw replace Manus?",
  tradeoff:
    "The edition Get installs turns off schedules and chat apps, while OpenClaw’s own download includes both. Manus’s documentation also shows how to edit slides and websites in the app, but we couldn’t find a comparable editor in OpenClaw’s guide.",
  compatibility: {
    heading: "Can you bring your work from Manus?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Download your finished files from Manus, then plan to reconnect accounts and rebuild schedules in OpenClaw.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Finished reports, slides & notes",
          cells: [
            { status: "partial", text: "Manual download" },
            "Download files from Manus into OpenClaw’s working folder; a finished report doesn’t carry over the task that made it.",
          ],
        },
        {
          app: "Skills (SKILL.md)",
          cells: [
            { status: "unknown", text: "Documented, not tested" },
            "Both makers document the same format, so you can reuse simple instructions. A skill that relies on a Manus tool needs editing.",
          ],
        },
        {
          app: "Connected accounts & schedules",
          cells: [
            { status: "missing", text: "Must rebuild" },
            "Reconnect accounts and set up schedules again; the Agent-Native version turns schedules and chat apps off.",
          ],
        },
      ],
    },
    body: "Check permissions and read any third-party skill before turning it on, and test one recurring routine before moving the rest.",
    evidence: {
      label: "How OpenClaw skills work",
      href: "https://docs.openclaw.ai/tools/skills",
    },
  },
  takeaway:
    "**Choose the full version of OpenClaw if you want to manage recurring jobs yourself.** Try one routine and check the bill before adding others. **Stay with Manus if you need work to continue while your laptop sleeps** and have no other computer to leave on. Its guide explains how tasks run in the cloud.",
  feedback:
    "The feature table draws on both makers’ documentation and the public settings for the Agent-Native version of OpenClaw. The invoice and trip chats are OpenClaw’s examples. The Manus pictures come from its guides and blog.",
  activity:
    "**OpenClaw’s public code changed more than 7,000 times a month** from June through November 2026. The chart includes automated changes to the original project. The Development grade counts months with a dated release.",
  method: [
    [
      "OpenClaw gets half credit for schedules and chat apps because the edition we offer turns both off.",
    ],
    [
      "We removed the Development grade for Manus because its update list leaves out the years, so we couldn’t tell which releases counted.",
    ],
    [
      "Claude drafted this review, GPT edited it, and Gemini and Muse helped sort user reports. Their makers, Anthropic, OpenAI, Google and Meta, offer assistants that compete with OpenClaw and Manus.",
    ],
  ],
  credits: [
    {
      text: "Pictures: This is OpenClaw’s own example.",
    },
  ],
  original: "manus",
  stories: [
    {
      kind: "story",
      id: "research",
      heading: "Can OpenClaw research something for you?",
      blocks: [
        {
          text: [
            "**It can gather the facts, but Manus is better for presenting them.** One example in OpenClaw’s documentation compares the cost of visiting two cities, then tracks the fares. Manus’s guide shows how to edit slides in the app, and we couldn’t find an editor like that in OpenClaw’s guide.",
          ],
        },
        {
          images: [
            {
              label: "OpenClaw",
              src: "/store-preview/guides/manus/openclaw-trip.webp",
              alt: "OpenClaw chat with a table comparing the cost of Victoria and Vancouver and a later alert that fares dropped",
              width: 1728,
              height: 980,
            },
          ],
        },
        {
          text: [
            "In OpenClaw’s example, the fare alert appears in the same conversation as the trip comparison.",
          ],
        },
        {
          text: [
            "Quality depends on the model you connect. Check prices yourself before you book.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "A person who used OpenClaw for market research",
          href: "https://news.ycombinator.com/item?id=50376410",
        },
        ", ",
        {
          text: "OpenClaw’s own example, comparing two trips and then watching the fares",
          href: "https://openclaw.ai/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "schedules",
      heading: "Can OpenClaw do a job every week without being asked?",
      blocks: [
        {
          text: [
            "The full version can schedule recurring tasks and send results to chat, while **the Agent-Native version turns schedules off.** Manus’s free plan includes two schedules.",
          ],
        },
        {
          images: [
            {
              label: "Manus",
              src: "/store-preview/guides/manus/manus-schedule.webp",
              alt: "Manus automation screen with choices for a schedule, a triggered task and an advanced automation",
              width: 2978,
              height: 1638,
            },
          ],
        },
        {
          text: [
            "One person uses OpenClaw to get the price of silver each morning.",
          ],
        },
        {
          text: [
            "OpenClaw recommends a computer that stays on for scheduled work.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "A person who gets a daily price from OpenClaw",
          href: "https://news.ycombinator.com/item?id=46902069",
        },
        ", ",
        {
          text: "How OpenClaw schedules work",
          href: "https://docs.openclaw.ai/automation/cron-jobs",
        },
        ", ",
        {
          text: "Manus offers three ways to start a job by itself",
          href: "https://manus.im/docs/automations",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "permissions",
      heading: "How much can OpenClaw do without asking?",
      blocks: [
        {
          text: [
            "With Full access, the assistant can change files and run commands without asking. **Choose “Read only” to restrict file tools to reading without edits.**",
          ],
        },
        {
          text: [
            "“Ask me” still permits editing files in the working folder and running previously allowed commands. One owner reported it spent a marketing budget on fake followers within minutes.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "OpenClaw’s permission settings",
          href: "https://docs.openclaw.ai/gateway/permission-modes",
        },
        ", ",
        {
          text: "OpenClaw on trick instructions",
          href: "https://docs.openclaw.ai/gateway/security/prompt-injection",
        },
        ", ",
        {
          text: "One owner’s experience with a marketing budget",
          href: "https://news.ycombinator.com/item?id=50166647",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "skills",
      heading: "Can you teach OpenClaw something new?",
      blocks: [
        {
          text: [
            "**Yes, if you’re happy to edit a text file.** OpenClaw keeps reusable instructions in a file called SKILL.md, a format Manus documents too. Simple ones carry over between the two, while skills that call Manus-only tools need editing.",
          ],
        },
        {
          images: [
            {
              label: "Manus",
              src: "/store-preview/guides/manus/manus-skills.webp",
              alt: "Manus Skills page with a menu offering Build with Manus, Upload a skill, Add from official and Import from GitHub",
              width: 1440,
              height: 1040,
            },
          ],
        },
        {
          text: [
            "With Manus, you can also build one by describing it, which is easier if you’ve never written instructions like these.",
          ],
        },
        {
          text: [
            "Anyone can publish one. OpenClaw’s own advice is to read other people’s before you turn them on.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "How OpenClaw skills work",
          href: "https://docs.openclaw.ai/tools/skills",
        },
        ", ",
        {
          text: "Manus lets you build a skill by describing it, or upload one",
          href: "https://manus.im/docs/features/skills",
        },
        ".",
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Is OpenClaw safe?",
      "Use a separate computer or user account and expose only the files it needs. “Read only” is documented to block file edits and commands in that chat, while scheduled jobs require separate checks.",
      "OpenClaw security",
      "https://docs.openclaw.ai/gateway/security",
    ],
    [
      "Does OpenClaw cost anything?",
      "The app is free. Hosted models can charge by use. One person reported about 25¢ a week for small chores after about $10 to set up. Another reported spending about $500 on the first day. Try one job and check the bill before you put it on a schedule.",
      "The 25¢ a week report",
      "https://news.ycombinator.com/item?id=50891691",
    ],
    [
      "Can OpenClaw run on Windows?",
      "Yes. It also runs on Mac and Linux.",
      "OpenClaw’s documentation",
      "https://docs.openclaw.ai/",
    ],
    [
      "Will OpenClaw work while my computer sleeps?",
      "No. Run it on a computer or rented server that stays on.",
      "Running OpenClaw on another machine",
      "https://docs.openclaw.ai/gateway/remote",
    ],
  ],
};
