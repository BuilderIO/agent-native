import { graphvizMermaidTrial } from "../graphviz-mermaid-performance";
import { omniMacTrial, omniTrioTrial } from "../omnigraffle-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const omnigraffle: GuideData = {
  slug: "omnigraffle",
  trial: omniTrioTrial,
  additionalTrials: [{ ...graphvizMermaidTrial, apart: true }, omniMacTrial],
  grid: {
    apps: ["OmniGraffle", "Excalidraw", "Graphviz Online"],
    rows: [
      {
        id: "place-shapes",
        name: "Drag shapes into place",
        values: ["verified", "verified", "missing"],
        note: "Graphviz Online decides where things go.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/features/",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/dreampuf/GraphvizOnline",
        ],
        tested: [1],
      },
      {
        id: "connectors",
        name: "Connect shapes with lines",
        values: ["verified", "verified", "partial"],
        note: "In OmniGraffle and Excalidraw, the line between two shapes stays attached when you move one. In Graphviz Online, you type the lines and can’t drag the shapes.",
        sources: [
          "https://support.omnigroup.com/documentation/omnigraffle/mac/7.19/en/drawing-basics/#connecting-shapes-with-lines",
          "https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/binding.ts#L1794-L1796",
          "https://github.com/dreampuf/GraphvizOnline/blob/ecaf161aade6111e60f49abf03a5442a6f6beec5/index.html#L16-L22",
        ],
      },
      {
        id: "scale",
        name: "Draw to an exact scale",
        values: ["verified", "missing", "missing"],
        note: "OmniGraffle can plan a room or a whole building in real units.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/features/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/dreampuf/GraphvizOnline",
        ],
      },
      {
        id: "arrange",
        name: "Arrange a diagram for you",
        values: ["verified", "mod", "verified"],
        note: "OmniGraffle and Graphviz Online use the same layout engine. OmniGraffle also lets you adjust the result by hand. In the Agent-Native version of Excalidraw, the Tidy diagram mod turns a tangled flowchart into readable rows and keeps its arrows attached.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/features/",
          "https://www.agent-native.com/apps/mods/excalidraw-tidy-diagram/",
          "https://dreampuf.github.io/GraphvizOnline/",
        ],
        mod: "Tidy diagram",
        tested: [2],
      },
      {
        id: "layers",
        name: "Layers",
        values: ["verified", "missing", "missing"],
        note: "OmniGraffle can show, hide and lock each layer.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/specs/",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/dreampuf/GraphvizOnline",
        ],
      },
      {
        id: "canvases",
        name: "Several canvases in one file",
        values: ["verified", "missing", "missing"],
        note: "In Excalidraw, you’d put each topic in its own frame on one large canvas.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/features/",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/dreampuf/GraphvizOnline",
        ],
      },
      {
        id: "shape-sets",
        name: "Reusable shape sets",
        values: ["verified", "verified", "missing"],
        note: "Both OmniGraffle and Excalidraw have free sets made by other people.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/features/",
          "https://libraries.excalidraw.com/",
          "https://github.com/dreampuf/GraphvizOnline",
        ],
      },
      {
        id: "pdf",
        name: "Save as PDF",
        values: ["verified", "partial", "missing"],
        note: "Excalidraw’s PDF export needs Plus.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/specs/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/dreampuf/GraphvizOnline/blob/master/index.html",
        ],
      },
      {
        id: "present",
        name: "Present step by step",
        values: ["partial", "partial", "missing"],
        note: "OmniGraffle needs Pro and Excalidraw needs Plus. In the Agent-Native version of Excalidraw, the Present frames mod lets you step through frames.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/specs/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/dreampuf/GraphvizOnline",
        ],
      },
      {
        id: "svg",
        name: "Save as SVG",
        values: ["partial", "verified", "verified"],
        note: "OmniGraffle needs its Pro version for this.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/specs/",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/dreampuf/GraphvizOnline/blob/master/index.html",
        ],
      },
      {
        id: "png",
        name: "Save as PNG",
        values: ["verified", "verified", "verified"],
        note: "All three make a picture you can put anywhere.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/specs/",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/dreampuf/GraphvizOnline/blob/master/index.html",
        ],
      },
      {
        id: "from-text",
        name: "Make a diagram from text",
        values: ["partial", "verified", "verified"],
        note: "Graphviz Online reads a language called DOT, and Excalidraw reads Mermaid. OmniGraffle opens DOT files but understands only part of the language.",
        sources: [
          "https://support.omnigroup.com/documentation/omnigraffle/mac/7.19/en/opening-and-importing-files-in-omnigraffle/",
          "https://github.com/excalidraw/excalidraw",
          "https://dreampuf.github.io/GraphvizOnline/",
        ],
        tested: [1, 2],
      },
      {
        id: "together",
        name: "Draw together live",
        values: ["missing", "verified", "missing"],
        note: "OmniGraffle’s pages don’t list this, and one former user gives it as a reason for leaving.",
        sources: [
          "https://news.ycombinator.com/item?id=23505476",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/dreampuf/GraphvizOnline",
        ],
      },
      {
        id: "visio",
        name: "Open Visio files",
        values: ["partial", "missing", "missing"],
        note: "OmniGraffle needs its Pro version for this.",
        sources: [
          "https://support.omnigroup.com/documentation/omnigraffle/mac/7.19/en/opening-and-importing-files-in-omnigraffle/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/dreampuf/GraphvizOnline/blob/master/index.html",
        ],
      },
      {
        id: "automate",
        name: "Automate it with scripts",
        values: ["partial", "partial", "partial"],
        note: "OmniGraffle’s scripts need Pro. The other two have no scripts of their own, but any program can write their files.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/specs/",
          "https://docs.excalidraw.com/docs/codebase/json-schema",
          "https://graphviz.org/doc/info/lang.html",
        ],
      },
      {
        id: "offline",
        name: "Work offline",
        values: ["verified", "verified", "missing"],
        note: "Excalidraw’s makers say its web app works offline. For offline work with DOT files, Graphviz offers a separate free program.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/buy/",
          "https://github.com/excalidraw/excalidraw#readme",
          "https://graphviz.org/download/",
        ],
      },
      {
        id: "any-computer",
        name: "Use it on any computer",
        values: ["missing", "verified", "verified"],
        note: "OmniGraffle runs on Mac, iPhone and iPad only.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/buy/",
          "https://github.com/excalidraw/excalidraw",
          "https://dreampuf.github.io/GraphvizOnline/",
        ],
      },
      {
        id: "free",
        name: "Free to use",
        values: ["missing", "verified", "verified"],
        note: "OmniGraffle has a 14-day trial.",
        sources: [
          "https://www.omnigroup.com/omnigraffle",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/dreampuf/GraphvizOnline",
        ],
      },
      {
        id: "open-source",
        name: "Open source",
        values: ["missing", "verified", "verified"],
        note: "Excalidraw uses the MIT license and Graphviz Online uses BSD.",
        sources: [
          "https://www.omnigroup.com/legal",
          "https://github.com/excalidraw/excalidraw/blob/master/LICENSE",
          "https://github.com/dreampuf/GraphvizOnline/blob/master/LICENSE",
        ],
      },
    ],
  },
  gridIntro:
    "**Keep OmniGraffle for drawings to scale.** Excalidraw lets you rearrange a sketch by hand, while Graphviz Online handles the layout for you.",
  feedback: [
    {
      name: "OmniGraffle",
      love: "**Control and polish.** Owners reach for OmniGraffle when a diagram has to look exactly right, and some still miss it years after leaving the Mac.",
      miss: "**Sharing with people who don’t have a Mac.** The price and paid upgrades come up too.",
      quotes: [
        {
          emphasis: "the only tool that I miss",
          text: "Legitimately, the only tool that I miss from OSX is OmniGraffle for making diagrams.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26493855",
        },
        {
          emphasis: "it's my favorite ever",
          text: "When I need to hand-layout a diagram it's my favorite ever",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=30596419",
        },
        {
          emphasis: "won't have licenses, or won't have Macs",
          text: "Because the other people won't have licenses, or won't have Macs.",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=22747306",
        },
        {
          emphasis: "spend more time fighting it",
          text: "I've fallen out of love with OmniGraffle because I spend more time fighting it then I do working with it.",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=22262912",
        },
      ],
    },
    {
      name: "Excalidraw",
      love: "**Speed and calm.** People open it, sketch the idea and share it without asking anyone to sign up.",
      miss: "**One person wants a more polished look for clients.** Others want an easier way to organize their drawings, bold text and better-behaved arrows.",
      quotes: [
        {
          emphasis: "my quick go-to option",
          text: "I tend to switch between different digital boards, and I often find that Excalidraw is my quick go-to option.",
          source: "TidBITS Talk, 2025",
          href: "https://talk.tidbits.com/t/dia-browser-debuts-with-contextual-ai-chat-but-arc-users-feel-left-behind/31325/8",
        },
        {
          emphasis: "No login required",
          text: "No login required, so I've used it a lot for remote job interviews.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38002948",
        },
        {
          emphasis: "satisfied with good-enough design",
          text: "In excalidraw I can be satisfied with good-enough design.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45613203",
        },
        {
          emphasis: "hard to manage different drawings",
          text: "I use excalidraw a lot and it's hard to manage different drawings.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47576371",
        },
        {
          emphasis: "looks very unprofessional",
          text: "It also looks very unprofessional so if you ever have to write customer-facing diagrams, you have tool fragmentation.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47577014",
        },
      ],
    },
    {
      name: "Graphviz Online",
      love: "**Quick answers.** Paste in a list and see the picture, without thinking about where anything goes.",
      miss: "**A friendlier way to edit.** One person wanted to drag things into place. One person reported in 2022 that a large diagram failed in the web editor.",
      quotes: [
        {
          emphasis: "always found it great",
          text: "For those working with DOT I've always found it great to be able to copy-paste it right onto a webpage and see the results.",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=23476991",
        },
        {
          emphasis: "sketch out graphs quickly",
          text: "Also I use this tool to sketch out graphs quickly",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31240755",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I buy OmniGraffle once?",
      "**Yes.** The Mac version costs $149.99 for Standard or $249.99 for Pro. That covers every 7.x update, and later versions are sold at a discount. Buying Standard costs about the same as 14 months of the subscription, though the subscription includes Pro.",
      "OmniGraffle’s prices",
      "https://www.omnigroup.com/omnigraffle/buy/",
    ],
    [
      "Can I open my OmniGraffle files in a free app?",
      "**No, keep the original drawing.** Excalidraw can’t open OmniGraffle files, and an SVG exported from OmniGraffle Pro arrived there as one flat picture.\n\nGraphviz Online takes DOT connection lists rather than OmniGraffle files, so you’d recreate the diagram.",
      "What OmniGraffle can export",
      "https://www.omnigroup.com/omnigraffle/specs/",
    ],
    [
      "Can a free app arrange a messy diagram for me?",
      "**Yes, Graphviz Online.** It uses the same engine as OmniGraffle’s automatic layout. The difference comes afterward: OmniGraffle lets you drag things to finish the job, and Graphviz Online doesn’t. In the Agent-Native version of Excalidraw, the Tidy diagram mod can arrange a messy flowchart for you.",
      "How OmniGraffle’s layout works",
      "https://www.omnigroup.com/omnigraffle/features/",
    ],
    [
      "What works on Windows, or for people without a Mac?",
      "**Excalidraw and Graphviz Online both run in any browser.** With OmniGraffle, you’d send a picture or a PDF. Pro can also export a Visio file, for people whose app opens those.",
      "Where OmniGraffle runs",
      "https://www.omnigroup.com/omnigraffle/buy/",
    ],
    [
      "Which one opens Visio files?",
      "**Only OmniGraffle, with Pro.** Omni Group lists Visio import as a Pro feature; we haven’t tested a Visio file here.",
      "Opening files in OmniGraffle",
      "https://support.omnigroup.com/documentation/omnigraffle/mac/7.19/en/opening-and-importing-files-in-omnigraffle/",
    ],
    [
      "Is there a free app that works more like OmniGraffle?",
      "**Try draw.io for formal diagrams.** Its free browser editor has ready-made shapes and templates on both Mac and Windows.",
      "Someone who moved to draw.io",
      "https://news.ycombinator.com/item?id=31341535",
    ],
    [
      "Who should switch, and who should stay with OmniGraffle?",
      "**Keep OmniGraffle for precise drawings to scale.** The free tools make it easier to sketch with people on different computers. If you need formal shapes on Windows as well as Mac, look at draw.io too, which is closer in style than either browser tool here.",
      "Everything in OmniGraffle Standard and Pro",
      "https://www.omnigroup.com/omnigraffle/specs/",
    ],
  ],
  takeaway:
    "**Switch to Excalidraw for quick flowcharts and rough wireframes**, or if your colleagues aren’t all on a Mac.\n\n**Switch to Graphviz Online if you mostly map connections**, such as systems, routes or family trees, and don’t mind typing.\n\n**Stay with OmniGraffle if you draw to scale** or need precise placement across layers. Nothing on this page matches it for that.",
  method:
    "OmniGraffle is the reference for its own format, so its Compatibility says Native. Overall leaves it out.\n\nIn Excalidraw, we turned Mermaid text into three boxes and two arrows. We also tried two OmniGraffle files and an SVG that other people had made in OmniGraffle and shared publicly. Excalidraw refused both files, and the SVG arrived as one flat picture. We ran Graphviz Online’s web editor (ecaf161a) locally in Chrome 159 on a Mac. Its code sends the text you enter to the DOT parser, and we also checked its code to confirm that Share sends diagram text through two outside link-shortening services. We entered the full text of two public .graffle files. Both gave a syntax error on the first line. A DOT diagram worked before and after each try. Excalidraw’s untested features (including shape libraries) come from its documentation and source code. Everything else about OmniGraffle comes from its own pages and from people who use it. We tried to open one DOT file in it without an account, and it didn’t open. Its pictures are courtesy of the Omni Group and show the maker’s own diagrams. OmniGraffle is a trademark of the Omni Group. The routes come from the Airlines demo database by Postgres Professional. Quotes link to the original posts.",
};
