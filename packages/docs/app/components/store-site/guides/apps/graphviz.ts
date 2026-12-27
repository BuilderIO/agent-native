import {
  clipSlide,
  graphvizEdit,
  graphvizFormat,
  graphvizNetwork,
  graphvizLayout,
  graphvizCircle,
} from "../clips";
import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const graphviz: AppGuide = {
  id: "graphviz",
  name: "Graphviz Online",
  path: "/apps/reviews/graphviz/",
  title:
    "Graphviz Online review 2027: A free OmniGraffle alternative for network diagrams",
  description:
    "Graphviz Online is a free page that arranges a map of connections from a typed list. Floor plans, wireframes and hand-placed labels are where OmniGraffle differs.",
  edition: "December 2026 · Graphviz Online in a browser",
  choice: "A free OmniGraffle alternative for network diagrams",
  reason:
    "Type the connections as a list and the layout is drawn for you. Moving a label or routing a line by hand is where the typed list stops helping.",
  verdict: {
    intro:
      "A map of airline routes can turn into a tangle of lines. The challenge is **following one route across the map** when Graphviz chooses where each city goes.",
    good: [
      "**Try several layouts without retyping a route.** A circle makes each city’s routes easier to trace, while a network groups neighboring cities.",
      "**Your list can come from somewhere else.** If the names are already in a spreadsheet, you add arrows, quotation marks and a line above and below the list. One researcher has a statistics program write the text.",
      "**Anyone with the link can edit a copy without an account.** Keep sensitive diagrams in a local file and the address private, because Share sends the diagram through two outside services.",
      "**Automatic layout is free.** OmniGraffle also uses Graphviz for layout and adds tools for finishing a drawing by hand.",
    ],
    bad: [
      "**You can’t drag a label out of the way.** Graphviz documents a way to pin shapes in some layouts, but you have to type their coordinates.",
      "**Flowcharts can be hard to follow.** Lines can cross a heading or take a long detour, and you can’t drag them clear.",
      "**Save a PNG or SVG before you go offline**, because the editor wouldn’t reload without a connection. There’s no PDF option, and you’ll need the DOT text for later edits.",
      "**Try part of a large map first.** One person reported in 2022 that a large diagram failed in the web editor.",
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
      src: "/store-preview/guides/graphviz-review/flowchart-graphviz.webp",
      alt: "A late flight plan in Graphviz Online, with groups for operations, crew and passengers",
    },
    clipSlide(graphvizLayout),
    clipSlide(graphvizEdit),
    clipSlide(graphvizNetwork),
    {
      src: "/store-preview/guides/graphviz-review/spread-graphviz.webp",
      alt: "The same cities in Graphviz Online, spaced out so that no two circles touch",
    },
    clipSlide(graphvizFormat),
    clipSlide(graphvizCircle),
  ],
  headline: "How does Graphviz Online feel after OmniGraffle?",
  body: "**In Graphviz Online you describe the connections in DOT and the editor lays out the diagram.** OmniGraffle gives you more control if each box needs to sit in a particular spot.",
  result:
    "Add a city to a Graphviz Online map by typing one line, and it finds a place for it.",
  snag: "Graphviz Online won’t let you drag a shape or label. Try another layout if a line crosses a heading.",
  comparison: "Features",
  tradeoff:
    "**Automatic layout gets you further with a route map than with a floor plan.** Graphviz Online can group connected cities. For precise placement of walls and doors, OmniGraffle offers rulers, layers and several canvases in one file.",
  compatibility: {
    heading: "Can I move diagrams between Graphviz Online and OmniGraffle?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Graphviz Online expects DOT text, so it can’t open OmniGraffle (.graffle) files directly.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "DOT text in (typed or imported list)",
          cells: [
            { status: "verified", text: "Drawn automatically" },
            "Type or paste the list, then pick a layout from the menu.",
          ],
        },
        {
          app: "DOT file into OmniGraffle",
          cells: [
            { status: "unknown", text: "Our file didn’t open" },
            "OmniGraffle lists support for only part of the DOT language. The one DOT file we tried without an Omni account wouldn’t open, and we couldn’t tell why.",
          ],
        },
        {
          app: "Diagram out (PNG or SVG)",
          cells: [
            { status: "partial", text: "PNG and SVG, no PDF" },
            "Send either one to anyone who only needs to see the map. In the Agent-Native Mac edition, **downloading a picture doesn’t work yet**, so use the website for that.",
          ],
        },
      ],
    },
    body: "OmniGraffle doesn’t list DOT as an export format. Going the other way, **OmniGraffle lists partial DOT support**, and the one DOT file we tried without an Omni account wouldn’t open.",
    evidence: {
      label: "Which parts of DOT OmniGraffle understands",
      href: "https://support.omnigroup.com/documentation/omnigraffle/mac/7.19/en/opening-and-importing-files-in-omnigraffle/",
    },
  },
  takeaway:
    "**Use Graphviz Online when you already have a list of connections** in a spreadsheet or a script. Keep the DOT text alongside the picture so you can update it.\n\nYou can’t drag a line clear of a label. **Stay with OmniGraffle for floor plans, wireframes and diagrams where every line needs to sit in a particular place.**",
  feedback:
    "We used Graphviz Online in a browser. An OmniGraffle trial required an account, so our comparison of its editing tools comes from the maker’s documentation and user reports.",
  method: [
    [
      "Graphviz Online’s user feedback isn’t graded yet. OmniGraffle’s user feedback sources are listed with its reports.",
    ],
    [
      "OmniGraffle is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We ran Graphviz Online’s web editor (ecaf161a) locally in Chrome 159 on a Mac. Its code sends the text you enter to the DOT parser. We entered the full text of two public .graffle files. Both gave a syntax error on the first line. A DOT diagram worked before and after each try. In that same offline browser copy, reloading while a syntax error was showing erased unsaved edits with no warning; we didn’t test other browsers or the Agent-Native Mac edition.",
    ],
    [
      "We compared eight layouts using the same 18 locations and 51 routes. Patchwork showed all 18 locations but none of the routes. The other seven showed every route.",
    ],
  ],
  original: "omnigraffle",
  notes: {
    connectors:
      "In OmniGraffle the line stays attached when you move a shape. In Graphviz Online you type the connections and can’t drag the shapes.",
    arrange:
      "Both use the same layout engine. OmniGraffle also lets you adjust the result by hand.",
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
      heading: "Can you make a dense network easier to read?",
      blocks: [
        {
          text: [
            "**You can change what stands out without rebuilding the diagram.** A circle puts every city around the edge, while a network layout groups connected cities together.",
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
          text: [
            "Try a few layouts before you move on. You can switch between them without editing the list.",
          ],
        },
        {
          text: [
            "**Avoid Patchwork if you need to see connections.** It showed the cities but left out every route.",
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
            "**Lines can cross a heading or take a long detour.** Placing boxes by hand in a manual editor can make a flowchart handoff between teams clearer.",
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
          ],
        },
        {
          text: [
            "**Groups and colors help distinguish teams.** Different shapes separate decisions from actions.",
          ],
        },
        {
          text: [
            "If a line crosses a heading, you can change the layout or the DOT text. In OmniGraffle you can adjust the line directly.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "exact",
      heading: "When is OmniGraffle better for precise layouts?",
      blocks: [
        {
          text: [
            "**Choose OmniGraffle if you need rulers, guides and a drawing scale.** Graphviz Online won’t let you drag shapes into place, though Graphviz documents how to pin them with coordinates in some layouts.",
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
        "Source: ",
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
      heading: "Can I show the route map without the code?",
      blocks: [
        {
          text: [
            "**You can hide the DOT text and give the map the whole window.** The circular layout makes it easy to trace routes from a city around the rim.",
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
            "The website can export a scalable SVG or a PNG, which comes out smaller on an ordinary screen. In the Agent-Native Mac edition, downloading a picture doesn’t work yet, so use the website for that.",
          ],
        },
        {
          text: [
            "For an editable copy, send the page address, which holds the DOT text and layout. The Share code uses two outside services to shorten the link, so send sensitive work privately as a file.",
          ],
        },
        {
          text: [
            "Bookmark your diagram or save the DOT text because the home page opens with a sample. **Fix any error before you reload.**",
          ],
        },
        {
          text: [
            "Reloading while a syntax error is showing can erase your latest edits with no warning.",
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
      "**Very large diagrams can fail in the browser.** One person reported in 2022 that a large diagram failed in the web editor.",
      "The report from 2022",
      "https://github.com/dreampuf/GraphvizOnline/issues/30",
    ],
    [
      "Does Graphviz Online always use the latest Graphviz?",
      "**The web editor includes its own copy of Graphviz.** A new version of the drawing engine won’t change the site until the editor updates its copy, so layouts can differ between the web editor and an installed version.",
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
      name: "Graphviz Online",
      love: "**Quick answers.** Paste in a list and see the picture, without thinking about where anything goes.",
      miss: "**Support for large diagrams.** One person reported in 2022 that a large diagram failed in the web editor.",
      quotes: [
        {
          emphasis: "always found it great",
          text: "For those working with DOT I've always found it great to be able to copy-paste it right onto a webpage and see the results.",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=23476991",
        },
        {
          emphasis: "I use it for quick diagrams all the time",
          text: "Thanks for your work on this tool, I use it for quick diagrams all the time.",
          source: "GitHub, 2024",
          href: "https://github.com/dreampuf/GraphvizOnline/issues/43",
        },
      ],
    },
  ],
};
