import { clipSlide, filmcraftColorClip } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const img = "/store-preview/guides/filmcraft";
const shared = "/store-preview/guides/premiere-pro";

export const filmcraft: AppGuide = {
  id: "filmcraft",
  name: "FilmCraft",
  path: "/apps/reviews/filmcraft/",
  title: "FilmCraft review: Can a free editor replace Premiere Pro in 2027?",
  description:
    "FilmCraft is a free video editor with a Premiere-style timeline. See how it handles existing edits, SRT captions and 4K exports.",
  edition:
    "FilmCraft 0.21.1 · December 2026 · Get installs the web edition, shown in the clip. The pictures show the standalone Mac app.",
  choice: "A free, open-source Adobe Premiere Pro alternative",
  reason:
    "FilmCraft gives you separate views of your footage and your edit. Moving a timeline from Premiere can leave you reconnecting shots by hand.",
  window: {
    src: `${shared}/main-filmcraft.webp`,
    width: 3200,
    height: 2000,
    alt: "FilmCraft’s editing workspace with the Arctic Norway travel film on the timeline",
  },
  originalLead: `${shared}/main-premiere-pro.webp`,
  slides: [
    {
      src: `${shared}/main-filmcraft.webp`,
      alt: "FilmCraft with a clip’s motion settings beside the Arctic Norway travel film, above its footage and timeline",
      credit: works.fjords,
      width: 3200,
      height: 2000,
    },
    clipSlide(filmcraftColorClip),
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
  ],
  verdict: {
    intro:
      "Halfway through an edit is a bad time to find out that your clips have gone missing. **What happens to the projects you’ve already started** when you open them in FilmCraft, and will it read what your camera records?",
    good: [
      "**Your source and your cut stay in view.** They sit side by side above the timeline, and the ripple, roll, slip and slide tools are there too.",
      "**Your captions stay editable.** You can import an SRT file, correct the words and save them as a separate file again.",
      "**You can adjust the mix as you listen.** Ride a fader while the video plays, then fix the moves on the timeline. We haven’t recorded a mix this way ourselves.",
    ],
    bad: [
      "**Moving an edit from Premiere can mean rebuilding it.** FilmCraft can’t open Premiere projects, and every timeline we exported from Premiere lost the link to its clips. Save a reference movie while you still have Premiere.",
      "**Some camera files won’t open.** FilmCraft doesn’t support camera RAW, and 10-bit 4:2:2 H.264 and HEVC files need a compatible Mac.",
      "**The makers still call it an alpha.** Try a complete video with your own footage before taking on paid work.",
    ],
  },
  headline: "What will feel familiar from Premiere Pro?",
  body: "**Your basic cutting habits carry over.** The source clip and your edit sit side by side above the timeline, as they do in Premiere, and the keys you use to trim, such as Q and W, are the same. A clip’s effect settings open in a tab beside its source, as pictured here.\n\n**You won’t wait long to find a shot.** In the Mac app you barely wait for the picture as you jump around an HD edit. We haven’t timed the web edition Get installs.",
  result:
    "**Leave time to retry a 4K export.** FilmCraft can stop while you work with 4K clips, and one of our exports ended without leaving a file. Trying again worked for us, but don’t start your only export just before a deadline.",
  snag: "**Start with a short project and keep copies.** We haven’t cut a full film by hand in FilmCraft or tested how it recovers after a crash.",
  comparison: "Features",
  tradeoff:
    "**Most of the everyday editing list is here**, including multicam, nested sequences and a mixer.\n\n**Bring your own captions and check your plug-ins.** FilmCraft can’t transcribe speech or load VST3, Audio Units or OpenFX plug-ins.",
  compatibility: {
    heading: "Can I bring my Premiere Pro projects with me?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Keep the Premiere project and its footage until you’ve checked each cut against a reference movie.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Premiere project (.prproj)",
          cells: [
            { status: "missing", text: "Not supported" },
            "FilmCraft can’t open them. A later test build has partial support, which we haven’t tried.",
          ],
        },
        {
          app: "Exported timeline (OpenTimelineIO)",
          cells: [
            { status: "missing", text: "0 of 12 intact" },
            "The cuts arrive, but **every shot was missing** in ours. Plan to replace them by hand.",
          ],
        },
        {
          app: "Subtitles (.srt)",
          cells: [
            { status: "verified", text: "Works" },
            "You can import, correct and save them. Corrections stay editable after you reopen the project.",
          ],
        },
      ],
    },
    body: "**Check where each replacement shot starts.** FilmCraft’s From Bin command can start a clip at its beginning instead of at your cut. Match Frame gets it right once you set the position.\n\n**Save a reference movie alongside the original footage.** Titles can vanish when FilmCraft saves an edit as Final Cut Pro 7 XML or AAF. Choose XML if you can, because AAF can also drop speed changes, zooms and color.\n\n**Check titles, transitions and color if you’re coming from Kdenlive.** The footage and music can arrive without their titles or color, and some transitions can turn into crossfades.",
    evidence: {
      label: "FilmCraft’s timeline formats",
      href: "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216-L224",
    },
  },
  takeaway:
    "**Try FilmCraft for a new short video** if you know Premiere’s layout and can deliver a finished movie. Open a clip from each camera, finish the edit and watch the export with sound before you cancel anything.\n\n**Keep Premiere Pro** if clients send you editable projects, because FilmCraft can’t open them. It’s also the safer choice if you rely on After Effects or plug-ins.",
  original: "premiere-pro",
  stories: [
    {
      kind: "story",
      id: "take-over-an-edit",
      heading: "Can you take over an edit from Premiere Pro?",
      blocks: [
        {
          text: [
            "**Not one you need to keep working on.** FilmCraft can’t open a Premiere project, and none of the timelines we exported from Premiere opened correctly.",
          ],
        },
        {
          text: [
            "You get the cuts without the pictures, and showing FilmCraft where to find the footage didn’t bring ours back. In this one, the clip plays on the left, but the edit can’t use it.",
          ],
        },
        {
          text: [
            "**You can replace each shot by hand.** That may be fine for a short video, but it’s a lot of work on a long one.",
          ],
        },
        {
          text: [
            "**Send a finished movie, not an editable project.** Titles can vanish when FilmCraft saves an edit in ",
            {
              text: "the formats other editors can open",
              href: "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216-L224",
            },
            ".",
          ],
        },
        {
          images: [
            {
              label: "Exported from Premiere Pro",
              src: "/store-preview/guides/filmcraft/handoff-premiere-pro.webp",
              alt: "A shadow puppet scene with a sun, a tree and a house, exported from Premiere Pro",
              width: 1280,
              height: 720,
            },
            {
              label: "The same moment in FilmCraft",
              src: "/store-preview/guides/filmcraft/handoff-filmcraft.webp",
              alt: "The same edit in FilmCraft with its clips laid out on the timeline and Media not found where the picture should be",
              width: 1440,
              height: 960,
            },
          ],
        },
      ],
      credit: [...creditParts([works.lemomo])],
    },
    {
      kind: "images",
      id: "captions",
      heading: "Can FilmCraft caption an interview?",
      body: "**Yes, but it needs the words from you.** Type them or import an SRT file, and you can save your corrections and their timing as a new one.\n\nPremiere Pro can transcribe the interview, which saves a lot of typing on a long one. Allow time to correct some words.\n\n**Check the caption setting after changing formats.** It can reset to None while the preview still shows the words.",
      images: [
        {
          label: "FilmCraft",
          src: `${shared}/captions-filmcraft.webp`,
          alt: "FilmCraft showing subtitles beside a scene from Tears of Steel and on the timeline",
        },
        {
          label: "Premiere Pro",
          src: `${shared}/captions-premiere-pro.webp`,
          alt: "Premiere Pro showing the same subtitled scene from Tears of Steel",
        },
      ],
      credit: [...creditParts([works.tearsOfSteel])],
    },
    {
      kind: "images",
      id: "color",
      heading: "Can FilmCraft grade a shot without plug-ins?",
      body: "**For basic correction, yes.** The scopes sit beside the shot, as they do in Premiere, so you can watch the highlights while you adjust the picture.\n\nThere are separate wheels for shadows, midtones and highlights, though we’ve only looked at the scopes.\n\n**A look that depends on an OpenFX plug-in needs rebuilding**, because FilmCraft can’t load one.",
      images: [
        {
          label: "FilmCraft",
          src: `${shared}/color-filmcraft.webp`,
          alt: "FilmCraft’s scopes beside a shot of a frozen waterfall",
        },
        {
          label: "Premiere Pro",
          src: `${shared}/color-premiere-pro.webp`,
          alt: "Premiere Pro’s color controls and scopes beside the same frozen waterfall",
        },
      ],
      credit: [...creditParts([works.fjords])],
    },
    {
      kind: "images",
      id: "vertical",
      heading: "Can FilmCraft make vertical videos for TikTok and Reels?",
      body: "**Yes, but plan to check the framing yourself.** The Vertical workspace gives the picture a tall panel of its own, so you can see whether a title still fits on a phone screen.\n\nFilling a 9:16 frame with 16:9 footage crops away about two thirds of the width. Auto Reframe only follows your subject approximately, so watch the whole video before you post it.",
      images: [
        {
          label: "FilmCraft",
          src: `${img}/vertical-filmcraft.webp`,
          alt: "A vertical aurora video in FilmCraft with a three-line title",
        },
      ],
      credit: [...creditParts([works.earth])],
    },
    {
      kind: "images",
      id: "audio",
      heading: "Does FilmCraft have a proper sound mixer?",
      body: "**Yes, and it will look familiar from Premiere.** You can lower the music under a voice as it plays, then fix the fader moves on the timeline. We haven’t recorded a mix ourselves.\n\n**Check your audio plug-ins first.** FilmCraft can’t load VST3 or Audio Units, so a mix that depends on them needs rebuilding.",
      images: [
        {
          label: "FilmCraft",
          src: `${shared}/audio-filmcraft.webp`,
          alt: "FilmCraft with its audio mixer open",
        },
        {
          label: "Premiere Pro",
          src: `${shared}/audio-premiere-pro.webp`,
          alt: "Premiere Pro with its audio mixer open",
        },
      ],
      credit: [...creditParts([works.fjords, works.macleod])],
    },
  ],
  studies: {},
  notes: {
    prproj:
      "FilmCraft can’t open Premiere project files. A later test build has partial import, which we haven’t tried.",
    multicam:
      "Both apps have multicam controls. We haven’t cut between cameras in either one.",
    nest: "Both let you use one sequence as a clip in another. We haven’t built a nested edit in either app.",
    mixer:
      "Both can record fader moves during playback. We haven’t recorded a mix in either app.",
    loudness:
      "Both have loudness meters. We haven’t measured a mix in either app.",
    captions:
      "Premiere transcribed speech, with some corrections needed. FilmCraft needs typed or imported captions. Transcription is only in later test builds.",
    cutout:
      "Premiere’s Object Mask outlined a person in one frame. We didn’t check tracking. FilmCraft lacks that tool. Its Ultra Key removed a flat green background from a drawn shape, but the soft edge narrowed and picked up a slight tint.",
    steady:
      "FilmCraft’s stabilizer only corrects in two dimensions. Test it on your own handheld footage before you rely on it.",
    linux: "FilmCraft gets less testing on Windows and Linux than on the Mac.",
    exchange:
      "None of the 12 timelines we exported from Premiere opened correctly in FilmCraft, which couldn’t link their clips. Premiere reopened its own OpenTimelineIO and AAF exports without their color adjustments. When FilmCraft reopened its own Final Cut Pro 7 XML and AAF exports, both were missing a title.",
    srt: "Premiere and FilmCraft can import and save SRT subtitles. FilmCraft also burned the words into MP4 and MOV exports with sound.",
    color:
      "Both have wheels and scopes. We haven’t graded a shot with FilmCraft’s wheels.",
  },
  method: [
    [
      "For Compatibility, we checked the formats FilmCraft web 0.21.1 accepts and tried three public Premiere projects on macOS 26.6.2. The importer doesn’t support .prproj files.",
    ],
    [
      "All three gave a format error before any clips appeared. The separate OpenTimelineIO results below don’t affect it.",
    ],
    [
      "Get installs FilmCraft 0.21.1’s web edition. We ran it in Chrome on a Mac outside the desktop app.",
    ],
    [
      "We planned 20 different timelines using public video clips and built them with a script. In an order we’d set beforehand, we exported timelines from Premiere Pro and tested the first 12 in FilmCraft.",
    ],
    [
      "They aren’t projects downloaded from other people. None of the 12 opened correctly in FilmCraft’s web edition: the timelines opened but their clips stayed missing, even after we used FilmCraft’s Locate command to find them.",
    ],
    [
      "You can replace a missing shot by hand, one at a time. FilmCraft has two commands for that, and From Bin started the third shot of one project at the clip’s start instead of 16 seconds, while Match Frame got all four shots right after we set each position in the app.",
    ],
    [
      "We gave FilmCraft half a point for timeline exchange. In our scripted check on a Mac, we imported an eight-second OpenTimelineIO file we made ourselves.",
    ],
    [
      "FilmCraft kept the cut at four seconds but couldn’t link the two clips, even when we loaded them first. We didn’t test a round trip to Premiere in this check.",
    ],
    [
      "That half point, instead of a full point, dropped FilmCraft’s Features grade here from B to C.",
    ],
    [
      "FilmCraft can import SRT captions and save them as a separate SRT file. In the web edition, the exported MP4 and MOV kept both the captions and the sound.",
    ],
    [
      "FilmCraft stopped twice with 4K clips, once as we jumped along the timeline and once at the end of an H.264 export that left no file. Both were in the web edition of FilmCraft 0.21.1, on an M5 Pro MacBook with 48 GB of memory and macOS 27.2. All eight jumps along the timeline worked in a fresh session, and another H.264 export with the same settings succeeded.",
    ],
    [
      "We also checked Ultra Key in the preview and exported MOV. We edited a caption in the standalone FilmCraft 0.21.1 Mac app, reopened the project, saved the corrections as an SRT file and checked its silent MP4 and MOV exports.",
    ],
    [
      "We built the pictured projects with FilmCraft’s command-line tool and opened them in the Mac app. We used that tool to enlarge and reposition the aurora footage.",
    ],
    [
      "The tool also opened one short film exported from Kdenlive as OpenTimelineIO and treated three unrecognized transitions as crossfades. The footage and music came through, the titles were missing, and Kdenlive had left the color adjustments out of the file.",
    ],
    [
      "Separately, we used it to export one FilmCraft edit as Final Cut Pro 7 XML and AAF and reopen both files. The title was missing from both. XML kept the cuts, dissolves, speed change, zoom, music level and basic color adjustments, while AAF also lost the speed change, zoom and color adjustments.",
    ],
    [
      "In the Mac app, jumping to another moment in an HD edit took under a tenth of a second.",
    ],
    [
      "We opened 11 published FCPXML files in the web edition. Apple lists FCPXML 1.13 through 1.15 for export, and FilmCraft 0.21.1 lists 1.9 through 1.11.",
    ],
    [
      "We checked the other FilmCraft features in its workspaces and its 0.21.1 documentation, including its limits on captions, plug-ins and camera formats.",
    ],
    [
      "In Premiere Pro 27.0.1 we tried captions, SRT files, color controls, keyframes, a mask on one frame and timeline import. We checked its other controls in menus and documentation.",
    ],
    [
      "Premiere Pro is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
  ],
  questions: [
    [
      "Is FilmCraft free?",
      "**Yes.** FilmCraft is open source and has no subscription.\n\nAdobe’s US individual Premiere plan costs $22.99 a month with a yearly commitment, billed monthly.",
      "Adobe’s Premiere plans",
      "https://www.adobe.com/products/premiere/plans.html",
    ],
    [
      "Can I keep my Premiere shortcuts?",
      "**The common ones, yes.** Q and W do ripple trims, as in Premiere. You can change any key, and FilmCraft shows you when two clash.",
      "FilmCraft’s editing controls",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L91-L94",
    ],
    [
      "Can I recover an edit after a crash?",
      "**It’s built to.** FilmCraft saves automatically and keeps a journal of recent changes, but we haven’t forced a crash to check.\n\nKeep a separate copy of important projects.",
      "FilmCraft’s saving and recovery notes",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md",
    ],
    [
      "Will my camera footage open on Windows or Linux?",
      "**Not if it’s 10-bit 4:2:2 H.264 or HEVC.** Those files need a compatible Mac.\n\nTry a clip from each camera before committing to the edit.",
      "FilmCraft’s camera format limits",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L68-L78",
    ],
    [
      "Can I bring a Final Cut Pro timeline into FilmCraft?",
      "**Not with everything in place.** None of the published files we tried kept the titles on the main timeline.\n\nFilmCraft also lists older FCPXML versions than the ones Apple lists for export, so keep your library and original footage.",
      "FilmCraft’s timeline formats",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216-L224",
    ],
  ],
};
