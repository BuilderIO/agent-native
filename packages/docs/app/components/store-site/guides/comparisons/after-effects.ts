import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const afterEffects: GuideData = {
  slug: "after-effects",
  grid: {
    apps: ["Adobe After Effects", "EffectCraft", "HyperFrames"],
    rows: [
      {
        id: "open-aep",
        name: "Opens After Effects projects",
        values: ["verified", "partial", "missing"],
        note: "EffectCraft’s import guide says it reads .aep and .aepx files and lists unsupported features before opening them. HyperFrames can’t read them, so render the pieces you need first or rebuild the animation.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/work-with-projects/after-effects-projects/projects.html",
          "https://github.com/storytold/effectcraft/blob/main/docs/aep-import.md",
          "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/packages/cli/src/utils/project.ts#L46-L72",
        ],
      },
      {
        id: "tracking",
        name: "Motion tracking",
        values: ["verified", "verified", "partial"],
        note: "HyperFrames can follow a hand and find a face, but it has no general tracker. EffectCraft can apply tracked movement to a layer.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/track-motion/tracking-stabilizing-motion-cs5.html",
          "https://github.com/storytold/effectcraft/blob/main/crates/engine/src/cmd/track.rs",
          "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/packages/cli/src/commands/measure/hands.ts#L35-L78",
        ],
      },
      {
        id: "titles",
        name: "Animated titles",
        values: ["verified", "verified", "verified"],
        note: "EffectCraft animates text layers on a timeline. HyperFrames animates text on a web page with a script.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/add-text/create-and-edit-text-layers/creating-editing-text-layers.html",
          "https://github.com/storytold/effectcraft",
          "https://hyperframes.heygen.com/concepts/compositions",
        ],
        tested: [1, 2],
      },
      {
        id: "easing",
        name: "Easing between keyframes",
        values: ["verified", "verified", "verified"],
        note: "EffectCraft has Easy Ease and a Graph Editor. HyperFrames has easing presets and a speed curve in its editor, or you can set easing in code.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/animation-keyframes/keyframe-interpolation.html",
          "https://github.com/storytold/effectcraft",
          "https://hyperframes.heygen.com/studio/canvas",
        ],
        tested: [1, 2],
      },
      {
        id: "expressions",
        name: "Layer expressions",
        values: ["verified", "verified", "missing"],
        note: "HyperFrames animates with JavaScript timelines. Expressions such as wiggle and loopOut have to be rewritten.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/work-with-expressions/expression-basics/expression-basics.html",
          "https://github.com/storytold/effectcraft",
          "https://hyperframes.heygen.com/guides/gsap-animation",
        ],
      },
      {
        id: "cameras",
        name: "3D cameras",
        values: ["verified", "verified", "verified"],
        note: "EffectCraft has cameras and lights for 3D layers. HyperFrames builds camera moves with Three.js.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/work-with-layers/camera-layer/cameras-lights-points-interest.html",
          "https://github.com/storytold/effectcraft",
          "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/docs/prompting/color-grading.mdx?plain=1#L557",
        ],
      },
      {
        id: "keying",
        name: "Green-screen keying",
        values: ["verified", "verified", "missing"],
        note: "HyperFrames can cut out people, but it has no color keyer of its own. Its guide sends you to FFmpeg.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/keying/keying.html",
          "https://github.com/storytold/effectcraft",
          "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/docs/prompting/color-grading.mdx?plain=1#L339-L346",
        ],
      },
      {
        id: "mp4",
        name: "MP4 export",
        values: ["verified", "verified", "verified"],
        note: "HyperFrames Studio’s browser download failed in our Store installation. With a browser already configured, the newer browser editor and command line both exported the film.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/render-and-export/export-h-264-from-the-after-effects/exporting-h264-from-the-after-effects-render-queue.html",
          "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/crates/project/src/render_queue.rs#L518-L522",
          "https://github.com/heygen-com/hyperframes",
        ],
        tested: [2],
      },
      {
        id: "mattes",
        name: "Track mattes",
        values: ["verified", "verified", "unknown"],
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/work-with-transparency-and-compositing/work-with-track-mattes-and-traveling-mattes/track-mattes-and-traveling-mattes.html",
          "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/README.md?plain=1#L103",
          "",
        ],
      },
      {
        id: "nesting",
        name: "Nested compositions",
        values: ["verified", "verified", "verified"],
        note: "In HyperFrames, one page can sit inside another.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/work-with-compositions/precomposing-and-nesting/precomposing-nesting-pre-rendering.html",
          "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/README.md?plain=1#L102",
          "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/docs/concepts/compositions.mdx",
        ],
        tested: [1],
      },
      {
        id: "motion-blur",
        name: "Motion blur",
        values: ["verified", "verified", "verified"],
        note: "It’s off in HyperFrames until you turn it on.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/assorted-animation-tools/assorted-animation-tools.html",
          "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/README.md?plain=1#L103",
          "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/docs/guides/motion-blur.mdx",
        ],
      },
      {
        id: "presets",
        name: "Animation presets",
        values: ["verified", "partial", "partial"],
        note: "Neither free app loads After Effects .ffx presets. EffectCraft includes 76 of its own, and HyperFrames has a large catalog of ready-made titles, transitions and effects.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/effects-and-animation-presets/effects-animation-presets-overview.html",
          "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/docs/gaps.md?plain=1#L66",
          "https://hyperframes.heygen.com/llms.txt",
        ],
      },
      {
        id: "plug-ins",
        name: "After Effects plug-ins",
        values: ["verified", "missing", "missing"],
        note: "Neither free app runs them. Render the shot in After Effects and bring it in as footage.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/work-with-other-applications/work-with-third-party-plug-ins/plug-ins.html",
          "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/docs/gaps.md?plain=1#L78",
          "https://github.com/heygen-com/hyperframes",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Adobe After Effects",
      love: "**People love that nothing else does motion graphics as well.** They also praise its plug-ins, its tutorials and how it works with Premiere Pro and Photoshop.",
      miss: "**They miss stability, speed and a fair price.** Crashes, heavy memory use and the subscription come up again and again.",
      quotes: [
        {
          text: "Replacing After Effects, no one has ever accomplished, even remotely close.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47485960",
        },
        {
          text: "The ecosystem around AE (plugins/tutorials/templates) is way too large and useful to disregard.",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41766680",
        },
        {
          text: "I spent all day working on a project in After Effects only for After Effects to crash and not want to open again for me and now my project is in the void. Pain.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/rnm1996.bsky.social/post/3mjn55ccc3s2t",
        },
        {
          text: "still reach for AE for motion graphics and some video things. Even though After Effects is super slow and doesn’t seem to get much faster with newer CPUs/GPUs, there’s nothing else that comes close.",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26753919",
        },
      ],
    },
    {
      name: "EffectCraft",
      love: "**One early user liked how close EffectCraft feels to After Effects.**",
      miss: "**One reviewer’s wiggle expression broke a layer.** EffectCraft pointed it out, and they rewrote it with plain math.",
      quotes: [
        {
          text: "Tried out EffectCraft, the clone of Adobe After Effects. Comped a 15 second clip and EffectCraft is surprisingly good. Workflow was almost entirely the same. A couple of little quirks, but nothing breaking. Very encouraging stuff.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/peteslattery.bsky.social/post/3mxrh5r5wac2h",
        },
        {
          text: "my first wiggle expression broke the sun rays layer. EffectCraft flagged it right away, but I had to rewrite it with plain math.",
          source: "Hashnode, 2026",
          href: "https://rainytech.hashnode.dev/effectcraft-review-tutorial-free-after-effects-alternative-tested-on-gta-6",
        },
      ],
    },
    {
      name: "HyperFrames",
      love: "**People love describing a video to an AI agent and getting it back.** They also like that it runs free on their own computer.",
      miss: "**They miss speed and a full editor.** One person found exports slower than a motion graphics app, and another still needs an editor for footage and sound.",
      quotes: [
        {
          text: "combination of Claude Opus 5.5 and Hyperframes has completely replaced Descript for me and then some. Now it's just telling an AI agent what to do to the video",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/jeffmnall.bsky.social/post/3n2yjb34cuc2v",
        },
        {
          text: "I tested it in a locked-down sandbox. Same project rendered twice, 11 minutes apart: byte-identical MP4, all 300 frames. The catch: 2-4x slower than a motion graphics app.",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/sidequestlab.bsky.social/post/3mzqkp46u6k2x",
        },
        {
          text: "HyperFrames already handles much of my graphics, but I still need a full editor for footage, audio, the final timeline and rendering",
          source: "Bluesky, 2026",
          href: "https://bsky.app/profile/telegramman.bsky.social/post/3mxkwsjdtec25",
        },
      ],
    },
  ],
  questions: [
    [
      "How much does After Effects cost?",
      "**It comes with an Adobe subscription, and there’s no one-time price.** Adobe changes its plans and offers often, so check its page before you decide. EffectCraft and HyperFrames are free.",
      "After Effects on Adobe’s site",
      "https://www.adobe.com/products/aftereffects.html",
    ],
    [
      "Can I send an EffectCraft project back to someone using After Effects?",
      "**Yes, but expect repairs.** We exported one .aep from EffectCraft in the browser. After we relinked the footage in After Effects, we saw black frames under both glowing titles. We switched off Glow only on the opening title, and the frame we checked came back. The copy also lost the color grade and a Light font style. Send a reference movie with the project.",
      "What EffectCraft writes to an .aep",
      "https://github.com/storytold/effectcraft/blob/main/docs/aep-export.md",
    ],
    [
      "Will my After Effects plug-ins work?",
      "**No. EffectCraft and HyperFrames can’t run them.** If a shot depends on one, render that shot in After Effects and bring it in as footage.",
      "What EffectCraft doesn’t support yet",
      "https://github.com/storytold/effectcraft/blob/main/docs/gaps.md",
    ],
    [
      "Which one can export a title with a transparent background?",
      "**All three can.** In EffectCraft, hide the background layer, then choose ProRes 4444 with RGB + Alpha in the Render Queue. In HyperFrames, leave the background empty and export a MOV for a video editor or a WebM for a web page. Use those formats instead of the standard H.264 MP4 if you need transparency.",
      "HyperFrames export formats",
      "https://hyperframes.heygen.com/guides/rendering",
    ],
    [
      "Can I use HyperFrames without knowing how to code?",
      "**You can describe the video and let an AI agent write it.** You’ll still get more from HyperFrames if you can read the HTML and change a line yourself.",
      "How HyperFrames works",
      "https://github.com/heygen-com/hyperframes",
    ],
    [
      "What should I ask a client for besides the .aep?",
      "**The footage, the fonts and a reference movie.** Use File > Dependencies > Collect Files in After Effects to gather the project and its footage. Ask separately for the font names and a movie so you can spot missing type or a layer that moved.",
      "Adobe’s guide to collecting files",
      "https://helpx.adobe.com/after-effects/desktop/render-and-export/basics-of-rendering-and-exporting/basics-rendering-exporting.html",
    ],
  ],
  takeaway:
    "**Choose EffectCraft** if you make titles, lower thirds and layered graphics for your own channel or company, and you’re tired of paying monthly for it. Start with something new and leave a deadline project where it is.\n\n**Choose HyperFrames** if you make the same video over and over with new words or numbers, or you already work with a coding agent.\n\n**Stay with After Effects** if clients send you .aep files, your look depends on paid plug-ins, or a late delivery costs more than the subscription.",
  method:
    "After Effects, EffectCraft and HyperFrames were compared on what each can do, what people say about them, what they cost and how actively they’re developed. Feature marks come from using the apps, from their source code and from Adobe’s own help pages. We combine firsthand opinions across sources. Bug trackers and support forums help us identify problems but don’t count toward a feedback grade.\n\nPerformance has no grade because the demanding jobs haven’t been timed on one Mac: opening a heavy project, jumping around it and exporting a minute of video. The memory figure for EffectCraft comes from exporting with its command line tool, and we didn’t measure the app itself. We exported EffectCraft’s H.264 film and the two identical HyperFrames files from the command line too. We used FFmpeg to check EffectCraft’s transparent title over a different clip.",
};
