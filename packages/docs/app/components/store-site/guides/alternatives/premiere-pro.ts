import { clipSlide, filmcraftDesktop } from "../clips";
import { filmcraftHighlights } from "../highlights/filmcraft";
import { kdenliveHighlights } from "../highlights/kdenlive";
import { shotcutHighlights } from "../highlights/shotcut";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const premiereProAlternatives: AlternativesGuide = {
  slug: "premiere-pro",
  lead: "**Leaving Premiere Pro is easiest between projects, not halfway through a client’s revisions.** None of the three free editors here opened a Premiere project in the versions we checked, so the real question is how much of an edit you’re willing to rebuild.",
  overview:
    "**Kdenlive** suits a new interview or documentary you’ll finish yourself, **FilmCraft** feels most like Premiere if you make short videos, and **Shotcut** handles a straightforward cut from mixed footage.",
  original: {
    intro:
      "Premiere Pro is Adobe’s subscription video editor for Mac and Windows.",
    slides: [
      {
        src: "/store-preview/guides/premiere-pro/main-premiere-pro.webp",
        alt: "Premiere Pro open with the Arctic Norway travel film",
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
        "Premiere is the safe choice whenever someone expects a Premiere project back, and its search and transcription save time on footage-heavy jobs.",
      good: [
        "**Revisions stay simple.** In Premiere, a client’s change is a quick edit, not a timeline conversion followed by repairs.",
        "**Search finds shots by description.** Searching for “two people on a bridge” brought up the right clip, which beats scrolling through filenames on a big job.",
        "**Captions start from a transcript.** Premiere turned speech into captions we could correct, though some words needed a second pass.",
      ],
      bad: [
        "**You keep paying between jobs.** Adobe’s US individual plan costs $22.99 a month with a yearly commitment, billed monthly.",
        "**Even Premiere’s own exports lose work.** Color adjustments disappeared when it reopened its own OpenTimelineIO and AAF exports, so keep the original project.",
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
      intro: "Kdenlive is a free desktop video editor from KDE.",
      slides: [
        {
          src: "/store-preview/guides/premiere-pro/main-kdenlive.webp",
          alt: "Kdenlive open with the Arctic Norway travel film",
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
          "Kdenlive is built for long projects you’ll finish yourself, with nested sequences and scopes that Premiere editors will recognize.",
        good: [
          "**Its manual covers multi-camera editing and proxies.** It describes switching cameras during playback and editing with lighter copies of large clips. We haven’t tried either.",
          "**Recurring pieces live in one place.** The manual shows how to place one sequence inside another, so an intro you reuse is edited once.",
          "**Grading is well supported.** Color wheels sit beside the scopes, so you can see where bright areas risk losing detail.",
        ],
        bad: [
          "**Moving a Premiere edit means repairs.** Kdenlive 26.12.0 on Mac can’t open Premiere project files (.prproj), and exported timelines arrived with missing titles or resized pictures, so it’s best for new work.",
          "**Speech-to-text takes setup, especially on a Mac.** Kdenlive’s manual calls for Python and a speech model. It gives Python instructions for Windows and Linux, with none for Mac.",
        ],
        quotes: kdenliveHighlights,
        questions: [
          {
            q: "Can I keep my titles when I send a Kdenlive edit to FilmCraft?",
            a: "Plan to rebuild them. FilmCraft’s command-line tool kept the cuts and music from a Kdenlive OpenTimelineIO export, but the titles were missing.",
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
        "FilmCraft is a free editor with a Premiere-style timeline and mixer. Get installs the web edition. The clip and pictures here show FilmCraft 0.21.1 for Mac.",
      slides: [
        clipSlide(filmcraftDesktop),
        {
          src: "/store-preview/guides/premiere-pro/color-filmcraft.webp",
          alt: "FilmCraft with its color tools beside a frozen waterfall",
          caption: "FilmCraft for Mac.",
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
          caption: "FilmCraft for Mac.",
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
          caption: "FilmCraft for Mac.",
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
          "FilmCraft feels the most like Premiere of the three, though its makers still call it an alpha.",
        good: [
          "**Trim from the keyboard.** FilmCraft’s manual lists Q and W for ripple trims and a monitor that shows both sides of the cut.",
          "**Music can sit under a voice.** The makers describe a mixer that records fader moves during playback so you can adjust them later.",
          "**You can burn captions into the picture.** In FilmCraft’s web edition, exported MP4 and MOV files kept both the words and the sound.",
        ],
        bad: [
          "**Check the clips before taking over an edit.** FilmCraft’s makers call it an alpha. Its web edition opened all 12 timelines we exported from Premiere but couldn’t link the footage.",
          "**There are no automatic captions yet.** FilmCraft 0.21.1 can’t turn speech into text. Its makers describe automatic transcription in later test builds.",
          "**Effects that rely on plug-ins stay behind.** The makers say this release can’t load VST3, Audio Units or OpenFX plug-ins, so keep a finished copy of any shot that depends on one.",
        ],
        quotes: filmcraftHighlights,
        questions: [
          {
            q: "Can FilmCraft import just part of a Premiere project?",
            a: "FilmCraft web 0.21.1 doesn’t support .prproj files. The makers describe partial import in a later test build, with captions and some effects left out. We haven’t tried it.",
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
        "Shotcut is a free desktop editor for straightforward cuts, with speech-to-text built in.",
      slides: [
        {
          src: "/store-preview/guides/premiere-pro/main-shotcut.webp",
          alt: "Shotcut open with the Arctic Norway travel film",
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
          "Shotcut is for new projects rather than old ones, since it couldn’t bring in our Premiere projects or an editable timeline on Linux.",
        good: [
          "**It takes mixed footage with no import step.** Shotcut’s makers say it supports a wide range of audio and video formats, and that you can mix sizes and frame rates on one timeline.",
          "**Captions need no extra software.** Shotcut’s documentation describes a speech model you download inside the app, which is simpler than Kdenlive’s Python setup.",
        ],
        bad: [
          "**Simple jobs take some learning.** Text, size and position are all filters, and one reviewer says the filters take some learning. They suggest a quick YouTube search for tasks like blurring a face.",
          "**Its edit list is too thin to hand off.** Shotcut’s guide says its edit decision list (EDL) holds a single video track and generally omits titles, effects and color adjustments.",
        ],
        quotes: shotcutHighlights,
        questions: [
          {
            q: "Can I move my Premiere sequence into Shotcut?",
            a: "No. Shotcut has no importer for Premiere projects, and the ones we tried on Linux didn’t open. You can trim an exported movie, but you won’t have separate tracks.",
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
    table: {
      takeaway:
        "Save the original media and a reference movie before moving an unfinished edit.",
      columns: [
        "Premiere project (.prproj)",
        "Exported timeline (OpenTimelineIO)",
        "What to expect",
      ],
      rows: [
        {
          app: "Kdenlive",
          cells: [
            { status: "missing", text: "Not supported on Mac" },
            { status: "missing", text: "0 of 12 intact" },
            "Nine sequences opened with a missing title, a missing fade or a picture at the wrong size or place. The other three came back to Premiere with smaller pictures.",
          ],
        },
        {
          app: "FilmCraft",
          cells: [
            { status: "missing", text: "Not supported" },
            { status: "missing", text: "0 of 12 intact" },
            "FilmCraft web 0.21.1 didn’t recognize the project format. It opened the exported timelines but couldn’t link the footage.",
          ],
        },
        {
          app: "Shotcut",
          cells: [
            { status: "missing", text: "Not supported on Linux" },
            { status: "missing", text: "Didn’t open as an edit on Linux" },
            "You can trim a finished movie. To change individual shots, plan to rebuild the edit.",
          ],
        },
      ],
      caption:
        "The 12 timelines are our own, so these results don’t count toward the Compatibility grades for FilmCraft or Kdenlive.",
    },
    body: "**None of the free editors here can take over a Premiere edit in progress.** Kdenlive and FilmCraft get you part of the way with an exported timeline, and Shotcut starts from a finished movie.\n\n**Titles are fragile in FilmCraft too.** It lists Final Cut Pro 7 XML, AAF and OpenTimelineIO. The title disappeared when FilmCraft’s command-line tool saved one of its own edits as XML or AAF and reopened it. AAF also lost the speed change, zoom and color adjustments.",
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
    {
      text: "FilmCraft clip and pictures: FilmCraft for Mac.",
    },
  ],
};
