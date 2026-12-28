import { t3Copies } from "../clips";
import { conductorPerformance } from "../conductor-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const t3: AppGuide = {
  id: "t3",
  performance: conductorPerformance.summary,
  performanceText: conductorPerformance,
  name: "T3 Code",
  path: "/apps/reviews/t3/",
  title: "T3 Code review 2027: Can it replace Conductor?",
  description:
    "T3 Code brings your coding agents into one inbox. You can follow their work from your phone, but your computer has to stay on.",
  intro:
    "T3 Code is a free inbox for coding agents, with phone apps to check in from away. **What keeps the work going once you close your laptop?**",
  verdict: {
    intro:
      "**When several coding agents run at once, how do you tell which one needs an answer?** A busy conversation drops out of the way and comes back when the agent finishes or has a question. If you’re moving from Conductor, check where each agent will edit files.\n\nT3 Code starts in your existing project unless you choose a separate copy.",
    good: [
      "**You can change agents in the middle of a job.** T3 Code says you can start with Claude Code and hand the conversation to Codex. Long chats get shortened and attachments stay behind, so send any files the next agent needs.",
      "**You can answer an agent from your phone.** On iPhone or Android, you can start a task, read the changes and approve an agent’s next step.\n\nConductor needs a Mac, and its phone app is for iPhone only.",
      "**The desktop app is free and open source.** Agent subscriptions are separate. T3 Connect lets you reach up to three computers for free.\n\nFor more, pay for T3 Chat or set up the connection yourself.",
    ],
    bad: [
      "**Your agents stop when your computer does.** T3 Code has no hosted version, so working overnight means leaving a machine on. Conductor Cloud keeps going after you close your laptop, though it needs a paid plan.",
      "**It’s still a beta.** One person gave up after a short trial because it was “too buggy”. Another, who moved from Conductor, still opens a separate editor “just to jump to definitions”.",
      "**Two agents can edit the same files by default.** Choose New worktree to give a job its own copy of the project. Choose Supervised if you want the agent to ask before it makes changes.",
    ],
  },
  edition:
    "Checked December 2026 · T3 Code 0.1.17 (Beta) · Mac, Windows and Linux",
  choice: "A free, open-source alternative to Conductor",
  reason:
    "T3 Code lets you change agents in the middle of a job and carry on from your phone. **It runs on Mac, Windows and Linux, with iPhone and Android apps.**",
  window: {
    src: "/store-preview/guides/conductor/t3-thread.webp",
    width: 2880,
    height: 1800,
    alt: "T3 Code with a list of conversations on the left, and one request being worked on by Claude, Codex, Muse and Gemini",
  },
  slides: [],
  originalLead: "/store-preview/guides/conductor/conductor-workspace.webp",
  hideOriginalGallery: true,
  headline: "How does T3 Code look next to Conductor?",
  body: "**T3 Code puts the conversation first.** You can bring up changed files, a terminal or a browser as needed. Conductor gives each task a workspace with the changes and pull request beside the chat.",
  result:
    "If you often have several agents running, T3 Code’s list saves you from checking on each one. Whatever needs you is at the top.",
  snag: "Commit and pull request buttons can be turned on in Settings if you don’t see them.",
  comparison: "Features: can T3 Code replace Conductor?",
  tradeoff:
    "Both apps let you run agents side by side, review their edits and merge a pull request. **What you give up is Conductor Cloud.** To close your laptop while a job runs, you’ll need to run T3 Code on a different computer or server that stays on.",
  notes: {
    "several-agents":
      "Conductor includes the agents. T3 Code can install Claude Code and Codex for you. You add OpenCode yourself.",
    "comment-lines": "Comments go back to the agent as instructions.",
    "agent-finished":
      "T3 Code groups threads that are actively running in a Working section and returns them when they finish, fail, or need input. Conductor sends a completion notification when an agent finishes, in local workspaces too.",
    "pull-requests":
      "Conductor adds a Checks page that shows what still blocks a merge. In T3 Code, you can comment on changed lines, send the comments back to the agent, then open and merge the pull request without leaving T3 Code.",
    "setup-scripts":
      "Each one can run a setup script when a new copy is made. T3 Code skips it when an agent makes the copy, unless that agent has Full access.",
    "several-repositories":
      "Conductor turned this on for everyone in December 2026, for work on your Mac. T3 Code covers several repositories in one task.",
    "shared-chat":
      "Conductor lets Pro users share a workspace. Working together live needs a Team plan, which is invite-only. In T3 Code, a guest can suggest messages and you approve them.",
    "laptop-closed":
      "Conductor Cloud requires a paid Pro, Team or Enterprise plan. T3 Code needs another machine that stays on.",
    "windows-linux":
      "Conductor is a Mac app. T3 Code runs on Mac, Windows and Linux.",
    phone: "Conductor has an iPhone app. T3 Code has iPhone and Android apps.",
    "separate-copies":
      "In T3 Code, you choose a separate copy for each thread or make it the default. Conductor gives each task its own copy automatically.",
  },
  stories: [
    {
      kind: "story",
      id: "copies",
      heading: "Can T3 Code give every task its own copy of the project?",
      blocks: [
        {
          text: [
            "**Choose New worktree to give a task its own copy.** Conductor does this automatically.",
          ],
        },
        {
          text: [
            "**Current checkout shares the files you’re already editing.** That’s the default, so two agents can change the same files. Switch the setting below the message box before starting the second task, or set New worktree as the project default.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              src: "/store-preview/guides/t3-review/t3-checkout-selector-crop2.webp",
              alt: "T3 Code’s checkout selector open below the message box, showing Current checkout and New worktree",
              width: 720,
              height: 264,
            },
          ],
        },
        {
          text: [
            "Finished copies stay on your disk unless you turn on cleanup. T3 Code can then delete them after a merge, or after a number of days you choose.",
          ],
        },
      ],
      clip: t3Copies,
      credit: [
        "Sources: ",
        {
          text: "Worktrees in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/thread-sidebar.md",
        },
        ", ",
        {
          text: "Cleanup in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/project-settings.md#storage-cleanup",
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
      id: "several-models",
      heading: "Can you send one request to several models?",
      blocks: [
        {
          text: [
            "**Each model gets the same prompt and a separate copy of the project.** In a Git project, start a thread and Shift-click several models in the picker. Their answers arrive in separate threads for you to compare.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              detail: "Multi-model picker",
              src: "/store-preview/guides/t3-review/t3-several-models.webp?v=49d7eeba27",
              alt: "T3 Code in a clean Fieldnotes Git repository with the model picker open showing both Flint 1.1 Free and Muse Ember 1.1 Free checkmarked, both listed in the empty composer, and New worktree from main automatically selected, with no prompt sent",
              width: 740,
              height: 475,
            },
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Worktrees in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/thread-sidebar.md",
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
            "**Your phone is a remote control, as long as your computer stays on.** You can start a task, read the changes and approve an agent’s next step while you’re out, but the work happens on your computer.",
          ],
        },
        {
          text: [
            "Unlike Conductor’s phone app, it’s available for Android as well as iPhone.",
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
            "T3 Connect links your phone to your computer when you sign in with the same account on both. You can reach up to three computers for free, and your phone doesn’t count toward that limit.",
          ],
        },
        {
          text: [
            "**Closing the last desktop window ends the connection** unless you’ve set up the background service. Leave the computer awake.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "How T3 Code connects your devices",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/remote-access.md",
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
            "**Yes. You can comment on changed lines, send the comments back to the agent, then open and merge the pull request without leaving T3 Code.**",
          ],
        },
        {
          text: [
            "**Conductor makes it easier to see what’s left.** Its Checks tab puts failed tests, open comments and your own to-dos in one list. T3 Code shows checks and comments too, but we didn’t find a single list like that.",
          ],
        },
        {
          images: [
            {
              label: "T3 Code",
              src: "/store-preview/guides/t3-review/t3-commit.webp",
              alt: "A finished request in T3 Code, and a panel with the commit buttons turned on and 71 lines added",
              width: 1330,
              height: 372,
            },
          ],
        },
        {
          images: [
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
            "If your team doesn’t use GitHub, T3 Code also lists GitLab, Bitbucket and Azure DevOps. Conductor supports other Git hosts on your Mac, but Conductor Cloud requires GitHub.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Pull requests in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/source-control.md",
        },
        ", ",
        {
          text: "Comments on changes in T3 Code",
          href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/diffs.md",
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
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Save your changes on a branch, then open the same project in T3 Code.**",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Git project on a branch",
          cells: [
            { status: "verified", text: "Works" },
            "Both apps work with ordinary Git repositories, so the same project opens in T3 Code.",
          ],
        },
        {
          app: "Recent Claude Code / Codex conversations",
          cells: [
            { status: "partial", text: "Imports, attachments skipped" },
            "**T3 Code says it can import them from your computer.**",
          ],
        },
        {
          app: "Unfinished Conductor chats",
          cells: [
            { status: "partial", text: "Partly" },
            "We imported one unfinished Codex chat. After we quit Conductor, we could continue it in T3 Code. The prompt, reply, model, folder and branch carried over. The running command, interrupted status and High effort setting didn’t. T3 Code showed Conductor’s hidden instructions as our own messages and used them for the chat title.",
          ],
        },
      ],
    },
    body: "**Quit Conductor before you continue an imported Codex chat.** While Conductor was open, Codex wouldn’t accept our next message. If you import a Claude Code or Codex chat from your computer, send the agent any attachments again.",
    evidence: {
      label: "What T3 Code can import",
      href: "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/welcome-page.md",
    },
  },
  takeaway:
    "**Switch to T3 Code if you work on Windows or Linux**, carry an Android phone, or want an open-source app you can change.\n\n**Stay with Conductor if you want agents running in the cloud** without looking after a machine, or like having the last steps before a merge laid out for you.\n\nBoth are free on your own computer, so you can try T3 Code for a week before you decide.\n\nAgent-Native Desktop, which we make, is built on T3 Code.",
  activity:
    "**T3 Code shipped an update every full month from April through November 2026.** It first came out in March. Conductor shipped updates in all twelve months checked.",
  method: [
    [
      "Conductor gets half credit for cloud jobs, which require at least a Pro plan.",
    ],
    [
      "We compared T3 Code 0.1.17 (Beta) with Conductor 0.107.2 in December 2026. What we say about both apps comes from their makers’ documentation and from people who use them.\n\nFor this review we took a picture of T3 Code’s message box and timed it against Conductor. A separate scripted test of how it recovers from a failed edit is on our method page and doesn’t count here.\n\nWe used a free Conductor account for the speed test. On December 27, we also tried T3 Code’s history import in a fresh profile. The imported Codex chat remembered a code word from before the switch. We didn’t test Claude Code chats from Conductor.",
    ],
    [
      "We compared the apps that manage the work. We didn’t grade the code written by the agents you connect.",
    ],
    [
      "For Development we checked dated releases from December 2025 through November 2026. We counted only full months after each app’s first release.",
    ],
    [
      "A Claude model wrote this review, a GPT model edited it, and Gemini and Muse models helped sort the user reviews. Conductor is now part of Meta, which also makes Muse, and Anthropic, Google and OpenAI have their own apps for running coding agents.",
    ],
  ],
  original: "conductor",
  studies: {},
  questions: [
    [
      "Can I use my Claude or ChatGPT plan with T3 Code?",
      "**Yes.** T3 Code uses your existing Claude Code or Codex sign-in. If you need to install either tool, you can do that from the welcome page.",
      "How to install T3 Code",
      "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/install.md",
    ],
    [
      "Is Conductor shutting down?",
      "**No.** In November 2026 it said it was joining Meta and would close its cloud service. On November 13 it announced that “Conductor isn’t shutting down”.\n\nAn older page on its site still says the cloud service will close.",
      "Conductor’s changelog",
      "https://www.conductor.build/changelog/0.94.2-conductor-is-back",
    ],
    [
      "Does my code go to T3 Code’s servers?",
      "**Your code and prompts go directly to the provider you choose, by its makers’ description.** T3 Code also sends usage figures, such as which model you picked. To turn those reports off in the desktop version we checked, set DO_NOT_TRACK=1 in your environment and restart the app.",
      "What T3 Code collects",
      "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/telemetry.md",
    ],
    [
      "Will T3 Code ask before it changes something?",
      "**Check the setting below the message box.** T3 Code’s default is Full access, which lets agents edit files and run commands without asking. Choose Supervised to have the agent ask before editing files or running commands.\n\nA project or your employer can change which settings apply.",
      "T3 Code’s permission modes",
      "https://github.com/pingdotgg/t3code/blob/v0.1.17/docs/user/permission-modes.md",
    ],
  ],
};
