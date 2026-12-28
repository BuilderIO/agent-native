import { openclawSkills } from "../clips";
import { manusPerformance } from "../manus-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openclaw: AppGuide = {
  performance: manusPerformance.summary,
  id: "openclaw",
  name: "OpenClaw",
  path: "/apps/reviews/openclaw/",
  quickTake:
    "Choose **OpenClaw** if you want to read and edit what your assistant remembers in ordinary files.",
  title: "OpenClaw review 2027: A free Manus alternative",
  description:
    "OpenClaw runs an AI assistant on a computer you manage, and the edition you choose determines whether it can work on a schedule.",
  edition: "Documentation reviewed December 2026",
  choice: "A free Manus alternative you run yourself",
  reason:
    "OpenClaw’s own download can run jobs on a schedule and send the results to a chat app. Scheduled tasks and chat app connections aren’t available in the OpenClaw version you get in Agent-Native.",
  verdict: {
    intro:
      "Overnight reports need a computer that stays awake. The Agent-Native edition of **OpenClaw** disables scheduling altogether.",
    good: [
      "**The full version can send updates to chat apps.** OpenClaw documents connections to WhatsApp, iMessage and Discord.",
      "**You choose where the model runs.** Models can run on your own computer or at a provider you choose.",
      "**You can read and edit its memory.** OpenClaw keeps notes in files you control, so you can track changes in version control.",
    ],
    bad: [
      "**The edition here is cut down.** Agent-Native’s edition has schedules and chat apps turned off. You pay any model usage charges, and you decide what the assistant can reach.",
      "**“Ask me” still allows working-folder edits.** It can modify files there, and scheduled jobs have separate permissions.",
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
  slides: [],
  hideOriginalGallery: true,
  headline: "What does the finished work look like?",
  body: "**OpenClaw can keep the result beside the conversation.** In its invoice example, you can check the customer list and chart against what you asked for.",
  result:
    "Manus also keeps finished files alongside the task, and gives you an editor to change slides and websites yourself.",
  snag: "We couldn’t find a similar editor in OpenClaw’s documentation. If you often make the final changes by hand, Manus is the better fit.",
  comparison: "Features: can OpenClaw replace Manus?",
  tradeoff:
    "**The version you install here turns schedules and chat apps off; OpenClaw’s own download includes both.** Manus documents editing slides and websites in the app, but no comparable editor appears in OpenClaw’s guide.",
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
            { status: "partial", text: "8 of 10 matched exactly" },
            "OpenClaw read all 10 local skill files from Anthropic. It left off the final line break in two descriptions but kept all the instructions. We didn’t run the skills or move them from Manus.",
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
    body: "**Third-party skills are user-published and run with your assistant’s access.** OpenClaw’s own docs warn that even “Ask me” allows edits inside the working folder, while scheduled jobs run under separate permissions.",
    evidence: {
      label: "How OpenClaw skills work",
      href: "https://docs.openclaw.ai/tools/skills",
    },
  },
  takeaway:
    "**Choose OpenClaw’s own download for recurring jobs.** The Agent-Native edition turns scheduling off. Hosted model costs vary sharply by model, from about 25¢ a week on a low-cost model to about $500 in one user’s first day on an expensive one.\n\n**Stay with Manus if you need work to continue while your laptop sleeps** and have no other computer to leave on. Manus runs them in the cloud.",
  feedback:
    "The feature table draws on both makers’ documentation and the public settings for the Agent-Native version of OpenClaw. The invoice and trip chats are OpenClaw’s examples. The Manus pictures come from its guides.",
  activity:
    "**OpenClaw’s public code changed more than 7,000 times a month** from June through November 2026. The chart includes automated changes to the original project. The Development grade counts months with a dated release.",
  method: [
    [
      "OpenClaw earned no points for schedules or chat apps because the version you install here turns both off.",
    ],
    [
      "Manus’s blog and Homebrew show updates in at least 11 of the 12 months. We couldn’t confirm that January’s update reached everyone.",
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
      heading: "Can OpenClaw compare travel costs and track fares?",
      blocks: [
        {
          text: [
            "**OpenClaw can keep watching fares after it compares two trips.** Its documentation shows a cost comparison for Victoria and Vancouver followed by an alert when prices drop.",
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
          text: ["Research quality and speed depend on the model you connect."],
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
      id: "browser-and-models",
      heading: "Can OpenClaw use your browser logins or a local model?",
      blocks: [
        {
          text: [
            "**Yes, it uses its own browser profile by default and lets you choose local or hosted models.** You can also ",
            {
              text: "connect your own Chrome in two ways",
              href: "https://docs.openclaw.ai/tools/browser/profiles",
            },
            ", though only one asks before each session, whereas Manus’s browser extension asks each time.",
          ],
        },
        {
          text: [
            "For models, users report a steep trade-off between speed and cost. Local models can feel slow on a laptop without the right setup, while frontier hosted models can burn through tokens quickly even on short prompts.",
          ],
        },
        {
          text: [
            "The Agent-Native edition keeps its gateway on loopback with token auth, stores state in its own folder instead of touching an existing OpenClaw setup, and disables schedules, chat channels, hooks, Tailscale and auto-updates.",
          ],
        },
        {
          images: [
            {
              label: "OpenClaw",
              detail: "Models settings",
              src: "/store-preview/guides/openclaw/openclaw-model-picker.webp?v=52ca00cf29",
              alt: "OpenClaw Settings Models page in an isolated local profile showing 15 unconnected hosted providers including OpenAI, Anthropic, Google and Copilot above the local Pull a Model section for Ollama and llmman, with no account connected and no prompt sent",
              width: 1532,
              height: 2318,
            },
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "OpenClaw browser profiles",
          href: "https://docs.openclaw.ai/tools/browser/profiles",
        },
        ", ",
        {
          text: "Agent-Native OpenClaw local launch settings",
          href: "https://github.com/BuilderIO/agent-native-desktop/blob/6ac2ceae04dee9a441ae0492efcfe989985a38af/apps/desktop/src/electron/localWeb/openclaw.ts#L19-L99",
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
              label: "OpenClaw",
              src: "/store-preview/guides/manus/openclaw-schedule.webp",
              alt: "OpenClaw automation for weekly telescope news, active on a Monday morning schedule to a chat, with no activity yet",
              width: 2880,
              height: 860,
            },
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
          images: [
            {
              label: "OpenClaw",
              src: "/store-preview/guides/manus/openclaw-access.webp",
              alt: "OpenClaw permissions menu with Agent default, Read only, Ask me, Auto-review and Full access choices",
              width: 1584,
              height: 778,
            },
          ],
        },
        {
          text: [
            "**“Ask me” still allows some changes.** It can edit files in the working folder and run commands you’ve already allowed.",
          ],
        },
        {
          text: [
            "**Scheduled jobs have their own permissions.** One owner said the assistant spent a marketing budget on fake followers within minutes.",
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
      heading: "Can I reuse a Manus skill in OpenClaw?",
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
              label: "OpenClaw",
              src: "/store-preview/guides/manus/openclaw-skills.webp",
              alt: "OpenClaw Skills page with 58 installed skills and categories for integrations, automation and research",
              width: 2880,
              height: 1800,
            },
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
      clip: openclawSkills,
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
      "**Use a separate computer or user account and expose only the files it needs.** Read any third-party skill before enabling it. It can include scripts. “Read only” is documented to block file edits and commands in that chat, while scheduled jobs use separate permissions.",
      "OpenClaw security",
      "https://docs.openclaw.ai/gateway/security",
    ],
    [
      "Does OpenClaw cost anything?",
      "**The app is free, but hosted models charge by use.** One person reported about 25¢ a week for small chores after about $10 to set up, while another spent about $500 on the first day with an expensive model.",
      "The 25¢ a week report",
      "https://news.ycombinator.com/item?id=50891691",
    ],
    [
      "Can OpenClaw run on Windows?",
      "**Yes, as well as Mac and Linux.**",
      "OpenClaw’s documentation",
      "https://docs.openclaw.ai/",
    ],
    [
      "Will OpenClaw work while my computer sleeps?",
      "**No.** Run it on a computer or rented server that stays on.",
      "Running OpenClaw on another machine",
      "https://docs.openclaw.ai/gateway/remote",
    ],
    [
      "Can I add a missing tool to OpenClaw?",
      "**Check before sending and Copy a handoff are ready to use as mods.** Check before sending pauses prompts that match risky shell, git, credential or publishing patterns, and Copy a handoff creates an editable summary of your first request and latest two turns with recognized secrets redacted.",
      "What mods are",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "Manus",
      love: "Exploring ideas and deep research. One user calls it “a superior agent for RESEARCH”.",
      miss: "Unpredictable credit costs and uneven conclusions. One person says it “ends up being expensive”, and another found its research conclusions “strange to say the least at times”.",
      quotes: [
        {
          text: "It is a superior agent for RESEARCH. To use it for other purposes is wasting its strength.",
          emphasis: "a superior agent for RESEARCH",
          source: "Bluesky, May 2026",
          href: "https://bsky.app/profile/barrylavallee.bsky.social/post/3ml6wxwqlq22y",
        },
        {
          text: "Of course Manus has a wrapper around this w some token system, but it ends up being expensive",
          emphasis: "but it ends up being expensive",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49260781",
        },
        {
          text: "Manus did its research but its conclusions were... strange to say the least at times.",
          emphasis: "its conclusions were... strange to say the least",
          source: "Bluesky, March 2026",
          href: "https://bsky.app/profile/fwogcarf.bsky.social/post/3mi3rwceco42j",
        },
      ],
    },
    {
      name: "OpenClaw",
      love: "Small daily chores and a memory they own. One person runs to-do lists and vocabulary practice for “about 25¢ per week”, and another says they have been “pretty happy about it” after a month.\n\nAnother likes keeping its memory in version control where they can read and edit it.",
      miss: "Reliability, tinkering and token burn. One person says “it seems to fall apart when you give it any real work”, and another calls balancing model cost and intelligence “exhausting”.\n\nOf a first day with an expensive model, another says “it costs me ~$500”.",
      quotes: [
        {
          text: "now it uses about 25¢ per week",
          emphasis: "now it uses about 25¢ per week",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50891691",
        },
        {
          text: "I have been using OpenClaw bot for about a month now, and I have been pretty happy about it.",
          emphasis: "I have been pretty happy about it",
          source: "Bluesky, March 2026",
          href: "https://bsky.app/profile/shayonpal.com/post/3mgnnyfl24s2z",
        },
        {
          text: "Sometimes the fight against the model is exhausting in openclaw. The main model you choose is a balance of intelligence and cost. Which is a good balance most of the time, till it is not.",
          emphasis: "the fight against the model is exhausting",
          source: "Bluesky, March 2026",
          href: "https://bsky.app/profile/sandipb.net/post/3mgoizo6nrm2z",
        },
        {
          text: "it costs me ~$500",
          emphasis: "it costs me ~$500",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47606364",
        },
      ],
    },
  ],
};
