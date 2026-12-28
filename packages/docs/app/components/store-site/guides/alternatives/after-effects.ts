import {
  clipSlide,
  effectcraftArctic,
  effectcraftGraph,
  effectcraftIntro,
  hyperframesFilm,
} from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const afterEffectsAlternatives: AlternativesGuide = {
  slug: "after-effects",
  lead: "**Choose your finishing route before animating in EffectCraft.** Its command line exported transparent ProRes. Web H.264 failed.",
  quickTake:
    "**EffectCraft** suits titles for your channel from command line, not deadlines. **HyperFrames** remakes one template with new words. **Adobe After Effects** is needed for client .aep files and plug-ins.",
  overview:
    "EffectCraft works like After Effects on a timeline, with layers, keyframes and a speed graph. HyperFrames turns a web page into a video, so one template can be remade with new words or numbers. **Neither runs After Effects plug-ins or reopens a client’s .aep as layers you can trust.**",
  original: {
    intro:
      "After Effects is Adobe’s compositing and motion graphics app for Mac and Windows. **Its real advantage is everything other people have built for it**: plug-ins, templates, tutorials and clients who expect the project file.",
    unique:
      "After Effects is the only one of the three that can **run the original After Effects plug-ins** in a client’s .aep. You’ll need those plug-ins installed, along with the fonts and footage.",
    good: "After Effects puts tracking, keying, expressions and 3D cameras in one place, and **users praise the choice of plug-ins and tutorials**. You can shape the speed of a move in the Graph Editor.",
    bad: "**You can only rent After Effects, and the cost never ends.** An .aep alone may also leave you chasing the right footage, fonts and plug-ins.",
    slides: [
      {
        src: "/store-preview/guides/after-effects/after-effects-main.webp",
        alt: "A film about Arctic Norway open in After Effects, with effect controls on the left, the title over a snowy river and the layers along the bottom",
        credit: works.fjords,
      },
      {
        src: "/store-preview/guides/after-effects/after-effects-graph.webp",
        alt: "A chart of daylight hours in After Effects with the Graph Editor open below it",
      },
    ],
    review: {
      intro:
        "After Effects is **the standard that clients and templates assume**, so its layers and keyframes can travel with the finished movie when someone needs to change the timing later.",
      good: [
        "**Someone has probably made what you need.** One user says the plug-ins, tutorials and templates are too useful to give up, and nothing here comes close to that library.",
        "**Timing can be shaped precisely.** In the Graph Editor, you can see exactly where a chart bar speeds up and slows down.",
      ],
      bad: [
        "**The subscription keeps running between jobs**, which is hard to justify for an occasional title on your own channel.",
        "**It’s slow, even by its fans’ account.** One person who still relies on it calls it super slow and says newer computers don’t seem to help much.",
      ],
      quotes: [
        {
          text: "Replacing After Effects, no one has ever accomplished, even remotely close.",
          emphasis: "no one has ever accomplished, even remotely close",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47485960",
          kind: "good",
        },
        {
          text: "But the simplicity of After Effects is really nice and it has like every plugin in existence.",
          emphasis: "the simplicity of After Effects is really nice",
          source: "Hacker News, 2024",
          url: "https://news.ycombinator.com/item?id=39825939",
          kind: "good",
        },
      ],
      link: [
        "Visit After Effects",
        "https://www.adobe.com/products/aftereffects.html",
      ],
      questions: [
        {
          q: "Can DaVinci Resolve replace After Effects?",
          a: "**It depends on how much you lean on effects.** One person who’s looked at lots of rivals thinks Resolve could replace Premiere but still hasn’t found a replacement for After Effects.",
          sources: [
            [
              "A user on After Effects and Resolve",
              "https://news.ycombinator.com/item?id=40672470",
            ],
          ],
        },
        {
          q: "Is After Effects hard to learn?",
          a: "**It takes some time.** One former student recommends a YouTube series that covers the tools and effects one at a time.",
          sources: [
            [
              "A former student, with the video series",
              "https://news.ycombinator.com/item?id=34940102",
            ],
          ],
        },
      ],
    },
  },
  apps: {
    effectcraft: {
      intro:
        "EffectCraft is a free, open-source app for titles, motion graphics and effects shots. **The layers, keyframes and Graph Editor will feel familiar** if you know After Effects.",
      unique:
        "**EffectCraft is the only one of the two free apps that opens After Effects projects.** Relinking missing clips and saving dropped video layers or left color bars in our projects, so finished shots still have to be rendered in After Effects.",
      good: "EffectCraft covers much more than titles, with track mattes, motion blur, tracking, keying and 3D cameras. **Its command-line tool can export a title with a transparent background**, ready to lay over footage in your video editor.",
      bad: "**EffectCraft’s makers call it an alpha and don’t recommend it for paid client work yet.** It can’t run After Effects plug-ins or load .ffx presets, so a look built on a paid plug-in or a preset pack needs rebuilding. Long renders also need a lot of memory.",
      slides: [
        {
          src: "/store-preview/guides/after-effects/effectcraft-graph.webp?v=e81e04fa06",
          width: 1440,
          height: 900,
          alt: "EffectCraft showing the Signal Sweep animation with the Speed graph and velocity handles open below the timeline",
          caption: "The Speed graph open below the timeline.",
        },
        clipSlide(effectcraftArctic),
        clipSlide(effectcraftIntro),
        clipSlide(effectcraftGraph),
      ],
      review: {
        intro:
          "EffectCraft is the closest free match for After Effects’ way of working, and **the place to start a new project rather than finish a client’s**.",
        good: [
          "**Titles can sit over other footage.** EffectCraft’s command-line tool exported a transparent title that we could lay over a finished clip.",
          "**Tracked movement can drive a layer.** You can pin a title to something that moves, or key out a green screen behind it. We haven’t tried either.",
          "**It runs where After Effects won’t.** One person uses it because their macOS is too old for newer versions of After Effects.",
        ],
        bad: [
          "**MP4 export may fail.** H.264 MP4 export failed every time we tried in the edition Get installs; ProRes worked, though you’ll need to convert that large file before posting online.",
          "**Long renders need plenty of memory.** Without a graphics card, a one-minute film used about 8 GB at its peak, leaving little room for other apps on an 8 GB computer.",
          "**Plug-in looks don’t come along.** EffectCraft can’t run After Effects plug-ins, so a shot that depends on one has to be rendered in After Effects first.",
        ],
        quotes: [
          {
            text: "I am really liking EffectCraft! It works great for me.",
            emphasis: "I am really liking EffectCraft",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/effectcraft/issues/1845",
            kind: "good",
          },
          {
            text: "EffectCraft has been a game changer for those of us working on older macOS versions who can't run newer versions of After Effects.",
            emphasis: "has been a game changer",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/effectcraft/issues/1542",
            kind: "good",
          },
          {
            text: "my first wiggle expression broke the sun rays layer. EffectCraft flagged it right away, but I had to rewrite it with plain math.",
            emphasis: "broke the sun rays layer",
            source: "Hashnode, 2026",
            url: "https://rainytech.hashnode.dev/effectcraft-review-tutorial-free-after-effects-alternative-tested-on-gta-6",
            kind: "bad",
          },
          {
            text: "In windows it performs just like AE or even better it's fast and snappy but in linux oh lord there is always a delay when draging around…",
            emphasis: "there is always a delay",
            source: "GitHub, 2026, from someone who finds it snappy on Windows",
            url: "https://github.com/storytold/effectcraft/issues/3378",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Is EffectCraft ready for client work?",
            a: "**No, not yet.** Its makers call it an alpha and advise against it.\n\nIt’s a better fit for your own channel, where a late video only annoys you.",
            sources: [
              [
                "EffectCraft on GitHub",
                "https://github.com/storytold/effectcraft",
              ],
            ],
          },
          {
            q: "Can EffectCraft open .mogrt templates?",
            a: "**No, not at the moment.** Someone has asked for it.\n\nIf you rely on templates for lower thirds and captions, you’d have to rebuild them.",
            sources: [
              [
                "The request for .mogrt templates",
                "https://github.com/storytold/effectcraft/issues/1542",
              ],
            ],
          },
        ],
      },
    },
    hyperframes: {
      intro:
        "HyperFrames is an open-source video tool from HeyGen that turns web pages into finished video. **You write HTML, CSS and JavaScript, or ask an AI agent to**, and it renders every frame.",
      unique:
        "**Build one HyperFrames template, and new numbers make a new video.** A weekly chart or a set of personalized intros can come from a list instead of a folder of copies.",
      good: "HyperFrames can animate web graphics, including 3D scenes built with Three.js. **Because a project is plain text, a coding agent can write and revise it for you**, and you can track every change the way developers do.",
      bad: "**HyperFrames isn’t a compositor.** Its tools can follow a hand or locate a face, but there is no general motion tracker, .aep importer, After Effects expressions or green-screen keyer. You can drag, resize and nudge things on screen, but some of the motion can only be changed in code.",
      slides: [clipSlide(hyperframesFilm)],
      review: {
        intro:
          "HyperFrames is less an After Effects replacement than **a way to automate videos you make again and again**.",
        good: [
          "**A weekly chart becomes one template.** You give a template new values, so the numbers change while the layout and motion stay.",
          "**An AI agent can do the editing.** The animation lives in a web page, so a coding agent can change a title or adjust its timing.",
        ],
        bad: [
          "**After Effects expressions need rewriting.** HyperFrames uses JavaScript to control motion.",
          "**You may need the command line to get an MP4.** Export failed on a Mac in the editor Get installs, because it couldn’t find or download Chrome. The command line worked.",
          "**HyperFrames Studio asks you to sign in.** That goes for both the website and the desktop app. HeyGen says its free command line tool and the browser editor it opens work without an account.",
        ],
        quotes: [
          {
            text: "It needed a lot of polishing after that, but the start was the 80% I needed to make this feel possible.",
            emphasis: "the start was the 80% I needed",
            source: "Hacker News, 2026, on a video for their own app",
            url: "https://news.ycombinator.com/item?id=50121790",
            kind: "good",
          },
          {
            text: "…editing in timeline is painfully slow - and it is still useful for small edits as you know.",
            emphasis: "editing in timeline is painfully slow",
            source: "GitHub, 2026, on Linux",
            url: "https://github.com/heygen-com/hyperframes/issues/6927",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can I edit a whole video in HyperFrames?",
            a: "**Yes, though timeline editing can feel slow.** One person finished a whole video in HyperFrames but found the timeline painfully slow on Linux.",
            sources: [
              [
                "A user on editing a whole video",
                "https://github.com/heygen-com/hyperframes/issues/6927",
              ],
            ],
          },
          {
            q: "Do I have to pay HeyGen to use HyperFrames?",
            a: "**No.** The open-source version is free on your own computer.",
            sources: [
              ["HyperFrames plans", "https://hyperframes.studio/pricing"],
              [
                "HyperFrames on GitHub",
                "https://github.com/heygen-com/hyperframes",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can I open my old After Effects projects?",
    table: {
      takeaway:
        "Neither free app carries finished video projects across cleanly; render finished shots in After Effects first.",
      columns: ["After Effects project (.aep)", "What to expect"],
      rows: [
        {
          app: "EffectCraft",
          cells: [
            { status: "partial", text: "13 of 16 matched on opening" },
            "Projects open, though some differ and video clips need to be relinked; saving after relinking **dropped video layers or left After Effects showing color bars in our projects**. When After Effects showed color bars, putting the clips in the same folder as the project brought video back in the one project we tried.",
          ],
        },
        {
          app: "HyperFrames",
          cells: [
            { status: "missing", text: "Can’t open .aep" },
            "HyperFrames takes video, images, audio and fonts. Render finished shots in After Effects first, or rebuild the animation. We haven’t tried an animation exported with Bodymovin.",
          ],
        },
      ],
      caption:
        "Leaving missing clips alone for a small title or keyframe edit kept footage intact in all 20 of our projects back in After Effects.",
    },
    body: "**If you only want to change a title, leave the missing clips alone**, save a copy and open it on the computer where After Effects already finds the original’s clips. Arial titles can look slightly wider in EffectCraft than in After Effects, but the saved files kept Arial.",
    evidence: {
      label: "What EffectCraft reads from an After Effects project",
      href: "https://github.com/storytold/effectcraft/blob/main/docs/aep-import.md",
    },
  },
};
