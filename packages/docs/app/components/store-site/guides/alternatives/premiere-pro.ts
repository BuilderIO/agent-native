import { clipSlide, filmcraftTrim, kdenlivePlay } from "../clips";
import { filmcraftHighlights } from "../highlights/filmcraft";
import { kdenliveHighlights } from "../highlights/kdenlive";
import { shotcutHighlights } from "../highlights/shotcut";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const premiereProAlternatives: AlternativesGuide = {
  slug: "premiere-pro",
  lead: "**Fine stripes disappeared while we edited a low-resolution copy in Kdenlive.** They came back in the 4K export.",
  quickTake:
    "**Premiere Pro** is needed when clients want an editable project back. **Kdenlive** grades new interviews you finish yourself. **Shotcut** delivers finished video, not a handoff.",
  overview:
    "**Kdenlive suits a new interview or documentary you’ll finish yourself**, FilmCraft feels most like Premiere if you make short videos, and Shotcut handles a straightforward cut from mixed footage.",
  original: {
    intro:
      "Premiere Pro is Adobe’s subscription video editor for Mac and Windows. **It links straight to After Effects**, and we found nothing like that in the free editors here.",
    slides: [
      {
        src: "/store-preview/guides/premiere-pro/main-premiere-pro.webp",
        alt: "Premiere Pro open with the Arctic Norway travel film",
        credit: works.fjords,
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/premiere-pro/color-premiere-pro.webp",
        alt: "Premiere Pro with its color tools beside a frozen waterfall",
        credit: works.fjords,
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/premiere-pro/captions-premiere-pro.webp",
        alt: "Premiere Pro with captions on a scene from Tears of Steel",
        credit: works.tearsOfSteel,
        width: 3200,
        height: 2000,
      },
      {
        src: "/store-preview/guides/premiere-pro/audio-premiere-pro.webp",
        alt: "Premiere Pro with its audio mixer open",
        credit: [works.fjords, works.macleod],
        width: 3200,
        height: 2000,
      },
    ],
    review: {
      intro:
        "Premiere is **the safe choice whenever someone expects a Premiere project back**, and its search and transcription save time on footage-heavy jobs.",
      good: [
        "**Revisions stay simple.** In Premiere, a client’s change is a quick edit, not a timeline conversion followed by repairs.",
        "**Search finds shots by description.** Searching for “two people on a bridge” brought up the right clip, which beats scrolling through filenames on a big job.",
        "**Captions start from a transcript.** Premiere turned speech into captions we could correct, though some words needed a second pass.",
      ],
      bad: [
        "**You keep paying between jobs.** Adobe’s US individual plan costs $22.99 a month with a yearly commitment, billed monthly.",
        "**Even Premiere’s own exports lose work.** Color adjustments disappeared when Premiere reopened its own OpenTimelineIO and AAF files.",
      ],
      quotes: [
        {
          text: "no competition if you need compatible project between different programs",
          emphasis: "no competition if you need compatible project",
          source: "Hacker News, 2023",
          kind: "good",
          url: "https://news.ycombinator.com/item?id=34721721",
        },
        {
          text: "Only reason to use Premiere is if you collaborate with others who use it.",
          emphasis: "Only reason to use Premiere",
          source: "DVXuser, 2025",
          kind: "bad",
          url: "https://www.dvxuser.com/threads/has-anyone-removed-adobe-cc-completely-from-their-pc.5712576/post-5719019",
        },
        {
          text: "I could not work without the proxy feature of Premiere.",
          emphasis: "could not work without the proxy feature",
          source: "Hacker News, 2019",
          kind: "good",
          url: "https://news.ycombinator.com/item?id=18841376",
        },
        {
          text: "Premiere Pro kept crashing frequently and was a bit tedious to use for simple tasks.",
          emphasis: "kept crashing frequently",
          source: "Hacker News, 2026",
          kind: "bad",
          url: "https://news.ycombinator.com/item?id=49508384",
        },
      ],
      questions: [
        {
          q: "Can I send an edit to someone without Premiere?",
          a: "**Yes, as Final Cut Pro XML, AAF or OpenTimelineIO.** Color adjustments disappeared when Premiere reopened its own AAF and OpenTimelineIO files.",
          sources: [
            [
              "Adobe’s export formats",
              "https://developer.adobe.com/premiere/uxp/ppro-reference/classes/projectconverter",
            ],
          ],
        },
        {
          q: "Does $22.99 buy just one month of Premiere?",
          a: "**No.** That price is for a yearly plan billed monthly.",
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
        "Kdenlive is **a free editor for big projects you start fresh**, such as an interview or a documentary. You can edit with lighter copies of large clips, but it wouldn’t open our Premiere projects.",
      slides: [
        clipSlide(kdenlivePlay),
        {
          src: "/store-preview/guides/premiere-pro/main-kdenlive.webp",
          alt: "Kdenlive open with the Arctic Norway travel film",
          credit: works.fjords,
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/color-kdenlive.webp",
          alt: "Kdenlive with its color tools beside a frozen waterfall",
          credit: works.fjords,
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/captions-kdenlive.webp",
          alt: "Kdenlive with captions on a scene from Tears of Steel",
          credit: works.tearsOfSteel,
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/audio-kdenlive.webp",
          alt: "Kdenlive with its audio mixer open",
          credit: [works.fjords, works.macleod],
          width: 3200,
          height: 2000,
        },
      ],
      review: {
        intro:
          "Kdenlive is built for **long projects you’ll finish yourself**, with nested sequences and scopes that Premiere editors will recognize.",
        good: [
          "**Two-camera interviews have their own tool.** Click an angle during playback to cut to it. Both cuts we made on a Mac carried over to the exported MP4. We haven’t tried editing with lighter copies of large clips.",
          "**Recurring pieces live in one place.** You can place one sequence inside another, so an intro you reuse is edited once.",
          "**Grading is well supported.** Color wheels sit beside the scopes, so you can see where bright areas risk losing detail.",
        ],
        bad: [
          "**Moving a Premiere edit means repairs.** Kdenlive wouldn’t open our Premiere projects, and exported timelines arrived with missing titles or resized pictures, so it’s best for new work.",
          "**Speech-to-text takes setup.** Kdenlive exported captions on Mac after we installed the Speech to Text plugin and added a VOSK model from a ZIP.",
        ],
        quotes: kdenliveHighlights,
        questions: [
          {
            q: "Can I keep my titles when I send a Kdenlive edit to FilmCraft?",
            a: "**Not in the film we tried.** FilmCraft kept the cuts and music from our Kdenlive export, but the titles were missing.",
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
            a: "**We couldn’t get a cutout with the standard setup.** Kdenlive’s Object Mask crashed on Mac until we installed older packages in Terminal. We didn’t test a moving person.",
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
        "FilmCraft is a free editor with a Premiere-style timeline and mixer, **best for short videos you’ll finish yourself**. It can’t open Premiere projects.",
      slides: [
        clipSlide(filmcraftTrim),
        {
          src: "/store-preview/guides/premiere-pro/color-filmcraft.webp",
          alt: "FilmCraft with its color tools beside a frozen waterfall",
          credit: works.fjords,
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/captions-filmcraft.webp",
          alt: "FilmCraft with captions on a scene from Tears of Steel",
          credit: works.tearsOfSteel,
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/audio-filmcraft.webp",
          alt: "FilmCraft with its audio mixer open",
          credit: [works.fjords, works.macleod],
          width: 3200,
          height: 2000,
        },
      ],
      review: {
        intro:
          "FilmCraft **feels the most like Premiere of the three**, though its makers still call it an alpha.",
        good: [
          "**Drag along the timeline and the picture follows.** In the Mac app you barely wait for the next picture. We haven’t timed the web edition Get installs.",
          "**Trim from the keyboard.** Q and W do ripple trims, and a monitor shows both sides of the cut.",
          "**Record volume changes as you listen.** In FilmCraft 0.21.1 for Mac, we moved the track fader during playback in Write mode. The fader repeated those moves after we reopened the project.",
          "**You can burn captions into the picture.** FilmCraft’s MP4 and MOV exports kept both the words and the sound.",
        ],
        bad: [
          "**Taking over a Premiere edit means replacing its shots.** Exported timelines open, but every clip was missing in ours, and you have to put them back by hand.",
          "**There are no automatic captions yet.** FilmCraft can’t turn speech into text. Automatic transcription is only in later test builds.",
          "**Effects that rely on plug-ins stay behind.** FilmCraft can’t load VST3, Audio Units or OpenFX plug-ins.",
          "**It can stop during 4K work.** FilmCraft stopped twice with 4K clips, once at the end of an export.",
        ],
        quotes: filmcraftHighlights,
        questions: [
          {
            q: "Can FilmCraft import just part of a Premiere project?",
            a: "**Not yet.** A later test build has partial import, with captions and some effects left out.\n\nWe haven’t tried it.",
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
            q: "Why did FilmCraft export a video without my captions?",
            a: "**Changing formats can reset Captions to None**, even though the preview still shows the text. Choose Burn Captions Into Video or Create Sidecar File after you pick the format.",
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
        "Shotcut is a free desktop editor for **straightforward cuts from mixed footage**, with speech-to-text built in.",
      slides: [
        {
          src: "/store-preview/guides/premiere-pro/main-shotcut.webp",
          alt: "Shotcut open with the Arctic Norway travel film",
          credit: works.fjords,
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/color-shotcut.webp",
          alt: "Shotcut with its color tools beside a frozen waterfall",
          credit: works.fjords,
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/captions-shotcut.webp",
          alt: "Shotcut with captions on a scene from Tears of Steel",
          credit: works.tearsOfSteel,
          width: 3200,
          height: 2000,
        },
        {
          src: "/store-preview/guides/premiere-pro/audio-shotcut.webp",
          alt: "Shotcut with its audio layout open",
          credit: [works.fjords, works.macleod],
          width: 3200,
          height: 2000,
        },
      ],
      review: {
        intro:
          "Shotcut is **for new projects rather than old ones**, since it couldn’t bring in our Premiere projects or an editable timeline.",
        good: [
          "**Start cutting with no import step.** Shotcut takes a wide range of audio and video formats, and you can mix sizes and frame rates on one timeline.",
          "**Captions need no extra software.** You download a speech model inside Shotcut, which is simpler than installing Kdenlive’s plugin and model. We haven’t tried it.",
        ],
        bad: [
          "**Text, size and position are all filters.** One reviewer says those take some learning and suggests a quick YouTube search for tasks like blurring a face.",
          "**Close your project before you quit.** Shotcut crashed every time we didn’t.",
          "**Its edit list is too thin to hand off.** Shotcut’s edit decision list (EDL) holds a single video track and generally omits titles, effects and color adjustments.",
        ],
        quotes: shotcutHighlights,
        questions: [
          {
            q: "Can I move my Premiere sequence into Shotcut?",
            a: "**No.** Shotcut has no importer for Premiere projects.\n\nYou can trim an exported movie, but you won’t have separate tracks.",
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
            a: "**Put the voice track above the music**, then turn on Automatic Audio Ducking in the music track’s Properties. You can also set volume changes point by point.",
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
        "**None of the three opened our Premiere projects.** No exported timeline came through intact either.",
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
            "Nine of ours opened with **a missing title, a missing fade** or a picture at the wrong size or place. The other three came back to Premiere with smaller shots.",
          ],
        },
        {
          app: "FilmCraft",
          cells: [
            { status: "missing", text: "Not supported" },
            { status: "missing", text: "0 of 12 intact" },
            "The cuts arrived, but **every shot was missing** in all 12 timelines we exported from Premiere.",
          ],
        },
        {
          app: "Shotcut",
          cells: [
            { status: "missing", text: "Not supported on Linux" },
            { status: "missing", text: "Didn’t open as an edit on Linux" },
            "You can trim a finished movie, but changing individual shots means rebuilding the edit.",
          ],
        },
      ],
    },
    body: "**None of the free editors here can take over a Premiere edit in progress.** Kdenlive and FilmCraft get you part of the way with an exported timeline, and Shotcut starts from a finished movie.\n\n**FilmCraft’s own exports can lose work too.** A title vanished when it saved an edit as XML or AAF and reopened it, and AAF also lost the speed change, zoom and color adjustments.",
    evidence: {
      label: "The formats FilmCraft can open",
      href: "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216",
    },
  },
  credits: [works.fjords, works.tearsOfSteel, works.macleod],
};
