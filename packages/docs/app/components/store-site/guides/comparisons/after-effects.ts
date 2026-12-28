import { afterEffectsTrial } from "../after-effects-performance";
import { renderTrial } from "../after-effects-render";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const afterEffects: GuideData = {
  slug: "after-effects",
  trial: afterEffectsTrial,
  gridIntro:
    "**All three can handle an animated title.** The gaps open up on effects shots, where HyperFrames has no green-screen keyer or general motion tracker.\n\nEffectCraft lists most of the same tools as After Effects, but it can’t load the plug-ins or .ffx presets your older projects may use.",
  additionalTrials: [renderTrial],
  grid: {
    apps: ["Adobe After Effects", "EffectCraft", "HyperFrames"],
    rows: [
      {
        id: "keyframes",
        name: "Animate with keyframes",
        values: ["verified", "verified", "verified"],
        note: "All three can keyframe position, scale, rotation and opacity.",
        sources: [
          "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/docs/aep-export.md?plain=1#L66",
          "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/docs/aep-export.md?plain=1#L66",
          "https://hyperframes.heygen.com/studio/canvas#animate-with-keyframes",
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
        id: "keying",
        name: "Green-screen keying",
        values: ["verified", "verified", "missing"],
        note: "HyperFrames can cut out people, but it has no color keyer of its own. You’d use FFmpeg for that.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/keying/keying.html",
          "https://github.com/storytold/effectcraft",
          "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/docs/prompting/color-grading.mdx?plain=1#L339-L346",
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
        id: "mattes",
        name: "Track mattes",
        values: ["verified", "verified", "partial"],
        note: "HyperFrames shows how to reveal a gradient through the shapes of letters using code. We couldn’t confirm that you can use another video track as the mask.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/work-with-transparency-and-compositing/work-with-track-mattes-and-traveling-mattes/track-mattes-and-traveling-mattes.html",
          "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/README.md?plain=1#L103",
          "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/docs/catalog/components/svg-mask-reveal.mdx?plain=1#L207-L301",
        ],
      },
      {
        id: "mp4",
        name: "MP4 export",
        values: ["verified", "verified", "partial"],
        tested: [1],
        note: "Test a short export first. EffectCraft 0.26.0 exported a 12-second 1080p MP4 in Chrome on a Mac. Three earlier attempts failed. HyperFrames made MP4s from the command line. Its Mac editor couldn’t find or download Chrome in our earlier test.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/render-and-export/export-h-264-from-the-after-effects/exporting-h264-from-the-after-effects-render-queue.html",
          "https://github.com/storytold/effectcraft/blob/c9339144c4ed1c5fc58292273b1c2c81c6116b58/crates/project/src/render_queue.rs#L518-L522",
          "https://hyperframes.heygen.com/guides/rendering",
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
        id: "open-aep",
        name: "Opens After Effects projects",
        values: ["verified", "partial", "missing"],
        note: "EffectCraft opens them and lists what it doesn’t support, though some differed on opening and relinking video broke all 20 of our saved projects. HyperFrames can’t open .aep files, so render finished shots or rebuild the animation.",
        sources: [
          "https://helpx.adobe.com/after-effects/desktop/work-with-projects/after-effects-projects/projects.html",
          "https://github.com/storytold/effectcraft/blob/main/docs/aep-import.md",
          "https://github.com/heygen-com/hyperframes/blob/929059f380980ee733dcf44edc1784ac25eabab1/packages/cli/src/utils/project.ts#L46-L72",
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
      love: "**Motion graphics nothing else matches.** Two people say no other app comes close. Another says its plug-ins, tutorials and templates are too useful to ignore.",
      miss: "**More speed.** One person calls it “super slow” and says newer computers don’t seem to help much.",
      quotes: [
        {
          text: "Replacing After Effects, no one has ever accomplished, even remotely close.",
          emphasis: "no one has ever accomplished, even remotely close",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47485960",
        },
        {
          text: "The ecosystem around AE (plugins/tutorials/templates) is way too large and useful to disregard.",
          emphasis: "way too large and useful to disregard",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=41766680",
        },
        {
          text: "still reach for AE for motion graphics and some video things. Even though After Effects is super slow and doesn’t seem to get much faster with newer CPUs/GPUs, there’s nothing else that comes close.",
          emphasis: "nothing else that comes close",
          source: "Hacker News, 2021",
          href: "https://news.ycombinator.com/item?id=26753919",
        },
      ],
    },
    {
      name: "EffectCraft",
      love: "**A way back in on an older Mac.** One person’s macOS can’t run newer versions of After Effects, and they call EffectCraft a game changer.",
      miss: "**One reviewer’s wiggle expression broke a layer.** EffectCraft pointed it out, and they rewrote it with plain math.",
      quotes: [
        {
          text: "EffectCraft has been a game changer for those of us working on older macOS versions who can't run newer versions of After Effects.",
          emphasis: "has been a game changer",
          source: "GitHub, 2026",
          href: "https://github.com/storytold/effectcraft/issues/1542",
        },
        {
          text: "my first wiggle expression broke the sun rays layer. EffectCraft flagged it right away, but I had to rewrite it with plain math.",
          emphasis: "broke the sun rays layer",
          source: "Hashnode, 2026",
          href: "https://rainytech.hashnode.dev/effectcraft-review-tutorial-free-after-effects-alternative-tested-on-gta-6",
        },
      ],
    },
    {
      name: "HyperFrames",
      love: "**A useful first draft.** One person said the first version made the job feel possible, though it still needed a lot of polishing.",
      miss: "**Faster timeline editing.** One person on Linux found it painfully slow, though still useful for small edits.",
      quotes: [
        {
          text: "It needed a lot of polishing after that, but the start was the 80% I needed to make this feel possible.",
          emphasis: "the start was the 80% I needed",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50121790",
        },
      ],
    },
  ],
  questions: [
    [
      "How much does After Effects cost?",
      "**It comes with an Adobe subscription, and there’s no one-time price.** Adobe changes its plans and offers often, while EffectCraft and HyperFrames are free.",
      "After Effects on Adobe’s site",
      "https://www.adobe.com/products/aftereffects.html",
    ],
    [
      "Can I send an EffectCraft project back to someone using After Effects?",
      "**Not safely if it has video in it.** Reconnecting missing clips and saving dropped video layers or left color bars in all 20 of our projects back in After Effects.\n\nFor a title-only change, leaving the missing clips alone kept the videos in all 20 projects.",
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
      "**All three can.** In EffectCraft, hide the background layers and export ProRes 4444; that worked from the command line on a Mac, though we haven’t tried it in the edition Get installs.\n\nIn HyperFrames, leave the background empty and export a MOV for a video editor or a WebM for a web page.\n\nUse those formats instead of the standard H.264 MP4 if you need transparency.",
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
      "**The footage, the fonts and a reference movie.** Use File > Dependencies > Collect Files in After Effects for the project and footage, and ask separately for font names and a reference movie to spot missing type or shifted layers.",
      "Adobe’s guide to collecting files",
      "https://helpx.adobe.com/after-effects/desktop/render-and-export/basics-of-rendering-and-exporting/basics-rendering-exporting.html",
    ],
  ],
  takeaway:
    "**Choose EffectCraft for titles, lower thirds and layered graphics** on your own channel, if you’re tired of paying monthly. Its makers still call it an alpha and don’t recommend it for deadline work yet.\n\n**Choose HyperFrames if you make the same video over and over** with new words or numbers, or you already work with a coding agent.\n\n**Stay with After Effects if clients send you .aep files, your look depends on paid plug-ins**, or a late delivery costs more than the subscription. Neither free app runs After Effects plug-ins or can be trusted to finish a client’s project.",
  method:
    "After Effects is the reference for its own format, so its Compatibility says Native. Overall leaves it out.\n\nAfter Effects, EffectCraft and HyperFrames were compared on what each can do, what people say about them, what they cost and how actively they’re developed. Feature marks come from the apps’ documentation and source code, and from Adobe’s own help pages.\n\nWe combine firsthand opinions across sources. Bug trackers and support forums help us identify problems but don’t count toward a feedback grade.\n\nAll 16 published After Effects projects we tried (from Fortiche’s py-aep collection, 40 compositions with no external footage) opened in EffectCraft 0.26.0 in Chrome 159 on macOS 26.6.2, where we checked names, dimensions, frame rates, durations, layer counts, backgrounds, work areas and nested composition settings; three differed from their published data.\n\nWe also built 20 different projects in After Effects from public video clips. They aren’t projects downloaded from other people.\n\nIn EffectCraft’s web edition (0.26.0), the videos in the projects we made were missing until we chose each clip again.\n\nFor the file check, we opened each project in EffectCraft’s web edition (0.26.0), chose each missing clip again, edited a title and moved a keyframe. We saved each project and reopened it in EffectCraft.\n\nA missing video layer meant the project failed. After we chose the missing clips again and saved, eight of the 20 had lost video layers and After Effects showed color bars in the other 12.\n\nWe opened 13 of the 20 saved copies in After Effects, including one that had lost a video layer.\n\nWe didn’t open the other seven in After Effects because they had already lost video layers in EffectCraft. The title and the moved keyframe stayed editable in all 13.\n\nTwo AI models that didn’t know which file was which compared the pictures for the 12 projects that kept their video layers. Both rejected all 12.\n\nWe first opened the saved copies from a separate folder. We then opened those 12 again from the folder with the original projects, leaving the clips where the originals expect them.\n\nAfter Effects showed the same color bars. In the one project we tried, putting the clip in the same folder as the project brought the video back.\n\nIn a separate check, After Effects opened a simple practice project with the moved keyframe still editable.\n\nThat project wasn’t one of the 20. We ran the same 20 projects twice.\n\nThe count comes from the first run, where we chose the missing clips again. After seeing that result, we ran them again and left the missing clips alone. All 20 kept their videos when After Effects opened them. The slightly wider Arial titles also appeared in the web edition.\n\nWe checked EffectCraft’s documentation and source code. Three H.264 exports failed in the web edition (0.26.0), and ProRes worked. In a later test we opened the same web build in Chrome on a Mac, turned off idle frame caching and selected H.264 at 15 Mbps in the render queue. All 300 frames decoded at 1080p and 25 fps. We didn’t time this run.\n\nRendering a one-minute 1080p film on the CPU with EffectCraft’s 0.27.0 Mac command-line tool used about 8 GB of memory at its peak.\n\nWe used the same tool to export a transparent ProRes 4444 title and checked it over another clip with FFmpeg. \n\nWe checked HyperFrames features against its documentation and source code. In the 0.10.42 editor from Get, both of our MP4 exports failed on a Mac. The command-line tool made MP4s.\n\nTo see whether HyperFrames 0.10.42 opens .aep files, we scanned the 762 installed files of the command-line version on Ubuntu 24.04.5 and found no importer. FFmpeg has no .aep reader, and the Studio editor it opens imports only video, image, audio and fonts.",
};
