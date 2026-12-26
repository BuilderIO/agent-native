import {
  clipSlide,
  effectcraftGraph,
  effectcraftIntro,
  hyperframesFilm,
} from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const afterEffectsAlternatives: AlternativesGuide = {
  slug: "after-effects",
  lead: "**After Effects is still the app to keep if clients send you project files or your look depends on plug-ins.** For titles and graphics you make for yourself, EffectCraft offers a familiar timeline for free, and HyperFrames builds videos from web pages that an AI agent can write.",
  overview:
    "**EffectCraft** works like After Effects on a timeline, with layers, keyframes and a speed graph. **HyperFrames** turns a web page into a video, so one template can be remade with new words or numbers. **Neither runs After Effects plug-ins or reopens a client’s .aep as layers you can trust.**",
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
        "After Effects is the standard that clients and templates assume, so its layers and keyframes can travel with the finished movie when someone needs to change the timing later.",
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
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=47485960",
          kind: "good",
        },
        {
          text: "But the simplicity of After Effects is really nice and it has like every plugin in existence.",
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
          a: "**It depends on how much you lean on effects.** One person who’s looked at lots of rivals thinks Resolve could replace Premiere but still hasn’t found a replacement for After Effects. Try rebuilding one of your usual shots before you cancel.",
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
        "EffectCraft is an open-source compositor for Mac, Windows, Linux and the browser. **The layers, keyframes and Graph Editor will feel familiar.** Get installs the 0.26.0 web edition.",
      unique:
        "**EffectCraft’s import guide lists support for .aep and .aepx projects.** It describes a warning before import so you can check which effects you’ll need to rebuild. After we chose the missing clips again and saved our 20 test projects, eight lost video layers in EffectCraft and the other 12 showed color bars in After Effects. Render finished shots in After Effects first.",
      good: "EffectCraft’s documentation lists track mattes, motion blur, tracking, keying and 3D cameras. Its command-line tool can export **a transparent ProRes 4444 title** for compositing elsewhere.",
      bad: "**EffectCraft’s makers call it an alpha and don’t recommend it for paid client work yet.** It can’t run After Effects plug-ins or load .ffx presets, so a look built on a paid plug-in or a preset pack needs rebuilding. Memory use while rendering is a known sore spot too.",
      slides: [
        clipSlide(effectcraftIntro),
        {
          src: "/store-preview/guides/after-effects/effectcraft-graph.webp?v=e81e04fa06",
          width: 1440,
          height: 900,
          alt: "EffectCraft 0.26.0 showing the Signal Sweep animation with the Speed graph and velocity handles open below the timeline",
        },
        clipSlide(effectcraftGraph),
      ],
      review: {
        intro:
          "EffectCraft is the closest free match for After Effects’ way of working, and the place to start a new project rather than finish a client’s.",
        good: [
          "**Titles can sit over other footage.** EffectCraft’s command-line tool exports a transparent ProRes 4444 title that you can lay over a finished clip in your editor.",
          "**Its documented toolset is broad.** EffectCraft’s documentation lists track mattes, motion blur, tracking, keying and 3D cameras.",
          "**It runs where After Effects won’t.** One person uses it because their macOS is too old for newer versions of After Effects.",
        ],
        bad: [
          "**H.264 can fail in the edition Get installs.** In EffectCraft’s web edition 0.26.0, all three H.264 exports failed without producing a video. ProRes worked.",
          "**Long renders need plenty of memory.** A one-minute 1080p export with the Mac command-line tool peaked at about 8 GB of memory using software rendering.",
          "**Plug-in looks don’t come along.** EffectCraft can’t run After Effects plug-ins, so a shot that depends on one has to be rendered in After Effects first.",
        ],
        quotes: [
          {
            text: "I am really liking EffectCraft! It works great for me.",
            source: "GitHub, 2026 (not included in the count)",
            url: "https://github.com/storytold/effectcraft/issues/1845",
            kind: "good",
          },
          {
            text: "EffectCraft has been a game changer for those of us working on older macOS versions who can't run newer versions of After Effects.",
            source: "GitHub, 2026 (not included in the count)",
            url: "https://github.com/storytold/effectcraft/issues/1542",
            kind: "good",
          },
          {
            text: "When rendering with the GPU, VRAM use climbs with every frame rendered and is not released.",
            source: "GitHub, 2026 (not included in the count)",
            url: "https://github.com/storytold/effectcraft/issues/879",
            kind: "bad",
          },
          {
            text: "In windows it performs just like AE or even better it's fast and snappy but in linux oh lord there is always a delay when draging around…",
            source:
              "GitHub, 2026, from someone who finds it snappy on Windows (not included in the count)",
            url: "https://github.com/storytold/effectcraft/issues/3378",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Is EffectCraft ready for client work?",
            a: "**No, not yet.** Its makers call it an alpha and advise against it. It’s a better fit for your own channel, where a late video only annoys you.",
            sources: [
              [
                "EffectCraft on GitHub",
                "https://github.com/storytold/effectcraft",
              ],
            ],
          },
          {
            q: "Can EffectCraft open .mogrt templates?",
            a: "**No, not at the moment.** Someone has asked for it. If you rely on templates for lower thirds and captions, you’d have to rebuild them.",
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
      bad: "**HyperFrames isn’t a compositor.** Its tools can follow a hand or locate a face. There is no general motion tracker, .aep importer, After Effects expressions or green-screen keyer. You can drag, resize and nudge things on screen, but some of the motion can only be changed in code.",
      slides: [clipSlide(hyperframesFilm)],
      review: {
        intro:
          "HyperFrames is less an After Effects replacement than a way to automate videos you make again and again.",
        good: [
          "**A weekly chart becomes one template.** HyperFrames’ documentation shows how to give a template new values, so the numbers change while the layout and motion stay.",
          "**An AI agent can do the editing.** The animation lives in a web page, so a coding agent can change a title or adjust its timing.",
        ],
        bad: [
          "**After Effects expressions need rewriting.** HyperFrames uses JavaScript to control motion.",
          "**MP4 export failed in the edition Get installs.** On a Mac, both tries in the 0.10.42 editor stopped because it couldn’t find or download Chrome. The command line made MP4s.",
          "**HyperFrames Studio asks you to sign in.** That goes for both the website and the desktop app. HeyGen says its free command line tool and the browser editor it opens work without an account.",
        ],
        quotes: [
          {
            text: "It needed a lot of polishing after that, but the start was the 80% I needed to make this feel possible.",
            source: "Hacker News, 2026, on a video for their own app",
            url: "https://news.ycombinator.com/item?id=50121790",
            kind: "good",
          },
          {
            text: "…editing in timeline is painfully slow - and it is still useful for small edits as you know.",
            source: "GitHub, 2026, on Linux (not included in the count)",
            url: "https://github.com/heygen-com/hyperframes/issues/6927",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can I edit a whole video in HyperFrames?",
            a: "**Yes, but try your own footage first.** One person finished a whole video in HyperFrames but found the timeline painfully slow on Linux.",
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
        "Render finished shots in After Effects before moving an unfinished project.",
      columns: ["After Effects project (.aep)", "What to expect"],
      rows: [
        {
          app: "EffectCraft",
          cells: [
            { status: "partial", text: "13 of 16 matched on opening" },
            "All 16 published projects opened, but three differed from their composition data. In a separate test with 20 video projects we made, we had to choose the missing clips again. After saving, 8 projects had lost video layers and After Effects showed color bars in the other 12. In the one project we tried, putting the clip in the same folder as the project brought the video back.",
          ],
        },
        {
          app: "HyperFrames",
          cells: [
            { status: "missing", text: "Can’t open .aep" },
            "HyperFrames 0.10.42, the command-line version and the Studio editor it opens, has no way to open an After Effects project. We scanned its 762 installed files on Ubuntu 24.04.5 and found no .aep importer, FFmpeg has no .aep reader, and Studio’s Assets import accepts only video, image, audio and fonts. An animation exported with Bodymovin is a separate file, and we haven’t tested that route into HyperFrames. Render finished shots in After Effects first, or rebuild the animation.",
          ],
        },
      ],
      caption:
        "Changing only a title and one keyframe, and leaving the missing clips alone, kept the videos in all 20 projects when After Effects opened them.",
    },
    body: "**If you only want to change a title, leave the missing clips alone**, save a copy and open it on the computer where After Effects already finds the original’s clips. Arial titles can look slightly wider in EffectCraft’s web edition than in After Effects, but the saved files kept Arial.",
    evidence: {
      label: "What EffectCraft reads from an After Effects project",
      href: "https://github.com/storytold/effectcraft/blob/main/docs/aep-import.md",
    },
  },
};
