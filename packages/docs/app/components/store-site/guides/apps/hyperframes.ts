import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const hyperframes: AppGuide = {
  id: "hyperframes",
  name: "HyperFrames",
  path: "/apps/reviews/hyperframes/",
  title: "HyperFrames review: Making motion graphics from a web page in 2027",
  description:
    "HyperFrames turns a web page into finished video. See when that beats After Effects, and what to check before you export.",
  edition:
    "Tested December 2026 · HyperFrames Studio 0.10.42 from the Store · 0.10.62 browser editor · both versions on the Mac command line",
  choice:
    "A free, open-source video tool for people who’d rather change a number than move a keyframe",
  reason:
    "HyperFrames is for videos you’ll make again. One template can turn out a new version whenever the words or numbers change.",
  window: {
    src: "/store-preview/guides/after-effects/hyperframes-main.webp",
    width: 3200,
    height: 2000,
    alt: "A film about Arctic Norway open in HyperFrames’ browser editor, with clips along the timeline and a title over a snowy river",
  },
  slides: [
    {
      src: "/store-preview/guides/after-effects/hyperframes-chart.webp",
      alt: "The code of a daylight chart beside its preview in HyperFrames’ browser editor",
      caption:
        "The code sits beside the picture in HyperFrames. Click the chart in the preview and its text settings open on the right.",
    },
    {
      src: "/store-preview/guides/after-effects/daylight-london-hyperframes.webp",
      alt: "The daylight chart redrawn for London",
      caption:
        "The same HyperFrames chart, redrawn for London. Only the city name and twelve numbers were new.",
    },
  ],
  headline: "Can HyperFrames replace After Effects?",
  body: "**For videos you make again and again, yes. For compositing, no.** HyperFrames has a timeline, and you can click a title and change its size or font in a panel. But the web page behind it is the real project. If you know HTML, that’s freeing. If you don’t, you’ll be asking an AI agent to make the changes, and HyperFrames is built for that too.",
  result:
    "In HyperFrames Studio 0.10.42 from the Store, both attempts to export an MP4 failed on our Mac while Studio tried to download Chrome. The 0.10.42 command-line tool made an MP4 with a browser we supplied. With a browser we’d set up beforehand, the 0.10.62 browser editor exported our one-minute film as a 1080p MP4.",
  snag: "Check the type in a short export. Our title looked heavier in the browser preview than in the finished video. Bundling the font files made this title match.",
  comparison: "Features",
  tradeoff:
    "HyperFrames animates web graphics, including 3D scenes. **It has no green-screen keyer, no After Effects expressions and no way to open an .aep**, and we found tools for hands and faces but no general motion tracker. For compositing, it’s the wrong tool.",
  compatibility: {
    heading: "Can HyperFrames open After Effects projects?",
    body: "**HyperFrames can’t open an .aep.** An animation exported with Bodymovin is a separate file. We haven’t tested that route. Render what you want to keep from After Effects and place it in HyperFrames as footage, or rebuild the animation as a page. To let a client change the animation, send the web project along with the movie.",
    evidence: {
      label: "See how a HyperFrames project is put together",
      href: "https://hyperframes.heygen.com/concepts/compositions",
    },
  },
  takeaway:
    "**Choose HyperFrames if you keep making the same video with new words or numbers, or you already work with a coding agent.** Weekly charts, product updates and personalized intros suit it perfectly. Stay with After Effects for one-off pieces you shape by hand and eye, and for anything with green screen or real compositing.",
  feedback:
    "One developer got a first cut of a demo from an AI agent. Another user found it painfully slow to edit 4K footage on Linux.",
  original: "after-effects",
  studies: {},
  stories: [
    {
      kind: "images",
      id: "arctic-norway-film",
      heading: "The same film in HyperFrames and EffectCraft",
      body: "HyperFrames keeps this film to three rows on the timeline, because each title is one block with its details in code. **It’s easier to read at a glance.** EffectCraft gives every line and title a layer of its own.",
      images: [
        {
          label: "HyperFrames",
          src: "/store-preview/guides/after-effects/hyperframes-main.webp",
          alt: "The Arctic Norway film open in HyperFrames’ browser editor",
        },
        {
          label: "EffectCraft",
          src: "/store-preview/guides/after-effects/effectcraft-main.webp",
          alt: "The Arctic Norway film open in EffectCraft",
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
      id: "one-template",
      heading: "Can HyperFrames make many versions of one video?",
      body: "**Yes, and this is where HyperFrames earns its place.** One chart template made all three of these videos in a single run with the HyperFrames 0.10.62 command-line tool. Each city needed only its name and twelve numbers, and the bars, labels and animation followed. What doesn’t work so well: long names and big numbers can break a layout, so try your worst case early.",
      images: [
        {
          label: "Tromsø",
          src: "/store-preview/guides/after-effects/daylight-tromso-hyperframes.webp",
          alt: "Daylight chart for Tromsø, from no daylight in January to 24 hours in June",
        },
        {
          label: "London",
          src: "/store-preview/guides/after-effects/daylight-london-hyperframes.webp",
          alt: "Daylight chart for London, from 8 hours in January to 17 in June",
        },
        {
          label: "Rome",
          src: "/store-preview/guides/after-effects/daylight-rome-hyperframes.webp",
          alt: "Daylight chart for Rome, from 9 hours in January to 15 in June",
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Aerial imagery of fjords and rivers in Arctic Norway",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        },
        " by anotherview, CC BY 3.0.",
        " Daylight hours are rounded from a calculation for each city’s latitude.",
      ],
    },
    {
      kind: "images",
      id: "font-weight",
      heading: "Does a HyperFrames export match the preview?",
      body: "**Not always, so watch the letters.** This title asked for an extra-light Mac font. HyperFrames swapped in its own, and the preview drew it heavier than the finished film did. When we bundled the Inter files and declared each weight in CSS, this title matched in the preview and export.",
      images: [
        {
          label: "Preview",
          src: "/store-preview/guides/after-effects/title-preview-hyperframes.webp",
          alt: "The title Arctic Norway in solid letters in the HyperFrames preview",
        },
        {
          label: "Export",
          src: "/store-preview/guides/after-effects/title-export-hyperframes.webp",
          alt: "The same title in very thin letters in the exported film",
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
      id: "code-beside-picture",
      heading: "Can AI edit a video in HyperFrames?",
      body: "**Yes.** HyperFrames’ guide says you can select an element in the browser editor and choose Ask agent. Paste the prompt into your AI agent to tell it which part of the video to change.",
      images: [
        {
          label: "HyperFrames",
          src: "/store-preview/guides/after-effects/hyperframes-chart.webp",
          alt: "Code, preview and settings for a chart in HyperFrames’ browser editor",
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
      "HyperFrames treats a video as a web page that moves. You write the page, or describe what you want and let an AI agent write it, and HyperFrames turns it into a finished movie. If you’ve ever built a website, that will feel natural. If you’ve spent years dragging layers around, it’ll feel like starting over.",
    good: [
      "**The next version takes almost no extra work.** We put three cities and their numbers in a list, and one HyperFrames 0.10.62 command made all three videos. The same setup would suit a weekly sales chart or a greeting with each customer’s name.",
      "**An agent can get you a long way in one go.** One person let theirs look around their app and asked for a demo video. It still needed a lot of polishing, but the first try did enough to make the video feel possible.",
      "**You can stay on your own computer.** HeyGen says its open-source command line tool and the browser editor it opens are free to use without signing in. You’ll need an account for HyperFrames Studio, whether you use it on HeyGen’s website or download the app. You’ll also need one for HeyGen’s voices and avatars.",
    ],
    bad: [
      "**You may still want a full editor.** One person did edit a whole video in HyperFrames, but there’s no green-screen tool.",
      "**Watch the finished movie before you send it.** The preview can draw your lettering heavier than the export does, and the built-in checker didn’t warn us. Add a font file for each weight you use, have the page load them, and check the export again.",
      "**Trimming by hand can be a chore.** The person who edited a whole video found the timeline painfully slow on a powerful Linux computer. HeyGen traced it to their camera’s 4K video format, which the app has to convert first on Linux. If your camera can record in H.264, use that.",
    ],
  },
  notes: {
    "open-aep":
      "HyperFrames can’t open an .aep. Render the shots you need in After Effects first, or rebuild the animation as a web page.",
    tracking:
      "HyperFrames can follow a hand and find a face. We found no general motion tracker.",
    titles: "HyperFrames animates text on a web page with a script.",
    easing:
      "Use easing presets or the speed curve in the editor, or set the timing in code.",
    cameras: "HyperFrames uses Three.js for camera moves.",
    mp4: "In HyperFrames Studio 0.10.42 from the Store, both attempts to export an MP4 failed on our Mac while Studio tried to download Chrome. The 0.10.42 command-line tool made an MP4 with a browser we supplied. With a browser we’d set up beforehand, the 0.10.62 browser editor exported our one-minute film as a 1080p MP4.",
    presets:
      "HyperFrames has ready-made titles, transitions and effects. It can’t load After Effects .ffx presets.",
    "plug-ins":
      "HyperFrames can’t run After Effects plug-ins. Render the shot in After Effects and bring it in as footage.",
  },
  questions: [
    [
      "Is HyperFrames free?",
      "**The part that makes videos on your own computer is.** It’s open source under the Apache license.",
      "HyperFrames plans",
      "https://hyperframes.studio/pricing",
    ],
    [
      "Do I need to know how to code to use HyperFrames?",
      "**No, but it helps.** You can describe a video to an AI agent and get a working project. Being able to read the page and change a word yourself saves a lot of back and forth.",
      "Getting started with HyperFrames",
      "https://hyperframes.heygen.com/quickstart",
    ],
    [
      "Can I use HyperFrames without signing in?",
      "**Yes, with the command line tool.** It makes videos on your own computer and opens a local editor, with no account. The Studio app asks for a free HeyGen account.",
      "Ways to use HyperFrames",
      "https://github.com/heygen-com/hyperframes",
    ],
    [
      "Can HyperFrames export a transparent title?",
      "**HyperFrames’ rendering guide lists MOV and WebM for transparent video.** Leave the background empty, and choose MOV if it’s going into Premiere Pro, Final Cut Pro or DaVinci Resolve. An MP4 fills the background in.",
      "HyperFrames export formats",
      "https://hyperframes.heygen.com/guides/rendering",
    ],
    [
      "What do I need before the first export?",
      "**You’ll need FFmpeg and a browser.** Studio 0.10.42 from the Store couldn’t download Chrome on our Mac, so try a short clip before your deadline.",
      "HyperFrames requirements",
      "https://github.com/heygen-com/hyperframes",
    ],
    [
      "Can I get chapter times for the video description?",
      "**Yes, with the Copy chapters mod for HyperFrames.** It gives you a list of titles and times you can paste under the video.",
      "Mods for HyperFrames",
      "https://www.agent-native.com/apps/store/hyperframes/",
    ],
  ],
};
