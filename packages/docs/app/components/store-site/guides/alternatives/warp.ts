import { clipSlide, ghosttySplit } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const warpAlternatives: AlternativesGuide = {
  slug: "warp",
  credits: [{ text: "iTerm2 picture: needs shell integration." }],
  lead: "**A long command is easier to rework in Warp's editor.** Warp supports bash, zsh, fish, and PowerShell. Ghostty and iTerm2 start your chosen shell.",
  quickTake:
    "**Warp** for blocks, output links, long commands, or Windows. **Ghostty** for a quiet Mac or Linux terminal, no account. **iTerm2** for clickable Mac settings and history suggestions.",
  overview:
    "**The difference shows up when you go back to an old command.** Warp gives each result its own box, with a menu to copy or share it. With Ghostty you select what one command printed. With iTerm2 you can click a command and search only its output. ",
  original: {
    intro:
      "Warp is a terminal rebuilt around **command blocks and a text editor**, with a coding agent built in.",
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
        "**Warp does the most of the three for editing long commands and sharing results**, but it’s turning into an AI workspace as much as a terminal.",
      good: [
        "**You can fix a typo with the mouse.** Warp says you can click into the middle of a long command and edit it like a sentence, even over SSH.",
        "**Results stay with the command that made them.** Copy or search one command’s output without selecting it from a wall of text.",
        "**Anyone with the link can read what you share.** Warp lets you choose which parts of a result to put in a link.",
      ],
      bad: [
        "**It wants to be more than a terminal.** Agents, cloud jobs and shared notes surround the prompt. AI starts switched on, though one setting turns all of it off.",
        "**Warp says “Help improve Warp” can collect AI chats and terminal content along with usage data.** Crash reports have a separate switch.",
        "**Memory use put one person off.** They went back to iTerm after seeing Warp regularly use more than 1 GB.",
      ],
      quotes: [
        {
          kind: "good",
          text: "It’s the only terminal where I can actually edit a long command in place rather than copy pasting into an editor and doing so there.",
          emphasis: "actually edit a long command in place",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47937170",
        },
        {
          kind: "good",
          text: "I SSH into my home server and feel like a wizard, no more constantly switching to a web browser to Google stuff.",
          emphasis: "feel like a wizard",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44956032",
        },
        {
          kind: "bad",
          emphasis: "back when it was just a terminal",
          text: "I used to really like Warp, back when it was just a terminal.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=49172869",
        },
        {
          kind: "bad",
          text: "Went back to WezTerm, all the new ai features etc shitified Warp for me.",
          emphasis: "all the new ai features etc shitified Warp",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48738249",
        },
      ],
      link: ["Visit Warp", "https://www.warp.dev/"],
      questions: [
        {
          q: "How well does Warp work as a plain terminal?",
          a: "**Well, after a setting or two.** One switch turns off every AI feature. Another decides what a new tab opens. The default is a plain terminal, so if yours opens the agent, change it there.",
          sources: [
            [
              "Warp’s settings",
              "https://docs.warp.dev/terminal/settings/all-settings/",
            ],
          ],
        },
        {
          q: "How private is Warp?",
          a: "**It depends on your settings.** With “Help improve Warp” on, it can collect AI chats and terminal content as well as usage data. Turn that off and both stop, unless your company manages the setting. “Store AI conversations in the cloud” controls your terminal chats separately. Turning it off leaves cloud agent jobs stored.",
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
          a: "**Only if you agree.** The first time you connect to a Mac or Linux server, Warp offers to put a small helper in your home folder there. It needs no admin rights and opens no ports. Say no and you still get a simpler connection.",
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
        "Ghostty is a free, open-source terminal that **opens straight to your shell with no account or AI chrome**.",
      slides: [
        {
          src: "/store-preview/guides/warp/ghostty-search.webp",
          alt: "Ghostty with a search box for reftable, one of four matches picked out in orange and the rest in yellow",
          width: 2236,
          height: 1584,
        },
        clipSlide(ghosttySplit),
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
          "**Ghostty is the best fit if you want your terminal to stay out of the way**, as long as you’re happy editing a text file for settings.",
        good: [
          "**It’s ready before you’ve set anything up.** The font, colors and special symbols are already sensible. One daily user’s whole settings file is three lines long.",
          "**Your own prompt comes back.** Ghostty doesn’t replace your prompt, so it looks the way you set it up, and your shell’s aliases work as before.",
          "**There’s more room for old output.** Ghostty keeps 50 MB of scrollback history per terminal by default, up from 10 MB in earlier releases.",
        ],
        bad: [
          "**Changing a setting means editing a text file.** There’s no settings window yet, though one is planned.",
          "**Some servers won’t recognize it.** You may see “missing or unsuitable terminal” the first time you connect. It’s a one-time fix for each server, but a confusing welcome.",
          "**There’s no link to a result.** Copy the output or save it to a file instead.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Most of my day lives in terminals, and Ghostty just feels fast, clean, and out of the way in the best possible sense.",
            emphasis: "feels fast, clean, and out of the way",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47210436",
          },
          {
            kind: "good",
            text: "Just checked and the config file for my daily use terminal setup is 3 lines long.",
            emphasis: "my daily use terminal setup is 3 lines long",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48631816",
          },
          {
            kind: "bad",
            text: "I really liked ghostty but had to switch back to iTerm because (to my surprise) ghostty didn’t have persistent scrollback, or tmux support, or (I think) the background daemon that keeps iTerm’s UI app independent of its shell sessions and makes restart nondisruptive.",
            emphasis: "had to switch back to iTerm",
            source: "Lobsters, 2026",
            url: "https://lobste.rs/c/j5fqjx",
          },
          {
            kind: "bad",
            text: "I would love to use Ghostty but it renders fonts so ugly on external monitors its impossible to use",
            emphasis: "renders fonts so ugly on external monitors",
            source: "Hacker News, 2025",
            url: "https://news.ycombinator.com/item?id=45357677",
          },
        ],
        questions: [
          {
            q: "Does Ghostty work well over SSH?",
            a: "**Yes, after a one-time fix on some servers.** A server that lacks Ghostty’s terminal description answers with “missing or unsuitable terminal: xterm-ghostty”. Type ghostty +ssh -- followed by the server address: Ghostty tries to install the description and falls back to a more common terminal type if it can’t.",
            sources: [
              ["Ghostty over SSH", "https://ghostty.org/docs/features/ssh"],
            ],
          },
          {
            q: "How much setup does Ghostty need?",
            a: "**Very little.** It’s meant to work with no settings at all, and a change is usually one line in its settings file, such as a font or a background color.",
            sources: [
              ["Ghostty on settings", "https://ghostty.org/docs/config"],
            ],
          },
          {
            q: "How close does Ghostty get to Warp’s blocks?",
            a: "**Close enough for copying one result.** With shell integration, hold Command on Mac or Ctrl on Linux and triple-click to select a command’s output, then copy it. There’s no box around each command with a menu to share it. If you use the Bash that comes with macOS, you’ll need to set up shell integration yourself.",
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
        "iTerm2 is a free, open-source Mac terminal with **clickable settings and a searchable command history**.",
      slides: [
        {
          src: "/store-preview/guides/warp/iterm2-command.webp",
          alt: "iTerm2 with a finished test run picked out as one block, with a row of buttons at its top right, and the Git log above it dimmed",
          caption: "Needs shell integration.",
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
          "**On paper, iTerm2 comes closest to Warp’s blocks**, but only on a Mac and only after you install its shell integration.",
        good: [
          "**Settings you can click through.** Profiles, keys, colors and alerts sit in Settings windows you open with the mouse, unlike Ghostty, where a change means editing a text file.",
          "**History suggestions and single-command search.** With shell integration, iTerm2 suggests commands from your history as you type. Clicking a command frames it and its output, restricting Find and Filter to that block.",
          "**Optional AI, off until you say so.** iTerm2 includes AI chat and a Composer that turns plain English into suggested commands, both requiring your own AI key and consent.",
        ],
        bad: [
          "**Mac only.** iTerm2 works on Macs, so there is no Linux or Windows version. Ghostty runs on Mac and Linux, and Warp also runs on Windows and Linux.",
          "**A shared link offers to run the command without showing your output.** The Share button makes a command URL (such as iterm2:/command?c=date) that offers to run the command on the other person’s Mac, so copy the output instead to share an error.",
          "**The best tricks need shell integration.** Click-to-select a command, output selection and typed suggestions depend on installing iTerm2’s shell integration in your shell first.",
        ],
        questions: [
          {
            q: "Should a Warp user pick iTerm2 or Ghostty?",
            a: "**iTerm2 if you want controls you can click, Ghostty if you want a quiet terminal on Mac or Linux.** Both mark shell prompts with shell integration. iTerm2 adds click-to-select a command and its output, command history suggestions as you type, a Settings window, and optional AI with your own key. Ghostty opens straight to a quiet prompt, runs on Linux too, and takes changes in a settings file.",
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
            q: "Does iTerm2 suggest commands as you type?",
            a: "**Yes, once you set it up.** Install shell integration and turn on Auto Command Completion. It shows a window with suggestions as you type, using command history built up with shell integration. You can also press Cmd+; to autocomplete a word from text already on screen.",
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
        "Neither app sends a link to your output, so **copy the output itself to share an error**.",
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
            "You **select what one command printed** and copy it yourself.",
          ],
        },
        {
          app: "iTerm2",
          cells: [
            { status: "missing", text: "Link offers to run the command" },
            {
              status: "verified",
              text: "Command history, with shell integration",
            },
            "Its Share button makes a link such as iterm2:/command?c=date. The other person’s iTerm2 offers to run that command; **your output is not in it**.",
          ],
        },
      ],
    },
    body: "**Old output stays within reach in both.** Ghostty keeps 50 MB of scrollback per terminal by default, and iTerm2 can search one command’s output on its own. Neither gives every command its own box.",
    evidence: {
      label: "Ghostty’s scrollback limit",
      href: "https://ghostty.org/docs/install/release-notes/1-4-0",
    },
  },
  outside: [
    {
      id: "iterm2",
      name: "iTerm2",
      icon: "iterm2.png?v=8d1522c389",
      href: "https://iterm2.com/",
      action: "Visit iTerm2",
    },
  ],
};
