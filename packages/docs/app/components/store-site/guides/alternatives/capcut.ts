import { clipSlide, filmcraftDesktop } from "../clips";
import type { AlternativesGuide } from "../types";
import { works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const capcutAlternatives: AlternativesGuide = {
  slug: "capcut",
  lead: "CapCut is quick until a single Pro effect holds up your export. Four free editors could take over on a computer, but **how much of your captions, templates and unfinished edits would you have to rebuild?**",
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
        "**Start with a template on your phone.** CapCut’s guide says you can replace the photos and clips in an existing design with your own.",
        "**Add captions on any of the three platforms.** CapCut documents automatic captions on phones, computers and the web. Desktop and web users can also import a subtitle file.",
      ],
      bad: [
        "**A single Pro effect can hold up an export.** CapCut says you can try paid tools while editing, but you must remove or replace them, or upgrade, before exporting. Some automatic caption options also require Pro.",
        "**The desktop gallery is smaller.** CapCut lists official templates there, while community templates stay on the phone app.",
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
          a: "CapCut says a free 4K export on the web may have a watermark or a lower bit rate. Its desktop instructions don’t say which plan you need for 4K.\n\nTry a short export with the settings you plan to use.",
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
          a: "On desktop, open Export and look for Captions or Caption export. Choose SRT if it’s available.\n\nCapCut says the options depend on your version and the kind of caption track you have.",
          sources: [
            [
              "CapCut’s subtitle guide",
              "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
            ],
          ],
        },
        {
          q: "How much does CapCut Pro cost?",
          a: "CapCut showed us different prices on separate visits. Its pricing page says the final price depends on your account, so sign in to check your monthly or annual total.",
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
          "Concat suits captioned shorts you make on a computer. You can correct the words beside the picture and save them as a separate subtitle file.",
        good: [
          "**Speed up speech without retiming every caption.** When we sped up a narration in Concat, its captions moved along with it.",
          "**Keep the whole shot in a vertical frame.** The guide shows how to blur the empty space behind a wide clip. If the subject is in the middle, you can fill the frame and crop the edges instead.",
        ],
        bad: [
          "**Check the last line before exporting.** Subtitles longer than the film can keep playing over a black screen after the last shot.",
          "**Plan to build your first layout yourself.** Concat’s template gallery starts empty. You can save your own project as a template, but we haven’t tried reusing one.",
          "**Check your device first.** Concat’s guide lists Android for phones and says there’s no current iPhone build.",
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
            a: "Yes, according to Concat’s guide. Download a speech model first.\n\nAfter that, the audio stays on your device while Concat transcribes it.",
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
            a: "If you have an SRT file, Concat’s guide says you can import it and pick a new style. Each line becomes a title at the time stored in the file.",
            sources: [
              [
                "Import and export SRT",
                "https://concatapp.com/guides/auto-captions",
              ],
            ],
          },
          {
            q: "Can a label follow someone across the frame?",
            a: "We found no automatic way in Concat. Set the label’s position at several points in the clip using keyframes.\n\nThe Tracking setting only spreads the letters of a title apart.",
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
          "Kdenlive suits interviews, where the color of each shot and the timing of the subtitles can both be checked in the same project. One Linux app store reviewer has made documentaries in it for seven years.",
        good: [
          "**Match color across shots.** Color wheels sit beside scopes, so the brightness and color of two shots can be compared.",
          "**Keep captions separate from the picture.** Each subtitle has its own place on the timeline, separate from the picture, so where a line starts and ends can be checked against the audio.",
        ],
        bad: [
          "**A tutorial can help you get started.** Some Linux app store reviewers found Kdenlive hard to learn at first. One said the editor became easy to use after a few tutorials.",
          "**Automatic captions take extra setup.** Kdenlive’s manual calls for Python and a speech model. Its Python instructions cover Windows and Linux.",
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
            a: "Kdenlive’s manual lists SRT import separately from speech recognition. If you already have the words and timing in an SRT file, import it and skip transcription.",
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
            a: "Kdenlive can export a timeline in OpenTimelineIO format. FilmCraft opened one short film with its cuts and media links intact.\n\nThree transitions became crossfades, the titles were empty and the color adjustments were missing, so send a reference video too.",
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
        "Shotcut is a desktop editor that **lets you start cutting without a separate import step**, according to its feature guide.",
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
          "Shotcut covers basic edits on older computers. One editor reported good results on a 2014 MacBook Pro.",
        good: [
          "**Make captions from a recording.** Shotcut’s release notes describe a speech model you can download from the Speech to Text window.",
          "**Reuse the settings you like.** Shotcut lists saved layouts and filter presets. Its Elements panel includes animated text, transitions and graphics.",
        ],
        bad: [
          "**Text, size and position live under Filters.** One Linux app store reviewer says the filters take some learning.",
          "**Check playback as you add effects.** One reviewer saw stuttering after adding text. Others reported freezes or crashes, so save your work often.",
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
            a: "Shotcut lists support for proxies, smaller copies of your clips you can edit with. One editor said they used proxies because editing 4K footage was slow.\n\nTry one of your own clips before committing to a long edit.",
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
            a: "Shotcut lists SRT, VTT, ASS and SSA. If CapCut offers SRT export for your captions, that’s the format to keep.",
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
        clipSlide(filmcraftDesktop),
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
          "If someone sends you a rough cut, FilmCraft lists several ways to bring it in. Its makers call it an alpha, so check the clips, titles and transitions before you take over an edit.",
        good: [
          "**Keep captions editable.** We corrected an imported subtitle and could still edit it after reopening the project. You can burn the words into the video or save a separate subtitle file.",
        ],
        bad: [
          "**Check any rough cut you import.** FilmCraft couldn’t find the footage in any timeline we exported from Premiere. A Kdenlive timeline did open with its clips in place, but check titles and transitions before you continue.",
          "**Bring a caption file or type the words.** FilmCraft’s documentation says automatic transcription is switched off.",
          "**Keep a copy of your titles.** We saved an edit from FilmCraft as XML and AAF. When we reopened both files there, the title was missing.",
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
            a: "Yes. We saw the corrected caption in our MP4 and MOV exports.\n\nChoose the format first. Switching formats can reset Captions to None, even though the preview still shows the words.",
            sources: [
              [
                "FilmCraft caption export results",
                "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/README.md#captions-in-filmcraft-for-mac",
              ],
            ],
          },
          {
            q: "Can I open a Premiere Pro project directly?",
            a: "FilmCraft lists direct Premiere project import as a gap. Ask for an XML export and a reference video.\n\nWe’ve only checked XML that FilmCraft itself had made.",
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
        "Keep the CapCut project, its clips and an SRT export before rebuilding an edit elsewhere.",
      columns: ["CapCut project", "Caption file (SRT)", "What to expect"],
      rows: [
        {
          app: "Concat",
          cells: [
            { status: "partial", text: "Opened our one project" },
            { status: "verified", text: "Imports and retimes" },
            "Choose Open project and select the project folder itself. Our simple project opened with its clips in order. **Effects, filters, transitions, stickers, keyframes and masks are left out**, and we found no way to send the editable timeline back to CapCut.",
          ],
        },
        {
          app: "Kdenlive",
          cells: [
            { status: "missing", text: "Can’t open the project" },
            { status: "verified", text: "SRT import documented" },
            "Kdenlive put the project file in the bin as a clip with no duration. The timeline stayed empty.",
          ],
        },
        {
          app: "Shotcut",
          cells: [
            { status: "unknown", text: "No documented import" },
            { status: "verified", text: "SRT supported" },
            "No documented way to open CapCut projects directly. Plan to rebuild an unfinished edit from source footage.",
          ],
        },
        {
          app: "FilmCraft",
          cells: [
            { status: "missing", text: "Can’t open it on the web" },
            { status: "verified", text: "Imports and saves SRT" },
            "FilmCraft rejected the project file as an unknown format. You can still bring captions over as SRT.",
          ],
        },
      ],
      caption:
        "Our 18-second edit was the only project we tested that came from CapCut. A script made the Linux example, and we never opened it in CapCut. We couldn’t find 10 published projects with their original media, so we didn’t grade this import. We didn’t test encrypted projects. We tried one MP4 with a separate caption file.",
    },
    body: "Save your subtitles separately. CapCut’s desktop guide says to choose SRT at export if it’s offered for your automatic captions.\n\nKeep any files you imported, too. **Text overlays and some imported captions can be left out.**\n\nCheck the license before reusing music from CapCut. Keep your original clips and export a reference video, so you can compare the rebuilt edit.\n\nMoving from Kdenlive to FilmCraft? FilmCraft opened one Kdenlive timeline with its cuts and media links intact.\n\nThe titles were empty and the color adjustments were missing, and three transitions became crossfades.",
    evidence: {
      label: "How to save captions from CapCut",
      href: "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
    },
  },
  credits: [works.fjords, works.tearsOfSteel, works.earth, works.macleod],
};
