import {
  clipSlide,
  superProductivityPriority,
  superProductivityIntegrationsFocus,
} from "../clips";
import { localTasksPerformance } from "../todoist-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const superProductivity: AppGuide = {
  id: "super-productivity",
  performance: localTasksPerformance.summary,
  name: "Super Productivity",
  path: "/apps/reviews/super-productivity/",
  quickTake:
    "For phone sync, get **Super Productivity** from its maker. The Agent-Native edition keeps tasks on one computer.",
  title: "Super Productivity review: does Todoist know how long your day is?",
  description:
    "Super Productivity is a free to-do list with a timer and a day planner that adds up your time estimates, for people who plan their work by the hour. It suits one person at one computer; Todoist fits better if you add tasks from your phone all day or share projects.",
  edition:
    "Super Productivity · Mac, Windows, Linux, iPhone, iPad, Android and web",
  choice: "A free, open-source Todoist alternative with a timer",
  reason:
    "Give each task a time estimate and the planner adds them up, so you can spot an overfilled day before it starts.",
  opensWithClip: true,
  slides: [clipSlide(superProductivityPriority)],
  verdict: {
    intro:
      "An afternoon’s work can disappear from your daily total in **Super Productivity** if you leave the time estimate blank.",
    good: [
      "**You can compare your estimate with the time you spent.** A timer on each task shows where the hours went, which helps if you bill by the hour.",
      "**You can see if the work will fit.** The planner adds up your estimates for each day, and a task without an estimate adds nothing to the total, so allow for those yourself.",
      "**Nothing costs extra.** No paid version, ads or account, and you choose each task’s reminder time; Todoist’s free plan uses one reminder setting for all timed tasks, and a separate one per task takes Pro.",
      "**Use the official Mac app to import from Todoist.** The importer didn’t open in Agent-Native. Projects, tasks, labels and due dates come across and most English repeating tasks keep repeating, while sections, reminders and finished tasks stay behind, so check a project or two before you cancel Todoist.",
    ],
    bad: [
      "**The Agent-Native version keeps tasks on one computer.** To see the same list on your phone, get Super Productivity from its maker and set up syncing on each device.",
      "**An iPhone reminder can arrive too late.** Open the app on your phone first, or it won’t pick up a reminder set on another device.",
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
    "Super Productivity adds **a timer, a daily plan and free reminders**. Todoist syncs when you sign in and lets you assign tasks to other people.",
  compatibility: {
    heading: "Can you bring your Todoist tasks into Super Productivity?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**These results are for the official Mac app.** In Agent-Native, neither the Todoist nor the Microsoft To Do importer opened.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Todoist projects, tasks, labels and due dates",
          cells: [
            { status: "partial", text: "Most comes across" },
            "Sections, reminders, **attached files, finished tasks and labels on subtasks stay behind**, priorities come across only if you choose how, and CSV files can’t be read.",
          ],
        },
        {
          app: "Repeating tasks written in English",
          cells: [
            { status: "partial", text: "Most keep repeating" },
            "Our repeating task kept its schedule. The importer’s guide covers repeats written in English.",
          ],
        },
        {
          app: "Direct import from Todoist",
          cells: [
            {
              status: "verified",
              text: "Imported in the official Mac app",
              source:
                "https://super-productivity.com/docs/how-to/import-from-todoist/",
            },
            "Super Productivity brought over our six tasks and one subtask, including due dates, a repeating schedule and a note.",
          ],
        },
      ],
    },
    body: "In the Mac app, search Settings for **Todoist** and choose **Import from Todoist**.\n\nIn Todoist, open **Settings → Integrations → Developer** and copy your API token. **Treat it like a password.** Paste it into Super Productivity and choose **Load preview** to select projects before importing.",
    evidence: {
      label: "Download Super Productivity for Mac",
      href: "https://super-productivity.com/download/",
    },
  },
  takeaway:
    "**Switch to Super Productivity if you bill by the hour, overfill your days or work mostly at one computer.** Stay with Todoist if you add tasks from your phone all day, or share projects with other people.\n\nTodoist takes less effort if all you need is deadlines.",
  original: "todoist",
  stories: [
    {
      kind: "story",
      id: "plan-a-day",
      heading: "Can I tell when I’ve planned too much for one day?",
      blocks: [
        {
          text: [
            "**Only tasks with time estimates count toward your day’s total.** If the list adds up to nine hours and you have eight, you can see how much to move to tomorrow.",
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
        {
          images: [
            {
              label: "Super Productivity",
              src: "/store-preview/guides/super-productivity/super-productivity-plan-a-day.webp?v=99e11de807",
              alt: "Super Productivity shows three tasks with about nine hours of work remaining today.",
              width: 1280,
              height: 800,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "track-time",
      heading: "Is it useful if you bill by the hour?",
      blocks: [
        {
          text: [
            "**The built-in timer shows how much time you spent on each task.** On the web app, our test task showed 1m spent against a 30m estimate while Working today also read 1m.",
          ],
        },
        {
          images: [
            {
              label: "Super Productivity",
              src: "/store-preview/guides/super-productivity/super-productivity-timer.png",
              alt: "Super Productivity's Today screen in the web app: the timer is running on Sketch the garden layout, showing 1m spent against its 30m estimate, and Working today reads 1m in the header",
              width: 1280,
              height: 320,
            },
          ],
        },
        {
          text: [
            "In Todoist, you’d add the Toggl Track browser extension and an account for it, and it works only in Todoist’s web app.",
          ],
        },
      ],
      credit: [
        "Super Productivity 20.4.0WB web app on Linux, December 27, 2026. Native crop of the top of the Today screen. Opening Settings offline raised an NG0750 error below the crop, so Focus mode and Schedule are not shown.",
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
            "An iPhone picks up a reminder set on another device only after you open the app, so it can arrive too late.",
          ],
        },
        {
          text: [
            "The Agent-Native version keeps your tasks on one computer and can’t connect to a sync service. Get the full version from its maker if you want your phone to match.",
          ],
        },
        {
          images: [
            {
              label: "Super Productivity",
              detail: "Phone screenshot",
              src: "/store-preview/guides/super-productivity/super-productivity-phone.webp?v=f10401956e",
              alt: "Super Productivity Android phone app Today task list with sample demo tasks, bottom navigation for Today, Planner, add, Panels and Menu, and the headline Plan it. Do it. Done.",
              width: 1080,
              height: 1920,
            },
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "integrations-and-focus",
      heading: "Can I plan a day around issues from Jira or GitHub?",
      blocks: [
        {
          text: [
            "**For GitHub issues, use the official app.** The GitHub plugin is missing in Agent-Native. Turn on ",
            {
              text: "Focus mode",
              href: "https://super-productivity.com/docs/explanation/timers-and-focus-mode/",
            },
            " in settings for timed sessions with breaks, and ",
            {
              text: "Schedule view",
              href: "https://super-productivity.com/docs/explanation/schedule-view/",
            },
            " for a built-in calendar that Todoist reserves for Pro.",
          ],
        },
        {
          text: [
            "For typed dates, Super Productivity understands phrases such as “every friday” or “next tuesday 10am” only when you put an @ in front. The official app can also pull in issues from ",
            {
              text: "Jira, GitHub and similar trackers",
              href: "https://super-productivity.com/docs/reference/issue-integration-comparison/",
            },
            ", and users report logging recorded time straight back to Jira while keeping data on their own computer.",
          ],
        },
        {
          text: [
            "Syncing across devices takes manual setup through Dropbox, WebDAV or a local server. One user lost the ability to edit tasks after syncing a file through Nextcloud. Another reported crashes when minimizing the app during focus mode.",
          ],
        },
      ],
      clip: superProductivityIntegrationsFocus,
    },
  ],
  studies: {},
  questions: [
    [
      "Is Super Productivity really free?",
      "**Yes, with no paid version, ads or account.** People can donate if they like it.",
      "Super Productivity pricing",
      "https://super-productivity.com/pricing/",
    ],
    [
      "Does Super Productivity work without the internet?",
      "**Yes.** You can plan your day and track time offline. The official app needs a connection to sync or fetch GitHub issues.",
      "Super Productivity on the desktop and in a browser",
      "https://super-productivity.com/docs/reference/web-app-vs-desktop/",
    ],
    [
      "Does Super Productivity work with Jira and GitHub?",
      "**Use the official app for GitHub.** The GitHub plugin is missing in Agent-Native. Users report logging time back to Jira in the official app. We didn’t test Jira in Agent-Native.",
      "Services Super Productivity connects to",
      "https://super-productivity.com/docs/reference/issue-integration-comparison/",
    ],
    [
      "Can Super Productivity remind me about a task?",
      "**Yes, for free, and you choose when.** On iPhone, reminders set on another device arrive only after you open the app; in Todoist one setting covers every task for free, and a separate reminder per task needs Pro.",
      "Reminders in Super Productivity",
      "https://super-productivity.com/docs/how-to/manage-scheduled-tasks/",
    ],
    [
      "What’s different about the Agent-Native version of Super Productivity?",
      "**It keeps tasks on one computer and can’t connect to a sync service.** Adding or removing mods keeps your local tasks intact, and you can use the full version from its maker if you want your phone to match.",
      "Super Productivity in Apps & Mods",
      "https://www.agent-native.com/apps/store/super-productivity/",
    ],
    [
      "Can I add a missing tool to Super Productivity?",
      "**Quick capture, Today three and Reschedule overdue tasks are ready to use as mods.** They add one-line natural-date task entry, pinning up to three priorities while folding the rest, and bulk rescheduling of flexible missed tasks without moving hard deadlines.",
      "What mods are",
      "/apps/mods",
    ],
  ],
  reports: [
    {
      name: "Todoist",
      love: "**Todoist handles repeating tasks and long-term schedules reliably.** One person says recurring tasks have them “locked into Todoist”, and another says once set up “it works a charm, especially for repeating tasks/chores”.",
      miss: "**Start dates and calendar sync hiccups.** One person spends hours a week working around the lack of start dates, and another saw Google Calendar sync make “old items to reappear as not done”.",
      quotes: [
        {
          text: "Recurring tasks or tasks far into the future is what has me locked into Todoist.",
          emphasis: "what has me locked into Todoist",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44864719",
        },
        {
          text: "For tasks specifically, I really like Todoist- it can be a little fussy to set up, but once you do it works a charm, especially for repeating tasks/chores.",
          emphasis: "works a charm, especially for repeating tasks/chores",
          source: "Bluesky, March 2024",
          href: "https://bsky.app/profile/stegan.bsky.social/post/3knp46gadj22g",
        },
        {
          text: "I spend a good few hours a week trying to work around the lack of start dates in Todoist haha.",
          emphasis: "work around the lack of start dates",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=28035376",
        },
        {
          text: "For some reason my todoist has been borked recently, I suspect it's the google calendar integration suddenly cause old items to reappear as not done, but I've had it setup and running like that fine for 11 months or so now...",
          emphasis: "old items to reappear as not done",
          source: "Bluesky, April 2024",
          href: "https://bsky.app/profile/andyayres.bsky.social/post/3kpqatdqknt2q",
        },
      ],
    },
    {
      name: "Super Productivity",
      love: "**Super Productivity helps with planning the day and tracking time.** One user says it makes both “so much easier”, and another recommends it after two months of daily use.",
      miss: "**A steadier focus mode.** In 2026, one person said the app crashes when they minimize it in focus mode.",
      quotes: [
        {
          text: "It makes tracking my time and planning my day so much easier.",
          emphasis: "planning my day so much easier",
          source: "Linux app store, 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/io.snapcraft.superproductivity-wZo5sef6NuUKCW6DP83fJ6zIZyd5R1sA#674171",
        },
        {
          text: 'Have been using the #opensource #productivity app "Super Productivity" for the past 2 months and can really recommend it.',
          emphasis: "can really recommend it",
          source: "Bluesky, February 2026",
          href: "https://bsky.app/profile/ctrlo.bsky.social/post/3mfngwpimn227",
        },
        {
          text: "When on focus mode, minimizing the app causes it to crash and hide.",
          emphasis: "minimizing the app causes it to crash",
          source: "Linux app store, 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/com.super_productivity.SuperProductivity#674539",
        },
      ],
    },
  ],
  notes: {
    priorities:
      "Each app gives a task a priority level. Todoist has four levels, and Super Productivity has High, Medium and Low.",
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
      "Todoist opens CSV files and Microsoft To Do lists. Super Productivity’s official Mac app imported our Todoist tasks. Neither importer opened in Agent-Native.",
  },
  method: [
    [
      "We imported a test project from Todoist into the official Super Productivity 20.3.2 Mac app. In Agent-Native Desktop 0.2.2439, we tried both importers and checked which plugins were installed. We also used the app’s guides, the Agent-Native local build notes and user reports on the Linux app store, Bluesky, Lemmy and the Mac App Store.",
    ],
  ],
};
