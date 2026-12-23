import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const omnigraffle: GuideData = {
  slug: "omnigraffle",
  grid: {
    apps: ["OmniGraffle", "Excalidraw", "Graphviz Online"],
    rows: [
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
        tested: [1, 2],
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
        tested: [1, 2],
      },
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
        tested: [1, 2],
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
        tested: [1, 2],
      },
      {
        id: "arrange",
        name: "Arrange a diagram for you",
        values: ["verified", "missing", "verified"],
        note: "OmniGraffle and Graphviz Online use the same layout engine. OmniGraffle also lets you adjust the result by hand.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/features/",
          "https://github.com/excalidraw/excalidraw",
          "https://dreampuf.github.io/GraphvizOnline/",
        ],
        tested: [1, 2],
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
        id: "canvases",
        name: "Several canvases in one file",
        values: ["verified", "missing", "missing"],
        note: "In Excalidraw, you’d put each topic in its own frame on one large canvas.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/features/",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/dreampuf/GraphvizOnline",
        ],
        tested: [1, 2],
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
        tested: [1, 2],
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
        id: "together",
        name: "Draw together live",
        values: ["missing", "verified", "missing"],
        note: "OmniGraffle’s pages don’t list this, and one former user gives it as a reason for leaving.",
        sources: [
          "https://news.ycombinator.com/item?id=23505476",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/dreampuf/GraphvizOnline",
        ],
        tested: [1, 2],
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
        tested: [1, 2],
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
        tested: [1, 2],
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
        tested: [2],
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
        tested: [1, 2],
      },
      {
        id: "present",
        name: "Present step by step",
        values: ["partial", "partial", "missing"],
        note: "OmniGraffle needs Pro and Excalidraw needs Plus.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/specs/",
          "https://plus.excalidraw.com/pricing",
          "https://github.com/dreampuf/GraphvizOnline",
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
        note: "Excalidraw opens with no connection once you’ve visited it. Graphviz Online won’t reload without one. Graphviz itself, a separate free program, reads the same text.",
        sources: [
          "https://www.omnigroup.com/omnigraffle/buy/",
          "https://github.com/excalidraw/excalidraw",
          "https://graphviz.org/download/",
        ],
        tested: [1, 2],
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
  feedback: [
    {
      name: "OmniGraffle",
      love: "**Control and polish.** Owners reach for OmniGraffle when a diagram has to look exactly right, and some still miss it years after leaving the Mac.",
      miss: "**Sharing with people who don’t have a Mac.** The price, paid upgrades and slow pace of change come up too.",
      quotes: [
        {
          text: "Legitimately, the only tool that I miss from OSX is OmniGraffle for making diagrams.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26493855",
        },
        {
          text: "When I need to hand-layout a diagram it's my favorite ever",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=30596419",
        },
        {
          text: "Because the other people won't have licenses, or won't have Macs.",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=22747306",
        },
        {
          text: "I've fallen out of love with OmniGraffle because I spend more time fighting it then I do working with it.",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=22262912",
        },
      ],
    },
    {
      name: "Excalidraw",
      love: "**Speed and calm.** People open it, sketch the idea and share it without asking anyone to sign up.",
      miss: "**More polish for detailed or formal diagrams** comes up most. Others want an easier way to keep many drawings organized, bold text and better-behaved arrows.",
      quotes: [
        {
          text: "No login required, so I've used it a lot for remote job interviews.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38002948",
        },
        {
          text: "In excalidraw I can be satisfied with good-enough design.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45613203",
        },
        {
          text: "I use excalidraw a lot and it's hard to manage different drawings.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47576371",
        },
        {
          text: "It also looks very unprofessional so if you ever have to write customer-facing diagrams, you have tool fragmentation.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47577014",
        },
      ],
    },
    {
      name: "Graphviz Online",
      love: "**Quick answers.** Paste in a list and see the picture, without thinking about where anything goes.",
      miss: "**A friendlier way to edit.** Some people want to drag things into place. A few very large maps have failed to draw.",
      quotes: [
        {
          text: "For those working with DOT I've always found it great to be able to copy-paste it right onto a webpage and see the results.",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=23476991",
        },
        {
          text: "Also I use this tool to sketch out graphs quickly",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31240755",
        },
        {
          text: "I use this web viewer / editor for it to make dumb little diagrams a lot",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/zyntaks.ca/post/3mbft7vpvu22w",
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
      "**Not in either of these.** Save finished work as PDF first, or as SVG if you have Pro. You can drop an SVG into Excalidraw and draw on top of it, but it stays one flat picture. Redraw only the diagrams you still change.",
      "What OmniGraffle can export",
      "https://www.omnigroup.com/omnigraffle/specs/",
    ],
    [
      "Can a free app arrange a messy diagram for me?",
      "**Yes, Graphviz Online.** It uses the same engine as OmniGraffle’s automatic layout. The difference comes afterward: OmniGraffle lets you drag things to finish the job, and Graphviz Online doesn’t.",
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
      "**Only OmniGraffle, with Pro.** Some buyers say text and shapes can arrive out of place, so check the result.",
      "What OmniGraffle’s users report",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/omnigraffle.md",
    ],
    [
      "Is there a free app that works more like OmniGraffle?",
      "**draw.io is closer in style, and it’s free.** It has formal shapes and works on any computer. We haven’t reviewed it yet.",
      "Someone who moved to draw.io",
      "https://news.ycombinator.com/item?id=31341535",
    ],
    [
      "Who should switch, and who should stay with OmniGraffle?",
      "**Switch to Excalidraw for quick flowcharts and rough wireframes**, or if your colleagues aren’t all on a Mac. Switch to Graphviz Online if you mostly map connections and don’t mind typing. **Stay with OmniGraffle if you draw to scale**, reuse your own shapes or care how every line meets.",
      "Everything in OmniGraffle Standard and Pro",
      "https://www.omnigroup.com/omnigraffle/specs/",
    ],
  ],
  takeaway:
    "**Switch to Excalidraw** if you use OmniGraffle for quick flowcharts and rough wireframes, or if your colleagues aren’t all on a Mac.\n\n**Switch to Graphviz Online** if you mostly map connections, such as systems, routes or family trees, and don’t mind typing.\n\n**Stay with OmniGraffle** if you draw to scale, reuse your own shapes, or care about how every line meets. Nothing on this page matches it for that.",
  method:
    "We drew the same flight plan in Excalidraw and Graphviz Online, in windows of the same size. Everything about OmniGraffle comes from its own pages and from people who use it, because its trial needs an account and we haven’t used it ourselves. Its pictures are courtesy of the Omni Group and show the maker’s own diagrams. OmniGraffle is a trademark of the Omni Group. The flight plan is our own. The routes come from the Airlines demo database by Postgres Professional. Quotes link to the original posts.",
};
