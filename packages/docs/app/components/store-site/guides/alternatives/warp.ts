import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const warpAlternatives: AlternativesGuide = {
  slug: "warp",
  lead: "Warp treats every command as a block you can copy, search and share, with an AI agent close by. Ghostty is a fast, native terminal that stays out of your way. Both are free, and both apps are open source now, though Warp’s cloud services aren’t. The real question is how much you want your terminal to do for you.",
  overview:
    "**The difference shows up when you go back to an old command.** Warp gives each result its own box, with a menu to copy or share it. Ghostty keeps everything together, but you can still jump between commands and select what each one printed.",
  original: {
    intro:
      "Warp is a terminal rebuilt around blocks and a text editor, with a coding agent built in.",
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
    review: {
      intro:
        "Warp looks more like a chat app than an old-fashioned terminal. You type in a proper text box at the bottom, and each command lands above it in its own box, together with whatever it printed. An AI agent sits close by, and you can switch it off.",
      good: [
        "**You can fix a typo with the mouse.** Click into the middle of a long command and edit it, as you would a sentence. It works over SSH too.",
        "**Results stay with the command that made them.** Copy or search one command’s output without selecting it from a wall of text.",
        "**It’s easy to show someone what went wrong.** Send a colleague a link to one result, and choose first whether it includes the command, the output or both.",
      ],
      bad: [
        "**It wants to be more than a terminal.** Agents, cloud jobs and shared notes surround the prompt. AI starts switched on, though one setting turns all of it off.",
        "**It collects more than you might expect.** “Help improve Warp” starts on. It covers usage data and can include AI chats and what’s in your terminal. Hiding passwords and keys from AI requests is a separate setting, and it starts off.",
        "**It can use a lot of memory.** One person went back to iTerm because Warp regularly took more than 1 GB.",
      ],
      quotes: [
        {
          kind: "good",
          text: "It’s the only terminal where I can actually edit a long command in place rather than copy pasting into an editor and doing so there.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47937170",
        },
        {
          kind: "good",
          text: "I SSH into my home server and feel like a wizard, no more constantly switching to a web browser to Google stuff.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44956032",
        },
        {
          kind: "bad",
          text: "I used to really like Warp, back when it was just a terminal.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49172869",
        },
        {
          kind: "bad",
          text: "Went back to WezTerm, all the new ai features etc shitified Warp for me.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48738249",
        },
      ],
      link: ["Visit Warp", "https://www.warp.dev/"],
      questions: [
        {
          q: "Can you use Warp as just a terminal?",
          a: "Yes. One setting turns off every AI feature, and another decides what a new tab opens. The default is a plain terminal. If yours opens the agent, change it there.",
          sources: [
            [
              "Warp’s settings",
              "https://docs.warp.dev/terminal/settings/all-settings/",
            ],
          ],
        },
        {
          q: "Does Warp see what you type?",
          a: "It depends on your settings. With “Help improve Warp” on, it can collect AI chats and terminal content as well as usage data. Turn that off and both stop, unless your company manages the setting. By default, Warp also saves your terminal AI chats to its cloud. Turn off “Store AI conversations in the cloud” to stop that, but cloud agent jobs are still stored.",
          sources: [
            [
              "Warp’s settings",
              "https://docs.warp.dev/terminal/settings/all-settings/",
            ],
            [
              "Warp on privacy",
              "https://docs.warp.dev/support-and-community/privacy-and-security/privacy/",
            ],
          ],
        },
        {
          q: "Does Warp install anything on your servers?",
          a: "Only if you agree. The first time you connect to a Mac or Linux server, Warp offers to put a small helper in your home folder there. It needs no admin rights and opens no ports. Say no and you still get a simpler connection.",
          sources: [
            ["Warp over SSH", "https://docs.warp.dev/terminal/warpify/ssh/"],
          ],
        },
      ],
    },
  },
  apps: {
    ghostty: {
      intro:
        "Ghostty is a native terminal for Mac and Linux that works well the moment you open it and has no AI, account or cloud.",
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
      review: {
        intro:
          "Open Ghostty and you get a window, a prompt and nothing asking for your attention. There’s no sign-up and no AI. It feels like the terminal your computer came with, with better tabs, split panes and text that looks right from the start.",
        good: [
          "**It’s ready before you’ve set anything up.** The font, colors and special symbols are already sensible. One daily user’s whole settings file is three lines long.",
          "**Your own prompt comes back.** Ghostty doesn’t replace your prompt, so it looks the way you set it up, and your shell’s aliases work as before.",
          "**Long sessions got lighter.** Version 1.4 squeezes old output you’ve scrolled past, which its makers say cuts the memory it takes by 70% to 90% for typical text.",
        ],
        bad: [
          "**Changing a setting means editing a text file.** There’s no settings window yet, though one is planned.",
          "**Some servers won’t recognize it.** You may see “missing or unsuitable terminal” the first time you connect. It’s a one-time fix for each server, but a confusing welcome.",
          "**You lose the parts that made Warp different.** Clicking around a long command is clumsier, and you can’t send anyone a link to a result. You copy it, or save it to a file.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Most of my day lives in terminals, and Ghostty just feels fast, clean, and out of the way in the best possible sense.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47210436",
          },
          {
            kind: "good",
            text: "Just checked and the config file for my daily use terminal setup is 3 lines long.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48631816",
          },
          {
            kind: "bad",
            text: "I would love to use Ghostty but it renders fonts so ugly on external monitors its impossible to use",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=45357677",
          },
        ],
        questions: [
          {
            q: "Can you fix “missing or unsuitable terminal: xterm-ghostty”?",
            a: "Yes. It means the server hasn’t heard of Ghostty yet. Copy Ghostty’s terminal description to it once, or turn on the setting that lets Ghostty do it when you connect. Nothing is wrong with your files or your server.",
            sources: [
              ["Ghostty’s help page", "https://ghostty.org/docs/help/terminfo"],
            ],
          },
          {
            q: "Do you have to learn the settings file?",
            a: "No. Ghostty is meant to work with no settings at all. When you do want a change, it’s usually one line, such as a font or a background color.",
            sources: [
              ["Ghostty on settings", "https://ghostty.org/docs/config"],
            ],
          },
          {
            q: "Can you copy the result of one command, like in Warp?",
            a: "Yes, partly. Ghostty can select everything one command printed, and you can jump from prompt to prompt with a shortcut. There’s no box around each result to filter or share.",
            sources: [
              [
                "Ghostty with your shell",
                "https://ghostty.org/docs/features/shell-integration",
              ],
            ],
          },
        ],
      },
    },
  },
};
