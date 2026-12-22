import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const graphviz: AppGuide = {
  id: "graphviz",
  name: "Graphviz Online",
  path: "/apps/reviews/graphviz/",
  title: "Graphviz Online review: Can it replace OmniGraffle?",
  description:
    "Some diagrams are too tangled to draw by hand. Think of airline routes, family trees or the parts of a computer system. OmniGraffle can arrange those for you, and so can this free page, because both use the same engine. Here’s where the free one stops.",
  edition: "December 2026 · Graphviz Online in a browser",
  choice: "A free, open-source page that arranges a map of connections for you",
  reason:
    "Graphviz Online is for untangling. **You list what connects to what, and it decides where everything goes.** OmniGraffle costs money because you can take over from there and finish the drawing by hand.",
  verdict: {
    intro:
      "Graphviz Online helps when you know what connects to what, but not how to draw it. You type the connections, one to a line, and it finds a place for everything. The page is bare, with a text box, a drawing and a short menu. **You can’t drag anything in the drawing**, so you save effort but give up control.",
    good: [
      "**One list gives you several pictures.** Type in some airline routes, and one menu turns them into a circle of cities, then a loose network. The circle makes each city’s routes easier to follow, and the network pulls neighbors together.",
      "**Your list can come from somewhere else.** If the names are already in a spreadsheet, you add arrows, quotation marks and a line above and below the list. One researcher has a statistics program write the text.",
      "**The page’s address holds the whole map.** Copy it, and whoever opens it gets the same map, ready to change, with no account. Leave the Share button alone if the map is private, because it sends everything through two outside services.",
      "**It’s free, and the engine is a good one.** OmniGraffle uses the same engine for its automatic layout, and buying that app for the Mac costs at least $149.99.",
    ],
    bad: [
      "**A shape or label in the wrong place is hard to move.** Some layouts let you type a position for a shape, but you’ll be guessing at numbers. People have asked to drag things instead, and you still can’t.",
      "**Flowcharts aren’t its strength.** We drew a plan with 13 steps. You could read it, but some lines took long loops and one ran through a heading. For steps people must follow, try Excalidraw.",
      "**Nothing is saved for you.** The plain page always opens with its own example, so bookmark your map’s address or keep the text in a file.",
      "**A very large map may not appear.** A few people have seen that happen. Installing Graphviz on your own computer might not help either, so try part of your list first.",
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
  body: "Graphviz Online is plain. There’s a dark text box on the left, a drawing on the right and a short menu above it. **“London connects to Rome” is one short line**, written in a small language called DOT. OmniGraffle’s maker describes tools, guides and panels for every detail. We haven’t used it ourselves. In Graphviz Online, colors and fonts take some reading, and there are no buttons to help. Drag the divider to give the map more room, or hide the text altogether.",
  result:
    "Add a city to a Graphviz Online map by typing one line, and it finds a place for it.",
  snag: "Graphviz Online won’t let you drag shapes or labels. If one label lands badly, you change the text and hope.",
  comparison: "Features",
  tradeoff:
    "The two apps overlap in one place, automatic arranging. **Everything you’d do by hand in OmniGraffle is missing from Graphviz Online**: dragging, measuring, layers and several canvases in a file. What you get instead is a free page that opens on any computer.",
  compatibility: {
    heading: "Can OmniGraffle open what you make in Graphviz Online?",
    body: "Maybe. **OmniGraffle’s maker says it opens DOT files, though it understands only part of the language.** Our one attempt, without an Omni account, failed, and we can’t say why. Try a small map first, and check any groups, which the maker’s list doesn’t mention. If it works for you, you can arrange a big map here for free and polish it there. You can’t come back the same way, because OmniGraffle doesn’t list DOT among the formats it saves. For everyone else, save a PNG or SVG.",
    evidence: {
      label: "Which parts of DOT OmniGraffle understands",
      href: "https://support.omnigroup.com/documentation/omnigraffle/mac/7.19/en/opening-and-importing-files-in-omnigraffle/",
    },
  },
  takeaway:
    "**Use Graphviz Online for maps of connections**, especially when the list already sits in a spreadsheet or a script. It’s free, and it does the part you’d enjoy least. **Stay with OmniGraffle for floor plans, wireframes and any drawing where you care about each line.** For everyday flowcharts, pick something else, such as Excalidraw. The page’s code hasn’t changed since March 2026, but your text opens in any Graphviz tool, so you won’t be stranded.",
  feedback:
    "Graphviz Online has too few reports for a grade. OmniGraffle’s grade draws on the Mac App Store and on Hacker News, where programmers gather. The App Store reviewers are harder on it. We haven’t used OmniGraffle ourselves, so what we say about it comes from its own pages and the people who use it. Some other grades are missing too, so there’s no overall grade.",
  original: "omnigraffle",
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
            "It can draw one, but this isn’t where it’s happiest. **A dozen steps come out readable, but some lines take long loops and one can run through a heading.** A process people must follow deserves better.",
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
        "Sources: ",
        {
          text: "OmniGraffle image courtesy of the Omni Group",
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
            "Not in any comfortable way. **You can type a position for some layouts, or ask for things to sit side by side**, but you’ll be guessing at numbers. OmniGraffle’s own pages and pictures show rulers, guides, units and scale next to its automatic layout. If you care where each thing sits, that’s the reason to pay for it.",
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
        "Sources: ",
        {
          text: "OmniGraffle image courtesy of the Omni Group",
          href: "https://www.omnigroup.com/omnigraffle",
        },
        ", ",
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
            "Yes, without an account. **Your whole map is stored in the page’s address**, so copy the address and whoever opens it gets the same map, ready to change. The Share button makes a shorter link, but it sends your map through two outside services to do that. Skip it for anything private.",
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
            "**Falls short:** Nothing else is saved. Bookmark the address or keep the text in a file, because the plain page always opens with its own example.",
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
      "**The basics take a few minutes**: name two things and put an arrow between them. Styling takes longer. An AI assistant can write a first version for you to edit.",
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
      "**Try part of it first.** A few people have seen very large maps fail in the browser version. You can also install Graphviz on your own computer, which reads the same text, but one reply to this report says a map that was too big failed there too.",
      "One of those reports",
      "https://github.com/dreampuf/GraphvizOnline/issues/30",
    ],
    [
      "Is Graphviz Online still maintained?",
      "**The page is quiet, and the engine isn’t.** The page’s code last changed in March 2026. Graphviz itself is a separate project that people still improve every week, but this page carries its own copy, so those changes don’t reach it by themselves.",
      "Recent changes to Graphviz",
      "https://gitlab.com/graphviz/graphviz/-/commits/main",
    ],
  ],
  reports: [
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
};
