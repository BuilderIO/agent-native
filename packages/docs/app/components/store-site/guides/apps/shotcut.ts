import {
  clipSlide,
  shotcutTracking,
  shotcutVertical,
  shotcutVerticalReframe,
} from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const shotcut: AppGuide = {
  id: "shotcut",
  name: "Shotcut",
  path: "/apps/reviews/shotcut/",
  title: "Shotcut review: Is it a good free Premiere Pro alternative in 2027?",
  description:
    "Shotcut suits people who make their own tutorials, talking heads and family films. Keep Premiere Pro if people send you its projects or you use several cameras.",
  edition: "December 2026 · Shotcut 26.11.15 for Mac, Windows and Linux",
  choice: "A free Adobe Premiere Pro alternative for simple edits",
  reason:
    "Shotcut covers cutting, titles, captions and color without a subscription. It suits people who finish their own videos and don’t trade projects with other editors.",
  window: {
    src: "/store-preview/guides/premiere-pro/main-shotcut.webp",
    width: 3200,
    height: 2000,
    alt: "A travel film open in Shotcut, with a contrast filter on the left, a snowy fjord with the title Arctic Norway in the preview, and titles, footage and music on the timeline",
  },
  slides: [
    {
      src: "/store-preview/guides/capcut/color-shotcut.webp",
      alt: "Shotcut with its color tools beside a frozen waterfall",
      credit: works.fjords,
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/premiere-pro/main-shotcut.webp",
      alt: "A travel film open in Shotcut, with a contrast filter on the left, a snowy fjord with the title Arctic Norway in the preview, and titles, footage and music on the timeline",
      credit: [works.fjords, works.macleod],
      width: 3200,
      height: 2000,
    },
    clipSlide(shotcutVertical),
    { ...clipSlide(shotcutTracking), credit: works.dingleSurfer },
  ],
  verdict: {
    intro:
      "Moving to **Shotcut** mid-project means rebuilding your edit. It can’t open a Premiere Pro timeline.",
    good: [
      "**You can open a clip and start cutting.** There’s no import step, and you can mix sizes and frame rates on one timeline.",
      "**Captions are included.** Download a speech model in Shotcut to make captions on your computer.",
      "**It can turn the music down under a voice.** Use automatic ducking on the music track.",
    ],
    bad: [
      "**Your Premiere Pro projects won’t open.** We found no way to import an editable timeline from Premiere either.",
      "**Close your project before you quit.** Shotcut crashed all 14 times we quit with one open, though our saved work was intact, and never in 11 tries when we closed it first. Other people report anything from frequent freezes to no trouble at all.",
      "**The first day can be confusing.** Text, size, position and color are all filters, so you have to know what to look for, and one reviewer suggested looking up a tutorial for the task at hand. The library of ready-made titles is small too.",
    ],
  },
  headline: "What does Shotcut feel like after Premiere Pro?",
  body: "**You’ll know the timeline, but you’ll miss some of the tools around it.** Shotcut has stacked tracks, trimming, markers and many of the usual keys, including J, K and L to play and I and O to mark a clip.\n\n**Shotcut uses filters for everything from zooming in to correcting color and cleaning up a voice.** A title can be a filter on a clip or a text clip of its own, and there’s a small library with some animated text.",
  result:
    "**You see one picture at a time.** Premiere Pro can show the original clip and the finished edit side by side, but in Shotcut you switch between them. You can save your own workspace layout.",
  snag: "**There are no slip and slide tools yet**, so changing which part of a shot plays without moving it takes extra steps. You can still drag a cut between two clips, and close the gap as you trim.",
  comparison: "Features",
  tradeoff:
    "**On paper, Shotcut covers most of a simple edit:** captions, color wheels, steadying shaky shots, animated zooms and loudness meters.\n\n**Its gaps show up on bigger jobs.** It has no multicam editing, can’t cut a person out without a green screen and has no color curves yet.",
  notes: {
    prproj:
      "None of the three Premiere Pro projects we tried on Linux opened in Shotcut, which has no way to import them.",
    exchange:
      "Shotcut can export a basic list of cuts as an EDL. The EDL, OpenTimelineIO and two XML files we tried on Linux didn’t open as edits.",
    captions:
      "Premiere Pro transcribed speech, with some corrections needed. Shotcut makes captions after you download a speech model in the app.",
    steady:
      "Shotcut’s Stabilize filter steadied a shaky clip.",
    cutout:
      "Premiere Pro outlined a person on one frame. We didn’t test tracking. We found no automatic cutout filter in Shotcut.",
    mixer:
      "Shotcut has a volume slider for each track, and you can set volume changes point by point. We found no way to record fader moves.",
    loudness:
      "Both have loudness meters. We haven’t measured a mix in either app.",
    srt: "Both editors imported and exported SRT files. Move Shotcut’s playhead to the start before importing to keep the original caption times.",
  },
  compatibility: {
    heading: "Can I bring my Premiere Pro projects with me?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**Your footage and finished videos come with you, but your edits don’t.** None of the projects or timelines we tried opened as an edit.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Premiere Pro project",
          cells: [
            { status: "missing", text: "Not supported on Linux" },
            "Shotcut has no way to import them, and none of the three sample projects we tried opened.",
          ],
        },
        {
          app: "Final Cut Pro 7 XML, FCPXML, OpenTimelineIO or EDL",
          cells: [
            { status: "missing", text: "None opened as an edit" },
            "None of ours opened as an edit when we tried one of each. EDL and OpenTimelineIO import are planned, so for now **only footage and finished videos carry over**.",
          ],
        },
        {
          app: "Shotcut EDL into Premiere",
          cells: [
            {
              status: "partial",
              text: "Cuts from one video track",
              source:
                "https://github.com/mltframework/shotcut/blob/master/src/qml/export-edl/export-edl.js",
            },
            "Premiere should be able to read it, with limits. It covers one video track and **usually leaves out titles, effects, color and speed changes**. We haven’t tried one in Premiere.",
          ],
        },
      ],
    },
    body: "**A Shotcut project doesn’t contain your footage.** It only points to your clips, so moving the project alone leaves them behind.",
    evidence: {
      label: "The file types Shotcut’s video engine recognizes",
      href: "https://github.com/mltframework/mlt/blob/2a51ed9cca0b7edca5f1c34749bad67b76b0051a/src/modules/core/loader.dict",
    },
  },
  takeaway:
    "**Choose Shotcut if you make your own videos from start to finish.** It’s a good fit for tutorials, talking heads, school projects and family films.\n\n**Stay with Premiere Pro if other people send you projects**, if you film with several cameras, or if your titles and graphics come from After Effects.\n\n**Stay with Final Cut Pro if you rely on its magnetic timeline**, its multicam or its footage search.",
  feedback:
    "Most of Shotcut’s user feedback comes from Linux app store reviews and Hacker News.",
  method: [
    [
      "Premiere Pro is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
    ],
    [
      "We opened three finished projects in Shotcut’s window on a Mac and looked through its menus, tools and filters. We haven’t edited a whole film in it by hand. We tried three public Premiere projects and one file in each of the other four formats in Shotcut 26.11.15 on Linux, and the Final Cut Pro 7 XML again on Windows. Open File turns that one away, because ",
      {
        text: "Shotcut’s code accepts only its own kind of XML",
        href: "https://github.com/mltframework/shotcut/blob/a95318e778bb1552118c0e7087012b24cae7bddc/src/mltxmlchecker.cpp#L131-L166",
      },
      ". The rest comes from Shotcut’s ",
      {
        text: "feature list",
        href: "https://www.shotcut.org/features/",
      },
      ", its documentation and its ",
      {
        text: "road map",
        href: "https://github.com/mltframework/shotcut_web/blob/d6d4f478fa59abfd8ca727f6bd737f58280228c4/roadmap.md",
      },
      ". We checked the Audio Mixing Assistant and Reframe in the documentation. On Mac, Shotcut made captions from speech and exported an SRT file. With the ducking threshold set to −30 dB, the music measured about 8 to 10 dB quieter under speech. We also tried stabilization and exported an EDL. In Shotcut 26.11.15 for Mac, we loaded the tracker’s keyframes into Text: Simple. In the exported MP4, the label followed a textured patch at 1, 4 and 7 seconds. Tracking drifted on a flat square. We didn’t test stickers, masks or blur. In Shotcut 26.11.15 for Mac, we imported a UTF-8 SRT file with the playhead at 10 seconds in a 30 fps project. The exported captions kept their accents, punctuation, line breaks and durations. Every start and end time shifted forward by 10 seconds. The captions were still there after we quit Shotcut and reopened the project. In a fresh project with the same video and SRT file, we moved the playhead to zero before importing. All three captions kept their exact text, start times and end times on export.",
    ],
    [
      "On two Macs, Shotcut 26.11.15 crashed all 14 times we quit with a project open, and never in 11 tries when we closed the project first.",
    ],
    [
      "A five-minute film took 186 seconds to export in Shotcut on a Mac and 43 in Final Cut Pro.",
    ],
    [
      "In Shotcut 26.11.15 for Mac, we used File > Open MLT XML As Clip to add a saved project to another timeline. The new project linked to the original .mlt file. After quitting and reopening Shotcut, we checked that both scenes played in order and appeared in the exported MP4. We didn’t test whether later edits to the original carry over.\n\nWe saw the scopes and track volume controls in Shotcut on a Mac. A color adjustment made with the wheels carried through to the export.",
    ],
    [
      "We timed exports in Shotcut 26.11.15 and Final Cut Pro 13.0.1 on one M5 Pro MacBook Pro in December 2026, three rounds each. We prepared the test projects beforehand. These projects are for speed only. They say nothing about how well files move between apps. ",
      {
        text: "See how we timed them",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/video-speed.md",
      },
      ".",
    ],
    [
      "Other people’s crash reports come from public posts and reviews. One group of them only covers Linux, so Linux may look worse than it is.",
    ],
    [
      "In Premiere Pro 27.0.1, we made captions from speech, imported and exported a caption file, used the color wheels, set a keyframe on a clip’s size and cut out a person on one frame. We found its multicam, trimming, nesting, proxy, stabilizing, loudness and recording mixer tools, but didn’t run them.",
    ],
    [
      "Each row links to a public source, mostly Adobe or Frame.io, which Adobe owns.",
    ],
  ],
  original: "premiere-pro",
  studies: {},
  stories: [
    {
      kind: "story",
      id: "timeline-and-filters",
      heading: "Can Shotcut handle a multitrack film from edit to export?",
      blocks: [
        {
          text: [
            "Titles, dissolves, color and music all fit on one timeline. **Our five-minute film took about four times as long to export as in Final Cut Pro** on the same Mac.",
          ],
        },
        {
          text: [
            "Hardware encoding and decoding are off until you turn them on. We haven’t edited a full film by hand, and one reviewer reported stuttering when playing a clip with text or an effect.",
          ],
        },
        {
          text: [
            "**Quitting with a project open crashed Shotcut all 14 times.** Closing the project first avoided it in all 11 tries, and our saved work was intact.",
          ],
        },
        {
          text: [
            "Older copies are kept only about once a day unless you change Backup to Hourly. Shotcut also offers a recovery copy after a crash, though we haven’t tested it on a long edit.",
          ],
        },
        {
          text: [
            "**There’s no multicam switcher.** Shotcut can line up two cameras by their sound, but you cut between the angles by hand on separate tracks.",
          ],
        },
        {
          images: [
            {
              label: "Shotcut",
              detail: "Color workspace with video scopes",
              src: "/store-preview/guides/capcut/color-shotcut.webp",
              alt: "Shotcut with its color tools beside a frozen waterfall",
              width: 3200,
              height: 2000,
            },
            {
              label: "Shotcut",
              detail: "Separate export example",
              src: "/store-preview/guides/shotcut/export-shotcut.webp?v=de55ce7135",
              alt: "Shotcut 26.11.15 on macOS showing a coastline title card on the timeline and a completed export checked in the Jobs panel",
              width: 1280,
              height: 800,
            },
          ],
        },
      ],
      credit: [
        ...creditParts([works.fjords, works.macleod, works.goodFortuneCove]),
      ],
    },
    {
      kind: "story",
      id: "tracking",
      heading: "Can Shotcut track a moving subject?",
      blocks: [
        {
          text: [
            "**Shotcut kept a label on a moving subject.** Choose a spot with some texture. The tracker drifted on a plain square. ",
            {
              text: "Shotcut’s Motion Tracker guide",
              href: "https://forum.shotcut.org/t/motion-tracker-video-filter/40784",
            },
            " explains how to track a subject. Choose Analyze in Motion Tracker, then choose Load Keyframes from Motion Tracker in the Text: Simple filter.",
          ],
        },
        {
          images: [
            {
              label: "Shotcut",
              detail: "the green box is following the cabin",
              src: "/store-preview/guides/shotcut/tracking-shotcut.webp",
              alt: "Shotcut’s Motion Tracker, with a green box over a red cabin beside a snowy stream",
              width: 3200,
              height: 2000,
            },
          ],
        },
        {
          text: [
            "Loading the track again wipes any adjustments you made by hand.",
          ],
        },
      ],
      credit: [...creditParts([works.fjords, works.macleod])],
    },
    {
      kind: "story",
      id: "sound",
      heading: "How do you balance music and dialogue in Shotcut?",
      blocks: [
        {
          text: [
            "**Each track has a volume slider, and you can set volume changes point by point.** We found no way to record fader moves during playback, which Premiere Pro can do.",
          ],
        },
        {
          text: [
            "**Put the voice track above the music.** Turn on automatic ducking to lower the music during speech. For detailed audio repairs, Shotcut’s makers recommend Audacity.",
          ],
        },
        {
          images: [
            {
              label: "Shotcut",
              detail: "Gain / Volume filter at -6.0 dB and peak meter",
              src: "/store-preview/guides/premiere-pro/audio-shotcut.webp",
              alt: "Shotcut with its audio layout open",
              width: 3200,
              height: 2000,
            },
            {
              label: "Premiere Pro",
              detail: "track mixer, with ducking on the right",
              src: "/store-preview/guides/shotcut/audio-premiere-pro.webp",
              alt: "Premiere Pro with its track mixer open and ducking controls for the music",
              width: 3200,
              height: 2000,
            },
          ],
        },
      ],
      credit: [...creditParts([works.fjords, works.macleod])],
    },
    {
      kind: "story",
      id: "vertical",
      heading: "Can Shotcut build a vertical video for TikTok or Reels?",
      blocks: [
        {
          text: [
            "In a vertical project, you enlarge each wide shot until it fills the frame. **Shotcut won’t find the subject for you**, so you place every shot yourself.",
          ],
        },
        {
          text: [
            "To keep one wide edit and crop on export, ",
            {
              text: "Shotcut’s Reframe filter",
              href: "https://forum.shotcut.org/t/reframe-output-video-filter/45832",
            },
            " slides a tall crop over the finished video. It stays one size throughout and isn’t available in Linear 10-bit GPU/CPU mode, and we haven’t tried it.",
          ],
        },
        {
          images: [
            {
              label: "Shotcut",
              detail:
                "a vertical project, with a wide clip enlarged to fill it",
              src: "/store-preview/guides/shotcut/vertical-shotcut.webp",
              alt: "A tall video of an aurora in Shotcut, with the words This is what aurora looks like from above",
              width: 3200,
              height: 2000,
            },
          ],
        },
      ],
      clip: shotcutVerticalReframe,
      credit: [...creditParts([works.earth, works.macleod])],
    },
  ],
  questions: [
    [
      "Can Shotcut add captions automatically?",
      "**Yes.** Open Subtitles on the timeline and choose Speech to Text, then download a speech model if prompted.\n\nYou can also bring in a caption file you already have.",
      "Shotcut’s speech model download",
      "https://www.shotcut.org/blog/new-release-250726/",
    ],
    [
      "Is Shotcut really free, even for paid work?",
      "**Yes.** Shotcut is open source, and you can use it for any purpose, including commercial work.\n\nIt doesn’t need to go online to activate or check a subscription. Premiere Pro costs $22.99 a month in the US on a yearly plan.",
      "Shotcut’s answers on cost and privacy",
      "https://www.shotcut.org/FAQ/",
    ],
    [
      "What kind of computer does Shotcut need?",
      "**For HD video, at least 8 GB of memory and four processor cores.** For 4K it’s 16 GB and eight cores.\n\nShotcut runs on Windows 10 or 11, macOS 12 or later, and most recent versions of Linux. If your Mac is stuck on macOS 11, get version 24.11.17 instead.",
      "Shotcut’s system requirements",
      "https://www.shotcut.org/FAQ/",
    ],
    [
      "Should I choose Shotcut or Kdenlive?",
      "**Start with Shotcut if your videos are short and simple.** If you film with several cameras, look at Kdenlive. Click an angle during playback to cut to it. Both cuts we made on a Mac carried over to the exported MP4.\n\nKdenlive can also exchange timelines with other editors, but none of ours came back intact. One person who has used both finds Shotcut simpler and Kdenlive better equipped, and suggests trying each.",
      "Someone who has used Premiere Pro, Kdenlive and Shotcut",
      "https://news.ycombinator.com/item?id=47816252",
    ],
    [
      "Is Shotcut a good replacement for Final Cut Pro?",
      "**For simple videos, yes**, and it runs on Windows and Linux too. You’d lose the magnetic timeline, multicam, searching your footage by what’s in it, and cutting out a person without a green screen.\n\nFinal Cut Pro can also reframe a wide shot for a phone by itself. A five-minute film took about four times as long to export in Shotcut on our Mac.\n\nThe one Final Cut Pro XML file we tried didn’t open as an edit.",
      "What Shotcut includes",
      "https://www.shotcut.org/features/",
    ],
    [
      "Is Shotcut safe to install?",
      "**Get it from shotcut.org and stay up to date.** Version 26.9 fixed security problems in the way Shotcut downloads files, and its makers want everyone to upgrade.\n\nThey also say Shotcut doesn’t collect any personal information or track how you use it. The Microsoft Store version follows Microsoft’s privacy terms.",
      "The security notice for version 26.9",
      "https://www.shotcut.org/blog/new-release-26.9.27/",
    ],
    [
      "Can a script or an AI assistant edit my Shotcut timeline?",
      "**Only in the early preview of Shotcut 27.1.** Its Coproducer panel can run scripts, and you can let an AI assistant edit the open project. You can undo those edits. We reviewed 26.11.15 and haven’t tried the preview.",
      "Shotcut’s announcement of the 27.1 preview",
      "https://forum.shotcut.org/t/try-out-alpha-version-26-12-26-a-preview-of-27-1/52454",
    ],
  ],
};
