import { clipSlide, zedEdit } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const cursorAlternatives: AlternativesGuide = {
  slug: "cursor",
  lead: "**What if you regret an edit you already accepted?** Cursor saves checkpoints before big changes.",
  quickTake:
    "**Cursor** if Tab, editable plans, or checkpoints matter daily. **Zed** first if you mainly bring Claude Code or Codex. **VS Code (OSS)** if the familiar layout and your Open VSX extensions fit.",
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
        "**Cursor’s Tab suggestions are the hardest thing to replace**, and the main drawback is a bill that can grow past the monthly fee.",
      good: [
        "**Tab guesses where you’re going.** One user describes it filling in names across files and adding Python imports with a tap of Tab. Some people who tried leaving missed it.",
        "**You can take back a bad AI edit.** Cursor says it saves a point before each big change, so you can return to it and ask again.",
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
          emphasis: "I've become dependent on Cursor Tab",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47959294",
        },
        {
          kind: "good",
          text: "… especially the inline autocomplete is like reading my mind and making the work MUCH faster.",
          emphasis: "inline autocomplete is like reading my mind",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=43961650",
        },
        {
          kind: "bad",
          text: "I've been using Cursor for a year and struggle to get the agent to make competent changes in a medium sized code base.",
          emphasis: "struggle to get the agent to make competent changes",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44068819",
        },
      ],
      link: ["Visit Cursor", "https://cursor.com/"],
      questions: [
        {
          q: "What changed when Cursor became Grok Build?",
          a: "**Not much, Cursor’s makers say.** The core app works as it did before the rename. We call it Cursor here because that’s the name most people know.",
          sources: [
            [
              "The makers’ announcement",
              "https://grok.com/news/cursor-is-now-grok-build",
            ],
          ],
        },
        {
          q: "What does Cursor really cost?",
          a: "**More than the plan price if you want other companies’ models.** On new individual plans, Free and Plus give Cursor’s agent only Grok Build’s own models. Claude, GPT and other third-party models start on the $30 monthly Premium plan and draw on prepaid credit at the provider’s API rates. Older Cursor plans keep their terms.",
          sources: [
            [
              "Cursor’s models and pricing",
              "https://docs.grok.com/build/agents-window/models-and-pricing",
            ],
            ["Grok Build pricing", "https://grok.com/pricing"],
          ],
        },
        {
          q: "How well do the editor and the agents fit together?",
          a: "**Well, if you’re happy with two windows.** Cursor has a separate agents window, and one developer keeps it open beside the editor on the same project, switching between the two. If you mostly write the code yourself, the editor still looks a lot like VS Code.",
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
          "**VS Code (OSS) is the easiest move for your hands and your extensions**, but plan to add your own AI tools rather than expect Cursor’s.",
        good: [
          "**The extension catalog is familiar.** Cursor and code-server both use Open VSX, and an extension listed there may still not work in VS Code (OSS).",
          "**You can bring your own AI account for suggestions** through the free Twinny extension.",
          "**You can work from a tablet if you host code-server yourself.** One developer used an iPad and keyboard on a long bus commute.",
        ],
        bad: [
          "**Remote access takes setup.** If you host code-server yourself, you need to keep that computer on and control who can connect.",
          "**Cursor’s own extensions stay behind.** Cursor supplies replacements for some Microsoft tools, and those won’t come with you.",
          "**iPads can be fussy.** Safari may pause the tab when you switch apps, and then you lose your connection.",
        ],
        quotes: [
          {
            kind: "good",
            text: "If you offload the computer to the cloud, and don't need to do anything graphically intense, it makes daily driving an underpowered tablet very easy.",
            emphasis: "makes daily driving an underpowered tablet very easy",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41366672",
          },
          {
            kind: "good",
            text: "I use it a lot on my Boox tablet with a bluetooth keyboard and it works great.",
            emphasis: "use it a lot on my Boox tablet",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=37278264",
          },
          {
            kind: "bad",
            text: "So when you switch from editor to webpage, it will often suspend your editor, forcing it to refresh when you flip back to it and you lose the ssh connection, debugger, or whatever else you have running.",
            emphasis: "you lose the ssh connection, debugger",
            source: "Hacker News, 2023",
            url: "https://news.ycombinator.com/item?id=36533442",
          },
        ],
        questions: [
          {
            q: "What AI help do you get in VS Code (OSS)?",
            a: "**GitHub Copilot is built in.** In the version based on code-server 4.150.0, we opened Copilot 0.78.0 and reached GitHub sign-in. We didn’t test suggestions or agent mode after sign-in. The free Twinny extension takes a Mistral, DeepSeek or OpenRouter key for suggestions as you type, though those providers may charge for use.",
            sources: [
              [
                "The Agent-Native version",
                "https://www.agent-native.com/apps/store/code-server/",
              ],
              [
                "Twinny’s supported providers",
                "https://docs.twinny.dev/providers/hosted-apis/",
              ],
            ],
          },
          {
            q: "Is hosting it yourself worth the effort?",
            a: "**It is if you want to code from a tablet or any browser while the work runs on another machine.** The catch is security, because anyone who signs in can run commands on the host. Keep the server private and connect over SSH, or use HTTPS with a password.",
            sources: [
              [
                "code-server’s setup guide",
                "https://coder.com/docs/code-server/guide",
              ],
            ],
          },
          {
            q: "Can it run as an ordinary desktop app?",
            a: "**Not the version in Apps & Mods, which opens inside Agent-Native.** If you want VS Code’s open core in its own window, VSCodium does that.",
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
        clipSlide(zedEdit),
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
          "**Zed is the better pick if you already pay for Claude Code or Codex and want a fast editor around it**, but if you rely on Cursor’s Tab, you may miss it.",
        good: [
          "**People praise how fast it feels.** One person who switched says it doesn’t lag or eat all their memory.",
          "**Your favorite agent can move in.** Zed says Claude Code, Codex and even Cursor’s own agent run in its panel, and you sign in to each with your own account.",
          "**You can use it without any AI.** One setting hides all of it, and what’s left is a tidy code editor.",
        ],
        bad: [
          "**Cursor Tab stays in Cursor.** Zed suggests edits too, but one developer went back to Cursor for the way Tab picks up a change across files.",
          "**Zed doesn’t supply a cloud machine.** Zed says you can run agents on your computer or one you connect to. Cursor’s cloud agents keep working after you close your laptop. On new individual plans, they start at $30 a month with Premium.",
          "**Extensions that add a panel have no place in Zed.** Its own extensions can’t add one, so a database browser or live preview won’t come across.",
        ],
        quotes: [
          {
            kind: "bad",
            text: "… the way the agent and editor are integrated still feels a bit lacking, and tab completion is the big one for me.",
            emphasis: "still feels a bit lacking",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=48190863",
          },
          {
            kind: "good",
            text: "I switched to Zed about three months ago, and honestly, I’m loving it. It just works, it doesn’t lag, and it doesn’t eat all my RAM.",
            emphasis: "It just works, it doesn’t lag",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47952818",
          },
          {
            kind: "good",
            text: 'I switched from VSCode to Zed and clicked the "disable AI" button so gd fast. Bliss.',
            emphasis: "so gd fast. Bliss.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=46499642",
          },
        ],
        questions: [
          {
            q: "How hard is it to move from Cursor to Zed?",
            a: "**Your habits move more easily than your setup.** Zed has a built-in set of Cursor shortcuts: open the Command Palette, run “zed: toggle base keymap selector” and choose Cursor. Your VS Code extensions won’t come along, so rebuild what you can from Zed’s own catalog of languages and themes.",
            sources: [
              ["Zed on shortcuts", "https://zed.dev/docs/key-bindings"],
            ],
          },
          {
            q: "Can you use the AI plan you already pay for?",
            a: "**Yes, and that’s one of the best reasons to try Zed.** ChatGPT Plus and Pro work with Zed’s own agent. For a Claude plan, run Claude Code inside Zed and sign in there.",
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
            q: "Can Zed’s suggestions replace Cursor Tab?",
            a: "**Several people who tried both say no.** Zed lists its own unlimited predictions on the $10 Pro plan, and on the free plan you can connect another provider, such as GitHub Copilot, or use a local model.",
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
        "**Open VSX does not list every Microsoft extension.** Pylance, Live Share and Microsoft’s C# and C++ tools are missing there.",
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
            "Zed’s catalog is its own, and extensions can’t add custom panels, so **some VS Code extensions can’t be rebuilt for it at all**.",
          ],
        },
      ],
      caption:
        "These editors work directly on your source files, so there’s no editor project to convert.",
    },
    body: "**Moving to Microsoft’s VS Code?** Export your Cursor profile to a local file. In VS Code, open Profiles, choose Import Profile and switch to the new profile. On our Mac, the theme, settings and both custom shortcuts came across. Two of three extensions arrived. Cursor’s Remote Containers disappeared without a warning, so we installed Microsoft’s Dev Containers separately.\n\nWe tested that move in Microsoft’s VS Code 1.151.1. The VS Code (OSS) edition in Agent-Native uses Open VSX. Check that catalog for the extensions you need. Cursor Tab and cloud agents stay in Cursor.",
    evidence: {
      label: "Zed on shortcuts",
      href: "https://zed.dev/docs/key-bindings",
    },
  },
};
