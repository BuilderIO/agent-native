import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const ghostty: AppGuide = {
  id: "ghostty",
  name: "Ghostty",
  path: "/apps/reviews/ghostty/",
  title: "Ghostty review 2027: Can it replace Warp?",
  description:
    "Ghostty suits people who want a quiet terminal on a Mac, with no account. Keep Warp if you use Windows, its text box or sharing with teammates.",
  intro:
    "Ghostty gives you a prompt and stays out of the way. Warp wraps yours in a text box, tidy blocks of output and an AI agent. So what would you miss if you went back to a plain window?",
  verdict: {
    intro:
      "Ghostty is a native terminal for Mac and Linux that gives you a prompt and very little else. **It suits people who already know their commands** and want tabs, panes and search without an AI agent beside them. Warp’s terminal is free too and its account is optional, so the choice is about how much help you want on screen.",
    good: [
      "**There’s almost nothing to set up.** You don’t make an account or pay for anything, and you can start before you change a single setting. Tabs, panes and shortcuts follow your system’s habits, so there’s little to learn.",
      "**It copes with long output.** Search lights up every match in a pane, and version 1.4 keeps five times as much old output as before. Hold Command on a Mac, or Ctrl on Linux, and triple-click to select everything one command printed.",
      "**It can drop down over your other apps.** Give it a shortcut and Ghostty appears for a quick command, then hides again. That works on a Mac and some Linux desktops, but not on GNOME or X11. Warp can do this too.",
    ],
    bad: [
      "**You’re on your own with commands.** Ghostty doesn’t suggest the rest as you type, though some shells, such as fish, do. It can’t write a command from a description without a Mac mod that takes some work to install. Warp does both, and lets you edit a long command like a paragraph.",
      "**You change settings by editing text.** Each option has a name to look up before you can use it. A settings window is planned, but it isn’t here yet.",
      "**It’s rougher on Linux, and there’s no Windows version.** Crashes and slow starts come up again and again in Linux users’ reports. Ghostty can reopen your tabs and panes on a Mac, but not on Linux.",
    ],
  },
  edition: "Checked December 2026 · Ghostty 1.4.0 · Mac and Linux",
  choice: "A free, open-source Warp alternative for Mac and Linux",
  reason:
    "Ghostty is for people who want a terminal and nothing else. **It’s free, open source and ready to use as soon as you open it.**",
  window: {
    src: "/store-preview/guides/warp/ghostty-output.webp",
    width: 2236,
    height: 1584,
    alt: "The output of a Git log in Ghostty, with green and red marks beside each changed file and the prompt at the bottom",
  },
  slides: [
    {
      src: "/store-preview/guides/warp/ghostty-palette.webp",
      alt: "Ghostty’s command palette open over a Git log, with split typed and matching actions listed",
      caption:
        "Type part of a word in Ghostty’s command palette to find an action and learn its shortcut.",
      width: 2600,
      height: 1600,
    },
  ],
  originalLead: "/store-preview/guides/warp/warp-changes.webp",
  headline: "How does Ghostty feel next to Warp?",
  body: "Ghostty is a window with your prompt in it. **If you’ve used the Terminal app on a Mac, you already know how to use it.** Warp moves your typing into a text box, keeps each command and its result together as a block, and has an AI agent close by.",
  result:
    "The quiet is the point. Some people left Warp over its growing focus on AI. In Ghostty, the only thing waiting for you is the prompt.",
  snag: "Expect to look things up when you want to change something. Ghostty’s settings are a text file, so even a new font starts with finding the option’s name.",
  comparison: "Features: can Ghostty replace Warp?",
  tradeoff:
    "Ghostty covers everyday terminal work, with tabs, panes, search and themes. **What you give up is help with the command itself.** In Ghostty, you can click to move within a command if your shell supports it, and the rest is up to the shell. On a Mac, a mod can write a command from a description, but you have to build Ghostty yourself to use it.",
  stories: [
    {
      kind: "story",
      id: "panes",
      heading: "Can Ghostty keep several jobs in view?",
      blocks: [
        {
          text: [
            "Yes. Split the window in any direction, drag a pane somewhere better and give each project its own tab. One person who runs about 100 panes found leaving iTerm2 “much easier than I expected”.",
          ],
        },
        {
          images: [
            {
              label: "Ghostty",
              src: "/store-preview/guides/warp/ghostty-splits.webp",
              alt: "One Ghostty window with a Git log on the left, a list of changed files at the top right and git status below it",
              width: 2600,
              height: 1600,
            },
          ],
        },
        {
          text: [
            "**On the plus side:** A server, a log and a coding agent can sit side by side, and Ghostty dims the panes you aren’t typing in.",
          ],
        },
        {
          text: [
            "**The catch:** Warp reopens your tabs, panes and recent output by default. Ghostty can bring back tabs and panes on a Mac if you ask it to in the settings, and not at all on Linux.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "A person with about 100 panes",
          href: "https://news.ycombinator.com/item?id=50271299",
        },
        ", ",
        {
          text: "Ghostty’s window settings",
          href: "https://ghostty.org/docs/config/reference#window-save-state",
        },
        ", ",
        {
          text: "How Warp restores a session",
          href: "https://docs.warp.dev/terminal/sessions/session-restoration/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "search",
      heading: "Can you find something in old output?",
      blocks: [
        {
          text: [
            "Yes. Press Command-F on a Mac, or Ctrl-Shift-F on Linux, and every match lights up. **Search only arrived in March 2026**, so older reviews that call it missing are out of date.",
          ],
        },
        {
          images: [
            {
              label: "Ghostty",
              src: "/store-preview/guides/warp/ghostty-search.webp",
              alt: "Ghostty with a search box for reftable, one of four matches picked out in orange and the rest in yellow",
              width: 2236,
              height: 1584,
            },
          ],
        },
        {
          text: [
            "**On the plus side:** All the matches are marked at once, with the current one in a different color. Version 1.4 also keeps five times as much old output, so there’s more to find.",
          ],
        },
        {
          text: [
            "**The catch:** The search covers the whole pane. Warp can search inside one command’s result, or hide every line that doesn’t match, which helps in a long log.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Search in Ghostty 1.3",
          href: "https://ghostty.org/docs/install/release-notes/1-3-0",
        },
        ", ",
        {
          text: "Longer history in Ghostty 1.4",
          href: "https://ghostty.org/docs/install/release-notes/1-4-0",
        },
        ", ",
        {
          text: "Filtering output in Warp",
          href: "https://docs.warp.dev/terminal/blocks/block-filtering/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "one-result",
      heading: "Can you copy or share one command’s result?",
      blocks: [
        {
          text: [
            "You can copy it. Hold Command on a Mac, or Ctrl on Linux, and triple-click. If you use the version of Bash that comes with a Mac, you have to add a line to its settings first. **There’s no link to send, though.** Warp can put one command and its result on a web page for a colleague, and anyone with the link can open it.",
          ],
        },
        {
          images: [
            {
              label: "Warp",
              src: "/store-preview/guides/warp/warp-share.webp",
              alt: "A web page from Warp with one git status command, its output, and buttons to copy the link or the block",
              width: 1780,
              height: 704,
            },
          ],
        },
        {
          text: [
            "**On the plus side:** Ghostty’s release notes say copied text keeps its colors when you paste it into an email or a document.",
          ],
        },
        {
          text: [
            "**The catch:** If you pass results to other people all day, that link is a reason to stay with Warp.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Selecting output in Ghostty",
          href: "https://ghostty.org/docs/features/shell-integration",
        },
        ", ",
        {
          text: "Copying with colors in Ghostty",
          href: "https://ghostty.org/docs/install/release-notes/1-3-0",
        },
        ", ",
        {
          text: "Sharing a block from Warp, with its maker’s picture",
          href: "https://docs.warp.dev/terminal/blocks/block-sharing/",
        },
        ".",
      ],
    },
  ],
  compatibility: {
    heading: "Will your shell and servers work in Ghostty?",
    body: "Your shell will. Aliases, scripts and your own prompt belong to the shell, not to Warp, so they work in Ghostty too. Commands saved in Warp Drive stay in Warp, so copy out the ones you need. **Remote servers may need one more step.** Some don’t recognize Ghostty, and programs such as Vim can refuse to open there. Type ghostty +ssh -- and then the server’s address, and Ghostty sorts this out for you. Two settings do the same when you type ssh yourself, though not inside scripts.",
    evidence: {
      label: "How Ghostty works with SSH",
      href: "https://ghostty.org/docs/features/ssh",
    },
  },
  takeaway:
    "**Switch to Ghostty if you keep turning off Warp’s extras.** It suits people who know their shell, work mostly on a Mac and are happy to run a coding agent such as Claude Code in a plain window. On Linux, live with it for a week before you decide.\n\n**Stay with Warp if you rely on its text box**, share results with teammates or use Windows.",
  activity:
    "**Ghostty’s code changes far more often than its releases suggest.** It changed between about 110 and 900 times a month from June to November 2026. Yet in the 12 months to November, finished versions came out only in March and October. That’s why its development grade is low. The count includes automated changes. Fixes reach a test version first, if you’re willing to run one.",
  method: [
    [
      "We compared Ghostty 1.4.0 on an M2 Pro Mac with Warp Stable 0.2026.12.16, in December 2026. In Ghostty we used search, split panes and the command palette ourselves. The other Ghostty features, everything about Linux and everything about Warp come from each maker’s documentation and from people who use them.",
    ],
    [
      "Speed isn’t graded. People often say Ghostty feels quick, but nobody has timed it against Warp for this review. Compatibility doesn’t apply, because terminals have no documents of their own to exchange.",
    ],
    [
      "Development is the share of the last 12 full months with a finished release. Ghostty had one in 2 of them, and Warp in all 12. Ghostty’s daily test version doesn’t count.",
    ],
    [
      "The pictures of Ghostty are ours, and show the source code of Git. The pictures of Warp are its maker’s own.",
    ],
    [
      "Agent-Native, which publishes this review, also makes the Suggest commands mod.",
    ],
    [
      "A Claude model wrote this review, and Gemini and Muse models helped sort the user reviews. Their makers, Anthropic, Google and Meta, all make coding agents that compete with the one in Warp.",
    ],
  ],
  original: "warp",
  studies: {},
  questions: [
    [
      "Is Ghostty really free?",
      "**Yes, with no paid version.** It’s open source under the MIT license and runs on donations. Warp’s terminal is free too, and you can skip its account. Its Build plan costs $20 a month and includes AI use.",
      "Ghostty’s license",
      "https://github.com/ghostty-org/ghostty/blob/main/LICENSE",
    ],
    [
      "Does Ghostty have AI?",
      "**Not built in.** You can run any coding agent inside it, such as Claude Code or Codex. On a Mac, the Suggest commands mod turns a description into a command you can check before it runs. It needs a signed-in Codex or Claude Code, and you have to build Ghostty yourself.",
      "The Suggest commands mod",
      "https://github.com/BuilderIO/agent-native/tree/main/mods/ghostty-natural-language-terminal",
    ],
    [
      "Can Ghostty drop down over other apps on Linux?",
      "**It depends on your desktop.** It works on KDE with Wayland, but not on GNOME, which Ubuntu uses, or on X11. On a Mac it works once you pick a shortcut in the settings file.",
      "Ghostty’s quick terminal",
      "https://ghostty.org/docs/config/keybind/reference#toggle_quick_terminal",
    ],
    [
      "Should I update an older copy of Ghostty?",
      "**Yes.** Version 1.4 fixes security holes, including one where text shown in the window could crash Ghostty and close everything you had open.",
      "What’s new in Ghostty 1.4",
      "https://ghostty.org/docs/install/release-notes/1-4-0",
    ],
  ],
};
