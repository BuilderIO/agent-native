import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const claudeCode: OriginalGuide = {
  slug: "claude-code",
  name: "Claude Code",
  icon: "/store-preview/brands/claude-code.png",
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
    [
      "Antigravity CLI",
      "https://antigravity.google/product/antigravity-cli",
      "for working in the terminal with Google’s models",
    ],
  ],
  guideLink: "See Claude Code alternatives",
  performance: {
    summary:
      "**In our scripted terminal test, Claude Code was quicker at reading and changing files. Search was practically a tie.** Reading and editing 40 files took Claude Code 4.2 seconds and OpenCode 13.1, counting only the apps’ own time. Reading 200 files took 11.1 and 30.1. Finding 100 phrases took Claude Code 4.8 seconds and OpenCode 4.9. No AI model ran, and a model’s thinking time would come on top.",
    scope:
      "The apps’ own time on three scripted terminal jobs, three rounds each. No AI model ran.",
    method:
      "On December 25, 2026, we ran Claude Code 2.1.355 and OpenCode 2.6.7 in a terminal, one after the other. A small server on the same Mac gave both the same scripted replies. We timed from pressing Return to the end of the last reply, then took out the waiting time for those replies. We skip jobs that take every app less than a second and give full credit to any app within a tenth of a second of the fastest, counting only the extra wait beyond that.",
    limits:
      "These times say nothing about how good the code is or how fast a model answers. In the two file jobs, each file read and each change was a separate step. This version of Claude Code offered no separate search tool, so our script had it run its built-in search program as a terminal command, once per phrase. Starting each one is part of its time. OpenCode used its built-in search and kept its undo snapshots on, as it comes.",
    evidence: "How we timed it, and every run",
    shortLabels: {
      "Read and edit 40 files": "Change 40 files",
      "Search for 100 phrases": "Find 100 phrases",
    },
  },
  studies: [],
};
