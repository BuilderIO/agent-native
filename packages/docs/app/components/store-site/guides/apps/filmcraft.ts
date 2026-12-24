import type { AppGuide, Inline } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const img = "/store-preview/guides/filmcraft";
const shared = "/store-preview/guides/premiere-pro";
const norway: Inline[] = [
  "Footage: ",
  {
    text: "Aerial imagery of fjords and rivers in Arctic Norway",
    href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
  },
  " by anotherview, CC BY 3.0.",
];
const tears: Inline[] = [
  "Footage: ",
  { text: "Tears of Steel", href: "https://mango.blender.org/" },
  ", (CC) Blender Foundation, CC BY 3.0.",
];
const orbit: Inline[] = [
  "Footage: ",
  {
    text: "Alexander Gerst's Earth timelapses",
    href: "https://commons.wikimedia.org/wiki/File:Alexander_Gerst%E2%80%99s_Earth_timelapses_(2017_reissue).webm",
  },
  ", European Space Agency, CC BY-SA 3.0 IGO.",
];

export const filmcraft: AppGuide = {
  id: "filmcraft",
  name: "FilmCraft",
  path: "/apps/reviews/filmcraft/",
  title: "FilmCraft review: Can a free editor replace Premiere Pro in 2027?",
  description:
    "FilmCraft suits Premiere editors making short videos from their own footage. Keep Premiere Pro if clients need editable projects or you use After Effects.",
  intro:
    "FilmCraft puts a familiar pair of monitors above the timeline and lets you edit for free. If you already cut in Premiere Pro, how much of your work can you bring with you?",
  edition:
    "FilmCraft 0.21.1 · December 2026 · Get installs the web edition, shown in the clip. The pictures show the standalone Mac app.",
  choice:
    "A free, open-source video editor for people who already know Premiere Pro",
  reason:
    "FilmCraft’s familiar layout makes it a good candidate for a new short video. Check your camera files and a finished export before you take on a deadline.",
  window: {
    src: `${shared}/main-filmcraft.webp`,
    width: 3200,
    height: 2000,
    alt: "FilmCraft’s editing workspace with the Arctic Norway travel film on the timeline",
  },
  originalLead: `${shared}/main-premiere-pro.webp`,
  slides: [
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
      caption: "FilmCraft for Mac. The film’s own subtitles on the timeline.",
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
      caption: "FilmCraft for Mac. The mixer and the sound on the timeline.",
      credit: {
        text: "Footage by anotherview, CC BY 3.0. Music from Frost Waltz by Kevin MacLeod, CC BY 4.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
      width: 3200,
      height: 2000,
    },
  ],
  verdict: {
    intro:
      "FilmCraft is a good fit for a short video you start and finish yourself. **Keep Premiere Pro if a client needs the project back.** Even a simple title can go missing when you move an edit between formats.",
    good: [
      "**Your source and your cut stay in view.** FilmCraft has separate monitors for both, with the timeline below. The makers list familiar ripple, roll, slip and slide tools.",
      "**Keep a separate subtitle file.** A script imported two captions into FilmCraft 0.21.1’s web edition and saved both in a new SRT file. In the standalone Mac app, our correction stayed editable after we reopened the project.",
      "**You can adjust the mix as you listen.** FilmCraft’s guide describes recording fader moves during playback, then editing them on the timeline.",
    ],
    bad: [
      "**A Premiere project needs preparation.** We found no documented way to open a .prproj file in FilmCraft 0.21.1. Export a sequence while you still have access to Premiere, and keep a reference movie for checking the result.",
      "**Check your camera settings.** FilmCraft’s makers list camera RAW as unsupported. They say 10-bit 4:2:2 H.264 and HEVC files need a compatible Mac in this release.",
      "**The makers still call it an alpha.** Try a complete video with your own footage before taking on paid work.",
    ],
  },
  headline: "What will feel familiar from Premiere Pro?",
  body: "**The project bin, source monitor and program monitor are where a Premiere editor would look for them.** Switch to Color and the scopes sit beside the shot. For a phone video, the Vertical workspace gives the tall picture more room.",
  result:
    "In FilmCraft 0.21.1’s web edition, a script burned two captions into a ten-second clip. Both the MP4 and the MOV showed the words and played both test tones.\n\nFilmCraft’s web edition stopped twice in our tests while we worked with 4K video: once while we jumped along the timeline, and once at the very end of an export, which left no file. Other tries with the same settings worked. That was version 0.21.1.",
  snag: "We haven’t cut a full film by hand in FilmCraft or tested how it recovers after a crash, so start with a short project and keep copies.",
  comparison: "Features",
  tradeoff:
    "FilmCraft’s documentation covers multicam editing, nested sequences and mixing. **Bring your own captions and check your plug-ins.** The makers say version 0.21.1 can’t transcribe speech or load VST3, Audio Units or OpenFX plug-ins.",
  compatibility: {
    heading: "Can I bring my Premiere Pro projects with me?",
    body: "**Keep Premiere available until you’ve checked the new edit.** FilmCraft 0.21.1 lists Final Cut Pro 7 XML, AAF and OpenTimelineIO for moving a sequence. Save the original project, its media and a reference movie so you can check the new timeline cut by cut. None of the 12 timelines we exported from Premiere opened correctly in FilmCraft’s web edition. It opened them but couldn’t link their clips. You can replace a missing shot by hand, one at a time. FilmCraft has two commands for that, and one of them started a shot at the wrong point in the clip. The makers describe partial project import in later test builds, which we haven’t tried.\n\n**Keep a copy of your titles.** We used FilmCraft’s command-line tool to export and reopen one of its own edits. Final Cut Pro 7 XML kept the cuts, dissolves, speed change, zoom, music level and basic color adjustments but dropped the title. AAF also dropped the speed change, zoom and color adjustments.\n\n**Check transitions against a reference movie.** When FilmCraft’s command-line tool opened a short film from Kdenlive, it turned three unfamiliar transitions into crossfades. The footage and music came through, but the titles were missing, and Kdenlive had already left out the color adjustments.",
    evidence: {
      label: "FilmCraft’s timeline formats",
      href: "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216-L224",
    },
  },
  takeaway:
    "**Try FilmCraft for a new short video** if you know Premiere’s layout and can deliver a finished movie. Open a clip from each camera, finish the edit and watch the export with sound before you cancel anything. **Keep Premiere Pro** if clients send editable projects back and forth or you rely on After Effects or plug-ins.",
  original: "premiere-pro",
  stories: [
    {
      kind: "images",
      id: "captions",
      heading: "Can FilmCraft caption an interview?",
      body: "**You supply the words.** Premiere Pro transcribed speech in our test. In FilmCraft 0.21.1, type the text or import an SRT file. The pictures show the film’s own subtitles. In the standalone FilmCraft Mac app, the separate SRT kept our corrected words and their timing. **Choose the format first, then set Captions.** Changing formats reset Captions to None, even though the preview still showed the words.",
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
      credit: tears,
    },
    {
      kind: "images",
      id: "color",
      heading: "Can FilmCraft grade a shot without plug-ins?",
      body: "**You can see what’s happening to the highlights while you adjust the picture.** FilmCraft puts the scopes beside the shot, as Premiere does. The makers document separate wheels for shadows, midtones and highlights. **A look that depends on an OpenFX plug-in needs rebuilding.** FilmCraft’s makers say this release can’t load it.",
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
      credit: norway,
    },
    {
      kind: "images",
      id: "vertical",
      heading: "Can FilmCraft make vertical videos for TikTok and Reels?",
      body: "**The Vertical workspace gives the picture a tall panel of its own.** You can see whether the title still fits on a phone screen. **Filling a 9:16 frame with 16:9 footage crops away about two thirds of the width.** In the picture, the aurora footage has been enlarged and moved to fill the frame. FilmCraft’s makers describe Auto Reframe as approximate, so check the subject stays in view.",
      images: [
        {
          label: "FilmCraft for Mac",
          src: `${img}/vertical-filmcraft.webp`,
          alt: "A vertical aurora video in FilmCraft with a three-line title",
        },
      ],
      credit: orbit,
    },
  ],
  studies: {},
  notes: {
    prproj:
      "FilmCraft 0.21.1 requires an exported sequence. The makers describe partial project import in later test builds, which we haven’t tried.",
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
      "Premiere’s Object Mask outlined a person on one frame. We didn’t test tracking through the shot. FilmCraft 0.21.1 lacks Object Mask. In the web edition, a script used Ultra Key to remove a flat green background behind a drawn shape. The soft edge narrowed and picked up a slight tint.",
    steady:
      "FilmCraft’s makers describe its stabilizer as two-dimensional. Test it on your own handheld footage before you rely on it.",
    linux:
      "FilmCraft’s makers say Windows and Linux get less testing than macOS.",
    exchange:
      "None of the 12 timelines we exported from Premiere opened correctly in FilmCraft’s web edition. It opened them but couldn’t link their clips. Premiere reopened its own OpenTimelineIO and AAF exports without their color adjustments. When FilmCraft’s command-line tool reopened its own Final Cut Pro 7 XML and AAF exports, both were missing a title.",
    srt: "We imported and exported SRT files in Premiere. A script imported two captions into FilmCraft 0.21.1’s web edition and saved both in a new SRT file.",
    color:
      "We tried Premiere’s wheels and scopes. We saw the scopes in FilmCraft and checked its color wheels in the documentation.",
  },
  method: [
    [
      "Get installs FilmCraft 0.21.1’s web edition. We ran it in Chrome on a Mac outside the desktop app. We planned 20 different timelines using public video clips and built them with a script. In an order we’d set beforehand, we exported timelines from Premiere Pro and tested the first 12 in FilmCraft. They aren’t projects downloaded from other people. None of the 12 opened correctly in FilmCraft’s web edition: the timelines opened but their clips stayed missing, even after we used FilmCraft’s Locate command to find them. You can replace a missing shot by hand, one at a time. FilmCraft has two commands for that, and From Bin started the third shot of one project at the clip’s start instead of 16 seconds, while Match Frame got all four shots right after we set each position in the app. We gave FilmCraft half a point for timeline exchange. In our scripted check on a Mac, we imported an eight-second OpenTimelineIO file we made ourselves. FilmCraft kept the cut at four seconds but couldn’t link the two clips, even when we loaded them first. We didn’t test a round trip to Premiere in this check. That half point, instead of a full point, dropped FilmCraft’s Features grade here from B to C. A script imported two SRT captions, saved them as a separate file and burned them into MP4 and MOV exports. We checked the words and sound at two and seven seconds. We also checked Ultra Key in the preview and exported MOV. We edited a caption in the standalone FilmCraft 0.21.1 Mac app and checked its silent MP4 and MOV exports. We built the pictured projects with FilmCraft’s command-line tool and opened them in the Mac app. We used that tool to enlarge and reposition the aurora footage. It also opened one short film exported from Kdenlive as OpenTimelineIO and treated three unrecognized transitions as crossfades. Separately, we used it to export one FilmCraft edit as Final Cut Pro 7 XML and AAF and reopen both files. We checked the other FilmCraft features in its workspaces and versioned documentation. In Premiere Pro 27.0.1 we tried captions, SRT files, color controls, keyframes, a mask on one frame and timeline import. We checked its other controls in menus and documentation.",
    ],
    [
      "Premiere Pro sets the standard for its own project format. We didn’t measure its Compatibility grade. The command-line examples show what survived in FilmCraft itself.",
    ],
  ],
  questions: [
    [
      "Is FilmCraft free?",
      "Yes. FilmCraft is open source and has no subscription. Adobe’s US individual Premiere plan costs $22.99 a month with a yearly commitment, billed monthly.",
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
      "FilmCraft’s makers say it keeps automatic saves and a journal of recent changes. We haven’t forced a crash to check recovery. Keep a separate copy of important projects.",
      "FilmCraft’s saving and recovery notes",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md",
    ],
    [
      "Will my camera footage open on Windows or Linux?",
      "Check your recording settings. The makers say 10-bit 4:2:2 H.264 and HEVC require a compatible Mac in version 0.21.1. Try a clip from each camera before committing to the edit.",
      "FilmCraft’s camera format limits",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/docs/gaps.md?plain=1#L68-L78",
    ],
    [
      "Can I bring a Final Cut Pro timeline into FilmCraft?",
      "Check the XML version first. Apple lists FCPXML 1.13 through 1.15 for export. FilmCraft 0.21.1 lists 1.9 through 1.11. Keep your library and original footage.",
      "FilmCraft’s timeline formats",
      "https://github.com/storytold/filmcraft/blob/v0.21.1/README.md?plain=1#L216-L224",
    ],
  ],
};
