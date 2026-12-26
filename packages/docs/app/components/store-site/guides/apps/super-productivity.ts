import {
  clipSlide,
  superProductivityPlanDay,
  superProductivityPriority,
} from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const superProductivity: AppGuide = {
  id: "super-productivity",
  name: "Super Productivity",
  path: "/apps/reviews/super-productivity/",
  title: "Super Productivity review: does Todoist know how long your day is?",
  description:
    "Super Productivity is a free to-do list with a timer and a daily planner that adds up your estimates. Adding tasks from your phone all day and shared projects are where Todoist differs.",
  edition:
    "Super Productivity · Mac, Windows, Linux, iPhone, iPad, Android and web",
  choice: "A free, open-source Todoist alternative with a timer",
  reason:
    "Give each task a time estimate and the planner adds them up, so you can spot an overfilled day before it starts.",
  opensWithClip: true,
  slides: [clipSlide(superProductivityPriority)],
  verdict: {
    intro:
      "**Super Productivity suits someone who finishes the day wondering where the hours went.** Its guide describes a timer attached to each task, so you can compare the time you planned with the time you spent.\n\nTodoist takes less effort if all you need is a list of deadlines.",
    good: [
      "**You can compare your estimate with the time you spent.** Super Productivity’s guide explains how to track time on a task. That helps if you bill by the hour.",
      "**You can see if the work will fit.** The planner adds up the time you estimate for each day. Leave a task without an estimate and you’ll need to allow for it yourself.",
      "**Nothing costs extra.** There’s no paid version, no ads and no account. You can also choose the reminder time for each task. On Todoist’s free plan, one setting decides how far ahead timed tasks remind you, and a separate reminder for one task takes Pro.",
      "**There’s an importer made for Todoist.** The guide says it brings projects, tasks, labels and due dates, and most repeating tasks written in English keep repeating. Sections, reminders and finished tasks stay behind. Check a project or two before you cancel Todoist.",
    ],
    bad: [
      "**The Agent-Native version keeps tasks on one computer.** To see the same list on your phone, get Super Productivity from its maker and set up syncing on each device.",
      "**An iPhone reminder can arrive too late.** Super Productivity’s guide says you need to open the app on your phone before it picks up a reminder set on another device.",
      "**It isn’t for shared projects.** The team feature is a test version that relies on a separate service, so stay with Todoist if you plan work with other people.",
    ],
  },
  headline: "What does the timer tell you that a task list can’t?",
  body: "**A task can be on time and still take twice as long as you expected.** Say you allowed half an hour to review a proposal.\n\nWhen the timer reaches an hour, you know where the extra half hour went.",
  result:
    "Use that hour as your starting estimate the next time a proposal comes in.",
  snag: "If you rarely estimate or time your work, the planner has little to go on.",
  comparison: "Features",
  tradeoff:
    "Super Productivity adds a timer, a daily plan and free reminders. Todoist syncs when you sign in and lets you assign tasks to other people.",
  compatibility: {
    heading: "Can you bring your Todoist tasks into Super Productivity?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Try one project first. Check recurring dates and set up reminders again before you stop using Todoist.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Todoist projects, tasks, labels and due dates",
          cells: [
            { status: "partial", text: "Most comes across" },
            "Super Productivity’s guide says sections, reminders, attached files, finished tasks and labels on subtasks stay behind. Priorities come across only if you choose how. The importer can’t read CSV files.",
          ],
        },
        {
          app: "Repeating tasks written in English",
          cells: [
            { status: "partial", text: "Most keep repeating" },
            "Super Productivity’s guide describes this for English repeats. We haven’t verified it with a Todoist account.",
          ],
        },
        {
          app: "Direct import from Todoist",
          cells: [
            { status: "unknown", text: "Not tried" },
            "We haven’t moved a real account. The list of what transfers comes from Super Productivity’s guide.",
          ],
        },
      ],
    },
    body: "The importer connects to your account with a key you copy from Todoist’s settings. **Treat that key like a password.**\n\nSuper Productivity shows you what it found before adding anything.",
    evidence: {
      label: "What Super Productivity imports from Todoist",
      href: "https://super-productivity.com/docs/how-to/import-from-todoist/",
    },
  },
  takeaway:
    "**Switch to Super Productivity if you bill by the hour, overfill your days or work mostly at one computer.** Stay with Todoist if you add tasks from your phone all day, or share projects with other people.",
  original: "todoist",
  stories: [
    {
      kind: "story",
      id: "plan-a-day",
      heading: "Will it stop you planning too much?",
      blocks: [
        {
          text: [
            "**It can, provided you estimate the work.** Nine hours of tasks in an eight-hour day is a good reason to move something to tomorrow.",
          ],
        },
        {
          text: [
            "A task without an estimate adds nothing to the total, even if it takes all afternoon.",
          ],
        },
        {
          text: [
            "Todoist asks for less. You can list what’s due without guessing how long it takes, but giving tasks a length there needs Pro.",
          ],
        },
      ],
      clip: superProductivityPlanDay,
    },
    {
      kind: "story",
      id: "track-time",
      heading: "Is it useful if you bill by the hour?",
      blocks: [
        {
          text: [
            "**Yes, that’s where it has the edge over Todoist.** The timer is built in, according to Super Productivity’s guide, so the task and the hours stay in one place.",
          ],
        },
        {
          text: [
            "In Todoist, you’d add the Toggl Track browser extension and an account for it, and it works only in Todoist’s web app.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "use-on-a-phone",
      heading: "Can you use it from your phone?",
      blocks: [
        {
          text: [
            "**Choose Todoist if your phone is where you add most tasks.** Super Productivity has phone apps, but you set up syncing on each device yourself.",
          ],
        },
        {
          text: [
            "Its guide says an iPhone picks up a reminder set on another device only after you open the app, so it can arrive too late.",
          ],
        },
        {
          text: [
            "The Agent-Native version keeps your tasks on one computer and can’t connect to a sync service. Get the full version from its maker if you want your phone to match.",
          ],
        },
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Is Super Productivity really free?",
      "Yes. There’s no paid version, no ads and no account. People can donate if they like it.",
      "Super Productivity pricing",
      "https://super-productivity.com/pricing/",
    ],
    [
      "Does Super Productivity work without the internet?",
      "Yes. The desktop app keeps your tasks on your computer. You only need a connection to sync, or to pull in work from services such as GitHub.",
      "Super Productivity on the desktop and in a browser",
      "https://super-productivity.com/docs/reference/web-app-vs-desktop/",
    ],
    [
      "Does Super Productivity work with Jira and GitHub?",
      "Yes. It can bring in issues from both, and from several similar tools.",
      "Services Super Productivity connects to",
      "https://super-productivity.com/docs/reference/issue-integration-comparison/",
    ],
    [
      "Can Super Productivity remind me about a task?",
      "Yes, for free, and you choose when. On an iPhone, reminders you set on another device arrive only after you open the app. In Todoist, one setting covers every task for free, and a separate reminder for one task needs Pro.",
      "Reminders in Super Productivity",
      "https://super-productivity.com/docs/how-to/manage-scheduled-tasks/",
    ],
    [
      "What’s different about the Agent-Native version of Super Productivity?",
      "The Agent-Native version keeps tasks on the computer you install it on and can’t connect to a sync service. Use the full version if you want your phone to match.",
      "Super Productivity in Apps & Mods",
      "https://www.agent-native.com/apps/store/super-productivity/",
    ],
  ],
  notes: {
    "time-tracking":
      "Todoist needs the Toggl Track browser extension and an account for this, and it works only in Todoist’s web app. Toggl says you don’t need one of its paid plans.",
    "plan-day":
      "Super Productivity adds up your estimates for each day. Todoist Pro lets you give tasks a length and place them on a calendar.",
    "focus-timer":
      "Todoist’s 2day add-on starts 25-minute focus sessions from a task and reminds you to take breaks. In Super Productivity, turn on Focus mode in the settings first.",
    calendar:
      "Todoist’s calendar needs Pro. In Super Productivity, turn on Schedule in the settings first.",
    "custom-reminders":
      "On Todoist’s free plan, every task with a time gets a reminder, and one setting decides how far ahead they all come. A separate reminder for one task needs Pro.",
    "share-project":
      "Todoist’s free plan takes five people in a personal project and up to 250 in each of five team projects. Super Productivity’s team feature is a test version that needs a separate service.",
    phone: "",
    widget: "Super Productivity’s iPhone widget arrived in December 2026.",
    offline: "",
    repeating: "",
    import:
      "Todoist opens CSV files and Microsoft To Do lists. Super Productivity’s guide describes how to import from Todoist.",
  },
  method: [
    [
      "Our description of Super Productivity comes from its guides. We haven’t moved a real Todoist account.",
    ],
  ],
};
