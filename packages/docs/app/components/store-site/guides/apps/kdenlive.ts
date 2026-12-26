import { clipSlide, kdenlivePlay, kdenliveCaptions } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const kdenlive: AppGuide = {
  id: "kdenlive",
  name: "Kdenlive",
  path: "/apps/reviews/kdenlive/",
  title: "Kdenlive review: Can it replace Premiere Pro in 2027?",
  description:
    "Kdenlive is a free video editor with color wheels, scopes and captions. See what happens to a Premiere timeline when you open it there.",
  intro:
    "Kdenlive is a free editor for videos you finish yourself. It wouldn’t open our Premiere Pro projects, so plan any handoff before you switch.",
  edition:
    "December 2026 · Kdenlive 26.12 · Seen on a Mac, also for Windows and Linux",
  choice:
    "A free, open-source Premiere Pro alternative for videos you finish yourself",
  reason:
    "Kdenlive gives you color wheels, scopes and captions without a subscription, on Mac, Windows and Linux. Some editors report crashes, so keep a second copy of your project.",
  window: {
    src: "/store-preview/guides/kdenlive/main-kdenlive.webp",
    width: 3200,
    height: 2000,
    alt: "A travel film open in Kdenlive, with its clips at the top left, a snowy fjord in the preview, and titles, footage and music on the timeline",
  },
  slides: [
    clipSlide(kdenliveCaptions),
    clipSlide(kdenlivePlay),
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
  verdict: {
    intro:
      "**Kdenlive brings editing, color and sound together without a subscription.** It suits people who finish their own videos and want room to grow. Keep Premiere Pro if you pass editable projects back and forth, because edits don’t travel safely between the two.",
    good: [
      "**It covers the whole edit.** Kdenlive’s manual takes you through trimming, switching between cameras, balancing color, adding captions and mixing sound, all in one free app. Nothing waits behind a paid version.",
      "**You can change computers and keep going.** Kdenlive runs on Windows, Mac and Linux. Premiere Pro doesn’t run on Linux, and Final Cut Pro only runs on Apple devices.",
      "**It’s looked after.** Kdenlive published a release every month from December 2025 through November 2026.",
    ],
    bad: [
      "**Keep your own backup.** Some editors report crashes or choppy previews when they add effects. The manual says Kdenlive keeps older copies of your project, but keep one of your own somewhere else too.",
      "**It’s a poor fit for shared projects.** Kdenlive wouldn’t open our Premiere Pro projects, and none of the timelines we moved between the two came back intact. Its own timelines can also lose titles and color in other editors.",
      "**Two of its cleverest tools need setting up.** Before Kdenlive can turn speech into captions or cut a person out of a shot, its manual has you install Python, a free programming tool, and then download more on top. It gives no Python steps for the Mac.",
    ],
  },
  headline: "How does Kdenlive feel next to Premiere Pro?",
  body: "**Like Premiere Pro, Kdenlive has separate workspaces for different jobs.** You can move from sorting footage to cutting, mixing sound and grading color within the same project.",
  result:
    "Kdenlive’s manual covers the tools you reach for all day: ripple and slip trims, crossfades, animated movement, and sequences you can place inside other sequences. It says you can switch cameras while the footage plays, by clicking a picture or pressing a number.",
  snag: "Older tutorials can send you to the wrong place, because Kdenlive reorganized its menus in December 2025. Look for one made since then.\n\nIf you’re coming from Final Cut Pro, remember that titles and music won’t follow a shot unless you group them with it first.",
  comparison: "Features",
  tradeoff:
    "On paper, Kdenlive matches Premiere Pro on most of the everyday list, including multicam, proxies and steadying a shaky shot. Captions made from speech and cutting out a person are there too, but you have to set them up first.\n\n**The gaps show up when other people are involved.** Kdenlive wouldn’t open our Premiere Pro projects.\n\nIts mixer lets you set each track’s volume, but we found no way to record fader moves. Kdenlive can set a mix to the broadcast loudness standard, though we found no loudness meter to check it.",
  notes: {
    prproj:
      "Kdenlive refused the three Premiere Pro projects we tried on a Mac.",
    exchange:
      "None of the 12 timelines we exported from Premiere survived a small edit in Kdenlive intact. Nine already looked wrong when Kdenlive opened them, and the other three came back to Premiere with smaller shots. Check a short sequence before moving a whole project.",
    multicam:
      "Kdenlive’s manual shows how to switch cameras during playback. We didn’t try switching angles.",
    nest: "Kdenlive’s manual shows how to use one sequence as a clip inside another.",
    captions:
      "Premiere Pro transcribed speech, with some corrections needed. Kdenlive’s manual calls for Python and a speech model. It gives Python setup steps for Windows and Linux.",
    steady:
      "Kdenlive’s manual lists a Stabilize command. We didn’t test it on shaky footage.",
    cutout:
      "Premiere Pro outlined a person on one frame. We didn’t test tracking. Kdenlive’s manual says Object Mask needs Python and a separate download.",
    mixer:
      "Kdenlive has a track mixer, but we found no way to record fader moves.",
    srt: "We imported and exported SRT files in Premiere Pro. In Kdenlive we saw the film’s own subtitles on the timeline.",
  },
  compatibility: {
    heading:
      "Can I bring my Premiere Pro or Final Cut Pro projects to Kdenlive?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "Try a short scene first and check cuts, titles and sound against a reference movie before moving a whole project.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Premiere Pro project (.prproj)",
          cells: [
            { status: "missing", text: "Not supported on Mac" },
            "Kdenlive refused the projects we tried. Export a timeline from Premiere first.",
          ],
        },
        {
          app: "Final Cut Pro library",
          cells: [
            { status: "unknown", text: "No documented import" },
            "We found no documented way to open a Final Cut Pro library directly in Kdenlive.",
          ],
        },
        {
          app: "Final Cut Pro timeline (FCPXML)",
          cells: [
            { status: "missing", text: "Doesn’t open" },
            "Kdenlive didn’t open our test project any way we tried. Start from the original footage or a finished movie.",
          ],
        },
        {
          app: "Premiere timelines exported as OpenTimelineIO",
          cells: [
            { status: "missing", text: "0 of 12 intact" },
            "Nine opened with a missing title, a missing fade or a picture at the wrong size or place. The other three came back to Premiere with smaller shots after a small edit in Kdenlive.",
          ],
        },
        {
          app: "Kdenlive edit as OpenTimelineIO, opened in FilmCraft",
          cells: [
            { status: "partial", text: "Titles and color lost" },
            "In the one short film we tried, the clips and music were in place and three transitions became crossfades. The titles were empty, and Kdenlive had left out the color adjustments.",
          ],
        },
      ],
    },
    body: "**Keep the original project and footage.** Premiere Pro can export a timeline as OpenTimelineIO, and Kdenlive’s manual lists that format for import.\n\nFor a client, send the finished video as well.",
    evidence: {
      label: "How Kdenlive opens and saves timelines",
      href: "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
    },
  },
  takeaway:
    "**Choose Kdenlive if you make your own videos from start to finish** and want to stop renting an editor. It’s also the natural next step when a simple editor starts to feel small.\n\nMake one real video in it before you cancel anything.\n\n**Stay with Premiere Pro if clients or coworkers send you its projects**, or if your work leans on After Effects.\n\n**Stay with Final Cut Pro if you love its magnetic timeline**, because Kdenlive has nothing like it.\n\n**Stay with CapCut if you edit on your phone** or start from its ready-made videos.",
  feedback: "Each app’s user feedback sources are listed with its reports.",
  original: "premiere-pro",
  studies: {},
  method: [
    [
      "Premiere Pro is the reference for its own format, so we didn’t test it separately. It counts as full marks in Overall.",
    ],
    [
      "For Kdenlive’s Compatibility grade, we tried three Premiere projects published for a file converter, with our own stand-in footage, in Kdenlive 26.12.0 on macOS 26.6.2. Each time it said it couldn’t open the file.",
    ],
    [
      "A Kdenlive project and a movie both opened normally. The 12 exported timelines don’t count toward the grade.",
    ],
    [
      "Most rows in the feature table come from Kdenlive’s 26.12 manual and Adobe’s or Frame.io’s pages, and each links to its source. We haven’t spent long days editing in Kdenlive. We’ve opened finished short films, moved individual cuts and seen the color wheels and scopes, the captions track and finished timelines on a Mac.",
    ],
    [
      "We haven’t tried its speech captions, Object Mask, multicam or backups ourselves. We planned 20 different timelines using public video clips and built them with a script.",
    ],
    [
      "In an order we’d set beforehand, we exported timelines from Premiere Pro and tested the first 12. They aren’t projects downloaded from other people.",
    ],
    [
      "For Kdenlive, we compared each timeline with Premiere’s picture as soon as it opened. Nine already looked wrong, so they failed and we didn’t open them in Premiere again.",
    ],
    [
      "In the others, we moved one cut in Kdenlive’s window on a Mac, exported the timeline and opened it in Premiere again. If we could see any other change there, it failed.",
    ],
    [
      "A difference we could only find inside the file didn’t count. AI models compared the pictures.",
    ],
    [
      "We took three of Kdenlive’s files back to Premiere. The clip locations in Kdenlive’s files didn’t work, not even on the Mac that made them, so we had to point Premiere to the clips again.",
    ],
    [
      "We didn’t count that as a failure. This was OpenTimelineIO import and export in Kdenlive 26.12.0 with our 12 timelines.",
    ],
    [
      "None of the 12 timelines we exported from Premiere came back right after a small edit in Kdenlive. Nine already looked wrong when Kdenlive opened them.",
    ],
    [
      "Five were missing their title, three showed a smaller picture at the wrong size or place, and one was missing a fade. The other three looked right in Kdenlive, and their shots, timing and our small edit came back right.",
    ],
    [
      "Back in Premiere, though, their shots were smaller than in Premiere’s own version: all of them in two timelines, and some of them in the third. We checked whether pointing Premiere to the clips had caused that.",
    ],
    [
      "It hadn’t: with the clips found from the start, the pictures were identical.",
    ],
    [
      "For the OpenTimelineIO example, we used one 35-second film. We saved it from Kdenlive 26.12 as OpenTimelineIO and opened it with FilmCraft 0.21.1’s command-line tool, without its window.",
    ],
    [
      "We timed exports in Kdenlive 26.12.0 and Final Cut Pro 13.0.1 on one M5 Pro MacBook Pro in December 2026, three rounds each. We prepared the test projects beforehand. These projects are for speed only. They say nothing about how well files move between apps. ",
      {
        text: "See how we timed them",
        href: "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/media/video-speed.md",
      },
      ".",
    ],
    [
      "A five-minute film took 99 seconds to export in Kdenlive and 43 in Final Cut Pro.",
    ],
    [
      "We tried our FCPXML 1.13 test project in Kdenlive 26.12.0 through Open, OpenTimelineIO import, Add Clip and drag and drop. Its manual lists Open for .kdenlive projects and OpenTimelineIO import as a separate choice.",
    ],
    [
      "The crash reports come from public posts and reviews. We haven’t reproduced them.",
    ],
  ],
  stories: [
    {
      kind: "story",
      id: "can-kdenlive-add-captions-for-you",
      heading: "Can Kdenlive add captions for you?",
      blocks: [
        {
          images: [
            {
              label: "Kdenlive",
              src: "/store-preview/guides/kdenlive/captions-kdenlive.webp",
              alt: "A caption selected in Kdenlive, shown over two people on a bridge, on the timeline and in a text box on the right",
              width: 3200,
              height: 2000,
            },
          ],
        },
        {
          text: [
            "**Yes, but setting it up takes patience.** Kdenlive’s manual says it can listen to your video and write the captions on your own computer.",
          ],
        },
        {
          text: [
            "We haven’t tried that part. You can also type captions, or open a caption file someone sends you.",
          ],
        },
        {
          text: [
            "What works well: **You can see every caption lined up with the footage.** Pick one and its words and timing open beside the timeline, ready to fix.",
          ],
        },
        {
          text: [
            "What doesn’t: You need Python and a speech model, and the manual has Python steps for Windows and Linux but none for the Mac. Premiere Pro transcribed our clip, though we had to correct some words.",
          ],
        },
      ],
      credit: [...creditParts([works.tearsOfSteel])],
    },
    {
      kind: "story",
      id: "can-you-trust-kdenlive-with-an-important-project",
      heading: "Can you trust Kdenlive with an important project?",
      blocks: [
        {
          text: [
            "**Keep a backup you can open.** One editor has made documentaries in Kdenlive for seven years.",
          ],
        },
        {
          text: [
            "Another reported losing work less often than in Premiere Pro. A third reported crashes in earlier versions.",
          ],
        },
        {
          text: [
            "The manual says Kdenlive makes a backup each time you save, and keeps older ones from the last hour, day and week. To go back to one, choose Open Backup File in the File menu.",
          ],
        },
        {
          text: [
            "**Don’t rely on autosave alone.** We haven’t tested crash recovery.",
          ],
        },
        {
          text: [
            "Save often, and copy the project to another drive when you stop for the day.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-kdenlive-do-serious-color-work",
      heading: "Can Kdenlive do serious color work?",
      blocks: [
        {
          images: [
            {
              label: "Kdenlive",
              src: "/store-preview/guides/kdenlive/color-kdenlive.webp",
              alt: "The Color layout in Kdenlive, with red, green and blue scopes and a vectorscope beside a frozen waterfall, and three color wheels on the right",
              width: 3200,
              height: 2000,
            },
          ],
        },
        {
          text: [
            "**Yes, for most videos, but be careful with 10-bit footage.** Separate wheels change the shadows, midtones and highlights, and the scopes show what each move does to the picture.",
          ],
        },
        {
          text: [
            "If the brightest parts have already hit the top, you know that brightening the whole shot could wash out a pale sky.",
          ],
        },
        {
          text: [
            "What works well: **You can match two shots by looking at the scopes instead of guessing.** Kdenlive’s website says you can also load a ready-made look, called a LUT.",
          ],
        },
        {
          text: [
            "What doesn’t: **Think twice if you film in 10-bit so you can push the color later.** The manual says a finished video keeps that extra depth only if you use no effects or transitions, apart from a few it marks as safe.",
          ],
        },
        { text: ["That’s a real limit for paid camera work."] },
      ],
      credit: [...creditParts([works.fjords, works.macleod])],
    },
    {
      kind: "story",
      id: "can-kdenlive-cut-out-a-person-without-a-green-screen",
      heading: "Can Kdenlive cut out a person without a green screen?",
      blocks: [
        {
          text: [
            "Its manual says yes, with **a tool called Object Mask**. You click the person, or draw a box around them, and Kdenlive makes a mask for that part of the clip.",
          ],
        },
        {
          text: [
            "We haven’t tried it, so test it on your own footage before you plan a shoot around it.",
          ],
        },
        {
          text: [
            "The manual says you can add a missed part or leave one out before you make the mask. If you do have a green screen, it lists separate tools for that.",
          ],
        },
        {
          text: [
            "The catch is the setup. Like captions, it needs Python and an extra download first, and the manual has no Python steps for the Mac.",
          ],
        },
        {
          text: [
            "Premiere Pro could outline a person on one frame, but we haven’t tried tracking them through a shot.",
          ],
        },
      ],
    },
  ],
  questions: [
    [
      "Is Kdenlive really free?",
      "Yes. It’s open source, made by a small, mostly volunteer team, and paid for by donations.\n\nThere’s no paid version. Premiere Pro costs US$22.99 a month in the United States on a yearly plan, or about $276 a year.",
      "Adobe’s price for Premiere",
      "https://www.adobe.com/products/premiere/plans.html",
    ],
    [
      "Does Kdenlive work on a Mac?",
      "Yes, on macOS 14.4 or later, with separate downloads for Apple silicon and Intel Macs. Kdenlive’s manual says your Mac may warn you the first time you open it, and shows what to do.",
      "Kdenlive’s downloads",
      "https://kdenlive.org/download/",
    ],
    [
      "Can Kdenlive edit HDR video?",
      "We haven’t tested HDR. Kdenlive’s manual describes limits on which effects and transitions preserve 10-bit color.\n\nCheck a short export before you promise an HDR delivery.",
      "What the manual says about 10-bit video",
      "https://docs.kdenlive.org/en/exporting/render.html",
    ],
    [
      "Is Kdenlive a good replacement for Final Cut Pro?",
      "It is if you’re leaving the Mac or want something free. You’ll miss the magnetic timeline, finding a shot by describing it, and automatic framing for vertical video.\n\nWe saw Kdenlive’s color wheels on a Mac. Its manual describes multicam editing and object tracking.\n\nExports also took more than twice as long as in Final Cut Pro on our Mac.",
      "How editing works in Kdenlive",
      "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
    ],
    [
      "Is Kdenlive a good replacement for CapCut?",
      "On a computer, yes, if you want more control and don’t mind learning. It has a layout for vertical video, with guides for keeping text in view.\n\nThere’s no phone app and no ready-made videos to fill in, and we couldn’t find a way to make a voice from text.",
      "Vertical video in Kdenlive",
      "https://kdenlive.org/news/releases/25.12.0/",
    ],
    [
      "Is it safe to open a Kdenlive project from someone else?",
      "Update first. Version 26.12 fixed two security holes that a harmful project file could use to damage your files or run code on your computer.\n\nEven then, only open projects from people you trust.",
      "What’s new in Kdenlive 26.12",
      "https://kdenlive.org/news/releases/26.12.0/",
    ],
  ],
};
