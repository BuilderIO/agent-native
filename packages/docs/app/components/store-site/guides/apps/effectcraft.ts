import { afterEffectsPerformance } from "../after-effects-performance";
import { clipSlide, effectcraftTilt3d, effectcraftTitle } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const effectcraft: AppGuide = {
  id: "effectcraft",
  name: "EffectCraft",
  path: "/apps/reviews/effectcraft/",
  title: "EffectCraft review: A free After Effects alternative in 2027",
  description:
    "EffectCraft gives you layers, keyframes and a Graph Editor for free. See how it handles titles and transparent exports.",
  edition:
    "December 2026 · We tested project files and exports in the 0.26.0 web edition Get installs, and more exports with the 0.27.0 Mac command-line tool",
  performance: afterEffectsPerformance.summary,
  choice: "A free, open-source alternative to After Effects",
  reason:
    "EffectCraft gives you layers, keyframes and a Graph Editor much like After Effects. Your plug-ins don’t come with you.",
  opensWithClip: true,
  slides: [clipSlide(effectcraftTitle)],
  credits: [
    { text: "The After Effects graph shows the size of a bar, not its speed." },
  ],
  headline: "How much After Effects muscle memory carries over?",
  body: "**You’ll know your way around.** Layers and their timing sit below the picture, and the Graph Editor opens there too, as in After Effects.\n\nIt suits animated titles and layered graphics, with keyframes to time each layer.",
  result:
    "**Plan to export ProRes, not MP4.** Every H.264 export we tried in the edition you install with Get failed without producing a video, while ProRes worked.",
  snag: "**Give long renders plenty of memory.** Without a graphics card, a one-minute film used about 8 GB at its peak, which leaves little room for other apps on an 8 GB laptop.",
  comparison: "Features",
  tradeoff:
    "**The tools for most motion graphics are here**, with tracking, keying, 3D cameras, expressions and hundreds of effects.\n\n**What it can’t do is run the plug-ins or .ffx presets you’ve collected.** If your signature look comes from one of those, you’d be rebuilding it by hand.",
  compatibility: {
    heading: "Can EffectCraft trade projects with After Effects?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Leave missing clips alone for a title-only edit, and check the saved copy in After Effects first.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Published After Effects projects (.aep)",
          cells: [
            { status: "partial", text: "13 of 16 matched on opening" },
            "All 16 opened. Three differed in nested composition settings, preview resolution or composition size and duration. These small files had no external footage.",
          ],
        },
        {
          app: "Our video projects after relinking and saving",
          cells: [
            { status: "missing", text: "0 of 20 intact" },
            "Videos stay missing until you choose each clip again. After we did that and saved, **8 of the 20 projects had lost video layers**.",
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
            "With only a title and one keyframe changed, After Effects still showed the videos. Open the saved copy on the computer where After Effects finds the original clips.",
          ],
        },
      ],
    },
    body: "**If After Effects shows color bars, try putting the clips in the same folder as the project.** That brought the video back in the one project we tried.\n\nArial titles can look slightly wider in EffectCraft than in After Effects, but the saved files kept Arial.",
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
      "After Effects is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "We graded opening only, using 16 small projects from Fortiche’s py-aep collection. We compared 40 compositions with their published data.",
    ],
    [
      "Separately, we built 20 different projects in After Effects from public video clips. They aren’t projects downloaded from other people.",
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
      "We checked EffectCraft’s features against its documentation and source code. We tried the H.264 exports in the web edition (0.26.0) on M4 Mac minis, once by hand on macOS 26.6.2 and twice by script on 27.0.1.",
    ],
    [
      "We exported a transparent ProRes 4444 title with its 0.27.0 Mac command-line tool and checked it over another clip with FFmpeg. Rendering a one-minute 1080p film on the CPU with that tool used about 8 GB of memory at its peak. We haven’t measured GPU rendering in the desktop app.",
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
            "**Not safely if it has video in it.** After we reconnected the missing clips and saved, none of our test projects came through intact.",
          ],
        },
        {
          text: [
            "Some lost video layers. The rest showed color bars in After Effects where the video should be.",
          ],
        },
        {
          text: [
            "**A small title change is safer.** When we edited only a title and one keyframe and left the missing clips alone, After Effects still showed every video.",
          ],
        },
        {
          text: [
            "**EffectCraft lists what the copy will leave out or change**, so read that before you export. For this film, it names two effects and 12 text layers.",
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
      heading: "How much control do you get over movement?",
      blocks: [
        {
          text: [
            "**You get much of what you’d reach for in After Effects.** You time each layer with keyframes, then shape its speed in a Graph Editor below the picture.",
          ],
        },
        {
          text: [
            "The line shows how fast something is moving at each moment. A peak is where it’s going fastest, and the flat ends are where it starts and stops.",
          ],
        },
        {
          text: [
            "**If you don’t want to touch a graph, Easy Ease softens the start and end for you.** There’s also ",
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
            "**Yes, and there’s a sample scene to start from.** A title stands among flat panels, and the lights make them all cast shadows.",
          ],
        },
        {
          text: [
            "The camera, the lights and each panel have their own row in the timeline.",
          ],
        },
        {
          text: [
            "Open the sample and move the camera before you plan a scene of your own. We haven’t built one from scratch.",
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
            "**Yes.** Put the title above your clip in the timeline, and it shows on top of the video.",
          ],
        },
        {
          images: [
            {
              label: "EffectCraft",
              src: "/store-preview/guides/effectcraft-review/effectcraft-title.webp",
              alt: "A white title over a drawn harbor at sunset in EffectCraft, with the title’s layer above harbor.mp4 in the timeline",
              width: 2880,
              height: 1800,
            },
          ],
        },
        {
          text: [
            "**To add the title in another video editor, save it as ProRes 4444**, which keeps the background see-through.",
          ],
        },
        {
          text: [
            "That worked when we exported from the command line. We haven’t tried it in the edition you install with Get.",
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
  ],
  studies: {},
  verdict: {
    intro:
      "A client wants one word changed in a title you animated last year. If you’ve moved to EffectCraft by then, **what happens to that old project, and to a video that’s due tomorrow?**",
    good: [
      "**You can shape the movement of a title.** Easy Ease and a Graph Editor let you adjust how a layer speeds up and slows down.",
      "**You can use it where After Effects isn’t an option.** It opens in a browser and runs on Linux, though one person on Linux had to wait for every drag. Another turned to it because their version of macOS is too old for the latest After Effects.",
      "**A title can keep its transparent background.** A ProRes 4444 title we exported from the command line stayed see-through over another clip.",
    ],
    bad: [
      "**MP4 export let us down.** H.264 failed every time we tried it in the edition you install with Get, so check yours before you commit. ProRes worked.",
      "**Your After Effects work doesn’t move over cleanly.** Once we’d reconnected their video and saved, our projects had lost layers or showed color bars in After Effects. EffectCraft also can’t run After Effects plug-ins or load .ffx presets.",
      "**Long renders need plenty of memory.** Without a graphics card, a one-minute film used about 8 GB at its peak. One person rendering on a graphics card saw video memory climb with every frame.",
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
      "EffectCraft supports JavaScript expressions such as wiggle and loopOut. Check the result on each layer.",
    cameras: "EffectCraft has cameras and lights for 3D layers.",
    keying: "EffectCraft includes a green-screen keyer.",
    mp4: "EffectCraft offers H.264 MP4 export, but all three of our tries failed in the edition you install with Get.",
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
      "**Yes.** EffectCraft is open source.\n\nIts makers call it an alpha, so try a personal project before relying on it for a deadline.",
      "EffectCraft’s license",
      "https://github.com/storytold/effectcraft/blob/main/LICENSE-APACHE",
    ],
    [
      "Does EffectCraft work in a browser?",
      "**Yes. The browser edition is the one Get installs.** Check the formats you need before you start a longer project.",
      "About the browser version",
      "https://github.com/storytold/effectcraft/blob/main/docs/web.md",
    ],
    [
      "Will my After Effects expressions still work?",
      "**Many should, but check each one.** EffectCraft runs JavaScript expressions such as wiggle and loopOut.\n\nOne reviewer’s first wiggle still broke a layer. EffectCraft pointed it out, and they had to rewrite it.",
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
