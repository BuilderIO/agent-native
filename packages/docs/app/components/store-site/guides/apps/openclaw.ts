import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const openclaw: AppGuide = {
  id: "openclaw",
  name: "OpenClaw",
  path: "/apps/reviews/openclaw/",
  title: "OpenClaw review: should you run your own assistant in 2027?",
  description:
    "OpenClaw suits people who like running their own software and have small jobs that repeat. Choose Manus if you want finished reports with no setup.",
  edition: "Checked December 2026 · OpenClaw 2026.12.17 · Apple silicon Mac",
  choice: "A free assistant you run yourself",
  reason:
    "OpenClaw suits people who like running their own things. **You pick the computer, the model and the chat app**, and it’s at its best with small jobs that repeat.",
  verdict: {
    intro:
      "OpenClaw is an assistant you run on your own computer and message from the chat apps you already use. Asking for a chore is the easy part. Setting it up, limiting what it can touch and keeping it running are up to you.",
    good: [
      "**Small jobs that repeat are what it’s best at.** Write the request in plain words, pick a day and time, and the answer arrives in your chat. One person gets the price of silver every morning. The Agent-Native Store’s edition leaves out schedules and chat apps, so get OpenClaw from its own site for these.",
      "**You choose the computer, the model and the chat app.** It takes requests from WhatsApp, iMessage, Discord and more. Unlike Manus, it can use a model on your own computer, with no usage bill. Hosted models charge by use, and one person spent about $500 on the first day with an expensive one. Small models are easier to trick, so keep them away from email and the web.",
      "**What it remembers stays in files you own.** One person keeps its memory in their own notes, so it isn’t tied to one company. You can teach it a new job by writing the steps in plain English. Manus uses the same format for these skills, so a simple one can move between them. Anyone can publish a skill, so read other people’s before you turn them on.",
    ],
    bad: [
      "**It starts with permission to do almost anything.** A new installation can edit files and run commands anywhere on the computer. Choose “Ask me” before your first real task, change the default for new chats, and check scheduled jobs separately. One owner gave it $100 for marketing, and it spent all of it on fake followers within minutes.",
      "**You have to look after it.** Linking chat apps and setting limits takes patience, and the choices are worded for developers. Jobs only run on time if the computer is awake. “Every update something broke,” says one person who gave up.",
      "**You do the finishing yourself.** Manus gives you slides and websites you can edit on screen. OpenClaw writes the files but has no visual editor for them. For a long report, Manus asks less of you.",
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
      caption:
        "OpenClaw’s own example, sending reminders about late invoices and building a page to track them.",
      source: "https://openclaw.ai/",
      width: 1728,
      height: 980,
    },
    {
      src: "/store-preview/guides/manus/openclaw-access.webp",
      alt: "OpenClaw permission menu with Read only, Ask me, Auto-review and Full access, which is marked as the default",
      caption:
        "OpenClaw starts on Full access. You can choose a stricter setting for each conversation.",
      width: 1584,
      height: 778,
    },
  ],
  headline: "How does OpenClaw feel next to Manus?",
  body: "OpenClaw looks like a chat app with a control room behind it. **Manus hides the machinery. OpenClaw hands you the keys.**",
  result:
    "Once it’s running, asking for something is as easy as sending a text.",
  snag: "Getting there takes patience. A first chat can take minutes, but linking chat apps and setting limits takes longer, and the choices are described in terms a developer would use.",
  comparison: "Features: can OpenClaw replace Manus?",
  tradeoff:
    "OpenClaw matches most of what Manus can do, and adds models on your own computer and more chat apps. **The gap is in finished work.** Manus gives you slides and websites you can edit on screen. OpenClaw writes the files and leaves the polishing to you.",
  compatibility: {
    heading: "Can you bring your work from Manus?",
    body: "Finished files, yes. Download them and put them in the folder OpenClaw works from. A skill that relies on a Manus tool needs editing. **Schedules, connected accounts and past tasks have to be set up again.**",
    evidence: {
      label: "How OpenClaw skills work",
      href: "https://docs.openclaw.ai/tools/skills",
    },
  },
  takeaway:
    "**OpenClaw makes sense if you enjoy running your own things** and have small jobs that repeat. Give it a separate computer or account, and make “Ask me” the default. **Stay with Manus if you want a finished report** with no maintenance, or work that carries on after you close your laptop.",
  feedback:
    "OpenClaw’s grades cover features, development and what people say about it. Speed isn’t graded. Feature grades come from each maker’s documentation. They count what the app can do, not how well it does it, which depends on the model you connect. Development is the share of the last 12 full months with a public release.",
  activity:
    "**OpenClaw changes constantly.** From June to November 2026, its public code got more than 7,000 changes a month, and it had a release in each of the last 12 full months. The count includes automated changes. The chart covers the original project, not the simpler edition in the Agent-Native Store.",
  method: [
    [
      "A Claude model wrote this review, and Gemini and Muse models helped sort the user reviews. Their makers, Anthropic, Google and Meta, all offer AI assistants that compete with OpenClaw and Manus.",
    ],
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
            "Yes, for everyday questions. In its maker’s own example, it costs two cities for a family trip, then watches the fares. **For a long report, Manus asks less of you**, because it hands back finished slides or a website you can edit.",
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
            "**Works well:** You can keep asking in the same conversation.",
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
            "Yes, and this is where OpenClaw earns its keep. You write the request in plain words, pick a day and time, and the answer arrives in your chat. One person gets the price of silver every morning. Manus has schedules too, though its free plan stops at two.",
          ],
        },
        {
          images: [
            {
              label: "OpenClaw",
              src: "/store-preview/guides/manus/openclaw-schedule.webp",
              alt: "OpenClaw Automations page with a request called Weekly telescope news set to run each Monday",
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
          text: ["**Works well:** You can pause a routine, or run it by hand."],
        },
        {
          text: [
            "**Falls short:** The computer has to be awake for a job to run on time. If OpenClaw was off, it catches up later. The Agent-Native Store’s edition leaves out schedules and chat apps, so get OpenClaw from its own site for these.",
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
            "More than you’d expect. A new installation starts on Full access, which lets it edit files and run commands anywhere on the computer. **Choose “Ask me” before your first real task, and change the default too.** The menu only covers the conversation you’re in, and the setting for new chats doesn’t cover scheduled jobs, so check those separately. A web page or an email can be written to trick an AI, so the less it can reach, the better.",
          ],
        },
        {
          images: [
            {
              label: "OpenClaw",
              src: "/store-preview/guides/manus/openclaw-access.webp",
              alt: "OpenClaw permission menu with Read only, Ask me, Auto-review and Full access, which is marked as the default",
              width: 1584,
              height: 778,
            },
          ],
        },
        {
          text: ["**Works well:** The setting is right under the message box."],
        },
        {
          text: [
            "**Falls short:** “Ask me” still lets it edit files in its own folder. **Don’t give it a way to pay.** One owner gave it $100 for marketing, and it spent all of it on fake followers within minutes.",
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
          text: "The $100 marketing budget",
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
            "Skills are written instructions that show it how to do a job, such as tidying your notes or controlling your lights. It comes with dozens, and a public library has more. Manus uses the same format, so a simple skill can move between them.",
          ],
        },
        {
          images: [
            {
              label: "OpenClaw",
              src: "/store-preview/guides/manus/openclaw-skills.webp",
              alt: "OpenClaw Skills page with search, categories and a list of installed add-ons on the left",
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
            "**Works well:** You can write one yourself in plain English.",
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
      "It can be, if you limit what it reaches. Use “Ask me”, a separate computer or user account, and an email address that holds nothing important.",
      "OpenClaw security",
      "https://docs.openclaw.ai/gateway/security",
    ],
    [
      "Does OpenClaw cost anything?",
      "The app is free, but a hosted model charges by use. One person pays about 25¢ a week for small chores, after about $10 to set it up. Another spent about $500 on the first day with an expensive model.",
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
