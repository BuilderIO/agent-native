import speed from "../../../../../scripts/store-evidence/fieldwork/media/video-speed.json";
import { finalCutProTrial } from "../final-cut-pro-performance";
import { videoEditorsMacTrial } from "../video-editors-mac-performance";
import type { GuideData } from "./types";

const speedNotes =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/video-speed.md";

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
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#edit",
          "https://www.shotcut.org/features/",
        ],
        note: "In Final Cut Pro, gaps close by default and connected clips move with their shot. We found no equivalent to that combination in the three track-based editors.",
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
        id: "captions",
        name: "Automatic captions",
        tested: [1],
        values: ["verified", "partial", "missing", "verified"],
        note: "Kdenlive exported captions on Mac after we installed the Speech to Text plugin and added a VOSK model from a ZIP. Shotcut has a model downloader in the app. Speech recognition is switched off in FilmCraft.",
        sources: [
          "https://support.apple.com/guide/final-cut-pro/generate-subtitles-automatically-verd6d52c4e8/mac",
          "https://docs.kdenlive.org/en/getting_started/configure_kdenlive/configuration_plugins.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L349-L353",
          "https://www.shotcut.org/blog/new-release-250726/",
        ],
      },
      {
        id: "find",
        name: "Finding shots by what’s in them",
        values: ["verified", "missing", "missing", "missing"],
        note: "Apple lists Visual Search for Macs with Apple silicon in U.S. English. We found no matching search by picture content in Kdenlive, FilmCraft or Shotcut.",
        sources: [
          "https://www.apple.com/final-cut-pro/",
          "https://kdenlive.org/",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L231-L234",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "color",
        name: "Color wheels and scopes",
        values: ["verified", "verified", "verified", "verified"],
        tested: [1, 2],
        sources: [
          "https://support.apple.com/guide/final-cut-pro/use-the-color-wheels-effect-verd5e1fdffd/mac",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/color_image_correction/lift_gamma_gain.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#color",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "tracking",
        name: "Following a moving object",
        tested: [1, 2, 3],
        values: ["verified", "verified", "partial", "verified"],
        note: "Shotcut kept a label on a moving subject. In Kdenlive, copy the tracking keyframes to a logo’s Transform effect. FilmCraft’s mask lost the subject in a four-second clip.",
        sources: [
          "https://support.apple.com/guide/final-cut-pro/intro-to-object-tracking-vera2cbb5ce9/mac",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/alpha_mask_keying/motion_tracker.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/crates/ui-egui/src/panels/masks.rs#L948-L951",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "cutout",
        name: "Automatically isolating a person without a green screen",
        tested: [1],
        values: ["verified", "missing", "missing", "missing"],
        note: "Kdenlive’s Object Mask crashed on Mac until we installed older packages in Terminal. We didn’t test a moving person. We found no automatic subject cutout in Shotcut or FilmCraft.",
        sources: [
          "https://www.apple.com/final-cut-pro/",
          "https://docs.kdenlive.org/en/effects_and_filters/video_effects/alpha_mask_keying/object_mask.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L231-L234",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "srt",
        name: "Caption files (SRT)",
        values: ["verified", "verified", "verified", "verified"],
        sources: [
          "https://support.apple.com/guide/final-cut-pro/import-closed-captions-ver4185ef95a/mac",
          "https://docs.kdenlive.org/en/effects_and_filters/subtitles.html",
          "#scoring",
          "https://www.shotcut.org/features/",
        ],
        note: "You can edit SRT captions in FilmCraft and save a new SRT file.",
        tested: [1, 2],
      },
      {
        id: "nest",
        name: "Grouping clips into one",
        values: ["verified", "verified", "verified", "partial"],
        note: "Shotcut can reuse an entire saved project as a clip. To group just part of a timeline this way, save it as a separate project first.",
        sources: [
          "https://support.apple.com/guide/final-cut-pro/intro-to-compound-clips-verbbd3496b/mac",
          "https://docs.kdenlive.org/en/cutting_and_assembling/sequence.html",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#edit",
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
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#edit",
          "https://www.shotcut.org/features/",
        ],
      },
      {
        id: "ramps",
        name: "Gradual speed changes",
        values: ["verified", "verified", "missing", "verified"],
        sources: [
          "https://support.apple.com/guide/final-cut-pro/create-variable-speed-effects-ver95783cbbc/mac",
          "https://docs.kdenlive.org/en/effects_and_filters.html#effects-time-remapping",
          "https://github.com/storytold/filmcraft/issues/510",
          "https://www.shotcut.org/features/",
        ],
        note: "Kdenlive’s Time Remap changed speed gradually with Smooth selected. Linear gave us a sudden jump. A clip set to slow down gradually played at normal speed in FilmCraft, in the preview and in the exported MOV.",
        tested: [1, 2],
      },
      {
        id: "autoframe",
        name: "Automatic framing for vertical video",
        values: ["verified", "missing", "partial", "partial"],
        note: "FilmCraft describes automatic framing as approximate. Shotcut’s Reframe filter can track a subject, but uses a fixed crop size and is unavailable in Linear 10-bit GPU/CPU mode. In Kdenlive we found manual framing only.",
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
          "https://kdenlive.org/download/",
          "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#everywhere",
          "https://www.shotcut.org/",
        ],
      },
    ],
  },
  feedback: [
    {
      name: "Final Cut Pro",
      love: "Editors praise **how quickly they can edit**. Longtime owners also value the updates included with a single purchase.",
      miss: "**More forgiving XML imports.** Reports include a crash with an unexpected file structure.",
      quotes: [
        {
          text: "FCP is faster and easier to edit. It performs better because Apple designed it to work with it’s hardware.",
          emphasis: "faster and easier to edit",
          source: "DVXuser, 2025",
          href: "https://www.dvxuser.com/threads/has-anyone-removed-adobe-cc-completely-from-their-pc.5712576/post-5719019",
        },
        {
          text: "literally 13 years with all updates",
          emphasis: "13 years with all updates",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=46601486",
        },
        {
          text: "You have to generate the XML correct in every last detail or FCP will crash when you import it.",
          emphasis: "FCP will crash when you import it",
          source: "Hacker News, 2025, on generating XML",
          href: "https://news.ycombinator.com/item?id=44415835",
        },
      ],
    },
    {
      name: "Kdenlive",
      love: "**An editor that can handle years of documentary work.**",
      miss: "**Smoother previews and fewer crashes.** Scrubbing through effects can stutter.",
      quotes: [
        {
          text: "It's much more capable than basic editors like iMovie, but doesn't have the overwhelming learning curve",
          emphasis: "much more capable than basic editors like iMovie",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=47815642",
        },
        {
          text: "the repeated crashes are too much of a pain to be ready for everyday use.",
          emphasis: "repeated crashes are too much of a pain",
          source: "Hacker News, 2026, on earlier versions",
          href: "https://news.ycombinator.com/item?id=47820630",
        },
        {
          text: "worked on a handful of documentaries each year with it and it is only improving.",
          emphasis: "it is only improving",
          source: "Linux app store, January 2026",
          href: "https://odrs.gnome.org/1.0/reviews/api/app/org.kde.kdenlive.desktop",
        },
      ],
    },
    {
      name: "FilmCraft",
      love: "**Familiar controls for Premiere users** and the option to make videos from the command line.",
      miss: "**A reliable way to reconnect missing footage.**",
      quotes: [
        {
          text: "I've been using filmcraft for video editing and I've had no issues",
          emphasis: "I've had no issues",
          source: "Hacker News, 2026",
          href: "https://news.ycombinator.com/item?id=50421733",
        },
        {
          text: "But try as I might, I could not make FilmCraft relink the media, despite a very familiar-looking Relink dialog box.",
          emphasis: "could not make FilmCraft relink the media",
          source: "ProVideo Coalition, 2026",
          href: "https://www.provideocoalition.com/i-tried-the-artcraft-video-editor-filmcraft/",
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
      love: "**Smooth editing on older laptops.**",
      miss: "**More ready-made effects** and fewer freezes or playback problems after adding effects and text.",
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
      ],
    },
  ],
  trial: finalCutProTrial,
  additionalTrials: [
    {
      unranked: true,
      metric: "Exporting a finished film",
      summary:
        "**Not graded.** Final Cut Pro exported a five-minute film much sooner than Kdenlive, FilmCraft’s Mac app and Shotcut.",
      method:
        "December 22, 2026 · Three rounds each in Final Cut Pro 13.0.1, Kdenlive 26.12.0, the FilmCraft 0.21.1 Mac app and Shotcut 26.11.15 on an M5 Pro MacBook Pro.",
      source: speedNotes,
      runs: speed.shared.map(({ app, tasks }) => ({
        app,
        tasks: tasks.map((t) => ({ ...t, task: t.task + " (not graded)" })),
      })),
      images: [],
    },
    videoEditorsMacTrial,
  ],
  method:
    "In FilmCraft 0.21.1’s web edition, a clip set to slow from 100% to 25% over eight seconds played at normal speed in both the preview and the exported MOV. The same edition imported two captions and saved both in a new SRT file. It also read the 11 FCPXML files.\n\nOn Mac, Shotcut 26.11.15 kept text on a textured patch in the export but drifted on a plain square. In Kdenlive 26.12.0, we copied the tracker’s keyframes to Transform by hand. An SVG logo followed the subject in the export. In FilmCraft web 0.21.1, mask tracking stopped at frame 36 of 120 on both attempts with the default settings. By frame 70 the subject was outside the mask in the export. In a separate scripted check, FilmCraft tracked all 45 frames with software decoding and stopped at frame 17 with WebCodecs.\n\nThe FilmCraft clip and pictures show the Mac app.\n\nWe opened the same script-built projects in Kdenlive, the standalone FilmCraft Mac app and Shotcut on a Mac. The subtitles came from the film.\n\nWe saw Kdenlive’s color wheels and scopes together. We used the color wheels and scopes in FilmCraft’s web editor and Shotcut for Mac.\n\nWe also looked through the three editors’ menus and tools for missing features. Get installs FilmCraft 0.21.1’s web edition.\n\nWe ran it outside the desktop app in Chrome 159.0.8154.113 on macOS 26.6.2. FilmCraft can import SRT captions and save them as a separate SRT file.\n\nIn the web edition, the exported MP4 and MOV kept both the captions and the sound. The other feature checks come from the makers’ documentation and public source code.\n\nWe used FilmCraft’s command-line tool to export one FilmCraft edit as FCPXML and reopen it in FilmCraft. We used Final Cut Pro 13.0.1 only for the speed test and for pictures of the same edits, and we haven’t opened a project from it in FilmCraft.\n\nShotcut and Kdenlive both made captions from speech. In Kdenlive, Object Mask worked on a still image after we changed the installed packages. We didn’t check a moving subject. Final Cut Pro is the reference for its own format, so its Compatibility says Native.\n\nOverall leaves it out. We tried one public sample FCPXML file in Shotcut 26.11.15 on Linux, and it didn’t open.\n\nWe tried our own FCPXML 1.13 test project in Kdenlive 26.12.0 through Open, OpenTimelineIO import, Add Clip and drag and drop, and none of them opened it. Kdenlive’s manual lists Open for .kdenlive projects and OpenTimelineIO import as a separate choice.\n\nFinal Cut Pro’s feature details come from Apple, and the user comments come from linked reports.\n\nThe December 22 export times above are a separate, completed test and still stand. December 2026.\n\nFilmCraft read all 11 FCPXML files we tried. None kept the titles on the main timeline. Ten timelines had no video items and one kept three nested clips.\n\nIn FilmCraft 0.21.1 for Mac, we moved the track fader during playback in Write mode. The fader repeated those moves after we reopened the project.\n\nIn FilmCraft 0.21.1 for Mac, we switched to the second camera and back during playback. Both cuts survived reopening the project and appeared in the exported MP4.\n\nKdenlive (Mac). Both cuts we made on a Mac carried over to the exported MP4.\n\nA one-minute ProRes film took about 74 seconds, against about 6 in Final Cut Pro.\n\nOn our five-minute film, Shotcut took nearly twice as long as Kdenlive and over four times as long as Final Cut Pro.",
  takeaway:
    "**Stay with Final Cut Pro if you need to revise existing libraries** or rely on the way connected clips move with a scene.\n\n**Look at Kdenlive if you film with several cameras on Windows or Linux.** You can switch angles as the footage plays.\n\n**Choose Shotcut for a single-camera edit with captions.** Move the playhead to the start before importing an SRT file or your captions will come in late.\n\n**Try FilmCraft for a short new edit** if you know Premiere Pro’s layout. Its makers call it an alpha, and we haven’t opened its files in Final Cut Pro.",
  questions: [
    [
      "Is there a free editor with a magnetic timeline?",
      "**Concat has an optional one**, which we haven’t tried. We found no equivalent to Final Cut Pro’s combination of automatic gap closing and connected clips in Kdenlive, FilmCraft or Shotcut.",
      "Concat",
      "https://github.com/jub0t/Concat/blob/v0.2.14/README.md",
    ],
    [
      "Can Kdenlive open a Final Cut Pro project?",
      "**No.** Kdenlive didn’t open our Final Cut Pro XML test project any way we tried. The original footage or a finished movie is what you can bring.",
      "Kdenlive’s File menu",
      "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
    ],
    [
      "Can Shotcut open a Final Cut Pro project?",
      "**No.** The Final Cut Pro XML file we tried didn’t open, and Shotcut’s code has no importer for Final Cut Pro projects.",
      "The file types Shotcut’s video engine recognizes",
      "https://github.com/mltframework/mlt/blob/2a51ed9cca0b7edca5f1c34749bad67b76b0051a/src/modules/core/loader.dict",
    ],
    [
      "Can I open a Final Cut Pro library on Windows?",
      "**Not directly.** We found no documented way to do it in the Windows versions of these three editors.\n\nWhile you still have the Mac, back up the library and original footage, then export a finished movie, captions and XML.",
      "Exporting XML from Final Cut Pro",
      "https://support.apple.com/guide/final-cut-pro/verdbd66ae/mac",
    ],
    [
      "Is Final Cut Pro a subscription now?",
      "**Not unless you want it to be.** Apple still sells the Mac app for $299.99 in the U.S. It’s also included in Apple Creator Studio at $12.99 a month or $129 a year. Apple lists MotionVFX among the subscriber-only extras.",
      "Final Cut Pro prices",
      "https://www.apple.com/final-cut-pro/",
    ],
    [
      "Which editor should I use for a YouTube interview?",
      "**Kdenlive for several cameras, Shotcut for quick captions.** Click an angle during playback to cut to it.\n\nShotcut can download a speech model from inside the app.",
      "Kdenlive’s multicam tool",
      "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
    ],
    [
      "Can I send an editable cut back to a Final Cut Pro editor?",
      "**We can’t confirm it.** FilmCraft can export FCPXML, but a title was gone when it reopened its own file, and we haven’t opened one in Final Cut Pro.",
      "FilmCraft’s exchange formats",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#interchange",
    ],
  ],
  gridIntro:
    "Apple’s Magnetic Timeline keeps connected clips with a shot by default. **We found no equivalent in the three track-based editors.** All four document SRT captions, so you can bring a subtitle file even if you change how you edit.",
};
