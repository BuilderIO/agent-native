import { clipSlide, filmcraftTrim } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finalCutProAlternatives: AlternativesGuide = {
  slug: "final-cut-pro",
  lead: "**Starting a new cut gives you more options than reopening a Final Cut library.** Moving editors also changes how clips stay together.",
  quickTake:
    "Keep **Final Cut Pro** for existing libraries and connected clips.\nUse **Kdenlive** for multicamera edits on Windows or Linux.\nTry **Shotcut** for single-camera footage with captions.",
  overview:
    "Kdenlive suits longer projects and has a multicam tool. Shotcut suits simple single-camera edits, and FilmCraft suits people who like Premiere Pro’s layout. All three use separate tracks, and **we found no match for the way Final Cut Pro keeps titles and music with a shot**.",
  original: {
    intro:
      "Final Cut Pro is Apple’s video editor for Mac and iPad. This guide covers the Mac version.",
    slides: [
      {
        src: "/store-preview/guides/final-cut-pro/main-final-cut-pro.webp",
        alt: "Final Cut Pro open with the Arctic Norway travel film",
        credit: works.fjords,
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/final-cut-pro/color-final-cut-pro.webp",
        alt: "Final Cut Pro with its color tools beside a frozen waterfall",
        credit: works.fjords,
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/final-cut-pro/captions-final-cut-pro.webp",
        alt: "Final Cut Pro with captions on a scene from Tears of Steel",
        credit: works.tearsOfSteel,
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/final-cut-pro/audio-final-cut-pro.webp",
        alt: "Final Cut Pro with the music track selected and its volume controls open",
        credit: [works.fjords, works.macleod],
        width: 3200,
        height: 2000,
      },
    ],
    review: {
      intro:
        "Apple’s Magnetic Timeline closes gaps by default as you rearrange shots. **You can move an interview clip and bring its connected cutaways and sound along in one go.**",
      good: [
        "**Find a shot by describing it.** On a Mac with Apple silicon, you can search for an action in the picture or a phrase in the dialogue. Visual Search works in U.S. English only.",
        "**Try another take in place.** Auditions let you compare several shots in the same spot on the timeline.",
        "**Get finished videos out quickly.** Exporting a five-minute film took less than half as long as in Kdenlive, the next fastest app we timed.",
        "**Buy the Mac app outright.** Apple still sells Final Cut Pro for Mac separately for $299.99 in the U.S.",
      ],
      bad: [
        "**Moving to Windows means changing editors.** Apple offers no Windows or Linux version, and we found no documented way to open a Final Cut Pro library directly in these three editors.",
        "**Some extras require a subscription.** Apple reserves the MotionVFX library for Creator Studio subscribers, even if you bought Final Cut Pro.",
      ],
      quotes: [
        {
          kind: "good",
          text: "FCP is faster and easier to edit. It performs better because Apple designed it to work with it’s hardware.",
          emphasis: "faster and easier to edit",
          source: "DVXuser, 2025",
          url: "https://www.dvxuser.com/threads/has-anyone-removed-adobe-cc-completely-from-their-pc.5712576/post-5719019",
        },
        {
          kind: "good",
          text: "literally 13 years with all updates",
          emphasis: "13 years with all updates",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46601486",
        },
        {
          kind: "bad",
          text: "You have to generate the XML correct in every last detail or FCP will crash when you import it.",
          emphasis: "FCP will crash when you import it",
          source: "Hacker News, 2025, on generating XML",
          url: "https://news.ycombinator.com/item?id=44415835",
        },
      ],
      link: ["Visit Final Cut Pro", "https://www.apple.com/final-cut-pro/"],
      questions: [
        {
          q: "Can I move a shot without moving the music?",
          a: "**Yes.** Hold the grave accent key while you move a shot in the primary storyline, and the connected clips stay in place.",
          sources: [
            [
              "Final Cut Pro release notes",
              "https://support.apple.com/en-al/102825",
            ],
          ],
        },
        {
          q: "Can Final Cut Pro make captions in languages besides English?",
          a: "**Yes.** Final Cut Pro 13 added 23 languages for captions and transcript search.",
          sources: [
            [
              "Final Cut Pro release notes",
              "https://support.apple.com/en-al/102825",
            ],
          ],
        },
      ],
    },
  },
  outside: [
    {
      id: "kdenlive",
      name: "Kdenlive",
      icon: "kdenlive.png",
      href: "https://kdenlive.org/download/",
      action: "Visit Kdenlive",
    },
    {
      id: "shotcut",
      name: "Shotcut",
      icon: "shotcut.png",
      href: "https://www.shotcut.org/download/",
      action: "Visit Shotcut",
    },
  ],
  apps: {
    kdenlive: {
      intro:
        "Kdenlive gets you off the Mac, but **you give up the Magnetic Timeline**: titles and music won’t follow a shot unless you group them with it first. It’s free, from KDE, for Mac, Windows and Linux.",
      slides: [
        {
          src: "/store-preview/guides/kdenlive/main-kdenlive.webp",
          alt: "Kdenlive open with the Arctic Norway travel film",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/final-cut-pro/color-kdenlive.webp",
          alt: "Kdenlive with its color tools beside a frozen waterfall",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/final-cut-pro/captions-kdenlive.webp",
          alt: "Kdenlive with captions on a scene from Tears of Steel",
          credit: works.tearsOfSteel,
        },
        {
          src: "/store-preview/guides/final-cut-pro/vertical-kdenlive.webp",
          alt: "Kdenlive with a vertical film of Earth from orbit",
          credit: works.earth,
        },
      ],
      review: {
        intro:
          "**Click the angle you want as the interview plays.** Both cuts we made on a Mac carried over to the exported MP4. We haven’t tried using the whole scene as one clip in a longer edit.",
        good: [
          "**Reuse a scene without copying it.** When you change a nested sequence, every place you’ve used it updates.",
          "**Check color and brightness together.** The color wheels sit beside the scopes, so you can check levels without switching panels.",
        ],
        bad: [
          "**Group clips before moving a scene.** Put a shot in a group with its titles and music, and they stay lined up when you move it. If you forget, they stay behind.",
          "**Cutting out a person took more than the built-in setup.** Object Mask crashed on Mac until we installed older packages in Terminal.",
        ],
        quotes: [
          {
            kind: "good",
            text: "It's much more capable than basic editors like iMovie, but doesn't have the overwhelming learning curve",
            emphasis: "much more capable than basic editors like iMovie",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47815642",
          },
          {
            kind: "bad",
            text: "Kdenlive on Linux is mostly ok but even adding the most basic effects will cause a slideshow when scrubbing and during normal playback in the preview window.",
            emphasis: "will cause a slideshow when scrubbing",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=49624068",
          },
          {
            kind: "good",
            text: "worked on a handful of documentaries each year with it and it is only improving.",
            emphasis: "it is only improving",
            source: "Linux app store, January 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.kde.kdenlive.desktop",
          },
        ],
        questions: [
          {
            q: "How do I line up two cameras in Kdenlive?",
            a: "**Match them by their recorded sound, or place the clips by timecode.** Put each angle on its own track before switching cameras.",
            sources: [
              [
                "Kdenlive’s multicam tool",
                "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
              ],
            ],
          },
          {
            q: "Can I turn a rough cut into a single clip and still edit it?",
            a: "**Yes.** Select the clips and choose Create Sequence from Selection.\n\nDouble-click the new sequence to edit the shots inside.",
            sources: [
              [
                "Kdenlive’s nested sequences",
                "https://docs.kdenlive.org/en/cutting_and_assembling/sequence.html",
              ],
              [
                "Grouping clips for a move",
                "https://docs.kdenlive.org/en/cutting_and_assembling/grouping.html",
              ],
            ],
          },
          {
            q: "Can I set up automatic captions on a Mac?",
            a: "**Yes.** Install the Speech to Text plugin and add a VOSK model. We had to add the model from a ZIP. Choose Sequence > Subtitles > Speech Recognition.\n\nIf you already have captions, its subtitle editor accepts SRT files.",
            sources: [
              [
                "Speech recognition setup",
                "https://docs.kdenlive.org/en/getting_started/configure_kdenlive/configuration_plugins.html",
              ],
              [
                "Subtitle formats",
                "https://docs.kdenlive.org/en/effects_and_filters/subtitles.html",
              ],
            ],
          },
        ],
      },
    },
    filmcraft: {
      keepsWindow: true,
      intro:
        "FilmCraft is a free, track-based editor laid out like Premiere Pro. **It reads some Final Cut Pro XML but skips titles**, and its makers still call it an alpha.",
      slides: [
        clipSlide(filmcraftTrim),
        {
          src: "/store-preview/guides/final-cut-pro/color-filmcraft.webp",
          alt: "FilmCraft with its color tools beside a frozen waterfall",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/final-cut-pro/captions-filmcraft.webp",
          alt: "FilmCraft with captions on a scene from Tears of Steel",
          credit: works.tearsOfSteel,
        },
        {
          src: "/store-preview/guides/final-cut-pro/vertical-filmcraft.webp",
          alt: "FilmCraft with a vertical film of Earth from orbit",
          credit: works.earth,
        },
      ],
      review: {
        intro:
          "Of these three, only FilmCraft lists **a way to exchange Final Cut Pro XML (FCPXML)**. The versions it lists are older than the ones Apple offers for export.",
        good: [
          "**Drag along the timeline and the picture follows.** In the Mac app you barely wait for the next picture. We haven’t timed the web edition Get installs.",
          "**Switch angles within a scene.** In FilmCraft 0.21.1 for Mac, we switched to the second camera and back during playback. Both cuts survived reopening the project and appeared in the exported MP4. A nested sequence lets you reuse the whole scene as one clip.",
          "**Record volume changes as you listen.** In FilmCraft 0.21.1 for Mac, we moved the track fader during playback in Write mode. The fader repeated those moves after we reopened the project.",
        ],
        bad: [
          "**Part of your edit won’t arrive.** FilmCraft skips titles, separate audio clips, multicam clips and synced clips when it reads FCPXML.",
          "**Gradual slowdowns can export at normal speed.** When we set a clip to slow down gradually, FilmCraft played it at normal speed in both the preview and the exported video.",
          "**It won’t write your captions.** Speech recognition is switched off in FilmCraft. You can import an SRT file instead and save the captions to a new one.",
          "**Exports were the slowest here.** A one-minute ProRes film took about 74 seconds, against about 6 in Final Cut Pro.",
          "**It can stop during 4K work.** FilmCraft stopped twice with 4K clips, once at the end of an export.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I've been using filmcraft for video editing and I've had no issues",
            emphasis: "I've had no issues",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50421733",
          },
          {
            kind: "bad",
            text: "But try as I might, I could not make FilmCraft relink the media, despite a very familiar-looking Relink dialog box.",
            emphasis: "could not make FilmCraft relink the media",
            source: "ProVideo Coalition, 2026",
            url: "https://www.provideocoalition.com/i-tried-the-artcraft-video-editor-filmcraft/",
          },
          {
            kind: "bad",
            text: "I'm still using Davinci Resolve Studio as Filmcraft isn't as far along as Photocraft",
            emphasis: "Filmcraft isn't as far along as Photocraft",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50234179",
          },
        ],
        questions: [
          {
            q: "Will FilmCraft preserve a title I made in Final Cut Pro?",
            a: "**No.** FilmCraft’s FCPXML importer skips titles.\n\nThe title was gone when FilmCraft exported an edit as FCPXML and reopened it.",
            sources: [
              [
                "FilmCraft’s XML importer",
                "https://github.com/storytold/filmcraft/blob/v0.21.1/crates/interchange/src/fcpxml.rs#L532-L534",
              ],
            ],
          },
          {
            q: "Can I use my camera originals in FilmCraft?",
            a: "**Not if they’re camera RAW.** FilmCraft supports ProRes, but not ProRes RAW, BRAW or other camera RAW formats.",
            sources: [
              [
                "FilmCraft’s camera formats",
                "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/target-app-parity.md?plain=1#L116",
              ],
              [
                "FilmCraft’s supported formats",
                "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#formats-and-codecs",
              ],
            ],
          },
          {
            q: "Can I use my Audio Units in FilmCraft?",
            a: "**No, and not VST3 either.** A mix that depends on them needs rebuilding.",
            sources: [
              [
                "FilmCraft’s plug-in limits",
                "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L222-L226",
              ],
            ],
          },
        ],
      },
    },
    shotcut: {
      intro:
        "Shotcut is a free video editor for Mac, Windows and Linux that uses filters for tasks like adding text and resizing shots. **We found no way to open Final Cut Pro projects in it.**",
      slides: [
        {
          src: "/store-preview/guides/final-cut-pro/main-shotcut.webp",
          alt: "Shotcut open with the Arctic Norway travel film",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/final-cut-pro/color-shotcut.webp",
          alt: "Shotcut with its color tools beside a frozen waterfall",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/final-cut-pro/captions-shotcut.webp",
          alt: "Shotcut with captions on a scene from Tears of Steel",
          credit: works.tearsOfSteel,
        },
        {
          src: "/store-preview/guides/final-cut-pro/vertical-shotcut.webp",
          alt: "Shotcut with a vertical film of Earth from orbit",
          credit: works.earth,
        },
      ],
      review: {
        intro:
          "Try Shotcut if your footage doesn’t all match. You can **mix resolutions and frame rates on one timeline** without a separate import step.",
        good: [
          "**Make captions from speech.** You download the speech model right in the Speech to Text window.",
          "**Edit with smaller copies.** If jumping through the original footage is slow, Shotcut can swap in low-resolution copies called proxies. We haven’t tried it.",
        ],
        bad: [
          "**Titles and effects work differently.** Text and sizing controls are under Filters. One former Final Cut Pro user missed the ready-made effects.",
          "**Long exports are much slower than in Final Cut Pro.** On our five-minute film, Shotcut took nearly twice as long as Kdenlive and over four times as long as Final Cut Pro.",
          "**You cut between cameras by hand.** Shotcut can line up clips by their sound, but we found no multicam switcher in the app or its feature list.",
          "**Close your project before you quit.** Shotcut crashed every time we didn’t.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Shotcut worked well on my 2014 Macbook Pro",
            emphasis: "worked well on my 2014 Macbook Pro",
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=31684394",
          },
          {
            kind: "good",
            text: "Not only was it perfectly stable, but it was an excellent editing experience at 1080p60fps.",
            emphasis: "an excellent editing experience",
            source: "Linux app store, April 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
          },
          {
            kind: "bad",
            text: "Frequent freezing and crashing!",
            emphasis: "Frequent freezing and crashing",
            source: "Linux app store, May 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
          },
        ],
        questions: [
          {
            q: "Can I open an old Shotcut project inside a new one?",
            a: "**Yes. Choose File > Open MLT XML As Clip.** We added a two-scene project to a new timeline as one clip. Both scenes played after we reopened the new project and appeared in the exported MP4.\n\nWe found no way to turn a selection into a single clip in place.",
            sources: [
              ["Shotcut’s editing tools", "https://www.shotcut.org/features/"],
            ],
          },
          {
            q: "Can Shotcut crop a wide interview for a vertical short?",
            a: "**Yes, with the Reframe filter**, which crops the entire output. You can move the crop with keyframes or tracking, but its size stays fixed.\n\nReframe is unavailable in Linear 10-bit GPU/CPU processing mode.",
            sources: [
              [
                "Shotcut’s Reframe filter",
                "https://forum.shotcut.org/t/reframe-output-video-filter/45832/1",
              ],
            ],
          },
          {
            q: "Will Shotcut run on my older Mac?",
            a: "**Yes, if it has macOS 12 or later.** There are older releases for earlier systems.",
            sources: [
              ["Shotcut’s Mac downloads", "https://www.shotcut.org/download/"],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Will your Final Cut Pro projects open?",
    table: {
      takeaway:
        "**None of the FCPXML files we tried came through complete.** We also found no documented way to open a Final Cut Pro library in these editors.",
      columns: ["Final Cut Pro library", "FCPXML timeline", "What to expect"],
      rows: [
        {
          app: "Kdenlive",
          cells: [
            {
              status: "missing",
              text: "No library import listed",
              source:
                "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
            },
            { status: "missing", text: "Our test file didn’t open" },
            "Our FCPXML project wouldn’t open. The original footage or a finished movie is what you can bring.",
          ],
        },
        {
          app: "FilmCraft",
          cells: [
            {
              status: "missing",
              text: "No library import listed",
              source:
                "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#interchange",
            },
            { status: "partial", text: "Versions 1.9 to 1.11 listed" },
            "Apple exports 1.13 to 1.15, so the documented versions don’t overlap. **Titles, separate audio, multicam and synced clips are skipped** on import.",
          ],
        },
        {
          app: "Shotcut",
          cells: [
            { status: "missing", text: "No importer in code" },
            { status: "missing", text: "Sample file didn’t open" },
            "Shotcut has no FCPXML importer, so changing individual shots means rebuilding the edit.",
          ],
        },
      ],
      caption:
        "FilmCraft read all 11 FCPXML files we tried. None kept the titles on the main timeline. Ten timelines had no video items and one kept three nested clips.",
    },
    body: "**A finished movie won’t give you back the separate shots, titles and audio tracks.** Captions are easier to move, because all three editors list SRT import.",
    evidence: {
      label: "FilmCraft’s supported XML versions",
      href: "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#interchange",
    },
  },
  credits: [works.fjords, works.tearsOfSteel, works.earth, works.macleod],
};
