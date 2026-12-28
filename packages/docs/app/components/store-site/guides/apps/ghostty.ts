import { clipSlide, ghosttySearchClip } from "../clips";
import { terminalPerformance } from "../terminal-performance";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const ghostty: AppGuide = {
  id: "ghostty",
  name: "Ghostty",
  path: "/apps/reviews/ghostty/",
  quickTake:
    "Try **Ghostty** for a Mac terminal with a drop-down shortcut. On Linux you’ll need to rebuild pane layouts after reopening.",
  title: "Ghostty review 2027: Can it replace Warp?",
  description:
    "Ghostty is a free terminal with tabs, split panes and search. See how it compares with Warp for everyday commands and team workflows.",
  intro:
    "Ghostty is a free terminal that opens straight to your shell, with tabs, panes and search. It leaves the rest to you. **Whether that feels calm or bare depends on how much Warp does for you today.**",
  verdict: {
    intro:
      "**Ghostty** highlights every visible match in a log. Working out which command to try next is up to you.",
    good: [
      "**There’s almost nothing to set up.** You don’t make an account or pay for anything, and you can start before you change a single setting. Tabs, panes and shortcuts follow your system’s habits, so there’s little to learn.",
      "**You can find an error in a long log.** On the Mac, search highlights every visible match and picks out the current one in a different color. Ghostty says the default history limit is 50 MB per terminal.",
      "**It can drop down over your other apps.** Give it a shortcut and Ghostty appears for a quick command, then hides again. That works on a Mac and some Linux desktops, but not on GNOME or X11.\n\nWarp can do this too.",
    ],
    bad: [
      "**You’re on your own with commands.** Some shells, such as fish, suggest the rest as you type, but we haven’t confirmed whether Ghostty does it by itself. It can’t write a command from a description without a Mac mod that takes some work to install.\n\nWarp does both, and lets you edit a long command like a paragraph.",
      "**You change settings by editing text.** Each option has a name to look up before you can use it. A settings window is planned, but it isn’t here yet.",
      "**You can’t restore your layout on Linux.** Ghostty’s settings let you reopen tabs and panes on a Mac. On Linux you’ll have to arrange them again, and there’s no Windows version.",
    ],
  },
  edition: "Checked December 2026 · Ghostty 1.4.0 · Mac and Linux",
  choice: "A free, open-source alternative to Warp",
  reason:
    "Open it and you are at a prompt: no account, no payment, with tabs and panes whenever you need them.",
  window: {
    src: "/store-preview/guides/warp/ghostty-output.webp",
    width: 2236,
    height: 1584,
    alt: "The output of a Git log in Ghostty, with green and red marks beside each changed file and the prompt at the bottom",
  },
  slides: [
    clipSlide(ghosttySearchClip),
    {
      src: "/store-preview/guides/warp/ghostty-palette.webp",
      alt: "Ghostty’s command palette open over a Git log, with split typed and matching actions listed",
      width: 2600,
      height: 1600,
    },
  ],
  hideOriginalGallery: true,
  headline: "How does Ghostty feel next to Warp?",
  body: "**Ghostty feels familiar if you use Terminal on a Mac.** Warp groups each command with its output and puts an AI agent beside the box where you type.",
  result:
    "What you get is quiet: open Ghostty and the prompt is waiting, with no agent beside it unless you run one yourself.",
  snag: "Expect to look things up when you want to change something. Ghostty’s settings are a text file, so even a new font starts with finding the option’s name.",
  comparison: "Features: can Ghostty replace Warp?",
  tradeoff:
    "**What you give up is help with the command itself.** You can click to move within a command if your shell supports it, and the rest is up to the shell.\n\nOn a Mac, a mod can write a command from a description, but you have to build Ghostty yourself to use it. There are no boxes around commands and no links to share.",
  notes: {
    "edit-commands":
      "In Ghostty, a plain click moves the cursor by itself in Fish 4.1 or later and Nushell 0.111 or later. In other shells it depends on Ghostty’s shell integration.",
    suggestions:
      "Warp suggests commands and completes them as you type. Ghostty itself does not; a shell such as Fish can suggest commands in either terminal.",
    "command-blocks":
      "Warp treats each command and its output as one block you can filter or share. Ghostty can select one command’s output. It has no blocks to filter or share.",
    "search-output":
      "Warp can also search inside one block. Ghostty has built-in output search.",
    "split-panes": "Warp and Ghostty split a window in either direction.",
    "plain-english":
      "Warp’s agent can turn a plain-English request into a command. Ghostty gets this from the Suggest commands mod, on Mac only.",
    "command-palette": "Warp and Ghostty have a command palette.",
    "finish-alerts": "In Ghostty, you turn this on in the settings file.",
    "any-shell":
      "Warp runs bash, zsh, fish and PowerShell, and switches to one of those if you use something else. Ghostty opens straight to your shell.",
    "share-output": "Ghostty can save output to a file instead.",
    "hotkey-window":
      "Ghostty calls this the quick terminal. You choose the shortcut, and it doesn’t work on Linux with GNOME or X11. Warp’s has limits on some Linux desktops.",
    windows: "Ghostty’s makers have dropped their plans for a Windows version.",
    "mac-linux": "Warp and Ghostty have Mac and Linux versions.",
  },
  stories: [
    {
      kind: "story",
      id: "panes",
      heading: "Can Ghostty keep several jobs in view?",
      blocks: [
        {
          text: [
            "**Yes. A server, a log and a coding agent can sit side by side**, and Ghostty dims the panes you aren’t typing in.",
          ],
        },
        {
          text: [
            "Split the window in any direction, drag a pane somewhere better and give each project its own tab. One person who runs up to 100 panes found leaving iTerm2 “much easier than I expected”.",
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
            "**Getting them back after you quit takes a setting on a Mac, and isn’t possible on Linux.** On a Mac, set window-save-state to always and Ghostty restores your tabs and panes. Warp reopens tabs, panes and recent output by default.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "A person with up to 100 panes",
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
      heading: "Can I find an error that scrolled off the screen?",
      blocks: [
        {
          text: [
            "**Search covers the whole pane.** Press Command-F on a Mac or Ctrl-Shift-F on Linux to find an error in the scrollback.",
          ],
        },
        {
          images: [
            {
              label: "Ghostty",
              ...clipSlide(ghosttySearchClip),
              alt: "Ghostty jumps between matching lines in the terminal and highlights the current match in orange",
              width: ghosttySearchClip.width,
              height: ghosttySearchClip.height,
            },
          ],
        },
        {
          text: [
            "On the Mac you can press Command-G to jump to the next match. The search box shows which match you’re on and how many there are.",
          ],
        },
        {
          text: [
            "**Warp narrows things down better.** It can search inside one command’s result, or hide every line that doesn’t match, which helps in a long log.",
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
            "**You can copy one command’s result, but Ghostty doesn’t make a link you can send.** With shell integration, hold Command on a Mac or Ctrl on Linux and triple-click to select the output. The Bash that comes with macOS needs integration turned on by hand.",
          ],
        },
        {
          images: [
            {
              label: "Ghostty",
              src: "/store-preview/guides/ghostty/ghostty-one-result.webp?v=cc030a8e25",
              alt: "Ghostty 1.4.0 terminal showing three synthetic commands at fieldnotes prompts, with only the second command's three output lines highlighted after Command-triple-click while the command line, prompts and neighboring outputs remain unselected",
              width: 1280,
              height: 224,
            },
          ],
        },
        {
          text: [
            "To keep the colors, paste the output into an email or document that accepts rich text.",
          ],
        },
        {
          text: [
            "Warp can put a single command and its result on a web page instead. That’s quicker if you share output often, but anyone with the link can read it, so check what’s in there first.",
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
          text: "Sharing a block from Warp",
          href: "https://docs.warp.dev/terminal/blocks/block-sharing/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "quick-terminal",
      heading: "Can Ghostty drop down over your other apps?",
      blocks: [
        {
          text: [
            "**Yes, and it’s handy if you only need a terminal for a moment.** Press a shortcut and it slides in at the edge of the screen. Run your command, press the shortcut again and it’s gone.",
          ],
        },
        {
          text: [
            "Ghostty calls this the quick terminal, and you choose the shortcut yourself in the settings file.",
          ],
        },
        {
          images: [
            {
              label: "Ghostty",
              detail: "for Mac",
              src: "/store-preview/guides/warp/ghostty-quick-terminal.webp",
              alt: "Ghostty’s quick terminal across the top of a Mac desktop, after three passing checks",
              width: 1920,
              height: 1080,
            },
          ],
        },
        {
          text: [
            "On Linux it depends on your desktop. Ghostty lists some Wayland desktops, including KDE, but it won’t work on GNOME or X11.",
          ],
        },
        {
          text: [
            "Warp can do this too, with limits of its own on some Linux desktops.",
          ],
        },
      ],
      credit: [
        "Source: ",
        {
          text: "Ghostty’s quick terminal",
          href: "https://ghostty.org/docs/config/keybind/reference#toggle_quick_terminal",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "settings",
      heading: "Do you have to edit a file to change Ghostty’s settings?",
      blocks: [
        {
          text: [
            "**For now, yes.** A settings window is planned, but it isn’t here yet.",
          ],
        },
        {
          text: [
            "**A change is usually one line**, such as a new font size. The slow part is finding the option’s name the first time.",
          ],
        },
        {
          text: [
            "Ghostty can print a description of each setting. Here it explains which edge of the screen the quick terminal can slide in from.",
          ],
        },
        {
          images: [
            {
              label: "Ghostty",
              detail: "for Mac",
              src: "/store-preview/guides/warp/ghostty-config-lookup.webp",
              alt: "A four-line Ghostty settings file, followed by Ghostty’s explanation of where the quick terminal can appear",
              width: 1440,
              height: 900,
            },
          ],
        },
        {
          text: [
            "If the defaults suit you, you can run Ghostty without a settings file.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Ghostty on settings",
          href: "https://ghostty.org/docs/config",
        },
        " and ",
        {
          text: "the full list of options",
          href: "https://ghostty.org/docs/config/reference",
        },
        ".",
      ],
    },
  ],
  performance: terminalPerformance.summary,
  compatibility: {
    heading: "Will your shell and servers work in Ghostty?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Copy out Warp Drive commands before switching,** then test SSH once.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Shell, aliases, scripts and prompt",
          cells: [
            { status: "verified", text: "Our zsh setup ran" },
            "Keep using the same shell, and your usual aliases, scripts and prompt should feel familiar.",
          ],
        },
        {
          app: "Commands saved in Warp Drive",
          cells: [
            { status: "partial", text: "Copy into scripts by hand" },
            "Save them in a file of your own while you still have Warp.",
          ],
        },
        {
          app: "SSH connection to a server",
          cells: [
            { status: "partial", text: "Some servers need a workaround" },
            "With its +ssh command, Ghostty tries to install its terminal description on the server. If that fails, it falls back to a more widely supported terminal type.",
          ],
        },
      ],
    },
    body: "**Some servers don’t recognize Ghostty.** Type ghostty +ssh followed by the server address, as Ghostty recommends.",
    evidence: {
      label: "How Ghostty works with SSH",
      href: "https://ghostty.org/docs/features/ssh",
    },
  },
  takeaway:
    "**Switch to Ghostty if you keep turning off Warp’s extras.** It suits people who know their shell, work mostly on a Mac and are happy to run a coding agent such as Claude Code in a plain window.\n\nIf you use Linux, weigh how often you reopen a window full of panes.\n\n**Stay with Warp if you rely on its text box**, share results with teammates or use Windows.",
  activity:
    "**Ghostty’s code changed every month from June through November 2026.** But stable updates came out in only two months of the year through November: March and October. That’s why its Development grade is low.",
  method: [
    [
      "In December 2026 we compared Ghostty 1.4.0 on an M2 Pro Mac with Warp Stable. In Ghostty we used search, split panes and the command palette ourselves.\n\nThe other Ghostty features, everything about Linux and everything about Warp except its speed come from each maker’s documentation and from people who use them. We timed both terminals on a Mac.",
    ],
    [
      "For Development we counted months with dated public releases from December 2025 through November 2026. Warp shipped in all twelve.\n\nGhostty’s test builds don’t count.",
    ],
    [
      "Agent-Native, which publishes this review, also makes the Suggest commands mod.",
    ],
    [
      "A Claude model wrote this review, a GPT model edited it, and Gemini and Muse models helped sort the user reviews. Their makers, Anthropic, OpenAI, Google and Meta, all make coding agents that compete with the one in Warp.",
    ],
  ],
  original: "warp",
  studies: {},
  questions: [
    [
      "Is Ghostty really free?",
      "**Yes, with no paid version.** Its code is available under the MIT license. Warp’s terminal is free too, and you can skip its account.\n\nIts Build plan costs $20 a month and includes AI use.",
      "Ghostty’s license",
      "https://github.com/ghostty-org/ghostty/blob/main/LICENSE",
    ],
    [
      "Does Ghostty have AI?",
      "**Not built in.** You can run any coding agent inside it, such as Claude Code or Codex. On a Mac, the Suggest commands mod turns a description into a command you can check before it runs.\n\nIt needs a signed-in Codex or Claude Code, and you have to build Ghostty yourself.",
      "The Suggest commands mod",
      "https://github.com/BuilderIO/agent-native/tree/main/mods/ghostty-natural-language-terminal",
    ],
    [
      "Should I update an older copy of Ghostty?",
      "**Yes, especially if you’re using 1.3.0 or 1.3.1.** Ghostty’s release notes say 1.4 fixes a bug that let malicious terminal output crash the app and close every window.",
      "What’s new in Ghostty 1.4",
      "https://ghostty.org/docs/install/release-notes/1-4-0",
    ],
  ],
};
