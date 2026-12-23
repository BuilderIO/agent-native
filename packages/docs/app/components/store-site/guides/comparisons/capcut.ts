import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const capcut: GuideData = {
  slug: "capcut",
  grid: {
    apps: ["CapCut", "Concat", "Kdenlive", "Shotcut", "FilmCraft"],
    rows: [
      {
        id: "captions",
        name: "Automatic captions",
        values: ["verified", "verified", "partial", "verified", "missing"],
        note: "Concat and Shotcut download a speech file once. Kdenlive also needs you to install Python, and its manual has no Python steps for the Mac. All three then work on your own computer. The current release of FilmCraft can’t caption speech, but newer test builds can. Some of CapCut’s captions need Pro.",
        sources: [
          "https://www.capcut.com/help/how-to-recognise-subtitles",
          "https://concatapp.com/guides/auto-captions",
          "https://docs.kdenlive.org/en/effects_and_filters/speech_to_text.html",
          "https://www.shotcut.org/blog/new-release-250726/",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/transcripts.md",
        ],
      },
      {
        id: "srt",
        name: "Caption files (SRT)",
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "CapCut reads caption files on a computer and on the web, but not on a phone.",
        sources: [
          "https://www.capcut.com/help/how-to-import-subtitles",
          "https://concatapp.com/guides/auto-captions",
          "https://docs.kdenlive.org/en/effects_and_filters/subtitles.html",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft",
        ],
      },
      {
        id: "templates",
        name: "Ready-made templates",
        values: ["verified", "partial", "partial", "partial", "partial"],
        note: "CapCut’s full gallery is on the phone, with a smaller set on the web and desktop. In Concat you can save a project of your own as a template, but none come with it. Kdenlive, Shotcut and FilmCraft have title and graphics templates, not whole videos.",
        sources: [
          "https://www.capcut.com/help/use-and-export-templates-in-capcut",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://kdenlive.org/",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft",
        ],
      },
      {
        id: "vertical",
        name: "Vertical video",
        values: ["verified", "verified", "verified", "verified", "verified"],
        sources: [
          "https://www.capcut.com/resource/pc-professional-video-editor",
          "https://concatapp.com/guides/vertical-video",
          "https://kdenlive.org/",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft",
        ],
      },
      {
        id: "dissolves",
        name: "Crossfades",
        values: ["verified", "verified", "verified", "verified", "verified"],
        sources: [
          "https://www.capcut.com/tools/desktop-video-editor",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://kdenlive.org/",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft",
        ],
      },
      {
        id: "keyframes",
        name: "Animated zooms and movement",
        values: ["verified", "verified", "verified", "verified", "verified"],
        sources: [
          "https://www.capcut.com/resource/how-to-add-keyframes-in-capcut",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://kdenlive.org/",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft",
        ],
      },
      {
        id: "ramps",
        name: "Gradual speed changes",
        values: ["verified", "verified", "verified", "verified", "verified"],
        sources: [
          "https://www.capcut.com/tools/slow-motion-video-editor",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://docs.kdenlive.org/en/effects_and_filters.html#effects-time-remapping",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft",
        ],
      },
      {
        id: "green",
        name: "Green screen",
        values: ["verified", "verified", "verified", "verified", "verified"],
        sources: [
          "https://www.capcut.com/resource/how-to-remove-green-screen-in-capcut",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://kdenlive.org/",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft",
        ],
      },
      {
        id: "cutout",
        name: "Cutting out a person without a green screen",
        values: ["verified", "verified", "partial", "missing", "missing"],
        note: "Kdenlive can do this once you’ve installed Python and downloaded an extra tool. Its manual has no Python steps for the Mac. Shotcut’s feature list and its filters include no tool for this.",
        sources: [
          "https://www.capcut.com/tools/video-background-remover",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/alpha_mask_keying/object_mask.html",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L231-L234",
        ],
      },
      {
        id: "color",
        name: "Color wheels and scopes",
        values: ["partial", "missing", "verified", "verified", "verified"],
        note: "CapCut has color wheels. Its pages don’t mention scopes. Concat can load color presets, called LUTs, but we found no wheels or scopes.",
        sources: [
          "https://www.capcut.com/tools/desktop-video-editor",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/color_image_correction/lift_gamma_gain.html",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft",
        ],
      },
      {
        id: "noise",
        name: "Background noise removal",
        values: ["verified", "verified", "verified", "verified", "verified"],
        sources: [
          "https://www.capcut.com/tools/remove-background-noise-from-audio",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://kdenlive.org/",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft",
        ],
      },
      {
        id: "steady",
        name: "Steadying shaky video",
        values: ["verified", "verified", "verified", "verified", "partial"],
        note: "FilmCraft’s stabilizer is still limited, by its makers’ own account.",
        sources: [
          "https://www.capcut.com/resource/capcut-stabilizer",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://kdenlive.org/",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/target-app-parity.md?plain=1#L115",
        ],
      },
      {
        id: "tracking",
        name: "Following a moving object",
        values: ["verified", "missing", "verified", "verified", "partial"],
        note: "FilmCraft can make a mask follow something. We found no way to attach a title or a picture. We found no tracking tool in Concat.",
        sources: [
          "https://www.capcut.com/resource/pc-professional-video-editor",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/alpha_mask_keying/motion_tracker.html",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/crates/ui-egui/src/panels/masks.rs#L936",
        ],
      },
      {
        id: "tts",
        name: "Text to speech",
        values: ["verified", "verified", "missing", "verified", "verified"],
        note: "Kdenlive turns speech into text, but we found no tool for the other way round.",
        sources: [
          "https://www.capcut.com/tools/text-to-speech",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://docs.kdenlive.org/en/effects_and_filters/speech_to_text.html",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L231-L234",
        ],
      },
      {
        id: "phone",
        name: "Phone app",
        values: ["verified", "partial", "missing", "missing", "missing"],
        note: "Concat runs on Android, not on iPhone.",
        sources: [
          "https://www.capcut.com",
          "https://concatapp.com/guides/system-requirements",
          "https://kdenlive.org/",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft",
        ],
      },
      {
        id: "watermark",
        name: "Free exports without a watermark",
        values: ["partial", "verified", "unknown", "verified", "verified"],
        note: "CapCut says free accounts may get a watermark on 4K exports from the web. We found no public page that says either way for Kdenlive.",
        sources: [
          "https://www.capcut.com/help/export-videos-in-capcut",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://kdenlive.org/",
          "https://www.shotcut.org/",
          "https://github.com/storytold/filmcraft",
        ],
      },
      {
        id: "exchange",
        name: "Timelines to and from other editors",
        values: ["missing", "missing", "verified", "partial", "verified"],
        note: "Shotcut can save a basic list of cuts, but can’t open one. We found no way to do this in CapCut or Concat.",
        sources: [
          "https://www.capcut.com/help/export-videos-in-capcut",
          "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
          "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
          "https://www.shotcut.org/features/",
          "https://github.com/storytold/filmcraft#interchange",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "CapCut",
      love: "People love **how fast CapCut is**, its easy captions, and an interface they already understand.",
      miss: "People miss **tools that used to be free**. Smooth slow motion comes up again and again, along with transitions and text animations that moved to Pro. A few also had trouble canceling.",
      quotes: [
        {
          text: "IMO it has the best UI of any video editing software I've used",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=44708451",
        },
        {
          text: "blown away by the top quality tool you get for free",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=45765152",
        },
      ],
    },
    {
      name: "Concat",
      love: "One person praised **how light Concat feels**. Another already prefers it to CapCut on the desktop, even after several failed exports.",
      miss: "People want **ready-made animations, more caption styles** and fonts that behave. Someone who edits for clients lost their brand fonts after an update.",
      quotes: [
        {
          text: "super fast, lightweight, and runs smoothly even on older hardware",
          source: "GitHub",
          href: "https://github.com/jub0t/Concat/issues/1016",
        },
      ],
    },
    {
      name: "Kdenlive",
      love: "People love that Kdenlive gives them **room to grow**. One has used it for a handful of documentaries a year for seven years.",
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
      name: "Shotcut",
      love: "People love that Shotcut **gets work done on modest hardware**. One creator has made over 150 YouTube videos with it.",
      miss: "People want **a gentler start**. Some beginners find Shotcut complicated without a tutorial, and others report crashes and stuttering once effects pile up.",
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
    {
      name: "FilmCraft",
      love: "People love **FilmCraft’s familiar controls**. One found it familiar from Premiere, and another makes product videos by letting Claude Code run it.",
      miss: "People want **more speed and polish**. Several couldn’t get exports to use their graphics card.",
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
  ],
  questions: [
    [
      "Is CapCut really free?",
      "You can edit and export for free as long as every item in the project is free. Pro effects, transitions and some AI tools need a subscription or have to come out before you export. On the web, 4K exports from a free account may carry a watermark. Some people also report being asked to pay to remove one.",
      "CapCut’s export help",
      "https://www.capcut.com/help/export-videos-in-capcut",
    ],
    [
      "Which alternative makes captions automatically?",
      "Concat and Shotcut do, and Kdenlive can once you’ve set up Python. Concat is the closest to CapCut because it puts styled captions straight onto the video. All three do the work on your own computer.",
      "Concat’s guide to automatic captions",
      "https://concatapp.com/guides/auto-captions",
    ],
    [
      "Can I open my CapCut projects in another editor?",
      "We found no way to do it. Bring your original clips and any caption files, and rebuild the edit. Export finished videos before you leave.",
      "Saving captions from CapCut",
      "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
    ],
    [
      "Is there an open source CapCut for iPhone?",
      "None of our four picks has a current iPhone app, though Concat works on Android. OpenReel is open source and does have one. We haven’t tried it yet, so test it on a short clip first.",
      "OpenReel",
      "https://apps.apple.com/app/openreel-video/id6770714857",
    ],
    [
      "Can I use CapCut’s music in my videos elsewhere?",
      "Don’t assume so. The standard sounds are for personal use, and the business library is cleared for CapCut and TikTok. The US has its own version of these terms, so check the one that applies to you. For YouTube or client work, use music you’ve licensed yourself.",
      "CapCut’s license for music and other material",
      "https://www.capcut.com/clause/material-license-agreement",
    ],
  ],
  gridIntro:
    "**Captions and templates are where the choice is made.** Concat and Shotcut turn speech into captions, and Kdenlive can after some setup. None has anything like CapCut’s template gallery, so expect to build your own look once and reuse it.",
  takeaway:
    "**Stay with CapCut** if you edit on an iPhone, rely on templates or need a post out within the hour. Nothing here matches that combination.\n\n**Switch to Concat** if you mostly make captioned shorts and want your footage to stay on your computer. Try it on a video that isn’t due today, because it’s still a beta.\n\n**Choose Kdenlive** if your videos are getting longer or you care about color. Give yourself a weekend to feel at home.\n\n**Choose Shotcut** if your computer is older or you want something simpler with captions built in. Save often, because some people report crashes.\n\n**Choose FilmCraft** if you know Premiere or need to pass timelines to other editors, and you can live with early software.",
  method:
    "We checked CapCut against its own help pages. We checked most rows in the table against each maker’s documentation, and opened Concat, Kdenlive, Shotcut and FilmCraft on a Mac to check the rest. The films we made in Concat were put together through its connection to an AI assistant, not by hand. We tested file exchange with FilmCraft’s command-line tool.\n\nPerformance isn’t graded because we haven’t timed any of these apps yet.",
};
