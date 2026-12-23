import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const cursorAlternatives: AlternativesGuide = {
  slug: "cursor",
  lead: "Cursor made a lot of people comfortable letting AI edit their code. Now it has a new owner, a new name and prices that can climb, so it’s fair to ask what else is out there. We compared it with two free, open-source editors, **VS Code (OSS)** and **Zed**, to see what you’d gain and what you’d miss.",
  overview:
    "**Cursor puts the agent first** and lets you drop into the code. **VS Code (OSS) feels closest to it**, because both grew out of VS Code. **Zed puts the code first** and lets you bring in an agent when you want one.",
  original: {
    intro:
      "**A code editor built around AI**, now officially called Grok Build. It started from VS Code, so the layout and most of your extensions will feel familiar.",
    slides: [
      {
        src: "/store-preview/guides/cursor/c-cur-main.webp",
        alt: "Cursor with a list of agents, a chat and the changed files.",
        caption:
          "Your agents on the left, the chat in the middle, and what changed on the right.",
        source: "https://cursor.com/changelog/3-0",
      },
      {
        src: "/store-preview/guides/cursor/c-cur-editor.webp",
        alt: "A code file open in Cursor.",
        caption:
          "It’s still a full editor when you want to type the code yourself.",
        source: "https://cursor.com/changelog/2-3",
      },
      {
        src: "/store-preview/guides/cursor/c-cur-changes.webp",
        alt: "Reviewing an agent’s changes in Cursor.",
        caption: "Check each file an agent touched, then keep or undo it.",
        source: "https://cursor.com/blog/cursor-3",
      },
    ],
    review: {
      intro:
        "Cursor’s newer window **puts a chat with an agent in the middle**, your other agents on the left and what they changed on the right. Want to write the code yourself? Switch to the editor, which looks a lot like VS Code.",
      good: [
        "**Tab guesses where you’re going.** One user describes it carrying a change from one file into the next, with the right imports. Some people who tried leaving missed it.",
        "**You can take back a bad AI edit.** Cursor’s documentation says it saves a point before each big change, so you can return to it and ask again.",
        "**You can bring your VS Code setup.** Its documentation describes a one-click import for extensions, settings and shortcuts. A few of Microsoft’s own extensions won’t make the trip.",
      ],
      bad: [
        "**The bill is hard to predict.** Models from other companies are charged by use, and you need the $30 plan to use them. Some heavy users say theirs got out of hand.",
        "**Big projects can trip up the agent.** Some people build whole features with it. Others spend their time cleaning up after it.",
        "**It takes over shortcuts you know.** A couple of its users complain about this, including one who lost the shortcut for clearing the terminal.",
      ],
      quotes: [
        {
          kind: "good",
          text: "I tried Zed for a few days and loved it, but had to switch back to Cursor because I've become dependent on Cursor Tab.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47959294",
        },
        {
          kind: "good",
          text: "… especially the inline autocomplete is like reading my mind and making the work MUCH faster.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43961650",
        },
        {
          kind: "bad",
          text: "I've been using Cursor for a year and struggle to get the agent to make competent changes in a medium sized code base.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44068819",
        },
      ],
      link: ["Visit Cursor", "https://cursor.com/"],
      questions: [
        {
          q: "Why is Cursor called Grok Build now?",
          a: "SpaceX bought Cursor in August 2026, and Cursor became Grok Build on November 30. Its makers say the core app works as it did before. We call it Cursor here because that’s the name most people know.",
          sources: [
            [
              "The makers’ announcement",
              "https://grok.com/news/cursor-is-now-grok-build",
            ],
          ],
        },
        {
          q: "Can I use Claude or GPT models on the $8 plan?",
          a: "No. Free and Plus only include Cursor’s own models. Models from other companies start with the $30 plan, and you pay for what you use on top of it.",
          sources: [
            [
              "Cursor’s models and pricing",
              "https://docs.grok.com/build/agents-window/models-and-pricing",
            ],
          ],
        },
        {
          q: "Does Cursor train on my code?",
          a: "Not if you turn on Privacy Mode in its settings. With it off, Cursor says it may store your code and prompts and use them to train its models.",
          sources: [
            ["Cursor on how it uses your data", "https://cursor.com/data-use"],
          ],
        },
      ],
    },
  },
  apps: {
    "code-server": {
      intro:
        "**VS Code, completely open source, and yours to change.** Cursor started from the same code, so you’ll know your way around. This version, a project called code-server, runs in a browser.",
      slides: [
        {
          src: "/store-preview/guides/cursor/d-oss-main.webp",
          alt: "VS Code (OSS) with a project open.",
          caption:
            "The layout Cursor grew out of, with the file tree on the left.",
        },
        {
          src: "/store-preview/guides/cursor/d-oss-git.webp",
          alt: "Reviewing changes in VS Code (OSS).",
          caption: "Old and new code side by side, before you commit.",
        },
        {
          src: "/store-preview/guides/cursor/d-oss-three.webp",
          alt: "Resolving a merge conflict in VS Code (OSS).",
          caption: "Both versions on top, the result underneath.",
        },
        {
          src: "/store-preview/guides/cursor/d-oss-term.webp",
          alt: "Terminal in VS Code (OSS).",
          caption: "The terminal runs on the machine that hosts it.",
        },
      ],
      review: {
        intro:
          "This is VS Code in a browser tab, and Cursor grew out of VS Code, **so the layout will feel familiar**. You run it on a computer you control, open its address and sign in with a password. The AI is Copilot, in a panel beside your code.",
        good: [
          "**You can reinstall most of your extensions.** It uses the same catalog as Cursor.",
          "**You can bring your own AI.** The documentation says you can use Copilot, add your own API key for free, or install the Claude Code or Codex extension and sign in with an account you already have.",
          "**Your laptop can be the weak one.** The heavy work happens on the computer that hosts it, so people code from old laptops and small tablets.",
        ],
        bad: [
          "**You’re the one who looks after it.** Something has to stay switched on, and you have to keep strangers out. Cursor asks for none of that.",
          "**It’s made for one person.** There are no separate accounts for a team. Its makers suggest a virtual machine for each person instead.",
          "**iPads can be fussy.** Safari may pause the tab when you switch apps, and then you lose your connection.",
        ],
        quotes: [
          {
            kind: "good",
            text: "If you offload the computer to the cloud, and don't need to do anything graphically intense, it makes daily driving an underpowered tablet very easy.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41366672",
          },
          {
            kind: "good",
            text: "I use it a lot on my Boox tablet with a bluetooth keyboard and it works great.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=37278264",
          },
          {
            kind: "bad",
            text: "So when you switch from editor to webpage, it will often suspend your editor, forcing it to refresh when you flip back to it and you lose the ssh connection, debugger, or whatever else you have running.",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=36533442",
          },
        ],
        questions: [
          {
            q: "Is Copilot free?",
            a: "To start with. The free plan has a monthly limit. Pro is $10 a month and adds unlimited suggestions and agents that run in the cloud.",
            sources: [
              ["Copilot’s plans", "https://github.com/features/copilot/plans"],
            ],
          },
          {
            q: "Do I need a GitHub account?",
            a: "For Copilot, yes, unless you only use your own API key in its chat. The Claude Code and Codex extensions use their own accounts. If you only want to edit code, you don’t need any account.",
            sources: [
              [
                "VS Code on using other AI providers",
                "https://code.visualstudio.com/docs/agent-customization/model-providers",
              ],
              [
                "Claude Code extension",
                "https://open-vsx.org/extension/Anthropic/claude-code",
              ],
              [
                "Codex extension",
                "https://open-vsx.org/extension/openai/chatgpt",
              ],
            ],
          },
          {
            q: "Is it safe to put on the internet?",
            a: "Only behind a password and an encrypted connection. Anyone who gets in has your terminal, and so your whole computer. One safe setup is to keep it private and reach it over SSH.",
            sources: [
              [
                "code-server’s setup guide",
                "https://coder.com/docs/code-server/guide",
              ],
            ],
          },
          {
            q: "Is there a desktop version?",
            a: "Not from this project. VSCodium is a separate desktop app built from the same open core.",
            sources: [["VSCodium", "https://vscodium.com/"]],
          },
        ],
      },
    },
    zed: {
      intro:
        "**Written from scratch in Rust to feel instant**, with coding agents and live collaboration built in.",
      slides: [
        {
          src: "/store-preview/guides/cursor/d-zed-main.webp",
          alt: "Zed with a project open.",
          caption: "Mostly just your code, with the file tree on the right.",
        },
        {
          src: "/store-preview/guides/cursor/c-zed-agent.webp",
          alt: "Zed with several agents, a chat and a code file.",
          caption: "Zed can run several agents too, each in its own thread.",
          source: "https://zed.dev/blog/parallel-agents",
        },
        {
          src: "/store-preview/guides/cursor/d-zed-git.webp",
          alt: "Reviewing changes in Zed.",
          caption: "Review and commit without leaving the editor.",
        },
        {
          src: "/store-preview/guides/cursor/d-zed-conflict.webp",
          alt: "A merge conflict in Zed.",
          caption: "Pick a side, or keep both, right in the file.",
        },
      ],
      review: {
        intro:
          "Zed starts with your code, and **the agent stays in a side panel until you open it**. There are few buttons and almost everything has a shortcut. After Cursor, it can feel like someone turned the volume down.",
        good: [
          "**People praise how fast it feels.** One person who switched says it doesn’t lag or eat all their memory. Our own small test doesn’t settle it. Cursor reached the end of a long file first, and we didn’t time any other kind of work.",
          "**Your favorite agent can move in.** Zed’s documentation says Claude Code, Codex and even Cursor’s own agent run in its panel, and you sign in to each with your own account.",
          "**You can use it without any AI.** One setting hides all of it, and what’s left is a tidy code editor.",
        ],
        bad: [
          "**You’ll probably miss Tab.** Zed suggests edits too, but several people who tried both prefer Cursor’s, and one went back for it.",
          "**Agents stop when your computer does.** Zed can’t hand one to the cloud, so a long job needs a machine that stays awake.",
          "**VS Code extensions don’t run here.** Zed’s own can’t add a custom panel, so some of them can’t be rebuilt for it at all.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "… the way the agent and editor are integrated still feels a bit lacking, and tab completion is the big one for me.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48190863",
          },
          {
            kind: "good",
            text: "I switched to Zed about three months ago, and honestly, I’m loving it. It just works, it doesn’t lag, and it doesn’t eat all my RAM.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47952818",
          },
          {
            kind: "good",
            text: 'I switched from VSCode to Zed and clicked the "disable AI" button so gd fast. Bliss.',
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=46499642",
          },
        ],
        questions: [
          {
            q: "Can I keep my Cursor shortcuts?",
            a: "Yes. Zed has a built-in set of Cursor shortcuts. Open the Command Palette, run “zed: toggle base keymap selector” and choose Cursor.",
            sources: [
              ["Zed on shortcuts", "https://zed.dev/docs/key-bindings"],
            ],
          },
          {
            q: "Can I use my ChatGPT or Claude plan in Zed?",
            a: "Yes, in different ways. ChatGPT Plus and Pro work with Zed’s own agent. For a Claude plan, run Claude Code inside Zed and sign in there.",
            sources: [
              [
                "Zed on using a plan you have",
                "https://zed.dev/docs/ai/use-an-existing-subscription",
              ],
              [
                "Zed on outside agents",
                "https://zed.dev/docs/ai/external-agents",
              ],
            ],
          },
          {
            q: "Are Zed’s suggestions free?",
            a: "Not from Zed’s own model. That needs Zed Pro at $10 a month. On the free plan you can connect another provider, such as GitHub Copilot, or a local model.",
            sources: [
              ["Zed’s plans", "https://zed.dev/docs/ai/plans-and-usage"],
              ["Zed on suggestions", "https://zed.dev/docs/ai/edit-prediction"],
            ],
          },
        ],
      },
    },
  },
};
