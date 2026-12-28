import { renderPerformance } from "../after-effects-render";
import { hyperframesWithoutCode } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const hyperframes: AppGuide = {
  performance: renderPerformance.summary,
  performanceText: renderPerformance,
  id: "hyperframes",
  name: "HyperFrames",
  path: "/apps/reviews/hyperframes/",
  title: "HyperFrames review: Can it replace After Effects in 2027?",
  description:
    "HyperFrames turns a web page into finished video, so the same animated template can be re-rendered with new words or numbers. Keep After Effects for compositing and .aep projects.",
  intro:
    "HyperFrames turns a web page into a video you can update with new words or numbers. **You may need the command line to export it.**",
  edition:
    "December 2026 · Based on HyperFrames documentation, source code and short MP4 exports",
  choice: "A free Adobe After Effects alternative for template-based videos",
  reason:
    "HyperFrames is for videos you’ll make again. One template can turn out a new version whenever the words or numbers change.",
  opensWithClip: true,
  slides: [],
  headline: "How different is HyperFrames from After Effects?",
  body: "**Expect to learn a new way of working, unless you already build web pages.** There’s a preview and a timeline, but the web page behind them is the real project.\n\nIf you don’t know HTML, an AI agent can make the changes.\n\n**HyperFrames fits videos you make again and again.** Compositing work stays in After Effects.",
  result:
    "**Plan to export from the command line.** That gave us working MP4s.\n\nIn the version you install here, export failed on a Mac because it couldn’t find or download Chrome.",
  snag: "**You’ll also need FFmpeg and a browser** for command-line exports. If you’ve never used a terminal, ask an AI agent to set them up.",
  comparison: "Features",
  tradeoff:
    "HyperFrames animates web graphics, including 3D scenes.\n\n**It has no green-screen keyer, no After Effects expressions and no way to open an .aep.** It can follow a hand or find a face, but not track anything you pick, so do your compositing elsewhere.",
  compatibility: {
    heading: "Can HyperFrames open After Effects projects?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Render the shots you must keep, then try a short MP4 before committing to a longer project.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "After Effects project (.aep)",
          cells: [
            { status: "missing", text: "Cannot open" },
            "HyperFrames takes video, images, audio and fonts. Render what you want to keep in After Effects and place it in HyperFrames as footage, or rebuild the animation as a page.",
          ],
        },
        {
          app: "Bodymovin-exported animation",
          cells: [
            {
              status: "verified",
              text: "Supports Lottie, per HeyGen",
              source:
                "https://github.com/heygen-com/hyperframes/blob/main/docs/concepts/frame-adapters.mdx",
            },
            "A Bodymovin export is a separate file. We haven’t tested that route.",
          ],
        },
        {
          app: "Project out as MP4 (command line)",
          cells: [
            { status: "partial", text: "Works; editor export failed" },
            "You’ll need FFmpeg and a browser. **Export failed on a Mac** in the version you install here.",
          ],
        },
      ],
    },
    body: "**To let a client change the animation, send the web project along with the movie.**",
    evidence: {
      label: "See how a HyperFrames project is put together",
      href: "https://hyperframes.heygen.com/concepts/compositions",
    },
  },
  takeaway:
    "**Choose HyperFrames if you keep making the same video with new words or numbers, or you already work with a coding agent.** Weekly charts, product updates and personalized intros suit it well.\n\nStay with After Effects for one-off pieces you shape by hand and eye, and for anything with green screen or real compositing.",
  feedback:
    "One developer got a first cut of a demo from an AI agent. Another user found it painfully slow to edit footage on Linux.",
  original: "after-effects",
  stories: [
    {
      kind: "story",
      id: "your-footage",
      heading: "Can you use your own footage, not just graphics?",
      blocks: [
        {
          text: [
            "**Yes. Your clips sit on a timeline under the title.** This short film has seven clips with a title over the first one.",
          ],
        },
        {
          text: [
            "The project is still a web page, so expect some changes to need code or an AI agent.",
          ],
        },
        {
          images: [
            {
              label: "HyperFrames",
              src: "/store-preview/guides/after-effects/hyperframes-main.webp",
              alt: "A short film in HyperFrames, with the title Arctic Norway over a snowy river valley and seven clips on the timeline",
              width: 3200,
              height: 2000,
            },
          ],
        },
      ],
      credit: [...creditParts([works.fjords])],
    },
    {
      kind: "story",
      id: "new-numbers",
      heading: "Can I update an animated chart without rebuilding it?",
      blocks: [
        {
          text: [
            "**A chart template can redraw the bars from new data.** In the ferry report, replacing the 2025 figures with the 2026 figures changes the year, labels and bar heights.",
          ],
        },
        {
          text: [
            "The layout stays put. You need the original template to do this, since an exported video can’t read the new figures.",
          ],
        },
        {
          images: [
            {
              label: "2025 numbers",
              src: "/store-preview/guides/hyperframes-review/hyperframes-chart-2025.webp",
              alt: "A bar chart titled Harbor ferry riders in HyperFrames, rising from 310 in January to 780 in June 2025",
              width: 2880,
              height: 1800,
            },
            {
              label: "2026 numbers",
              src: "/store-preview/guides/hyperframes-review/hyperframes-chart-2026.webp",
              alt: "The same bar chart with 2026 numbers, going from 520 in January to 870 in June",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "A template saves time on a weekly sales report or a personalized intro for each person on a list. If you only need the video once, building a template is extra work.",
          ],
        },
      ],
      credit: [
        "Source: ",
        {
          text: "how a HyperFrames project is put together",
          href: "https://hyperframes.heygen.com/concepts/compositions",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "without-code",
      heading: "Can you change a title without touching the code?",
      blocks: [
        {
          text: [
            "**Yes, for simple changes to words and type.** Click the title in the preview, and its settings open on the right.",
          ],
        },
        {
          text: [
            "You’ll find the words there, along with the font, size, weight and spacing.",
          ],
        },
        {
          images: [
            {
              label: "HyperFrames",
              src: "/store-preview/guides/hyperframes-review/hyperframes-title.webp",
              alt: "The title Harbor ferry riders selected in the HyperFrames preview, with its words, font, size and weight in the panel on the right",
              width: 2880,
              height: 1800,
            },
          ],
        },
        { text: ["Changing how things move can still mean opening the code."] },
      ],
      clip: hyperframesWithoutCode,
      credit: [
        "Source: ",
        {
          text: "editing in the HyperFrames canvas",
          href: "https://hyperframes.heygen.com/studio/canvas",
        },
        ".",
      ],
    },
  ],
  studies: {},
  method: [
    [
      "After Effects is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "We checked HyperFrames features against its documentation and source code. We rendered short MP4s with its command-line tool and tried MP4 export twice in the version you install here, version 0.10.42, on a Mac. Both tries failed because it couldn’t find Chrome or download its own copy.",
    ],
    [
      "For After Effects projects, we scanned the 762 installed files of version 0.10.42 on Ubuntu 24.04.5 (x86_64) and found no .aep importer, checked that FFmpeg has no .aep reader, and opened the Studio editor, whose Assets import accepts only video, image, audio and fonts. That covers the command-line version and the Studio editor it opens, not the separate desktop app.",
    ],
    [
      "HyperFrames can play Lottie animations exported from After Effects, which is a separate file.",
    ],
  ],
  verdict: {
    intro:
      "**HyperFrames** suits repeatable videos like weekly charts. The command line produced an MP4, but export failed in the installed Mac editor.",
    good: [
      "**Reuse a chart each week.** You pass new values into a template, so the figures change and the animation stays.",
      "**An agent can get you a long way in one go.** One person let theirs look around their app and asked for a demo video. It still needed a lot of polishing, but the first try did enough to make the video feel possible.",
      "**You can stay on your own computer.** The open-source command line tool and the browser editor it opens are free to use without signing in. You’ll need an account for HyperFrames Studio, on HeyGen’s website or in the app, and for HeyGen’s voices and avatars.",
    ],
    bad: [
      "**You may still want a full editor.** There is no green-screen tool for compositing work.",
      "**Some edits take code.** If you’re bringing over After Effects expressions such as wiggle, you’ll have to rewrite them in JavaScript.",
      "**Trimming by hand can be a chore.** One person who edited a whole video found the timeline painfully slow on a powerful Linux computer.",
    ],
  },
  notes: {
    keyframes: "Both can keyframe position, scale, rotation and opacity.",
    "open-aep":
      "HyperFrames can’t open an .aep. Render the shots you need in After Effects first, or rebuild the animation as a web page.",
    tracking:
      "HyperFrames can follow a hand and find a face. We found no general motion tracker.",
    titles: "HyperFrames animates text on a web page with code.",
    easing:
      "Use easing presets or the speed curve in the editor, or set the timing in code.",
    cameras: "HyperFrames uses Three.js for camera moves.",
    mp4: "HyperFrames made MP4s from the command line. In the version you install here, export failed on a Mac because it couldn’t find or download Chrome.",
    presets:
      "HyperFrames has ready-made titles, transitions and effects. It can’t load After Effects .ffx presets.",
    "plug-ins":
      "HyperFrames can’t run After Effects plug-ins. Render the shot in After Effects and bring it in as footage.",
  },
  questions: [
    [
      "Is HyperFrames free?",
      "**The part that makes videos on your own computer is.** It’s open source under the Apache license.",
      "HyperFrames plans",
      "https://hyperframes.studio/pricing",
    ],
    [
      "Do I need to know how to code to use HyperFrames?",
      "**No, but it helps.** You can describe a video to an AI agent and get a working project.\n\nBeing able to read the page and change a word yourself saves a lot of back and forth.",
      "Getting started with HyperFrames",
      "https://hyperframes.heygen.com/quickstart",
    ],
    [
      "Can I use HyperFrames without signing in?",
      "**Yes, with the command line tool.** It makes videos on your own computer and opens a local editor, with no account.\n\nThe Studio app asks for a free HeyGen account.",
      "Ways to use HyperFrames",
      "https://github.com/heygen-com/hyperframes",
    ],
    [
      "Can HyperFrames export a transparent title?",
      "**Yes, as MOV or WebM.** Leave the background empty, and choose MOV if it’s going into Premiere Pro, Final Cut Pro or DaVinci Resolve.\n\nAn MP4 fills the background in.",
      "HyperFrames export formats",
      "https://hyperframes.heygen.com/guides/rendering",
    ],
    [
      "What do I need before the first export?",
      "**FFmpeg and a browser.** Try a short clip before you commit to a longer project.",
      "HyperFrames requirements",
      "https://github.com/heygen-com/hyperframes",
    ],
    [
      "Can I get chapter times for the video description?",
      "**Yes, with the Copy chapters mod for HyperFrames.** It gives you a list of titles and times you can paste under the video.",
      "Mods for HyperFrames",
      "https://www.agent-native.com/apps/store/hyperframes/",
    ],
  ],
};
