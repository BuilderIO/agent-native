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
      "**The full version can run recurring jobs.** OpenClaw’s guide explains how to put a task on a schedule. One person gets the price of silver every morning. The Agent-Native version leaves out schedules and chat apps.",
      "**You choose where the model runs.** OpenClaw’s guide describes using a local model or a hosted provider. The full version lists WhatsApp, iMessage and Discord among its chat connections.",
      "**You can read and edit its memory.** OpenClaw keeps notes in files you control. One person keeps a history of those files so they can see what changed.",
    ],
    bad: [
      "**Check what “Ask me” allows.** OpenClaw’s guide says it can still change files in its working folder. Check permissions for scheduled jobs separately.",
      "**You have to look after it.** OpenClaw’s guide recommends a computer that stays on for scheduled jobs. “Every update something broke,” says one person who gave up.",
      "**You do the finishing yourself.** Manus shows how to edit slides and websites on screen. We found no equivalent visual editor in OpenClaw’s documentation.",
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
  snag: "OpenClaw’s setup guide asks you to choose a model and connect the chat apps you want. You also need to decide which permissions to give it.",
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
            "OpenClaw’s own example compares the cost of visiting two cities, then tracks the fares. **If you need to present your research**, Manus’s guide shows how to edit slides in the app.",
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
            "**On the plus side:** In OpenClaw’s example, the fare alert appears in the same conversation as the trip comparison.",
          ],
        },
        {
          text: [
            "**Falls short:** Quality depends on the model you connect. Check prices yourself before you book.",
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
            "OpenClaw’s guide explains how to schedule a recurring task in the full version and send the result to a chat. **The Agent-Native version has schedules turned off.** Manus’s free plan allows two schedules.",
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
            "**On the plus side:** One person uses OpenClaw to get the price of silver each morning.",
          ],
        },
        {
          text: [
            "**The catch:** OpenClaw recommends a computer that stays on for scheduled work.",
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
            "OpenClaw’s guide says that with Full access, the assistant can change files and run commands without asking. **Choose “Read only” to let its file tools read files in the working folder without changing them.**",
          ],
        },
        {
          text: [
            "**The catch:** OpenClaw’s guide says “Ask me” still lets it edit files in its working folder and run commands you’ve already allowed. One owner says it spent a marketing budget on fake followers within minutes.",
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
            "OpenClaw’s guide describes a skill as a set of instructions for a job. Both makers document the same SKILL.md format, so you can reuse simple instructions. A skill that calls a tool only Manus has will need editing.",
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
            "**On the plus side:** OpenClaw’s guide shows how to put a short set of instructions in a text file called SKILL.md.",
          ],
        },
        {
          text: [
            "**Falls short:** Anyone can publish one. OpenClaw’s own advice is to read other people’s before you turn them on.",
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
      "Start with a separate computer or user account and give it only the files it needs. OpenClaw’s guide says “Read only” stops file edits and commands in that chat. Check scheduled jobs separately.",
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
