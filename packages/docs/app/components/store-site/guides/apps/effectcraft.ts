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
    "Tested December 2026 · Get installs the 0.26.0 web edition · We also tested 0.27.0 in a browser and on the Mac command line",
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
      caption: "A title made in EffectCraft, placed over a different clip.",
    },
    {
      src: "/store-preview/guides/after-effects/effectcraft-export-aep.webp",
      alt: "EffectCraft listing what will be left out of an After Effects copy",
      caption:
        "Before you save an After Effects copy, EffectCraft lists what won’t make it.",
    },
  ],
  headline: "Can EffectCraft replace After Effects?",
  body: "**For your own titles and layered graphics, yes, and it feels familiar almost immediately.** Your project and effect controls sit on the left, the picture in the middle and the layers along the bottom.",
  result:
    "Get installs EffectCraft’s 0.26.0 web edition. Our H.264 MP4 export failed there. We made the MP4 with EffectCraft’s 0.27.0 command-line tool on a Mac. The same tool exported a ProRes 4444 title that kept its transparency over another clip in FFmpeg.",
  snag: "Our one-minute 1080p film used about 8 GB at its peak with command-line software rendering. We didn’t measure memory use with the desktop app’s graphics processor.",
  comparison: "Features",
  tradeoff:
    "EffectCraft’s documentation lists tracking, keying, 3D cameras, expressions and hundreds of effects. **What it can’t do is run the plug-ins or .ffx presets you’ve collected.** If your signature look comes from one of those, you’d be rebuilding it by hand.",
  compatibility: {
    heading: "Can EffectCraft trade projects with After Effects?",
    body: "**Try a copy early and send a reference movie.** EffectCraft documents .aep import, but we haven’t opened a client’s file in it. We opened one .aep from EffectCraft’s browser editor in After Effects. After relinking the footage, we could see the chart and its keyframes, but the color grade was missing and a Light title came through as Regular. We also saw black frames under both glowing titles.",
    evidence: {
      label: "See what EffectCraft can read from an After Effects project",
      href: "https://github.com/storytold/effectcraft/blob/main/docs/aep-import.md",
    },
  },
  takeaway:
    "**Choose EffectCraft if you make graphics for your own channel or company and the subscription is what bothers you.** Stay with After Effects if clients send you projects, if a paid plug-in is part of your style, or if a late delivery would cost you the client. EffectCraft’s own makers call it an alpha and don’t recommend it for client work yet.",
  feedback:
    "One person uses EffectCraft on a Mac too old for newer versions of After Effects. Another reported that memory use climbed with every frame during export.",
  method: [
    [
      "Our film used seven clips. We measured memory while exporting with the command line tool, not in the app itself. We tried switching the glow off only on the opening title.",
    ],
  ],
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
          label: "Adobe After Effects",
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
      body: "**Yes, with EffectCraft’s Mac command-line tool.** We exported a ProRes 4444 title and placed it over another clip with FFmpeg. The glow and shadow were still visible. The catch is that you have to hide every background layer yourself first. Forget one and it’s baked in.",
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
      "**You can fine-tune the timing of each layer.** We built a minute of animated titles and a chart in the 0.27.0 browser editor. In the Graph Editor, we could shape how each bar rose and settled.",
      "**You can use it where After Effects isn’t an option.** It opens in a browser and runs on Linux, though one person on Linux had to wait for every drag. Another turned to it because their version of macOS is too old for the latest After Effects.",
      "**It’s upfront about what won’t survive.** When you save a copy for After Effects, it lists what will be left out first. Ours named the color grade, the vignette and a light font style. When we opened the copy in After Effects 27, the color grade and the light font style were gone.",
    ],
    bad: [
      "**Test a short MP4 before you commit.** Saving one failed in the 0.26.0 web edition Get installs. With EffectCraft’s 0.27.0 command-line tool on a Mac, our 1080p export used about 8 GB of memory for one minute of video.",
      "**The looks you’ve paid for stay behind.** It can’t run After Effects plug-ins or load .ffx presets.",
      "**A copy for After Effects needs checking, and maybe fixing.** Our clips, titles, chart and keyframes came through once we’d linked the footage again. But both titles with a glow turned the whole picture black. Switching the glow off fixed the opening title. Send a finished movie along with the copy.",
    ],
  },
  notes: {
    "open-aep":
      "EffectCraft’s import guide says it reads .aep and .aepx projects and flags unsupported features before opening them.",
    tracking: "EffectCraft can apply tracked movement to a layer.",
    titles: "EffectCraft animates text layers on a timeline.",
    easing:
      "EffectCraft has Easy Ease and a Graph Editor for shaping the speed of a move.",
    expressions:
      "EffectCraft supports JavaScript expressions such as wiggle and loopOut. Check the result on each layer.",
    cameras: "EffectCraft has cameras and lights for 3D layers.",
    keying: "EffectCraft includes a green-screen keyer.",
    mp4: "Saving an H.264 MP4 failed in the 0.26.0 web edition Get installs. We exported the film with EffectCraft’s 0.27.0 command-line tool on a Mac.",
    mattes:
      "Use a track matte to control which parts of another layer show through.",
    nesting: "You can put one composition inside another.",
    "motion-blur": "EffectCraft can blur moving layers.",
    presets:
      "EffectCraft has 76 presets of its own. It can’t load After Effects .ffx presets.",
    "plug-ins":
      "EffectCraft can’t run After Effects plug-ins. Render the shot in After Effects and bring it in as footage.",
  },
  questions: [
    [
      "Is EffectCraft really free?",
      "**Yes.** EffectCraft is open source. Its makers call it an alpha, so try a personal project before relying on it for a deadline.",
      "EffectCraft’s license",
      "https://github.com/storytold/effectcraft/blob/main/LICENSE-APACHE",
    ],
    [
      "Does EffectCraft work in a browser?",
      "**Yes. Get installs the 0.26.0 web edition.** We built the film in the 0.27.0 browser editor. You may have to point it to your footage again when you reopen a project.",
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
