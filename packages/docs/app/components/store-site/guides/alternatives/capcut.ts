import { clipSlide, filmcraftDesktop } from "../clips";
import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const capcutAlternatives: AlternativesGuide = {
  slug: "capcut",
  lead: "CapCut lets you try Pro effects for free, but its help page says even one can hold up an export. Can **Concat**, **Kdenlive**, **Shotcut** or **FilmCraft** take over your next short, captions and all?",
  overview:
    "Concat has the most CapCut-like desktop layout, with automatic captions you can correct and save as a separate file. **Kdenlive** puts subtitles on their own track, and **Shotcut** offers smaller working copies of your clips for slower laptops, according to its guide. **FilmCraft** looks more like Premiere Pro and needs captions supplied by you. Concat can open an unencrypted CapCut project, but it leaves out much of the edit.",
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
        "If you start videos on your phone and finish them on a computer, check which templates and caption tools CapCut offers on each.",
      good: [
        "**Start with a template on your phone.** CapCut’s guide says you can replace the photos and clips in an existing design with your own.",
        "**Add captions on any of the three platforms.** CapCut documents automatic captions on phones, computers and the web. Desktop and web users can also import a subtitle file.",
      ],
      bad: [
        "**A single Pro effect can hold up an export.** CapCut says you can try paid tools while editing. Remove or replace them before exporting for free, or upgrade. Some automatic caption options also require Pro.",
        "**The desktop gallery is smaller.** CapCut lists official templates there, while community templates stay on the phone app.",
      ],
      quotes: [
        {
          kind: "good",
          text: "IMO it has the best UI of any video editing software I've used",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=44708451",
        },
        {
          kind: "good",
          text: "blown away by the top quality tool you get for free",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45765152",
        },
        {
          kind: "bad",
          text: "CapCut's web site sucks, and their desktop app is missing a bunch of features the mobile app has",
          source: "Hacker News, 2025",
          url: "https://news.ycombinator.com/item?id=45754836",
        },
      ],
      questions: [
        {
          q: "Will a free 4K export have a watermark?",
          a: "CapCut says a free 4K export on the web may have a watermark or a lower bit rate. Its desktop instructions don’t say which plan you need for 4K. Try a short export with the settings you plan to use.",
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
          a: "On desktop, open Export and look for Captions or Caption export. Choose SRT if it’s available. CapCut says the options depend on your version and the kind of caption track you have.",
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
        "Concat is a free editor for Windows, Mac, Linux and Android with automatic captions that run on your device.",
      slides: [
        {
          src: "/store-preview/guides/capcut/main-concat.webp",
          alt: "Concat open with the Arctic Norway travel film",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/capcut/color-concat.webp",
          alt: "Concat with its color tools beside a frozen waterfall",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/capcut/captions-concat.webp",
          alt: "Concat with captions on a scene from Tears of Steel",
          credit: {
            text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
            href: "https://mango.blender.org/",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/capcut/vertical-concat.webp",
          alt: "Concat with a vertical film of Earth from orbit",
          credit: {
            text: "Footage by ESA, CC BY-SA 3.0 IGO",
            href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
            license: "https://creativecommons.org/licenses/by-sa/3.0/igo/",
          },
        },
      ],
      review: {
        intro:
          "For a voiceover-first edit, Concat lets you correct caption words beside the picture and save them as a separate subtitle file.",
        good: [
          "**Speed up speech without retiming every caption.** In our Linux test, Concat’s Hero speed curve moved the captions along with the narration.",
          "**Keep the whole shot in a vertical frame.** The guide shows how to blur the empty space behind a wide clip. If the subject is in the middle, you can fill the frame and crop the edges instead.",
        ],
        bad: [
          "**Check the last line before exporting.** Subtitles longer than the film can keep playing over a black screen after the last shot.",
          "**Plan to build your first layout yourself.** On a Mac, Concat showed an empty template gallery. You can save your own project as a template, but we haven’t tried reusing one.",
          "**Check your device first.** Concat’s guide lists Android for phones and says there’s no current iPhone build.",
        ],
        quotes: [
          {
            kind: "good",
            text: "super fast, lightweight, and runs smoothly even on older hardware",
            source: "GitHub",
            url: "https://github.com/jub0t/Concat/issues/1016",
          },
        ],
        questions: [
          {
            q: "Can I make captions offline?",
            a: "Yes, according to Concat’s guide. Download a speech model first. After that, the audio stays on your device while Concat transcribes it.",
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
            a: "We found no automatic way in Concat. Set the label’s position at several points in the clip using keyframes. The Tracking setting only spreads the letters of a title apart.",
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
        "Kdenlive is a desktop editor from KDE with a dedicated subtitle track and a workspace for color correction.",
      slides: [
        {
          src: "/store-preview/guides/capcut/main-kdenlive.webp",
          alt: "Kdenlive open with the Arctic Norway travel film",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/capcut/color-kdenlive.webp",
          alt: "Kdenlive with its color tools beside a frozen waterfall",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/capcut/captions-kdenlive.webp",
          alt: "Kdenlive with captions on a scene from Tears of Steel",
          credit: {
            text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
            href: "https://mango.blender.org/",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/capcut/vertical-kdenlive.webp",
          alt: "Kdenlive with a vertical film of Earth from orbit",
          credit: {
            text: "Footage by ESA, CC BY-SA 3.0 IGO",
            href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
            license: "https://creativecommons.org/licenses/by-sa/3.0/igo/",
          },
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
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=47815642",
          },
          {
            kind: "bad",
            text: "even adding the most basic effects will cause a slideshow when scrubbing and during normal playback in the preview window.",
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
            a: "Kdenlive can export a timeline in OpenTimelineIO format. FilmCraft’s command-line tool opened one short film with its cuts and media links intact. Three transitions became crossfades, the titles were empty and the color adjustments were missing, so send a reference video too.",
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
        "Shotcut is a desktop editor that lets you start cutting without a separate import step, according to its feature guide.",
      slides: [
        {
          src: "/store-preview/guides/capcut/main-shotcut.webp",
          alt: "Shotcut open with the Arctic Norway travel film",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/capcut/color-shotcut.webp",
          alt: "Shotcut with its color tools beside a frozen waterfall",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/capcut/captions-shotcut.webp",
          alt: "Shotcut with captions on a scene from Tears of Steel",
          credit: {
            text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
            href: "https://mango.blender.org/",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/capcut/vertical-shotcut.webp",
          alt: "Shotcut with a vertical film of Earth from orbit",
          credit: {
            text: "Footage by ESA, CC BY-SA 3.0 IGO",
            href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
            license: "https://creativecommons.org/licenses/by-sa/3.0/igo/",
          },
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
            source: "Hacker News, 2022",
            url: "https://news.ycombinator.com/item?id=31684394",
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
            q: "Can I edit 4K clips on an older laptop?",
            a: "Shotcut lists support for proxies, smaller copies of your clips you can edit with. One editor said they used proxies because editing 4K footage was slow. Try one of your own clips before committing to a long edit.",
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
        "FilmCraft uses panels much like Premiere Pro’s. Get installs the web edition. The clip and pictures here show FilmCraft 0.21.1 for Mac.",
      slides: [
        clipSlide(filmcraftDesktop),
        {
          src: "/store-preview/guides/capcut/color-filmcraft.webp",
          alt: "FilmCraft with its color tools beside a frozen waterfall",
          caption: "FilmCraft for Mac.",
          credit: {
            text: "Footage by anotherview, CC BY 3.0",
            href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/capcut/captions-filmcraft.webp",
          alt: "FilmCraft with captions on a scene from Tears of Steel",
          caption: "FilmCraft for Mac.",
          credit: {
            text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
            href: "https://mango.blender.org/",
            license: "https://creativecommons.org/licenses/by/3.0/",
          },
        },
        {
          src: "/store-preview/guides/capcut/vertical-filmcraft.webp",
          alt: "FilmCraft with a vertical film of Earth from orbit",
          caption: "FilmCraft for Mac.",
          credit: {
            text: "Footage by ESA, CC BY-SA 3.0 IGO",
            href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
            license: "https://creativecommons.org/licenses/by-sa/3.0/igo/",
          },
        },
      ],
      review: {
        intro:
          "If someone sends you a rough cut, FilmCraft lists several ways to bring it in. Its makers call it an alpha, so check the clips, titles and transitions before you take over an edit.",
        good: [
          "**Keep captions editable.** In FilmCraft’s Mac app, we corrected an imported subtitle and could still edit it after reopening the project. You can burn the words into the video or save a separate subtitle file.",
        ],
        bad: [
          "**Check any rough cut you import.** FilmCraft’s makers call it an alpha. Check the clips, titles and transitions before you continue editing. **Don’t count on a rough cut from another editor.** Premiere timelines opened in FilmCraft’s web edition without their clip links: none of the 12 exported timelines opened correctly there. FilmCraft’s command-line tool did open a Kdenlive timeline with its media links intact.",
          "**Bring a caption file or type the words.** FilmCraft’s documentation says automatic transcription is disabled in version 0.21.1.",
          "**Keep a copy of your titles.** We saved an edit as XML and AAF with FilmCraft’s command-line tool. When we reopened both files there, the title was missing.",
        ],
        quotes: [
          {
            kind: "good",
            text: "I've been using filmcraft for video editing and I've had no issues.",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50421733",
          },
          {
            kind: "bad",
            text: "I'm still using Davinci Resolve Studio as Filmcraft isn't as far along as Photocraft",
            source: "Hacker News, 2026",
            url: "https://news.ycombinator.com/item?id=50234179",
          },
          {
            kind: "bad",
            text: "But try as I might, I could not make FilmCraft relink the media, despite a very familiar-looking Relink dialog box.",
            source: "ProVideo Coalition",
            url: "https://www.provideocoalition.com/i-tried-the-artcraft-video-editor-filmcraft/",
          },
        ],
        questions: [
          {
            q: "Can I burn subtitles into a video?",
            a: "In FilmCraft’s Mac app, yes. We saw the corrected caption in our silent MP4 and MOV exports. Choose the format first. Switching formats reset Captions to None, even though the preview still showed the words.",
            sources: [
              [
                "FilmCraft caption export results",
                "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/README.md#captions-in-filmcraft-for-mac",
              ],
            ],
          },
          {
            q: "Can I open a Premiere Pro project directly?",
            a: "FilmCraft 0.21.1 lists direct Premiere project import as a gap. Ask for an XML export and a reference video. We’ve only checked XML that FilmCraft itself had made.",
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
            { status: "partial", text: "Opens some projects" },
            { status: "verified", text: "Imports and retimes" },
            "Choose Open project and select the project folder itself. On a Mac, a CapCut 10.0.0 project opened with its three clips in order. In a separate Linux test with a project made by a script, an edited title survived reopening. Effects, filters, transitions, stickers, keyframes and masks are left out, and we found no way to send the editable timeline back to CapCut.",
          ],
        },
        {
          app: "Kdenlive",
          cells: [
            { status: "unknown", text: "No documented import" },
            { status: "verified", text: "SRT import documented" },
            "No documented way to open CapCut projects directly. Kdenlive can export a timeline as OpenTimelineIO for moving edits onward.",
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
            { status: "unknown", text: "No documented import in 0.21.1" },
            { status: "verified", text: "Imports and saves SRT" },
            "Captions must be supplied: speech recognition is disabled in 0.21.1. Corrections stayed editable after reopening in the Mac app in our test.",
          ],
        },
      ],
      caption:
        "We opened one project from CapCut 10.0.0 on a Mac. The Linux project was unencrypted, made outside CapCut and never opened there. We haven’t tried encrypted projects. We tried one MP4 from Concat in CapCut with captions supplied separately, too little to give a grade.",
    },
    body: "**Save your subtitles separately.** CapCut’s desktop guide says to choose SRT at export if it’s offered for your automatic captions. Keep any files you imported, too. Text overlays and some imported captions can be left out.\n\n**Check the license before reusing music from CapCut.** Keep your original clips and export a reference video, so you can compare the rebuilt edit.\n\n**Moving from Kdenlive to FilmCraft?** FilmCraft’s command-line tool opened one Kdenlive timeline with its cuts and media links intact. The titles were empty and the color adjustments were missing, and three transitions became crossfades.",
    evidence: {
      label: "How to save captions from CapCut",
      href: "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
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
    {
      text: "FilmCraft clip and pictures: FilmCraft for Mac.",
    },
  ],
};
