import { clipSlide, excalidrawPlan, graphvizEdit } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const omnigraffleAlternatives: AlternativesGuide = {
  slug: "omnigraffle",
  lead: "A network map and a floor plan both start with lines and shapes. What you need from an OmniGraffle alternative depends on **who decides where each line goes**.",
  overview:
    "Excalidraw lets guests draw without an account but can’t open OmniGraffle files. Graphviz Online takes DOT text, and we found no DOT export in OmniGraffle.",
  original: {
    intro:
      "OmniGraffle suits **diagrams and plans that need precise placement**. It runs on Apple devices only.",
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
        "OmniGraffle is the choice for Mac users who care about **precision, scale and polish**, though its features here come from Omni’s pages and users apart from our DOT import check.",
      good: [
        "**Scale drawing and layers are built in.** Omni’s documentation shows setting real-world drawing scale and putting labels on separate layers on a canvas.",
        "**Automatic layouts stay editable by hand.** Omni says the Graphviz engine can arrange a tangle of nodes first, and then you drag individual boxes to tidy crowded junctions.",
        "**Owners praise its polish.** One owner calls it their favorite ever for hand-laid diagrams, and another still misses it years after leaving macOS.",
      ],
      bad: [
        "**It locks you into Apple hardware.** OmniGraffle runs only on Mac, iPhone and iPad, so colleagues on Windows get pictures, PDFs or older Visio exports from Pro.",
        "**Key exports sit behind the Pro tier.** SVG export, Visio support, tables and presentation mode all require Pro, which adds $100 to the one-time Mac price.",
        "**One-time purchases split Mac and iPad.** A one-time Mac purchase doesn’t include the iPhone and iPad app.",
      ],
      quotes: [
        {
          kind: "good",
          emphasis: "it's my favorite ever",
          text: "When I need to hand-layout a diagram it's my favorite ever",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=30596419",
        },
        {
          kind: "good",
          emphasis: "a special kind of polished",
          text: "Draw.io is good, but Omni was a special kind of polished.",
          source: "Hacker News, 2021",
          url: "https://news.ycombinator.com/item?id=26493855",
        },
        {
          kind: "bad",
          emphasis: "I can never use it fully at work",
          text: "But its existence as a solo, mac-only, desktop-only app relegates it to my personal projects and I can never use it fully at work.",
          source: "Hacker News, 2022",
          url: "https://news.ycombinator.com/item?id=32867764",
        },
        {
          kind: "bad",
          emphasis: "it's not cross platform",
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
        "Excalidraw is a free whiteboard for sketching with colleagues. They can **join in a browser without creating an account**.",
      slides: [clipSlide(excalidrawPlan)],
      review: {
        intro:
          "Excalidraw trades OmniGraffle’s precision and polish for instant, cross-platform collaboration with no sign-up.",
        good: [
          "**Guests can draw without accounts.** Excalidraw lists end-to-end encrypted live collaboration on its free plan.",
          "**Flowcharts stay connected as you edit.** Drag a box to a new row and its attached arrows follow cleanly.",
          "**SVG export is free.** Both SVG and PNG export are in the free menu, whereas OmniGraffle reserves SVG for Pro.",
        ],
        bad: [
          "**There’s no drawing scale or formal polish.** You get no rulers or real-world units for floor plans, and one user warns its sketchy look feels unprofessional for customer-facing diagrams.",
          "**Existing OmniGraffle drawings don’t come over.** Excalidraw can’t open OmniGraffle files, and an SVG exported from OmniGraffle arrived as one flat, uneditable picture.",
          "**Managing multiple drawings is clumsy.** The free editor keeps one drawing in browser storage, which clearing browser data can erase.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "default colors are perfect for me",
            text: "It is not as powerful as draw.io or something, but its small set of tools and default colors are perfect for me when I need to sketch a diagram…",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40848312",
          },
          {
            kind: "good",
            emphasis: "my quick go-to option",
            text: "I tend to switch between different digital boards, and I often find that Excalidraw is my quick go-to option.",
            source: "TidBITS Talk, 2025",
            url: "https://talk.tidbits.com/t/dia-browser-debuts-with-contextual-ai-chat-but-arc-users-feel-left-behind/31325/8",
          },
          {
            kind: "bad",
            emphasis: "really a very basic drawing program",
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
        "Graphviz Online **arranges a network for free from a list of connections**. It suits diagrams you can describe in text, especially if you already have a spreadsheet.",
      slides: [
        clipSlide(graphvizEdit),
        {
          src: "/store-preview/guides/omnigraffle-alternatives/circle-graphviz.webp",
          alt: "Eighteen airports placed in a circle in Graphviz Online, with lines for the airline routes between them",
          credit: works.airlines,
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
        },
      ],
      review: {
        intro:
          "Graphviz Online gives you the same automatic layout engine OmniGraffle uses, free in any browser, if you’re willing to write connections as plain text.",
        good: [
          "**Switching layouts doesn’t mean redrawing.** The same DOT list of connections can render as a circle, a clustered network or a spread-out graph.",
          "**Other tools can generate the diagram for you.** A spreadsheet or statistics program can write out the DOT connection list for you to paste straight in.",
          "**No account or Mac is required.** You get OmniGraffle’s underlying layout engine in any browser for free.",
        ],
        bad: [
          "**You can’t nudge a single box or label.** Unlike OmniGraffle, every tweak has to be typed in DOT text or solved by switching layout algorithms.",
          "**You can’t drag a line out of the way.** Some lines in our flowchart took long detours. You control the styling through text and can try a different layout.",
          "**Very large networks can fail in the browser.** One user reported a large diagram failing in the web editor, so test a slice first.",
        ],
        quotes: [
          {
            kind: "good",
            emphasis: "always found it great",
            text: "For those working with DOT I've always found it great to be able to copy-paste it right onto a webpage and see the results.",
            source: "Hacker News, 2020",
            url: "https://news.ycombinator.com/item?id=23476991",
          },
          {
            kind: "good",
            emphasis: "sketch out graphs quickly",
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
    heading: "Can I keep editing my OmniGraffle drawings?",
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
            { status: "missing", text: "Our SVG opened as a single picture" },
            "You’ll need to **redraw any shapes you want to edit separately**.",
          ],
        },
        {
          app: "Graphviz Online",
          cells: [
            { status: "missing", text: "Cannot open OmniGraffle files" },
            { status: "partial", text: "Takes DOT text only" },
            "You can’t drag boxes in Graphviz Online. Change the DOT text or try another layout. OmniGraffle lists partial support for DOT, but the one file we tried without an account didn’t open.",
          ],
        },
      ],
      caption:
        "Graphviz Online rejected both OmniGraffle drawings we tried. OmniGraffle lists DOT as an import format only.",
    },
    body: "**Treat a move off OmniGraffle as a redraw, and export a finished PDF or picture for readers** whenever the original still needs to stay editable.",
    evidence: {
      label: "Excalidraw’s plans for migration tools",
      href: "https://plus.excalidraw.com/roadmap",
    },
  },
};
