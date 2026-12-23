import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const t3: AppGuide = {
  id: "t3",
  name: "T3 Code",
  path: "/apps/reviews/t3/",
  title: "T3 Code review 2027: Can it replace Conductor?",
  description:
    "T3 Code suits people who run coding agents on Windows or Linux, or carry an Android phone. Keep Conductor if you want agents running in the cloud.",
  intro:
    "T3 Code and Conductor do the same basic job: they run several coding agents at once and keep their work apart. T3 Code also runs on Windows and Linux, and works from an Android phone as well as an iPhone. So what would you miss if you left Conductor?",
  verdict: {
    intro:
      "T3 Code works like an inbox for your coding agents. A conversation moves out of the way while its agent is busy, then comes back to the top when it’s done or needs an answer. **It suits people who use more than one agent, or more than one kind of computer.** It’s still a beta, so expect a few rough edges.",
    good: [
      "**All your agents fit in one app.** Claude Code, Codex, OpenCode and others work side by side, and you can hand a conversation from one to another partway through. T3 Code uses the Claude or ChatGPT plan you already have. Conductor does this too, so it’s a reason to like T3 Code but not a reason to switch.",
      "**It runs on almost any computer, and on your phone.** There are versions for Mac, Windows and Linux, and apps for iPhone and Android. From your phone you can start a task, read the changes and approve an agent’s next step. Conductor needs a Mac, and its phone app is for iPhone only.",
      "**It’s free, and its code is open.** You pay only for the agents you connect. T3 Connect, which reaches your computers from other devices, is free for up to three of them. For more, pay for T3 Chat or set up the connection yourself.",
    ],
    bad: [
      "**Your agents stop when your computer does.** T3 Code has no hosted version, so working overnight means leaving a machine on. Conductor Cloud keeps going after you close your laptop, though it needs a paid plan.",
      "**It’s young, and people run into bugs.** Its public issue list is busy with them. One person gave up after a short trial because it was “too buggy”. Another, who moved from Conductor, still opens a separate editor “just to jump to definitions”.",
      "**It starts with few safeguards.** A new conversation works on the copy of the project you already have, and can change files without asking. Choose New worktree for a separate copy, and Supervised if you want T3 Code to ask first.",
    ],
  },
  edition:
    "Checked December 2026 · T3 Code 0.1.17 (Beta) · Mac, Windows and Linux",
  choice: "A free, open-source Conductor alternative for any computer",
  reason:
    "T3 Code suits people who don’t want to settle on one agent or one computer. **It runs on Mac, Windows and Linux, and you can carry on from an iPhone or an Android phone.**",
  window: {
    src: "/store-preview/guides/conductor/t3-thread.webp",
    width: 2880,
    height: 1800,
    alt: "T3 Code with a list of conversations on the left, and one request being worked on by Claude, Codex, Muse and Gemini",
  },
  slides: [
    {
      src: "/store-preview/guides/conductor/t3-thread.webp",
      alt: "T3 Code with a list of conversations on the left, and one request being worked on by Claude, Codex, Muse and Gemini",
      caption:
        "T3 Code lists conversations on the left. Here, one request is shared among four agents.",
      source: "https://t3.codes/",
      width: 2880,
      height: 1800,
    },
  ],
  originalLead: "/store-preview/guides/conductor/conductor-workspace.webp",
  headline: "How does T3 Code look next to Conductor?",
  body: "T3 Code starts from the conversation. Changed files, a terminal and a browser stay in panels until you want them. **Conductor starts from the job.** Each task gets a workspace, with the changed files and the pull request beside the chat.",
  result:
    "If you often have several agents running, T3 Code’s list saves you from checking on each one. Whatever needs you is at the top.",
  snag: "The end of a job is less obvious than in Conductor. T3 Code hides its commit and pull request buttons until you turn them on in the settings.",
  comparison: "Features: can T3 Code replace Conductor?",
  tradeoff:
    "On your own computer, T3 Code can replace Conductor for most people. It runs many agents side by side, as Conductor does, and adds Windows, Linux and Android. **What you give up is Conductor Cloud**, where agents keep going on a hosted computer. With T3 Code, you need another machine of your own that stays on.",
  stories: [
    {
      kind: "story",
      id: "copies",
      heading: "Can T3 Code give every task its own copy of the project?",
      blocks: [
        {
          text: [
            "Yes, but you have to ask for it. Conductor’s fans praise this: every task gets its own copy, so agents on different tasks don’t edit the same files. **T3 Code starts in the copy you already have.** Choose New worktree below the message box, or make it the default for a project.",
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
            "**On the plus side:** T3 Code’s documentation says you can send one request to several models at once, and each gets its own copy to work in.",
          ],
        },
        {
          text: [
            "**The catch:** Finished copies stay on your disk unless you turn on cleanup. T3 Code can then delete them after a merge, or after a number of days you choose.",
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
          text: "Cleanup in T3 Code",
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
            "Yes, on iPhone, iPad and Android, and people often praise it. **Your phone is a remote control, though.** The work happens on your computer, which has to stay awake.",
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
            "**On the plus side:** One person moved from Claude Code’s own remote control to T3 Code partway through a conference, and says it “never dropped once”.",
          ],
        },
        {
          text: [
            "**The catch:** Another reports dropped connections when their computer is on Airtel broadband in India, so try it on your own network before you rely on it.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "T3 Code at a conference",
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
          text: "T3 Code’s own picture",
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
            "Yes. You can comment on changed lines, send the comments back to the agent, then open and merge the pull request without leaving T3 Code. **Conductor adds a checklist for this last stretch.** Its Checks tab puts failed tests, open comments and your own to-dos in one list, so you can see what still stands between you and a merge.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              src: "/store-preview/guides/t3-review/t3-finish.webp",
              alt: "A finished request in T3 Code, and a panel with the commit buttons turned on and 71 lines added",
              width: 1330,
              height: 384,
            },
            {
              label: "Conductor",
              src: "/store-preview/guides/conductor/conductor-workspace.webp",
              alt: "Conductor with workspaces on the left, a chat in the middle, and changed files under a green Merge button on the right",
              width: 2798,
              height: 1344,
            },
          ],
        },
        {
          text: [
            "**On the plus side:** By its documentation, T3 Code works with GitLab, Bitbucket and Azure DevOps as well as GitHub, and an agent can watch the pull request for you. Conductor also takes projects from other hosts on your Mac, but not in its cloud.",
          ],
        },
        {
          text: [
            "**The catch:** T3 Code shows checks and comments too, but we found no single list of everything left to do, like Conductor’s.",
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
          text: "Which hosts Conductor Cloud works with",
          href: "https://www.conductor.build/docs/cloud/faq",
        },
        ", ",
        {
          text: "T3 Code’s own picture",
          href: "https://github.com/pingdotgg/t3code",
        },
        ", ",
        {
          text: "Conductor’s own picture",
          href: "https://www.conductor.build/",
        },
        ".",
      ],
    },
  ],
  compatibility: {
    heading: "Can you bring your Conductor projects to T3 Code?",
    body: "Yes, because both work on ordinary Git repositories. Commit or push what’s in each Conductor workspace, then add the same project to T3 Code. **Finish open conversations first, and set up your scripts again.** T3 Code’s documentation says it can bring in recent Claude Code and Codex chats. We haven’t tried that, with chats from Conductor or anywhere else. You can run both apps on one project while you decide, as long as each has its own branch.",
    evidence: {
      label: "How T3 Code sets up a project",
      href: "https://github.com/pingdotgg/t3code/blob/main/docs/user/t3-json.md",
    },
  },
  takeaway:
    "**Switch to T3 Code if you work on Windows or Linux**, carry an Android phone, or want an open-source app you can change.\n\n**Stay with Conductor if you want agents running in the cloud** without looking after a machine, or like having the last steps before a merge laid out for you. Both are free on your own computer, so you can try T3 Code for a week before you decide.\n\nAgent-Native Desktop, which we make, is built on T3 Code.",
  activity:
    "**T3 Code is changing very quickly.** Its public code went from about 400 changes in June 2026 to more than 6,700 in November. The count includes automated changes. Fast work brings fixes sooner, but it also means the app you learn this month may look different next month.",
  method: [
    [
      "We compared T3 Code 0.1.17 (Beta) with Conductor 0.107.2 in December 2026. What we say about both apps comes from their makers’ documentation and from people who use them. We opened T3 Code for the picture of its message box, but we didn’t run any jobs in it, and we didn’t use a Conductor account.",
    ],
    [
      "Speed isn’t graded. Compatibility doesn’t apply, because both apps work on the same Git projects. How good the code is depends on the agent and model you connect, so it isn’t part of any grade.",
    ],
    [
      "Development is the share of full months with a public release since the first one, counting at most the last 12. Conductor had one in all 12. T3 Code first came out in March 2026 and has had one in each of the 8 full months since.",
    ],
    [
      "The picture of T3 Code’s message box is ours. The others are the makers’ own, and some show made-up projects.",
    ],
    [
      "A Claude model wrote this review, and Gemini, Muse and GPT models helped sort the user reviews. Conductor is now part of Meta, which also makes Muse, and Anthropic, Google and OpenAI have their own apps for running coding agents.",
    ],
  ],
  original: "conductor",
  studies: {},
  questions: [
    [
      "Can I use my Claude or ChatGPT plan with T3 Code?",
      "**Yes.** T3 Code runs the Claude Code or Codex on your computer and uses its sign-in. If you don’t have either yet, its welcome page can install them.",
      "How to install T3 Code",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md",
    ],
    [
      "Is Conductor shutting down?",
      "**No.** When it joined Meta in November 2026, it said its cloud service would close. It has since taken that back, and says it will keep developing Conductor.",
      "Conductor’s announcement",
      "https://www.conductor.build/announcement",
    ],
    [
      "Does my code go to T3 Code’s servers?",
      "**Its makers say no.** Your code goes from your computer to the company whose agent you use. T3 Code does send usage figures, such as which model you picked. There’s no switch for that in Settings. You turn it off with a line in your computer’s own setup.",
      "What T3 Code collects",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/telemetry.md",
    ],
    [
      "Will T3 Code ask before it changes something?",
      "**Not until you tell it to.** New conversations start with Full access, so an agent can edit files and run commands without asking. Choose Supervised below the message box and it asks first. Conductor’s agents can do anything your own account can too, and it can ask you to approve some actions before they run.",
      "T3 Code’s permission modes",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/permission-modes.md",
    ],
  ],
};
