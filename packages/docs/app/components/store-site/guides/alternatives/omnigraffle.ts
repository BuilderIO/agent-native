import { clipSlide, excalidrawPlan, graphvizEdit } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const omnigraffleAlternatives: AlternativesGuide = {
  slug: "omnigraffle",
  credits: [
    {
      text: "Graphviz picture: Graphviz Online can draw a flowchart, though the lines take long detours.",
    },
    {
      text: "Excalidraw clip: The launch plan is made up.",
    },
  ],
  lead: "Do you use OmniGraffle to place every shape yourself or to arrange a tangle of connections? **Excalidraw** and **Graphviz Online** each take on one of those jobs in a browser.",
  overview:
    "Excalidraw lets you place each box by hand; Graphviz Online draws a network from a list of connections. OmniGraffle’s Mac app combines automatic layout with precise adjustments and a drawing scale. Think about whether you place steps by hand, untangle connections or draw plans to measure. Then check what happens to your existing files, because Excalidraw can’t open them.",
  original: {
    intro:
      "OmniGraffle is a precise drawing app for diagrams, wireframes and plans on the Mac, iPhone and iPad.",
    slides: [
      {
        src: "/store-preview/guides/omnigraffle-alternatives/process-omnigraffle.webp",
        alt: "A large, color-coded process diagram in OmniGraffle, with rulers along the edges",
        source: "https://www.omnigroup.com/omnigraffle",
      },
      {
        src: "/store-preview/guides/omnigraffle-alternatives/wireframe-omnigraffle.webp",
        alt: "Three phone screens drawn in OmniGraffle, with a list of canvases and layers on the left",
        source: "https://www.omnigroup.com/omnigraffle",
      },
      {
        src: "/store-preview/guides/omnigraffle-alternatives/inspector-omnigraffle.webp",
        alt: "OmniGraffle’s side panel with units, scale, grid and automatic layout settings beside a logo",
        source: "https://www.omnigroup.com/omnigraffle",
      },
    ],
    review: {
      intro:
        "In the Omni Group’s examples, the canvases and layers sit on the left, rulers frame the drawing and a panel on the right holds exact sizes. **You can keep several versions of a plan in one file.**",
      good: [
        "**You can draw to scale.** OmniGraffle’s inspector lets you set what an inch on the page represents. You can check whether a sofa fits before you move it.",
        "**You can adjust an automatic layout.** The Omni Group describes using the Graphviz engine to arrange a diagram. You can then drag individual boxes to make a crowded junction easier to read.",
        "**You can separate parts of a drawing.** The Omni Group shows multiple layers on each canvas. Put labels on a layer of their own if you need the same plan with and without them.",
      ],
      bad: [
        "**Editing requires an Apple device.** OmniGraffle runs on Mac, iPhone and iPad. For colleagues on Windows, the Omni Group lists PDF export for sharing a finished page and the older Visio format in Pro.",
        "**SVG export requires Pro.** The Omni Group also reserves Visio support, tables and presentation mode for Pro. The one-time Mac purchase costs $100 more than Standard.",
        "**A Mac purchase leaves out the iPad.** The Omni Group sells the iPhone and iPad app separately. Its yearly subscription covers all three devices.",
      ],
      quotes: [
        {
          kind: "good",
          text: "When I need to hand-layout a diagram it's my favorite ever",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=30596419",
        },
        {
          kind: "good",
          text: "Draw.io is good, but Omni was a special kind of polished.",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=26493855",
        },
        {
          kind: "bad",
          text: "But its existence as a solo, mac-only, desktop-only app relegates it to my personal projects and I can never use it fully at work.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=32867764",
        },
        {
          kind: "bad",
          text: "Like I don't feel it was $150-$250 better than draw.io, especially since it's not cross platform.",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45601079",
        },
      ],
      link: ["Visit OmniGraffle", "https://www.omnigroup.com/omnigraffle"],
      questions: [
        {
          q: "Does one OmniGraffle license cover my Mac and my iPad?",
          a: "It depends how you pay. The $129.99 yearly subscription covers Mac, iPhone and iPad. If you buy once, the Mac app and the iPhone and iPad app are separate purchases.",
          sources: [
            [
              "OmniGraffle’s prices",
              "https://www.omnigroup.com/omnigraffle/buy/",
            ],
          ],
        },
        {
          q: "Will OmniGraffle run on my older Mac?",
          a: "It depends on your version of macOS. You need macOS 14 or newer. On an iPhone or iPad, you need version 16 or newer. Try the free 14-day trial before you pay.",
          sources: [
            [
              "OmniGraffle’s prices",
              "https://www.omnigroup.com/omnigraffle/buy/",
            ],
            ["OmniGraffle", "https://www.omnigroup.com/omnigraffle"],
          ],
        },
        {
          q: "Can I get my money back if OmniGraffle isn’t for me?",
          a: "Yes, within 30 days if you buy it once from the Omni Group. The offer is on its price page. Subscriptions are different: Omni’s support page says those aren’t refundable.",
          sources: [
            [
              "OmniGraffle’s prices",
              "https://www.omnigroup.com/omnigraffle/buy/",
            ],
            [
              "Omni’s refund policy",
              "https://support.omnigroup.com/our-refund-policy/",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    excalidraw: {
      intro:
        "Excalidraw is a free browser whiteboard for drawing with colleagues on other computers. It cannot open OmniGraffle files, so a switch means redrawing, not converting.",
      slides: [clipSlide(excalidrawPlan)],
      review: {
        intro:
          "**Most of the window belongs to the drawing.** The tools stay in one short row, and a selected box brings its own line, fill and lettering choices beside it, so the plan fills the screen.",
        good: [
          "**You can start without an account.** Excalidraw also lists live collaboration in the free editor.",
          "**Arrows follow the boxes.** Move a step to another row and the attached lines move with it.",
          "**The free editor offers SVG.** The same menu offers PNG. OmniGraffle lists SVG export under Pro.",
        ],
        bad: [
          "**There’s no drawing scale.** Excalidraw has no rulers or measurement units for checking whether a floor plan will fit.",
          "**Keep your OmniGraffle files.** Excalidraw can’t open them. When we dropped in an SVG saved from OmniGraffle, it arrived as one flat picture, so its shapes couldn’t be edited.",
          "**Free Excalidraw keeps one drawing in the browser.** Use a frame for each topic or save separate files. Clearing browser data can erase the current drawing.",
        ],
        quotes: [
          {
            kind: "good",
            text: "It is not as powerful as draw.io or something, but its small set of tools and default colors are perfect for me when I need to sketch a diagram…",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40848312",
          },
          {
            kind: "good",
            text: "For me, it's really close to perfection.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47571719",
          },
          {
            kind: "bad",
            text: "Yeah I used Excalidraw for a while, but once the novelty of the sketchy look wears off it's really a very basic drawing program.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40804699",
          },
          {
            kind: "bad",
            text: "It would have been great if Excalidraw made it easier to do manage multiple scenes.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47576890",
          },
        ],
        questions: [
          {
            q: "Can I save my own shapes to use again in Excalidraw?",
            a: "Yes. Excalidraw’s documentation describes saving a group of shapes to your library and reusing it in another drawing. The free editor keeps the library in your browser.",
            sources: [
              ["Excalidraw’s plans", "https://plus.excalidraw.com/pricing"],
              [
                "Excalidraw’s shape libraries",
                "https://libraries.excalidraw.com/",
              ],
            ],
          },
          {
            q: "Can I make Excalidraw’s lines straight?",
            a: "Yes. Select a shape and choose the neatest line style, then pick the plain font for its text.",
            sources: [
              [
                "Excalidraw’s project page",
                "https://github.com/excalidraw/excalidraw",
              ],
            ],
          },
          {
            q: "How can I share an Excalidraw drawing for viewing?",
            a: "Excalidraw says its live sessions are encrypted end to end. It also lists read-only links for people who only need to see the result.",
            sources: [
              [
                "Excalidraw’s project page",
                "https://github.com/excalidraw/excalidraw",
              ],
              ["Excalidraw’s plans", "https://plus.excalidraw.com/pricing"],
            ],
          },
        ],
      },
    },
    graphviz: {
      intro:
        "Graphviz Online is a free page that turns a list of connections into a finished map.",
      slides: [
        clipSlide(graphvizEdit),
        {
          src: "/store-preview/guides/omnigraffle-alternatives/circle-graphviz.webp",
          alt: "Eighteen airports placed in a circle in Graphviz Online, with lines for the airline routes between them",
          credit: {
            text: "Airlines demo database by Postgres Professional, MIT",
          },
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/network-graphviz.webp",
          alt: "The same airports in Graphviz Online as a loose network, with linked airports close together",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/spread-graphviz.webp",
          alt: "The same airports in Graphviz Online, spaced out so that no two circles touch",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/flowchart-graphviz.webp",
          alt: "The late flight plan in Graphviz Online, with groups for operations, crew and passengers",
          caption:
            "Graphviz Online can draw a flowchart, though the lines take long detours.",
        },
      ],
      review: {
        intro:
          "Graphviz Online puts your list on the left and the drawing on the right. You describe the connections in a text format called DOT. **Keep the DOT file alongside the picture** so you can add a route or change the layout later.",
        good: [
          "**You can try different layouts without redrawing.** The same list of airline routes gives you a circle of airports or a network that groups connected airports together.",
          "**Other programs can write the list for you.** One researcher had their statistics software write out the links, then pasted them in to get a figure.",
          "**You can use the same layout engine for free.** The Omni Group says Graphviz powers its automatic layouts. Graphviz Online lets you try them in a browser without an account.",
        ],
        bad: [
          "**You can’t drag a label out of the way.** You have to change the DOT text or try another layout. OmniGraffle lets you make that last adjustment by hand.",
          "**Everything is typed.** Colors, shapes and fonts are all words in a small language called DOT, and there are no buttons to help you learn them.",
          "**A large map can fail to draw.** One person reported in 2022 that a large diagram failed in the web editor. Try a section of your network before moving the whole map.",
        ],
        quotes: [
          {
            kind: "good",
            text: "For those working with DOT I've always found it great to be able to copy-paste it right onto a webpage and see the results.",
            source: "Hacker News, 2020",
            url: "https://news.ycombinator.com/item?id=23476991",
          },
          {
            kind: "good",
            text: "Also I use this tool to sketch out graphs quickly",
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=31240755",
          },
        ],
        questions: [
          {
            q: "Can I make a Graphviz map from a spreadsheet?",
            a: 'Yes, a spreadsheet can write the connection list for you. Two columns name the linked places and a third joins them, like "London" -> "Rome"; wrapped in digraph { … } that is a DOT map you can paste into Graphviz Online.',
            sources: [
              [
                "Graphviz on its language",
                "https://graphviz.org/doc/info/lang.html",
              ],
            ],
          },
          {
            q: "Can I use Graphviz Online for a flowchart?",
            a: "Yes, but it isn’t the best choice. Ours was readable, with a few lines that took long detours. Excalidraw is better when people have to follow the steps.",
            sources: [
              ["Graphviz Online", "https://dreampuf.github.io/GraphvizOnline/"],
            ],
          },
          {
            q: "What does Graphviz Online share?",
            a: "The page address can contain the whole diagram. Graphviz Online’s code shows that Share sends the text through two outside services to shorten the link. For a private map, keep the address and the DOT file within your team.",
            sources: [
              [
                "Graphviz Online’s code",
                "https://github.com/dreampuf/GraphvizOnline/blob/master/main.js",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you keep editing an OmniGraffle drawing if you switch?",
    table: {
      takeaway:
        "Keep the OmniGraffle file if the drawing still needs to change; treat the move as a redraw.",
      columns: [
        "OmniGraffle file",
        "Exported drawing / DOT list",
        "What to expect",
      ],
      rows: [
        {
          app: "Excalidraw",
          cells: [
            { status: "missing", text: "Cannot open OmniGraffle files" },
            { status: "missing", text: "Our SVG arrived as one flat picture" },
            "Shapes in that picture cannot be edited.",
          ],
        },
        {
          app: "Graphviz Online",
          cells: [
            { status: "unknown", text: "No DOT export found in OmniGraffle" },
            { status: "partial", text: "Takes DOT text only" },
            "You can’t drag boxes in Graphviz Online. Change the DOT text or try another layout. The one DOT file we tried in OmniGraffle, without an account, didn’t open.",
          ],
        },
      ],
      caption:
        "OmniGraffle lists support for DOT files, but we couldn’t verify a way to send editable diagrams in the other direction.",
    },
    body: "**Export a finished PDF or picture for readers** whenever the original must stay editable.",
    evidence: {
      label: "Excalidraw’s plans for migration tools",
      href: "https://plus.excalidraw.com/roadmap",
    },
  },
};
