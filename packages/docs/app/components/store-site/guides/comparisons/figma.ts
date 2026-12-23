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
  grid: {
    apps: ["Figma", "FigCraft", "OpenPencil", "Agent-Native Design"],
    rows: [
      {
        id: "prototypes",
        name: "Clickable prototypes",
        values: ["verified", "verified", "missing", "verified"],
        note: "We linked two screens and played them in FigCraft’s web version. OpenPencil can’t link one screen to another yet, though a single component, such as a switch, can respond. Agent-Native Design makes working web pages, and its links between screens work when you present.",
        sources: [
          help + "360040531773-Share-files-and-prototypes",
          figcraft + "docs/prototyping-parity.md",
          compat,
          "https://github.com/BuilderIO/agent-native/blob/main/templates/design/CHANGELOG.md",
        ],
      },
      {
        id: "plugins",
        name: "Plugins",
        values: ["verified", "partial", "partial", "partial"],
        note: "Figma’s plugins don’t run in any of the free apps. FigCraft has a small plugin system of its own. OpenPencil has no plugin panel, but it can run scripts written for Figma’s plugin tools. Agent-Native Design has its own small add-ons, called extensions.",
        sources: [
          help + "360042532714-Use-plugins-in-files",
          figcraft + "docs/gaps.md",
          openpencil + "overview/comparison/figma",
          "https://www.agent-native.com/docs/template-design-agent",
        ],
      },
      {
        id: "libraries",
        name: "Shared libraries",
        values: ["verified", "partial", "partial", "missing"],
        note: "A shared library lets every file use the same buttons and styles. FigCraft shares one through a server, without team accounts. In OpenPencil, other people can use yours only through storage you set up or its cloud service. The Store editions leave this out: FigCraft’s has no shared libraries, and OpenPencil’s keeps them on your own computer. Agent-Native Design has no library to share parts between designs.",
        sources: [
          help + "360025508373-Publish-a-library",
          figcraft + "docs/collaboration-parity.md",
          openpencil + "user-guide/component-libraries",
          design,
        ],
      },
      {
        id: "live-editing",
        name: "Editing together live",
        values: ["verified", "partial", "verified", "verified"],
        note: "FigCraft calls its live sessions a preview. People join with a code and no account. OpenPencil opens a live room from a link, also without an account. The Store editions of both leave this out. Agent-Native Design’s release notes say edits from other people show up in an open design. We haven’t tried a live session in any of the free apps.",
        sources: [
          help + "360040531773-Share-files-and-prototypes",
          figcraft + "README.md",
          openpencil + "user-guide/collaboration",
          "https://github.com/BuilderIO/agent-native/blob/main/templates/design/CHANGELOG.md",
        ],
      },
      {
        id: "version-history",
        name: "Version history",
        values: ["verified", "verified", "partial", "verified"],
        note: "FigCraft keeps named versions inside its own files. OpenPencil has version history only for files on its cloud service, where it’s still a preview. Agent-Native Design saves snapshots you can look at and restore.",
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
        note: "Anyone can check sizes and copy code in Figma for free, and full Dev Mode needs a Dev or Full seat. FigCraft has measurements, notes and code, but not every Dev Mode tool. OpenPencil shows code, without a full inspect view. Agent-Native Design shows sizes, styles and HTML for whatever you select.",
        sources: [
          help + "15023124644247-Guide-to-Dev-Mode-in-Figma",
          figcraft + "docs/dev-mode-parity.md",
          compat,
          design,
        ],
      },
      {
        id: "ai",
        name: "Built-in AI assistant",
        values: ["verified", "verified", "verified", "verified"],
        note: "Figma’s AI has a credit limit, and so does the AI included with Agent-Native Design. FigCraft’s desktop app has an Agent tab, and OpenPencil has a chat beside the canvas. FigCraft connects to your own AI account, OpenPencil takes a key from an AI service, and both work with a model on your computer. OpenPencil’s cloud plans also include AI credits. FigCraft’s browser version and Store edition leave the Agent tab out. We haven’t tried these assistants. Agent-Native Design’s agent works in the same window.",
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
        values: ["partial", "verified", "verified", "verified"],
        note: "Figma lets you choose from its own list of models, and outside coding assistants can work on a Figma file within limits. FigCraft and OpenPencil both work with an AI account you already pay for. Agent-Native Design’s release notes say you can use your own AI key, and you can also reach it from Claude, ChatGPT or Codex.",
        sources: [
          "https://www.figma.com/blog/9-figma-agent-updates/",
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
      {
        id: "open-figma",
        name: "Open Figma files",
        values: ["verified", "partial", "partial", "partial"],
        note: "Very large kits may not open in FigCraft. In OpenPencil some kits don’t open, and files from 2022 or earlier can show blank photos and the wrong button colors. Both replace a font you don’t have. Agent-Native Design turns a Figma file into web pages, so some effects are approximated.",
        sources: [
          help + "8403626871063-Save-a-local-copy-of-files",
          figcraft + "docs/file-format-parity.md",
          openpencil + "reference/file-format",
          design,
        ],
      },
      {
        id: "save-figma",
        name: "Save Figma files",
        values: ["verified", "partial", "partial", "missing"],
        note: "In our command-line tests, Figma files saved by FigCraft often lost layers, including text and components. OpenPencil’s copies kept their layers, and the one we opened in Figma looked right on the two screens we compared. OpenPencil’s own guide warns that complex files can still change. Agent-Native Design exports pictures Figma can edit, not Figma files.",
        sources: [
          help + "8403626871063-Save-a-local-copy-of-files",
          figcraft + "docs/file-format-parity.md",
          openpencil + "reference/file-format",
          design,
        ],
      },
      {
        id: "components",
        name: "Reusable components",
        values: ["verified", "verified", "verified", "unknown"],
        note: "Change the main button and every copy follows in Figma, FigCraft and OpenPencil. Agent-Native Design has components too. Its documentation is out of date on this, and we haven’t tried it in the app yet.",
        sources: [
          help + "39723547036055-Components-collection-Library-fundamentals",
          figcraft + "docs/components-parity.md",
          compat,
          design,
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
        id: "comments",
        name: "Comments on a design",
        values: ["verified", "verified", "verified", "verified"],
        note: "All four let you pin a comment to the spot you mean. We left one in FigCraft’s web version.",
        sources: [
          pricing,
          figcraft + "docs/collaboration-parity.md",
          compat,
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
    ],
  },
  gridIntro:
    "**All four cover everyday drawing**: shapes, comments and auto layout, which resizes a design as its contents change. Figma pulls ahead when a team shares a library or relies on plugins. Among the free apps, the big gap is prototypes. OpenPencil can’t link screens yet.",
  feedback: [
    {
      name: "Figma",
      love: "**Working on one canvas together**, reusing components across products, and controls they know by heart.",
      miss: "**Predictable bills**, a simpler interface, and speed in very large files.",
      quotes: [
        {
          text: "…Figma's collaborative features have been invaluable and so we use it for everything.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44742325",
        },
        {
          text: "Simple tasks now require navigating through multiple menus, and the learning curve for new users is steep…",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46918579",
        },
        {
          text: "It was bad enough when companies like Adobe moved to subscription billing, but now we're stacking per-prompt token costs on top of subscriptions.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/aaron.mn/post/3mp2gjaurrs27",
        },
      ],
    },
    {
      name: "FigCraft",
      love: "**A layout they already know**, with no subscription.",
      miss: "**Complete Figma imports** and smoother zooming.",
      quotes: [
        {
          text: "Ive been using Figcraft for a couple months now and its largely replaced Figma.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/realtechtalk.bsky.social/post/3n54pjqdaz22w",
        },
        {
          text: "Most of my time so far spent in this tool was reaching for my regular tools and finding them where Figma keeps them.",
          source: "XDA Developers, 2026",
          href: "https://www.xda-developers.com/ditched-figma-for-free-open-source-clone/",
        },
        {
          text: "…it says it doesn't support patterns, which I am making HEAVY use of in my design…",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/procodesoftware.bsky.social/post/3n2zle5e6ec23",
        },
      ],
    },
    {
      name: "OpenPencil",
      love: "**Moving existing Figma work over** without converting it.",
      miss: "**Clickable prototypes**, plus speed while sketching.",
      quotes: [
        {
          text: "I've been using OpenPencil as a drop-in replacement for Figma and it works fine for my needs.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49926018",
        },
        {
          text: "…clickable flows and frame transitions aren't shipped yet, they're on the roadmap, but if that's part of your workflow today, this isn't the tool for it.",
          source: "XDA Developers, 2026",
          href: "https://www.xda-developers.com/after-years-on-figma-finally-found-free-alternative-id-actually-switch-to/",
        },
        {
          text: "I tried openpencil, it feels very laggy and overall distracting for the purpose I have in mind.",
          source: "Open Source Design forum, 2026",
          href: "https://discourse.opensourcedesign.net/t/a-small-tool-for-sketching-uis-wip-concept/3916/27",
        },
      ],
    },
  ],
  questions: [
    [
      "What’s the best free alternative to Figma?",
      "**FigCraft, if you’re starting something new on your own.** It feels the most like Figma and it can play a prototype. Choose OpenPencil if people send you Figma files and expect one back. Try Agent-Native Design, which we make, if you’d rather describe a screen than draw it.",
      "Get FigCraft",
      "/apps/store/figcraft/",
    ],
    [
      "Can I open my Figma files without a Figma account?",
      "**Yes, once you have the file.** In Figma, choose File, then Save local copy. FigCraft and OpenPencil can open that copy with no account. It won’t include comments or version history, and a file’s owner can stop viewers from copying it.",
      "How to save a copy from Figma",
      "https://help.figma.com/hc/en-us/articles/8403626871063-Save-a-local-copy-of-files",
    ],
    [
      "Will my Figma components still work?",
      "**In FigCraft and OpenPencil, usually.** The trouble starts when you save. In our command-line tests, OpenPencil kept the components in the Figma files it saved. FigCraft often turned them into plain frames, so save in its own format. In Agent-Native Design, a Figma file becomes web pages. Its documentation is out of date on linked components, and we haven’t tried them in the app yet.",
      "What FigCraft keeps in a Figma file",
      "https://github.com/storytold/figcraft/blob/f533b99c4247a59361053dc99c989ff48f6e2281/docs/file-format-parity.md",
    ],
    [
      "Can a client click through my prototype?",
      "**In Figma, FigCraft and Agent-Native Design, yes.** Figma gives you a link that updates. FigCraft can export one file that opens offline, but screens change instantly, and scrolling and overlays are left out. Agent-Native Design makes real web pages. OpenPencil doesn’t do this yet.",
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
      "Penpot is a strong open-source choice for teams, and it has prototypes. **It doesn’t open a Figma file directly.** You convert each one with a plugin inside Figma first. We chose apps that take a Figma file as it is.",
      "Visit Penpot",
      "https://penpot.app/",
    ],
  ],
  takeaway:
    "**Yes, if you design on your own.** Start new work in FigCraft, and use OpenPencil for Figma files you have to send back. Stay with Figma if your team shares a library, depends on plugins or passes files around all day.",
  method:
    "Features come from each project’s documentation and from using the apps. We used FigCraft and OpenPencil ourselves, mostly in their web versions, and Figma’s Mac app. Everything about Agent-Native Design comes from its public documentation. We make that app, we haven’t tested it for this page, and we count its limits the same way. We count its components row as missing until we’ve tried it in the app. The score is the share of the list an app covers, with partial support counting as half. A is 90 or more, B is 75 or more, C is 50 or more.\n\nFor compatibility, we ran 21 public Figma files through the command-line tools of FigCraft 0.21.0 and OpenPencil 0.18.0. FigCraft opened 20, and in 15 the part we compared looked right. OpenPencil opened 19, and 8 looked right. One of those that didn’t had a smudged label, which we saw in its Mac app. We tried to change one line of text in each file that opened, then saved a new Figma file and opened it again in the same app. The number of layers, text layers and component copies was the same in 6 of FigCraft’s copies and all 19 of OpenPencil’s. OpenPencil refused one of those changes because the font was missing. We don’t count a missing font against either app. One 86 MB kit stopped both, though OpenPencil could open it once we gave it more memory. A grade also needs those copies to open and look right in Figma. We’ve checked only one from each app there, so neither is graded yet. Figma sets the standard for its own file format, so it gets an A without a test. Agent-Native Design hasn’t been through this test.\n\nThe development score is the share of full months with a public release, over the last 12 months or since the first release if that’s more recent. FigCraft first came out in October 2026, so its score rests on one full month.\n\nUser feedback comes from firsthand reports on Trustpilot, Bluesky, Hacker News, Reddit and other sites. The grade is the share that are positive, with mixed reports counting as half, and an app needs 40 reports to get one. We’re still collecting reports for FigCraft, OpenPencil and Agent-Native Design. Problems reported on GitHub never count toward a grade.\n\nThe alternatives get an overall grade once their compatibility is graded. We haven’t finished measuring speed, and it doesn’t count toward that grade yet.",
};
