import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const tldrawAlternatives: AlternativesGuide = {
  slug: "tldraw",
  lead: "tldraw and Excalidraw look like twins. Both are free, both open straight to a blank canvas, and both make a rough idea look friendly. So what would you gain by moving?",
  overview:
    "Mostly, freedom. **Excalidraw lets you draw with other people without anyone making an account**, and its code is open for any use. tldraw gives you separate pages for free, and signing in adds comments and a list of your boards.",
  original: {
    intro:
      "tldraw is a quick, polished whiteboard that’s also a toolkit for developers.",
    slides: [
      {
        src: "/store-preview/guides/tldraw/board-tldraw.webp",
        alt: "A plan for late flights in tldraw, with three teams and arrows between their steps.",
        caption: "tldraw gives a plan for late flights neat, even lines.",
      },
      {
        src: "/store-preview/guides/tldraw/pen-tldraw.webp",
        alt: "A red pen circle around one decision in tldraw.",
        caption: "tldraw’s pen circles the hard question.",
      },
      {
        src: "/store-preview/guides/tldraw/style-tldraw.webp",
        alt: "One selected box and the style panel in tldraw.",
        caption: "tldraw keeps color, fill and size in one small panel.",
      },
      {
        src: "/store-preview/guides/tldraw/export-tldraw.webp",
        alt: "tldraw’s menu for saving a board as an image.",
        caption: "tldraw saves the whole board as an image.",
      },
    ],
    review: {
      intro:
        "tldraw opens to an empty canvas with a small bar of tools at the bottom and a panel of colors on the right. Boxes and arrows come out clean, with rounded corners and friendly handwriting. **You can start drawing before you’ve read a single word.**",
      good: [
        "**It’s made with pens in mind.** tldraw’s documentation says lines thicken as you press harder. In 2023, one person with a drawing tablet was keeping daily notes in it. Excalidraw responds to pressure too.",
        "**A free account adds what others charge for.** You get comments, a list of your boards and look-only links that stay up to date. Excalidraw puts all three behind its paid plan.",
        "**Your boards don’t have to live online.** The free desktop app keeps each board as a file on your computer, and it doesn’t need an account.",
      ],
      bad: [
        "**Signing up can cost you a drawing.** Without an account, your drawing sits in the browser. One person signed up and lost everything they’d drawn before that, so save a file first.",
        "**You have to sign in to share.** Your guests don’t need accounts, but you do.",
        "**There are only twelve colors.** That’s fine for a sketch and awkward if you need to match a company’s logo.",
      ],
      quotes: [
        {
          kind: "good",
          text: "It has a nice nearly-hand-drawn feel that's casual and approachable for these kinds of sketches.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47303365",
        },
        {
          kind: "good",
          text: "I've been a happy user of tldraw as a whiteboard for ages.",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48941150",
        },
        {
          kind: "bad",
          text: "I just signed up to the tldraw cloud and lost all the files from browser storage :'(",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45300211",
        },
        {
          kind: "bad",
          text: "I love tldraw, but I'll admit that more than once I’ve had to go through my web history to find a project I forgot to bookmark",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=42484402",
        },
      ],
      link: ["Visit tldraw", "https://www.tldraw.com/"],
      questions: [
        {
          q: "Does tldraw work offline?",
          a: "Yes, with its free desktop app. The website is different. We cut the connection and reloaded tldraw.com, and it didn’t open.",
          sources: [
            [
              "tldraw on its desktop app",
              "https://tldraw.dev/blog/tldraw-office",
            ],
          ],
        },
        {
          q: "Can I save a tldraw board as a PDF?",
          a: "No, not directly. People have asked for a PDF export, and it isn’t there yet. tldraw does have a Print command, and most computers can save a print as a PDF.",
          sources: [
            [
              "The request for PDF export",
              "https://github.com/tldraw/tldraw/issues/10545",
            ],
            [
              "tldraw’s list of commands",
              "https://github.com/tldraw/tldraw/blob/main/packages/tldraw/src/lib/ui/context/actions.tsx",
            ],
          ],
        },
        {
          q: "Can a team run tldraw privately?",
          a: "Yes, though it’s new. tldraw office has a server you run on your own network, so your files stay on your machines. It’s an early preview, and the free license key lasts 90 days.",
          sources: [
            [
              "tldraw on its desktop app",
              "https://tldraw.dev/blog/tldraw-office",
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
          src: "/store-preview/guides/tldraw/board-excalidraw.webp",
          alt: "The same plan for late flights in Excalidraw, with a sketched look.",
          caption: "Excalidraw makes the same plan look drawn in pencil.",
        },
        {
          src: "/store-preview/guides/tldraw/pen-excalidraw.webp",
          alt: "A red pen circle around one decision in Excalidraw.",
          caption: "Excalidraw’s pen circles the same question.",
        },
        {
          src: "/store-preview/guides/tldraw/together-excalidraw.webp",
          alt: "A second person’s cursor and yellow note on an Excalidraw board.",
          caption:
            "Leo adds a note to Maya’s board in Excalidraw, with no account.",
        },
        {
          src: "/store-preview/guides/tldraw/export-excalidraw.webp",
          alt: "Excalidraw’s window for saving a board as an image.",
          caption: "Excalidraw shows you the picture before you save it.",
        },
      ],
      review: {
        intro:
          "Excalidraw is a blank page with one short row of tools across the top. Next to tldraw’s smooth curves, everything here looks scratched out in pencil. The two work so alike that **you’ll know what to do within a minute**.",
        good: [
          "**Nobody needs an account, including you.** Start a live session, send the link and draw together. In tldraw, whoever starts the board has to sign in.",
          "**Its makers say they can’t read a live session.** The drawing is scrambled before it leaves your browser, and the key travels in the link you send.",
          "**You can build it into something you sell.** Its license lets you use it in any product for free. tldraw needs a license key for anything live, even a free hobby project.",
        ],
        bad: [
          "**Free Excalidraw keeps one drawing at a time.** There’s no list of boards and there are no pages. Saving files is your job.",
          "**You can’t make one word bold.** There are no lists or links inside text either. tldraw has all of them.",
          "**Your tldraw boards won’t come across cleanly.** Paste one in and you only get the words. A saved SVG looks right, but it’s one flat picture.",
        ],
        quotes: [
          {
            kind: "good",
            text: "The draft style of Excalidraw helps me to express the idea of informality…",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40848312",
          },
          {
            kind: "good",
            text: "…the sketchy look makes it clear designs are rough and not blueprints, it's private and loads instantly.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47571719",
          },
          {
            kind: "good",
            text: "I closed a tab and reopened it and my drawing was still there, presumably from localStorage.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47571904",
          },
          {
            kind: "bad",
            text: "It would have been great if Excalidraw made it easier to do manage multiple scenes.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47576890",
          },
          {
            kind: "bad",
            text: "Yeah I used Excalidraw for a while, but once the novelty of the sketchy look wears off it's really a very basic drawing program.",
            source: "Hacker News, 2024",
            url: "https://news.ycombinator.com/item?id=40804699",
          },
        ],
        questions: [
          {
            q: "Can I send an Excalidraw link that people can only look at?",
            a: "Yes, but the free one is a snapshot. Change your drawing later and they’ll still see the old version. A look-only link that keeps up with your changes needs Plus.",
            sources: [
              [
                "Excalidraw’s project page",
                "https://github.com/excalidraw/excalidraw",
              ],
              ["Excalidraw’s plans", "https://plus.excalidraw.com/pricing"],
            ],
          },
          {
            q: "Can I move an Excalidraw drawing to tldraw later?",
            a: "Yes, and it goes better than the other way around. Copy your shapes and paste them into tldraw. Boxes, labels and arrows stay editable, though some fill colors turn gray.",
            sources: [
              [
                "Our earlier test",
                "https://www.agent-native.com/apps/alternatives/tldraw/",
              ],
            ],
          },
          {
            q: "Does Excalidraw work offline?",
            a: "Yes, once you’ve opened it in that browser. We reloaded it with no connection and could keep drawing, which tldraw.com wouldn’t let us do.",
            sources: [
              [
                "Excalidraw’s project page",
                "https://github.com/excalidraw/excalidraw",
              ],
            ],
          },
        ],
      },
    },
  },
};
