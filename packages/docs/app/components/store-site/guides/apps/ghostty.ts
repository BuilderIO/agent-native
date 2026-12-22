import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const ghostty: AppGuide = {
  id: "ghostty",
  name: "Ghostty",
  path: "/apps/reviews/ghostty/",
  title: "Ghostty review 2027: A free terminal compared with Warp",
  description:
    "Ghostty gives you a prompt and stays out of the way. Warp wraps yours in a text box, tidy blocks of output and an AI agent. What would you miss if you went back to a plain window?",
  edition: "December 2026 · Ghostty 1.4.0 · Mac and Linux",
  choice: "A free, open-source Warp alternative for Mac and Linux",
  reason:
    "Ghostty is a good terminal that leaves you alone. There’s no account to create and nothing to buy, and it works well before you change a single setting.",
  verdict: {
    intro:
      "Ghostty is a native terminal for Mac and Linux that gives you a prompt and very little else. It suits people who already know their commands and want tabs, panes and search without an AI agent beside them. Warp’s terminal is free too and its account is optional, so the choice is about how much help you want on screen.",
    good: [
      "**There’s almost nothing to set up.** You don’t make an account or pay for anything, and it works well before you change a setting. Tabs, panes and shortcuts follow your system’s habits, so there’s little to learn.",
      "**It copes with long output.** Search lights up every match in a pane, and version 1.4 keeps five times as much old output as before. Hold Command on a Mac, or Ctrl on Linux, and triple-click to select everything one command printed.",
      "**It can drop down over your other apps.** Give it a shortcut and Ghostty appears for a quick command, then hides again. That works on a Mac and some Linux desktops, but not on GNOME or X11.",
    ],
    bad: [
      "**You’re on your own with commands.** Ghostty doesn’t suggest the rest as you type or write a command from a description. Warp does both, and lets you edit a long command like a paragraph.",
      "**You change settings by editing text.** Each option has a name to look up before you can use it. A settings window is planned, but it isn’t here yet.",
      "**It’s rougher on Linux, and there’s no Windows version.** Crashes and slow starts come up again and again in Linux users’ reports. Ghostty can’t reopen your tabs and panes there either, which it can do on a Mac.",
    ],
  },
  window: {
    src: "/store-preview/guides/warp/ghostty-output.webp",
    width: 2236,
    height: 1584,
    alt: "A Ghostty window full of Git history, with green and red marks beside each changed file and the prompt at the bottom",
  },
  slides: [
    {
      src: "/store-preview/guides/warp/ghostty-palette.webp",
      alt: "Ghostty’s command palette open over a Git log, with split typed and matching actions and their shortcuts listed",
      caption:
        "Type part of a word in Ghostty’s command palette to find an action and learn its shortcut.",
      width: 2600,
      height: 1600,
    },
  ],
  originalLead: "/store-preview/guides/warp/warp-changes.webp",
  headline: "How does Ghostty feel next to Warp?",
  body: "Ghostty is a window with your prompt in it. **If you’ve used the Terminal app on a Mac, you already know how to use it**, because tabs, panes and shortcuts follow the system’s habits. Warp moves your typing into a text box, keeps every command and its result together as a block, and has an AI agent close by.",
  result:
    "The quiet is the point. Some people left Warp over its growing focus on AI. In Ghostty, the only thing waiting for you is the prompt.",
  snag: "Changing Ghostty is less friendly. Its settings are a text file, so you look up an option’s name before you can use it. A proper settings window is planned, but it isn’t here yet.",
  comparison: "Features: can Ghostty replace Warp?",
  tradeoff:
    "Ghostty covers everyday terminal work, with tabs, panes, search and themes. On a Mac and some Linux desktops, it can also drop down over other apps. **What you give up is help with the command itself.** Warp lets you edit a long command like a paragraph, suggests the rest as you type and can write one from a description. Ghostty lets you click to move within a command, and leaves the rest to your shell. On a Mac, a mod can write a command from a description, but you have to build Ghostty yourself to use it.",
  stories: [
    {
      kind: "story",
      id: "panes",
      heading: "Can Ghostty keep several jobs in view?",
      blocks: [
        {
          text: [
            "Yes. Split the window in any direction, drag a pane somewhere better and give each project its own tab. One person runs about 100 panes this way, and found leaving iTerm2 “much easier than I expected”.",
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
            "**Works well:** A server, a log and a coding agent can sit side by side, and Ghostty dims the ones you aren’t typing in.",
          ],
        },
        {
          text: [
            "**Falls short:** Warp reopens your tabs, panes and recent output by default. Ghostty can bring back tabs and panes on a Mac if you ask it to in the settings, and not at all on Linux.",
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
      heading: "Can you find something in old output in Ghostty?",
      blocks: [
        {
          text: [
            "Yes. Press Command-F on a Mac, or Ctrl-Shift-F on Linux, and every match lights up. Search only arrived in March 2026, so older reviews that call it missing are out of date.",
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
            "**Works well:** Ghostty now keeps five times as much old output as it used to, so there’s more to find when a job has been running all day.",
          ],
        },
        {
          text: [
            "**Falls short:** The search covers the whole pane. Warp can search inside one command’s result, or hide every line that doesn’t match, which is quicker in a long log.",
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
      heading: "Can you copy or share one command’s result from Ghostty?",
      blocks: [
        {
          text: [
            "You can copy it. Hold Command on a Mac, or Ctrl on Linux, and triple-click. Ghostty selects everything that command printed. If you use the version of Bash that comes with a Mac, you have to add a line to its settings first.",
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
            "**Works well:** Paste it into an email or a document and it keeps its colors.",
          ],
        },
        {
          text: [
            "**Falls short:** There’s no link to send. Warp can put one command and its result on a web page for a colleague, though anyone with the link can open it. If you pass results around all day, that’s a reason to stay with Warp.",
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
          text: "Sharing a block from Warp, with its maker’s picture",
          href: "https://docs.warp.dev/terminal/blocks/block-sharing/",
        },
        ".",
      ],
    },
  ],
  compatibility: {
    heading: "Will your shell and servers work in Ghostty?",
    body: "Your shell will. Aliases, scripts and your own prompt belong to the shell, not to Warp, so they work in Ghostty too. Commands saved in Warp Drive stay in Warp, so copy out the ones you need. **Remote servers may need one more step.** Some don’t recognize Ghostty, and programs such as Vim can refuse to open there. Start the connection with ghostty +ssh instead of ssh, and Ghostty sorts this out for you. You can also turn on two settings so that ssh does the same when you type it yourself, though not inside scripts.",
    evidence: {
      label: "How Ghostty works with SSH",
      href: "https://ghostty.org/docs/features/ssh",
    },
  },
  takeaway:
    "**Switch to Ghostty if you keep turning off Warp’s extras.** It suits people who know their shell, work mostly on a Mac and are happy to run a coding agent such as Claude Code in a plain window. **Stay with Warp if you rely on its text box, share results with teammates or use Windows.** On Linux, live with Ghostty for a week before you decide. Crashes and slow starts come up again and again in Linux users’ reports.",
  feedback:
    "Ghostty’s grades cover features, development and user feedback. The thing people praise most is how quick Ghostty feels, but nobody has timed it against Warp for this guide yet. So speed isn’t graded, and there’s no overall grade. Development is the share of full months in the past year that brought a finished release. Compatibility doesn’t apply, because terminals have no documents to exchange. Ghostty features come from its documentation and our own use of the Mac app. Warp features come from its documentation, and the pictures of Warp are its maker’s own.",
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
      "How often is Ghostty updated?",
      "**Not often, unless you choose the test version.** In the year to November 2026, finished versions came out only in March and October. Fixes reach the test version first, and some people run it for that reason.",
      "Ghostty’s release dates",
      "https://ghostty.org/docs/install/release-notes",
    ],
    [
      "Can Ghostty drop down over other apps?",
      "**Yes on a Mac, once you pick a shortcut in its settings file.** On Linux it depends on your desktop. It works on KDE with Wayland, but not on GNOME, which Ubuntu uses, or on X11.",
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
  reports: [
    {
      name: "Ghostty",
      love: "People love how **quick and uncluttered** Ghostty feels, and that it needs almost no setup. Several like having the same terminal on Mac and Linux.",
      miss: "Linux users report **crashes and slow starts**, and a few report high memory use. Others miss a settings window, or find remote servers misbehave until they change a setting.",
      quotes: [
        {
          text: "Most of my day lives in terminals, and Ghostty just feels fast, clean, and out of the way in the best possible sense.",
          source: "Hacker News, March 2026",
          href: "https://news.ycombinator.com/item?id=47210436",
        },
        {
          text: "I really like Warp. I’ll admit the UI has changed a lot recently and I find it more intimidating than when I was using it a year ago, so I mostly use Ghostty now.",
          source: "Hacker News, April 2026",
          href: "https://news.ycombinator.com/item?id=47939502",
        },
        {
          text: "I've been using Ghostty on macOS and loving it there, but it's quite bad on Linux.",
          source: "Hacker News, November 2026",
          href: "https://news.ycombinator.com/item?id=50364341",
        },
        {
          text: "Yeah I quickly (and unfortunately!) switched back to Warp, as Ghostty was a little too barebones for my use case.",
          source: "Hacker News, October 2025",
          href: "https://news.ycombinator.com/item?id=45550825",
        },
      ],
    },
    {
      name: "Warp",
      love: "People love **editing commands in a real text box**, and moving through long output one command at a time. Many use the AI only now and then, for a command they’ve forgotten.",
      miss: "Many miss **the simpler terminal Warp used to be**. They object to AI taking over the screen, and some left over slowness or memory use.",
      quotes: [
        {
          text: "It’s the only terminal where I can actually edit a long command in place rather than copy pasting into an editor and doing so there.",
          source: "Hacker News, April 2026",
          href: "https://news.ycombinator.com/item?id=47937170",
        },
        {
          text: "The vertical tabs are a game changer, having all my projects down the side and flipping between them (each one having multiple split terminals) works really well compared with horizontal tabs.",
          source: "Hacker News, April 2026",
          href: "https://news.ycombinator.com/item?id=47941168",
        },
        {
          text: "Over time, they started cramming more and more AI in everywhere, took over half the input area and you could just see there was no coming back.",
          source: "Hacker News, August 2026",
          href: "https://news.ycombinator.com/item?id=49174816",
        },
      ],
    },
  ],
};
