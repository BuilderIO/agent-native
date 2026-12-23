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
  studies: [],
};
