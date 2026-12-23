import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const afterEffectsAlternatives: AlternativesGuide = {
  slug: "after-effects",
  lead: "EffectCraft puts layers and keyframes on a timeline much like the one in After Effects, while HyperFrames builds the animation from a web page. **What happens when a client wants the project file as well as the finished film?**",
  overview:
    "Choose EffectCraft if you make titles and layered graphics for your own channel or company. Choose HyperFrames if you make the same video over and over with new words or numbers. **Stay with After Effects if clients send you .aep files or your look depends on paid plug-ins.**",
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
        caption:
          "The Arctic Norway film in After Effects, with effect controls on the left and the layers along the bottom. Footage by anotherview, CC BY 3.0, through Wikimedia Commons.",
      },
      {
        src: "/store-preview/guides/after-effects/after-effects-graph.webp",
        alt: "A chart of daylight hours in After Effects with the Graph Editor open below it",
        caption:
          "The film’s daylight chart in After Effects. The curve in the Graph Editor makes the May bar rise slowly, then settle.",
      },
    ],
    review: {
      intro:
        "In After Effects you stack footage, text and shapes in layers, then make each one move. If a client needs to change the timing later, you can hand over the layers and keyframes along with the finished movie.",
      good: [
        "**Someone has probably made what you need.** One user says the plug-ins, tutorials and templates are too useful to give up.",
        "**You can fine-tune a movement.** In the Graph Editor, we could see exactly where our chart bar sped up and slowed down.",
      ],
      bad: [
        "**The subscription keeps running between jobs.** If you make an occasional title for your own channel, try rebuilding one in EffectCraft before you renew.",
        "**A project file alone may leave you with missing pieces.** Ask for the footage, fonts and plug-ins before you promise a delivery date.",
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
          a: "**It depends on how much you lean on effects.** One person who has looked at a lot of rivals thinks Resolve can replace Premiere, but found nothing with a library of effects as rich as After Effects. Try rebuilding one of your usual shots before you cancel.",
          sources: [
            [
              "A user on After Effects and Resolve",
              "https://news.ycombinator.com/item?id=40672470",
            ],
          ],
        },
        {
          q: "Is After Effects hard to learn?",
          a: "**It takes some time.** One former student recommends a free series that covers the tools and effects one at a time.",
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
        "**EffectCraft’s import guide lists support for .aep and .aepx projects.** It describes a warning before import so you can check which effects you’ll need to rebuild. We haven’t tried importing a client’s project.",
      good: "EffectCraft’s documentation lists track mattes, motion blur, tracking, keying and 3D cameras. We used EffectCraft’s 0.27.0 command-line tool on a Mac to export **a transparent ProRes 4444 title**.",
      bad: "**EffectCraft’s makers call it an alpha and don’t recommend it for paid client work yet.** It can’t run After Effects plug-ins or load .ffx presets, so a look built on a paid plug-in or a preset pack needs rebuilding. Memory use while rendering is a known sore spot too.",
      slides: [
        {
          src: "/store-preview/guides/after-effects/effectcraft-main.webp",
          alt: "A film about Arctic Norway open in EffectCraft, with a fjord in the viewer and titles and clips stacked in the timeline",
          caption:
            "EffectCraft keeps the layout you know: the picture on top, every layer and its timing below.",
        },
        {
          src: "/store-preview/guides/after-effects/effectcraft-graph.webp",
          alt: "The Graph Editor in EffectCraft showing the curve that makes a chart bar rise",
          caption:
            "EffectCraft has a Graph Editor, so you can shape exactly how a bar rises and settles.",
        },
        {
          src: "/store-preview/guides/after-effects/effectcraft-export-aep.webp",
          alt: "EffectCraft listing what an After Effects copy of the project will lose",
          caption:
            "Before EffectCraft saves an After Effects copy, it tells you what will be left out.",
        },
      ],
      review: {
        intro:
          "EffectCraft puts everything where After Effects taught you to look, from the layers at the bottom to the shortcuts. You can open it in a browser and try a title before you install anything. It’s a few months old, so keep your deadlines somewhere else for now.",
        good: [
          "**You can build a title sequence in the browser.** We animated titles and a chart in the 0.27.0 browser editor. Each bar had its own keyframes, so we could adjust its timing separately.",
          "**It gives an older Mac something to run.** One person uses it because their macOS is too old for newer versions of After Effects.",
        ],
        bad: [
          "**Try a short export before you start a big project.** Saving an H.264 MP4 failed in the 0.26.0 web edition Get installs. We made our one-minute MP4 with EffectCraft’s 0.27.0 command-line tool on a Mac. That export used about 8 GB of memory.",
          "**Repeated shapes mean repeated work.** Our chart had twelve bars, and each one was its own layer to fix.",
          "**A glow can turn an After Effects copy black.** We saved an .aep in EffectCraft’s browser editor, opened it in After Effects 27 and linked the footage again. The clips, titles, chart and keyframes were there, but both titles with a glow turned the whole picture black. Switching the glow off fixed the one we tried.",
        ],
        quotes: [
          {
            text: "I am really liking EffectCraft! It works great for me.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/effectcraft/issues/1845",
            kind: "good",
          },
          {
            text: "EffectCraft has been a game changer for those of us working on older macOS versions who can't run newer versions of After Effects.",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/effectcraft/issues/1542",
            kind: "good",
          },
          {
            text: "Ram keep filling up with every frame rendered and it reaches 100%",
            source: "GitHub, 2026",
            url: "https://github.com/storytold/effectcraft/issues/4403",
            kind: "bad",
          },
          {
            text: "In windows it performs just like AE or even better it's fast and snappy but in linux oh lord there is always a delay when draging around…",
            source: "GitHub, 2026, from someone who finds it snappy on Windows",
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
      bad: "**HyperFrames isn’t a compositor.** Its tools can follow a hand or locate a face. We found no general motion tracker, .aep importer, After Effects expressions or green-screen keyer in its documentation or code. You can drag, resize and nudge things on screen, but some of the motion can only be changed in code.",
      slides: [
        {
          src: "/store-preview/guides/after-effects/hyperframes-main.webp",
          alt: "The same Arctic Norway film open in HyperFrames’ browser editor, with the fjord in the preview and clips on the timeline",
          caption:
            "The same film in HyperFrames. There is a timeline, but the web page behind it is what you’re really editing.",
        },
        {
          src: "/store-preview/guides/after-effects/hyperframes-chart.webp",
          alt: "An animated chart of daylight hours over Arctic footage in HyperFrames’ browser editor",
          caption:
            "In HyperFrames this chart is code. Set it up as a template, and the next version starts with a new list of numbers.",
        },
      ],
      review: {
        intro:
          "HyperFrames turns a web page into a video. You describe the video to an AI agent, the agent writes the page, and HyperFrames films it frame by frame. There’s an app with a timeline as well, for when you’d rather move something by hand.",
        good: [
          "**One design can make a whole set.** We used the HyperFrames 0.10.62 command-line tool to make a daylight chart for three cities by changing the name and twelve numbers. Nothing had to be drawn again.",
          "**Exporting again can give you the very same file.** We gave the HyperFrames 0.10.62 command-line tool the same film twice. The two files were identical.",
        ],
        bad: [
          "**Your letters may change on the way out.** One title came out thinner than it looked in the preview. Adding a font file for each weight, and having the page load them, made the two match.",
          "**Try a short export before you commit.** In HyperFrames Studio 0.10.42 from the Store, both attempts to export an MP4 failed on our Mac while Studio tried to download Chrome. With a browser we’d set up beforehand, the 0.10.62 browser editor exported our one-minute film as a 1080p MP4.",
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
            source: "GitHub, 2026, with 4K camera footage on Linux",
            url: "https://github.com/heygen-com/hyperframes/issues/6927",
            kind: "bad",
          },
        ],
        questions: [
          {
            q: "Can I edit a whole video in HyperFrames?",
            a: "**Yes, but try your own footage first.** One person finished a whole video in HyperFrames but found the timeline painfully slow with 4K camera footage on Linux.",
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
    body: "**EffectCraft can read some parts of an .aep. HyperFrames can’t open the project file.** EffectCraft’s import guide says it reads .aep and .aepx files and flags unsupported features before opening them. We haven’t tried a client’s .aep. Layers, text, masks, expressions and most easing are meant to come across. **Third-party plug-ins don’t.** An animation exported with Bodymovin is a separate file. We haven’t tested that route into HyperFrames. For a finished shot, render the pieces you need from After Effects first, or rebuild the animation.\n\n**Check the titles before you hand off a project.** We saved one .aep in EffectCraft’s 0.27.0 browser editor. It warned that the color grade, vignette and Light font style would be lost. In After Effects we saw black frames under both glowing titles. We switched off Glow only on the opening title, and the frame we checked came back.\n\nWhichever you choose, ask for a reference movie along with the project. Compare it with your copy to spot a layer that moved.",
    evidence: {
      label: "What EffectCraft reads from an After Effects project",
      href: "https://github.com/storytold/effectcraft/blob/main/docs/aep-import.md",
    },
  },
};
