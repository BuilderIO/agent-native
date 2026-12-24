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
      caption:
        "Claude Code writes a test for the currency function open in VS Code.",
      source: "https://code.claude.com/docs/en/vs-code",
      width: 2440,
      height: 1236,
    },
    {
      src: "/store-preview/guides/claude-code/claude-code-sessions.webp",
      alt: "Claude Code in a terminal with one session needing input, one working and two completed",
      caption:
        "Claude Code puts a question about a failed request above the jobs that can carry on without you.",
      source: "https://code.claude.com/docs/en/agent-view",
      width: 1872,
      height: 680,
    },
  ],
  plans:
    "Claude Code is included with Claude Pro at $20 a month or $200 a year, and with the $100 and $200 plans. API accounts pay by use. Checked December 2026.",
  choices: [
    [
      "Codex CLI",
      "https://github.com/openai/codex",
      "for working in the terminal with OpenAI’s models",
    ],
    [
      "Antigravity CLI",
      "https://antigravity.google/product/antigravity-cli",
      "for working in the terminal with Google’s models",
    ],
  ],
  guideLink: "See Claude Code alternatives",
  performance: {
    summary:
      "**In our scripted terminal test, Claude Code was quicker at reading and changing files. OpenCode was quicker at searching.** Reading 200 files one at a time took Claude Code 10 seconds and OpenCode 40, counting only the apps’ own time. Finding 100 phrases in a big project took OpenCode 5.7 seconds and Claude Code 7.4. No AI model ran, and a model’s thinking time would come on top. Counting the half-second wait our test gave each scripted reply would raise OpenCode’s speed grade from D to B, though the gap in seconds stays about the same.",
    scope:
      "The apps’ own time on three scripted terminal jobs, three rounds each, on one M2 Pro Mac. No AI model ran.",
    method:
      "On December 23, 2026, we ran Claude Code 2.1.355 and OpenCode 2.6.7 in a terminal and switched which went first each round. A stand-in for the AI model on the same Mac gave both the same scripted replies. We timed from pressing Return to the last reply on screen, then took out the half second each scripted reply waited. We skip jobs that take every app less than a second and give full credit to any app within a tenth of a second of the fastest, counting only the extra wait beyond that.",
    limits:
      "These times say nothing about how good the code is or how fast a model answers. The grade leaves out the half-second wait we gave each scripted reply. With those waits counted, OpenCode would get a B instead of a D. In the two file jobs, each file read and each change was a separate step. This version of Claude Code offered no separate search tool, so our script had it run its built-in search program as a terminal command, once per phrase. Starting each one is part of its time. OpenCode used its built-in search and kept its undo snapshots on, as it comes.",
    evidence: "How we timed it, and every run",
    shortLabels: {
      "Read 40 files and change them": "Change 40 files",
      "Search a large project for 100 phrases": "Find 100 phrases",
    },
  },
  studies: [],
};
