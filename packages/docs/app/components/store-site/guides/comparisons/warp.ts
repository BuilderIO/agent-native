import { terminalTrial } from "../terminal-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const warp: GuideData = {
  slug: "warp",
  trial: terminalTrial,
  grid: {
    apps: ["Warp", "Ghostty"],
    rows: [
      {
        id: "edit-commands",
        name: "Edit a command like text",
        values: ["verified", "partial"],
        note: "In Ghostty, a plain click moves the cursor by itself in Fish 4.1 or later and Nushell 0.111 or later. In other shells it depends on Ghostty’s shell integration.",
        sources: [
          "https://docs.warp.dev/terminal/editor/",
          "https://ghostty.org/docs/install/release-notes/1-3-0",
        ],
      },
      {
        id: "suggestions",
        name: "Suggestions as you type",
        values: ["verified", "unknown"],
        note: "Warp suggests commands and completes them as you type. In Ghostty, a shell such as Fish can do this. We haven’t confirmed whether Ghostty does it by itself.",
        sources: [
          "https://github.com/warpdotdev/warp/blob/8d8c6aaa2055b581cbfde79a76819257913f072a/crates/warp_completer/src/completer/suggest/mod.rs#L620-L624",
          "",
        ],
      },
      {
        id: "command-blocks",
        name: "Treat each command and its output as one block",
        values: ["verified", "partial"],
        note: "Ghostty can select one command’s output. It has no blocks to filter or share.",
        sources: [
          "https://docs.warp.dev/terminal/blocks/",
          "https://ghostty.org/docs/features/shell-integration",
        ],
      },
      {
        id: "search-output",
        name: "Search the output",
        values: ["verified", "verified"],
        note: "Warp can also search inside one block. Ghostty has had search since version 1.3.",
        sources: [
          "https://docs.warp.dev/terminal/blocks/find/",
          "https://ghostty.org/docs/install/release-notes/1-3-0",
        ],
      },
      {
        id: "split-panes",
        name: "Split panes",
        values: ["verified", "verified"],
        note: "Both split a window in either direction.",
        sources: [
          "https://docs.warp.dev/terminal/windows/split-panes/",
          "https://ghostty.org/docs/config/keybind/reference",
        ],
      },
      {
        id: "plain-english",
        name: "Get a command from plain English",
        values: ["verified", "mod"],
        note: "Ghostty gets this from the Suggest commands mod, on Mac only.",
        sources: [
          "https://docs.warp.dev/",
          "https://github.com/BuilderIO/agent-native/tree/main/mods/ghostty-natural-language-terminal",
        ],
        mod: "Suggest commands",
      },
      {
        id: "command-palette",
        name: "Search for any action",
        values: ["verified", "verified"],
        note: "Both have a command palette.",
        sources: [
          "https://docs.warp.dev/terminal/command-palette/",
          "https://ghostty.org/docs/config/keybind/reference",
        ],
      },
      {
        id: "finish-alerts",
        name: "Alert when a command finishes",
        values: ["verified", "verified"],
        note: "In Ghostty, you turn this on in the settings file.",
        sources: [
          "https://docs.warp.dev/terminal/more-features/notifications/",
          "https://ghostty.org/docs/config/reference",
        ],
      },
      {
        id: "any-shell",
        name: "Run any shell",
        values: ["partial", "verified"],
        note: "Warp runs bash, zsh, fish and PowerShell, and switches to one of those if you use something else.",
        sources: [
          "https://docs.warp.dev/getting-started/supported-shells/",
          "https://ghostty.org/docs/features/shell-integration",
        ],
      },
      {
        id: "share-output",
        name: "Share output as a link",
        values: ["verified", "missing"],
        note: "Ghostty can save output to a file instead.",
        sources: [
          "https://docs.warp.dev/terminal/blocks/block-sharing/",
          "https://ghostty.org/docs/config/keybind/reference",
        ],
      },
      {
        id: "hotkey-window",
        name: "Terminal on a shortcut, over other apps",
        values: ["verified", "verified"],
        note: "Ghostty calls this the quick terminal. You choose the shortcut, and it doesn’t work on Linux with GNOME or X11. Warp’s has limits on some Linux desktops.",
        sources: [
          "https://docs.warp.dev/terminal/windows/global-hotkey/",
          "https://ghostty.org/docs/config/keybind/reference",
        ],
      },
      {
        id: "windows",
        name: "Runs on Windows",
        values: ["verified", "missing"],
        note: "A Windows version of Ghostty is planned.",
        sources: [
          "https://docs.warp.dev/getting-started/installation-and-setup/",
          "https://ghostty.org/docs/features",
        ],
      },
      {
        id: "mac-linux",
        name: "Runs on Mac and Linux",
        values: ["verified", "verified"],
        note: "Both have Mac and Linux versions.",
        sources: [
          "https://docs.warp.dev/getting-started/installation-and-setup/",
          "https://ghostty.org/docs/features",
        ],
      },
    ],
  },
  gridIntro:
    "**Blocks, the text box and shared links are the real losses.** If you mostly run short commands, you may not notice. If you spend your day reading long logs and passing results to other people, you will.",
  feedback: [
    {
      name: "Warp",
      love: "One person calls it “the only terminal where I can actually edit a long command in place”. Another says connecting to their home server over SSH makes them “feel like a wizard”.",
      miss: "A plain start. One person writes that “when i open a new tab in warp now it defaults to their agent and not my actual terminal”. Others left over memory use or an old requirement to sign in, which Warp has since dropped.",
      quotes: [
        {
          text: "the only terminal where I can actually edit a long command in place",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47937170",
        },
        {
          text: "feel like a wizard",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44956032",
        },
        {
          text: "when i open a new tab in warp now it defaults to their agent and not my actual terminal",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49173536",
        },
      ],
    },
    {
      name: "Ghostty",
      love: "“Ghostty just feels fast, clean, and out of the way,” says one person who uses it as their main terminal at work. Another likes that their config file is “3 lines long”.",
      miss: "Lower memory use and quicker starts on Linux. One person “switched mostly back to konsole for only one reason: memory usage”, and another left over “horrendous startup time on linux”. The first person said they’d reconsider after reading about version 1.4.",
      quotes: [
        {
          text: "Ghostty just feels fast, clean, and out of the way",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47210436",
        },
        {
          text: "3 lines long",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48631816",
        },
        {
          text: "switched mostly back to konsole for only one reason: memory usage",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50265882",
        },
        {
          text: "horrendous startup time on linux",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50364061",
        },
      ],
    },
  ],
  questions: [
    [
      "Is Warp still closed source?",
      "No. Its app is open source, mostly under the AGPL. Its cloud services aren’t.",
      "Warp’s source code",
      "https://github.com/warpdotdev/warp",
    ],
    [
      "Do I need a Warp account?",
      "No. You can skip sign-up and use it as a terminal.",
      "Warp quick start",
      "https://docs.warp.dev/quickstart/",
    ],
    [
      "Can I get AI in Ghostty?",
      "Yes. Run any coding agent inside it, or on a Mac, add a mod that suggests commands.",
      "The Suggest commands mod",
      "https://github.com/BuilderIO/agent-native/tree/main/mods/ghostty-natural-language-terminal",
    ],
    [
      "Will my shell and dotfiles work?",
      "Usually. Ghostty runs any shell. Warp runs bash, zsh, fish and PowerShell, and switches to one of those if you use something else, such as Nushell.",
      "Ghostty and your shell",
      "https://ghostty.org/docs/features/shell-integration",
    ],
    [
      "Can Ghostty search old output?",
      "Yes, since version 1.3. Older complaints about missing search no longer apply.",
      "Ghostty 1.3 release notes",
      "https://ghostty.org/docs/install/release-notes/1-3-0",
    ],
  ],
  takeaway:
    "**Switch to Ghostty** if you turned Warp’s AI off, want a quiet terminal with no account, or already run a coding agent such as Claude Code inside it.\n\n**Stay with Warp** if you use blocks every day, share output with a team, write long commands or work on Windows.",
  method:
    "Versions. Ghostty 1.4.0 on an M2 Pro Mac and Warp Stable, December 2026. Features and prices come from each product’s own pages, read December 22, 2026. We used Ghostty ourselves and timed both terminals on a rented Mac. What we say about Warp’s features comes from its maker and its users.\n\nFeature score. One point for supported, half for partial or a working mod, none for missing, across 13 rows. Warp scores 12.5. Ghostty scores 8.5.\n\nCompatibility. Doesn’t apply. A terminal has no files of its own to exchange.\n\nUser feedback. We read Hacker News comments for both terminals and Linux app store reviews for Warp. A positive report is worth one point and a mixed one half.\n\nDevelopment. The number of months with a dated public release, out of the last 12 full months, or every full month since the first release if that’s shorter. Warp had releases in 12 of 12 months. Ghostty had them in 2, March and October 2026. Ghostty’s public code changed every month from June through November 2026.\n\nPictures. We took both Warp pictures ourselves on a rented Mac, while signed out. The pictures of Ghostty are ours, and the repository in them is Git, GPL version 2.\n\nClaude drafted this guide, GPT edited it, and Gemini and Muse models helped sort the user reviews. Their makers, Anthropic, OpenAI, Google and Meta, all make coding agents that compete with the one in Warp.",
};
