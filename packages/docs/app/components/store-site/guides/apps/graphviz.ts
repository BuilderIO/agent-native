import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const graphviz: AppGuide = {
  id: "graphviz",
  name: "Graphviz Online",
  path: "/apps/reviews/graphviz/",
  title: "Graphviz Online review: Can it replace OmniGraffle?",
  description:
    "Graphviz Online suits maps of connections you’d rather type than draw. Keep OmniGraffle for floor plans, wireframes and anything you place by hand.",
  edition: "December 2026 · Graphviz Online in a browser",
  choice: "A free, open-source page that arranges a map of connections for you",
  reason:
    "**List the connections and Graphviz Online arranges them for you.** Choose OmniGraffle if you need to move a label or route a line by hand.",
  verdict: {
    intro:
      "Type the routes between airports into Graphviz Online and the same list can give you a circle of cities or a network of connecting flights. **You never have to line up the cities.** The tradeoff comes when a line crosses a label and you can’t drag it clear.",
    good: [
      "**One list gives you several pictures.** Type in some airline routes, and one menu turns them into a circle of cities, then a loose network. The circle makes each city’s routes easier to follow, and the network pulls neighbors together.",
      "**Your list can come from somewhere else.** If the names are already in a spreadsheet, you add arrows, quotation marks and a line above and below the list. One researcher has a statistics program write the text.",
      "**A link carries an editable copy.** Anyone with the page address can open the diagram and change their copy without an account. Keep that address private if the diagram is sensitive.",
      "**Automatic layout is free.** OmniGraffle’s maker says it uses Graphviz for automatic layout too. The Mac app adds tools for finishing the drawing by hand.",
    ],
    bad: [
      "**You can’t drag a label out of the way.** Graphviz documents a way to pin shapes in some layouts, but you have to type their coordinates.",
      "**Flowcharts can be hard to follow.** In our flight delay plan, one line crossed a heading and others took long detours. If you need to move the lines yourself, try Excalidraw.",
      "**Save a picture before you go offline.** The editor wouldn’t reload without a connection. It offers PNG and SVG, with no PDF option. Keep the DOT text for later edits.",
      "**Try part of a large map first.** Two older reports describe large diagrams that wouldn’t draw in the browser.",
    ],
  },
  window: {
    src: "/store-preview/guides/graphviz-review/circle-graphviz.webp",
    width: 2880,
    height: 1800,
    alt: "A list of airline routes on the left and the same routes drawn as a circle of cities on the right in Graphviz Online",
  },
  slides: [
    {
      src: "/store-preview/guides/graphviz-review/network-graphviz.webp",
      alt: "The same cities in Graphviz Online as a loose network, with linked cities close together",
      caption:
        "The same list in Graphviz Online as a network, which pulls linked cities together.",
    },
    {
      src: "/store-preview/guides/graphviz-review/spread-graphviz.webp",
      alt: "The same cities in Graphviz Online, spaced out so that no two circles touch",
      caption:
        "Graphviz Online can also space things out so labels are easy to read.",
    },
    {
      src: "/store-preview/guides/graphviz-review/flowchart-graphviz.webp",
      alt: "A late flight plan in Graphviz Online, with groups for operations, crew and passengers",
      caption:
        "Graphviz Online can draw a flowchart, though the lines take long detours.",
    },
    {
      src: "/store-preview/guides/graphviz-review/picture-graphviz.webp",
      alt: "Graphviz Online with its text hidden, so a circle of cities and their airline routes fills the window",
      caption:
        "Hide the text in Graphviz Online and the map gets the whole window.",
    },
  ],
  headline: "How does Graphviz Online feel after OmniGraffle?",
  body: "Graphviz Online has a text box on the left, a drawing on the right and a short menu above it. **Type “London -> Rome” inside a directed DOT graph and the editor draws an arrow between the cities.** To change colors or fonts you edit the text too. Drag the divider to give the map more room, or hide the text altogether.",
  result:
    "Add a city to a Graphviz Online map by typing one line, and it finds a place for it.",
  snag: "Graphviz Online won’t let you drag a shape or label. Try another layout if a line crosses a heading.",
  comparison: "Features",
  tradeoff:
    "**Automatic layout gets you further with a route map than with a floor plan.** Graphviz Online can group connected cities. OmniGraffle’s documentation also shows rulers, layers and several canvases in one file, useful when the exact position of a wall or a door matters.",
  compatibility: {
    heading: "Can I move a diagram between Graphviz Online and OmniGraffle?",
    body: "**Keep your DOT file if you want to make changes in Graphviz Online.** OmniGraffle’s Mac guide lists support for part of DOT. Our file didn’t open when we tried without an Omni account. We couldn’t tell why, so try a small diagram first. OmniGraffle doesn’t list DOT as an export format. If someone only needs to see the diagram, send a PNG or SVG.",
    evidence: {
      label: "Which parts of DOT OmniGraffle understands",
      href: "https://support.omnigroup.com/documentation/omnigraffle/mac/7.19/en/opening-and-importing-files-in-omnigraffle/",
    },
  },
  takeaway:
    "**Use Graphviz Online when you already have a list of connections** in a spreadsheet or a script. Keep the DOT text alongside the picture so you can update it. **Stay with OmniGraffle for floor plans, wireframes and diagrams where every line needs to sit in a particular place.**",
  feedback:
    "We used Graphviz Online in a browser. An OmniGraffle trial required an account, so our comparison of its editing tools comes from the maker’s documentation and user reports. Graphviz Online’s user feedback isn’t graded yet. OmniGraffle’s user feedback comes from Hacker News.",
  original: "omnigraffle",
  notes: {
    "from-text":
      "Graphviz Online reads DOT. OmniGraffle opens DOT files but understands only part of the language.",
    canvases: "OmniGraffle lets you keep several canvases in one file.",
    "shape-sets": "OmniGraffle has free shape sets made by other people.",
    png: "Both editors can save a PNG.",
    pdf: "OmniGraffle can save a PDF. Graphviz Online can’t.",
    present: "Presenting step by step requires OmniGraffle Pro.",
    automate:
      "OmniGraffle’s scripts need Pro. Graphviz Online has no scripts of its own, but a program can write a DOT file.",
    offline:
      "Graphviz Online won’t reload without a connection. Graphviz itself, a separate free program, reads the same text.",
    "open-source": "Graphviz Online uses the BSD license.",
  },
  stories: [
    {
      kind: "story",
      id: "arrange",
      heading: "Can Graphviz Online arrange a messy map for me?",
      blocks: [
        {
          text: [
            "Yes, and it’s a pleasure to watch. **Change one menu and the same list becomes a circle or a loose network.** Add one setting to the text and it can also spread everything out so nothing overlaps. The circle makes each city’s routes easier to follow, and the network pulls neighbors together.",
          ],
        },
        {
          images: [
            {
              label: "Circle",
              src: "/store-preview/guides/graphviz-review/circle-graphviz.webp",
              alt: "A list of airline routes on the left and the same routes drawn as a circle of cities on the right in Graphviz Online",
              width: 2880,
              height: 1800,
            },
            {
              label: "Network",
              src: "/store-preview/guides/graphviz-review/network-graphviz.webp",
              alt: "The same cities in Graphviz Online as a loose network, with linked cities close together",
              width: 2880,
              height: 1800,
            },
            {
              label: "Evenly spread",
              src: "/store-preview/guides/graphviz-review/spread-graphviz.webp",
              alt: "The same cities in Graphviz Online, spaced out so that no two circles touch",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: ["**Works well:** You never line anything up yourself."],
        },
        {
          text: [
            "**Falls short:** It isn’t a real map. Cities land where the links pull them, not where they are in the world.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Routes from the Airlines demo by Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "flowchart",
      heading: "Can Graphviz Online draw a good flowchart?",
      blocks: [
        {
          text: [
            "**Check each path before you share a flowchart.** In our flight delay plan, one line crossed the Operations heading. If readers need to follow a decision from one team to the next, a hand-drawn layout can be clearer.",
          ],
        },
        {
          images: [
            {
              label: "Graphviz Online",
              src: "/store-preview/guides/graphviz-review/flowchart-graphviz.webp",
              alt: "A late flight plan in Graphviz Online, with groups for operations, crew and passengers",
              width: 2880,
              height: 1800,
            },
            {
              label: "OmniGraffle, maker’s sample",
              src: "/store-preview/guides/graphviz-review/process-omnigraffle.webp",
              alt: "OmniGraffle’s own picture of a large process diagram, with its steps lined up in columns",
              width: 1154,
              height: 720,
            },
            {
              label: "Excalidraw",
              src: "/store-preview/guides/graphviz-review/board-excalidraw.webp",
              alt: "The same late flight plan laid out by hand in Excalidraw, in three colored rows",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "**Works well:** Groups, colors and different shapes for questions and steps are all there.",
          ],
        },
        {
          text: [
            "**Falls short:** You can’t pull one line out of the way, as you can in Excalidraw, or as OmniGraffle’s maker describes.",
          ],
        },
      ],
      credit: [
        "OmniGraffle: ",
        {
          text: "Image courtesy of the Omni Group",
          href: "https://www.omnigroup.com/omnigraffle",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "exact",
      heading: "Can I put things exactly where I want them in Graphviz Online?",
      blocks: [
        {
          text: [
            "**You can’t drag shapes into place.** Graphviz’s documentation shows how to pin a shape by typing coordinates in some layouts. OmniGraffle’s own pictures show rulers, guides, units and scale next to its automatic layout.",
          ],
        },
        {
          images: [
            {
              label: "OmniGraffle, maker’s sample",
              src: "/store-preview/guides/graphviz-review/inspector-omnigraffle.webp",
              alt: "OmniGraffle’s own picture of its side panel, with units, scale, grid and automatic layout settings beside a logo",
              width: 1156,
              height: 720,
            },
          ],
        },
      ],
      credit: [
        "OmniGraffle: ",
        {
          text: "Image courtesy of the Omni Group",
          href: "https://www.omnigroup.com/omnigraffle",
        },
        ". Source: ",
        {
          text: "How to pin a position in Graphviz",
          href: "https://graphviz.org/docs/attrs/pin/",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "share",
      heading: "Can I save or share a Graphviz Online map?",
      blocks: [
        {
          text: [
            "**Copy the page address to give someone an editable copy.** It holds the DOT text and your choice of layout. The code behind Share sends the diagram through two outside services to shorten the link. For sensitive work, keep the text in a file and share it only with the intended readers.",
          ],
        },
        {
          images: [
            {
              label: "Graphviz Online",
              src: "/store-preview/guides/graphviz-review/picture-graphviz.webp",
              alt: "Graphviz Online with its text hidden, so a circle of cities and their airline routes fills the window",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "**Works well:** Download gives you an SVG that stays sharp at any size, or a PNG, which comes out smaller on an ordinary screen.",
          ],
        },
        {
          text: [
            "**Falls short:** The plain home page opens with a sample. Bookmark your diagram or save the DOT text so you can find it again.",
          ],
        },
      ],
      credit: [
        "Sources: ",
        {
          text: "Routes from the Airlines demo by Postgres Professional",
          href: "https://postgrespro.com/community/demodb",
        },
        ", ",
        {
          text: "The code behind the Share button",
          href: "https://github.com/dreampuf/GraphvizOnline/blob/master/main.js",
        },
        ".",
      ],
    },
  ],
  studies: {},
  questions: [
    [
      "Is Graphviz Online free?",
      "**Yes, with no account and nothing to install.** It runs in your browser, and the code is open under the BSD license.",
      "Graphviz Online’s code",
      "https://github.com/dreampuf/GraphvizOnline",
    ],
    [
      "Is DOT hard to learn?",
      "**Start with two names and an arrow.** Paste digraph { London -> Rome } into Graphviz Online to draw your first connection. Colors and fonts take a little more DOT syntax.",
      "Examples to copy",
      "https://graphviz.org/gallery/",
    ],
    [
      "Can I turn a spreadsheet into a diagram?",
      '**Yes, with a little preparation.** Make each line look like "London" -> "Rome", with straight quotation marks. Then type digraph { above the list and } below it, and paste it all into Graphviz Online. One researcher does this with a list of connections from a statistics program.',
      "How the researcher did it",
      "https://blog.uvm.edu/tbplante/2024/12/10/using-stata-and-graphwiz-to-make-social-network-graphs-and-hierarchical-graphs/",
    ],
    [
      "Which layout should I pick?",
      "**Start with dot, the standard one, for anything with a direction**, such as steps or a family tree. Try circo for a circle, or fdp for a network, when everything connects to everything.",
      "What each layout does",
      "https://graphviz.org/docs/layouts/",
    ],
    [
      "What if my map is huge?",
      "**Try part of it first.** Users reported large diagrams failing in the web editor in 2020 and 2022. One person also had trouble with the same diagram on the command line.",
      "One of those reports",
      "https://github.com/dreampuf/GraphvizOnline/issues/30",
    ],
    [
      "Does Graphviz Online always use the latest Graphviz?",
      "**The web editor includes its own copy of Graphviz.** A new version of the drawing engine won’t change the site until the editor updates its copy. Check the layout again if you switch between the web editor and an installed version.",
      "The drawing engine included with Graphviz Online",
      "https://github.com/dreampuf/GraphvizOnline/blob/master/viz-global.js",
    ],
  ],
  reports: [
    {
      name: "OmniGraffle",
      love: "**Control and polish.** One user calls it a favorite for arranging diagrams by hand. Another misses it after leaving the Mac.",
      miss: "**Sharing with people who don’t have a Mac.**",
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
      name: "Graphviz Online",
      love: "**Quick answers.** Paste in a list and see the picture, without thinking about where anything goes.",
      miss: "**Support for large diagrams.** Two older reports describe large diagrams that wouldn’t draw in the browser.",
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
      ],
    },
  ],
};
