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
    "December 2026 · Get installs the 0.26.0 web edition · We tested the 0.27.0 Mac command-line tool",
  choice:
    "A free, open-source After Effects alternative for Mac, Windows, Linux and the browser",
  reason:
    "EffectCraft works the way After Effects does, so your habits come with you. Your plug-ins don’t.",
  slides: [],
  headline: "Can EffectCraft replace After Effects?",
  body: "**Yes, for titles and layered graphics.** EffectCraft’s guide describes a familiar way to animate them. Put each title on a layer, set keyframes and adjust the timing in the Graph Editor.",
  result:
    "EffectCraft’s source code lists H.264 MP4 export. We couldn’t confirm it in the 0.26.0 web edition Get installs.",
  snag: "Our one-minute 1080p film used about 8 GB at its peak with command-line software rendering. We didn’t measure memory use with the desktop app’s graphics processor.",
  comparison: "Features",
  tradeoff:
    "EffectCraft’s documentation lists tracking, keying, 3D cameras, expressions and hundreds of effects. **What it can’t do is run the plug-ins or .ffx presets you’ve collected.** If your signature look comes from one of those, you’d be rebuilding it by hand.",
  compatibility: {
    heading: "Can EffectCraft trade projects with After Effects?",
    body: "**Try a copy early and send a reference movie.** EffectCraft’s guides describe how to open and save .aep files. Check which effects the importer flags before you start work. We haven’t tried a client’s project.",
    evidence: {
      label: "See what EffectCraft can read from an After Effects project",
      href: "https://github.com/storytold/effectcraft/blob/main/docs/aep-import.md",
    },
  },
  takeaway:
    "**Choose EffectCraft if you make graphics for your own channel or company and the subscription is what bothers you.** Stay with After Effects if clients send you projects, if a paid plug-in is part of your style, or if a late delivery would cost you the client. EffectCraft’s own makers call it an alpha and don’t recommend it for client work yet.",
  feedback:
    "One person uses EffectCraft on a Mac too old for newer versions of After Effects. Another said each frame used more video memory when rendering on a graphics card.",
  method: [
    [
      "We built 20 different projects in After Effects from public video clips. They aren’t projects downloaded from other people. In EffectCraft’s web edition (0.26.0), the videos were missing until we chose each clip again.",
    ],
    [
      "We checked EffectCraft’s features against its documentation and source code. We used its 0.27.0 Mac command-line tool to export a transparent ProRes 4444 title and checked it over another clip with FFmpeg. We measured memory during a separate one-minute export with software rendering.",
    ],
  ],
  original: "after-effects",
  studies: {},
  verdict: {
    intro:
      "EffectCraft offers familiar layers and keyframes without a subscription. Its makers still call it an alpha. Try a title for your own channel before you promise a client an editable project.",
    good: [
      "**You can shape the movement of a title.** EffectCraft’s documentation lists Easy Ease and a Graph Editor for adjusting how a layer speeds up and slows down.",
      "**You can use it where After Effects isn’t an option.** It opens in a browser and runs on Linux, though one person on Linux had to wait for every drag. Another turned to it because their version of macOS is too old for the latest After Effects.",
      "**A title can keep its transparent background.** We used the 0.27.0 Mac command-line tool to make a ProRes 4444 file and placed it over another clip with FFmpeg.",
    ],
    bad: [
      "**Check MP4 export before you commit.** EffectCraft’s source code lists H.264 MP4 export. We couldn’t confirm it in the 0.26.0 web edition Get installs.",
      "**The looks you’ve paid for stay behind.** It can’t run After Effects plug-ins or load .ffx presets.",
      "**Leave time to check memory use.** One person reported that memory use rose with every frame. Our one-minute 1080p export peaked at about 8 GB with software rendering on the Mac command line.",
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
    mp4: "EffectCraft’s source code lists H.264 MP4 export. We couldn’t confirm it in the 0.26.0 web edition Get installs.",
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
      "**Yes. Get installs the 0.26.0 web edition.** Check the formats you need before you start a longer project.",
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
      "How do I spot gaps in a composition?",
      "**Add the Find gaps mod to EffectCraft.** It jumps to every frame with no visible layer, which beats scrubbing for a flash of black. A second mod, Find busy frames, shows where too many layers overlap.",
      "Mods for EffectCraft",
      "https://www.agent-native.com/apps/store/effectcraft/",
    ],
  ],
};
