import {
  claudeWorkspaceMethod,
  claudeWorkspaceSummary,
} from "../claude-workspace-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const claudeCode: OriginalGuide = {
  slug: "claude-code",
  name: "Claude Code",
  icon: "/store-preview/brands/claude-code.png",
  window: {
    src: "/store-preview/guides/claude-code/claude-code-start-screen.png",
    width: 776,
    height: 499,
    alt: "Claude Code waiting for a prompt in the recipe-box project",
  },
  slides: [
    {
      src: "/store-preview/guides/claude-code/claude-code-editor.webp",
      alt: "VS Code with a TypeScript file in the middle and a Claude Code conversation on the right that has written a test file",
      source: "https://code.claude.com/docs/en/vs-code",
      width: 2440,
      height: 1236,
    },
    {
      src: "/store-preview/guides/claude-code/claude-code-sessions.webp",
      alt: "Claude Code in a terminal with one session needing input, one working and two completed",
      source: "https://code.claude.com/docs/en/agent-view",
      width: 1872,
      height: 680,
    },
  ],
  plans:
    "Claude Code is included with Claude Pro at $20 a month or $200 a year, and with the $100 and $200 plans. API accounts pay by use. Checked December 2026.",
  choices: [
    {
      name: "T3 Code",
      href: "/apps/reviews/t3/",
      fit: "for keeping Claude Code and reviewing its changes alongside Codex and OpenCode",
    },
    {
      name: "Antigravity CLI",
      href: "https://antigravity.google/product/antigravity-cli",
      fit: "for working in the terminal with Google’s models",
    },
    {
      name: "Aider",
      href: "https://aider.chat/",
      fit: "for a free, open-source terminal helper that commits each change to Git, using a model you choose",
    },
    {
      name: "Goose",
      href: "https://github.com/aaif-goose/goose",
      fit: "for a free, open-source agent that works with the model you choose",
    },
  ],
  guideLink: "See Claude Code alternatives",
  performance: {
    summary:
      "Claude Code and Codex CLI finished nearly tied on scripted file reads and edits, and both were faster than OpenCode there. Searches were close across all three. Scripted replies leave out a real model’s thinking time.\n\n" +
      claudeWorkspaceSummary,
    scope:
      "The apps’ own time on three scripted terminal jobs, three rounds each. No AI model ran.",
    method:
      "On December 25, 2026, we ran Codex CLI 0.180.0, Claude Code 2.1.355 and OpenCode 2.6.7 in a terminal, one after the other on the same Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2. Each app ran three rounds, and we threw none out. Each app read 40 TypeScript files from VS Code in full, added “and contributors” to one copyright line in each, and ran git diff --stat to sum up the changes. In two more jobs, each app read 200 other VS Code files in full, one at a time, and searched Git’s source code for the same 100 phrases in five batches of 20. We checked the searches against 1,066 expected matches. These batches are larger than most individual coding requests. Each round used a fresh profile and a fresh copy of the project. The clock ran from pressing Return to the end of the last reply. A server on that same Mac sent scripted replies. We subtracted the time each app spent waiting for those replies. We turned off Claude Code’s automatic download of its plugin list, because every round began with a fresh profile. We skip jobs that take every app less than a second and give full credit to any app within a tenth of a second of the fastest, counting only the extra wait beyond that.\n\n" +
      claudeWorkspaceMethod,
    limits:
      "We didn’t time starting the apps or typing the prompt. With a real AI model you also wait for its replies. We haven’t measured how much time you’d save on a real coding job. This test says nothing about how fast or how good a model’s answers are. We timed Codex CLI after the other two and worked out all three grades again. That moved Claude Code from 100 to 99.",
    evidence: "How we timed it, and every run",
  },
  studies: [
    {
      kind: "images",
      id: "opencode-review",
      heading: "Can you undo every change in a large edit?",
      body: "**Commit before handing over a large edit.** OpenCode says its undo needs Git and skips ignored files and new files over 2 MB. Anthropic says Claude Code can miss changes made only by shell commands and most edits by helper agents.",
      images: [
        {
          label: "OpenCode",
          src: "/store-preview/guides/opencode-review/opencode-changes.webp",
          alt: "Changes to a file in OpenCode’s terminal app, with removed lines in red, added lines in green and five passing tests below",
          width: 2130,
          height: 1270,
        },
        {
          label: "Claude Code",
          src: "/store-preview/guides/opencode-review/claude-code-review.webp",
          alt: "Claude Code’s desktop app listing changes file by file, with removed lines in red and added lines in green",
          width: 1800,
          height: 1073,
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "OpenCode’s desktop app",
          href: "https://opencode.ai/desktop",
        },
        ", ",
        {
          text: "Claude Code’s desktop app",
          href: "https://code.claude.com/docs/en/desktop",
        },
        ", ",
        {
          text: "How undo works in OpenCode",
          href: "https://opencode.ai/docs/snapshots/",
        },
        ", ",
        {
          text: "How undo works in Claude Code",
          href: "https://code.claude.com/docs/en/checkpointing",
        },
        ", ",
        {
          text: "OpenCode’s own picture",
          href: "https://github.com/anomalyco/opencode/tree/dev/services/site/public/brand/screenshots",
        },
        ", ",
        {
          text: "Claude Code’s own picture",
          href: "https://claude.com/resources/articles/preview-review-and-merge-with-claude-code",
        },
        ".",
      ],
    },
  ],
};
