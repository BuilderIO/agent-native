import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const effectcraft: AppGuide = {
  id: "effectcraft",
  name: "EffectCraft",
  path: "/apps/reviews/effectcraft/",
  title: "EffectCraft review: A free After Effects alternative in 2027",
  description:
    "EffectCraft gives you layers, keyframes and a Graph Editor for free. See how it handles titles, transparent exports and the trip back to After Effects.",
  edition:
    "Tested December 2026 · EffectCraft 0.27.0 · browser and Mac command line, Apple silicon",
  choice:
    "A free, open-source After Effects alternative for Mac, Windows, Linux and the browser",
  reason:
    "EffectCraft works the way After Effects does, so your habits come with you. Your plug-ins don’t.",
  window: {
    src: "/store-preview/guides/after-effects/effectcraft-main.webp",
    width: 3200,
    height: 2000,
    alt: "A film about Arctic Norway open in EffectCraft, with a glowing title over a snowy river and the layers stacked below",
  },
  slides: [
    {
      src: "/store-preview/guides/after-effects/effectcraft-graph.webp",
      alt: "A chart of daylight hours in EffectCraft with the Graph Editor open below it",
      caption:
        "Pull the handles in EffectCraft’s Graph Editor and the bar rises differently. Each bar is its own layer.",
    },
    {
      src: "/store-preview/guides/after-effects/title-reused-effectcraft.webp",
      alt: "A title made in EffectCraft placed over a different clip of a red cabin in the snow",
      caption:
        "This title left EffectCraft with a transparent background, then went over a different clip. The soft glow around the letters survived.",
    },
    {
      src: "/store-preview/guides/after-effects/effectcraft-export-aep.webp",
      alt: "EffectCraft listing what will be left out of an After Effects copy",
      caption:
        "Before you save an After Effects copy, EffectCraft lists what won’t make it: two effects here, and the Light style on 12 text layers.",
    },
  ],
  headline: "Can EffectCraft replace After Effects?",
  body: "**For your own titles and layered graphics, yes, and it feels familiar almost immediately.** Your project and effect controls sit on the left, the picture in the middle and the layers along the bottom. Press P for position or F9 to ease a keyframe and EffectCraft does what your fingers expect.",
  result:
    "We exported the film as H.264 from the command line. We also checked that an exported ProRes 4444 title kept its transparency over a different clip in FFmpeg.",
  snag: "Our one-minute 1080p film used about 8 GB at its peak with command-line software rendering. We didn’t measure memory use with the desktop app’s graphics processor.",
  comparison: "Features",
  tradeoff:
    "EffectCraft covers tracking, keying, 3D cameras, expressions and hundreds of effects. **What it can’t do is run the plug-ins or .ffx presets you’ve collected.** If your signature look comes from one of those, you’d be rebuilding it by hand.",
  compatibility: {
    heading: "Can EffectCraft trade projects with After Effects?",
    body: "**Try a copy early and send a reference movie.** EffectCraft documents .aep import, but we haven’t opened a client’s file in it. We opened one .aep from EffectCraft’s browser editor in After Effects. After relinking the footage, we could see the chart and its keyframes, but the color grade was missing and a Light title came through as Regular.",
    evidence: {
      label: "See what EffectCraft can read from an After Effects project",
      href: "https://github.com/storytold/effectcraft/blob/main/docs/aep-import.md",
    },
  },
  takeaway:
    "**Choose EffectCraft if you make graphics for your own channel or company and the subscription is what bothers you.** Stay with After Effects if clients send you projects, if a paid plug-in is part of your style, or if a late delivery would cost you the client. EffectCraft’s own makers call it an alpha and don’t recommend it for client work yet.",
  feedback:
    "Missing or broken tools came up often in the EffectCraft reports we sampled. Users also reported interface glitches and crashes, so save often.",
  original: "after-effects",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "arctic-norway-film",
      heading: "The same film in EffectCraft and HyperFrames",
      body: "EffectCraft shows this film as a tall stack of layers, one for every title, line and clip. **That’s more to scroll through, but anything you can see, you can grab.** HyperFrames looks tidier because the detail lives in code.",
      images: [
        {
          label: "EffectCraft",
          src: "/store-preview/guides/after-effects/effectcraft-main.webp",
          alt: "The Arctic Norway film open in EffectCraft",
        },
        {
          label: "HyperFrames",
          src: "/store-preview/guides/after-effects/hyperframes-main.webp",
          alt: "The Arctic Norway film open in HyperFrames’ browser editor",
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Aerial imagery of fjords and rivers in Arctic Norway",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        },
        " by anotherview, CC BY 3.0. Daylight hours are rounded from a calculation for Tromsø’s latitude.",
      ],
    },
    {
      kind: "images",
      id: "graph-editor",
      heading: "Can EffectCraft fine-tune how things move?",
      body: "**Yes, with the same kind of curve After Effects gives you.** Pull a handle in EffectCraft’s Graph Editor and a bar rises with some weight to it. What works: you can shape value or speed, with the picture right above the curve. What doesn’t: every bar in this chart is a separate layer with its own keyframes, so you’d copy a change across all twelve.",
      images: [
        {
          label: "EffectCraft",
          src: "/store-preview/guides/after-effects/effectcraft-graph.webp",
          alt: "EffectCraft’s Graph Editor with the curve for one bar of a daylight chart",
        },
        {
          label: "After Effects",
          src: "/store-preview/guides/after-effects/after-effects-graph.webp",
          alt: "After Effects’ Graph Editor with the curve for the same bar",
        },
      ],
      credit: [
        "Daylight hours are rounded from a calculation for Tromsø’s latitude.",
      ],
    },
    {
      kind: "images",
      id: "transparent-title",
      heading: "Can EffectCraft export a title with a transparent background?",
      body: "**Yes. We placed a ProRes 4444 title from EffectCraft over a different clip with FFmpeg.** The glow and shadow were still visible. The catch is that you have to hide every background layer yourself first. Forget one and it’s baked in.",
      images: [
        {
          label: "In the EffectCraft film",
          src: "/store-preview/guides/after-effects/effectcraft-main.webp",
          alt: "The title Arctic Norway over a river in EffectCraft",
        },
        {
          label: "The same title over another clip",
          src: "/store-preview/guides/after-effects/title-reused-effectcraft.webp",
          alt: "The same title over a red cabin in the snow",
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Aerial imagery of fjords and rivers in Arctic Norway",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        },
        " by anotherview, CC BY 3.0.",
      ],
    },
    {
      kind: "images",
      id: "back-to-after-effects",
      heading: "Can EffectCraft save a project for After Effects?",
      body: "**Yes, but check the titles after relinking the footage.** EffectCraft’s browser editor warned that our .aep would lose the color grade, vignette and Light font style. In After Effects we saw black frames under both glowing titles. We switched off Glow only on the opening title, and the frame we checked came back. Adding After Effects’ own Glow to that title turned the frame black again.",
      images: [
        {
          label: "EffectCraft",
          src: "/store-preview/guides/after-effects/effectcraft-export-aep.webp",
          alt: "EffectCraft’s list of what an After Effects copy will lose",
        },
        {
          label: "The copy in After Effects, glow off",
          src: "/store-preview/guides/after-effects/after-effects-main.webp",
          alt: "The film from EffectCraft open in After Effects, with its title over a snowy river",
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Aerial imagery of fjords and rivers in Arctic Norway",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        },
        " by anotherview, CC BY 3.0.",
      ],
    },
  ],
  verdict: {
    intro:
      "EffectCraft is for people whose hands already know After Effects. The layers, the keyframes and the shortcuts you use most are where you’d reach for them, and it’s free. It first came out in October 2026, so think of it as a place to make your own work, not somewhere to send a client’s.",
    good: [
      "**You can take a film from start to finish in it.** We made a one-minute piece with seven clips, animated titles and a chart, and exported it as a normal H.264 video. A second export came out exactly the same.",
      "**You can use it where After Effects isn’t an option.** It opens in a browser and runs on Linux, though one person on Linux with an older graphics card had to wait for every drag. Another turned to it because their version of macOS is too old for the latest After Effects.",
      "**It’s upfront about what won’t survive.** When you save a copy for After Effects, it lists what will be left out first. Ours named the color grade, the vignette and a light font style. When we opened the copy in After Effects 27, the color grade and the light font style were gone.",
    ],
    bad: [
      "**Exporting can take a lot of memory.** With the command line tool, the first 15 seconds of our film took more than 5 GB and the full minute about 8. We didn’t measure the app itself. Reports on GitHub from at least seven people say memory keeps climbing or runs out while rendering. The seven we checked were all still open on December 22, 2026, and we don’t know how common it is.",
      "**The looks you’ve paid for stay behind.** It can’t run After Effects plug-ins or load .ffx presets. One fan says the built-in glow isn’t good enough for professional work and wants the Deep Glow plug-in, or something like it.",
      "**A copy for After Effects needs checking, and maybe fixing.** Our clips, titles, chart and keyframes came through once we’d linked the footage again. But both titles with a glow turned the whole picture black. Switching the glow off fixed the opening title, the only one we’ve tried so far. Send a finished movie along with the copy.",
    ],
  },
  notes: {},
  questions: [
    [
      "Is EffectCraft really free?",
      "**Yes, even for paid work.** It’s open source under the MIT and Apache licenses. Its makers sell credits for AI image and video tools, and you never need those to use EffectCraft.",
      "EffectCraft’s license",
      "https://github.com/storytold/effectcraft/blob/main/LICENSE-APACHE",
    ],
    [
      "Does EffectCraft work in a browser?",
      "**Yes, the whole app does.** The film in this review was put together in the browser version. You may have to point it to your footage again when you reopen a project.",
      "About the browser version",
      "https://github.com/storytold/effectcraft/blob/main/docs/web.md",
    ],
    [
      "Will my After Effects expressions still work?",
      "**Many should, but check each one.** EffectCraft runs JavaScript expressions such as wiggle and loopOut. One reviewer’s first wiggle still broke a layer. EffectCraft pointed it out, and they had to rewrite it.",
      "What EffectCraft supports",
      "https://github.com/storytold/effectcraft/blob/main/README.md",
    ],
    [
      "How do I find a gap where nothing is on screen?",
      "**Add the Find gaps mod to EffectCraft.** It jumps to every frame with no visible layer, which beats scrubbing for a flash of black. A second mod, Find busy frames, shows where too many layers overlap.",
      "Mods for EffectCraft",
      "https://www.agent-native.com/apps/store/effectcraft/",
    ],
  ],
};
