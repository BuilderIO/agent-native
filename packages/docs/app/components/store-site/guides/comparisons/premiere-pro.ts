import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const premierePro: GuideData = {
  slug: "premiere-pro",
  grid: {
    apps: ["Premiere Pro", "Kdenlive", "FilmCraft", "Shotcut"],
    rows: [
      {
        id: "prproj",
        name: "Opens Premiere Pro projects",
        values: ["verified", "missing", "missing", "missing"],
        sources: [
          "https://blog.frame.io/2024/09/30/ultimate-guide-to-premiere-pro-productions/",
          "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
          "https://github.com/storytold/filmcraft#interchange",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "exchange",
        name: "Timelines to and from other editors",
        values: ["verified", "verified", "verified", "partial"],
        note: "Shotcut can save a basic list of cuts, but can’t open one.",
        sources: [
          "https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/projectconverter",
          "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
          "https://github.com/storytold/filmcraft#interchange",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "multicam",
        name: "Multicam editing",
        values: ["verified", "verified", "verified", "missing"],
        note: "We found no multicam tool in Shotcut.",
        sources: [
          "https://blog.frame.io/2023/04/10/editors-guide-syncing-premiere-pro-projects/",
          "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/crates/engine/src/multicam.rs",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "trims",
        name: "Ripple trims",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://blog.frame.io/2022/09/26/lesser-known-premiere-pro-tools/",
          "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
          "https://github.com/storytold/filmcraft",
          "https://forum.shotcut.org/t/trimming-clips/49216",
        ],
      },
      {
        id: "nest",
        name: "Grouping clips into one",
        values: ["verified", "verified", "verified", "partial"],
        note: "Shotcut can group clips so they move together, or place a saved project on the timeline as one clip.",
        sources: [
          "https://blog.frame.io/2022/10/03/7-simple-video-editing-tricks/",
          "https://kdenlive.org/",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "proxies",
        name: "Proxies for heavy footage",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://blog.frame.io/2024/07/29/updated-guide-premiere-pro-proxies-and-proxy-workflows/",
          "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/target-app-parity.md?plain=1#L123",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "captions",
        name: "Automatic captions",
        values: ["verified", "partial", "missing", "verified"],
        note: "Kdenlive can do this once you’ve installed Python and downloaded a speech file. Its manual has no Python steps for the Mac. Shotcut downloads a speech file once. Both work on your own computer. The current release of FilmCraft can’t caption speech, but newer test builds can.",
        sources: [
          "https://blog.frame.io/2021/09/20/adobe-premiere-pro-speech-to-text/",
          "https://docs.kdenlive.org/en/effects_and_filters/speech_to_text.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/transcripts.md",
          "https://www.shotcut.org/blog/new-release-250726/",
        ],
      },
      {
        id: "srt",
        name: "Caption files (SRT)",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://blog.frame.io/2023/10/16/premiere-pro-text-based-editing/",
          "https://docs.kdenlive.org/en/effects_and_filters/subtitles.html",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "color",
        name: "Color wheels and scopes",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://blog.frame.io/2024/08/25/complete-2024-premiere-pro-color-correction-guide/",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/color_image_correction/lift_gamma_gain.html",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "keyframes",
        name: "Animated zooms and movement",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://blog.frame.io/2023/09/20/insider-tips-use-keyframe-interpolation-for-smoother-animation-premiere-pro/",
          "https://kdenlive.org/",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "steady",
        name: "Steadying shaky video",
        values: ["verified", "verified", "partial", "verified"],
        note: "FilmCraft’s stabilizer is still limited, by its makers’ own account.",
        sources: [
          "https://blog.frame.io/2024/07/29/updated-guide-premiere-pro-proxies-and-proxy-workflows/",
          "https://kdenlive.org/",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/target-app-parity.md?plain=1#L115",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "cutout",
        name: "Cutting out a person without a green screen",
        values: ["verified", "partial", "missing", "missing"],
        note: "Kdenlive can do this once you’ve installed Python and downloaded an extra tool. Its manual has no Python steps for the Mac. Shotcut’s feature list and its filters include no tool for this.",
        sources: [
          "https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/object-masking.html",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/alpha_mask_keying/object_mask.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L231-L234",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "mixer",
        name: "Mixer that records fader moves",
        values: ["verified", "partial", "verified", "missing"],
        note: "Kdenlive has a track mixer, but we found no way to record your moves. Shotcut has a volume slider on each track.",
        sources: [
          "https://blog.frame.io/2018/01/22/premiere-pro-audio-tools/",
          "https://docs.kdenlive.org/en/effects_and_filters/audio.html",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "loudness",
        name: "Loudness meters",
        values: ["verified", "partial", "verified", "verified"],
        note: "Kdenlive shows peak levels and can set loudness to the broadcast standard, but we found no loudness meter.",
        sources: [
          "https://blog.frame.io/2022/09/26/lesser-known-premiere-pro-tools/",
          "https://docs.kdenlive.org/en/effects_and_filters/audio.html",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "linux",
        name: "Runs on Linux",
        values: ["missing", "verified", "verified", "verified"],
        sources: [
          "https://news.ycombinator.com/item?id=34721721",
          "https://kdenlive.org/",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Premiere Pro",
      love: "People love **how Premiere Pro fits the rest of their work**. One says they couldn’t work without its proxies on high-resolution footage.",
      miss: "People want **stability**. Crashes and lost work hurt most, and one editor lost three months of work on a short film.",
      quotes: [
        {
          text: "no competition if you need compatible project between different programs",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=34721721",
        },
        {
          text: "I've had significantly fewer lost-work incidents with kdenlive than I did with Premiere Pro",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47816252",
        },
        {
          text: "I cut out Adobe to cut costs and I miss it",
          source: "Hacker News, 2020",
          href: "https://news.ycombinator.com/item?id=25029091",
        },
      ],
    },
    {
      name: "Kdenlive",
      love: "People love doing **serious work without the bill**. One has edited a handful of documentaries a year in Kdenlive for seven years.",
      miss: "People want **fewer crashes and smoother playback** once effects stack up. Reports continue on this year’s versions.",
      quotes: [
        {
          text: "It's much more capable than basic editors like iMovie, but doesn't have the overwhelming learning curve",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47815642",
        },
        {
          text: "even adding the most basic effects will cause a slideshow when scrubbing",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49624068",
        },
      ],
    },
    {
      name: "FilmCraft",
      love: "People love **how familiar FilmCraft feels**. One recognized it from Premiere, and another makes product videos by letting Claude Code run it.",
      miss: "People want **more speed**. They report slow exports and frozen previews in FilmCraft.",
      quotes: [
        {
          text: "I've been using filmcraft for video editing and I've had no issues",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50421733",
        },
        {
          text: "I'm still using Davinci Resolve Studio as Filmcraft isn't as far along as Photocraft",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50234179",
        },
      ],
    },
    {
      name: "Shotcut",
      love: "People love that Shotcut is **dependable on ordinary hardware**. One creator has made over 150 YouTube videos with it.",
      miss: "People want **smoother playback**. Some report crashes, and stuttering once effects pile up in Shotcut.",
      quotes: [
        {
          text: "Shotcut worked well on my 2014 Macbook Pro",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31684394",
        },
        {
          text: "I've become fairly productive and crashes are extremely rare",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31690223",
        },
      ],
    },
  ],
  questions: [
    [
      "Can any free editor open a .prproj file?",
      "Not in their current releases. Newer test builds of FilmCraft list a partial import, which we haven’t tried. Export the timeline from Premiere as Final Cut Pro XML, AAF or OpenTimelineIO while you still have access, and keep your original footage in one folder.",
      "The formats FilmCraft can open",
      "https://github.com/storytold/filmcraft#interchange",
    ],
    [
      "What should I do before I cancel Premiere?",
      "Export every timeline you might need again, keep a copy of any caption files, and render a finished movie of each project. Copy the original footage to the same folder, so nothing is left behind on an old drive.",
      "Adobe’s list of Premiere export formats",
      "https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/projectconverter",
    ],
    [
      "Which one feels most like Premiere?",
      "FilmCraft. It copies Premiere’s panels, tools and shortcuts, and one user said it felt familiar. It’s also the youngest, so test it on something small.",
      "FilmCraft on GitHub",
      "https://github.com/storytold/filmcraft",
    ],
    [
      "Is there a replacement for After Effects in these editors?",
      "Not a full one. They can animate titles and clips, but there’s no live link to a separate motion graphics program. If that’s the center of your work, stay with Adobe.",
      "How proxies move from Premiere to After Effects",
      "https://blog.frame.io/2024/07/29/updated-guide-premiere-pro-proxies-and-proxy-workflows/",
    ],
    [
      "What about DaVinci Resolve?",
      "Many people moved from Premiere to Resolve and are happy there. It isn’t open source, so it’s outside this guide, but it’s worth a look if you need a mature professional tool.",
      "DaVinci Resolve’s site",
      "https://www.blackmagicdesign.com/products/davinciresolve",
    ],
  ],
  gridIntro:
    "**All three cover the cut itself. What sets them apart is captions, sound and how finished they feel.** None of them opens a Premiere project, and we found no link to After Effects. If your work depends on either, that decides it before anything on this list.",
  takeaway:
    "**Stay with Premiere Pro** if clients send you Premiere projects, your graphics come from After Effects, or you rely on add-ons made for Premiere.\n\n**Choose Kdenlive** if you own your projects from start to finish. It’s our first suggestion for most people leaving Premiere, because it covers color and multicam and has years of real films behind it.\n\n**Choose FilmCraft** if you want Premiere’s way of working and can live with early software. Start with a short edit, export it, and watch it all the way through before you trust it with a job.\n\n**Choose Shotcut** if your edits are simple and your computer isn’t new.",
  method:
    "We checked Premiere Pro against Adobe’s and Frame.io’s pages, some of them from 2018 to 2024, and haven’t confirmed each tool in today’s app. We checked most rows in the table against each maker’s documentation, and opened Kdenlive, FilmCraft and Shotcut on a Mac to check the rest. We tested file exchange with FilmCraft’s command-line tool, not in its window.\n\nPerformance isn’t graded because we haven’t timed any of these apps yet.",
};
