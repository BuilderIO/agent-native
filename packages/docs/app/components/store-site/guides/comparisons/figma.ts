import { figmaTrial, figmaViewingTrial } from "../figma-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const figcraft =
  "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/";
const openpencil = "https://openpencil.dev/";
const help = "https://help.figma.com/hc/en-us/articles/";
const pricing = "https://www.figma.com/pricing/";
const design = "https://www.agent-native.com/docs/template-design-features";
const compat = openpencil + "reference/figma-compatibility";

export const figma: GuideData = {
  slug: "figma",
  trial: figmaTrial,
  additionalTrials: [
    figmaViewingTrial,
    {
      platform: "mac",
      metric: "Opening a large design on a Mac",
      scope: "Not graded · Three rounds on one Mac · December 26, 2026",
      summary:
        "**Not graded.** FigCraft opened a large design much sooner than Agent-Native Design or OpenPencil.",
      method:
        "December 26, 2026 · We used FigCraft 0.20.0 and Agent-Native Design in Chrome 159 and the OpenPencil 0.18.0 Mac app on one Mac mini with an M4 chip, opening a design with 9,704 layers and 36 pictures. Each clock ran from handing over the file until all 70 visible objects had appeared, and we used the middle of three times. It used our older rule for when to stop the clock. FigCraft’s pictures while opening were up to 0.84 seconds apart.",
      source:
        "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/figcraft-openpencil/README.md",
      images: [],
      runs: [
        {
          app: "FigCraft",
          tasks: [
            {
              task: "Open a design with 9,704 layers (not graded)",
              ms: [1599.2, 1581.8, 1614.2],
              rounds: [1, 2, 3],
            },
          ],
        },
        {
          app: "OpenPencil",
          tasks: [
            {
              task: "Open a design with 9,704 layers (not graded)",
              ms: [12869.7, 12615.9, 12695.6],
              rounds: [1, 2, 3],
            },
          ],
        },
        {
          app: "Agent-Native Design",
          tasks: [
            {
              task: "Open a design with 9,704 layers (not graded)",
              ms: [8609.2, 8480.3, 8652.6],
              rounds: [1, 2, 3],
            },
          ],
        },
      ],
    },
  ],
  grid: {
    apps: ["Figma", "FigCraft", "OpenPencil", "Agent-Native Design"],
    rows: [
      {
        id: "open-figma",
        name: "Open Figma files",
        values: ["verified", "partial", "partial", "partial"],
        note: "FigCraft and OpenPencil open local Figma files, though parts of a design can change on import. Agent-Native Design turns a Figma file into web pages, so some effects are approximated.",
        sources: [
          help + "8403626871063-Save-a-local-copy-of-files",
          figcraft + "docs/file-format-parity.md",
          openpencil + "reference/file-format",
          design,
        ],
      },
      {
        id: "shape-tools",
        name: "Shape tools",
        values: ["verified", "verified", "verified", "verified"],
        note: "All four draw rectangles, ellipses, lines and custom shapes.",
        sources: [
          help + "360040450133-Shape-tools",
          figcraft + "docs/parity-checklist.md",
          compat,
          design,
        ],
      },
      {
        id: "components",
        name: "Reusable components",
        values: ["verified", "verified", "verified", "partial"],
        note: "Change the main button and its copies follow in Figma, FigCraft and OpenPencil. In Agent-Native Design, changing the original’s color updates linked copies unless they have their own color. This works directly only for designs kept inside the app. We saw it in the app’s public code and tests, and haven’t tried it.",
        sources: [
          help + "39723547036055-Components-collection-Library-fundamentals",
          figcraft + "docs/components-parity.md",
          compat,
          "https://github.com/BuilderIO/agent-native/blob/e91f87ea63f80ca6782bb3844cd649f5767bd25a/templates/design/actions/apply-visual-edit.linked-components.test.ts#L206-L231",
        ],
      },
      {
        id: "auto-layout",
        name: "Auto layout",
        values: ["verified", "verified", "verified", "verified"],
        note: "All four can resize and space a design as its contents change.",
        sources: [
          help + "360040451373-Guide-to-auto-layout-in-Figma",
          figcraft + "docs/auto-layout-parity.md",
          compat,
          design,
        ],
      },
      {
        id: "live-editing",
        name: "Editing together live",
        values: ["verified", "missing", "missing", "verified"],
        note: "FigCraft calls its live sessions a preview. People join with a code and no account. In OpenPencil’s own version, guests can edit from a link without an account while someone with the file is online. The Agent-Native versions of FigCraft and OpenPencil don’t support live sessions. FigCraft has a Share button, but it can’t reach the server a session needs. Agent-Native Design’s release notes say edits from other people show up in an open design. We haven’t tried a live session in any of the free apps.",
        sources: [
          help + "360040531773-Share-files-and-prototypes",
          figcraft + "README.md",
          openpencil + "user-guide/collaboration",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/design/CHANGELOG.md",
        ],
      },
      {
        id: "comments",
        name: "Comments on a design",
        values: ["verified", "verified", "verified", "verified"],
        note: "All four let you pin a comment to the spot you mean.",
        sources: [
          pricing,
          figcraft + "docs/collaboration-parity.md",
          compat,
          design,
        ],
      },
      {
        id: "prototypes",
        name: "Clickable prototypes",
        values: ["verified", "verified", "missing", "verified"],
        note: "In FigCraft you can link screens and play a prototype. OpenPencil can’t link one screen to another yet, though a single component, such as a switch, can respond. In Agent-Native Design, links can take you from one screen to another in the interactive preview.",
        sources: [
          help + "360040531773-Share-files-and-prototypes",
          figcraft + "docs/prototyping-parity.md",
          compat,
          "https://github.com/BuilderIO/agent-native/blob/main/templates/design/CHANGELOG.md",
        ],
      },
      {
        id: "libraries",
        name: "Shared libraries",
        values: ["verified", "missing", "partial", "missing"],
        note: "A shared library lets every file use the same buttons and styles. FigCraft’s public web app let us publish a library, but its server required a key for team use. We couldn’t verify reuse in a second file. In Agent-Native, FigCraft can’t connect to that server and OpenPencil keeps libraries on your computer. Agent-Native Design has no library to share parts between designs.",
        sources: [
          help + "360025508373-Publish-a-library",
          figcraft + "docs/collaboration-parity.md",
          openpencil + "user-guide/component-libraries",
          design,
        ],
      },
      {
        id: "version-history",
        name: "Version history",
        values: ["verified", "verified", "missing", "verified"],
        tested: [2],
        note: "FigCraft keeps named versions inside its own files. We found no version history for local files in the OpenPencil that Agent-Native installs. Its cloud service offers a preview of version history. Agent-Native Design saves snapshots you can look at and restore.",
        sources: [
          help + "360038006754-View-a-file-s-version-history",
          figcraft + "docs/collaboration-parity.md",
          compat,
          design,
        ],
      },
      {
        id: "handoff",
        name: "Developer handoff",
        values: ["verified", "partial", "partial", "partial"],
        note: "Anyone can check sizes and copy code in Figma for free, and full Dev Mode needs a Dev or Full seat. FigCraft has measurements, notes and code, but not every Dev Mode tool. OpenPencil offers HTML, React and Vue as code options. It lacks a full inspect view.\n\nOpenPencil’s local MCP server needs its desktop app or a development setup. It doesn’t run in the version you install here.\n\nAgent-Native Design shows sizes, styles and HTML for whatever you select.",
        sources: [
          help + "15023124644247-Guide-to-Dev-Mode-in-Figma",
          figcraft + "docs/dev-mode-parity.md",
          compat,
          design,
        ],
      },
      {
        id: "save-figma",
        name: "Save Figma files",
        values: ["verified", "partial", "partial", "missing"],
        note: "In FigCraft’s web app, exporting one large UI kit as an experimental .fig stripped out all three images and left some controls empty. Figma opened a hiking app example made in FigCraft with its photos and linked components, but a developer annotation was missing. Its own .figcraft format kept the images and some components. Complex designs can change in OpenPencil. Agent-Native Design can export editable shapes to Figma via SVG, but it can’t save a .fig file.",
        sources: [
          help + "8403626871063-Save-a-local-copy-of-files",
          figcraft + "docs/file-format-parity.md",
          openpencil + "reference/file-format",
          design,
        ],
      },
      {
        id: "plugins",
        name: "Plugins",
        values: ["verified", "partial", "partial", "partial"],
        note: "Figma’s plugins don’t run in any of the free apps. FigCraft has a small plugin system of its own. OpenPencil has no plugin panel, but it can run scripts written for Figma’s plugin tools.",
        sources: [
          help + "360042532714-Use-plugins-in-files",
          figcraft + "docs/gaps.md",
          openpencil + "overview/comparison/figma",
          "https://www.agent-native.com/docs/template-design-agent",
        ],
      },
      {
        id: "ai",
        name: "Built-in AI assistant",
        values: ["verified", "missing", "verified", "verified"],
        note: "Figma’s AI has a credit limit, and so does the AI included with Agent-Native Design. FigCraft’s desktop app has an Agent tab, but its browser version and Agent-Native version don’t. OpenPencil has an AI chat, and its cloud plans include AI credits. We haven’t tried these assistants. Agent-Native Design’s agent works in the same window.",
        sources: [
          pricing,
          figcraft + "docs/harness.md",
          openpencil + "overview/comparison/figma",
          design,
        ],
      },
      {
        id: "own-ai",
        name: "Use your own AI account",
        values: ["partial", "missing", "verified", "verified"],
        note: "You can connect an outside AI agent to edit Figma designs. We couldn’t confirm that you can use your own account with Figma’s built-in AI. FigCraft’s desktop app connects to an AI account you already pay for. The web edition has no assistant behind its Agent settings, and connecting an account is untested. OpenPencil works with your own AI account too. Agent-Native Design’s release notes say you can use your own AI key, and you can also reach it from Claude, ChatGPT or Codex.",
        sources: [
          "https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/",
          figcraft + "docs/harness.md",
          openpencil + "user-guide/models-and-providers",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/design/CHANGELOG.md",
        ],
      },
      {
        id: "own-files",
        name: "Working files on your own computer",
        values: ["partial", "verified", "verified", "partial"],
        note: "Figma keeps your files on its servers. You can save a copy, without its comments or version history, and a file’s owner can stop viewers from copying it. FigCraft and OpenPencil keep ordinary files on your computer. Agent-Native Design keeps designs on a server, ours or one you run, and you can download them as web pages.",
        sources: [
          help + "8403626871063-Save-a-local-copy-of-files",
          figcraft + "README.md",
          openpencil + "overview/comparison/figma",
          design,
        ],
      },
    ],
  },
  gridIntro:
    "Figma pulls ahead when a team **shares a library or relies on plugins**. All four apps support shapes, comments and auto layout, which resizes a design as its contents change.\n\nFor prototypes, FigCraft lets you link screens and play through a design. OpenPencil can’t link screens yet.",
  feedback: [
    {
      name: "Figma",
      love: "**Editing designs together.**",
      miss: "**Simpler menus** that make everyday tools easier to find.",
      quotes: [
        {
          text: "…Figma's collaborative features have been invaluable and so we use it for everything.",
          emphasis: "collaborative features have been invaluable",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44742325",
        },
        {
          text: "Simple tasks now require navigating through multiple menus, and the learning curve for new users is steep…",
          emphasis: "learning curve for new users is steep",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46918579",
        },
      ],
    },
    {
      name: "FigCraft",
      love: "**Doing everyday design work** without switching back to Figma.",
      miss: "**Editable layers** when pasting designs into Figma.",
      quotes: [
        {
          text: "Ive been using Figcraft for a couple months now and its largely replaced Figma.",
          emphasis: "largely replaced Figma",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/realtechtalk.bsky.social/post/3n54pjqdaz22w",
        },
        {
          text: "…the paste arrives as flattened vector shapes with clip paths. Text, frames, auto layout, styles and components are lost.",
          emphasis: "styles and components are lost",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/figcraft/issues/1917",
        },
      ],
    },
    {
      name: "OpenPencil",
      love: "**An alternative to Figma** for everyday design work.",
      miss: "**Smoother drawing.** Sketching can lag.",
      quotes: [
        {
          text: "I've been using OpenPencil as a drop-in replacement for Figma and it works fine for my needs.",
          emphasis: "it works fine for my needs",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49926018",
        },
        {
          text: "I tried openpencil, it feels very laggy and overall distracting for the purpose I have in mind.",
          emphasis: "very laggy and overall distracting",
          source: "Open Source Design forum, 2026",
          href: "https://discourse.opensourcedesign.net/t/a-small-tool-for-sketching-uis-wip-concept/3916/27",
        },
      ],
    },
  ],
  links: [
    {
      label: "OpenPencil’s local MCP server",
      href: "https://github.com/open-pencil/open-pencil/blob/c67206c77864d0c4cf45d5852e217cc20943f676/src/app/automation/mcp/runtime.ts",
    },
    {
      label: "Penpot’s import and export documentation",
      href: "https://help.penpot.app/user-guide/import-export/",
    },
  ],
  questions: [
    [
      "What’s the best free alternative to Figma?",
      "**FigCraft, if you’re starting something new on your own.** It feels the most like Figma, plays prototypes and lets you customize the editor UI with Claude or mods in Agent-Native. Choose OpenPencil if people send you Figma files and expect one back. Try Agent-Native Design, which we make, if you’d rather describe a screen than draw it.",
      "Get FigCraft",
      "/apps/store/figcraft/",
    ],
    [
      "Can I customize FigCraft with Claude?",
      "**Yes.** In Agent-Native, open Make a mod and ask Claude to change FigCraft’s toolbar or panels. Claude can edit the source directly. Try Classic UI to dock tools across the top like classic Figma, or Stress test text to catch clipped translations. To tag @Claude in design comments instead, use OpenDesign.",
      "See Classic UI for FigCraft",
      "#editor-mods",
    ],
    [
      "Can I open my Figma files without a Figma account?",
      "**Yes, once you have the file.** In Figma, choose File, then Save local copy. FigCraft and OpenPencil can open that copy with no account. It won’t include comments or version history, and a file’s owner can stop viewers from copying it.",
      "How to save a copy from Figma",
      "https://help.figma.com/hc/en-us/articles/8403626871063-Save-a-local-copy-of-files",
    ],
    [
      "Will my Figma components still work?",
      "**Check your components in Figma.** More designs looked right back in Figma after a text edit in OpenPencil than in FigCraft, but parts of a component can still change. FigCraft also dropped comments and pattern fills. Agent-Native Design kept the heading text in every file we tried, but we didn’t check the layouts. It skipped one complex screen and warns when it leaves out layers outside a frame.",
      "OpenPencil’s note on Figma files",
      "https://openpencil.dev/reference/file-format",
    ],
    [
      "Can a client click through my prototype?",
      "**Figma gives clients a link** that stays up to date. FigCraft exports a file they can click through offline, with instant transitions. In 0.21.0 they can scroll a whole tall screen, but they can’t open overlays or scroll just part of a screen. Agent-Native Design supports links between screens during a presentation, which we haven’t tested. OpenPencil can’t link screens yet.",
      "What FigCraft prototypes can do",
      "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/docs/prototyping-parity.md",
    ],
    [
      "Which computers do they run on?",
      "FigCraft and OpenPencil have desktop apps for Mac, Windows and Linux, and both also run in a browser. Figma has desktop apps for Mac and Windows, and works in a browser everywhere else. Agent-Native Design runs in a browser and in our own desktop app.",
      "Download OpenPencil",
      "https://github.com/open-pencil/open-pencil/releases",
    ],
    [
      "Why isn’t Penpot in this comparison?",
      "Penpot is a strong open-source choice for teams, with its own prototypes, **but it doesn’t open .fig files natively.** Convert files inside Figma with the Penpot Exporter plugin, which keeps editable text, auto layout and components **but drops prototype links**, and note Penpot exports .penpot rather than saving .fig back to Figma. In Penpot’s sample conversion, components and text layers stayed editable though some lines wrapped oddly.",
      "Penpot Exporter plugin",
      "https://github.com/penpot/penpot-exporter-figma-plugin#limitations",
    ],
  ],
  takeaway:
    "**Try FigCraft for offline prototypes and a Figma-style editor you can customize with Claude or mods** if you design on your own. Use OpenPencil for quick edits to a local Figma file, knowing complex designs can shift.\n\n**Choose Agent-Native Design for an interactive web page** if you want to start from a description and don’t need to send a Figma file back.\n\n**Stay with Figma if your team edits together**, shares a component library, depends on plugins or trades editable files every day.",
  method:
    "The version of FigCraft you install here lacks the desktop assistant and the option to connect your own AI account. Neither earned points.\n\nFigma opened one .fig file made from FigCraft’s own hiking app example. Its page, three screens, photos, linked components, auto layout, color variables and selectable text came through. A developer annotation was missing. FigCraft warned that it had left something out without saying what. When FigCraft reopened its own export, it showed 205 layers and kept all 14 component links. We didn’t check fonts or count layers in Figma. This test didn’t cover importing a Figma original.\n\nWe used each maker’s documentation for format limits. Features come from each project’s documentation and, where we say so, from trying the app. In FigCraft 0.20.0’s web edition, we checked the Share, library, Publish and Agent controls. In FigCraft 0.21.0 for Mac, we also narrowed one imported Figma frame. Its contents wrapped, but the frame clipped the third row. We also checked library publishing in the public web app (0.21.0) and repeated the experimental .fig export in Agent-Native. Other FigCraft features come from its documentation. We rated OpenPencil’s features from its documentation and the Agent-Native version’s settings. Agent-Native installs FigCraft’s web edition. Features exclusive to the separate desktop app earn no points. For Agent-Native Design, we read the documentation and code, including tests for reusable components. We haven’t tried its design tools. The Features score is the share of the list an app covers, with partial support counting as half.\n\nWe compared FigCraft’s Mac editor and web exports in 0.20.0 and 0.21.0. Navigation and Back worked in both exports. Only 0.21.0 let us scroll a whole tall screen. Overlays and scrolling within a screen worked only in the editor. OpenPencil warned about five missing or substituted font faces in IT-Wallet. Agent-Native Design skipped one very complex screen.\n\nWe tried the same 21 Figma designs in each editor. Our file checks used OpenPencil 0.18.0 on desktop and FigCraft 0.20.0 in a browser.\n\nThe version of OpenPencil you install here is the web app. The 20 copies we got back came from its Mac app. One design timed out in the Linux desktop app, and we left the repeat out of the count. FigCraft returned 19 copies and crashed while importing two designs. Figma opened all 39 returned copies without repair. In each one, the heading we changed was exactly as we’d typed it, in the right place and still editable.\n\nApart from that edit, the views we checked in Figma matched the originals for 19 of 20 OpenPencil copies and 5 of 19 FigCraft copies. We could judge how the designs first looked in the other editor for only 11 of the 20 OpenPencil copies and 6 of the 19 FigCraft copies. We saw differences in every one of those first views. In one design, OpenPencil drew two pictures as gray boxes and left out the Figma logo. We counted each design once if it failed at any step. That gave us 18 clear results for FigCraft and 12 for OpenPencil, including the two crashes and the timeout. We left out three FigCraft copies and nine OpenPencil copies that looked right in Figma because we couldn’t check their first views. That may make the grades look worse. Agent-Native Design opened all 21 designs with their heading text intact on Linux, so its separate grade covers opening files only. We didn’t check how they looked or send copies back to Figma. Figma is the reference for its own format, so its Compatibility says Native. Overall leaves it out.\n\nWe checked the originals and returned copies in Figma in Safari with Figma’s font helper running. We used Safari because we couldn’t complete desktop sign-in in our setup. For two designs, the Mac we used to edit them and the Mac we used to check them had different versions of Avenir and Avenir Next.\n\nEach app’s user feedback sources are listed with its reports. The grade is the share that are positive, with mixed reports counting as half, and an app needs 3 reports to get one. We found no public reviews of Agent-Native Design. Problems reported on GitHub never count toward a grade.\n\nFor Penpot, we checked Penpot 2.19.6’s import documentation and the penpot/penpot-exporter-figma-plugin README on December 29, 2026. Neither supports native .fig import, prototype-link conversion or .fig export back to Figma; we didn’t run the plugin inside Figma.",
};
