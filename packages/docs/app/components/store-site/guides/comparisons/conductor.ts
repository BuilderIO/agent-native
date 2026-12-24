import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const conductor: GuideData = {
  slug: "conductor",
  grid: {
    apps: ["Conductor", "T3 Code"],
    rows: [
      {
        id: "separate-copies",
        name: "A separate copy of the project for each task",
        values: ["verified", "verified"],
        note: "In T3 Code, you choose this for each thread or make it the default.",
        sources: [
          "https://www.conductor.build/docs/concepts/git-worktrees",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md",
        ],
      },
      {
        id: "several-agents",
        name: "Claude Code, Codex and OpenCode in one app",
        values: ["verified", "verified"],
        note: "Conductor includes the agents. T3 Code can install Claude Code and Codex for you. You add OpenCode yourself.",
        sources: [
          "https://www.conductor.build/docs/reference/harnesses",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md",
        ],
      },
      {
        id: "comment-lines",
        name: "Comment on changed lines",
        values: ["verified", "verified"],
        note: "Comments go back to the agent as instructions.",
        sources: [
          "https://www.conductor.build/docs/reference/diff-viewer",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/diffs.md",
        ],
      },
      {
        id: "agent-finished",
        name: "See when an agent finishes",
        values: ["unknown", "verified"],
        note: "T3 Code groups threads that are actively running in a Working section and returns them when they finish, fail, or need input. We haven’t confirmed this in Conductor.",
        sources: [
          "",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/thread-sidebar.md",
        ],
      },
      {
        id: "pull-requests",
        name: "Open and merge pull requests",
        values: ["verified", "verified"],
        note: "Conductor adds a Checks page that shows what still blocks a merge.",
        sources: [
          "https://www.conductor.build/docs/reference/checks",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/source-control.md",
        ],
      },
      {
        id: "terminal",
        name: "Built-in terminal",
        values: ["verified", "verified"],
        note: "Both open a terminal beside the chat.",
        sources: [
          "https://www.conductor.build/docs/reference/big-terminal-mode",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/terminal.md",
        ],
      },
      {
        id: "setup-scripts",
        name: "Set up each copy automatically",
        values: ["verified", "verified"],
        note: "Both run a setup script when a new copy is made.",
        sources: [
          "https://www.conductor.build/docs/reference/scripts",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/t3-json.md",
        ],
      },
      {
        id: "browser",
        name: "Built-in browser",
        values: ["verified", "verified"],
        note: "Both open web pages beside the chat.",
        sources: [
          "https://www.conductor.build/changelog",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/browser.md",
        ],
      },
      {
        id: "several-repositories",
        name: "Several repositories in one task",
        values: ["verified", "verified"],
        note: "Conductor turned this on for everyone in December 2026, for work on your Mac.",
        sources: [
          "https://www.conductor.build/changelog",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/multi-repo-projects.md",
        ],
      },
      {
        id: "shared-chat",
        name: "Work together in one chat",
        values: ["partial", "partial"],
        note: "Conductor lets Pro users share a workspace. Working together live needs a Team plan, which is invite-only. In T3 Code, a guest can suggest messages and you approve them.",
        sources: [
          "https://www.conductor.build/docs/cloud/faq",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/guest-links.md",
        ],
      },
      {
        id: "laptop-closed",
        name: "Keep working with your laptop closed",
        values: ["partial", "partial"],
        note: "Conductor Cloud requires a paid Pro, Team or Enterprise plan. T3 Code needs another machine that stays on.",
        sources: [
          "https://www.conductor.build/docs/cloud/faq",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md",
        ],
      },
      {
        id: "windows-linux",
        name: "Runs on Windows and Linux",
        values: ["missing", "verified"],
        note: "Conductor is a Mac app.",
        sources: [
          "https://www.conductor.build/docs/installation",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md",
        ],
      },
      {
        id: "phone",
        name: "Control it from your phone",
        values: ["verified", "verified"],
        note: "Conductor has an iPhone app. T3 Code has iPhone and Android apps.",
        sources: [
          "https://www.conductor.build/changelog",
          "https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md",
        ],
      },
    ],
  },
  gridIntro:
    "**The main loss is Conductor Cloud.** With a Pro plan, your agents work on a hosted computer. Pro users can share a workspace with each other. Live teamwork needs a Team plan, which is invite-only for now. If you only run agents on your own Mac, T3 Code covers nearly everything, and adds Windows, Linux and Android.",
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
  ],
  questions: [
    [
      "Is Conductor shutting down?",
      "No. In November 2026 it said it was joining Meta and would close its cloud service. On November 13 it announced that “Conductor isn’t shutting down”. An older page on its site still says the cloud service will close.",
      "Conductor’s changelog",
      "https://www.conductor.build/changelog/0.94.2-conductor-is-back",
    ],
    [
      "Can I use my Claude or ChatGPT plan with T3 Code?",
      "Yes. It runs the Claude Code or Codex you’ve already signed in to.",
      "Claude in T3 Code",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/providers-claude.md",
    ],
    [
      "Does either app include AI models?",
      "T3 Code doesn’t. Conductor includes one free Meta model for work on your Mac, and otherwise uses your own plans.",
      "Conductor’s changelog",
      "https://www.conductor.build/changelog",
    ],
    [
      "Will agents ask before changing things?",
      "Not always. T3 Code lets them run freely by default, and you can choose a stricter mode. Conductor can ask before some actions, but its agents have the same access to your Mac that you do. Back up anything important.",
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
      "Yes, because both work on ordinary Git repositories. Commit or push what’s in each workspace, then open the same project in T3 Code. **Your setup scripts and buttons don’t move across.** T3 Code can import recent Claude Code and Codex conversations it finds on your computer, though we haven’t tried that with chats started in Conductor. Copy your setup commands into T3 Code’s project settings. Move any Conductor Cloud work back to your Mac first with “Transfer to local”. You can also run both on the same project while you decide. Give each its own branch.",
      "T3 Code’s welcome page",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/welcome-page.md",
    ],
  ],
  takeaway:
    "**Switch to T3 Code** if you use Windows, Linux or Android, or want an app you can inspect and change.\n\n**Stay with Conductor** if you want agents running in the cloud without looking after a server, or its path from task to merged pull request already suits you.\n\nAgent-Native Desktop, which we make, is built on T3 Code.",
  method:
    "Conductor’s Overall grade fell from A to B because we now give half credit for cloud jobs, which require at least a Pro plan.\n\nVersions. Conductor 0.107.2 and T3 Code 0.1.17 (Beta), December 2026. Features and prices come from each product’s own pages, read December 22, 2026.\n\nFeature score. One point for supported, half for partial, none for missing, across 13 rows. Conductor scores 10 and T3 Code 12.\n\nCompatibility. Doesn’t apply. Both work on ordinary Git repositories, so nothing has to be converted.\n\nUser feedback. We read Hacker News comments for both apps. Praise and criticism of Conductor were almost evenly split. A positive report is worth one point and a mixed one half. T3 Code’s public issue list only collects problems, so it doesn’t count.\n\nDevelopment. The number of months with a dated public release, out of the last 12 full months, or every full month since the first release if that’s shorter. Conductor had releases in 12 of 12 months. T3 Code released a version in each of the eight full months from April through November 2026.\n\nPictures. All the pictures of Conductor and T3 Code are their makers’ own, and some show made-up projects. We didn’t use a Conductor account, so nothing about Conductor comes from our own testing. What we say about T3 Code comes from its documentation and its users.\n\nClaude drafted this guide, GPT edited it, and Gemini and Muse models helped sort the user reviews. Conductor is now part of Meta, which also makes Muse, and Anthropic, OpenAI and Google have their own apps for running coding agents.",
};
