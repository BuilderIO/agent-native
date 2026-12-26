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
  intro:
    "FilmCraft puts a familiar pair of monitors above the timeline and lets you edit for free. If you already cut in Premiere Pro, how much of your work can you bring with you?",
  edition:
    "FilmCraft 0.21.1 · December 2026 · Get installs the web edition, shown in the clip. The pictures show the standalone Mac app.",
  choice:
    "A free, open-source video editor for people who already know Premiere Pro",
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
      "FilmCraft’s trim tools should look familiar if you know Premiere. The web edition can’t open Premiere projects directly, and timelines exported from Premiere open with their footage offline.",
    good: [
      "**Your source and your cut stay in view.** FilmCraft has separate monitors for both, with the timeline below. The makers list familiar ripple, roll, slip and slide tools.",
      "**Keep a separate subtitle file.** FilmCraft’s web edition can import and save SRT subtitles. In the standalone Mac app, you can reopen the project and keep editing your corrections.",
      "**You can adjust the mix as you listen.** FilmCraft’s guide describes recording fader moves during playback, then editing them on the timeline.",
    ],
    bad: [
      "**A timeline export can leave you rebuilding the edit.** FilmCraft’s web edition (0.21.1) can’t open .prproj files, and the clips stayed offline in all 12 timelines we exported from Premiere. Save a reference movie while you still have access to Premiere.",
      "**Check your camera settings.** FilmCraft’s makers list camera RAW as unsupported. They say 10-bit 4:2:2 H.264 and HEVC files need a compatible Mac in this release.",
      "**The makers still call it an alpha.** Try a complete video with your own footage before taking on paid work.",
    ],
  },
  headline: "What will feel familiar from Premiere Pro?",
  body: "**Your basic cutting habits carry over.** The source clip and your edit sit side by side above the timeline, as they do in Premiere, and FilmCraft’s guide lists familiar keys such as Q and W for ripple trims.",
  result:
    "**Leave time to retry a 4K export.** FilmCraft’s web edition 0.21.1 stopped twice while we worked with 4K clips: once as we jumped along the timeline, and once at the end of an H.264 export that left no file, though both worked on another try.",
  snag: "We haven’t cut a full film by hand in FilmCraft or tested how it recovers after a crash, so start with a short project and keep copies.",
  comparison: "Features",
  tradeoff:
    "FilmCraft’s documentation covers multicam editing, nested sequences and mixing.\n\n**Bring your own captions and check your plug-ins.** The makers say version 0.21.1 can’t transcribe speech or load VST3, Audio Units or OpenFX plug-ins.",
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
            "FilmCraft’s web edition 0.21.1 doesn’t recognize Premiere projects. Its makers describe partial support in a later test build we haven’t tried.",
          ],
        },
        {
          app: "Exported timeline (OpenTimelineIO)",
          cells: [
            { status: "missing", text: "0 of 12 intact" },
            "All 12 timelines opened, but the web edition couldn’t link the footage. The timelines are our own, so they don’t count toward the grade.",
          ],
        },
        {
          app: "Subtitles (.srt)",
          cells: [
            { status: "verified", text: "Works" },
            "The web edition can import and save subtitles. In the standalone Mac app, corrections stayed editable after reopening the project.",
          ],
        },
      ],
    },
    body: "**Check where each replacement shot starts.** Replacing a missing clip with From Bin can start it at the beginning instead of at your cut, but FilmCraft’s Match Frame command gets it right once you set the position.\n\n**Save a reference movie alongside the original footage.** FilmCraft lists Final Cut Pro 7 XML, AAF and OpenTimelineIO for moving edits.\n\nBut a title disappeared when FilmCraft’s own command-line tool saved an edit as XML or AAF and reopened it.\n\nXML kept the cuts, dissolves, speed change, zoom, music level and basic color adjustments. AAF also lost the speed change, zoom and color adjustments.\n\n**Watch the transitions if you’re coming from Kdenlive.** In the one Kdenlive film we tried, FilmCraft’s command-line tool turned three unfamiliar transitions into crossfades.\n\nThe footage and music came through, but the titles were missing and Kdenlive had already left out the color adjustments.",
    evidence: {
      label: "FilmCraft’s timeline formats",
      href: "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216-L224",
    },
  },
  takeaway:
    "**Try FilmCraft for a new short video** if you know Premiere’s layout and can deliver a finished movie. Open a clip from each camera, finish the edit and watch the export with sound before you cancel anything.\n\n**Keep Premiere Pro** if clients send you editable projects, because FilmCraft’s web edition can’t open them. It’s also the safer choice if you rely on After Effects or plug-ins.",
  original: "premiere-pro",
  stories: [
    {
      kind: "story",
      id: "take-over-an-edit",
      heading: "Can you take over an edit from Premiere Pro?",
      blocks: [
        {
          text: [
            "**Not one you need to keep working on.** FilmCraft’s web edition 0.21.1 can’t open a Premiere project.",
          ],
        },
        {
          text: [
            "We exported 12 timelines from Premiere instead, and none opened correctly. The clips stayed missing even after we showed FilmCraft where to find them.",
          ],
        },
        {
          text: [
            "In this one, the clip plays on the left, but the edit can’t use it.",
          ],
        },
        {
          text: [
            "You can replace each shot by hand. That may be fine for a short video, but it’s a lot of work on a long one.",
          ],
        },
        {
          text: [
            "**Send a finished movie, not an editable project.** When FilmCraft’s command-line tool saved an edit as XML or AAF and reopened it, a title was gone.",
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
              label: "The same moment in FilmCraft’s web edition",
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
      body: "**Yes, but it needs the words from you.** Type them or import an SRT file.\n\nPremiere Pro can transcribe the interview, which saves a lot of typing on a long one. We still had to correct some words.\n\nIn the standalone FilmCraft Mac app, corrections and their timing carry over to a separate SRT file.\n\n**Check the caption setting after changing formats.** It can reset to None while the preview still shows the words.",
      images: [
        {
          label: "FilmCraft for Mac",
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
      body: "**For basic correction, yes.** The scopes sit beside the shot, as they do in Premiere, so you can watch the highlights while you adjust the picture.\n\nThe makers document separate wheels for shadows, midtones and highlights.\n\n**A look that depends on an OpenFX plug-in needs rebuilding.** FilmCraft’s makers say this release can’t load it.",
      images: [
        {
          label: "FilmCraft for Mac",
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
      body: "**Yes, but plan to check the framing yourself.** The Vertical workspace gives the picture a tall panel of its own, so you can see whether a title still fits on a phone screen.\n\nFilling a 9:16 frame with 16:9 footage crops away about two thirds of the width. FilmCraft’s makers describe Auto Reframe as approximate, so make sure your subject stays in view.",
      images: [
        {
          label: "FilmCraft for Mac",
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
      body: "**Yes, and it will look familiar from Premiere.** FilmCraft’s guide describes recording fader moves during playback, then editing them on the timeline, so you can lower the music under a voice as it plays.\n\n**Check your audio plug-ins first.** FilmCraft 0.21.1 can’t load VST3 or Audio Units, so a mix that depends on them needs rebuilding.",
      images: [
        {
          label: "FilmCraft for Mac",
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
      "FilmCraft web 0.21.1 doesn’t support Premiere project files. Its makers describe partial import in a later test build we haven’t tried.",
    multicam:
      "FilmCraft’s documentation describes multicam editing. We found the multicam controls in Premiere but didn’t cut between cameras.",
    nest: "FilmCraft’s guide describes nested sequences. In Premiere we checked the controls for nesting clips.",
    mixer:
      "FilmCraft’s guide describes recording fader moves during playback. We found the recording controls in Premiere but didn’t record a mix.",
    loudness:
      "FilmCraft lists loudness meters in its mixer. We found the meters in Premiere but didn’t measure a mix.",
    captions:
      "Premiere transcribed speech, with some corrections needed. FilmCraft 0.21.1 needs typed or imported captions. Its makers describe transcription in later test builds.",
    cutout:
      "Premiere’s Object Mask outlined a person in one frame. We didn’t check tracking. FilmCraft lacks that tool. Its web edition’s Ultra Key removed a flat green background from a drawn shape, but the soft edge narrowed and picked up a slight tint.",
    steady:
      "FilmCraft’s makers describe its stabilizer as two-dimensional. Test it on your own handheld footage before you rely on it.",
    linux:
      "FilmCraft’s makers say Windows and Linux get less testing than macOS.",
    exchange:
      "None of the 12 timelines we exported from Premiere opened correctly in FilmCraft’s web edition. It opened them but couldn’t link their clips. Premiere reopened its own OpenTimelineIO and AAF exports without their color adjustments. When FilmCraft’s command-line tool reopened its own Final Cut Pro 7 XML and AAF exports, both were missing a title.",
    srt: "Premiere and FilmCraft’s web edition can import and save SRT subtitles. The web edition also burned the words into MP4 and MOV exports with sound.",
    color:
      "We tried Premiere’s wheels and scopes. We saw the scopes in FilmCraft and checked its color wheels in the documentation.",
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
      "The two 4K interruptions were in the web edition of FilmCraft 0.21.1, on an M5 Pro MacBook with 48 GB of memory and macOS 27.2. All eight jumps along the timeline worked in a fresh session, and another H.264 export with the same settings succeeded.",
    ],
    [
      "We also checked Ultra Key in the preview and exported MOV. We edited a caption in the standalone FilmCraft 0.21.1 Mac app and checked its silent MP4 and MOV exports.",
    ],
    [
      "We built the pictured projects with FilmCraft’s command-line tool and opened them in the Mac app. We used that tool to enlarge and reposition the aurora footage.",
    ],
    [
      "The tool also opened one short film exported from Kdenlive as OpenTimelineIO and treated three unrecognized transitions as crossfades. Separately, we used it to export one FilmCraft edit as Final Cut Pro 7 XML and AAF and reopen both files.",
    ],
    [
      "We checked the other FilmCraft features in its workspaces and versioned documentation.",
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
      "Yes. FilmCraft is open source and has no subscription.\n\nAdobe’s US individual Premiere plan costs $22.99 a month with a yearly commitment, billed monthly.",
      "Adobe’s Premiere plans",
      "https://www.adobe.com/products/premiere/plans.html",
    ],
    [
      "Can I keep my Premiere shortcuts?",
      "FilmCraft’s guide lists familiar keys such as Q and W for ripple trims. Its shortcut editor lets you change assignments and check for conflicts.",
      "FilmCraft’s editing controls",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L91-L94",
    ],
    [
      "Can I recover an edit after a crash?",
      "FilmCraft’s makers say it keeps automatic saves and a journal of recent changes. We haven’t forced a crash to check recovery.\n\nKeep a separate copy of important projects.",
      "FilmCraft’s saving and recovery notes",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md",
    ],
    [
      "Will my camera footage open on Windows or Linux?",
      "Check your recording settings. The makers say 10-bit 4:2:2 H.264 and HEVC require a compatible Mac in version 0.21.1.\n\nTry a clip from each camera before committing to the edit.",
      "FilmCraft’s camera format limits",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L68-L78",
    ],
    [
      "Can I bring a Final Cut Pro timeline into FilmCraft?",
      "We opened 11 published FCPXML files in FilmCraft’s web edition. None kept the titles on the main timeline.\n\nApple lists FCPXML 1.13 through 1.15 for export. FilmCraft 0.21.1 lists 1.9 through 1.11.\n\nKeep your library and original footage.",
      "FilmCraft’s timeline formats",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216-L224",
    ],
  ],
};
