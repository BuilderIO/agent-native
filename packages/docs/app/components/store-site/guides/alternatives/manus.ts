import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const manusAlternatives: AlternativesGuide = {
  slug: "manus",
  lead: "Manus takes a job, such as researching fifty suppliers, and comes back with a finished report while you do something else. OpenClaw can take on the same kind of job on your own computer, with the AI model you choose. The app is free, but you become the person who sets it up and keeps an eye on it.",
  overview:
    "**You lose the finished product more than the abilities.** Manus wraps research, slides, websites and hosting in one place. OpenClaw matches most of the underlying skills, and adds local models and a longer list of chat apps, but you put the pieces together.",
  original: {
    intro:
      "Manus is a hosted assistant that plans a job, works through it on its own cloud computer, and hands back something finished.",
    unique:
      "Manus opens on one large box that asks what you want done. Once it starts, you can watch it browse and build, then open the finished report, slides or website beside the chat. **It’s made for handing over a job and walking away.**",
    good: "**You describe the result, and the setup is already done.** It can research many items at once, giving each its own helper. It makes slides, websites and videos you can edit afterwards. Its desktop app can also work with files on a Windows PC or an Apple silicon Mac.",
    bad: "**Costs are hard to predict.** Every task uses credits, and hard ones use more. Manus says it shows an estimate first, yet cost is still what its users complain about most. The free plan gives you 300 credits a day, up to 1,500 a month, and only for its lightest model. Manus also separated from Meta in late summer 2026, and some people had to back up and restore their work to keep it.",
    slides: [
      {
        src: "/store-preview/guides/manus/manus-result.webp",
        alt: "Manus with a list of finished files on the left and a video of two people in a garden on the right",
        caption: "Manus shows the finished video beside the files it made.",
        source: "https://manus.im/docs/features/video-editor",
        width: 2048,
        height: 1555,
      },
      {
        src: "/store-preview/guides/manus/manus-models.webp",
        alt: "The Manus model menu with four choices, beside a list of outside model providers you can connect",
        caption:
          "Manus lets you pick one of its own models or add a key from another model company.",
        source: "https://manus.im/blog/introducing-manus-flex",
        width: 2060,
        height: 1240,
      },
      {
        src: "/store-preview/guides/manus/manus-schedule.webp",
        alt: "Manus automation screen with choices for a schedule, a triggered task and an advanced automation",
        caption: "Manus offers three ways to start a job by itself.",
        source: "https://manus.im/docs/automations",
        width: 2978,
        height: 1638,
      },
    ],
  },
  apps: {
    openclaw: {
      intro:
        "OpenClaw is an open-source assistant that runs on your own computer or server and answers you in the chat apps you already use.",
      unique:
        "OpenClaw also centers on a chat, but the controls around it are for running the assistant: sessions, connected apps, skills, scheduled jobs and settings. **It feels more like looking after a small server than using a web app.** Once it’s set up, you may rarely open that window, because you can message it from WhatsApp or Telegram.",
      good: "**You decide where it runs and which model it uses.** It can browse, work with files, run jobs on a schedule and split work between helpers. You can write to it from WhatsApp, Telegram, Slack, Discord or iMessage. With a model on your own computer, there’s no usage bill at all.",
      bad: "**It needs setting up, and it starts with full access to your files and commands.** Choose a stricter setting before you begin. It has no slide or video editor. If it runs on your laptop, it stops when the laptop sleeps. Costs also vary widely with the model you choose.",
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
          src: "/store-preview/guides/manus/openclaw-trip.webp",
          alt: "OpenClaw chat with a table comparing the cost of Victoria and Vancouver and a later alert that fares dropped",
          caption:
            "OpenClaw’s own example, comparing two trips and then watching the fares.",
          source: "https://openclaw.ai/",
          width: 1728,
          height: 980,
        },
        {
          src: "/store-preview/guides/manus/openclaw-schedule.webp",
          alt: "OpenClaw Automations page with a request called Weekly telescope news set to run each Monday",
          caption: "OpenClaw keeps a weekly request ready to run.",
          width: 2880,
          height: 860,
        },
        {
          src: "/store-preview/guides/manus/openclaw-access.webp",
          alt: "OpenClaw permission menu with Read only, Ask me, Auto-review and Full access, which is marked as the default",
          caption:
            "OpenClaw starts on Full access. You can choose a stricter setting for each conversation.",
          width: 1584,
          height: 778,
        },
        {
          src: "/store-preview/guides/manus/openclaw-skills.webp",
          alt: "OpenClaw Skills page with search, categories and a list of installed add-ons on the left",
          caption: "OpenClaw lists its installed skills and more you can add.",
        },
      ],
    },
  },
};
