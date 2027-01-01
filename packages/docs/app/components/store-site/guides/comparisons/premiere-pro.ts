import { premiereProTrial } from "../premiere-pro-performance";
import { videoEditorsMacTrial } from "../video-editors-mac-performance";
import type { GuideData } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const premierePro: GuideData = {
  slug: "premiere-pro",
  gridIntro:
    "**If you film with several cameras, rule out Shotcut first.** We found no multicam tool in it, while the other three have one.\n\nFor captions it’s the other way round. Shotcut can make them from speech inside the app, Kdenlive needs a plugin and a model and FilmCraft needs the words from you.",
  grid: {
    apps: ["Premiere Pro", "Kdenlive", "FilmCraft", "Shotcut"],
    rows: [
      {
        id: "trims",
        name: "Ripple trims",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://blog.frame.io/2022/09/26/lesser-known-premiere-pro-tools/",
          "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L91",
          "https://forum.shotcut.org/t/trimming-clips/49216",
        ],
      },
      {
        id: "multicam",
        name: "Multicam editing",
        values: ["verified", "verified", "verified", "missing"],
        note: "We found no multicam tool in Shotcut. It’s planned.",
        sources: [
          "https://blog.frame.io/2023/04/10/editors-guide-syncing-premiere-pro-projects/",
          "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/target-app-parity.md?plain=1#L114",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "captions",
        name: "Automatic captions",
        values: ["verified", "partial", "missing", "verified"],
        tested: [0, 1],
        note: "Premiere transcribed speech, but some words needed fixing. Kdenlive exported captions on Mac after we installed the Speech to Text plugin and added a VOSK model from a ZIP. Shotcut offers a model download inside the app. FilmCraft needs the words from you, though later test builds add automatic captions.",
        sources: [
          "https://blog.frame.io/2021/09/20/adobe-premiere-pro-speech-to-text/",
          "https://docs.kdenlive.org/en/getting_started/configure_kdenlive/configuration_plugins.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L349",
          "https://www.shotcut.org/blog/new-release-250726/",
        ],
      },
      {
        id: "cutout",
        name: "Automatically isolating a person without a green screen",
        values: ["verified", "missing", "missing", "missing"],
        tested: [0, 1],
        note: "Premiere’s Object Mask outlined a person on one frame. We didn’t test tracking through the shot. Kdenlive’s Object Mask crashed on Mac until we installed older packages in Terminal. We didn’t test a moving person. FilmCraft has no such tool. We found no automatic cutout filter in Shotcut.",
        sources: [
          "https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/object-masking.html",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/alpha_mask_keying/object_mask.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L231",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "steady",
        name: "Steadying shaky video",
        tested: [1, 2],
        values: ["verified", "verified", "missing", "verified"],
        note: "Kdenlive reduced simulated camera shake by cropping and zooming in. FilmCraft’s Warp Stabilizer left the shake in our exported test clip.",
        sources: [
          "https://blog.frame.io/2024/07/29/updated-guide-premiere-pro-proxies-and-proxy-workflows/",
          "https://docs.kdenlive.org/en/user_interface/menu/media_menu.html#stabilize",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/target-app-parity.md?plain=1#L115",
          "https://forum.shotcut.org/t/stabilize-video-filter/12884",
        ],
      },
      {
        id: "color",
        name: "Color wheels and scopes",
        values: ["verified", "verified", "verified", "verified"],
        tested: [0, 1, 2],
        sources: [
          "https://blog.frame.io/2024/08/25/complete-2024-premiere-pro-color-correction-guide/",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/color_image_correction/lift_gamma_gain.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L118",
          "https://forum.shotcut.org/t/color-grading-video-filter/12836",
        ],
      },
      {
        id: "keyframes",
        name: "Animated zooms and movement",
        values: ["verified", "verified", "verified", "verified"],
        tested: [0, 1, 2],
        sources: [
          "https://blog.frame.io/2023/09/20/insider-tips-use-keyframe-interpolation-for-smoother-animation-premiere-pro/",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/transform_distort_perspective/transform.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L147",
          "https://forum.shotcut.org/t/size-position-rotate-video-filter/12881",
        ],
      },
      {
        id: "proxies",
        name: "Proxies for heavy footage",
        note: "In Kdenlive for Mac, x264 gave us a 640 × 360 editing copy. Automatic (VideoToolBox) kept it at 4K. With Use Proxy Clips off for export, the 4K video kept fine stripes that disappeared in the proxy.",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://blog.frame.io/2024/07/29/updated-guide-premiere-pro-proxies-and-proxy-workflows/",
          "https://docs.kdenlive.org/en/project_and_asset_management/project_settings/proxy_settings.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/target-app-parity.md?plain=1#L123",
          "https://forum.shotcut.org/t/settings-proxy-editing/18517",
        ],
      },
      {
        id: "loudness",
        name: "Loudness meters",
        values: ["verified", "partial", "verified", "verified"],
        note: "Kdenlive shows peak levels and can set loudness to the broadcast standard, but we found no loudness meter.",
        sources: [
          "https://blog.frame.io/2022/09/26/lesser-known-premiere-pro-tools/",
          "https://docs.kdenlive.org/en/effects_and_filters/lists/audio_effects_list.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L160",
          "https://forum.shotcut.org/t/audio-loudness-scope/12917",
        ],
      },
      {
        id: "mixer",
        name: "Mixer that records fader moves",
        values: ["verified", "partial", "verified", "partial"],
        note: "Kdenlive has a track mixer. Shotcut has per-track volume controls and lets you set volume changes point by point. We found no way to record fader moves in either.",
        sources: [
          "https://blog.frame.io/2018/01/22/premiere-pro-audio-tools/",
          "https://docs.kdenlive.org/en/effects_and_filters/audio.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L163",
          "https://www.shotcut.org/blog/new-release-26.9.27/",
        ],
      },
      {
        id: "nest",
        name: "Grouping clips into one",
        values: ["verified", "verified", "verified", "partial"],
        note: "Shotcut can reuse an entire saved project as a clip. To group just part of a timeline this way, save it as a separate project first.",
        sources: [
          "https://blog.frame.io/2022/10/03/7-simple-video-editing-tricks/",
          "https://docs.kdenlive.org/en/cutting_and_assembling/sequence.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L93",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "srt",
        name: "Caption files (SRT)",
        values: ["verified", "verified", "verified", "verified"],
        tested: [0, 1, 2],
        sources: [
          "https://blog.frame.io/2023/10/16/premiere-pro-text-based-editing/",
          "https://docs.kdenlive.org/en/effects_and_filters/subtitles.html",
          "#scoring",
          "https://forum.shotcut.org/t/view-subtitles/45312",
        ],
        note: "Premiere and FilmCraft can import and save SRT files. In FilmCraft, corrections stayed editable after reopening the project. The pictures show the film’s own subtitles.",
      },
      {
        id: "exchange",
        name: "Timelines to and from other editors",
        values: ["verified", "partial", "partial", "partial"],
        note: "Premiere’s own AAF and OpenTimelineIO exports came back without their color, and AAF also lost titles and changed the picture shape. None of the 12 timelines we exported from Premiere came through intact: FilmCraft couldn’t link the clips, and Kdenlive lost titles or fades or changed the size of the picture. Shotcut documents EDL export for a basic list of cuts.",
        sources: [
          "https://developer.adobe.com/premiere/uxp/ppro-reference/classes/projectconverter",
          "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216",
          "https://forum.shotcut.org/t/file-export-edl/12948",
        ],
      },
      {
        id: "prproj",
        name: "Opens Premiere Pro projects",
        values: ["verified", "missing", "missing", "missing"],
        sources: [
          "https://blog.frame.io/2024/09/30/ultimate-guide-to-premiere-pro-productions/",
          "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L55",
          "https://github.com/mltframework/mlt/blob/2a51ed9cca0b7edca5f1c34749bad67b76b0051a/src/modules/core/loader.dict",
        ],
        note: "None of the three free editors opened the Premiere projects we tried.",
      },
      {
        id: "linux",
        name: "Runs on Linux",
        values: ["missing", "verified", "verified", "verified"],
        sources: [
          "https://news.ycombinator.com/item?id=34721721",
          "https://kdenlive.org/download/",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/target-app-parity.md?plain=1#L161-L163",
          "https://www.shotcut.org/",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Premiere Pro",
      love: "**Working across Adobe apps**, especially on shared projects.",
      miss: "**Better stability.** Crashes can mean losing edits.",
      quotes: [
        {
          text: "no competition if you need compatible project between different programs",
          emphasis: "no competition if you need compatible project",
          source: "Hacker News, 2023",
          href: "https://news.ycombinator.com/item?id=34721721",
        },
        {
          text: "I've had significantly fewer lost-work incidents with kdenlive than I did with Premiere Pro",
          emphasis: "fewer lost-work incidents with kdenlive",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47816252",
        },
        {
          text: "Only reason to use Premiere is if you collaborate with others who use it.",
          emphasis: "Only reason to use Premiere",
          source: "DVXuser, 2025",
          href: "https://www.dvxuser.com/threads/has-anyone-removed-adobe-cc-completely-from-their-pc.5712576/post-5719019",
        },
        {
          text: "Premiere Pro kept crashing frequently and was a bit tedious to use for simple tasks.",
          emphasis: "kept crashing frequently",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49508384",
        },
      ],
    },
    {
      name: "Kdenlive",
      love: "**More room to grow than in iMovie**, with a gentler learning curve than Resolve.",
      miss: "Some editors report **stuttering when they scrub through effects** or trouble finding their way around the timeline.",
      quotes: [
        {
          text: "It's much more capable than basic editors like iMovie, but doesn't have the overwhelming learning curve",
          emphasis: "much more capable than basic editors like iMovie",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47815642",
        },
        {
          text: "Kdenlive on Linux is mostly ok but even adding the most basic effects will cause a slideshow when scrubbing and during normal playback in the preview window.",
          emphasis: "will cause a slideshow when scrubbing",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=49624068",
        },
        {
          text: "I do want to use Kdenlive but coming from Shotcut I didn't find the UI as easy to use, especially when it comes to handling the timeline...",
          emphasis: "I didn't find the UI as easy",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47816061",
        },
        {
          text: "Have now been using Kdenlive for 7 years and could not be happier, worked on a handful of documentaries each year with it and it is only improving.",
          emphasis: "could not be happier",
          source: "Linux app store, January 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/org.kde.kdenlive.desktop",
        },
      ],
    },
    {
      name: "FilmCraft",
      love: "**Familiar Premiere-style controls** and straightforward editing.",
      miss: "**A reliable way to reconnect missing footage.**",
      quotes: [
        {
          text: "I've been using filmcraft for video editing and I've had no issues",
          emphasis: "I've had no issues",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50421733",
        },
        {
          text: "I'm still using Davinci Resolve Studio as Filmcraft isn't as far along as Photocraft",
          emphasis: "Filmcraft isn't as far along as Photocraft",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50234179",
        },
      ],
    },
    {
      name: "Shotcut",
      love: "Editors describe **cutting on older laptops**, including a 2014 MacBook Pro.",
      miss: "**Fewer freezes and crashes**, especially when previewing text and effects.",
      quotes: [
        {
          text: "Shotcut worked well on my 2014 Macbook Pro",
          emphasis: "worked well on my 2014 Macbook Pro",
          source: "Hacker News, 2022",
          href: "https://news.ycombinator.com/item?id=31684394",
        },
        {
          text: "Not only was it perfectly stable, but it was an excellent editing experience at 1080p60fps.",
          emphasis: "an excellent editing experience",
          source: "Linux app store, April 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
        },
        {
          text: "Frequent freezing and crashing!",
          emphasis: "Frequent freezing and crashing",
          source: "Linux app store, May 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
        },
        {
          text: "When you try to playback a clip with text or an effect on it, it gets blurry, audio distorts, and it stutters making playback a chore.",
          emphasis: "it gets blurry, audio distorts, and it stutters",
          source: "Linux app store, April 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
        },
      ],
    },
  ],
  trial: premiereProTrial,
  additionalTrials: [videoEditorsMacTrial],
  method:
    "We opened the same script-built edits on a Mac in Premiere Pro 27.0.1, Kdenlive 26.12, the standalone FilmCraft 0.21.1 Mac app and Shotcut 26.11.15. The pictures use the film’s own subtitles, and the FilmCraft clip and pictures show the Mac app.\n\nWe checked stabilization, animated zooms and color controls separately in FilmCraft’s web edition. The caption setting that reset to None was in the Mac app. We tried Premiere projects in Shotcut on Linux only, and it has no importer for them.\n\nWe tried speech transcription, SRT files, color controls, keyframes and a single-frame mask in Premiere, color controls in Kdenlive and SRT editing and export in the standalone FilmCraft Mac app. Get installs FilmCraft 0.21.1’s web edition.\n\nWe ran it in Chrome on a Mac outside the desktop app. FilmCraft’s Compatibility grade covers native Premiere projects.\n\nWe checked the importer in web version 0.21.1 and tried three public .prproj files on macOS 26.6.2. The format isn’t supported, and the app rejected all three files before any clips appeared.\n\nKdenlive’s grade also covers native Premiere projects. Kdenlive 26.12.0 refused the same kind of file on macOS 26.6.2: three projects published for a file converter, with our own stand-in footage.\n\nA Kdenlive project and a movie both opened normally. The timeline transfers below don’t count toward Compatibility.\n\nWe planned 20 different timelines using public video clips and built them with a script. In an order we’d set beforehand, we exported timelines from Premiere Pro and tested the first 12.\n\nFilmCraft and Kdenlive got the same 12. They aren’t projects downloaded from other people.\n\nNone of the 12 opened correctly in FilmCraft’s web edition: the timelines opened but their clips stayed missing, even after we used FilmCraft’s Locate command to find them. You can replace a missing shot by hand, one at a time.\n\nFilmCraft has two commands for that, and From Bin started the third shot of one project at the clip’s start instead of 16 seconds, while Match Frame got all four shots right after we set each position in the app. For Kdenlive, we compared each timeline with Premiere’s picture as soon as it opened.\n\nNine already looked wrong, so they failed and we didn’t open them in Premiere again. In the others, we moved one cut in Kdenlive’s window on a Mac, exported the timeline and opened it in Premiere again.\n\nIf we could see any other change there, it failed. A difference we could only find inside the file didn’t count.\n\nAI models compared the pictures. We took three of Kdenlive’s files back to Premiere.\n\nThe clip locations in Kdenlive’s files didn’t work, not even on the Mac that made them, so we had to point Premiere to the clips again. We didn’t count that as a failure.\n\nThis was OpenTimelineIO import and export in Kdenlive 26.12.0 with our 12 timelines. None of the 12 timelines we exported from Premiere came back right after a small edit in Kdenlive.\n\nNine already looked wrong when Kdenlive opened them. Five were missing their title, three showed a smaller picture at the wrong size or place, and one was missing a fade.\n\nThe other three looked right in Kdenlive, and their shots, timing and our small edit came back right. Back in Premiere, though, their shots were smaller than in Premiere’s own version: all of them in two timelines, and some of them in the third.\n\nWe checked whether pointing Premiere to the clips had caused that. It hadn’t: with the clips found from the start, the pictures were identical.\n\nWe gave FilmCraft half a point for timeline exchange. In our scripted check on a Mac, we imported an eight-second OpenTimelineIO file we made ourselves.\n\nFilmCraft kept the cut at four seconds but couldn’t link the two clips, even when we loaded them first. We didn’t test a round trip to Premiere in this check.\n\nThat half point, instead of a full point, dropped FilmCraft’s Features grade here from B to C. FilmCraft can import SRT captions and save them as a separate SRT file.\n\nIn the web edition, the exported MP4 and MOV kept both the captions and the sound. We checked the other features in menus and documentation.\n\nWe used the color wheels and scopes in FilmCraft’s web editor and Shotcut for Mac.\n\nPremiere imported a script-made XML file and reopened its own AAF and OpenTimelineIO exports. We used FilmCraft’s command-line tool to open one short film exported from Kdenlive as OpenTimelineIO.\n\nIt reported missing titles and treated three unrecognized transitions as crossfades. Kdenlive had left the color adjustments out of the file.\n\nSeparately, we used the same tool to export one FilmCraft edit as XML and AAF and reopen both files. The title was missing from both, and AAF also lost the speed change, zoom and color adjustments. Premiere Pro is the reference for its own format, so its Compatibility says Native.\n\nOverall leaves it out.\n\nIn FilmCraft 0.21.1 for Mac, we moved the track fader during playback in Write mode. The fader repeated those moves after we reopened the project.\n\nKdenlive (Mac). Both cuts we made on a Mac carried over to the exported MP4.",
  takeaway:
    "**Keep Premiere Pro if a client expects an editable project back**, or you still revise graphics in After Effects. An edit in progress won’t move across intact.\n\n**Choose Kdenlive for a new interview or documentary you’ll finish yourself.** You can grade with the color wheels and scopes side by side, but speech recognition takes extra setup.\n\n**Try FilmCraft if you know Premiere’s layout and make short videos.** Its makers still call it an alpha. In the web edition, a 4K export can stop without saving a file.\n\n**Choose Shotcut for a straightforward cut from mixed footage.** Its edit list is too thin to hand off, so other people get a finished video from you.",
  questions: [
    [
      "Can Kdenlive, FilmCraft or Shotcut open a .prproj file?",
      "**No.** All three refused the Premiere projects we tried.\n\nA later FilmCraft test build imports cuts and transitions but leaves out captions. We haven’t tried it.",
      "FilmCraft’s notes on importing Premiere projects",
      "https://github.com/storytold/filmcraft/blob/c4e987c11c3b06e9f2d337421b6697ce7bb081d0/docs/gaps.md?plain=1#L55",
    ],
    [
      "What should I save before I cancel Premiere?",
      "**Keep the project, original media and caption files.** Export each sequence you might revise, then render a finished video for reference.",
      "Adobe’s sequence export formats",
      "https://developer.adobe.com/premiere/uxp/ppro-reference/classes/projectconverter",
    ],
    [
      "How can I tell whether my edit survived the move?",
      "**Titles, fades and picture size were what broke in ours.** Nine of 12 timelines looked wrong as soon as Kdenlive opened them, and FilmCraft couldn’t find the clips in any of them.",
      "FilmCraft’s timeline formats",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216",
    ],
    [
      "Can I keep using After Effects with a free editor?",
      "**Yes, but without the live link.** We found no equivalent to Premiere’s link to After Effects in these three editors.\n\nIf the graphics are final, export them as video. If they still need revisions, keep the Adobe project and the files it uses.",
      "An editor on Adobe’s Dynamic Link",
      "https://news.ycombinator.com/item?id=34721721",
    ],
    [
      "Which free editor can caption an interview?",
      "**Shotcut is the easiest to set up**, with a speech model you download in the app. Kdenlive exported captions on Mac after we installed the Speech to Text plugin and added a VOSK model from a ZIP. In FilmCraft, type the words or bring an SRT file.",
      "Shotcut’s speech recognition settings",
      "https://www.shotcut.org/blog/new-release-250726/",
    ],
    [
      "Can I combine narration, a transparent title and a poster from other apps?",
      "**Yes. Set Kdenlive’s project to 30 fps first.** It stayed at 25 fps after import until we changed it. Kdenlive, Shotcut, FilmCraft’s web edition and DaVinci Resolve each combined a video, a WAV, a transparent title and a PNG poster into a playable 15-second 1080p video. The title stayed transparent and the narration stayed in sync. Kdenlive added one frame.\n\n**Check the voice level.** In Kdenlive and Shotcut, adding mono narration to a stereo project made each channel 3 dB quieter. In our Craft test, SoundCraft’s export was already lower. FilmCraft and Resolve kept the levels of the stereo files they received.\n\nThe levels come from file measurements. Nobody listened to the sound. There was no music. Shotcut opened a prepared project, so we didn’t check individual import warnings. FilmCraft ran in Chrome. We used Resolve’s script console and Deliver page.",
      "Files, levels and export settings",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/video-handoffs.md",
    ],
  ],
};
