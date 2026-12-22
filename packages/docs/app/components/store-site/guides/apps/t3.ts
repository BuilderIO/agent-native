import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const t3: AppGuide = {
  id: "t3",
  name: "T3 Code",
  path: "/apps/reviews/t3/",
  title:
    "T3 Code review 2027: One app for every coding agent, compared with Conductor",
  description:
    "T3 Code runs Claude Code, Codex, OpenCode and other agents in one free app, and follows you to your phone. Conductor lays out the whole job, from first prompt to merge. Which one fits the way you work?",
  edition: "December 2026 · T3 Code 0.1.17 · Mac, Windows and Linux",
  choice: "A free, open-source Conductor alternative for any computer",
  reason:
    "T3 Code suits people who don’t want to settle on one agent or one computer. It runs on Mac, Windows and Linux, lets you change from Claude to Codex in the middle of a conversation, and follows you to an iPhone or an Android phone.",
  verdict: {
    intro:
      "T3 Code is a free, open-source app that runs coding agents such as Claude Code, Codex and OpenCode in one window. You hand out tasks, get on with something else and answer the ones that come back to you, at your desk or from your phone.",
    good: [
      "**You aren’t tied to one agent.** You can move a conversation from Claude to Codex halfway through, as you can in Conductor. You can also send one request to several models at once, and each works in its own copy of the project.",
      "**It works across your computers and phones.** It runs on Mac, Windows and Linux. From an iPhone, iPad or Android phone you can start a task, approve an agent’s next step and read its changes.",
      "**It can take a job through to the merge.** Comment on the lines you don’t like, send them back to the agent, then open and merge the pull request in the same app. It works with GitLab, Bitbucket and Azure DevOps as well as GitHub.",
    ],
    bad: [
      "**Your computer has to stay awake.** The agents run there, and your phone only controls them. T3 Code has no hosted computers of its own, so work stops unless you run it on another machine that stays on. Conductor sells hosted ones as Conductor Cloud, on a paid plan.",
      "**The starting settings need a look.** Agents run commands and edit files without asking, the commit and pull request buttons are hidden, and finished copies of a project stay on your disk. You can change all three in the settings.",
      "**It’s young, and it shows.** The first version came out in March 2026. Updates arrive every few days, and the public issue tracker is busy with bugs.",
    ],
  },
  window: {
    src: "/store-preview/guides/conductor/t3-thread.webp",
    width: 2880,
    height: 1800,
    alt: "T3 Code with a list of conversations on the left, and one request being worked on by Claude, Codex, Muse and Gemini at the same time",
  },
  slides: [],
  originalLead: "/store-preview/guides/conductor/conductor-workspace.webp",
  headline: "How does T3 Code feel next to Conductor?",
  body: "T3 Code opens on one question: what should we build? **It starts from the conversation**, and keeps changed files, a terminal and a browser in panels you open when you want them. Conductor starts from the job. Each task gets its own workspace, with the changed files and the pull request beside the chat.",
  result:
    "The list on the left of T3 Code works like an inbox. A conversation moves out of the way while its agent is busy, then comes back to the top when it’s done or needs an answer.",
  snag: "T3 Code is young, and it shows. Its public issue tracker is busy with bugs, and updates come every few days. It also hides its commit and pull request buttons until you turn them on in the settings, so the end of a job is less obvious than in Conductor.",
  comparison: "Features: can T3 Code replace Conductor?",
  tradeoff:
    "On your own computer, yes, for most people. T3 Code runs many agents side by side, as Conductor does, and adds Windows, Linux and Android. **What you give up is Conductor Cloud**, where agents keep going on a hosted computer after you close your laptop. T3 Code can only do that if you have another machine that stays on.",
  stories: [
    {
      kind: "story",
      id: "copies",
      heading: "Can T3 Code give every task its own copy of the project?",
      blocks: [
        {
          text: [
            "Yes, but you have to ask for it. This is what people like most about Conductor: every task gets its own copy, so agents on different tasks don’t edit the same files. T3 Code starts in the copy you already have. Choose New worktree below the message box, or make it the default for a project.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              src: "/store-preview/guides/t3-review/t3-task-setup.webp",
              alt: "T3 Code’s message box, with Current checkout on the left below it, and the branch and Full access on the right",
              width: 1600,
              height: 640,
            },
          ],
        },
        {
          text: [
            "**Works well:** You can send one request to several models at once, and T3 Code gives each its own copy to work in.",
          ],
        },
        {
          text: [
            "**Falls short:** Finished copies stay on your disk unless you turn on cleanup. Then T3 Code can delete them after a merge, or after a number of days you choose.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Worktrees in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md",
        },
        ", ",
        {
          text: "Storage cleanup in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/main/docs/user/project-settings.md#storage-cleanup",
        },
        ", ",
        {
          text: "Worktrees in Conductor",
          href: "https://www.conductor.build/docs/concepts/git-worktrees",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "phone",
      heading: "Can you carry on from your phone in T3 Code?",
      blocks: [
        {
          text: [
            "Yes, on iPhone, iPad and Android, and it’s one of the two things people praise most. You can start a task, approve an agent’s next step, read its changes and review a pull request. Conductor can also be controlled from an iPhone, but not from Android.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              src: "/store-preview/guides/conductor/t3-phone.webp",
              alt: "T3 Code on a computer and an iPhone, where an agent asks permission to run a command",
              width: 2000,
              height: 1367,
            },
          ],
        },
        {
          text: [
            "**Works well:** One person switched from Claude Code’s own remote control partway through a conference, and says T3 Code “never dropped once”.",
          ],
        },
        {
          text: [
            "**Falls short:** Your phone is a remote control. The work happens on your computer, which has to stay awake. One person also reports dropped connections when that computer is on Airtel broadband in India.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "T3 Code from a conference",
          href: "https://bsky.app/profile/davideimola.dev/post/3n2lhejmf2l2a",
        },
        ", ",
        {
          text: "How T3 Code connects your devices",
          href: "https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md",
        },
        ", ",
        {
          text: "Dropped connections on Airtel",
          href: "https://github.com/pingdotgg/t3code/issues/61364",
        },
        ", ",
        {
          text: "Remote control in Conductor",
          href: "https://www.conductor.build/changelog/0.106.0-remote-control",
        },
        ", ",
        {
          text: "The T3 Code picture, from its maker",
          href: "https://github.com/pingdotgg/t3code",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "finish",
      heading: "Can T3 Code take a job all the way to a merge?",
      blocks: [
        {
          text: [
            "Yes. You can comment on changed lines, send those comments back to the agent, then open and merge the pull request without leaving T3 Code. It shows checks and comments too.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              src: "/store-preview/guides/t3-review/t3-finish.webp",
              alt: "A finished request in T3 Code with what changed, and a panel with the commit buttons turned on and 71 lines added",
              width: 1330,
              height: 384,
            },
            {
              label: "Conductor",
              src: "/store-preview/guides/conductor/conductor-changes.webp",
              alt: "Conductor’s list of changed files beside a chat, with tabs for changes and checks and a green Merge button",
              width: 1399,
              height: 891,
            },
          ],
        },
        {
          text: [
            "**Works well:** An agent can watch the pull request for you, and it isn’t tied to GitHub. GitLab, Bitbucket and Azure DevOps work too.",
          ],
        },
        {
          text: [
            "**Falls short:** Conductor makes the last stretch easier to follow. Its Checks tab puts failed tests, open comments and your own to-dos in one list, so you can see what still stands between you and a merge.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Pull requests in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/main/docs/user/source-control.md",
        },
        ", ",
        {
          text: "Comments on changes in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/main/docs/user/diffs.md",
        },
        ", ",
        {
          text: "Conductor’s Checks tab",
          href: "https://www.conductor.build/docs/reference/checks",
        },
        ", ",
        {
          text: "T3 Code’s picture",
          href: "https://github.com/pingdotgg/t3code",
        },
        ", ",
        {
          text: "Conductor’s picture",
          href: "https://www.conductor.build/",
        },
        ".",
      ],
    },
  ],
  compatibility: {
    heading: "Can you open your Conductor projects in T3 Code?",
    body: "Yes, because both work on ordinary Git repositories. Commit or push what’s in each Conductor workspace, then add the same project to T3 Code. **Set up your scripts again**, and finish open conversations first. T3 Code can bring in recent Claude Code and Codex chats, but we haven’t checked that it finds the ones you started in Conductor. You can run both apps on one project while you decide, as long as each has its own branch.",
    evidence: {
      label: "How T3 Code sets up a project",
      href: "https://github.com/pingdotgg/t3code/blob/main/docs/user/t3-json.md",
    },
  },
  takeaway:
    "**Switch to T3 Code if you work on Windows or Linux**, carry an Android phone, or want an open-source app that you can change. **Stay with Conductor if you want agents running in the cloud** without looking after a server, or like having the last steps before a merge laid out for you. Both are free on your own computer, so trying T3 Code for a week costs you nothing but the setup.",
  feedback:
    "T3 Code’s grades cover features, development and user feedback. Speed isn’t graded yet, so there’s no overall grade. Development is the share of full months, up to the last 12, that brought a finished release. Compatibility doesn’t apply, because both apps work on the same Git projects. How good the code is depends on the agent and model you connect, so it isn’t part of any grade. Features come from each maker’s documentation. Agent-Native, which publishes this guide, makes a desktop app in the same field.",
  original: "conductor",
  studies: {},
  questions: [
    [
      "Is T3 Code really free?",
      "**Yes, and it’s open source.** You pay only for the agents you use, such as a Claude or ChatGPT plan. T3 Connect, which reaches your computers from other devices, is free for three of them. For more, pay for T3 Chat or connect them yourself.",
      "T3 Code’s common questions",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/faq.md",
    ],
    [
      "Can I use my Claude or ChatGPT plan with T3 Code?",
      "**Yes.** T3 Code runs the Claude Code or Codex on your computer and uses its sign-in. If you don’t have either yet, its welcome page can install them.",
      "How to install T3 Code",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md",
    ],
    [
      "Is Conductor shutting down?",
      "**No.** When it joined Meta in November 2026, it said its cloud service would close and something new would follow. It has since taken that back, and says it will keep developing Conductor.",
      "Conductor’s announcement",
      "https://www.conductor.build/announcement",
    ],
    [
      "Does my code go to T3 Code’s servers?",
      "**Its makers say no.** Your code goes from your computer to the company whose agent you use. T3 Code does send usage figures, such as which model you picked. There’s no switch for that in Settings. You turn it off with a line in your computer’s own setup, described on the page below.",
      "What T3 Code collects",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/telemetry.md",
    ],
    [
      "Will T3 Code ask before it changes something?",
      "**Not until you tell it to.** New conversations start with Full access, so an agent can edit files and run commands without asking. Choose Supervised below the message box and it asks first. Conductor’s agents can do anything your own account can too, and it also lets you approve actions before they run.",
      "T3 Code’s permission modes",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/permission-modes.md",
    ],
  ],
  reports: [
    {
      name: "T3 Code",
      love: "People most often praise **switching between agents** and **picking work up from a phone**. Several also like the inbox, which hides a conversation until it needs them.",
      miss: "People most often **miss something they had in another app**, such as easy cleanup of old copies. Some object that it reports usage unless you turn that off. Most bug reports are on its own issue tracker.",
      quotes: [
        {
          text: "The sidebar is the best in the business, it's so nice to be able to settle/snooze threads.",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50540183",
        },
        {
          text: "So I just switched to Codex. Same interface, same workflow, just a different value in a dropdown.",
          source: "Hacker News, December 2026",
          href: "https://news.ycombinator.com/item?id=51004004",
        },
        {
          text: "I've taken up T3Code but I genuinely miss some of the out-of-the-box features of Conductor. Conductor makes it so easy to clean up work trees after archiving workspaces.",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50477897",
        },
        {
          text: "I tried a T3 code for a hot second, but found it too buggy and missing features I missed from Claude Code Desktop.",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50385453",
        },
      ],
    },
    {
      name: "Conductor",
      love: "People love that **every task gets its own copy of the project** without any setup, and that they can keep an eye on many agents at once.",
      miss: "Several people **missed a plain terminal** or moved to a lighter app. Others struggled with work that spans several repositories, which Conductor has since made easier, and one doesn’t want to rely on closed source.",
      quotes: [
        {
          text: "When you're running several agents in parallel it becomes very handy compared to the terminal.",
          source: "Hacker News, August 2025",
          href: "https://news.ycombinator.com/item?id=44934481",
        },
        {
          text: "They basically took 90% of the friction out of working with and using worktrees.",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50370861",
        },
        {
          text: "I like conductor.build, they are doing amazing job, but I don't want to give up my freedom and get heavily reliant on closed source",
          source: "Hacker News, February 2026",
          href: "https://news.ycombinator.com/item?id=46936390",
        },
      ],
    },
  ],
};
