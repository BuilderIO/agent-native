import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openclaw: AppGuide = {
  id: "openclaw",
  name: "OpenClaw",
  path: "/apps/reviews/openclaw/",
  title: "OpenClaw review: Should you run your own assistant in 2027?",
  description:
    "OpenClaw runs an AI assistant on a computer you manage, and the edition you choose determines whether it can work on a schedule.",
  edition: "Documentation reviewed December 2026",
  choice: "A free assistant you run yourself",
  reason:
    "OpenClaw’s own download can run jobs on a schedule and send the results to a chat app. The Agent-Native edition turns both features off.",
  verdict: {
    intro:
      "OpenClaw is a free assistant that runs on your own computer, with a model you choose. If you want a report waiting every morning, think about **what happens while your laptop is asleep**.",
    good: [
      "**The full version can send updates to chat apps.** OpenClaw documents connections to WhatsApp, iMessage and Discord.",
      "**You choose where the model runs.** Models can run on your own computer or at a provider you choose.",
      "**You can read and edit its memory.** OpenClaw keeps notes in files you control, so you can track changes in version control.",
    ],
    bad: [
      "**The edition here is cut down.** Agent-Native’s edition has schedules and chat apps turned off. You pay any model usage charges, and you decide what the assistant can reach.",
      "**“Ask me” still allows working-folder edits.** It can modify files there, and scheduled jobs need separate permission checks.",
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
      source: "https://openclaw.ai/",
      width: 1728,
      height: 980,
    },
  ],
  headline: "What does the finished work look like?",
  body: "**OpenClaw can keep the result beside the conversation.** In its invoice example, you can check the customer list and chart against what you asked for.",
  result:
    "Manus shows a finished video alongside the files it made. For slides and websites, it also gives you an editor to make changes yourself.",
  snag: "We couldn’t find a similar editor in OpenClaw’s documentation. If you often make the final changes by hand, Manus is the better fit.",
  comparison: "Features: can OpenClaw replace Manus?",
  tradeoff:
    "**The edition Get installs turns schedules and chat apps off; OpenClaw’s own download includes both.** Manus documents editing slides and websites in the app, but no comparable editor appears in OpenClaw’s guide.",
  compatibility: {
    heading: "Can you bring your work from Manus?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "You can keep the files Manus made. To run the same jobs on a schedule, you’ll need OpenClaw’s own download and time to set them up again.",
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
            "Both makers document the same format. We haven’t tested moving skills between the two. Expect to edit any that use a Manus tool.",
          ],
        },
        {
          app: "Connected accounts & schedules",
          cells: [
            { status: "missing", text: "Must rebuild" },
            "**Reconnect accounts and set up schedules again**; the Agent-Native version turns schedules and chat apps off.",
          ],
        },
      ],
    },
    body: "**Check permissions and read any third-party skill** before turning it on, and test one recurring routine before moving the rest.",
    evidence: {
      label: "How OpenClaw skills work",
      href: "https://docs.openclaw.ai/tools/skills",
    },
  },
  takeaway:
    "**Choose the full version of OpenClaw if you want to manage recurring jobs yourself.** Try one routine and check the bill before adding others.\n\n**Stay with Manus if you need work to continue while your laptop sleeps** and have no other computer to leave on. Manus runs them in the cloud.",
  feedback:
    "The feature table draws on both makers’ documentation and the public settings for the Agent-Native version of OpenClaw. The invoice and trip chats are OpenClaw’s examples. The Manus pictures come from its guides and blog.",
  activity:
    "**OpenClaw’s public code changed more than 7,000 times a month** from June through November 2026. The chart includes automated changes to the original project. The Development grade counts months with a dated release.",
  method: [
    [
      "OpenClaw gets half credit for schedules and chat apps because the edition we offer turns both off.",
    ],
    [
      "9to5Mac reported the Manus desktop launch on March 17, 2026. Homebrew recorded updates from May through November. We couldn’t verify four other months, so we left Development ungraded.",
    ],
    [
      "Claude drafted this review, GPT edited it, and Gemini and Muse helped sort user reports. Their makers, Anthropic, OpenAI, Google and Meta, offer assistants that compete with OpenClaw and Manus.",
    ],
  ],
  original: "manus",
  notes: {
    "research-many": "Both apps can divide a large job among helpers.",
    mcp: "Both apps can connect to outside tools through MCP, a shared standard for doing so.",
    "local-files":
      "Manus needs its desktop app for this. OpenClaw works with files on your computer.",
    "signed-in-sites":
      "Manus uses a browser extension and asks you to approve each session. OpenClaw can use your own Chrome in two ways, and only one of them asks first.",
    "slides-websites":
      "OpenClaw can write the files, but it has no visual editor for them.",
    schedules:
      "The free Manus plan allows two schedules. OpenClaw from its own site can run scheduled tasks. The Agent-Native version has schedules turned off.",
    "chat-apps":
      "Manus takes requests from Telegram, Slack and email. OpenClaw from its own site can take requests from chat apps. The Agent-Native version of OpenClaw has chat apps turned off.",
    "laptop-closed":
      "OpenClaw needs a machine that stays on. Run it on a server or another computer.",
    "separate-browser":
      "Manus browses on its cloud computer. OpenClaw uses its own browser profile.",
    skills:
      "Manus and OpenClaw save skills in the same open format. A skill that relies on a Manus tool needs editing.",
    "other-models":
      "In Manus, you add your own developer key, which is in beta. In OpenClaw, you choose the model yourself.",
  },
  stories: [
    {
      kind: "story",
      id: "research",
      heading: "Can OpenClaw research something for you?",
      blocks: [
        {
          text: [
            "**It can gather the facts, but Manus is better for presenting them.** One example in OpenClaw’s documentation compares the cost of visiting two cities, then tracks the fares.",
          ],
        },
        {
          text: [
            "Manus includes on-screen slide and website editors; we found no equivalent visual editor in OpenClaw.",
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
            "If you want the follow-up fare alerts in a chat app, you’ll need OpenClaw’s own download and a computer that stays on.",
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
      heading: "Can it run a weekly job on its own?",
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
            "**“Ask me” still allows some changes.** It can edit files in the working folder and run commands you’ve already allowed.",
          ],
        },
        {
          text: [
            "Check scheduled jobs separately. One owner said the assistant spent a marketing budget on fake followers within minutes.",
          ],
        },
        {
          text: ["We can’t say which permissions were in effect."],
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
            "**Yes, if you’re comfortable writing instructions in a text file.** OpenClaw and Manus both document a file called SKILL.md.",
          ],
        },
        {
          text: [
            "A simple set of instructions is a good place to start. If a step calls a tool only Manus has, you’ll need to rewrite it.",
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
      "The app is free; hosted models can charge by use. One person reported about 25¢ a week for small chores after about $10 to set up, another about $500 on the first day, so try one job and check the bill before scheduling it.",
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
