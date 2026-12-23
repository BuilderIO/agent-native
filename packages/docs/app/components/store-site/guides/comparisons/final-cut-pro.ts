import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finalCutPro: GuideData = {
  slug: "final-cut-pro",
  grid: {
    apps: ["Final Cut Pro", "Kdenlive", "FilmCraft", "Shotcut"],
    rows: [
      {
        id: "magnetic",
        name: "Magnetic timeline",
        values: ["verified", "missing", "missing", "missing"],
        sources: [
          "https://support.apple.com/guide/final-cut-pro/intro-to-the-magnetic-timeline-verb8fcfc133/mac",
          "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "multicam",
        name: "Multicam editing",
        values: ["verified", "verified", "verified", "missing"],
        note: "We found no multicam tool in Shotcut.",
        sources: [
          "https://support.apple.com/guide/final-cut-pro/intro-to-multicam-editing-ver23c76439/mac",
          "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/crates/engine/src/multicam.rs",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "nest",
        name: "Grouping clips into one",
        values: ["verified", "verified", "verified", "partial"],
        note: "Shotcut can group clips so they move together, or place a saved project on the timeline as one clip.",
        sources: [
          "https://support.apple.com/guide/final-cut-pro/intro-to-compound-clips-verbbd3496b/mac",
          "https://kdenlive.org/",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "auditions",
        name: "Trying alternate shots in place",
        values: ["verified", "missing", "missing", "missing"],
        note: "Final Cut Pro calls these auditions. We found no matching tool in Kdenlive, FilmCraft or Shotcut.",
        sources: [
          "https://support.apple.com/guide/final-cut-pro/intro-to-auditions-verbbd3587d/mac",
          "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "captions",
        name: "Automatic captions",
        values: ["verified", "partial", "missing", "verified"],
        note: "Kdenlive can do this once you’ve installed Python and downloaded a speech file. Its manual has no Python steps for the Mac. Shotcut downloads a speech file once. Both work on your own computer. The current release of FilmCraft can’t caption speech, but newer test builds can.",
        sources: [
          "https://support.apple.com/guide/final-cut-pro/generate-subtitles-automatically-verd6d52c4e8/mac",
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
          "https://support.apple.com/guide/final-cut-pro/import-closed-captions-ver4185ef95a/mac",
          "https://docs.kdenlive.org/en/effects_and_filters/subtitles.html",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "find",
        name: "Finding shots by what’s in them",
        values: ["verified", "missing", "missing", "missing"],
        note: "Final Cut Pro can search for people and objects in your footage, on Macs with Apple silicon. We found no tool for that in Kdenlive or Shotcut.",
        sources: [
          "https://www.apple.com/final-cut-pro/",
          "https://kdenlive.org/",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L231-L234",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "cutout",
        name: "Cutting out a person without a green screen",
        values: ["verified", "partial", "missing", "missing"],
        note: "Kdenlive can do this once you’ve installed Python and downloaded an extra tool. Its manual has no Python steps for the Mac. Shotcut’s feature list and its filters include no tool for this.",
        sources: [
          "https://www.apple.com/final-cut-pro/",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/alpha_mask_keying/object_mask.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L231-L234",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "tracking",
        name: "Following a moving object",
        values: ["verified", "verified", "partial", "verified"],
        note: "FilmCraft can make a mask follow something. We found no way to attach a title or a picture.",
        sources: [
          "https://support.apple.com/guide/final-cut-pro/intro-to-object-tracking-vera2cbb5ce9/mac",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/alpha_mask_keying/motion_tracker.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/crates/ui-egui/src/panels/masks.rs#L936",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "color",
        name: "Color wheels and scopes",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://support.apple.com/guide/final-cut-pro/use-the-color-wheels-effect-verd5e1fdffd/mac",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/color_image_correction/lift_gamma_gain.html",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "ramps",
        name: "Gradual speed changes",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://support.apple.com/guide/final-cut-pro/create-variable-speed-effects-ver95783cbbc/mac",
          "https://docs.kdenlive.org/en/effects_and_filters.html#effects-time-remapping",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "autoframe",
        name: "Automatic framing for vertical video",
        values: ["verified", "missing", "partial", "partial"],
        note: "FilmCraft follows simple rules to reframe a shot, so check each clip. In Shotcut, one crop covers the whole video, and it can follow a subject you track. In Kdenlive you set the frame yourself.",
        sources: [
          "https://support.apple.com/guide/final-cut-pro/adjust-framing-with-smart-conform-ver26664d93f/mac",
          "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/target-app-parity.md?plain=1#L115",
          "https://forum.shotcut.org/t/reframe-output-video-filter/45832/1",
        ],
      },
      {
        id: "systems",
        name: "Runs on Windows and Linux",
        values: ["missing", "verified", "verified", "verified"],
        sources: [
          "https://www.apple.com/final-cut-pro/",
          "https://kdenlive.org/",
          "https://github.com/storytold/filmcraft",
          "https://www.shotcut.org/",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Final Cut Pro",
      love: "People love **how quickly Final Cut Pro gets them to the finish line**, and that buying it once has brought years of updates.",
      miss: "People want **a steadier release**. After the move to version 13, several said that syncing multicam footage crashed or stopped working.",
      quotes: [
        {
          text: "FCP is just faster to edit and has a smoother end-to-end workflow",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=48395936",
        },
        {
          text: "have been using them for literally 13 years with all updates",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46601486",
        },
      ],
    },
    {
      name: "Kdenlive",
      love: "People love making **real films for nothing**. One has edited a handful of documentaries a year in Kdenlive for seven years.",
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
      love: "People love **FilmCraft’s familiar controls**, mostly if they come from Premiere. One person makes product videos by letting Claude Code run it.",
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
      love: "People love that Shotcut is **dependable on ordinary hardware**.",
      miss: "One former Final Cut Pro user missed **its built-in titles and effects**, though they found Shotcut easy to learn. Others report crashes and stuttering.",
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
      "Is there a free editor with a magnetic timeline?",
      "None of these three has one. They can close gaps for you while you trim or delete, but titles and music won’t stay attached to a shot on their own. Concat is a free editor with a magnetic timeline you can switch on. It’s still a beta, made mostly for short videos.",
      "Concat",
      "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
    ],
    [
      "Can I open a Final Cut Pro library on Windows?",
      "No. Export a finished video, your captions and your original footage from a Mac first. An XML file can carry the edit to software that supports it.",
      "Exporting XML from Final Cut Pro",
      "https://support.apple.com/guide/final-cut-pro/verdbd66ae/mac",
    ],
    [
      "Is Final Cut Pro a subscription now?",
      "You can choose. It’s $299.99 once on the Mac App Store, or part of Apple Creator Studio at $12.99 a month or $129 a year. Some premium content comes only with the subscription.",
      "Final Cut Pro prices",
      "https://www.apple.com/final-cut-pro/",
    ],
    [
      "Which one is best for YouTube?",
      "Kdenlive, for most people. It handles vertical video and gives you room to grow, and it can write captions from speech once you’ve set up Python. Shotcut is a good second choice if you want something simpler, and its captions need less setup.",
      "Kdenlive’s speech to text",
      "https://docs.kdenlive.org/en/effects_and_filters/speech_to_text.html",
    ],
    [
      "What about DaVinci Resolve?",
      "Several people use it alongside Final Cut Pro or left for it, mostly for color. It isn’t open source, so it’s outside this guide.",
      "DaVinci Resolve’s site",
      "https://www.blackmagicdesign.com/products/davinciresolve",
    ],
  ],
  gridIntro:
    "**You’ll find most of the tools. You won’t find the timeline.** None of the three closes gaps and keeps connected clips together the way Final Cut Pro does. If that’s what you love about it, try a short edit elsewhere before you plan a move.",
  takeaway:
    "**Stay with Final Cut Pro** if you already own it, you’re happy on a Mac, and the Magnetic Timeline is how you think. You’ve already paid for it, and some editors find it faster to cut in.\n\n**Choose Kdenlive** if you’re moving to Windows or Linux, or starting fresh without the $299.99. It covers the most of what you’d leave behind, though captions from speech and cutting out a person take some setup.\n\n**Choose FilmCraft** if passing timelines between editors matters more than polish. Treat it as early software and test it on something small.\n\n**Choose Shotcut** for simple edits, or if your computer is a few years old.",
  method:
    "We checked Final Cut Pro against Apple’s pages and didn’t run it. We checked most rows in the table against each maker’s documentation, and opened Kdenlive, FilmCraft and Shotcut on a Mac to check the rest. We tested FilmCraft’s file exchange with its command-line tool, not in its window.\n\nPerformance isn’t graded because we haven’t timed any of these apps yet.",
};
