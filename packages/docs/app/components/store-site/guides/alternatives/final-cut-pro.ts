import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finalCutProAlternatives: AlternativesGuide = {
  slug: "final-cut-pro",
  lead: "Apple’s Magnetic Timeline moves a connected title along with its interview clip by default. If you switch from Final Cut Pro to **Kdenlive**, **FilmCraft** or **Shotcut**, what happens to the titles, music and cuts you’ve already lined up?",
  overview:
    "**Keep Final Cut Pro for libraries you still need to revise.** For a new interview, Kdenlive’s manual shows how to cut between cameras, and Shotcut’s release notes explain how to make captions from speech. FilmCraft’s guide shows how to record volume changes as you listen. All three free editors use tracks, so try moving a scene with its music and titles before you switch.",
  original: {
    intro:
      "Final Cut Pro is Apple’s video editor for Mac and iPad. This guide covers the Mac version.",
    slides: [
      {
        src: "/store-preview/guides/final-cut-pro/main-final-cut-pro.webp",
        alt: "Final Cut Pro open with the Arctic Norway travel film",
        caption:
          "Final Cut Pro. A travel film with titles, crossfades and music.",
        credit: {
          text: "Footage by anotherview, CC BY 3.0",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
          license: "https://creativecommons.org/licenses/by/3.0/",
        },
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/final-cut-pro/color-final-cut-pro.webp",
        alt: "Final Cut Pro with its color tools beside a frozen waterfall",
        caption: "Final Cut Pro. Color controls and scopes beside the shot.",
        credit: {
          text: "Footage by anotherview, CC BY 3.0",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
          license: "https://creativecommons.org/licenses/by/3.0/",
        },
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/final-cut-pro/captions-final-cut-pro.webp",
        alt: "Final Cut Pro with captions on a scene from Tears of Steel",
        caption:
          "Final Cut Pro. The film’s original subtitles on the timeline.",
        credit: {
          text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
          href: "https://mango.blender.org/",
          license: "https://creativecommons.org/licenses/by/3.0/",
        },
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/final-cut-pro/audio-final-cut-pro.webp",
        alt: "Final Cut Pro with the music track selected and its volume controls open",
        caption:
          "Final Cut Pro. Volume controls for the music, and its fades on the timeline.",
        credit: {
          text: "Footage by anotherview, CC BY 3.0. Music from Frost Waltz by Kevin MacLeod, CC BY 4.0",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
          license: "https://creativecommons.org/licenses/by/3.0/",
        },
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/final-cut-pro/search-final-cut-pro.webp",
        alt: "Final Cut Pro finding clips that match the words climbing stairs",
        caption:
          "Final Cut Pro. Searching footage by what’s in the shot. Picture by Apple.",
        source: "https://www.apple.com/final-cut-pro/",
      },
    ],
    review: {
      intro:
        "Apple’s **Magnetic Timeline** closes gaps by default as you rearrange shots. You can move an interview clip and bring its connected cutaways and sound along in one go.",
      good: [
        "**Find a shot by describing it.** Apple says you can search for an action in the picture or a phrase in the dialogue on a Mac with Apple silicon. Apple lists Visual Search in U.S. English only.",
        "**Try another take in place.** Apple’s guide shows how to use Auditions to compare several shots in the same spot on the timeline.",
        "**Get finished videos out quickly.** Final Cut Pro exported our five-minute film in 43 seconds. The next app, Kdenlive, took 99.",
        "**Buy the Mac app outright.** Apple still sells Final Cut Pro for Mac separately for $299.99 in the U.S.",
      ],
      bad: [
        "**Moving to Windows means changing editors.** Apple offers no Windows or Linux version, and we found no documented way to open a Final Cut Pro library directly in these three editors.",
        "**Some extras require a subscription.** Apple reserves the MotionVFX library for Creator Studio subscribers, even if you bought Final Cut Pro.",
      ],
      quotes: [
        {
          kind: "good",
          text: "FCP is just faster to edit and has a smoother end-to-end workflow",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=48395936",
        },
        {
          kind: "good",
          text: "literally 13 years with all updates",
          source: "Hacker News, 2026",
          url: "https://news.ycombinator.com/item?id=46601486",
        },
        {
          kind: "bad",
          text: "You have to generate the XML correct in every last detail or FCP will crash when you import it.",
          source: "Hacker News, 2025, on generating XML",
          url: "https://news.ycombinator.com/item?id=44415835",
        },
      ],
      link: ["Visit Final Cut Pro", "https://www.apple.com/final-cut-pro/"],
      questions: [
        {
          q: "Can I move a shot without moving the music?",
          a: "Yes. Apple's release notes say pressing the grave accent key while moving a shot in the primary storyline keeps connected clips in place.",
          sources: [
            [
              "Final Cut Pro release notes",
              "https://support.apple.com/en-al/102825",
            ],
          ],
        },
        {
          q: "Can Final Cut Pro make captions in languages besides English?",
          a: "Yes. Apple’s release notes say Final Cut Pro 13 added 23 languages for captions and transcript search. Check the language of your interview before you start.",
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
      intro: "Kdenlive is KDE’s video editor for Mac, Windows and Linux.",
      slides: [
        {
          src: "/store-preview/guides/final-cut-pro/main-kdenlive.webp",
          alt: "Kdenlive open with the Arctic Norway travel film",
          caption: "Kdenlive. A travel film with titles, crossfades and music.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/final-cut-pro/color-kdenlive.webp",
          alt: "Kdenlive with its color tools beside a frozen waterfall",
          caption: "Kdenlive. Color controls and scopes beside the shot.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/final-cut-pro/captions-kdenlive.webp",
          alt: "Kdenlive with captions on a scene from Tears of Steel",
          caption: "Kdenlive. The film’s original subtitles on the timeline.",
          credit: {
            text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
            href: "https://mango.blender.org/",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/final-cut-pro/vertical-kdenlive.webp",
          alt: "Kdenlive with a vertical film of Earth from orbit",
          caption: "Kdenlive. A vertical short made from wide shots.",
          credit: {
            text: "Footage by ESA, CC BY-SA 3.0 IGO",
            href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
            license: "https://creativecommons.org/licenses/by-sa/3.0/igo/",
          },
        },
      ],
      review: {
        intro:
          "Try Kdenlive for an interview filmed with several cameras. Its manual shows how to **switch angles as the interview plays**. You can then turn the whole scene into one clip for the longer edit.",
        good: [
          "**Reuse a scene without copying it.** Kdenlive’s manual says that when you change a nested sequence, every place you’ve used it updates.",
          "**Check color and brightness together.** Kdenlive’s color wheels sat beside the scopes in our project, so you can check levels without switching panels.",
        ],
        bad: [
          "**Group clips before moving a scene.** Kdenlive’s manual explains how grouping a shot with its titles and music keeps them lined up when you move it.",
          "**Allow time for setup.** Kdenlive’s manual calls for Python and extra downloads to turn speech into captions or cut out a person.",
        ],
        quotes: [
          {
            kind: "good",
            text: "It's much more capable than basic editors like iMovie, but doesn't have the overwhelming learning curve",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47815642",
          },
          {
            kind: "bad",
            text: "the repeated crashes are too much of a pain to be ready for everyday use.",
            source: "Hacker News, 2026, on earlier versions",
            url: "https://news.ycombinator.com/item?id=47820630",
          },
          {
            kind: "good",
            text: "worked on a handful of documentaries each year with it and it is only improving.",
            source: "Linux app store, review 665850",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.kde.kdenlive.desktop",
          },
        ],
        questions: [
          {
            q: "How do I line up two cameras in Kdenlive?",
            a: "Kdenlive’s manual suggests matching the cameras by their recorded audio or placing clips by timecode. Put each angle on its own track before switching cameras.",
            sources: [
              [
                "Kdenlive’s multicam tool",
                "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
              ],
            ],
          },
          {
            q: "Can I turn a rough cut into a single clip and still edit it?",
            a: "Yes. Kdenlive’s manual says to select the clips and choose Create Sequence from Selection. Double-click the new sequence to edit the shots inside.",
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
            a: "Kdenlive’s setup guide gives Python installation steps for Windows and Linux. We couldn’t confirm the Mac setup. If you already have captions, its subtitle editor accepts SRT files.",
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
      intro:
        "FilmCraft is a track-based editor its makers still call an alpha. Get installs the web edition, and our pictures show FilmCraft 0.21.1 for Mac.",
      slides: [
        {
          src: "/store-preview/guides/final-cut-pro/main-filmcraft.webp",
          alt: "FilmCraft open with the Arctic Norway travel film",
          caption:
            "FilmCraft for Mac. A travel film with titles, crossfades and music.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/final-cut-pro/color-filmcraft.webp",
          alt: "FilmCraft with its color tools beside a frozen waterfall",
          caption: "FilmCraft for Mac. Scopes beside the waterfall shot.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/final-cut-pro/captions-filmcraft.webp",
          alt: "FilmCraft with captions on a scene from Tears of Steel",
          caption:
            "FilmCraft for Mac. The film’s original subtitles on the timeline.",
          credit: {
            text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
            href: "https://mango.blender.org/",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/final-cut-pro/vertical-filmcraft.webp",
          alt: "FilmCraft with a vertical film of Earth from orbit",
          caption: "FilmCraft for Mac. A vertical short made from wide shots.",
          credit: {
            text: "Footage by ESA, CC BY-SA 3.0 IGO",
            href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
            license: "https://creativecommons.org/licenses/by-sa/3.0/igo/",
          },
        },
      ],
      review: {
        intro:
          "Of these three, only FilmCraft documents **reading and writing Final Cut Pro XML (FCPXML)**. The versions it lists are older than the ones Apple offers for export.",
        good: [
          "**Switch angles within a scene.** FilmCraft documents multicam editing. Its nested sequences let you reuse the whole scene as one clip.",
          "**Record a mix as you watch.** FilmCraft’s manual says the mixer can record your fader moves during playback. You can adjust those volume changes on the timeline afterward.",
        ],
        bad: [
          "**Plan to rebuild part of the edit.** FilmCraft’s import code skips titles, separate audio clips, multicam clips and synced clips in FCPXML.",
          "**Check gradual slowdowns.** In Chrome 159, a script set a clip in FilmCraft 0.21.1’s web edition to slow gradually from 100% to 25% over eight seconds. The preview and the exported MOV both played at normal speed.",
          "**Bring your captions.** FilmCraft’s documentation for 0.21.1 says speech recognition is off. A script imported two captions into FilmCraft 0.21.1’s web edition and saved both in a new SRT file.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I've been using filmcraft for video editing and I've had no issues",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50421733",
          },
          {
            kind: "bad",
            text: "But try as I might, I could not make FilmCraft relink the media, despite a very familiar-looking Relink dialog box.",
            source: "ProVideo Coalition, 2026",
            url: "https://www.provideocoalition.com/i-tried-the-artcraft-video-editor-filmcraft/",
          },
          {
            kind: "bad",
            text: "I'm still using Davinci Resolve Studio as Filmcraft isn't as far along as Photocraft",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50234179",
          },
        ],
        questions: [
          {
            q: "Will FilmCraft preserve a title I made in Final Cut Pro?",
            a: "Plan to recreate it. FilmCraft’s FCPXML importer skips titles. When we used FilmCraft’s command-line tool to export and reopen its own FCPXML, the title was gone. Keep a finished movie for reference.",
            sources: [
              [
                "FilmCraft’s XML importer",
                "https://github.com/storytold/filmcraft/blob/v0.21.1/crates/interchange/src/fcpxml.rs#L532-L534",
              ],
            ],
          },
          {
            q: "Can I use my camera originals in FilmCraft?",
            a: "Check the recording format first. FilmCraft 0.21.1 lists ProRes support but puts ProRes RAW, BRAW and other camera RAW formats on its missing list. Keep the originals and try converting a short clip before moving a shoot.",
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
            a: "FilmCraft lists Audio Units and VST3 as unsupported in version 0.21.1. Save a mix with those effects applied if you need the same sound.",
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
        "Shotcut is a free video editor for Mac, Windows and Linux that uses filters for tasks like adding text and resizing shots. It gets a D overall because we found no way to open Final Cut Pro projects in it.",
      slides: [
        {
          src: "/store-preview/guides/final-cut-pro/main-shotcut.webp",
          alt: "Shotcut open with the Arctic Norway travel film",
          caption: "Shotcut. A travel film with titles, crossfades and music.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/final-cut-pro/color-shotcut.webp",
          alt: "Shotcut with its color tools beside a frozen waterfall",
          caption: "Shotcut. Color controls and scopes beside the shot.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/final-cut-pro/captions-shotcut.webp",
          alt: "Shotcut with captions on a scene from Tears of Steel",
          caption: "Shotcut. The film’s original subtitles on the timeline.",
          credit: {
            text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
            href: "https://mango.blender.org/",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/final-cut-pro/vertical-shotcut.webp",
          alt: "Shotcut with a vertical film of Earth from orbit",
          caption: "Shotcut. A vertical short made from wide shots.",
          credit: {
            text: "Footage by ESA, CC BY-SA 3.0 IGO",
            href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
            license: "https://creativecommons.org/licenses/by-sa/3.0/igo/",
          },
        },
      ],
      review: {
        intro:
          "Try Shotcut if your footage doesn’t all match. Its feature list says you can **mix resolutions and frame rates on one timeline** without a separate import step.",
        good: [
          "**Make captions from speech.** Shotcut’s release notes describe a downloader for the speech model right in the Speech to Text window.",
          "**Edit with smaller copies.** Shotcut lists low-resolution copies called proxies, which you can use if jumping through the original footage is slow.",
        ],
        bad: [
          "**Allow time for titles and effects.** Shotcut lists text and sizing controls under Filters. One former Final Cut Pro user missed the ready-made effects.",
          "**Leave time for exports.** Shotcut took 186 seconds to export our five-minute film, nearly twice as long as Kdenlive.",
          "**Plan your camera cuts by hand.** Shotcut lists audio alignment, but we found no multicam switcher in the app or its feature list.",
        ],
        quotes: [
          {
            kind: "good",
            text: "Shotcut worked well on my 2014 Macbook Pro",
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=31684394",
          },
          {
            kind: "good",
            text: "Not only was it perfectly stable, but it was an excellent editing experience at 1080p60fps.",
            source: "Linux app store, review 671083",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
          },
          {
            kind: "bad",
            text: "Frequent freezing and crashing!",
            source: "Linux app store, May 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
          },
        ],
        questions: [
          {
            q: "Can I open an old Shotcut project inside a new one?",
            a: "Shotcut lists loading a saved project as a clip. That’s a way to reuse an opening sequence. We found no way to turn a selection into a single clip in place.",
            sources: [
              ["Shotcut’s editing tools", "https://www.shotcut.org/features/"],
            ],
          },
          {
            q: "Can Shotcut crop a wide interview for a vertical short?",
            a: "Shotcut says its Reframe filter crops the entire output. You can move the crop with keyframes or tracking, but its size stays fixed. Check the framing after each cut. Reframe is unavailable in Linear 10-bit GPU/CPU processing mode.",
            sources: [
              [
                "Shotcut’s Reframe filter",
                "https://forum.shotcut.org/t/reframe-output-video-filter/45832/1",
              ],
            ],
          },
          {
            q: "Will Shotcut run on my older Mac?",
            a: "Shotcut lists macOS 12 or later for the current download and offers older releases for earlier systems. Check your macOS version before choosing a download.",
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
    body: "**We found no documented way to open a Final Cut Pro library directly in Kdenlive, FilmCraft or Shotcut.** Apple lets you export the edit as FCPXML. Keep the original media too. The XML describes how the shots fit together.\n\n**The documented XML versions don’t overlap.** Apple lists FCPXML 1.15 and lets you export the previous two versions, 1.14 and 1.13. FilmCraft 0.21.1 lists 1.9 through 1.11. Shotcut 26.11.15 on Linux couldn’t open the sample FCPXML file we tried. Its code has no importer for Final Cut Pro projects.\n\n**Keep separate sound recordings.** FilmCraft’s import code skips titles, separate audio clips, multicam clips and synced clips. If you used an external recorder for the interview, expect to line up that audio again.\n\n**Before you switch, keep the library and back up the footage.** Export a high-quality master to compare against and save the captions as SRT. A finished movie lets you check the cut, but it won’t give you back the separate shots, titles and audio tracks.",
    evidence: {
      label: "FilmCraft’s supported XML versions",
      href: "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#interchange",
    },
  },
  credits: [
    {
      text: "“Aerial imagery of fjords and rivers in Arctic Norway” by anotherview",
      href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
      license: "CC BY 3.0",
    },
    {
      text: "Tears of Steel, (CC) Blender Foundation",
      href: "https://mango.blender.org/",
      license: "CC BY 3.0",
    },
    {
      text: "“Alexander Gerst’s Earth timelapses (2017 reissue)” by the European Space Agency",
      href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
      license: "CC BY-SA 3.0 IGO",
    },
    {
      text: "“Frost Waltz” by Kevin MacLeod",
      href: "https://incompetech.com",
      license: "CC BY 4.0",
    },
    {
      text: "Scripts trimmed, color corrected and titled the clips for this comparison.",
    },
  ],
};
