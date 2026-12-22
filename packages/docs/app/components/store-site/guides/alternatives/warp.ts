import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const warpAlternatives: AlternativesGuide = {
  slug: "warp",
  lead: "Warp treats every command as a block you can copy, search and share, with an AI agent close by. Ghostty is a fast, native terminal that stays out of your way. Both are free and open source now, so the real question is how much you want your terminal to do for you.",
  overview:
    "**Blocks, the text box and shared links are the real losses.** If you mostly run short commands, you may not notice. If you spend your day reading long logs and passing results to other people, you will.",
  original: {
    intro:
      "Warp is a terminal rebuilt around blocks and a text editor, with a coding agent built in.",
    unique:
      "Warp puts a proper text box at the bottom and stacks finished commands above it, each in its own block. **You edit a command the way you’d edit an email**, with the mouse, selections and several lines. Tabs, panels and an agent view surround it.",
    good: "**Long output is easier to live with.** You can copy one command’s result, search inside it or send a colleague a link to it. Writing long commands is comfortable, and the agent can find a command you’ve forgotten. You can use it without an account.",
    bad: "**It keeps growing beyond being a terminal.** Agents, cloud jobs and shared drives all compete for space, and the free plan includes no AI use. You bring your own key or pay. You can turn AI off completely, and send new tabs straight to the terminal. It also replaces parts of your shell’s own prompt, so custom setups may need adjusting. It collects usage data unless you turn that off.",
    slides: [
      {
        src: "/store-preview/guides/warp/warp-blocks.webp",
        alt: "Warp with one command and its output outlined as a block, and a menu to copy or share it",
        caption:
          "Warp keeps a command and its output together, with a menu to copy or share either one.",
        source: "https://docs.warp.dev/terminal/blocks/",
      },
      {
        src: "/store-preview/guides/warp/warp-editor.webp",
        alt: "Warp with a long two-line command in the text box at the bottom of the window",
        caption:
          "Warp’s text box at the bottom wraps a long command so you can edit it.",
        source: "https://docs.warp.dev/terminal/editor/",
        width: 1282,
        height: 262,
      },
      {
        src: "/store-preview/guides/warp/warp-changes.webp",
        alt: "Warp with an agent’s summary of its work on the left and the changed lines of two files on the right",
        caption: "Warp shows its agent’s edits beside the conversation.",
        source: "https://docs.warp.dev/code/code-review",
        width: 2796,
        height: 1696,
      },
      {
        src: "/store-preview/guides/warp/warp-share.webp",
        alt: "A web page from Warp with one git status command, its output, and buttons to copy the link or the block",
        caption:
          "Warp puts one command and its output on a page you can link to.",
        source: "https://docs.warp.dev/terminal/blocks/block-sharing",
        width: 1780,
        height: 704,
      },
    ],
  },
  apps: {
    ghostty: {
      intro:
        "Ghostty is a native terminal for Mac and Linux that works well the moment you open it and has no AI, account or cloud.",
      unique:
        "Ghostty looks like the terminal that came with your Mac, only sharper. There is one window, your prompt and your shell. **If you have used any terminal, there is nothing new to learn**, and that also means Warp’s text box and blocks are gone.",
      good: "**It does the basics well with almost no setup.** Tabs, split panes, search, themes and pictures in the terminal are all there. Once you set a shortcut, a terminal can drop down over whatever you’re doing, though not on Linux with GNOME or X11. Settings live in one small text file you can carry to your next computer.",
      bad: "**There is no help when you’re stuck, and no Windows version.** You change settings by editing text. You can select one command’s output, but there are no blocks to filter or share. Linux users report more trouble than Mac users.",
      slides: [
        {
          src: "/store-preview/guides/warp/ghostty-search.webp",
          alt: "Ghostty with a search box for reftable, one of four matches picked out in orange and the rest in yellow",
          caption:
            "Ghostty highlights every match for a word in earlier output.",
          width: 2236,
          height: 1584,
        },
        {
          src: "/store-preview/guides/warp/ghostty-palette.webp",
          alt: "Ghostty’s command palette open over a Git log, with split typed and four matching actions",
          caption:
            "Ghostty’s command palette finds an action and shows its shortcut.",
          width: 2600,
          height: 1600,
        },
        {
          src: "/store-preview/guides/warp/ghostty-splits.webp",
          alt: "One Ghostty window with a Git log on the left, a list of changed files at the top right and git status below it",
          caption: "Ghostty with three panes open in the same project.",
          width: 2600,
          height: 1600,
        },
      ],
    },
  },
};
