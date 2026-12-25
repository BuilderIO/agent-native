import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const conductorAlternatives: AlternativesGuide = {
  slug: "conductor",
  credits: [
    {
      text: "Emdash task list picture: we made up this shop and its six tasks, and made the changes by hand, without an AI agent.",
    },
  ],
  lead: "**Conductor** gives each coding task a separate copy of your project. **T3 Code** and **Emdash** do the same for free on Mac, Windows and Linux. Working with your laptop closed needs Conductor’s paid Cloud plan; the free apps need a computer of your own that stays on.",
  overview:
    "**T3 Code lists conversations, while Conductor and Emdash list tasks as workspaces.** Conductor puts the pull request beside the chat so you can see what’s left before you merge. T3 Code brings a conversation back to the top when an agent needs an answer. Emdash gives each task its own copy of the project, with the changes and pull request in the same window.",
  original: {
    intro:
      "Conductor is a Mac app for running a team of coding agents, from first request to merged pull request.",
    slides: [
      {
        src: "/store-preview/guides/conductor/conductor-workspace.webp",
        alt: "Conductor window with a list of workspaces, a finished request in the chat and a green Ready to merge bar",
        source: "https://www.conductor.build/",
        width: 2798,
        height: 1344,
      },
      {
        src: "/store-preview/guides/conductor/conductor-artifact.webp",
        alt: "A checkout design open in Conductor with a comment on one step and a panel for publishing a link",
        source: "https://www.conductor.build/changelog",
        width: 2880,
        height: 1440,
      },
    ],
    review: {
      intro:
        "Conductor turns coding with AI into something like running a small team. You give each job its own workspace, named after a city, and check in on them from a list down the side. When one looks right, you review the changes and merge without leaving the window.",
      good: [
        "**You can run two versions of your app at once.** Conductor’s docs say each local workspace gets its own copy of the project and its own set of ports for running servers.",
        "**It tells you what’s left before you merge.** Failing tests, unanswered comments and your own to-dos are collected in one Checks tab.",
        "**You can close things without losing them.** Archive a finished workspace, and it can come back later with its chats.",
      ],
      bad: [
        "**Cloud work costs extra.** Conductor’s cloud workspaces require a paid plan and only take projects hosted on GitHub. On your Mac, you can use other Git hosts too.",
        "**A separate copy doesn’t limit what an agent can reach.** Conductor says local agents have the same access to files on your Mac that you do.",
        "**Crashes can get in the way.** One user reported that Conductor kept crashing at startup. Another stopped using it after having to restart their laptop twice a day.",
      ],
      quotes: [
        {
          kind: "good",
          text: "Worktrees took way too much setup and hand-holding for me, but https://conductor.build made it easy!",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46492661",
        },
        {
          kind: "good",
          text: "They basically took 90% of the friction out of working with and using worktrees.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=50370861",
        },
        {
          kind: "bad",
          text: "I really didn't like the extra stuff conductor added to the UX (the text rendering always drove me nuts).",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48239761",
        },
        {
          kind: "bad",
          text: "I find myself switching panes between conductor or codex and zed because of code navigation.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47627210",
        },
      ],
      link: ["Visit Conductor", "https://www.conductor.build/"],
      questions: [
        {
          q: "Do you pay for Claude again inside Conductor?",
          a: "No. It uses the sign-in already on your Mac, so your Claude Pro or Max plan carries over. If you signed in to Claude Code with an API key, it uses that instead, and you pay for each use.",
          sources: [
            ["Conductor’s FAQ", "https://www.conductor.build/docs/faq"],
          ],
        },
        {
          q: "Does Conductor copy your .env file into each workspace?",
          a: "Yes, on your Mac, if Git ignores it. Add any other private files under “Files to copy” in the project’s settings. If you write your own list, put .env* on it too, because your list replaces the usual one.",
          sources: [
            [
              "Conductor on files to copy",
              "https://www.conductor.build/docs/reference/files-to-copy",
            ],
          ],
        },
        {
          q: "Can Conductor read your chats?",
          a: "It depends on where the work runs. Chats from work on your Mac stay on your Mac and go straight to the AI company you use. Chats from cloud work are kept on Conductor’s servers. Either way, it collects usage data and crash logs.",
          sources: [
            [
              "Conductor on privacy",
              "https://www.conductor.build/docs/reference/privacy",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    t3: {
      intro:
        "T3 Code is an open-source app that puts the coding agents on your computer into one window, and lets you carry on from your phone.",
      slides: [
        {
          src: "/store-preview/guides/conductor/t3-thread.webp",
          alt: "T3 Code with a list of threads on the left and a request being worked on by four agents",
          source: "https://t3.codes/",
        },
        {
          src: "/store-preview/guides/conductor/t3-phone.webp",
          alt: "T3 Code on a desktop with a finished request, and a phone in front of it showing Allow and Decline buttons",
          caption: "The work runs on the computer.",
          source: "https://github.com/pingdotgg/t3code",
          width: 2000,
          height: 1367,
        },
        {
          src: "/store-preview/guides/conductor/t3-tablet.webp",
          alt: "T3 Code on an iPad with conversations from several projects on the left and a task summary on the right",
          source:
            "https://apps.apple.com/us/app/t3-code-remote-claude-more/id6787819824",
          width: 2752,
          height: 2064,
        },
      ],
      review: {
        intro:
          "T3 Code treats your agents like an inbox. Start a few conversations, get on with something else, and the ones that need you come back to the top. You can answer from your desk or your phone, but the work itself always happens on a computer you keep running.",
        good: [
          "**You can put a task aside without stopping it.** T3 Code’s guide says a snoozed conversation keeps running and comes back early if the agent needs an answer.",
          "**You can change agents mid-chat.** T3 Code’s docs say long conversations get shortened and attachments stay behind, so resend any files the next agent needs.",
          "**You can answer from an Android phone.** T3 Code lists apps for both iPhone and Android. Conductor’s phone app is for iPhone.",
        ],
        bad: [
          "**It needs a computer that’s awake.** Close the last window and the desktop app stops its server too, unless you’ve set up the background service.",
          "**New tasks can change the same files.** T3 Code starts in your current copy of the project; choose New worktree for a separate copy, and Supervised to have the agent ask before editing.",
          "**It’s still a beta, and it can feel like one.** One person gave up after a short try because of bugs. Another who switched misses how neatly Conductor cleans up old copies of a project.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I love T3 code. Works like inbox zero, hiding running threads until Claude needs input or is done.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50495888",
          },
          {
            kind: "good",
            text: "T3 Code here, I've been a hardcore user of Conductor for a while but T3 is excellent.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50370254",
          },
          {
            kind: "bad",
            text: "I tried a T3 code for a hot second, but found it too buggy and missing features I missed from Claude Code Desktop.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50385453",
          },
          {
            kind: "bad",
            text: "I've taken up T3Code but I genuinely miss some of the out-of-the-box features of Conductor.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50477897",
          },
        ],
        questions: [
          {
            q: "Can you use T3 Code from your phone when you’re out?",
            a: "Yes. On your computer, turn on T3 Connect under Sharing & access. Sign in with the same account on your phone and leave the computer awake. The free plan covers three computers, and your phone doesn’t count toward that limit.",
            sources: [
              [
                "T3 Code on remote access",
                "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/remote-access.md",
              ],
            ],
          },
          {
            q: "Does T3 Code clean up old copies of your project?",
            a: "Yes, once you turn it on. Under Worktrees, open Cleanup and choose when to remove copies. If you keep files that Git ignores, such as .env, choose Any local files to protect them too.",
            sources: [
              [
                "T3 Code’s cleanup settings",
                "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/project-settings.md#storage-cleanup",
              ],
            ],
          },
          {
            q: "Can you turn off T3 Code’s usage reports?",
            a: "Yes. On a Mac or Linux, add export DO_NOT_TRACK=1 to your shell profile. On Windows, add DO_NOT_TRACK=1 to your environment variables. Then restart the app. The reports cover things like which model you used, not your prompts or files.",
            sources: [
              [
                "T3 Code on usage data",
                "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/telemetry.md",
              ],
            ],
          },
        ],
      },
    },
    emdash: {
      intro:
        "Emdash is a free, open-source desktop app that runs coding agents side by side, each in its own copy of your project, on Mac, Windows and Linux.",
      slides: [
        {
          src: "/store-preview/guides/conductor/emdash-main.webp",
          alt: "Emdash with two tasks on the left, a changed checkout button in the middle and the list of changed files on the right",
          width: 2032,
          height: 1071,
        },
        {
          src: "/store-preview/guides/conductor/emdash-tasks.webp",
          alt: "Emdash’s task list with six tasks for a made-up shop and the number of lines added and removed in each",
          caption:
            "We made up this shop and its six tasks, and made the changes by hand, without an AI agent.",
          width: 1920,
          height: 1013,
        },
      ],
      review: {
        intro:
          "Emdash works much like Conductor. Each task gets its own copy of the project and its own branch. You review the changes, create the pull request and merge it without leaving the app. It works on your own computer or on a remote machine over SSH, which means a secure connection to another computer.",
        good: [
          "**Each task starts in its own copy.** Two agents can’t overwrite each other’s files. Conductor does this too. In T3 Code, you choose it for each conversation or make it the default.",
          "**It is free, and you can start without an Emdash account.** The first screen offers to connect GitHub for pull requests, and you can choose Skip for now.",
          "**It uses the agents you already pay for.** Emdash finds the coding agents installed on your machine, including Claude Code, Codex and OpenCode, and runs them on your own subscriptions or keys.",
        ],
        bad: [
          "**It has no phone app and no shared chat.** There is no way to check in from your phone, and other people cannot join a task chat. T3 Code has phone apps and guest suggestions.",
          "**Each project holds one repository.** If you change several repositories together, use T3 Code or Conductor.",
          "**Working with your laptop closed needs a remote machine that stays on.** Emdash can run tasks over SSH on a machine of your own. It has no hosted cloud workspace of its own, so a closed laptop stops local work.",
        ],
        questions: [
          {
            q: "Do you need an Emdash account to start?",
            a: "No. The first screen asks you to connect GitHub, for pull requests and issues, and offers Skip for now. You can connect later in Settings. Pull requests may need that connection.",
            sources: [
              [
                "Emdash’s first screen",
                "https://github.com/generalaction/emdash/blob/v1.2.24/apps/emdash-desktop/src/core/features/workbench/browser/onboarding/sign-in-step.tsx",
              ],
            ],
          },
          {
            q: "Can Emdash keep working with your laptop closed?",
            a: "Only through a remote machine. You can run a project over SSH on a server or another computer that stays on, and close your laptop. Work on your own laptop stops when it closes.",
            sources: [
              [
                "Emdash on remote projects",
                "https://github.com/generalaction/emdash/blob/v1.2.24/README.md",
              ],
            ],
          },
          {
            q: "Does Emdash send your code to its servers?",
            a: "Its makers say no. The app keeps its data on your computer. The agents you run may send code and prompts to their own makers.",
            sources: [
              [
                "Emdash on privacy",
                "https://github.com/generalaction/emdash/blob/v1.2.24/README.md",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you bring your projects to T3 Code or Emdash?",
    table: {
      takeaway:
        "Commit or push each workspace, then open the same project in the new app.",
      columns: [
        "Git project",
        "Work with your laptop closed",
        "What to expect",
      ],
      rows: [
        {
          app: "T3 Code",
          cells: [
            { status: "verified", text: "Same Git repository" },
            { status: "partial", text: "Needs a computer that stays on" },
            "Setup scripts are skipped when an agent makes the copy, unless that agent has Full access. Recent Claude Code and Codex conversations can be imported, though we haven’t tried that with chats started in Conductor.",
          ],
        },
        {
          app: "Emdash",
          cells: [
            { status: "verified", text: "Same Git repository" },
            { status: "partial", text: "Needs a remote machine" },
            "Each Emdash project holds one repository. Setup commands belong in Emdash’s own settings file, and .env files are no longer copied into each task by itself, so list them there.",
          ],
        },
      ],
      caption:
        "Both tools work directly on your code, so you can switch without converting a project file. Conductor Cloud work moves back to your Mac first with “Transfer to local”.",
    },
    body: "**Your setup scripts and buttons don’t move across unchanged.** You can run more than one of these apps on the same project while you decide. Give each its own branch. In November 2026 Conductor said it isn’t shutting down, but an older page on its site still says the cloud service will close.",
    evidence: {
      label: "Emdash on remote projects",
      href: "https://github.com/generalaction/emdash/blob/v1.2.24/README.md",
    },
  },
  outside: [
    {
      id: "emdash",
      name: "Emdash",
      icon: "emdash.png",
      href: "https://emdash.com/",
      action: "Visit Emdash",
    },
  ],
};
