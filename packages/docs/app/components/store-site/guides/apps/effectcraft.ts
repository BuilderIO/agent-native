import { afterEffectsPerformance } from "../after-effects-performance";
import {
  clipSlide,
  effectcraftArctic,
  effectcraftTilt3d,
  effectcraftTitle,
} from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const effectcraft: AppGuide = {
  id: "effectcraft",
  name: "EffectCraft",
  path: "/apps/reviews/effectcraft/",
  quickTake:
    "**EffectCraft** exported a short MP4 on a Mac, but relinking footage can leave you with color bars back in After Effects.",
  title: "EffectCraft review: A free After Effects alternative in 2027",
  description:
    "EffectCraft gives you layers, keyframes and a Graph Editor for free. See how it handles titles and transparent exports.",
  edition:
    "December 2026 · We tested project files and exports in the version you install here (0.26.0 for the web), and more exports with the 0.27.0 Mac command-line tool",
  performance: afterEffectsPerformance.summary,
  choice: "A free, open-source alternative to Adobe After Effects",
  reason:
    "EffectCraft gives you layers, keyframes and a Graph Editor much like After Effects. Your plug-ins don’t come with you.",
  opensWithClip: true,
  slides: [
    {
      src: "/store-preview/guides/after-effects/effectcraft-main.webp",
      alt: "A film about Arctic Norway open in EffectCraft, with a glow effect’s settings on the left, the title over a snowy river and the layers along the bottom",
      credit: works.fjords,
      width: 3200,
      height: 2000,
    },
    clipSlide(effectcraftTitle),
  ],
  credits: [
    { text: "The After Effects graph shows the size of a bar, not its speed." },
  ],
  headline: "How much After Effects muscle memory carries over?",
  body: "**You’ll know your way around.** Layers and their timing sit below the picture, and the Graph Editor opens there too, as in After Effects.",
  result:
    "**It suits animated titles and layered graphics**, with keyframes to time each layer.",
  snag: "**Long renders need plenty of memory.** Without a graphics card, a one-minute film used about 8 GB at its peak, which leaves little room for other apps on an 8 GB laptop.",
  comparison: "Features",
  tradeoff:
    "**The tools for most motion graphics are here**, with tracking, keying, 3D cameras, expressions and hundreds of effects.\n\n**What it can’t do is run the plug-ins or .ffx presets you’ve collected.** If your signature look comes from one of those, you’d be rebuilding it by hand.",
  compatibility: {
    heading: "Can EffectCraft trade projects with After Effects?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Relinking missing clips and saving broke video in all 20 of our projects; leaving missing clips alone for a title-only edit kept video intact.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Published After Effects projects (.aep)",
          cells: [
            { status: "partial", text: "13 of 16 matched on opening" },
            "All 16 projects opened, but none used external footage. Three had different settings for nested compositions, preview resolution or the size and duration of the composition.",
          ],
        },
        {
          app: "Video projects after relinking and saving",
          cells: [
            { status: "missing", text: "0 of 20 intact" },
            "Missing clips must be chosen again before saving. **Eight of our 20 projects lost video layers on save.**",
          ],
        },
        {
          app: "Saved copy reopened in After Effects",
          cells: [
            { status: "missing", text: "None of 12 showed its video" },
            "In the 12 projects that kept their video layers, After Effects showed **color bars in place of the video**.",
          ],
        },
        {
          app: "Title-only edit, missing clips left alone",
          cells: [
            { status: "verified", text: "Videos show in all 20" },
            "A small title or keyframe edit can keep footage intact if you skip relinking. Open the saved copy on the computer where After Effects finds the original clips.",
          ],
        },
      ],
    },
    body: "**If After Effects shows color bars, putting the clips in the same folder as the project can help.** That brought the video back in the one project we tried.\n\nArial titles can look slightly wider in EffectCraft than in After Effects, but the saved files kept Arial.",
    evidence: {
      label: "See what EffectCraft can read from an After Effects project",
      href: "https://github.com/storytold/effectcraft/blob/main/docs/aep-import.md",
    },
  },
  takeaway:
    "**Choose EffectCraft if you make graphics for your own channel or company and the subscription is what bothers you.** Stay with After Effects if clients send you projects, if a paid plug-in is part of your style, or if a late delivery would cost you the client.\n\nProjects don’t travel back to After Effects safely. EffectCraft’s own makers call it an alpha and don’t recommend it for client work yet.",
  feedback:
    "One person uses EffectCraft on a Mac too old for newer versions of After Effects. Another said each frame used more video memory when rendering on a graphics card.",
  method: [
    [
      "After Effects is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "The file grade comes from 20 projects we built in After Effects from public video clips. They aren’t projects downloaded from other people.",
    ],
    [
      "Separately, we checked opening only with 16 small projects from Fortiche’s py-aep collection. We compared 40 compositions with their published data.",
    ],
    [
      "In EffectCraft’s web edition (0.26.0), the videos in the projects we made were missing until we chose each clip again.",
    ],
    [
      "For the file check, we opened each project in EffectCraft’s web edition (0.26.0), chose each missing clip again, edited a title and moved a keyframe. We saved each project and reopened it in EffectCraft.",
    ],
    [
      "A missing video layer meant the project failed. We opened 13 of the 20 saved copies in After Effects, including one that had lost a video layer.",
    ],
    [
      "We didn’t open the other seven in After Effects because they had already lost video layers in EffectCraft. The title and the moved keyframe stayed editable in all 13.",
    ],
    [
      "Two AI models that didn’t know which file was which compared the pictures for the 12 projects that kept their video layers. Both rejected all 12.",
    ],
    [
      "We first opened the saved copies from a separate folder. We then opened those 12 again from the folder with the original projects, leaving the clips where the originals expect them.",
    ],
    [
      "After Effects showed the same color bars. In a separate check, After Effects opened a simple practice project with the moved keyframe still editable.",
    ],
    ["That project wasn’t one of the 20. We ran the same 20 projects twice."],
    [
      "The count comes from the first run, where we chose the missing clips again. After seeing that result, we ran them again and left the missing clips alone.",
    ],
    [
      "We checked EffectCraft’s features against its documentation and source code. We tried the H.264 exports in the web edition (0.26.0) on M4 Mac minis, once by hand on macOS 26.6.2 and twice by script on 27.0.1. Those three attempts failed. In a later Chrome test with idle frame caching off, the render queue produced a 12-second H.264 video at 15 Mbps. All 300 frames decoded.",
    ],
    [
      "We exported a three-second ProRes 4444 title with the 0.27.0 Mac command-line tool. We checked one frame over a video in FFmpeg. The background showed through the half-transparent bar and stayed unchanged in clear areas. Rendering a one-minute 1080p film on the CPU with that tool used about 8 GB of memory at its peak. We haven’t measured GPU rendering in the desktop app.",
    ],
    [
      "We compared Arial titles in the web edition (0.26.0). The list of what an After Effects copy leaves out is pictured in 0.27.0, and the title over video in 0.26.0.",
    ],
  ],
  original: "after-effects",
  stories: [
    {
      kind: "story",
      id: "back-to-after-effects",
      heading: "Can you send a project back to After Effects?",
      blocks: [
        {
          text: [
            "**Not safely if it has video in it.** Reconnecting missing clips and saving either dropped video layers or left After Effects showing color bars in our projects.",
          ],
        },
        {
          text: [
            "**A small title change is safer.** When we edited only a title and one keyframe and left the missing clips alone, After Effects still showed every video.",
          ],
        },
        {
          text: [
            "**EffectCraft lists what the copy will leave out or change before export.** For this film, it named two effects and 12 text layers.",
          ],
        },
        {
          text: [
            "If clients expect the project back, stay with After Effects, because it opens its own files without this conversion.",
          ],
        },
        {
          images: [
            {
              label: "EffectCraft",
              src: "/store-preview/guides/after-effects/effectcraft-export-aep.webp",
              alt: "EffectCraft’s list of what an After Effects copy of the project will leave out or change",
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
      id: "easing",
      heading: "Can I control how a title speeds up and slows down?",
      blocks: [
        {
          text: [
            "As in After Effects, keyframes set the timing for each layer. **The Graph Editor lets you shape the speed between keyframes.**",
          ],
        },
        {
          text: [
            "The line shows how fast something is moving at each moment. A peak is where it’s going fastest, and the flat ends are where it starts and stops.",
          ],
        },
        {
          text: [
            "Easy Ease softens the start and end without making you edit the curve. There’s also ",
            {
              text: "motion blur and expressions such as wiggle",
              href: "https://github.com/storytold/effectcraft/blob/main/README.md",
            },
            ", which move a layer without keyframes.",
          ],
        },
        {
          images: [
            {
              label: "EffectCraft",
              src: "/store-preview/guides/after-effects/effectcraft-graph.webp?v=e81e04fa06",
              alt: "EffectCraft 0.26.0 showing the Signal Sweep animation with the Speed graph and velocity handles open below the timeline",
              width: 1440,
              height: 900,
            },
          ],
        },
      ],
      credit: [
        "Source: ",
        {
          text: "what EffectCraft supports",
          href: "https://github.com/storytold/effectcraft/blob/main/README.md",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "three-d",
      heading: "Can you build a 3D scene in EffectCraft?",
      blocks: [
        {
          text: [
            "**Yes, and there’s a sample scene to start from.** A title stands among flat panels, and the lights make them all cast shadows. The camera, the lights and each panel have their own row in the timeline.",
          ],
        },
        {
          text: [
            "We only explored the sample scene and haven’t built a 3D scene from scratch.",
          ],
        },
      ],
      clip: effectcraftTilt3d,
      credit: [
        "Source: ",
        {
          text: "what EffectCraft supports",
          href: "https://github.com/storytold/effectcraft/blob/main/README.md",
        },
        ".",
      ],
    },
    {
      kind: "story",
      id: "title-over-video",
      heading: "Can you put a title over your own video?",
      blocks: [
        {
          text: [
            "**A title on a layer above your clip appears over the video.**",
          ],
        },
        {
          text: [
            "**For a transparent title, use the Mac command-line tool.** Its ProRes 4444 export kept the background transparent in the frame we checked. We haven’t verified transparency in the web editor.",
          ],
        },
        {
          text: [
            "The video underneath showed through a translucent bar in our title. We exported from the command line and combined the clips in FFmpeg. We haven’t tried this in the version you install here.",
          ],
        },
      ],
      clip: effectcraftArctic,
      credit: [
        "Source: ",
        {
          text: "what EffectCraft supports",
          href: "https://github.com/storytold/effectcraft/blob/main/README.md",
        },
        ".",
      ],
    },
  ],
  studies: {},
  verdict: {
    intro:
      "Footage that plays in **EffectCraft** can turn into color bars when a teammate opens the project in After Effects.",
    good: [
      "**You can shape the movement of a title.** Easy Ease and a Graph Editor let you adjust how a layer speeds up and slows down.",
      "**You can use it where After Effects isn’t an option.** It opens in a browser and runs on Linux, though one person on Linux had to wait for every drag. Another turned to it because their version of macOS is too old for the latest After Effects.",
      "**A title can keep its transparent background.** ProRes 4444 exports from the command line can stay see-through over another clip, though we haven’t tried that in the version you install here.",
    ],
    bad: [
      "**Test a short export first.** EffectCraft 0.26.0 exported a 12-second 1080p MP4 in Chrome on a Mac. Three earlier attempts failed.",
      "**Your After Effects work doesn’t move over cleanly.** Relinking footage and saving either dropped video layers or left color bars back in After Effects in our projects, and After Effects plug-ins and .ffx presets don’t work.",
      "**Long renders need plenty of memory.** One person rendering on a graphics card saw video memory climb with every frame.",
    ],
  },
  notes: {
    keyframes: "Both can keyframe position, scale, rotation and opacity.",
    "open-aep":
      "EffectCraft reads .aep and .aepx projects and flags what it can’t handle before opening them.",
    tracking: "EffectCraft can apply tracked movement to a layer.",
    titles: "EffectCraft animates text layers on a timeline.",
    easing:
      "EffectCraft has Easy Ease and a Graph Editor for shaping the speed of a move.",
    expressions:
      "EffectCraft supports JavaScript expressions such as wiggle and loopOut, though one reviewer’s first wiggle broke a layer and had to be rewritten.",
    cameras: "EffectCraft has cameras and lights for 3D layers.",
    keying: "EffectCraft includes a green-screen keyer.",
    mp4: "EffectCraft 0.26.0 exported a 12-second 1080p MP4 in Chrome on a Mac. Three earlier attempts failed.",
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
      "**Yes.** EffectCraft is open source.\n\nIts makers call it an alpha and don’t recommend it for client or deadline work yet.",
      "EffectCraft’s license",
      "https://github.com/storytold/effectcraft/blob/main/LICENSE-APACHE",
    ],
    [
      "Does EffectCraft work in a browser?",
      "**Yes.** EffectCraft 0.26.0 exported a 12-second 1080p MP4 in Chrome on a Mac. Three earlier attempts failed. ProRes also worked.",
      "About the browser version",
      "https://github.com/storytold/effectcraft/blob/main/docs/web.md",
    ],
    [
      "Will my After Effects expressions still work?",
      "**Many should, though some can break a layer.** EffectCraft runs JavaScript expressions such as wiggle and loopOut.\n\nOne reviewer’s first wiggle broke a layer; EffectCraft flagged it, and they had to rewrite it.",
      "What EffectCraft supports",
      "https://github.com/storytold/effectcraft/blob/main/README.md",
    ],
    [
      "How do I spot gaps in a composition?",
      "**Add the Find gaps mod to EffectCraft.** It jumps to the frames in your work area where no layer is switched on, which beats scrubbing for a flash of black.\n\nIt doesn’t look at the picture itself, so it can miss a layer that’s black or fully transparent. A second mod, Find busy frames, shows where too many layers overlap.",
      "Mods for EffectCraft",
      "https://www.agent-native.com/apps/store/effectcraft/",
    ],
  ],
};
