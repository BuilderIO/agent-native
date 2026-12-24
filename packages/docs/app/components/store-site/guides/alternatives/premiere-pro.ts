import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const premiereProAlternatives: AlternativesGuide = {
  slug: "premiere-pro",
  lead: "It’s one thing to leave Premiere Pro after a final cut and another to leave halfway through a client’s revisions. How much of your edit can you take to Kdenlive, FilmCraft or Shotcut, and what will you have to rebuild?",
  overview:
    "**Keep Premiere Pro if a client needs an editable Premiere project back.** For new work, Kdenlive’s manual shows how to cut between cameras as an interview plays. FilmCraft puts the source and your edit side by side as Premiere does. Shotcut lets you switch between them in one viewer.",
  original: {
    intro:
      "Premiere Pro is Adobe’s subscription video editor for Mac and Windows.",
    slides: [
      {
        src: "/store-preview/guides/premiere-pro/main-premiere-pro.webp",
        alt: "Premiere Pro open with the Arctic Norway travel film",
        caption:
          "Premiere Pro. A travel film with titles, crossfades and music.",
        credit: {
          text: "Footage by anotherview, CC BY 3.0",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
          license: "https://creativecommons.org/licenses/by/3.0/",
        },
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/premiere-pro/color-premiere-pro.webp",
        alt: "Premiere Pro with its color tools beside a frozen waterfall",
        caption: "Premiere Pro. Color controls and scopes beside the shot.",
        credit: {
          text: "Footage by anotherview, CC BY 3.0",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
          license: "https://creativecommons.org/licenses/by/3.0/",
        },
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/premiere-pro/captions-premiere-pro.webp",
        alt: "Premiere Pro with captions on a scene from Tears of Steel",
        caption: "Premiere Pro. The film’s own subtitles on the timeline.",
        credit: {
          text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
          href: "https://mango.blender.org/",
          license: "https://creativecommons.org/licenses/by/3.0/",
        },
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/premiere-pro/audio-premiere-pro.webp",
        alt: "Premiere Pro with its audio mixer open",
        caption: "Premiere Pro. The mixer and the sound on the timeline.",
        credit: {
          text: "Footage by anotherview, CC BY 3.0. Music from Frost Waltz by Kevin MacLeod, CC BY 4.0",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
          license: "https://creativecommons.org/licenses/by/3.0/",
        },
        width: 3200,
        height: 2000,
      },
    ],
    review: {
      intro:
        "Premiere Pro keeps the source clip and the edit side by side. Its biggest advantage comes when someone hands you a Premiere project or changes a graphic in After Effects.",
      good: [
        "**Keep working in the client’s project.** Staying in Premiere avoids converting the timeline before you can make a revision.",
        "**Find a shot by describing it.** Searching for “two people on a bridge” brought up the right clip in Premiere. You don’t need to remember the filename.",
        "**Start with a transcript.** Premiere turned speech into captions we could correct. Some words needed a second pass.",
      ],
      bad: [
        "**The subscription continues between jobs.** Adobe’s US individual plan costs $22.99 a month with a yearly commitment, billed monthly.",
        "**An exported timeline can lose work.** Even when Premiere reopened its own OpenTimelineIO and AAF files, the color adjustments were gone. Keep the original project.",
      ],
      quotes: [
        {
          text: "no competition if you need compatible project between different programs",
          source: "Hacker News, 2023",
          kind: "good",
          url: "https://news.ycombinator.com/item?id=34721721",
        },
        {
          text: "I've had significantly fewer lost-work incidents with kdenlive than I did with Premiere Pro",
          source: "Hacker News, 2026",
          kind: "bad",
          url: "https://news.ycombinator.com/item?id=47816252",
        },
        {
          text: "I could not work without the proxy feature of Premiere.",
          source: "Hacker News, 2019",
          kind: "good",
          url: "https://news.ycombinator.com/item?id=18841376",
        },
        {
          text: "Premiere Pro kept crashing frequently and was a bit tedious to use for simple tasks.",
          source: "Hacker News, 2026",
          kind: "bad",
          url: "https://news.ycombinator.com/item?id=49508384",
        },
      ],
      questions: [
        {
          q: "Can I send an edit to someone without Premiere?",
          a: "Adobe lists Final Cut Pro XML, AAF and OpenTimelineIO exports. Ask which format the other editor accepts and send the media and a reference movie too.",
          sources: [
            [
              "Adobe’s export formats",
              "https://developer.adobe.com/premiere/uxp/ppro-reference/classes/projectconverter",
            ],
          ],
        },
        {
          q: "Does $22.99 buy just one month of Premiere?",
          a: "No. That price is for a yearly plan billed monthly.",
          sources: [
            [
              "Adobe’s plans",
              "https://www.adobe.com/products/premiere/plans.html",
            ],
          ],
        },
      ],
      link: [
        "Visit Premiere Pro",
        "https://www.adobe.com/products/premiere/plans.html",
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
        "Kdenlive is a free desktop editor from KDE with separate workspaces for cutting, color and sound.",
      slides: [
        {
          src: "/store-preview/guides/premiere-pro/main-kdenlive.webp",
          alt: "Kdenlive open with the Arctic Norway travel film",
          caption: "Kdenlive. A travel film with titles, crossfades and music.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/color-kdenlive.webp",
          alt: "Kdenlive with its color tools beside a frozen waterfall",
          caption: "Kdenlive. Color controls and scopes beside the shot.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/captions-kdenlive.webp",
          alt: "Kdenlive with captions on a scene from Tears of Steel",
          caption: "Kdenlive. The film’s own subtitles on the timeline.",
          credit: {
            text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
            href: "https://mango.blender.org/",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/audio-kdenlive.webp",
          alt: "Kdenlive with its audio mixer open",
          caption: "Kdenlive. The mixer and the sound on the timeline.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0. Music from Frost Waltz by Kevin MacLeod, CC BY 4.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
      ],
      review: {
        intro:
          "Kdenlive puts the bin of clips at the top left, the picture alongside and the timeline below. Open the audio mixer to adjust levels track by track.",
        good: [
          "**Cut an interview from several angles.** Kdenlive’s manual describes switching cameras during playback and using lighter copies of large clips for editing.",
          "**Keep a sequence together.** The manual shows how to place one sequence inside another, so a recurring intro can live in one place.",
          "**Check the picture as you grade.** Color wheels sit beside the scopes, so you can see where bright areas risk losing detail.",
        ],
        bad: [
          "**Plan the move out of Premiere.** We found no documented way to open a Premiere project file in Kdenlive. Its manual lists OpenTimelineIO import, so try that with a short sequence first.",
          "**Speech recognition takes setup.** Kdenlive’s manual calls for Python and a speech model. It gives Python instructions for Windows and Linux, with none for Mac.",
        ],
        quotes: [
          {
            text: "It's much more capable than basic editors like iMovie, but doesn't have the overwhelming learning curve",
            source: "Hacker News, 2026",
            kind: "good",
            url: "https://news.ycombinator.com/item?id=47815642",
          },
          {
            text: "Kdenlive on Linux is mostly ok but even adding the most basic effects will cause a slideshow when scrubbing and during normal playback in the preview window.",
            source: "Hacker News, 2026",
            kind: "bad",
            url: "https://news.ycombinator.com/item?id=49624068",
          },
          {
            text: "I do want to use Kdenlive but coming from Shotcut I didn't find the UI as easy to use, especially when it comes to handling the timeline...",
            source: "Hacker News, 2026",
            kind: "bad",
            url: "https://news.ycombinator.com/item?id=47816061",
          },
          {
            kind: "good",
            text: "Have now been using Kdenlive for 7 years and could not be happier, worked on a handful of documentaries each year with it and it is only improving.",
            source: "Linux app store, January 2026",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.kde.kdenlive.desktop",
          },
        ],
        questions: [
          {
            q: "Can I keep my titles when I send a Kdenlive edit to FilmCraft?",
            a: "Plan to rebuild them. When FilmCraft’s command-line tool opened a short film we exported from Kdenlive as OpenTimelineIO, the cuts and music came through, but the titles were missing. None of the 12 timelines we exported from Premiere opened correctly in FilmCraft’s web edition. It opened them but couldn’t link their clips.",
            sources: [
              [
                "Kdenlive’s OpenTimelineIO export",
                "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
              ],
              [
                "FilmCraft’s formats",
                "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216",
              ],
            ],
          },
          {
            q: "Can I isolate a person in Kdenlive?",
            a: "Kdenlive’s manual describes selecting a subject with Object Mask. It needs Python and a separate download. We haven’t tried it.",
            sources: [
              [
                "Object Mask",
                "https://docs.kdenlive.org/en/effects_and_filters/video_effects/alpha_mask_keying/object_mask.html",
              ],
              [
                "Python setup",
                "https://docs.kdenlive.org/en/getting_started/configure_kdenlive/configuration_plugins.html",
              ],
            ],
          },
        ],
      },
    },
    filmcraft: {
      keepsWindow: true,
      intro:
        "FilmCraft is a free editor with a Premiere-style timeline and mixer. Get installs the web edition, and our pictures show FilmCraft 0.21.1 for Mac.",
      slides: [
        {
          src: "/store-preview/guides/premiere-pro/main-filmcraft.webp",
          alt: "FilmCraft open with the Arctic Norway travel film",
          caption:
            "FilmCraft for Mac. A travel film with titles, crossfades and music.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/color-filmcraft.webp",
          alt: "FilmCraft with its color tools beside a frozen waterfall",
          caption: "FilmCraft for Mac. Scopes beside the waterfall shot.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/captions-filmcraft.webp",
          alt: "FilmCraft with captions on a scene from Tears of Steel",
          caption:
            "FilmCraft for Mac. The film’s own subtitles on the timeline.",
          credit: {
            text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
            href: "https://mango.blender.org/",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/audio-filmcraft.webp",
          alt: "FilmCraft with its audio mixer open",
          caption:
            "FilmCraft for Mac. The mixer and the sound on the timeline.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0. Music from Frost Waltz by Kevin MacLeod, CC BY 4.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
      ],
      review: {
        intro:
          "FilmCraft looks familiar to Premiere users, but its makers still call it an alpha. The source and program monitors sit above the timeline, with separate workspaces for color and audio.",
        good: [
          "**Trim from the keyboard.** FilmCraft’s manual lists Q and W for ripple trims and a monitor that shows both sides of the cut.",
          "**Ride the music under a voice.** The makers describe a mixer that records fader moves during playback so you can adjust them later.",
          "**Keep the words with the video.** In FilmCraft 0.21.1’s web edition, a script burned two captions into a ten-second clip. Both the MP4 and the MOV showed the words and played both test tones.",
        ],
        bad: [
          "**Bring your own captions.** FilmCraft 0.21.1 can’t turn speech into text. Its makers describe automatic transcription in later test builds.",
          "**Check your effects before switching.** The makers say this release can’t load VST3, Audio Units or OpenFX plug-ins. Keep a finished copy of any shot that depends on one.",
        ],
        quotes: [
          {
            text: "I've been using filmcraft for video editing and I've had no issues",
            source: "Hacker News, 2026",
            kind: "good",
            url: "https://news.ycombinator.com/item?id=50421733",
          },
          {
            text: "I'm still using Davinci Resolve Studio as Filmcraft isn't as far along as Photocraft",
            source: "Hacker News, 2026",
            kind: "bad",
            url: "https://news.ycombinator.com/item?id=50234179",
          },
        ],
        questions: [
          {
            q: "Can FilmCraft import just part of a Premiere project?",
            a: "Version 0.21.1 needs a timeline export. The makers describe partial .prproj import in a later test build, with captions and some effects left out. We haven’t tried it.",
            sources: [
              [
                "FilmCraft 0.21.1",
                "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L55",
              ],
              [
                "Later test build",
                "https://github.com/storytold/filmcraft/blob/c4e987c11c3b06e9f2d337421b6697ce7bb081d0/docs/gaps.md?plain=1#L55",
              ],
            ],
          },
          {
            q: "Why did FilmCraft for Mac export a video without my captions?",
            a: "Changing formats reset Captions to None in the Mac app, even though the preview still showed the text. Choose Burn Captions Into Video or Create Sidecar File after you pick the format.",
            sources: [
              [
                "Mac export results",
                "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/README.md#captions-in-filmcraft-for-mac",
              ],
            ],
          },
        ],
      },
    },
    shotcut: {
      intro:
        "Shotcut is a free desktop editor with one viewer for both source footage and the finished cut. It gets a D overall because we found no way to open a Premiere Pro project or an editable timeline from Premiere in it.",
      slides: [
        {
          src: "/store-preview/guides/premiere-pro/main-shotcut.webp",
          alt: "Shotcut open with the Arctic Norway travel film",
          caption: "Shotcut. A travel film with titles, crossfades and music.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/color-shotcut.webp",
          alt: "Shotcut with its color tools beside a frozen waterfall",
          caption: "Shotcut. Scopes beside the waterfall shot.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/captions-shotcut.webp",
          alt: "Shotcut with captions on a scene from Tears of Steel",
          caption: "Shotcut. The film’s own subtitles on the timeline.",
          credit: {
            text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
            href: "https://mango.blender.org/",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/audio-shotcut.webp",
          alt: "Shotcut with its audio layout open",
          caption:
            "Shotcut. A volume slider on each track, with a peak meter at the right.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0. Music from Frost Waltz by Kevin MacLeod, CC BY 4.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
          width: 3200,
          height: 2000,
        },
      ],
      review: {
        intro:
          "Use the Source and Project tabs to compare an original clip with your edit. You can see how loud each track is and adjust it right on the timeline.",
        good: [
          "**Start with the footage you have.** Shotcut’s makers say it supports a wide range of audio and video formats with no import step. You can mix sizes and frame rates on one timeline.",
          "**Make captions on your computer.** Shotcut’s documentation describes a speech model you can download inside the app.",
        ],
        bad: [
          "**Learn the filters.** Text, size and position are all filters, and one reviewer says the filters take some learning. They suggest a quick YouTube search for tasks like blurring a face.",
          "**A list of cuts leaves a lot behind.** Shotcut’s guide says its edit decision list (EDL) holds a single video track and generally omits titles, effects and color adjustments.",
        ],
        quotes: [
          {
            text: "Shotcut worked well on my 2014 Macbook Pro",
            source: "Hacker News, 2022",
            kind: "good",
            url: "https://news.ycombinator.com/item?id=31684394",
          },
          {
            text: "Not only was it perfectly stable, but it was an excellent editing experience at 1080p60fps.",
            source: "Linux app store, April 2026",
            kind: "good",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
          },
          {
            text: "Frequent freezing and crashing!",
            source: "Linux app store, May 2026",
            kind: "bad",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
          },
          {
            text: "When you try to playback a clip with text or an effect on it, it gets blurry, audio distorts, and it stutters making playback a chore.",
            source: "Linux app store, April 2026",
            kind: "bad",
            url: "https://odrs.gnome.org/1.0/reviews/api/app/org.shotcut.Shotcut",
          },
        ],
        questions: [
          {
            q: "Can I move my Premiere sequence into Shotcut?",
            a: "No. On Linux, the three Premiere Pro projects we tried didn’t open, and Shotcut’s code has no importer for them. If you just need to trim a finished movie, open the exported video. The original tracks won’t be separate.",
            sources: [
              [
                "Shotcut’s supported formats",
                "https://www.shotcut.org/features/",
              ],
              [
                "The file types Shotcut’s video engine recognizes",
                "https://github.com/mltframework/mlt/blob/2a51ed9cca0b7edca5f1c34749bad67b76b0051a/src/modules/core/loader.dict",
              ],
            ],
          },
          {
            q: "How do I lower the music under dialogue in Shotcut?",
            a: "Shotcut’s guide says to put the voice track above the music, then turn on Automatic Audio Ducking in the music track’s Properties. You can also set volume changes point by point.",
            sources: [
              [
                "Shotcut’s guide to automatic ducking",
                "https://forum.shotcut.org/t/timeline-automatic-audio-ducking/51998",
              ],
              [
                "Shotcut’s audio controls",
                "https://www.shotcut.org/blog/new-release-26.9.27/",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Will your Premiere projects open?",
    body: "**We found no documented way to open a Premiere project file in the current releases of these three.** For Kdenlive, the format to try is OpenTimelineIO. None of the 12 timelines we exported from Premiere came back right after a small edit in Kdenlive. Nine already looked wrong when Kdenlive opened them, and the other three only failed back in Premiere, where their shots were smaller. FilmCraft 0.21.1 lists Final Cut Pro 7 XML, AAF and OpenTimelineIO. None of the 12 timelines we exported from Premiere opened correctly in FilmCraft’s web edition. It opened them but couldn’t link their clips. For Shotcut, plan to start with the original footage or a finished video.\n\n**Keep a reference movie and the original media.** When FilmCraft’s command-line tool opened a short film from Kdenlive, the clips and music came through, but the titles were missing and three transitions became crossfades. Kdenlive had left the color adjustments out of the OpenTimelineIO file.\n\n**If a client expects a Premiere project back, finish it in Premiere.** Even before you switch editors, a timeline export can lose work. When we used FilmCraft’s command-line tool to export and reopen one of its own edits, both Final Cut Pro 7 XML and AAF lost the title. AAF also lost the speed change, zoom and color adjustments.",
    evidence: {
      label: "The formats FilmCraft can open",
      href: "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216",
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
      text: "“Frost Waltz” by Kevin MacLeod",
      href: "https://incompetech.com",
      license: "CC BY 4.0",
    },
    {
      text: "We used scripts to trim, color correct and title the clips, then opened the edits in each app.",
    },
  ],
};
