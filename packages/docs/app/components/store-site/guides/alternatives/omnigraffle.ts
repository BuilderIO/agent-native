import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const omnigraffleAlternatives: AlternativesGuide = {
  slug: "omnigraffle",
  lead: "OmniGraffle has made Mac diagrams look good for decades. The Mac app costs $149.99 to buy, or $129.99 a year with Pro included, and it only runs on Apple devices. How much of it do you use?",
  overview:
    "OmniGraffle does two jobs: you can draw by hand with great control, and it can untangle a messy diagram for you. Excalidraw covers quick drawing by hand. Graphviz Online covers the untangling. **Neither one draws to scale**, so floor plans and precise templates still need something like OmniGraffle.",
  original: {
    intro:
      "OmniGraffle is a precise drawing app for diagrams, wireframes and plans on the Mac, iPhone and iPad.",
    slides: [
      {
        src: "/store-preview/guides/omnigraffle-alternatives/process-omnigraffle.webp",
        alt: "A large, color-coded process diagram in OmniGraffle, with rulers along the edges",
        caption:
          "A large process diagram in OmniGraffle, lined up in columns. Maker’s own illustration, courtesy of the Omni Group.",
        source: "https://www.omnigroup.com/omnigraffle",
      },
      {
        src: "/store-preview/guides/omnigraffle-alternatives/wireframe-omnigraffle.webp",
        alt: "Three phone screens drawn in OmniGraffle, with a list of canvases and layers on the left",
        caption:
          "One OmniGraffle file can hold several canvases, each with its own layers. Maker’s own illustration, courtesy of the Omni Group.",
        source: "https://www.omnigroup.com/omnigraffle",
      },
      {
        src: "/store-preview/guides/omnigraffle-alternatives/inspector-omnigraffle.webp",
        alt: "OmniGraffle’s side panel with units, scale, grid and automatic layout settings beside a logo",
        caption:
          "OmniGraffle’s side panel sets the units, the scale and the automatic layout. Maker’s own illustration, courtesy of the Omni Group.",
        source: "https://www.omnigroup.com/omnigraffle",
      },
    ],
    review: {
      intro:
        "OmniGraffle **feels like a proper Mac drawing program**. Your pages and layers are listed on the left, the drawing sits in the middle with rulers along its edges, and a panel on the right holds exact sizes and distances. You can start with a few boxes and arrows and never open half of it.",
      good: [
        "**You can draw something real, to size.** Set the page so that one inch stands for one foot, and you can check that the sofa fits before you move it.",
        "**It does the untangling, then lets you finish.** Ask it to arrange a messy diagram, then drag the two boxes it got wrong. Excalidraw and Graphviz Online each give you only half of that.",
        "**It behaves like the rest of your Mac.** One customer who has paid since about 2004 says they’d never use it otherwise.",
      ],
      bad: [
        "**Your colleagues can’t change your file.** They’d need a Mac, an iPhone or an iPad, and a license of their own. Most people will get a picture or a PDF. Pro can also save a Visio file, in an older format.",
        "**The cheaper version leaves out things you may need.** SVG export, Visio files, tables and presenting all need Pro, which costs $100 more on the Mac.",
        "**Mac and iPad are sold separately.** If you buy once, Pro is $249.99 for the Mac and another $119.99 for iPhone and iPad. Only the yearly subscription covers all three.",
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
        "Excalidraw is a free whiteboard that makes every drawing look sketched by hand.",
      slides: [
        {
          src: "/store-preview/guides/omnigraffle-alternatives/board-excalidraw.webp",
          alt: "A late flight plan in Excalidraw, with colored rows for operations, crew and passengers",
          caption: "Excalidraw is comfortable for everyday flowcharts.",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/together-excalidraw.webp",
          alt: "The same plan in Excalidraw with a colleague’s named cursor beside a new sticky note",
          caption:
            "Two people on one Excalidraw drawing, with no account and no Mac needed.",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/style-excalidraw.webp",
          alt: "Excalidraw with one box selected and its color, line and font choices open on the left",
          caption:
            "Excalidraw shows its style choices when you select something.",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/export-excalidraw.webp",
          alt: "Excalidraw’s export window with PNG and SVG choices",
          caption:
            "Excalidraw saves SVG for free. OmniGraffle needs Pro for that.",
        },
      ],
      review: {
        intro:
          "Excalidraw is a blank page in your browser with one short row of tools across the top. Whatever you draw comes out wobbly, as if you’d used a marker on a whiteboard. After OmniGraffle’s panels and rulers, **there’s very little to look at**.",
        good: [
          "**Anyone can fix your drawing, on any computer.** Send a link and a colleague with a Windows laptop can move your boxes. They don’t need an account.",
          "**There’s no manual to read.** You drag shapes and join them with arrows, much as you do now. The arrows follow when you move a box.",
          "**You get a clean SVG for free.** It stays sharp at any size. In OmniGraffle, that takes the Pro version.",
        ],
        bad: [
          "**You can’t draw to size.** There are no rulers, no units and no layers, so a floor plan is out.",
          "**The wobble never quite goes away.** You can straighten lines and pick a plain font, but it won’t have OmniGraffle’s polish.",
          "**It keeps only one drawing at a time.** The free version holds a single page in your browser, and clearing the browser can erase it. Ten canvases would become ten frames on one big page, or ten files.",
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
            a: "Yes. Add any group of shapes to your library and drop it into a later drawing. The free version keeps that library in your browser. There are also free sets made by other people, as there are for OmniGraffle.",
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
            a: "Yes. Select a shape and choose the neatest line style, then pick the plain font for its text. That’s enough for most flowcharts, and the align and distribute buttons even out the spacing.",
            sources: [
              [
                "Excalidraw’s project page",
                "https://github.com/excalidraw/excalidraw",
              ],
            ],
          },
          {
            q: "Can I use Excalidraw for confidential diagrams?",
            a: "Yes, with care. A drawing you make alone stays in your browser, and live sessions are encrypted so Excalidraw’s server can’t read them. Anyone who has the live link can join, so send it privately.",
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
        {
          src: "/store-preview/guides/omnigraffle-alternatives/circle-graphviz.webp",
          alt: "Eighteen airports placed in a circle in Graphviz Online, with lines for the airline routes between them",
          caption:
            "Graphviz Online in a circle, which makes each city’s routes easier to follow. The routes come from Postgres Professional’s Airlines demo.",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/network-graphviz.webp",
          alt: "The same cities in Graphviz Online as a loose network, with linked cities close together",
          caption: "The same list in Graphviz Online as a network.",
        },
        {
          src: "/store-preview/guides/omnigraffle-alternatives/spread-graphviz.webp",
          alt: "The same cities in Graphviz Online, spaced out so that no two circles touch",
          caption:
            "Graphviz Online can also space things out so labels are easy to read.",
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
          "Graphviz Online is a plain page with a dark text box on the left and a drawing on the right. You write that London connects to Rome, line by line, and a map of all those links builds itself. **It’s a tool for untangling, not for decorating.**",
        good: [
          "**It arranges what you’d never do by hand.** We gave it the routes between 18 cities and it laid them out in a circle, then as a loose network, from the same list.",
          "**Other programs can write the list for you.** One researcher had their statistics software write out the links, then pasted them in to get a figure.",
          "**You get OmniGraffle’s automatic layout for free.** Both use the same engine to arrange a diagram. Here there’s no license and no account, and any computer will do.",
        ],
        bad: [
          "**You can’t reach in and fix it.** If one label lands badly, you change the text and hope. In OmniGraffle, you’d just drag it.",
          "**Everything is typed.** Colors, shapes and fonts are all words in a small language called DOT, and there are no buttons to help you learn them.",
          "**A very big map may not appear at all.** People have hit memory errors with large lists. Installing Graphviz on your own computer might not help either, so try part of your list first.",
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
            text: "I use this web viewer / editor for it to make dumb little diagrams a lot",
            source: "Bluesky, 2026",
            url: "https://bsky.app/profile/zyntaks.ca/post/3mbft7vpvu22w",
          },
          {
            kind: "good",
            text: "Also I use this tool to sketch out graphs quickly",
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=31240755",
          },
          {
            kind: "bad",
            text: "I really wish Graphviz had some smarter automatic layout algorithms.",
            source: "Hacker News, 2021",
            url: "https://news.ycombinator.com/item?id=28197158",
          },
          {
            kind: "bad",
            text: "I have been using graphviz/dot but it's just so damn frustrating.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=41447112",
          },
        ],
        questions: [
          {
            q: "Can I make a Graphviz map from a spreadsheet?",
            a: 'Yes, with a small formula. Put the two linked names in two columns, then use a third column to join them with an arrow, like "London" -> "Rome". Type digraph { above that column and } below it, paste it all in, and you have a map.',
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
            q: "Is it safe to put a private diagram in Graphviz Online?",
            a: "Yes, if you leave the Share button alone. That button sends your whole diagram through two outside services to make a short link. The page’s address holds your whole map too, so be careful where you paste it. To pass on something private, send a saved picture.",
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
};
