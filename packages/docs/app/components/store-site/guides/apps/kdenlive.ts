import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
// The Premiere Pro guide isn’t published yet, so this review carries its own table and link.
// When it is, list Kdenlive under that guide’s `outside` and delete `outside`, `table`, `reports`
// and the last two sentences of `tradeoff` here.
export const kdenlive: AppGuide = {
  id: "kdenlive",
  name: "Kdenlive",
  path: "/apps/reviews/kdenlive/",
  title: "Kdenlive review: Can it replace Premiere Pro in 2027?",
  description:
    "Kdenlive suits people who make their own videos from start to finish. Keep Premiere Pro if clients send you its projects or you rely on After Effects.",
  intro:
    "Kdenlive gives you a proper timeline, multicam and color wheels, and it never sends a bill. So what would you give up by leaving Premiere Pro, and can you trust it with a video that matters?",
  edition:
    "December 2026 · Kdenlive 26.12 · Seen on a Mac, also for Windows and Linux",
  choice: "A free, open-source video editor with room to grow",
  reason:
    "Kdenlive gives you multicam, color wheels, scopes and captions without a subscription. Save a second copy of every project, because some people still lose work to crashes.",
  window: {
    src: "/store-preview/guides/kdenlive/main-kdenlive.webp",
    width: 3200,
    height: 2000,
    alt: "A travel film open in Kdenlive, with its clips at the top left, a snowy fjord in the preview, and titles, footage and music on the timeline",
  },
  slides: [],
  verdict: {
    intro:
      "Kdenlive has the parts you’d expect from a paid editor: a bin of clips, a large preview, and a stack of tracks below. It’s a good home for videos you start and finish yourself, from a product demo to a documentary. What it asks in return is some care, because its weak spot is reliability.",
    good: [
      "**It covers the whole edit.** Kdenlive’s manual takes you through trimming, switching between cameras, balancing color, adding captions and mixing sound, all in one free app. Nothing waits behind a paid version.",
      "**You can change computers and keep going.** Kdenlive runs on Windows, Mac and Linux. Premiere Pro doesn’t run on Linux, and Final Cut Pro only runs on Apple devices.",
      "**It’s looked after.** Kdenlive had a new release in every one of the last 12 months. Its makers say the latest, 26.12, fixes 32 crashes.",
    ],
    bad: [
      "**Some people still lose work.** Crashes come up often in what people write, including about versions from this year. The manual says Kdenlive keeps older copies of your project, but keep one of your own somewhere else too.",
      "**It’s a poor fit for shared projects.** Kdenlive can’t open Premiere Pro projects. We moved one short film out of it and opened that with another editor’s command-line tool. The color changes and the title words didn’t come along.",
      "**Two of its cleverest tools need setting up.** Before Kdenlive can turn speech into captions or cut a person out of a shot, its manual has you install Python, a free programming tool, and then download more on top. It gives no Python steps for the Mac.",
    ],
  },
  headline: "How does Kdenlive feel next to Premiere Pro?",
  body: "**You’ll recognize the room, even if the drawers are in different places.** Clips sit at the top left, the picture is beside them and the timeline runs along the bottom. Pick a clip and its effects open at the lower right. There are ready-made layouts for sorting footage, editing, sound, effects and color, much like Premiere Pro’s workspaces.",
  result:
    "Kdenlive’s manual covers the tools you reach for all day: ripple and slip trims, crossfades, animated movement, and sequences you can place inside other sequences. It says you can switch cameras while the footage plays, by clicking a picture or pressing a number. We’ve looked at finished short films in Kdenlive on a Mac, but we haven’t spent long days editing in it.",
  snag: "Older tutorials can send you to the wrong place, because Kdenlive reorganized its menus in December 2025. Look for one made since then. If you’re coming from Final Cut Pro, remember that titles and music won’t follow a shot unless you group them with it first.",
  comparison: "Features",
  tradeoff:
    "On paper, Kdenlive matches Premiere Pro on most of the everyday list, including multicam, proxies and steadying a shaky shot. Captions made from speech and cutting out a person are there too, but you have to set them up first. **The gaps show up when other people are involved.** It can’t open a Premiere Pro project. Its sound mixer sets the volume of each track, but we found no way to record your fader moves, and no loudness meter for checking a broadcast mix. The table below checks 15 features. Our Premiere Pro page uses a shorter list, so Premiere Pro’s Features score there is a little different.",
  compatibility: {
    heading:
      "Can I bring my Premiere Pro or Final Cut Pro projects to Kdenlive?",
    body: "**No, so finish open jobs where they are.** There’s one door between them. Adobe’s pages for plug-in makers say Premiere Pro can save a timeline as OpenTimelineIO, and Kdenlive’s manual says it can open that kind of file. We haven’t tried the two together, so test a short project before you count on it. Kdenlive doesn’t list Final Cut Pro’s XML at all, and we found no way to get a project out of CapCut.\n\n**Going the other way, expect the cuts and not the finish.** We saved a short film from Kdenlive as OpenTimelineIO and opened it with the command-line tool of FilmCraft, another free editor. The clips and music landed in the right places, and the transitions arrived as plain crossfades. The titles came through empty, and Kdenlive had left out the color. For a client, send the finished video as well.",
    evidence: {
      label: "How Kdenlive opens and saves timelines",
      href: "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
    },
  },
  takeaway:
    "**Choose Kdenlive if you make your own videos from start to finish** and want to stop renting an editor. It’s also the natural next step when a simple editor starts to feel small. Make one real video in it before you cancel anything.\n\n**Stay with Premiere Pro if clients or coworkers send you its projects**, or if your work leans on After Effects. **Stay with Final Cut Pro if you love its magnetic timeline**, because Kdenlive has nothing like it. **Stay with CapCut if you edit on your phone** or start from its ready-made videos.",
  feedback:
    "Kdenlive is graded on features and development so far. We’re still collecting people’s reports, and we haven’t finished testing its speed or how well files move between it and Premiere Pro. So there’s no overall grade yet.",
  original: "premiere-pro",
  studies: {},
  method: [
    [
      "Most rows in the feature table come from Kdenlive’s 26.12 manual and Adobe’s or Frame.io’s pages, and each links to its source. In Kdenlive we’ve seen the color wheels and scopes, the captions track and finished timelines on a Mac. We haven’t tried its speech captions, Object Mask, multicam or backups ourselves.",
    ],
    [
      "The export example is one 35-second film. We saved it from Kdenlive 26.12 as OpenTimelineIO and opened it with FilmCraft 0.21.1’s command-line tool, without its window.",
    ],
    [
      "The crash reports come from public posts and reviews. We haven’t reproduced them.",
    ],
  ],
  stories: [
    {
      kind: "story",
      id: "can-you-trust-kdenlive-with-an-important-project",
      heading: "Can you trust Kdenlive with an important project?",
      blocks: [
        {
          text: [
            "**With a safety net, yes. Without one, no.** People’s experiences are far apart. One has made a handful of documentaries a year with Kdenlive for seven years. Another says it lost far less of their work than Premiere Pro did. Someone else lost a whole day’s work.",
          ],
        },
        {
          text: [
            "The manual says Kdenlive makes a backup each time you save, and keeps older ones from the last hour, day and week. To go back to one, choose Open Backup File in the File menu.",
          ],
        },
        {
          text: [
            "**Don’t lean on autosave alone.** Kdenlive has it, but one person says it has saved every project and another says it did nothing when the app crashed. Save often, and copy the project to another drive when you stop for the day.",
          ],
        },
        {
          text: [
            "On Linux, check which version you’re getting. Some of this year’s angriest reviews are about versions from early 2024 or before. Two people had better luck with the AppImage, a single-file download on Kdenlive’s website, though another found it very unstable. Try a short project first.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-kdenlive-add-captions-for-you",
      heading: "Can Kdenlive add captions for you?",
      blocks: [
        {
          images: [
            {
              label: "Kdenlive",
              detail: "all the captions on one track above the footage",
              src: "/store-preview/guides/kdenlive/captions-kdenlive.webp",
              alt: "A caption selected in Kdenlive, shown over two people on a bridge, on the timeline and in a text box on the right",
              width: 3200,
              height: 2000,
            },
          ],
        },
        {
          text: [
            "Yes, once you’ve set it up. Kdenlive’s manual says it can listen to your video and write the captions on your own computer. We haven’t tried that part. You can also type captions, or open a caption file someone sends you.",
          ],
        },
        {
          text: [
            "What works well: **You can see every caption lined up with the footage.** Pick one and its words and timing open beside the timeline, ready to fix.",
          ],
        },
        {
          text: [
            "What doesn’t: The first time takes patience. The manual asks for Python, which most Linux systems already have, then a speech file. Whisper, the more accurate of its two speech tools, also needs about 2 GB of extra software. The manual has Python steps for Windows and Linux, but none for the Mac. Premiere Pro has this built in. If you want CapCut’s animated words, expect plainer captions here.",
          ],
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Tears of Steel",
          href: "https://mango.blender.org/",
        },
        ", (CC) Blender Foundation, CC BY 3.0.",
      ],
    },
    {
      kind: "story",
      id: "can-kdenlive-do-serious-color-work",
      heading: "Can Kdenlive do serious color work?",
      blocks: [
        {
          images: [
            {
              label: "Kdenlive",
              detail: "scopes on the left and color wheels on the right",
              src: "/store-preview/guides/kdenlive/color-kdenlive.webp",
              alt: "The Color layout in Kdenlive, with red, green and blue scopes and a vectorscope beside a frozen waterfall, and three color wheels on the right",
              width: 3200,
              height: 2000,
            },
          ],
        },
        {
          text: [
            "Yes, for most videos. Separate wheels change the shadows, midtones and highlights, and the scopes show what each move does to the picture. In this frame they show that the brightest parts have already hit the top, so brightening the whole shot could wash out the pale sky.",
          ],
        },
        {
          text: [
            "What works well: **You can match two shots by looking at the scopes instead of guessing.** Kdenlive’s website says you can also load a ready-made look, called a LUT.",
          ],
        },
        {
          text: [
            "What doesn’t: **Think twice if you film in 10-bit so you can push the color later.** The manual says a finished video keeps that extra depth only if you use no effects or transitions, apart from a few it marks as safe. That’s a real limit for paid camera work.",
          ],
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Aerial imagery of fjords and rivers in Arctic Norway",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        },
        " by anotherview, CC BY 3.0. Music: ",
        {
          text: "Frost Waltz",
          href: "https://incompetech.com/music/royalty-free/licenses/",
        },
        " by Kevin MacLeod, CC BY 4.0.",
      ],
    },
    {
      kind: "story",
      id: "can-kdenlive-cut-out-a-person-without-a-green-screen",
      heading: "Can Kdenlive cut out a person without a green screen?",
      blocks: [
        {
          text: [
            "Its manual says yes, with a tool called Object Mask. You click the person, or draw a box around them, and Kdenlive makes a mask for that part of the clip. We haven’t tried it, so test it on your own footage before you plan a shoot around it.",
          ],
        },
        {
          text: [
            "The manual says you can add a missed part or leave one out before you make the mask. If you do have a green screen, it lists separate tools for that.",
          ],
        },
        {
          text: [
            "The catch is the setup. Like captions, it needs Python and an extra download first, and the manual has no Python steps for the Mac. **If you do this every week, Premiere Pro and CapCut spare you the setup.**",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Is Kdenlive really free?",
      "Yes. It’s open source, made by a small, mostly volunteer team, and paid for by donations. There’s no paid version. Premiere Pro costs US$22.99 a month in the United States on a yearly plan, or about $276 a year.",
      "Adobe’s price for Premiere",
      "https://www.adobe.com/products/premiere/plans.html",
    ],
    [
      "Does Kdenlive work on a Mac?",
      "Yes, on macOS 14.4 or later, with separate downloads for Apple silicon and Intel Macs. Kdenlive’s manual says your Mac may warn you the first time you open it, and shows what to do.",
      "Kdenlive’s downloads",
      "https://kdenlive.org/download/",
    ],
    [
      "Can Kdenlive edit HDR video?",
      "Don’t plan on it. One person wrote in April 2026 that it still couldn’t handle HDR, and most of Kdenlive’s effects drop the extra color depth HDR needs. We haven’t tried it. Use another editor if a client asks for HDR.",
      "What the manual says about 10-bit video",
      "https://docs.kdenlive.org/en/exporting/render.html",
    ],
    [
      "Is Kdenlive a good replacement for Final Cut Pro?",
      "It is if you’re leaving the Mac or want something free. You’ll miss the magnetic timeline, finding a shot by describing it, and automatic framing for vertical video. Kdenlive does have multicam, color wheels and object tracking.",
      "How editing works in Kdenlive",
      "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
    ],
    [
      "Is Kdenlive a good replacement for CapCut?",
      "On a computer, yes, if you want more control and don’t mind learning. It has a layout for vertical video, with guides for keeping text in view. There’s no phone app, no voice made from text and no ready-made videos to fill in.",
      "Vertical video in Kdenlive",
      "https://kdenlive.org/news/releases/25.12.0/",
    ],
    [
      "Is it safe to open a Kdenlive project from someone else?",
      "Update first. Version 26.12 fixed two security holes that a harmful project file could use to damage your files or run code on your computer. Even then, only open projects from people you trust.",
      "What’s new in Kdenlive 26.12",
      "https://kdenlive.org/news/releases/26.12.0/",
    ],
  ],
  reports: [
    {
      name: "Premiere Pro",
      love: "**The praise is practical.** Switching to proxies made editing much better for one person, and autosave rescued most of another’s work. A third says nothing else matches Adobe’s apps for sharing one project between them.",
      miss: "**They miss being able to trust it.** Crashes and lost edits come up again and again, along with the monthly bill.",
      quotes: [
        {
          text: "there is no competition if you need compatible project between different programs",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=34721721",
        },
        {
          text: "I've had significantly fewer lost-work incidents with kdenlive than I did with Premiere Pro",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47816252",
        },
      ],
    },
    {
      name: "Kdenlive",
      love: "**People love that Kdenlive sits between a beginner’s app and a studio one.** Newcomers finish a first video in it, and some have relied on it for years.",
      miss: "**They miss being sure their work is safe.** Crashes come up often. Others find simple jobs hard to work out, or want better tools for text. Kdenlive’s title editor had several upgrades in 2026.",
      quotes: [
        {
          text: "Kdenlive hits the perfect sweet spot for me.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47815642",
        },
        {
          text: "With zero video-editing experience, I was able to easily edit a demo video, cutting portions, clipping pauses, etc.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47819691",
        },
        {
          text: "this software most certainly will crash and destroy your work",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47815926",
        },
        {
          text: "Kdenlive is there but its text editing capabilities are really lack luster.",
          source: "Hacker News, 2025",
          href: "https://news.ycombinator.com/item?id=46102134",
        },
      ],
    },
  ],
  outside: {
    id: "kdenlive",
    name: "Kdenlive",
    icon: "kdenlive.png",
    href: "https://kdenlive.org/",
    action: "Visit Kdenlive",
  },
  table: {
    apps: ["Premiere Pro", "Kdenlive"],
    rows: [
      {
        id: "prproj",
        name: "Opens Premiere Pro projects",
        values: ["verified", "missing"],
        note: "Kdenlive’s menus and manual list its own projects and OpenTimelineIO, not Premiere Pro’s files.",
        sources: [
          "https://blog.frame.io/2024/09/30/ultimate-guide-to-premiere-pro-productions/",
          "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
        ],
      },
      {
        id: "mixer",
        name: "Mixer that records fader moves",
        values: ["verified", "partial"],
        note: "Kdenlive has a track mixer, but we found no way to record your moves.",
        sources: [
          "https://blog.frame.io/2018/01/22/premiere-pro-audio-tools/",
          "https://docs.kdenlive.org/en/effects_and_filters/audio.html",
        ],
      },
      {
        id: "loudness",
        name: "Loudness meters",
        values: ["verified", "partial"],
        note: "Kdenlive shows peak levels and can set loudness to the broadcast standard, but we found no loudness meter.",
        sources: [
          "https://blog.frame.io/2022/09/26/lesser-known-premiere-pro-tools/",
          "https://docs.kdenlive.org/en/effects_and_filters/lists/audio_effects_list.html",
        ],
      },
      {
        id: "linux",
        name: "Runs on Linux",
        values: ["missing", "verified"],
        sources: [
          "https://news.ycombinator.com/item?id=34721721",
          "https://kdenlive.org/download/",
        ],
      },
      {
        id: "captions",
        name: "Automatic captions",
        values: ["verified", "partial"],
        note: "Kdenlive can do this once you’ve installed Python and downloaded a speech file. The manual has no Python steps for the Mac.",
        sources: [
          "https://blog.frame.io/2021/09/20/adobe-premiere-pro-speech-to-text/",
          "https://docs.kdenlive.org/en/effects_and_filters/speech_to_text.html",
        ],
      },
      {
        id: "cutout",
        name: "Cutting out a person without a green screen",
        values: ["verified", "partial"],
        note: "Kdenlive can do this once you’ve installed Python and downloaded an extra tool. The manual has no Python steps for the Mac.",
        sources: [
          "https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/object-masking.html",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/alpha_mask_keying/object_mask.html",
        ],
      },
      {
        id: "exchange",
        name: "Timelines to and from other editors",
        values: ["verified", "verified"],
        note: "Kdenlive does this with OpenTimelineIO only. We opened one export with FilmCraft’s command-line tool. The cuts came through and transitions became plain crossfades, but the titles were empty and the color was gone.",
        sources: [
          "https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/projectconverter",
          "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
        ],
      },
      {
        id: "multicam",
        name: "Multicam editing",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2023/04/10/editors-guide-syncing-premiere-pro-projects/",
          "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
        ],
      },
      {
        id: "trims",
        name: "Ripple trims",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2022/09/26/lesser-known-premiere-pro-tools/",
          "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
        ],
      },
      {
        id: "nest",
        name: "Grouping clips into one",
        values: ["verified", "verified"],
        note: "Kdenlive calls this a sequence. Change it once and it changes everywhere you used it.",
        sources: [
          "https://blog.frame.io/2022/10/03/7-simple-video-editing-tricks/",
          "https://docs.kdenlive.org/en/cutting_and_assembling/sequence.html",
        ],
      },
      {
        id: "proxies",
        name: "Proxies for heavy footage",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2024/07/29/updated-guide-premiere-pro-proxies-and-proxy-workflows/",
          "https://docs.kdenlive.org/en/project_and_asset_management/project_settings/proxy_settings.html",
        ],
      },
      {
        id: "srt",
        name: "Caption files (SRT)",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2023/10/16/premiere-pro-text-based-editing/",
          "https://docs.kdenlive.org/en/effects_and_filters/subtitles.html",
        ],
      },
      {
        id: "color",
        name: "Color wheels and scopes",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2024/08/25/complete-2024-premiere-pro-color-correction-guide/",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/color_image_correction/lift_gamma_gain.html",
        ],
        tested: [1],
      },
      {
        id: "keyframes",
        name: "Animated zooms and movement",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2023/09/20/insider-tips-use-keyframe-interpolation-for-smoother-animation-premiere-pro/",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/transform_distort_perspective/transform.html",
        ],
      },
      {
        id: "steady",
        name: "Steadying shaky video",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2024/07/29/updated-guide-premiere-pro-proxies-and-proxy-workflows/",
          "https://docs.kdenlive.org/en/project_and_asset_management/project_bin/project_bin_use.html",
        ],
      },
    ],
  },
};
