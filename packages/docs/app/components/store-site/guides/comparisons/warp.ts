import { itermTrial, terminalTrial } from "../terminal-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const warp: GuideData = {
  slug: "warp",
  trial: terminalTrial,
  additionalTrials: [itermTrial],
  grid: {
    apps: ["Warp", "Ghostty", "iTerm2"],
    rows: [
      {
        id: "edit-commands",
        name: "Edit a command like text",
        values: ["verified", "partial", "partial"],
        note: "In Ghostty, a plain click moves the cursor by itself in Fish 4.1 or later and Nushell 0.111 or later. In other shells it depends on Ghostty’s shell integration. In iTerm2, Auto Composer gives you a Mac text box for editing the command, but it requires shell integration. Otherwise editing is your shell’s, and you can turn on option-click to move the cursor.",
        sources: [
          "https://docs.warp.dev/terminal/editor/",
          "https://ghostty.org/docs/install/release-notes/1-3-0",
          "https://iterm2.com/documentation-one-page.html",
        ],
      },
      {
        id: "suggestions",
        name: "Suggestions as you type",
        values: ["verified", "missing", "partial"],
        note: "Warp suggests commands and completes them as you type. Ghostty itself does not; a shell such as Fish can suggest commands in either terminal. iTerm2 can suggest commands from your history, but only once you install its shell integration.",
        sources: [
          "https://github.com/warpdotdev/warp/blob/8d8c6aaa2055b581cbfde79a76819257913f072a/crates/warp_completer/src/completer/suggest/mod.rs#L620-L624",
          "https://ghostty.org/docs/features/shell-integration",
          "https://iterm2.com/documentation-one-page.html",
        ],
      },
      {
        id: "command-blocks",
        name: "Treat each command and its output as one block",
        values: ["verified", "partial", "partial"],
        note: "Ghostty can select one command’s output. It has no blocks to filter or share. With shell integration installed, iTerm2 can select a command and its output and restrict Find and Filter to that region. It is a selection, not a Warp block.",
        sources: [
          "https://docs.warp.dev/terminal/blocks/",
          "https://ghostty.org/docs/features/shell-integration",
          "https://iterm2.com/documentation-command-selection.html",
        ],
      },
      {
        id: "search-output",
        name: "Search the output",
        values: ["verified", "verified", "verified"],
        note: "Warp can also search inside one block. Ghostty has built-in output search. iTerm2 finds text in earlier output with Cmd+F.",
        sources: [
          "https://docs.warp.dev/terminal/blocks/find/",
          "https://ghostty.org/docs/install/release-notes/1-3-0",
          "https://iterm2.com/documentation-one-page.html",
        ],
      },
      {
        id: "split-panes",
        name: "Split panes",
        values: ["verified", "verified", "verified"],
        note: "Warp and Ghostty split a window in either direction. iTerm2 divides a tab into panes with Cmd+D and Cmd+Shift+D.",
        sources: [
          "https://docs.warp.dev/terminal/windows/split-panes/",
          "https://ghostty.org/docs/config/keybind/reference",
          "https://iterm2.com/documentation-one-page.html",
        ],
      },
      {
        id: "plain-english",
        name: "Get a command from plain English",
        values: ["verified", "mod", "partial"],
        note: "Ghostty gets this from the Suggest commands mod, on Mac only. With your own AI key and consent, iTerm2’s Composer can turn a plain-English request such as “find large files” into a suggested command. It is off by default.",
        sources: [
          "https://docs.warp.dev/",
          "https://github.com/BuilderIO/agent-native/tree/main/mods/ghostty-natural-language-terminal",
          "https://iterm2.com/documentation-one-page.html",
        ],
        mod: "Suggest commands",
      },
      {
        id: "command-palette",
        name: "Search for any action",
        values: ["verified", "verified", "partial"],
        note: "Warp and Ghostty have a command palette. iTerm2’s Open Quickly (Cmd+Shift+O) searches sessions, tabs and hosts, and a query starting with / gives shortcuts to various commands. It is not a search of every action.",
        sources: [
          "https://docs.warp.dev/terminal/command-palette/",
          "https://ghostty.org/docs/config/keybind/reference",
          "https://iterm2.com/documentation-one-page.html",
        ],
      },
      {
        id: "finish-alerts",
        name: "Alert when a command finishes",
        values: ["verified", "verified", "verified"],
        note: "In Ghostty, you turn this on in the settings file. You can ask iTerm2 to alert you when the current long-running command finishes.",
        sources: [
          "https://docs.warp.dev/terminal/more-features/notifications/",
          "https://ghostty.org/docs/config/reference",
          "https://iterm2.com/documentation-shell-integration.html",
        ],
      },
      {
        id: "any-shell",
        name: "Run any shell",
        values: ["partial", "verified", "verified"],
        note: "Warp runs bash, zsh, fish and PowerShell, and switches to one of those if you use something else. iTerm2 starts the shell you pick in your profile.",
        sources: [
          "https://docs.warp.dev/getting-started/supported-shells/",
          "https://ghostty.org/docs/features/shell-integration",
          "https://iterm2.com/documentation-one-page.html",
        ],
      },
      {
        id: "share-output",
        name: "Share output as a link",
        values: ["verified", "missing", "missing"],
        note: "Ghostty can save output to a file instead. iTerm2’s Share button makes a command URL such as iterm2:/command?c=date. Opening the link lets the other person review the command and decide whether to run it in iTerm2. It does not show them your output.",
        sources: [
          "https://docs.warp.dev/terminal/blocks/block-sharing/",
          "https://ghostty.org/docs/config/keybind/reference",
          "https://iterm2.com/documentation-command-selection.html",
        ],
      },
      {
        id: "hotkey-window",
        name: "Terminal on a shortcut, over other apps",
        values: ["verified", "verified", "verified"],
        note: "Ghostty calls this the quick terminal. You choose the shortcut, and it doesn’t work on Linux with GNOME or X11. Warp’s has limits on some Linux desktops. iTerm2 has a hotkey window that is always available with a single keystroke.",
        sources: [
          "https://docs.warp.dev/terminal/windows/global-hotkey/",
          "https://ghostty.org/docs/config/keybind/reference",
          "https://iterm2.com/documentation-one-page.html",
        ],
      },
      {
        id: "windows",
        name: "Runs on Windows",
        values: ["verified", "missing", "missing"],
        note: "Ghostty’s makers have dropped their plans for a Windows version. iTerm2 works on Macs only.",
        sources: [
          "https://docs.warp.dev/getting-started/installation-and-setup/",
          "https://ghostty.org/docs/install/release-notes/1-4-0",
          "https://iterm2.com/index.html",
        ],
      },
      {
        id: "mac-linux",
        name: "Runs on Mac and Linux",
        values: ["verified", "verified", "partial"],
        note: "Warp and Ghostty have Mac and Linux versions. iTerm2 has a Mac version only. We found no Linux version.",
        sources: [
          "https://docs.warp.dev/getting-started/installation-and-setup/",
          "https://ghostty.org/docs/features",
          "https://iterm2.com/index.html",
        ],
      },
    ],
  },
  gridIntro:
    "**A viewable link to your output is the loss neither alternative covers.** Ghostty can save output to a file.\n\niTerm2 lets you select one command’s output or send a link that invites someone else to run the command. Ghostty and iTerm2 do not give every command Warp’s block and text box.\n\nIf you mostly run short commands, you may not notice. If you spend your day passing results to other people, you will.",
  feedback: [
    {
      name: "Warp",
      love: "**Editing long commands in place.** One person calls it “the only terminal where I can actually edit a long command in place”. Another says connecting to their home server over SSH makes them “feel like a wizard”.",
      miss: "**A plain start.** One person writes that “when i open a new tab in warp now it defaults to their agent and not my actual terminal”. Others left over memory use or an old requirement to sign in, which Warp has since dropped.",
      quotes: [
        {
          text: "the only terminal where I can actually edit a long command in place",
          emphasis: "actually edit a long command in place",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47937170",
        },
        {
          text: "feel like a wizard",
          emphasis: "feel like a wizard",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44956032",
        },
        {
          text: "when i open a new tab in warp now it defaults to their agent and not my actual terminal",
          emphasis: "defaults to their agent and not my actual terminal",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49173536",
        },
      ],
    },
    {
      name: "Ghostty",
      love: "**Speed and simplicity.** “Ghostty just feels fast, clean, and out of the way,” says one person who uses it as their main terminal at work. Another likes that their config file is “3 lines long”.",
      miss: "**Lower memory use and quicker starts on Linux.** One person “switched mostly back to konsole for only one reason: memory usage”, and another left over “horrendous startup time on linux”. The first person said they’d reconsider after reading about recent updates.",
      quotes: [
        {
          text: "Ghostty just feels fast, clean, and out of the way",
          emphasis: "feels fast, clean, and out of the way",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47210436",
        },
        {
          text: "3 lines long",
          emphasis: "3 lines long",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48631816",
        },
        {
          text: "switched mostly back to konsole for only one reason: memory usage",
          emphasis: "switched mostly back to konsole",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50265882",
        },
        {
          text: "horrendous startup time on linux",
          emphasis: "horrendous startup time on linux",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50364061",
        },
        {
          text: "I really liked ghostty but had to switch back to iTerm because (to my surprise) ghostty didn’t have persistent scrollback, or tmux support, or (I think) the background daemon that keeps iTerm’s UI app independent of its shell sessions and makes restart nondisruptive.",
          emphasis: "had to switch back to iTerm",
          source: "Lobsters, 2026",
          href: "https://lobste.rs/c/j5fqjx",
        },
      ],
    },
    { name: "iTerm2" },
  ],
  questions: [
    [
      "Is Warp still closed source?",
      "**No.** Its app is open source, mostly under the AGPL. Its cloud services aren’t.",
      "Warp’s source code",
      "https://github.com/warpdotdev/warp",
    ],
    [
      "Do I need a Warp account?",
      "**No.** You can skip sign-up and use it as a terminal.",
      "Warp quick start",
      "https://docs.warp.dev/quickstart/",
    ],
    [
      "Can I get AI in the alternatives?",
      "**Yes, three ways.** Run any coding agent inside Ghostty, or on a Mac add a mod that suggests commands. iTerm2 also has optional AI chat and Composer suggestions with your own AI key, off by default.",
      "iTerm2 AI command suggestions",
      "https://iterm2.com/documentation-one-page.html",
    ],
    [
      "Will my shell and dotfiles work?",
      "**Usually.** Ghostty runs any shell, and iTerm2 starts your login shell or a shell path you choose. Warp runs bash, zsh, fish and PowerShell, and switches to one of those if you use something else, such as Nushell.",
      "iTerm2 profiles and shells",
      "https://iterm2.com/documentation-one-page.html",
    ],
    [
      "Can the alternatives search old output?",
      "**Yes.** Both Ghostty and iTerm2 search earlier output, and with shell integration iTerm2 can restrict Find to one selected command’s output. Older complaints about missing search in Ghostty no longer apply.",
      "iTerm2 command selection",
      "https://iterm2.com/documentation-command-selection.html",
    ],
    [
      "What happens if I send an iTerm2 command link?",
      "**It offers to run the command, not show your output.** iTerm2 explains what the command will do and asks the other person whether to run it.",
      "iTerm2 command URLs",
      "https://iterm2.com/documentation-command-selection.html",
    ],
  ],
  takeaway:
    "**Switch to Ghostty** if you turned Warp’s AI off, want a quiet terminal with no account, or already run a coding agent such as Claude Code inside it. Ghostty also runs on Linux.\n\n**Switch to iTerm2** if you’re on a Mac and want settings you can click through, command history with suggestions as you type, and optional AI with your own key.\n\n**Stay with Warp** if you use blocks every day, share output itself with a team, write long commands in its text box or work on Windows.",
  method:
    "Versions. Ghostty 1.4.0 on an M2 Pro Mac and Warp Stable, December 2026. Features and prices come from each product’s own pages, read December 22, 2026. We used Ghostty ourselves and timed all three terminals on a Mac. What we say about Warp’s features comes from its maker and its users.\n\nFeature score. One point for supported, half for partial or a working mod, none for missing, across 13 rows. Warp scores 12.5. Ghostty scores 8.5. iTerm2 scores 8. iTerm2 was added on December 24, 2026, from its maker’s documentation and code.\n\nCompatibility. Ghostty 1.4.0 loaded 20 of 20 published color themes with the right colors on an M4 Mac running macOS 27.2. We changed the background and reloaded each theme. The text color and all 16 terminal colors stayed the same. We checked Ghostty’s settings with its show-config command. In a separate test, we imported the same 20 themes into iTerm2 3.7.10 on macOS 26.6.2, then imported copies with a new background. All 18 colors matched each file in iTerm2’s saved settings, before and after the edit. We didn’t move shortcuts or settings from Warp.\n\nUser feedback. Each app’s sources are listed with its reports. A feedback grade needs 10 firsthand reports. A positive report is worth one point and a mixed one half.\n\nDevelopment. The number of months with a dated public release, out of the last 12 full months, or every full month since the first release if that’s shorter. Warp had releases in 12 of 12 months. Ghostty had them in 2, March and October 2026. iTerm2 had dated stable builds in 7 of the last 12 full months: February, March, April, June, September, October and November 2026. Ghostty’s public code changed every month from June through November 2026.\n\nPictures. We took both Warp pictures ourselves on a Mac, while signed out. The pictures of Ghostty are ours, and the repository in them is Git, GPL version 2. We took both iTerm2 pictures ourselves on a Mac, in version 3.7.10. The shop project in them and its author are made up.\n\nClaude drafted this guide, GPT edited it, and Gemini and Muse models helped sort the user reviews. Their makers, Anthropic, OpenAI, Google and Meta, all make coding agents that compete with the one in Warp.",
};
