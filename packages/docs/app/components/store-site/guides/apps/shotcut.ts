import type { AppGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
// The Premiere Pro guide isn’t published yet, so this review carries its own table and link.
// When it is, list Shotcut under that guide’s `outside` and delete `outside`, `table`, `reports`
// and the last two sentences of `tradeoff` here.
export const shotcut: AppGuide = {
  id: "shotcut",
  name: "Shotcut",
  path: "/apps/reviews/shotcut/",
  title: "Shotcut review: Is it a good free Premiere Pro alternative in 2027?",
  description:
    "Shotcut suits people who make their own tutorials, talking heads and family films. Keep Premiere Pro if people send you its projects or you use several cameras.",
  intro:
    "Not every video needs Premiere Pro. If yours are mostly one person talking, a screen recording or a family trip, Shotcut might be all the editor you need. The question is how much you’d miss on the days when a project gets bigger.",
  edition: "December 2026 · Shotcut 26.11.15 for Mac, Windows and Linux",
  choice: "A free, open-source video editor for simple videos",
  reason:
    "Shotcut covers cutting, titles, captions and color without a subscription. It suits people who finish their own videos and don’t trade projects with other editors.",
  window: {
    src: "/store-preview/guides/shotcut/main-shotcut.webp",
    width: 3200,
    height: 2000,
    alt: "A travel film open in Shotcut, with a contrast filter on the left, a frozen waterfall in the preview, and titles, footage and music on the timeline",
  },
  slides: [
    {
      src: "/store-preview/guides/shotcut/color-shotcut.webp",
      alt: "Three color wheels in Shotcut, for shadows, midtones and highlights",
      caption:
        "Shotcut. One color wheel each for shadows, midtones and highlights. Picture by Shotcut.",
      source: "https://forum.shotcut.org/t/color-grading-video-filter/12836",
      width: 627,
      height: 356,
    },
  ],
  verdict: {
    intro:
      "Shotcut is a plain editor with more in it than you’d guess. You put clips on a timeline, cut them, then add what each one needs from a list of filters. It suits one person making tutorials, talking heads or family films. If you share projects with other editors, it isn’t enough.",
    good: [
      "**You can open a clip and start cutting.** Shotcut’s feature list promises no import step, and a timeline that mixes sizes and frame rates. Someone who had used Premiere Pro found it straightforward to join, crop and edit clips from several sources.",
      "**Captions are included.** Its makers say Shotcut can listen to your video and write them on your own computer, once you’ve downloaded a speech file. You can fix the words, then burn them into the picture or save them as a separate file.",
      "**It helps you balance the sound.** Two tools added in late 2026 do some of the work, according to Shotcut’s makers. One lowers the music when the tracks above it get loud, such as when someone speaks. The other suggests levels for each track, and you choose which suggestions to accept.",
    ],
    bad: [
      "**Your Premiere Pro projects won’t open.** We found no way to bring in a timeline exported from Premiere either. Finish the work you’ve started there before you move.",
      "**Crashes come up again and again in what people write.** Others say Shotcut has never crashed on them. It keeps a recovery copy as you work, but one person still lost what they’d done. Save often.",
      "**The first day can be confusing.** Text, size, position and color are all filters, so you have to know what to look for. One beginner wished the app had a tutorial, and there are videos on Shotcut’s site. Ready-made titles are thin too. In 2024, before Shotcut added its small library, someone who came from Final Cut Pro was making theirs elsewhere.",
    ],
  },
  headline: "What does Shotcut feel like after Premiere Pro?",
  body: "**You’ll know the timeline, but you’ll miss some of the tools around it.** Shotcut has stacked tracks, trimming, markers and many of the usual keys, including J, K and L to play and I and O to mark a clip. **Most other changes start in the Filters panel.** Select a clip, add a filter and adjust its sliders. That’s how you zoom in, fix the color or clean up a voice. A title can be a filter on a clip or a text clip of its own, and version 26.8 added a small library with some animated text.",
  result:
    "Premiere Pro can show the original clip and the finished edit side by side. Shotcut puts them in one preview with two tabs, so you switch between them. Buttons for editing, color and sound rearrange the panels, and you can save a layout of your own.",
  snag: "Slip and slide tools are still on the makers’ to-do list, so changing which part of a shot plays without moving it takes extra steps. You can still drag a cut between two clips, and close the gap as you trim.",
  comparison: "Features",
  tradeoff:
    "**On paper, Shotcut covers most of a simple edit:** captions, color wheels, steadying shaky shots, animated zooms and loudness meters. **Its gaps show up on bigger jobs.** It has no multicam editing and can’t cut a person out without a green screen. Each track has a volume slider, but we found no way to record the moves you make on it. For color, there are wheels and scopes, but curves are still on the makers’ to-do list. The table below checks 15 features. Our Premiere Pro page uses a shorter list, so Premiere Pro’s Features score there is a little different.",
  notes: {},
  compatibility: {
    heading: "Can I bring my Premiere Pro projects with me?",
    body: "**Plan on bringing only your footage and finished videos.** We tried five files, one of each kind: a Premiere Pro project, Final Cut Pro 7 XML, FCPXML, OpenTimelineIO and EDL. Shotcut opened none of them as an edit. Its maker lists EDL and OpenTimelineIO import as future work. Shotcut can export a basic cut list (EDL). Before you cancel Premiere, export a high-quality movie of every project and keep the original footage beside it.\n\n**Going the other way is limited too.** Its makers say Premiere can read Shotcut’s EDL, with limits. It covers one video track and leaves out titles, effects, color and speed changes, so the other editor has to rebuild those. We haven’t tried one in Premiere.\n\n**When you start fresh in Shotcut, keep everything in one folder.** A Shotcut project only points to your clips and doesn’t contain them, so moving the project on its own leaves the footage behind.",
    evidence: {
      label: "What Shotcut’s makers plan to add",
      href: "https://github.com/mltframework/shotcut_web/blob/d6d4f478fa59abfd8ca727f6bd737f58280228c4/roadmap.md#L37-L39",
    },
  },
  takeaway:
    "**Choose Shotcut if you make your own videos from start to finish.** It’s a good fit for tutorials, talking heads, school projects and family films. Make one short video in it, watch the whole export, and only then cancel anything.\n\n**Stay with Premiere Pro if other people send you projects**, if you film with several cameras, or if your titles and graphics come from After Effects. **Stay with Final Cut Pro if you rely on its magnetic timeline**, its multicam or its footage search. If you want a free editor with multicam, look at Kdenlive first.",
  feedback:
    "Shotcut is graded on features, development and whether it opens Premiere Pro projects. We’re still collecting people’s reports, and we haven’t graded performance.",
  method: [
    [
      "We opened three finished projects in Shotcut’s window on a Mac and looked through its menus, tools and filters. It crashed on us once, while panels were being moved. We haven’t edited a whole film in it by hand. We tried the five files in Shotcut 26.11.15 on Linux, and the Final Cut Pro 7 XML again on Windows. The rest comes from Shotcut’s ",
      {
        text: "feature list",
        href: "https://www.shotcut.org/features/",
      },
      ", its documentation and its ",
      {
        text: "road map",
        href: "https://www.shotcut.org/roadmap/",
      },
      ". That includes captions, automatic ducking, the Audio Mixing Assistant, Reframe and the list of cuts, none of which we ran ourselves. We ran Motion Tracker on one clip, but didn’t attach any text to it.",
    ],
    [
      "The pictures of the color wheels and the Audio Mixing Assistant come from Shotcut’s makers. The color wheels are from an older version. We took the other Shotcut pictures ourselves.",
    ],
    [
      "The crash reports come from public posts and reviews. One group of them only covers Linux, so Linux may look worse than it is.",
    ],
    [
      "In Premiere Pro 27.0.1, we made captions from speech, imported and exported a caption file, used the color wheels, set a keyframe on a clip’s size and cut out a person on one frame. We found its multicam, trimming, nesting, proxy, stabilizing, loudness and recording mixer tools, but didn’t run them. Each row links to a public source, mostly Adobe or Frame.io, which Adobe owns.",
    ],
  ],
  original: "premiere-pro",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "can-you-trust-shotcut-with-a-long-project",
      heading: "Can you trust Shotcut with a long project?",
      blocks: [
        {
          text: [
            "**Try it on a short one first, because people’s luck varies a lot.** One person uses Shotcut every day for work and calls it rock solid. The crash stories vary too. In early 2024, one person wrote that it crashed often, usually as they moved clips around, and that they lost work. Another found their changes still there after each crash.",
          ],
        },
        {
          text: [
            "Shotcut’s public code shows it keeps a recovery copy as you work and offers it when you reopen a project after a crash. It also keeps an older copy about once a day, **but only when you save.** Change Backup to Hourly in the settings and save often, so you have something recent to go back to.",
          ],
        },
        {
          text: [
            "Update before you start, because the November 2026 version fixed several crashes. On Linux, try the AppImage from Shotcut’s own site. One regular user says it solved most of the trouble they had with the Flatpak version.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "sound",
      heading: "Can Shotcut keep music from drowning out a voice?",
      blocks: [
        {
          text: [
            "Its makers say yes. Put the voice on a track above the music, then switch on automatic ducking for the music track. Shotcut turns the music down when the tracks above it get loud and brings it back afterwards. Keep noisy clips off those tracks, or they’ll lower the music too. If you’re not sure about the levels, the Audio Mixing Assistant asks what each track is for and lists the changes it suggests. We haven’t tried either one.",
          ],
        },
        {
          images: [
            {
              label: "Shotcut",
              detail: "suggested changes you can uncheck",
              src: "/store-preview/guides/shotcut/sound-shotcut.webp",
              alt: "Shotcut’s Audio Mixing Assistant, with a list of suggested volume and tone changes for three tracks",
              width: 758,
              height: 496,
            },
            {
              label: "Premiere Pro",
              detail: "track mixer, with ducking on the right",
              src: "/store-preview/guides/shotcut/audio-premiere-pro.webp",
              alt: "Premiere Pro with its track mixer open and ducking controls for the music",
              width: 3200,
              height: 2000,
            },
          ],
        },
        {
          text: [
            "**You stay in charge of the mix.** Uncheck any suggestion you don’t like before Shotcut changes anything.",
          ],
        },
        {
          text: [
            "**Premiere Pro still gives you more control.** It can record your hand on the volume slider as the film plays, and we found no way to do that in Shotcut. For detailed repairs to a recording, Shotcut’s own makers send you to Audacity, a free sound editor.",
          ],
        },
      ],
      credit: [
        {
          text: "Audio Mixing Assistant",
          href: "https://www.shotcut.org/blog/new-release-26.11.15/",
        },
        " picture by Shotcut. Premiere Pro footage: ",
        {
          text: "Aerial imagery of fjords and rivers in Arctic Norway",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        },
        " by anotherview, CC BY 3.0.",
      ],
    },
    {
      kind: "story",
      id: "vertical",
      heading: "Can Shotcut turn a wide video into one for TikTok or Reels?",
      blocks: [
        {
          text: [
            "Yes, according to ",
            {
              text: "its documentation",
              href: "https://forum.shotcut.org/t/reframe-output-video-filter/45832",
            },
            ", with one tall frame over the whole video. Choose Reframe when you export, pick the 9:16 shape and slide the frame over the part you want to keep. You can also move it as the film plays.",
          ],
        },
        {
          text: [
            "**Your wide version stays as it was.** Switch Reframe off and you can export that too.",
          ],
        },
        {
          text: [
            "**Shotcut won’t find the subject for you.** Check every shot yourself, or have the frame follow something you’ve tracked. The frame also stays one size for the whole video. If you only need a vertical version, start with a vertical project instead, like this one.",
          ],
        },
        {
          images: [
            {
              label: "Shotcut",
              detail:
                "a vertical project, with a wide clip enlarged to fill it",
              src: "/store-preview/guides/shotcut/vertical-shotcut.webp",
              alt: "A tall video of an aurora in Shotcut, with the words This is what aurora looks like from above",
              width: 3200,
              height: 2000,
            },
          ],
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Alexander Gerst’s Earth timelapses",
          href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
        },
        ", European Space Agency, CC BY-SA 3.0 IGO. Music: ",
        {
          text: "Frost Waltz",
          href: "https://incompetech.com/music/royalty-free/licenses/",
        },
        " by Kevin MacLeod, CC BY 4.0.",
      ],
    },
    {
      kind: "story",
      id: "tracking",
      heading: "Can text follow something moving in Shotcut?",
      blocks: [
        {
          text: [
            "Yes, according to ",
            {
              text: "its documentation",
              href: "https://forum.shotcut.org/t/motion-tracker-video-filter/40784",
            },
            ". Draw a box around the thing you want to follow and let Shotcut study the clip. Then load that movement into a text filter, and the words travel with it. The same movement can guide a mask or a picture you’ve placed on top.",
          ],
        },
        {
          images: [
            {
              label: "Shotcut",
              detail: "the green box is following the cabin",
              src: "/store-preview/guides/shotcut/tracking-shotcut.webp",
              alt: "Shotcut’s Motion Tracker, with a green box over a red cabin beside a snowy stream",
              width: 3200,
              height: 2000,
            },
          ],
        },
        {
          text: [
            "**You only track once.** Several things can use the same movement, so a name and an arrow can follow the same person.",
          ],
        },
        {
          text: [
            "**Leave the small fixes for last.** If you adjust the movement by hand and then load the track again, your adjustments are lost.",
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
      id: "multicam",
      heading: "Can Shotcut edit an interview filmed with two cameras?",
      blocks: [
        {
          text: [
            "Not the way Premiere Pro does. Shotcut can line up two clips by their sound, but then you cut between them by hand on separate tracks. That’s fine for a short interview. If you film with several cameras every week, choose Premiere Pro or Kdenlive.",
          ],
        },
      ],
    },
  ],
  outside: {
    id: "shotcut",
    name: "Shotcut",
    icon: "shotcut.png",
    href: "https://www.shotcut.org/",
    action: "Visit Shotcut",
  },
  table: {
    apps: ["Premiere Pro", "Shotcut"],
    rows: [
      {
        id: "prproj",
        name: "Opens Premiere Pro projects",
        values: ["verified", "missing"],
        note: "The Premiere Pro project we tried didn’t open in Shotcut. Finish open projects in Premiere Pro first.",
        sources: [
          "https://blog.frame.io/2024/09/30/ultimate-guide-to-premiere-pro-productions/",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "exchange",
        name: "Timelines to and from other editors",
        values: ["verified", "partial"],
        note: "Shotcut can save a basic list of cuts, but can’t open one. Titles, effects, color and speed changes are left out.",
        sources: [
          "https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/projectconverter",
          "https://forum.shotcut.org/t/file-export-edl/12948",
        ],
      },
      {
        id: "multicam",
        name: "Multicam editing",
        values: ["verified", "missing"],
        note: "Multicam editing is on the Shotcut makers’ to-do list. For now you can line clips up by their sound and cut between tracks by hand.",
        sources: [
          "https://blog.frame.io/2023/04/10/editors-guide-syncing-premiere-pro-projects/",
          "https://www.shotcut.org/roadmap/",
        ],
      },
      {
        id: "nest",
        name: "Grouping clips into one",
        values: ["verified", "partial"],
        note: "Shotcut can group clips so they move together, or place a saved project on the timeline as one clip.",
        sources: [
          "https://blog.frame.io/2022/10/03/7-simple-video-editing-tricks/",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "cutout",
        name: "Cutting out a person without a green screen",
        values: ["verified", "missing"],
        note: "Background removal is on the Shotcut makers’ to-do list. Shotcut can remove a green screen.",
        sources: [
          "https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/object-masking.html",
          "https://www.shotcut.org/roadmap/",
        ],
        tested: [0],
      },
      {
        id: "mixer",
        name: "Mixer that records fader moves",
        values: ["verified", "partial"],
        note: "Shotcut has a volume slider and level meter on each track, and you can set volume changes point by point. We found no way to record your moves.",
        sources: [
          "https://blog.frame.io/2018/01/22/premiere-pro-audio-tools/",
          "https://www.shotcut.org/blog/new-release-26.9.27/",
        ],
      },
      {
        id: "linux",
        name: "Runs on Linux",
        values: ["missing", "verified"],
        sources: [
          "https://news.ycombinator.com/item?id=34721721",
          "https://www.shotcut.org/",
        ],
      },
      {
        id: "trims",
        name: "Ripple trims",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2022/09/26/lesser-known-premiere-pro-tools/",
          "https://forum.shotcut.org/t/trimming-clips/49216",
        ],
      },
      {
        id: "proxies",
        name: "Proxies for heavy footage",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2024/07/29/updated-guide-premiere-pro-proxies-and-proxy-workflows/",
          "https://forum.shotcut.org/t/settings-proxy-editing/18517",
        ],
      },
      {
        id: "captions",
        name: "Automatic captions",
        values: ["verified", "verified"],
        note: "Shotcut downloads a speech file once, from inside the app, and then works on your own computer.",
        sources: [
          "https://blog.frame.io/2021/09/20/adobe-premiere-pro-speech-to-text/",
          "https://www.shotcut.org/blog/new-release-250726/",
        ],
        tested: [0],
      },
      {
        id: "srt",
        name: "Caption files (SRT)",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2023/10/16/premiere-pro-text-based-editing/",
          "https://forum.shotcut.org/t/view-subtitles/45312",
        ],
        tested: [0],
      },
      {
        id: "color",
        name: "Color wheels and scopes",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2024/08/25/complete-2024-premiere-pro-color-correction-guide/",
          "https://forum.shotcut.org/t/color-grading-video-filter/12836",
        ],
        tested: [0],
      },
      {
        id: "keyframes",
        name: "Animated zooms and movement",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2023/09/20/insider-tips-use-keyframe-interpolation-for-smoother-animation-premiere-pro/",
          "https://forum.shotcut.org/t/size-position-rotate-video-filter/12881",
        ],
        tested: [0],
      },
      {
        id: "steady",
        name: "Steadying shaky video",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2024/07/29/updated-guide-premiere-pro-proxies-and-proxy-workflows/",
          "https://forum.shotcut.org/t/stabilize-video-filter/12884",
        ],
      },
      {
        id: "loudness",
        name: "Loudness meters",
        values: ["verified", "verified"],
        sources: [
          "https://blog.frame.io/2022/09/26/lesser-known-premiere-pro-tools/",
          "https://forum.shotcut.org/t/audio-loudness-scope/12917",
        ],
      },
    ],
  },
  questions: [
    [
      "Can Shotcut add captions automatically?",
      "Its documentation says yes. Put your video on the timeline, open the Subtitles panel and choose Speech to Text. Since 2025 you download a speech file the first time, and after that the work happens on your own computer. Expect a few wrong words and captions that appear a little early, so read them through. You can also bring in a caption file you already have.",
      "How speech to text works in Shotcut",
      "https://forum.shotcut.org/t/subtitles-speech-to-text/46306",
    ],
    [
      "Is Shotcut really free, even for paid work?",
      "Yes. Shotcut is open source, and its makers say you can use it for any purpose, including commercial work. It doesn’t need to go online to activate or check a subscription. Premiere Pro costs $22.99 a month in the US on a yearly plan.",
      "Shotcut’s answers on cost and privacy",
      "https://www.shotcut.org/FAQ/",
    ],
    [
      "What kind of computer does Shotcut need?",
      "Shotcut runs on Windows 10 or 11, macOS 12 or later, and most recent versions of Linux. Its makers list 8 GB of memory and four processor cores as the minimum for HD video, or 16 GB and eight cores for 4K. If your Mac is stuck on macOS 11, get version 24.11.17 instead.",
      "Shotcut’s system requirements",
      "https://www.shotcut.org/FAQ/",
    ],
    [
      "Should I choose Shotcut or Kdenlive?",
      "Start with Shotcut if your videos are short and simple. Pick Kdenlive if you film with several cameras, or need to send another editor more than one track. You’d still have to redo the titles and color in the other editor. One person who has used both finds Shotcut simpler and Kdenlive better equipped, and suggests trying each.",
      "Someone who has used Premiere Pro, Kdenlive and Shotcut",
      "https://news.ycombinator.com/item?id=47816252",
    ],
    [
      "Is Shotcut a good replacement for Final Cut Pro?",
      "For simple videos, yes, and it runs on Windows and Linux too. You’d lose the magnetic timeline, multicam, searching your footage by what’s in it, and cutting out a person without a green screen. Final Cut Pro can also reframe a wide shot for a phone by itself. We found no way to open a Final Cut Pro project in Shotcut, so finish those first.",
      "What Shotcut includes",
      "https://www.shotcut.org/features/",
    ],
    [
      "Is Shotcut safe to install?",
      "Get it from shotcut.org and stay up to date. Version 26.9 fixed security problems in the way Shotcut downloads files, and its makers want everyone to upgrade. They also say Shotcut doesn’t collect any personal information or track how you use it. The Microsoft Store version follows Microsoft’s privacy terms.",
      "The security notice for version 26.9",
      "https://www.shotcut.org/blog/new-release-26.9.27/",
    ],
  ],
  reports: [
    {
      name: "Premiere Pro",
      love: "**The praise is practical.** Switching to proxies made editing much better for one person, and autosave rescued most of another’s work. A third says nothing else matches Adobe’s apps for sharing one project between them.",
      miss: "**They miss being able to trust it.** Crashes and lost edits come up again and again, along with the monthly bill.",
      quotes: [
        {
          text: "there is no competition if you need compatible project between different programs (dynamic link)",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=34721721",
        },
        {
          text: "Premiere Pro, it's worth it",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=38450446",
        },
        {
          text: "I was a die hard Premiere pro fan and now I haven't used it in years since I moved to Davinci Resolve all because Adobe went all in on subs.",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=35876918",
        },
        {
          text: "Premiere Pro kept crashing frequently and was a bit tedious to use for simple tasks.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49508384",
        },
      ],
    },
    {
      name: "Shotcut",
      love: "**People love that Shotcut gets a simple video finished.** Several prefer it to Kdenlive because there’s less to work out.",
      miss: "**They miss being able to trust it with a long edit.** Crashes come up again and again. Beginners also want more help getting started.",
      quotes: [
        {
          text: "Shotcut to me is what Windows Movie Maker should have become. A handful of useful tools, a simple layout, just enough to get the job done, and a good bit of depth if you really want to get your feet wet with video editing.",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47838892",
        },
        {
          text: "Joining, cropping and editing the footage was straightforward",
          source: "Linux app store, 2025",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
        },
        {
          text: "I had to learn to expect a crash and work defensively",
          source: "Hacker News, 2024",
          href: "https://news.ycombinator.com/item?id=39025406",
        },
        {
          text: "I think there should be a tutorial in the app to teach you how to use it.",
          source: "Linux app store, 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
        },
      ],
    },
  ],
};
