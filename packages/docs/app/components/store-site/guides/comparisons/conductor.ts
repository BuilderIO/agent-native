import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const conductor: GuideData = {
  slug: "conductor",
  grid: {
    apps: ["Conductor", "T3 Code", "Emdash"],
    rows: [
      {
        id: "separate-copies",
        name: "A separate copy of the project for each task",
        values: ["verified", "verified", "verified"],
        note: "In T3 Code, you choose this for each thread or make it the default. Emdash puts every task in its own copy of the project, on its own branch.",
        sources: [
          "https://www.conductor.build/docs/concepts/git-worktrees",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/AGENTS.md",
        ],
      },
      {
        id: "several-agents",
        name: "Claude Code, Codex and OpenCode in one app",
        values: ["verified", "verified", "verified"],
        note: "Conductor includes the agents. T3 Code can install Claude Code and Codex for you. You add OpenCode yourself. Emdash finds the agents installed on your machine, including Claude Code, Codex and OpenCode.",
        sources: [
          "https://www.conductor.build/docs/reference/harnesses",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/README.md",
        ],
      },
      {
        id: "comment-lines",
        name: "Comment on changed lines",
        values: ["verified", "verified", "verified"],
        note: "Comments go back to the agent as instructions. In Emdash, comments sit on changed lines in the diff.",
        sources: [
          "https://www.conductor.build/docs/reference/diff-viewer",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/diffs.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/apps/emdash-desktop/src/core/features/source-control/browser/diff-view/comments/monaco-comment-manager.ts",
        ],
      },
      {
        id: "agent-finished",
        name: "See when an agent finishes",
        values: ["unknown", "verified", "verified"],
        note: "T3 Code groups threads that are actively running in a Working section and returns them when they finish, fail, or need input. We haven’t confirmed this in Conductor. Emdash shows each agent’s state next to its task in the sidebar.",
        sources: [
          "",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/apps/emdash-desktop/src/core/features/workbench/browser/sidebar/task-sidebar-agent-status.tsx#L45-L50",
        ],
      },
      {
        id: "pull-requests",
        name: "Open and merge pull requests",
        values: ["verified", "verified", "verified"],
        note: "Conductor adds a Checks page that shows what still blocks a merge. Emdash creates pull requests, shows their automatic checks and merges them in one place.",
        sources: [
          "https://www.conductor.build/docs/reference/checks",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/source-control.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/README.md",
        ],
      },
      {
        id: "terminal",
        name: "Built-in terminal",
        values: ["verified", "verified", "verified"],
        note: "Each one opens a terminal beside the chat.",
        sources: [
          "https://www.conductor.build/docs/reference/big-terminal-mode",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/terminal.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/AGENTS.md",
        ],
      },
      {
        id: "setup-scripts",
        name: "Set up each copy automatically",
        values: ["verified", "verified", "verified"],
        note: "Each one can run a setup script when a new copy is made. T3 Code skips it when an agent makes the copy, unless that agent has Full access. Emdash reads its setup, run and teardown scripts from a settings file in your project.",
        sources: [
          "https://www.conductor.build/docs/reference/scripts",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/t3-json.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/agents/workflows/worktrees.md",
        ],
      },
      {
        id: "browser",
        name: "Built-in browser",
        values: ["verified", "verified", "verified"],
        note: "Each one opens web pages beside the chat.",
        sources: [
          "https://www.conductor.build/changelog",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/browser.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/apps/emdash-desktop/src/core/features/browser/browser/browser-pane.tsx",
        ],
      },
      {
        id: "several-repositories",
        name: "Several repositories in one task",
        values: ["verified", "verified", "missing"],
        note: "Conductor turned this on for everyone in December 2026, for work on your Mac. T3 Code covers several repositories in one task. Emdash holds one repository per project.",
        sources: [
          "https://www.conductor.build/changelog",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/multi-repo-projects.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/apps/emdash-desktop/src/core/primitives/projects/api/projects.ts",
        ],
      },
      {
        id: "shared-chat",
        name: "Work together in one chat",
        values: ["partial", "partial", "missing"],
        note: "Conductor lets Pro users share a workspace. Working together live needs a Team plan, which is invite-only. In T3 Code, a guest can suggest messages and you approve them. We found no shared chat in Emdash. Working together is left to its maker’s separate team product, which is on a waitlist.",
        sources: [
          "https://www.conductor.build/docs/cloud/faq",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/guest-links.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/apps/emdash-desktop/src/core/features/waitlist/contributions/browser/waitlist-card.tsx",
        ],
      },
      {
        id: "laptop-closed",
        name: "Keep working with your laptop closed",
        values: ["partial", "partial", "partial"],
        note: "Conductor Cloud requires a paid Pro, Team or Enterprise plan. T3 Code needs another machine that stays on. Emdash also needs a machine that stays on, yours over a secure connection.",
        sources: [
          "https://www.conductor.build/docs/cloud/faq",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/README.md",
        ],
      },
      {
        id: "windows-linux",
        name: "Runs on Windows and Linux",
        values: ["missing", "verified", "verified"],
        note: "Conductor is a Mac app. Emdash runs on Mac, Windows and Linux.",
        sources: [
          "https://www.conductor.build/docs/installation",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/README.md",
        ],
      },
      {
        id: "phone",
        name: "Control it from your phone",
        values: ["verified", "verified", "missing"],
        note: "Conductor has an iPhone app. T3 Code has iPhone and Android apps. We found no phone app for Emdash.",
        sources: [
          "https://www.conductor.build/changelog",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md",
          "https://github.com/generalaction/emdash/blob/v1.2.24/README.md",
        ],
      },
    ],
  },
  gridIntro:
    "**The main loss is Conductor Cloud.** With a Pro plan, your agents work on a hosted computer. Pro users can share a workspace with each other. Live teamwork needs a Team plan, which is invite-only for now. Neither T3 Code nor Emdash runs agents on a hosted computer for you. Both need a machine of your own that stays on. If you only run agents on your own machines, T3 Code covers nearly everything for free, and Emdash matches Conductor’s automatic separate copies.",
  feedback: [
    {
      name: "Conductor",
      love: "“A beautiful clean UI, great UX and just an overall smooth experience,” writes one person, who calls it “a huge productivity boost”. For another, the automatic copy of the project for each agent is “the killer feature”.",
      miss: "Openness and stability. “I don’t want to give up my freedom and get heavily reliant on closed source,” says one person who otherwise likes it. An early user stopped when their laptop “needed to be rebooted twice a day”.",
      quotes: [
        {
          text: "a huge productivity boost",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50370579",
        },
        {
          text: "the killer feature",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47619699",
        },
        {
          text: "I don't want to give up my freedom and get heavily reliant on closed source",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46936390",
        },
        {
          text: "needed to be rebooted twice a day",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47871275",
        },
      ],
    },
    {
      name: "T3 Code",
      love: "The way it handles many tasks. One person says “it’s so nice to be able to settle/snooze threads”. A “hardcore user of Conductor for a while” now calls T3 Code “excellent”.",
      miss: "One person who switched misses how easily Conductor cleans up finished work and still opens a separate editor “just to jump to definitions”. Bugs and slowdowns come up in T3 Code’s public issue list. One person found it “too buggy” in a short trial, and others object that usage reporting is on by default.",
      quotes: [
        {
          text: "it's so nice to be able to settle/snooze threads",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50540183",
        },
        {
          text: "excellent",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50370254",
        },
        {
          text: "just to jump to definitions",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50477897",
        },
        {
          text: "too buggy",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50385453",
        },
      ],
    },
    { name: "Emdash" },
  ],
  questions: [
    [
      "Is Conductor shutting down?",
      "No. In November 2026 it said it was joining Meta and would close its cloud service. On November 13 it announced that “Conductor isn’t shutting down”. An older page on its site still says the cloud service will close.",
      "Conductor’s changelog",
      "https://www.conductor.build/changelog/0.94.2-conductor-is-back",
    ],
    [
      "Can I use my Claude or ChatGPT plan with T3 Code or Emdash?",
      "Yes. T3 Code runs the Claude Code or Codex you’ve already signed in to. Emdash finds the agents installed on your machine and runs them on your own plans too.",
      "Claude in T3 Code",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/providers-claude.md",
    ],
    [
      "Is Emdash free?",
      "Yes. The desktop app is free and open source, and you can start without an Emdash account. Agent subscriptions are billed separately. Its maker’s team and cloud product is separate and is on a waitlist.",
      "Emdash’s license",
      "https://github.com/generalaction/emdash/blob/v1.2.24/LICENSE.md",
    ],
    [
      "Do any of these apps include AI models?",
      "Emdash and T3 Code don’t. Conductor includes one free Meta model for work on your Mac, and otherwise uses your own plans.",
      "Conductor’s changelog",
      "https://www.conductor.build/changelog",
    ],
    [
      "Will agents ask before changing things?",
      "Not always. T3 Code lets them run freely by default, and you can choose a stricter mode. Conductor can ask before some actions, but its agents have the same access to your Mac that you do, so important files need backups.",
      "T3 Code’s permission modes",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/permission-modes.md",
    ],
    [
      "Does my code go to T3 Code’s servers?",
      "Its makers say no. Your code goes from your computer to the company whose agent you use.",
      "T3 Code’s common questions",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/faq.md",
    ],
    [
      "Can you bring your projects?",
      "Yes, because all three work on ordinary Git repositories. Commit or push what’s in each workspace, then open the same project in T3 Code or Emdash. **Your setup scripts and buttons don’t move across unchanged.** T3 Code can import recent Claude Code and Codex conversations it finds on your computer, though we haven’t tried that with chats started in Conductor. Emdash works from its own settings file in your project, so copy your setup commands there. It no longer copies .env files into each task by itself, so list them there too. Conductor Cloud work moves back to your Mac first with “Transfer to local”. You can also run more than one of these apps on the same project while you decide. Give each its own branch.",
      "T3 Code’s welcome page",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/welcome-page.md",
    ],
  ],
  takeaway:
    "**Switch to T3 Code** if you use Windows, Linux or Android, carry an Android phone, or need several repositories in one task.\n\n**Switch to Emdash** if you want to keep working much as you do in Conductor. Each task gets its own copy of the project, with the changes and pull request in one window. It’s free on Mac, Windows and Linux.\n\n**Stay with Conductor** if you want agents running in the cloud without looking after a server, or its path from task to merged pull request already suits you.\n\nAgent-Native Desktop, which we make, is built on T3 Code.",
  method:
    "We give half credit for cloud jobs, which require at least a Pro plan.\n\nVersions. Conductor 0.107.2, T3 Code 0.1.17 (Beta) and Emdash v1.2.24, December 2026. Features and prices come from each product’s own pages, read December 24, 2026.\n\nFeature score. One point for supported, half for partial, none for missing, across 13 rows. Conductor scores 10, T3 Code 12 and Emdash 9.5. Emdash loses points because it has no phone app and no shared chat, holds one repository per project, and needs a remote machine of your own to keep working with your laptop closed.\n\nCompatibility. All three work on ordinary Git repositories. We haven’t tested how well instructions, past sessions and settings come across.\n\nUser feedback. Most reports about Conductor and T3 Code come from Hacker News. Without Hacker News, only 5 of Conductor’s 55 reports would remain, too few for a grade. Praise and criticism of Conductor were almost evenly split. A positive report is worth one point and a mixed one half. T3 Code’s public issue list only collects problems, so it doesn’t count. We haven’t verified the 40 firsthand opinions needed to grade user feedback for Emdash.\n\nDevelopment. The number of months with a dated public release, out of the last 12 full months, or every full month since the first release if that’s shorter. Conductor had releases in 12 of 12 months. T3 Code released a version in each of the eight full months from April through November 2026. Emdash had a stable desktop release in each of the 12 months from December 2025 through November 2026.\n\nPictures. All the pictures of Conductor and T3 Code are their makers’ own, and some show made-up projects. We took both Emdash pictures ourselves on a rented Mac. The shop in it is invented, and we made the changes by hand, without an agent. We didn’t use a Conductor account, so nothing about Conductor comes from our own testing. What we say about T3 Code comes from its documentation and its users. What we say about Emdash comes from its documentation and its code.\n\nClaude drafted this guide, GPT edited it, and Gemini and Muse models helped sort the user reviews. Conductor is now part of Meta, which also makes Muse, and Anthropic, OpenAI and Google have their own apps for running coding agents.",
};
