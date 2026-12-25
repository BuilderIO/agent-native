import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const warpAlternatives: AlternativesGuide = {
  slug: "warp",
  credits: [
    {
      text: "iTerm2 picture: This needs shell integration.",
    },
  ],
  lead: "In **Warp**, you can send a teammate a link to a failed command and its output. **Ghostty** covers more in our table and runs on Mac and Linux, and **iTerm2** is for Mac users who want settings they can click through. Neither Ghostty nor iTerm2 sends a viewable link to your output.",
  overview:
    "**The difference shows up when you go back to an old command.** Warp gives each result its own box, with a menu to copy or share it. With Ghostty you select what one command printed. With iTerm2 you can click a command and search only its output. Its Share button sends a link that runs the command elsewhere, so your output isn’t in it.",
  original: {
    intro:
      "Warp is a terminal rebuilt around blocks and a text editor, with a coding agent built in.",
    slides: [
      {
        src: "/store-preview/guides/warp/blocks-mac.png",
        alt: "Warp highlights the command cat bakery-notes.txt and its output beside the open block menu",
        width: 1392,
        height: 912,
      },
      {
        src: "/store-preview/guides/warp/editor-mac.png",
        alt: "A find command wraps onto a second line in Warp’s text box below the bakery notes",
        width: 1392,
        height: 912,
      },
    ],
    review: {
      intro:
        "Warp looks more like a chat app than an old-fashioned terminal. You type in a proper text box at the bottom, and each command lands above it in its own box, together with whatever it printed. An AI agent sits close by, and you can switch it off.",
      good: [
        "**You can fix a typo with the mouse.** Warp’s guide says you can click into the middle of a long command and edit it like a sentence, even over SSH.",
        "**Results stay with the command that made them.** Copy or search one command’s output without selecting it from a wall of text.",
        "**You can share just the error.** Warp lets you choose which parts of a result to put in a link. Check the text before sharing it, since anyone with the link can read it.",
      ],
      bad: [
        "**It wants to be more than a terminal.** Agents, cloud jobs and shared notes surround the prompt. AI starts switched on, though one setting turns all of it off.",
        "**Check what you’re sharing.** Warp says “Help improve Warp” can collect AI chats and terminal content along with usage data. Crash reports have a separate switch.",
        "**Memory use put one person off.** They went back to iTerm in 2025 after seeing Warp regularly use more than 1 GB.",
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
          a: "It depends on your settings. With “Help improve Warp” on, it can collect AI chats and terminal content as well as usage data. Turn that off and both stop, unless your company manages the setting. “Store AI conversations in the cloud” controls your terminal chats separately. Turning it off leaves cloud agent jobs stored.",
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
        "Ghostty is a free, open-source terminal for Mac and Linux that opens straight to your shell.",
      slides: [
        {
          src: "/store-preview/guides/warp/ghostty-search.webp",
          alt: "Ghostty with a search box for reftable, one of four matches picked out in orange and the rest in yellow",
          width: 2236,
          height: 1584,
        },
        {
          src: "/store-preview/guides/warp/ghostty-palette.webp",
          alt: "Ghostty’s command palette open over a Git log, with split typed and four matching actions",
          width: 2600,
          height: 1600,
        },
        {
          src: "/store-preview/guides/warp/ghostty-splits.webp",
          alt: "One Ghostty window with a Git log on the left, a list of changed files at the top right and git status below it",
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
          "**There’s more room for old output.** Ghostty’s release notes say version 1.4 raised the default history limit from 10 MB to 50 MB per terminal.",
        ],
        bad: [
          "**Changing a setting means editing a text file.** There’s no settings window yet, though one is planned.",
          "**Some servers won’t recognize it.** You may see “missing or unsuitable terminal” the first time you connect. It’s a one-time fix for each server, but a confusing welcome.",
          "**There’s no link to a result.** If a teammate needs to see an error, copy the output or save it to a file.",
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
            a: "Yes. The server may be missing Ghostty’s terminal description. In Ghostty 1.4, type ghostty +ssh -- followed by the server address. Ghostty tries to install the description and falls back to a more common terminal type if it can’t.",
            sources: [
              ["Ghostty over SSH", "https://ghostty.org/docs/features/ssh"],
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
            a: "Yes. With shell integration, hold Command on Mac or Ctrl on Linux and triple-click to select the output, then copy it. If you use the Bash that comes with macOS, you’ll need to set up shell integration yourself.",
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
    iterm2: {
      intro:
        "iTerm2 is a free, open-source, Mac-only terminal with settings you can click through and a searchable command history.",
      slides: [
        {
          src: "/store-preview/guides/warp/iterm2-command.webp",
          alt: "iTerm2 with a finished test run picked out as one block, with a row of buttons at its top right, and the Git log above it dimmed",
          caption: "This needs shell integration.",
          width: 1920,
          height: 960,
        },
        {
          src: "/store-preview/guides/warp/iterm2-split.webp",
          alt: "An iTerm2 window with two panes, a Git log and a test run on the left and the details of one commit on the right",
          width: 1920,
          height: 960,
        },
      ],
      review: {
        intro:
          "Open iTerm2 and you get a familiar Mac window with tabs, panes and a Settings window full of switches and menus. Install its shell integration once and it learns your prompts and command history, so it can mark each command, suggest commands as you type and let you click a command to search only inside its output. Where Ghostty stays quiet and asks you to edit a settings file, iTerm2 puts the controls in front of you.",
        good: [
          "**Settings you can click through.** Profiles, keys, colors and alerts sit in Settings windows you open with the mouse, unlike Ghostty, where a change means editing a text file.",
          "**History that suggests, and one command selected on its own.** With shell integration, iTerm2 records your command history and can show suggestions as you type. Click a command and it draws a line around the command and its output, then restricts Find, Filter and Select All to that region. Ghostty can select one command’s output, but it has no such click-to-restrict region.",
          "**Optional AI, off until you say so.** iTerm2 has an AI chat, and its Composer can turn a plain-English request into a suggested command. Both need your own AI key and consent, and the Composer suggestion is disabled by default. Ghostty has no built-in AI.",
        ],
        bad: [
          "**Mac only.** iTerm2 works on Macs, so there is no Linux or Windows version. Ghostty runs on Mac and Linux, and Warp also runs on Windows and Linux.",
          "**A shared link runs a command; it does not show output.** The Share button on a selected command makes a link such as iterm2:/command?c=date. The other person’s iTerm2 offers to run that command. To show them your error, copy the output instead.",
          "**The best tricks need shell integration.** Click-to-select a command, output selection and typed suggestions depend on installing iTerm2’s shell integration in your shell first.",
        ],
        questions: [
          {
            q: "How is iTerm2 different from Ghostty for a Warp user?",
            a: "Both mark shell prompts with shell integration. iTerm2 adds click-to-select a command and its output, command history suggestions as you type, a Settings window, and optional AI with your own key. Ghostty opens straight to a quiet prompt, runs on Linux too, and takes changes in a settings file.",
            sources: [
              [
                "iTerm2 command selection",
                "https://iterm2.com/documentation-command-selection.html",
              ],
              [
                "iTerm2 shell integration",
                "https://iterm2.com/documentation-shell-integration.html",
              ],
              [
                "iTerm2 documentation",
                "https://iterm2.com/documentation-one-page.html",
              ],
            ],
          },
          {
            q: "Does iTerm2 suggest commands as I type?",
            a: "Yes, if you install shell integration and turn on Auto Command Completion. It shows a window with suggestions as you type, using command history built up with shell integration. You can also press Cmd+; to autocomplete a word from text already on screen.",
            sources: [
              [
                "iTerm2 documentation",
                "https://iterm2.com/documentation-one-page.html",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can I still share output and find old commands?",
    table: {
      takeaway:
        "Neither app sends a link to your output, so copy the output itself to share an error.",
      columns: ["Output link", "Old output and commands", "What to expect"],
      rows: [
        {
          app: "Ghostty",
          cells: [
            { status: "missing", text: "No viewable link" },
            {
              status: "verified",
              text: "50 MB of output per terminal by default",
            },
            "You select what one command printed. Ghostty’s release notes say version 1.4 raised the default history limit from 10 MB to 50 MB per terminal.",
          ],
        },
        {
          app: "iTerm2",
          cells: [
            { status: "missing", text: "Link only runs the command" },
            {
              status: "verified",
              text: "Command history, with shell integration",
            },
            "Its Share button makes a link such as iterm2:/command?c=date. The other person’s iTerm2 offers to run that command; your output is not in it.",
          ],
        },
      ],
    },
    body: "**To show someone an error, copy the output.** In Ghostty you can also save it to a file.",
    evidence: {
      label: "Ghostty 1.4’s scrollback limit",
      href: "https://ghostty.org/docs/install/release-notes/1-4-0",
    },
  },
  outside: [
    {
      id: "iterm2",
      name: "iTerm2",
      icon: "iterm2.png?v=5d0ce1c0ec",
      href: "https://iterm2.com/",
      action: "Visit iTerm2",
    },
  ],
};
