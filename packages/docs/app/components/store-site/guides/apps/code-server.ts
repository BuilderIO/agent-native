import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const codeServer: AppGuide = {
  id: "code-server",
  name: "VS Code (OSS)",
  path: "/apps/reviews/code-server/",
  title: "VS Code (OSS) review 2027: Can it replace Visual Studio Code?",
  description:
    "VS Code (OSS) suits people who want one workspace they can reach from any browser. Keep VS Code if you need Microsoft’s Python, C# or C++ extensions.",
  edition:
    "December 2026 · VS Code (OSS), code-server 4.151.0 · Hosted on Windows, macOS or Linux, used in a browser",
  choice:
    "The free, open-source way to run VS Code on your own server and use it in a browser",
  reason:
    "VS Code (OSS) looks and works like the editor you know, because it’s built from the same open code. Your files, terminal and extensions stay on one computer. You can open them from another laptop or a tablet.",
  verdict: {
    intro:
      "VS Code (OSS) is the VS Code editor in a browser window instead of an app. It runs on a computer you choose, and any laptop or tablet that can reach that computer opens the same files, terminal and settings.",
    good: [
      "**You already know how to use it.** The file list, debugger, Git panel and merge editor are where VS Code has them, and Copilot is built in. You can copy your VS Code settings and shortcuts over too.",
      "**You set up your tools once.** Every other screen is then a way in, including an iPad with a keyboard. Several people keep it on a home server or a rented one.",
      "**All of it is open.** You can read the source, change the editor itself and host a copy for each person on a team. Microsoft’s terms don’t allow offering its own VS Code server as a service.",
    ],
    bad: [
      "**Some of Microsoft’s own extensions are missing.** Pylance, the C# and C++ tools, Live Share and Remote SSH aren’t in the catalog it uses. We found 36 of VS Code’s 50 most installed extensions there, so check yours first.",
      "**You look after the server.** Anyone who gets in can run commands on that computer. Keep the password on, and use SSH or an encrypted web address to reach it from outside your home.",
      "**The browser gets in the way at times.** It keeps some shortcuts for itself unless you install VS Code (OSS) as an app from Chrome. On an iPad, Safari can pause the editor when you switch away.",
    ],
  },
  window: {
    src: "/store-preview/guides/code-server-review/c-oss-main.webp",
    width: 1760,
    height: 1100,
    alt: "VS Code (OSS) with a project’s files on the left and a TypeScript file open on the right",
  },
  slides: [
    {
      src: "/store-preview/guides/code-server-review/c-oss-main.webp",
      alt: "VS Code (OSS) with a project’s files on the left and a TypeScript file open on the right",
      caption:
        "The same file in VS Code (OSS). The files, tabs and menus are where you left them.",
      width: 1760,
      height: 1100,
    },
  ],
  originalLead: "/store-preview/guides/code-server-review/c-vs-main.webp",
  headline: "What is VS Code (OSS) like next to VS Code?",
  body: "At first you may not notice a difference. The file list, search, Git panel, debugger, terminal and settings are where you’d expect. **What changes is where it runs.** VS Code is an app on the computer in front of you. VS Code (OSS) is a small server, called code-server, that you open in a browser. It can run on your own computer, a spare one at home, or one you rent. From our Store, it opens a project on the computer you’re using.",
  result:
    "That’s what people like about it. You set up your tools once, on one computer, and every other screen becomes a way in. In 2021, one person said they’d run it at home for a couple of years and edited from wherever they were.",
  snag: "Two things take getting used to. The first is Microsoft’s own extensions: some of the best known, including Pylance and Live Share, aren’t in the catalog it uses. The second is that you’re in charge of the server. Anyone who gets in can run commands on that computer, so keep the password on and don’t put it on the open internet without encryption.",
  comparison: "Features: can VS Code (OSS) replace VS Code?",
  tradeoff:
    "VS Code (OSS) can replace VS Code for writing, running and debugging code. The two share the same core, so most rows below match. **The gaps are mostly Microsoft’s own extensions, not the editor.** That’s why live collaboration and dev containers take more setup. VS Code can run in a browser too, so that alone isn’t a reason to switch. The better reasons are that VS Code (OSS) is fully open source, has its own password sign-in, and lets you host copies for other people. Microsoft’s terms don’t allow that for its own server.",
  stories: [
    {
      kind: "story",
      id: "own-server",
      heading: "Can you run VS Code (OSS) on your own server?",
      blocks: [
        {
          text: [
            "Yes, that’s what it’s made for. Install it on a Windows, Mac or Linux computer, open its address in a browser and type the password it created for you.",
          ],
        },
        {
          images: [
            {
              label: "It asks for a password",
              src: "/store-preview/guides/code-server-review/oss-login.webp",
              alt: "The VS Code (OSS) sign-in page, asking for the password from its settings file",
              width: 1500,
              height: 700,
            },
            {
              label: "Then your project opens",
              src: "/store-preview/guides/code-server-review/oss-window.webp",
              alt: "VS Code (OSS) with a project’s files on the left, a JavaScript file open on the right and a terminal below it",
              width: 2400,
              height: 1500,
            },
          ],
        },
        {
          text: [
            "**Works well:** Your code and terminal stay on that computer, whichever screen you use. Several people keep it on a home server or a rented one, and some run it in a container they can throw away.",
          ],
        },
        {
          text: [
            "**Falls short:** Reaching it from outside your home is up to you. The makers recommend an SSH connection, or a web address with encryption if you’ll use an iPad. Either takes some comfort with servers. There’s one password and no separate accounts, so each person needs their own copy.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Setting it up safely",
          href: "https://coder.com/docs/code-server/guide",
        },
        ", ",
        {
          text: "Passwords and sharing a server",
          href: "https://coder.com/docs/code-server/FAQ",
        },
        ", ",
        {
          text: "At home",
          href: "https://news.ycombinator.com/item?id=28860451",
        },
        ", ",
        {
          text: "On a rented server",
          href: "https://news.ycombinator.com/item?id=40607107",
        },
        ", ",
        {
          text: "In a container",
          href: "https://news.ycombinator.com/item?id=24811474",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "tablet",
      heading: "Can you code on an iPad or phone with VS Code (OSS)?",
      blocks: [
        {
          text: [
            "On a tablet with a keyboard, yes. On a phone, only for a quick fix. VS Code’s own app doesn’t run on either, but Microsoft offers a web version for light edits, and it can connect to your computer after you sign in with GitHub or Microsoft.",
          ],
        },
        {
          images: [
            {
              label: "At tablet size",
              src: "/store-preview/guides/code-server-review/oss-tablet.webp",
              alt: "VS Code (OSS) in a browser window the size of an iPad, with the file list beside a full page of code",
              width: 2000,
              height: 1390,
            },
            {
              label: "At phone size",
              src: "/store-preview/guides/code-server-review/oss-phone.webp",
              alt: "VS Code (OSS) in a browser window the size of a phone, where the open file list leaves only a narrow strip of code",
              width: 1170,
              height: 1200,
            },
          ],
        },
        {
          text: [
            "**Works well:** Add VS Code (OSS) to the iPad’s home screen and it fills the display and gets more keyboard shortcuts. One person worked on an 8-inch iPad during a long bus commute, with the code on a rented server.",
          ],
        },
        {
          text: [
            "**Falls short:** Opinions on the iPad are split. Safari can pause the editor when you switch away, and one person gave up after months. On a phone, code gets a thin strip until you hide the file list.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "VS Code (OSS) on an iPad",
          href: "https://coder.com/docs/code-server/ipad",
        },
        ", ",
        {
          text: "VS Code on the web",
          href: "https://code.visualstudio.com/docs/setup/vscode-web",
        },
        ", ",
        {
          text: "Connecting it to your computer",
          href: "https://code.visualstudio.com/docs/remote/tunnels",
        },
        ", ",
        {
          text: "The bus commute",
          href: "https://news.ycombinator.com/item?id=41366672",
        },
        ", ",
        {
          text: "Gave up on the iPad",
          href: "https://news.ycombinator.com/item?id=36533442",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "extensions",
      heading: "Do VS Code extensions work in VS Code (OSS)?",
      blocks: [
        {
          text: [
            "Most of the popular ones do. It uses a catalog called Open VSX instead of Microsoft’s, and we found 36 of VS Code’s 50 most installed extensions there.",
          ],
        },
        {
          images: [
            {
              label: "Jupyter works",
              src: "/store-preview/guides/code-server-review/oss-notebook.webp",
              alt: "A notebook in VS Code (OSS) with two finished steps, one printing a total and one showing a bar chart",
              width: 2000,
              height: 1250,
            },
            {
              label: "Pylance isn’t there",
              src: "/store-preview/guides/code-server-review/oss-pylance.webp",
              alt: "A search for Pylance in VS Code (OSS) that says no extensions were found",
              width: 600,
              height: 420,
            },
          ],
        },
        {
          text: [
            "**Works well:** We installed Python and Jupyter and ran a notebook with a chart. GitLens, Prettier, ESLint, Claude Code and Codex are listed too.",
          ],
        },
        {
          text: [
            "**Falls short:** Pylance, Microsoft’s C# and C++ tools, Live Share and Remote SSH aren’t. There are stand-ins, such as BasedPyright for Python and clangd for C++, but they aren’t the same. One person chose VS Code partly for this. Search Open VSX for the extensions you can’t work without before you move.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Why it can’t use Microsoft’s catalog",
          href: "https://coder.com/docs/code-server/FAQ#why-cant-code-server-use-microsofts-extension-marketplace",
        },
        ", ",
        {
          text: "Search Open VSX",
          href: "https://open-vsx.org/",
        },
        ", ",
        {
          text: "Chose VS Code instead",
          href: "https://news.ycombinator.com/item?id=37402015",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "feel",
      heading: "Does VS Code (OSS) feel like the real thing?",
      blocks: [
        {
          text: [
            "Very nearly. Take merge conflicts: both apps put the two versions on top and the result below, with the same buttons.",
          ],
        },
        {
          images: [
            {
              label: "VS Code (OSS)",
              src: "/store-preview/guides/code-server-review/d-oss-three.webp",
              alt: "A merge conflict in VS Code (OSS), with the incoming and current versions side by side above the result",
              width: 1600,
              height: 1000,
            },
            {
              label: "VS Code",
              src: "/store-preview/guides/code-server-review/d-vs-merge.webp",
              alt: "A merge conflict in VS Code, laid out the same way, with the incoming and current versions above the result",
              width: 1600,
              height: 1000,
            },
          ],
        },
        {
          text: [
            "**Works well:** One person who keeps it in a browser tab says even the shortcuts work perfectly.",
          ],
        },
        {
          text: [
            "**Falls short:** Browsers keep some shortcuts for themselves, such as the one that closes a tab. Installing VS Code (OSS) as an app from Chrome gets around that. In other browsers you may have to pick new shortcuts for a few things.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Fixing keyboard shortcuts",
          href: "https://coder.com/docs/code-server/FAQ#how-do-i-make-my-keyboard-shortcuts-work",
        },
        ", ",
        {
          text: "Shortcuts work",
          href: "https://news.ycombinator.com/item?id=43183357",
        },
        ", ",
        {
          text: "VS Code’s merge editor",
          href: "https://code.visualstudio.com/docs/sourcecontrol/merge-conflicts",
        },
        ".",
      ],
    },
  ],
  compatibility: {
    heading: "Does your VS Code setup work in VS Code (OSS)?",
    body: "Mostly. Your project folders open as they are, because both apps edit the same ordinary files. You can copy your VS Code settings and shortcuts over, or point VS Code (OSS) at a copy of them. **Extensions are the part to check.** If one is missing from Open VSX, its maker may offer a download you can install by hand. Microsoft’s terms don’t allow that for the ones in its own catalog, so you’d need a replacement.",
    evidence: {
      label: "Reusing your VS Code settings",
      href: "https://coder.com/docs/code-server/FAQ#how-can-i-reuse-my-vs-code-configuration",
    },
  },
  takeaway:
    "**Switch to VS Code (OSS) if you want your whole workspace on one computer and a browser to reach it from**, or if you want VS Code’s editor with its source fully open. **Stay with VS Code if you always sit at the same computer**, or depend on Microsoft’s extensions for Python, C# or C++. If you only want to code from a tablet now and then, try VS Code’s free web version first. To decide, list the five extensions you use most and look for each one on Open VSX.",
  feedback:
    "The grades cover features, development and, where it’s graded, user feedback. Speed isn’t graded. Development is the share of the last 12 full months that brought a finished release. Compatibility doesn’t apply, because both apps edit the same ordinary files. Features come from each maker’s documentation and code, and our own test of VS Code (OSS) on a Mac in December 2026. We didn’t sign in to any AI tool in that test.",
  method: [
    [
      "A Claude model wrote this review, and Gemini and Muse models helped sort the user reviews. Their makers, Anthropic, Google and Meta, all make coding agents that compete with GitHub Copilot, one of the coding agents in VS Code.",
    ],
  ],
  original: "vs-code",
  studies: {},
  questions: [
    [
      "Is VS Code (OSS) the same as VS Code?",
      "**It’s the same editor with a different wrapper.** Microsoft publishes VS Code’s core as open source, then adds its own catalog, extensions and license to the version you download. VS Code (OSS) here is code-server, made by Coder from that same core.",
      "How the two differ",
      "https://coder.com/docs/code-server/FAQ#why-cant-code-server-use-microsofts-extension-marketplace",
    ],
    [
      "Is VS Code (OSS) free?",
      "**Yes,** and so is VS Code. If you’d rather rent a server than use your own computer, you pay whoever hosts it. One person paid $10 a month.",
      "The license",
      "https://github.com/coder/code-server/blob/main/LICENSE",
    ],
    [
      "Can it run on a small or old computer?",
      "**Often.** The makers suggest at least 1 GB of memory and two processor cores for the computer that runs it. The one you type on only needs a browser. One person is happy with it on a Raspberry Pi 3. Another found 2 GB too tight for TypeScript.",
      "What it needs",
      "https://coder.com/docs/code-server/requirements",
    ],
    [
      "Can I use Claude Code or Codex in it?",
      "**Both have extensions in its catalog.** We didn’t sign in to test them. GitHub Copilot is built in, but we didn’t sign in to that either. Try the one you use before you rely on it.",
      "Claude Code on Open VSX",
      "https://open-vsx.org/extension/Anthropic/claude-code",
    ],
    [
      "Does VS Code (OSS) run on Windows?",
      "**Yes, since September 2026.** The computer that hosts it can run Windows, macOS or Linux. The one you type on only needs a browser. The makers’ install page still says there’s no Windows version, so get it from the releases page.",
      "The first Windows release",
      "https://github.com/coder/code-server/releases/tag/v4.137.0",
    ],
    [
      "Can VS Code run in a browser too?",
      "**Yes.** Microsoft’s web version opens in any modern browser, but on its own it has no terminal or debugger. For those, connect it to a computer that’s running VS Code, with the same GitHub or Microsoft account on both ends. Another way is a command, **code serve-web**, that opens your own copy of VS Code in a browser.",
      "VS Code on the web",
      "https://code.visualstudio.com/docs/setup/vscode-web",
    ],
  ],
  reports: [
    {
      name: "VS Code (OSS)",
      love: "People like **coding from a tablet or any browser**, with the real work running on another computer. Several keep it on a server at home.",
      miss: "**VS Code’s full set of extensions.** A few also lose shortcuts to the browser or get disconnected on a tablet, and several point out that a server is only for one person.",
      quotes: [
        {
          text: "I use it a lot on my Boox tablet with a bluetooth keyboard and it works great.",
          source: "Hacker News, August 2023",
          href: "https://news.ycombinator.com/item?id=37278264",
        },
        {
          text: "If you offload the computer to the cloud, and don't need to do anything graphically intense, it makes daily driving an underpowered tablet very easy.",
          source: "Hacker News, August 2024",
          href: "https://news.ycombinator.com/item?id=41366672",
        },
        {
          text: "iOS Safari aggressively suspends tabs in the background.",
          source: "Hacker News, June 2023",
          href: "https://news.ycombinator.com/item?id=36533442",
        },
      ],
    },
    {
      name: "VS Code",
      love: "People like **the extensions**, the built-in AI assistant, and how easily it opens code on another computer.",
      miss: "**An editor that stays light.** Some find its AI features slow or unreliable, and some resent how hard it pushes Copilot.",
      quotes: [
        {
          text: "VSCode over SSH kinda rocks honestly. I use it with my server all the time.",
          source: "Hacker News, December 2025",
          href: "https://news.ycombinator.com/item?id=46431829",
        },
        {
          text: "I could instantly get set up with most languages by installing an extension",
          source: "Hacker News, April 2024",
          href: "https://news.ycombinator.com/item?id=40034438",
        },
        {
          text: "But the sole focus of every update is more and more slop. It's so much buggier and unstable.",
          source: "Bluesky, April 2026",
          href: "https://bsky.app/profile/squidz84.bsky.social/post/3mkiwfjfqgc2d",
        },
      ],
    },
  ],
};
