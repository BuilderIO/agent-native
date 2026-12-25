import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const cursorAlternatives: AlternativesGuide = {
  slug: "cursor",
  lead: "If you leave Cursor, can you keep your coding agent and the shortcuts you use every day? We compared Cursor, now called Grok Build, with two free, open-source editors, **VS Code (OSS)** and **Zed**.",
  overview:
    "**Cursor puts the agent first** and lets you drop into the code. **VS Code (OSS) feels closest to it**, because both grew out of VS Code. **Zed puts the code first** and lets you bring in an agent when you want one.",
  original: {
    intro:
      "**Cursor lets you switch between writing code and managing agents.** Its editor grew out of VS Code.",
    slides: [
      {
        src: "/store-preview/guides/cursor/c-cur-main.webp",
        alt: "Cursor with a list of agents, a chat and the changed files.",
        source: "https://cursor.com/changelog/3-0",
      },
      {
        src: "/store-preview/guides/cursor/c-cur-editor.webp",
        alt: "A code file open in Cursor.",
        source: "https://cursor.com/changelog/2-3",
      },
      {
        src: "/store-preview/guides/cursor/c-cur-changes.webp",
        alt: "Reviewing an agent’s changes in Cursor.",
        source: "https://cursor.com/blog/cursor-3",
      },
    ],
    review: {
      intro:
        "Cursor’s newer window **puts a chat with an agent in the middle**, your other agents on the left and what they changed on the right. To write the code yourself, switch to the editor, which looks a lot like VS Code.",
      good: [
        "**Tab guesses where you’re going.** One user describes it filling in names across files and adding Python imports with a tap of Tab. Some people who tried leaving missed it.",
        "**You can take back a bad AI edit.** Cursor’s documentation says it saves a point before each big change, so you can return to it and ask again.",
        "**You can import your VS Code setup.** One click brings over settings, shortcuts and extensions, replacing your current setup. Some Microsoft extensions aren’t available.",
      ],
      bad: [
        "**The monthly fee may be only part of the bill.** On new individual plans, using third-party models in Cursor’s agent costs extra and requires Premium ($30 a month) or higher.",
        "**Big projects can trip up the agent.** Some people build whole features with it. Others spend their time cleaning up after it.",
        "**The agents window takes some getting used to.** One developer considered leaving when Cursor moved away from the VS Code layout. The editor is still available alongside the agents window.",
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
          q: "Can I use Claude or GPT in Cursor’s agent on the Plus plan?",
          a: "No. On new individual plans, Cursor’s agent offers only Grok Build’s own models with Free and Plus. Third-party models start on the $30 monthly Premium plan and use prepaid credit at the provider’s API rates. Older Cursor plans keep their terms.",
          sources: [
            [
              "Cursor’s models and pricing",
              "https://docs.grok.com/build/agents-window/models-and-pricing",
            ],
            ["Grok Build pricing", "https://grok.com/pricing"],
          ],
        },
        {
          q: "Can I keep writing code while an agent works?",
          a: "Yes. Cursor’s guide describes a separate agents window. One developer keeps it open alongside the editor on the same project and switches between the two.",
          sources: [
            ["Cursor’s agents window", "https://cursor.com/blog/cursor-3"],
            [
              "Using both windows",
              "https://news.ycombinator.com/item?id=48224036",
            ],
            [
              "Missing the VS Code layout",
              "https://news.ycombinator.com/item?id=50752154",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    "code-server": {
      intro:
        "**VS Code (OSS) shares Cursor’s VS Code roots.** In the Agent-Native version, mods let you change the layout or move your tabs to the side.",
      review: {
        intro:
          "**The layout will feel familiar if you use Cursor.** The version in Apps & Mods runs code-server on your computer and opens inside Agent-Native. You can also host code-server yourself to work from another device.",
        good: [
          "**The extension catalog is familiar.** Cursor and code-server both use Open VSX, so look up your favorites there before you move.",
          "**You can bring your own AI account for suggestions.** The free Twinny extension accepts keys from Mistral, DeepSeek and OpenRouter. Those providers may charge for use.",
          "**You can work from a tablet if you host code-server yourself.** One developer used an iPad and keyboard on a long bus commute.",
        ],
        bad: [
          "**Remote access takes setup.** If you host code-server yourself, you need to keep that computer on and control who can connect.",
          "**Cursor’s own extensions stay behind.** Cursor supplies replacements for some Microsoft tools. Check your language tools in Open VSX before you switch.",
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
            q: "Does the Agent-Native version include Copilot?",
            a: "We couldn’t confirm whether the version Get installs includes Copilot. Check before switching if you rely on it.",
            sources: [
              [
                "The Agent-Native version",
                "https://www.agent-native.com/apps/store/code-server/",
              ],
            ],
          },
          {
            q: "Can I use my own key for code suggestions?",
            a: "The free Twinny extension lets you use a Mistral, DeepSeek or OpenRouter key for suggestions as you type. Your provider may charge for use.",
            sources: [
              [
                "Twinny’s supported providers",
                "https://docs.twinny.dev/providers/hosted-apis/",
              ],
            ],
          },
          {
            q: "How do I protect a server I host myself?",
            a: "Anyone who signs in can run commands on the host. The setup guide recommends keeping the server private and connecting over SSH, or using HTTPS with a password.",
            sources: [
              [
                "code-server’s setup guide",
                "https://coder.com/docs/code-server/guide",
              ],
            ],
          },
          {
            q: "Can I open the editor in its own desktop window?",
            a: "The version of VS Code (OSS) in Apps & Mods opens inside Agent-Native. VSCodium opens in its own window. Both are built from VS Code’s open core.",
            sources: [["VSCodium", "https://vscodium.com/"]],
          },
        ],
      },
    },
    zed: {
      intro:
        "**Zed is an open-source desktop editor** with live collaboration and a choice of coding agents.",
      slides: [
        {
          src: "/store-preview/guides/cursor/d-zed-main.webp",
          alt: "Zed with a project open.",
        },
        {
          src: "/store-preview/guides/cursor/c-zed-agent.webp",
          alt: "Zed with several agents, a chat and a code file.",
          source: "https://zed.dev/blog/parallel-agents",
        },
        {
          src: "/store-preview/guides/cursor/d-zed-git.webp",
          alt: "Reviewing changes in Zed.",
        },
        {
          src: "/store-preview/guides/cursor/d-zed-conflict.webp",
          alt: "A merge conflict in Zed.",
        },
      ],
      review: {
        intro:
          "Zed starts with your code, and **the agent stays in a side panel until you open it**. There are few buttons and almost everything has a shortcut. After Cursor, it can feel like someone turned the volume down.",
        good: [
          "**People praise how fast it feels.** One person who switched says it doesn’t lag or eat all their memory.",
          "**Your favorite agent can move in.** Zed’s documentation says Claude Code, Codex and even Cursor’s own agent run in its panel, and you sign in to each with your own account.",
          "**You can use it without any AI.** One setting hides all of it, and what’s left is a tidy code editor.",
        ],
        bad: [
          "**Cursor Tab stays in Cursor.** Zed suggests edits too, but one developer went back to Cursor for the way Tab picks up a change across files.",
          "**Zed doesn’t supply a cloud machine.** Its guide describes running agents on your computer or one you connect to. Cursor’s cloud agents keep working after you close your laptop. On new individual plans, they start at $30 a month with Premium.",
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
            a: "Zed lists its own unlimited predictions on the $10 Pro plan. On the free plan, you can connect another provider, such as GitHub Copilot, or use a local model.",
            sources: [
              ["Zed’s plans", "https://zed.dev/docs/account/plans-and-pricing"],
              ["Zed on suggestions", "https://zed.dev/docs/ai/edit-prediction"],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you bring your setup and extensions with you?",
    table: {
      takeaway:
        "Check extensions in Open VSX first, and keep the old editor until your tools match.",
      columns: ["Settings and shortcuts", "Extensions", "What to expect"],
      rows: [
        {
          app: "VS Code (OSS)",
          cells: [
            { status: "partial", text: "Set Cursor’s shortcuts again" },
            { status: "partial", text: "Open VSX catalog shared" },
            "Install your extensions again from Open VSX. Cursor’s own replacements for some Microsoft tools stay behind.",
          ],
        },
        {
          app: "Zed",
          cells: [
            { status: "partial", text: "Cursor shortcuts built in" },
            { status: "missing", text: "VS Code extensions don’t run" },
            "Zed’s catalog is its own, and extensions can’t add custom panels, so some VS Code extensions can’t be rebuilt for it at all.",
          ],
        },
      ],
      caption:
        "These editors work directly on your source files, so there’s no editor project to convert.",
    },
    body: "**Cursor Tab and cloud agents stay in Cursor.** Neither moves to the other editors.",
    evidence: {
      label: "Zed on shortcuts",
      href: "https://zed.dev/docs/key-bindings",
    },
  },
};
