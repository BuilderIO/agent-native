import { conductorTrial } from "../conductor-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const conductor: GuideData = {
  slug: "conductor",
  trial: conductorTrial,
  links: [
    { label: "OpenCode review", href: "/apps/reviews/opencode/" },
    {
      label: "OpenCode and T3 Code startup test",
      href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/coding-tools/README.md",
    },
    {
      label: "Codex CLI sign-in and billing",
      href: "https://developers.openai.com/codex/auth/",
    },
    {
      label: "Conductor workflow",
      href: "https://www.conductor.build/docs/concepts/workflow",
    },
  ],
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
        values: ["verified", "verified", "verified"],
        note: "T3 Code groups threads that are actively running in a Working section and returns them when they finish, fail, or need input. Conductor sends a completion notification when an agent finishes, in local workspaces too. Emdash shows each agent’s state next to its task in the sidebar.",
        sources: [
          "https://www.conductor.build/changelog/0.106.0-remote-control",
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
    "**The main loss is Conductor Cloud**, which runs agents on a hosted computer on paid plans and lets Pro users share workspaces (live teamwork requires an invite-only Team plan).\n\nNeither T3 Code nor Emdash hosts cloud computers, so both need a machine of your own that stays on. On your own machine, T3 Code covers nearly everything for free and Emdash matches Conductor’s automatic separate copies.",
  feedback: [
    {
      name: "Conductor",
      love: "**Smooth UI and automatic worktrees.** “A beautiful clean UI, great UX and just an overall smooth experience,” writes one person, who calls it “a huge productivity boost”. For another, the automatic copy of the project for each agent is “the killer feature”.",
      miss: "**Openness and stability.** “I don’t want to give up my freedom and get heavily reliant on closed source,” says one person who otherwise likes it. An early user stopped when their laptop “needed to be rebooted twice a day”.",
      quotes: [
        {
          text: "a huge productivity boost",
          emphasis: "a huge productivity boost",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50370579",
        },
        {
          text: "the killer feature",
          emphasis: "the killer feature",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47619699",
        },
        {
          text: "I don't want to give up my freedom and get heavily reliant on closed source",
          emphasis: "don't want to give up my freedom",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46936390",
        },
        {
          text: "needed to be rebooted twice a day",
          emphasis: "needed to be rebooted twice a day",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47871275",
        },
      ],
    },
    {
      name: "T3 Code",
      love: "**Managing many tasks at once.** One person says “it’s so nice to be able to settle/snooze threads”. A “hardcore user of Conductor for a while” now calls T3 Code “excellent”.",
      miss: "**Cleanup, code navigation and early bugs.** One person who switched misses how easily Conductor cleans up finished work and still opens a separate editor “just to jump to definitions”. One person found it “too buggy” in a short trial, and others object that usage reporting is on by default.",
      quotes: [
        {
          text: "it's so nice to be able to settle/snooze threads",
          emphasis: "so nice to be able to settle/snooze threads",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50540183",
        },
        {
          text: "excellent",
          emphasis: "excellent",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50370254",
        },
        {
          text: "just to jump to definitions",
          emphasis: "just to jump to definitions",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50477897",
        },
        {
          text: "too buggy",
          emphasis: "too buggy",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50385453",
        },
        {
          text: "I installed it on my laptop, setup the t3 connect tunnel from my phone and I can run multiple agents/threads on my laptop from anywhere.",
          emphasis: "run multiple agents/threads on my laptop from anywhere",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/skatterbrainz.bsky.social/post/3n4r7m74qqc2w",
        },
      ],
    },
    { name: "Emdash" },
  ],
  questions: [
    [
      "Is Conductor shutting down?",
      "**No.** In November 2026 it said it was joining Meta and would close its cloud service, then on November 13 announced that “Conductor isn’t shutting down”. An older page on its site still says the cloud service will close.",
      "Conductor’s changelog",
      "https://www.conductor.build/changelog/0.94.2-conductor-is-back",
    ],
    [
      "Can I use my Claude or ChatGPT plan with T3 Code or Emdash?",
      "**Check that your plan includes Claude Code or Codex CLI.** T3 Code and Emdash use the agents you sign in to. Codex CLI is free to install. If you use an OpenAI API key, usage is billed separately from ChatGPT.",
      "Claude in T3 Code",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/providers-claude.md",
    ],
    [
      "Is Emdash free?",
      "**Yes.** The desktop app is free and open source, and you can start without an Emdash account. Agent subscriptions are billed separately, and its maker’s team and cloud product is on a waitlist.",
      "Emdash’s license",
      "https://github.com/generalaction/emdash/blob/v1.2.24/LICENSE.md",
    ],
    [
      "Do any of these apps include AI models?",
      "**Only Conductor includes one.** Emdash and T3 Code use your own plans, while Conductor includes one free Meta model for work on your Mac.",
      "Conductor’s changelog",
      "https://www.conductor.build/changelog",
    ],
    [
      "Will agents ask before changing things?",
      "**Not always.** T3 Code lets them run freely by default, though you can choose a stricter mode. Conductor can ask before some actions, but its agents have the same access to your Mac that you do, so important files need backups.",
      "T3 Code’s permission modes",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/permission-modes.md",
    ],
    [
      "Does my code go to T3 Code’s servers?",
      "**Its makers say no.** Your code goes from your computer to the company whose agent you use.",
      "T3 Code’s common questions",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/faq.md",
    ],
    [
      "Can you bring your projects?",
      "**Yes, because all three work directly on ordinary Git repositories.**",
      "T3 Code’s welcome page",
      "https://github.com/pingdotgg/t3code/blob/main/docs/user/welcome-page.md",
    ],
  ],
  takeaway:
    "**Switch to T3 Code** if you use Windows or Linux, carry an Android phone, or need several repositories in one task.\n\n**Switch to Emdash** if you want to keep working much as you do in Conductor. Each task gets its own copy of the project, with the changes and pull request in one window. It’s free on Mac, Windows and Linux.\n\n**Try OpenCode** if you want to switch models inside a single agent while keeping the same MCP tools. We couldn’t find a way to clone a repository in OpenCode Desktop, so clone it first, then choose Add project.\n\n**Stay with Conductor** if you want agents running in the cloud without looking after a server, or its path from task to merged pull request already suits you.",
  method:
    "Conductor gets half credit for cloud jobs, which require at least a Pro plan.\n\nVersions for the feature comparison. Conductor 0.107.2, T3 Code 0.1.17 (Beta) and Emdash v1.2.24, December 2026. Features and prices come from each product’s own pages, read December 24, 2026.\n\nFeature score. One point for supported, half for partial, none for missing, across 13 rows. Conductor scores 11, T3 Code 12 and Emdash 9.5. Emdash loses points because it has no phone app and no shared chat, holds one repository per project, and needs a remote machine of your own to keep working with your laptop closed.\n\nCompatibility. T3 Code 0.1.18 (in Chromium on Ubuntu 24.04) and Emdash 1.2.26 (on macOS 27.2) each saved our edit in 10 of 10 published npm projects. In each app’s Files editor, we added the word “Example” and a space to the start of each description in package.json. We compared all 74 files byte for byte. Only the 10 descriptions changed. This separate test covers saving edits without an AI agent. We didn’t reopen the projects in Conductor. In separate OpenCode 1.19.6 sessions, two live models shared the same read-only price lookup MCP tool.\n\nUser feedback. Most reports about Conductor and T3 Code come from Hacker News. Without Hacker News, only 5 of Conductor’s 55 reports would remain, too few for a grade. Praise and criticism of Conductor were almost evenly split. A positive report is worth one point and a mixed one half. T3 Code’s public issue list only collects problems, so it doesn’t count. A feedback grade needs 3 firsthand reports.\n\nPictures. All the pictures of Conductor and T3 Code are their makers’ own, and some show made-up projects. We took both Emdash pictures ourselves on a Mac. The shop in it is invented, and we made the changes by hand, without an agent. We used a free Conductor account for the speed test. We also tried importing an unfinished Codex chat from Conductor into T3 Code. For the feature comparison, we used T3 Code’s documentation and user reports, and Emdash’s documentation and code.\n\nClaude drafted this guide, GPT edited it, and Gemini and Muse models helped sort the user reviews. Conductor is now part of Meta, which also makes Muse, and Anthropic, OpenAI and Google have their own apps for running coding agents.",
};
