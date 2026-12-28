import { clipSlide, filmcraftTrim } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const capcutAlternatives: AlternativesGuide = {
  slug: "capcut",
  lead: "**A ready-made template can get a short video posted quickly.** For longer edits, control over timing and color matters more.",
  quickTake:
    "Stay with **CapCut** for phone templates.\nUse **Concat** for captioned shorts on your device.\nChoose **Kdenlive** to match color across interview shots.",
  overview:
    "Pick Concat for captioned shorts, Kdenlive for interviews that need color and careful subtitles, Shotcut for simple edits on an older laptop, or FilmCraft if you already know Premiere Pro. **Stay with CapCut if you edit on an iPhone or start from its templates.**",
  original: {
    intro:
      "CapCut combines a phone template gallery with automatic captions and editors for desktop and web.",
    slides: [
      {
        src: "/store-preview/guides/capcut/editor-capcut-by-capcut.webp",
        alt: "CapCut’s desktop editor with a skateboarder in the preview, clips on the left, settings on the right and the timeline below",
        source:
          "https://apps.apple.com/us/app/capcut-video-photo-editor/id1500855883?platform=mac",
        width: 2200,
        height: 1158,
      },
      {
        src: "/store-preview/guides/capcut/captions-capcut-by-capcut.webp",
        alt: "CapCut with a caption over a woman talking and the caption list enlarged on the right",
        source:
          "https://apps.apple.com/us/app/capcut-video-photo-editor/id1500855883?platform=mac",
        width: 2200,
        height: 1158,
      },
    ],
    review: {
      intro:
        "**CapCut is at its best when you start from a template on your phone.** The computer version has a smaller gallery, and some tools need a Pro plan before you can export.",
      good: [
        "**Start with a template on your phone.** Replace the photos and clips in an existing design with your own.",
        "**Add captions wherever you edit.** CapCut has automatic captions on phones, computers and the web. On desktop and web you can also import a subtitle file.",
        "**Exports finish quickly.** CapCut exported a one-minute video in under five seconds on a Mac, faster than the other four editors.",
      ],
      bad: [
        "**A single Pro effect can hold up an export.** You can try paid tools while editing, but you must remove or replace them, or upgrade, before exporting. On Mac, CapCut can generate captions for free, but exporting a video with them may require Pro.",
        "**The desktop gallery is smaller.** It has CapCut’s official templates, while community templates stay on the phone app.",
      ],
      quotes: [
        {
          kind: "good",
          text: "IMO it has the best UI of any video editing software I've used",
          emphasis: "the best UI of any video editing software",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44708451",
        },
        {
          kind: "good",
          text: "so far the free version of CAPCUT does everything I need.",
          emphasis: "does everything I need",
          source: "Family Woodworking, 2024",
          url: "https://familywoodworking.org/forums/index.php?threads/photo-video-editing-software-recommendation.45738/post-553430",
        },
        {
          kind: "bad",
          text: "CapCut's web site sucks, and their desktop app is missing a bunch of features the mobile app has",
          emphasis: "desktop app is missing a bunch of features",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45754836",
        },
      ],
      questions: [
        {
          q: "Will a free 4K export have a watermark?",
          a: "**On the web, a free 4K export can have a watermark** or a lower bit rate. On Mac, our plain 4K clip exported for free without a watermark or end card.",
          sources: [
            [
              "CapCut on web exports",
              "https://www.capcut.com/help/export-videos-in-capcut",
            ],
            [
              "CapCut on 4K availability",
              "https://www.capcut.com/help/no-2k-or-4k-option-for-export",
            ],
          ],
        },
        {
          q: "How do I save just my captions?",
          a: "On desktop, open **Export** and choose **Captions** or **Caption export**. Select **SRT** to save your captions as a separate file.\n\nOn Mac, CapCut may ask you to upgrade to Pro before saving.",
          sources: [
            [
              "CapCut’s subtitle guide",
              "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
            ],
          ],
        },
        {
          q: "How much does CapCut Pro cost?",
          a: "**Check the price before you subscribe.** On December 22, CapCut showed two monthly prices ($17.99 and $19.99) and two yearly prices ($149.99 and $179.99).",
          sources: [
            ["CapCut pricing", "https://www.capcut.com/pricing"],
            [
              "When CapCut asks for Pro",
              "https://www.capcut.com/help/capcut-pro-prompt-standard-user",
            ],
          ],
        },
      ],
      link: ["Visit CapCut", "https://www.capcut.com/"],
    },
  },
  outside: [
    {
      id: "concat",
      name: "Concat",
      icon: "concat.png",
      href: "https://concatapp.com/",
      action: "Visit Concat",
    },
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
    concat: {
      intro:
        "Concat is a free editor for Windows, Mac, Linux and Android with **automatic captions that run on your device**.",
      slides: [
        {
          src: "/store-preview/guides/capcut/main-concat.webp",
          alt: "Concat open with the Arctic Norway travel film",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/capcut/color-concat.webp",
          alt: "Concat with its color tools beside a frozen waterfall",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/capcut/captions-concat.webp",
          alt: "Concat with captions on a scene from Tears of Steel",
          credit: works.tearsOfSteel,
        },
        {
          src: "/store-preview/guides/capcut/vertical-concat.webp",
          alt: "Concat with a vertical film of Earth from orbit",
          credit: works.earth,
        },
      ],
      review: {
        intro:
          "Concat suits **captioned shorts you make on a computer**. You can correct the words beside the picture and save them as a separate subtitle file.",
        good: [
          "**Speed up speech without retiming every caption.** Speeding up narration in Concat can carry its captions along with it.",
          "**Keep the whole shot in a vertical frame.** You can blur the empty space behind a wide clip. If the subject is in the middle, you can fill the frame and crop the edges instead.",
        ],
        bad: [
          "**Subtitles can run past the last shot.** If an imported subtitle file is longer than your edit, the export can keep playing over a black screen.",
          "**There are no ready-made templates.** You can build your own in Concat. Swapping in new footage kept the titles, dissolve and fixed clip from the original edit.",
          "**There’s no current iPhone build.** Concat runs on Windows, Mac, Linux and Android, but iPhone builds stopped after 0.2.12.",
        ],
        quotes: [
          {
            kind: "good",
            text: "super fast, lightweight, and runs smoothly even on older hardware",
            emphasis: "super fast, lightweight, and runs smoothly",
            source: "GitHub",
            url: "https://github.com/jub0t/Concat/issues/1016",
          },
        ],
        questions: [
          {
            q: "Can I make captions offline?",
            a: "**Yes.** Download a speech model first.\n\nAfter that, the audio stays on your device while Concat transcribes it.",
            sources: [
              [
                "Concat’s caption guide",
                "https://concatapp.com/guides/auto-captions",
              ],
              [
                "Model downloads",
                "https://concatapp.com/guides/system-requirements",
              ],
            ],
          },
          {
            q: "Can I restyle captions I saved from CapCut?",
            a: "**Yes, if you saved them as an SRT file.** Import it into Concat and pick a new style. Each line becomes a title at the time stored in the file.",
            sources: [
              [
                "Import and export SRT",
                "https://concatapp.com/guides/auto-captions",
              ],
            ],
          },
          {
            q: "Can a label follow someone across the frame?",
            a: "**Not by itself in Concat.** Set the label’s position at several points in the clip using keyframes.\n\nThe Tracking setting only spreads the letters of a title apart.",
            sources: [
              [
                "Concat’s keyframe guide",
                "https://concatapp.com/guides/keyframes",
              ],
              [
                "How Concat spaces letters",
                "https://github.com/jub0t/Concat/blob/v0.2.14/src/crates/concat-text/src/lib.rs#L1282-L1298",
              ],
            ],
          },
        ],
      },
    },
    kdenlive: {
      intro:
        "Kdenlive is a desktop editor from KDE with **a dedicated subtitle track and a workspace for color correction**.",
      slides: [
        {
          src: "/store-preview/guides/capcut/main-kdenlive.webp",
          alt: "Kdenlive open with the Arctic Norway travel film",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/capcut/color-kdenlive.webp",
          alt: "Kdenlive with its color tools beside a frozen waterfall",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/capcut/captions-kdenlive.webp",
          alt: "Kdenlive with captions on a scene from Tears of Steel",
          credit: works.tearsOfSteel,
        },
        {
          src: "/store-preview/guides/capcut/vertical-kdenlive.webp",
          alt: "Kdenlive with a vertical film of Earth from orbit",
          credit: works.earth,
        },
      ],
      review: {
        intro:
          "Kdenlive suits **interviews, where shots need to match and subtitles need care**. One Linux app store reviewer has made documentaries in it for seven years.",
        good: [
          "**Match color across shots.** Color wheels sit beside scopes, so you can compare the brightness and color of two shots.",
          "**Keep captions separate from the picture.** Subtitles have their own track on the timeline, so you can check where each line starts and ends against the audio.",
        ],
        bad: [
          "**The interface takes some learning.** Some Linux app store reviewers found Kdenlive hard to pick up at first, though one said it became easy after a few tutorials.",
          "**Automatic captions take extra setup.** Install the Speech to Text plugin and a speech model. We had to add the model from a ZIP on Mac.",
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
            text: "even adding the most basic effects will cause a slideshow when scrubbing and during normal playback in the preview window.",
            emphasis: "will cause a slideshow when scrubbing",
            source: "Hacker News, 2026, using Linux",
            url: "https://news.ycombinator.com/item?id=49624068",
          },
        ],
        questions: [
          {
            q: "Do I need Python if I already have subtitles?",
            a: "**No.** If the words and timing are already in an SRT file, import it and skip transcription.",
            sources: [
              [
                "Kdenlive’s subtitle guide",
                "https://docs.kdenlive.org/en/effects_and_filters/subtitles.html",
              ],
              [
                "Speech recognition setup",
                "https://docs.kdenlive.org/en/getting_started/configure_kdenlive/configuration_plugins.html",
              ],
            ],
          },
          {
            q: "Can I hand a rough cut to someone using FilmCraft?",
            a: "**Yes, a rough cut, but not its titles or color.** Cuts and media links came across in the short Kdenlive timeline we tried.\n\nTransitions turned into crossfades, titles came through empty and color adjustments were lost.",
            sources: [
              [
                "Kdenlive’s timeline formats",
                "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
              ],
              [
                "FilmCraft’s exchange formats",
                "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#interchange",
              ],
            ],
          },
        ],
      },
    },
    shotcut: {
      intro:
        "Shotcut is a desktop editor that **lets you start cutting without a separate import step**.",
      slides: [
        {
          src: "/store-preview/guides/capcut/main-shotcut.webp",
          alt: "Shotcut open with the Arctic Norway travel film",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/capcut/color-shotcut.webp",
          alt: "Shotcut with its color tools beside a frozen waterfall",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/capcut/captions-shotcut.webp",
          alt: "Shotcut with captions on a scene from Tears of Steel",
          credit: works.tearsOfSteel,
        },
        {
          src: "/store-preview/guides/capcut/vertical-shotcut.webp",
          alt: "Shotcut with a vertical film of Earth from orbit",
          credit: works.earth,
        },
      ],
      review: {
        intro:
          "Shotcut covers **basic edits on older computers**. One editor reported good results on a 2014 MacBook Pro.",
        good: [
          "**Make captions from a recording.** You download a speech model from the Speech to Text window.",
          "**Reuse the settings you like.** You can save layouts and filter presets. The Elements panel includes animated text, transitions and graphics.",
        ],
        bad: [
          "**Text, size and position live under Filters.** One Linux app store reviewer says the filters take some learning.",
          "**Playback can stutter and some users hit crashes.** One reviewer saw stuttering after adding text, and others reported freezes or crashes.",
        ],
        quotes: [
          {
            kind: "good",
            text: "worked well on my 2014 Macbook Pro",
            emphasis: "worked well on my 2014 Macbook Pro",
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=31684394",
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
            q: "Can I edit 4K clips on an older laptop?",
            a: "**Yes, using proxies (smaller copies of your clips).** Shotcut supports proxy editing, which one editor used because editing 4K footage directly was slow.",
            sources: [
              [
                "Shotcut’s proxy editing tools",
                "https://www.shotcut.org/features/",
              ],
              [
                "An editor’s experience with 4K",
                "https://news.ycombinator.com/item?id=47824750",
              ],
            ],
          },
          {
            q: "Which subtitle files can I bring over?",
            a: "**SRT, VTT, ASS and SSA.** If CapCut offers SRT export for your captions, that’s the format to keep.",
            sources: [
              [
                "Shotcut’s subtitle formats",
                "https://www.shotcut.org/features/",
              ],
              [
                "CapCut’s subtitle export",
                "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
              ],
            ],
          },
        ],
      },
    },
    filmcraft: {
      keepsWindow: true,
      intro:
        "FilmCraft is a free editor with panels much like Premiere Pro’s. Bring a caption file or type the words, because **it doesn’t transcribe speech**.",
      slides: [
        clipSlide(filmcraftTrim),
        {
          src: "/store-preview/guides/capcut/color-filmcraft.webp",
          alt: "FilmCraft with its color tools beside a frozen waterfall",
          credit: works.fjords,
        },
        {
          src: "/store-preview/guides/capcut/captions-filmcraft.webp",
          alt: "FilmCraft with captions on a scene from Tears of Steel",
          credit: works.tearsOfSteel,
        },
        {
          src: "/store-preview/guides/capcut/vertical-filmcraft.webp",
          alt: "FilmCraft with a vertical film of Earth from orbit",
          credit: works.earth,
        },
      ],
      review: {
        intro:
          "FilmCraft suits **short videos you’ll finish yourself**. Its makers still call it an alpha, and timelines from other editors haven’t carried over cleanly.",
        good: [
          "**Drag along the timeline and the picture follows.** In our test, FilmCraft’s web edition brought in footage sooner than every editor except CapCut. Exporting is slow: about two minutes for a one-minute video.",
          "**Keep captions editable.** We corrected an imported subtitle and could still edit it after reopening the project. You can burn the words into the video or save a separate subtitle file.",
        ],
        bad: [
          "**Timelines from other editors lose clips or details.** FilmCraft couldn’t find the footage in any of the 12 timelines we exported from Premiere, and a Kdenlive timeline opened with empty titles, missing color adjustments and transitions turned into crossfades.",
          "**Bring a caption file or type the words.** Automatic transcription is switched off in FilmCraft.",
          "**XML and AAF exports can drop titles.** When we saved an edit from FilmCraft in either format and reopened it there, our title was gone.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I've been using filmcraft for video editing and I've had no issues.",
            emphasis: "I've had no issues",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50421733",
          },
          {
            kind: "bad",
            text: "I'm still using Davinci Resolve Studio as Filmcraft isn't as far along as Photocraft",
            emphasis: "Filmcraft isn't as far along as Photocraft",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50234179",
          },
          {
            kind: "bad",
            text: "But try as I might, I could not make FilmCraft relink the media, despite a very familiar-looking Relink dialog box.",
            emphasis: "could not make FilmCraft relink the media",
            source: "ProVideo Coalition",
            url: "https://www.provideocoalition.com/i-tried-the-artcraft-video-editor-filmcraft/",
          },
        ],
        questions: [
          {
            q: "Can I burn subtitles into a video?",
            a: "**Yes.** We saw the corrected caption in our MP4 and MOV exports.\n\nChoose the format first. Switching formats can reset Captions to None, even though the preview still shows the words.",
            sources: [
              [
                "FilmCraft caption export results",
                "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/README.md#captions-in-filmcraft-for-mac",
              ],
            ],
          },
          {
            q: "Can I open a Premiere Pro project directly?",
            a: "**No.** FilmCraft couldn’t open our Premiere projects. If you export a timeline instead, check the titles. When we reopened its own OpenTimelineIO export, the video and audio came back with the title offline.",
            sources: [
              [
                "FilmCraft 0.21.1 project support",
                "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L55",
              ],
              [
                "FilmCraft’s exchange formats",
                "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md#interchange",
              ],
            ],
          },
        ],
      },
    },
  },
  compatibility: {
    heading: "Can you bring your CapCut projects with you?",
    table: {
      takeaway:
        "Only **Concat** opened our CapCut projects. Simple cuts survived. In another project, a clip playing at double speed disappeared.",
      columns: ["CapCut project", "Caption file (SRT)", "What to expect"],
      rows: [
        {
          app: "Concat",
          cells: [
            { status: "partial", text: "7 of 10 passed" },
            { status: "verified", text: "Imports and retimes" },
            "In Concat, choose File → Open project and select the project folder itself. Compare the timeline with CapCut before deleting anything. Outside the ten scored projects, one edit lost a double-speed clip, effects, transitions, music fades and title styling. In another, the sticker and rectangular mask disappeared. Size and position stayed at their final values instead of changing during playback.",
          ],
        },
        {
          app: "Kdenlive",
          cells: [
            { status: "missing", text: "Can’t open the project" },
            {
              status: "verified",
              text: "Imported and exported all six captions",
            },
            "Kdenlive can’t import CapCut projects as timelines; an unfinished edit has to be rebuilt from source clips.",
          ],
        },
        {
          app: "Shotcut",
          cells: [
            {
              status: "missing",
              text: "No CapCut import listed",
              source: "https://www.shotcut.org/features/",
            },
            { status: "verified", text: "SRT supported" },
            "No documented way to open CapCut projects directly; an unfinished edit has to be rebuilt from source footage.",
          ],
        },
        {
          app: "FilmCraft",
          cells: [
            { status: "missing", text: "Can’t open it on the web" },
            { status: "verified", text: "Imports and saves SRT" },
            "FilmCraft doesn’t open CapCut project files, though you can still bring captions over as SRT.",
          ],
        },
      ],
      caption:
        "We couldn’t find 10 published CapCut projects with their original media and permission to reuse them. We made 10 in CapCut 10.0.0 with our own synthetic footage, sound and music. We fixed the files and checks before opening them in Concat 0.2.14. All 10 opened and kept our edit after we deleted the middle clip, saved and reopened. Seven passed every check. Two editable titles became smaller and heavier, and a hard cut replaced the Right Flick transition. We didn’t test sending projects back to CapCut.",
    },
    body: "**Check that you can export an SRT before you switch.** On Mac, CapCut may require Pro to save the file. Check it for missing text overlays and imported captions before you move to another editor.\n\n**CapCut’s music license restricts reuse outside CapCut and TikTok.** Standard Sounds are limited to personal, noncommercial use, and Commercial Sounds need separate permission for other platforms, including YouTube.",
    evidence: {
      label: "How to save captions from CapCut",
      href: "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
    },
  },
  credits: [works.fjords, works.tearsOfSteel, works.earth, works.macleod],
};
