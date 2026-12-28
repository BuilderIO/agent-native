import { clipSlide, kdenliveCaptions, kdenlivePlay } from "../clips";
import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const kdenlive: AppGuide = {
  id: "kdenlive",
  name: "Kdenlive",
  path: "/apps/reviews/kdenlive/",
  quickTake:
    "Try **Kdenlive** for films you edit yourself. Allow extra setup time for automatic captions.",
  title: "Kdenlive review: Can it replace Premiere Pro in 2027?",
  description:
    "Kdenlive is a free video editor with color wheels, scopes and captions. See what happens to a Premiere timeline when you open it there.",
  edition:
    "December 2026 · Kdenlive 26.12 · Seen on a Mac, also for Windows and Linux",
  choice: "A free, open-source Adobe Premiere Pro alternative",
  reason:
    "Kdenlive gives you color wheels, scopes and captions without a subscription, on Mac, Windows and Linux. Some editors report crashes.",
  window: {
    src: "/store-preview/guides/kdenlive/main-kdenlive.webp",
    width: 3200,
    height: 2000,
    alt: "A travel film open in Kdenlive, with its clips at the top left, a snowy fjord in the preview, and titles, footage and music on the timeline",
  },
  slides: [
    {
      src: "/store-preview/guides/premiere-pro/audio-kdenlive.webp",
      alt: "Kdenlive with its audio mixer open",
      credit: [works.fjords, works.macleod],
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/kdenlive/main-kdenlive.webp",
      alt: "A travel film open in Kdenlive, with its clips at the top left, a snowy fjord in the preview, and titles, footage and music on the timeline",
      credit: works.fjords,
      width: 3200,
      height: 2000,
    },
    clipSlide(kdenliveCaptions),
    clipSlide(kdenlivePlay),
  ],
  verdict: {
    intro:
      "Finishing a film in **Kdenlive** is easier than handing a client a project they can reopen in Premiere.",
    good: [
      "**It covers the whole edit.** You can trim, switch between cameras, balance color and mix sound in one free app. Nothing waits behind a paid version.",
      "**You can change computers and keep going.** Kdenlive runs on Windows, Mac and Linux. Premiere Pro doesn’t run on Linux, and Final Cut Pro only runs on Apple devices.",
      "**It’s looked after.** Kdenlive published a release every month from December 2025 through November 2026.",
    ],
    bad: [
      "**Some editors report crashes or choppy previews** when they add effects. Kdenlive keeps older copies of your project that you can go back to.",
      "**It’s a poor fit for shared projects.** Kdenlive wouldn’t open our Premiere Pro projects, and none of the timelines we moved between the two came back intact. Its own timelines can also lose titles and color in other editors.",
      "**Automatic captions need a plugin and a speech model.** Object Mask crashed with the packages Kdenlive installed on Mac.",
    ],
  },
  headline: "How does Kdenlive feel next to Premiere Pro?",
  body: "**Like Premiere Pro, Kdenlive has separate workspaces for different jobs.** You can move from sorting footage to cutting, mixing sound and grading color within the same project.",
  result:
    "**The tools you reach for all day are here:** ripple and slip trims, crossfades, animated movement, and sequences you can place inside other sequences.\n\nTo cut between cameras, click the angle you want while the footage plays. In Kdenlive 26.12.0 for Mac, we switched from one angle to the other and back. The exported MP4 kept both cuts.\n\nJumping around a long edit takes patience. There can be a noticeable pause before each new picture.",
  snag: "**Older tutorials can send you to the wrong place**, because Kdenlive reorganized its menus in December 2025.\n\nIf you’re coming from Final Cut Pro, remember that titles and music won’t follow a shot unless you group them with it first.",
  comparison: "Features",
  tradeoff:
    "**You can cut between cameras and edit with lower-resolution copies.** In our Mac test, Kdenlive used the original 4K footage for the final video. Captions made from speech and cutting out a person are there too, but you have to set them up first.\n\n**Sound is where you’ll notice gaps.** The mixer lets you set each track’s volume, but we found no way to record fader moves. Kdenlive can set a mix to the broadcast loudness standard, though we found no loudness meter to check it.",
  notes: {
    prproj:
      "Kdenlive refused the three Premiere Pro projects we tried on a Mac.",
    exchange:
      "None of the 12 timelines we exported from Premiere survived a small edit in Kdenlive intact. Nine already looked wrong when Kdenlive opened them, and the other three came back to Premiere with smaller shots.",
    multicam:
      "In Kdenlive for Mac, clicking an angle during playback made a cut on the timeline.",
    nest: "Kdenlive lets you use one sequence as a clip inside another.",
    captions:
      "Premiere Pro transcribed speech, with some corrections needed. Kdenlive exported captions on Mac after we installed the Speech to Text plugin and added a VOSK model from a ZIP.",
    steady:
      "Kdenlive reduced simulated camera shake by cropping and zooming in.",
    cutout:
      "Premiere Pro outlined a person on one frame. We didn’t test tracking. Kdenlive’s Object Mask crashed on Mac until we installed older packages in Terminal. We didn’t test a moving person.",
    mixer:
      "Kdenlive has a track mixer, but we found no way to record fader moves.",
    srt: "We imported and exported SRT files in Premiere Pro. Kdenlive 26.12 imported and exported a hand-written SRT file. It kept all six captions, their timing, accents and line breaks, adding a trailing space to two lines.",
  },
  compatibility: {
    heading:
      "Can I bring my Premiere Pro or Final Cut Pro projects to Kdenlive?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "**None of the 12 timelines we exported from Premiere came back intact.** Kdenlive didn’t open our Premiere projects or our Final Cut Pro test project either.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "Premiere Pro project (.prproj)",
          cells: [
            { status: "missing", text: "Not supported on Mac" },
            "Ours wouldn’t open. Moving an edit takes an exported timeline, and none of our 12 came back intact.",
          ],
        },
        {
          app: "Final Cut Pro library",
          cells: [
            {
              status: "missing",
              text: "No library import listed",
              source:
                "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
            },
            "We found no documented way to open a Final Cut Pro library directly in Kdenlive.",
          ],
        },
        {
          app: "Final Cut Pro timeline (FCPXML)",
          cells: [
            { status: "missing", text: "Doesn’t open" },
            "Our FCPXML project wouldn’t open. The original footage or a finished movie is what you can bring.",
          ],
        },
        {
          app: "Premiere timelines exported as OpenTimelineIO",
          cells: [
            { status: "missing", text: "0 of 12 intact" },
            "Nine of ours opened with **a missing title, a missing fade** or a picture at the wrong size or place. The other three came back to Premiere with smaller shots.",
          ],
        },
        {
          app: "Kdenlive edit as OpenTimelineIO, opened in FilmCraft",
          cells: [
            { status: "partial", text: "Titles and color lost" },
            "Ours kept its clips and music, but **the titles were empty** and the color adjustments were gone. Three transitions also turned into crossfades.",
          ],
        },
      ],
    },
    body: "**An exported timeline only gets you part of the way.** Premiere Pro can export a timeline as OpenTimelineIO and Kdenlive can open it, but none of ours survived the trip.",
    evidence: {
      label: "How Kdenlive opens and saves timelines",
      href: "https://docs.kdenlive.org/en/user_interface/menu/file_menu.html",
    },
  },
  takeaway:
    "**Choose Kdenlive if you make your own videos from start to finish** and want to stop renting an editor. It’s also the natural next step when a simple editor starts to feel small.\n\n**Stay with Premiere Pro if clients or coworkers send you its projects**, or if your work leans on After Effects. Edits don’t travel safely between the two.\n\n**Stay with Final Cut Pro if you love its magnetic timeline**, because Kdenlive has nothing like it.\n\n**Stay with CapCut if you edit on your phone** or start from its ready-made videos.",
  feedback: "Each app’s user feedback sources are listed with its reports.",
  original: "premiere-pro",
  studies: {},
  method: [
    [
      "Premiere Pro is the reference for its own format, so its Compatibility says Native. Overall leaves it out.",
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
      "In Kdenlive 26.12.0 on a Mac, Automatic (VideoToolBox) kept the proxy at 4K even with the width set to 640 pixels. Switching to x264 gave us a 640 × 360 copy. We put it on the timeline and exported with Use Proxy Clips off. The 4K export kept the original’s fine stripes, which had disappeared in the proxy.\n\nWe turned on Object Mask in Kdenlive 26.12.0 on a Mac. The model installer stopped at “opencv-python required”. Retrying didn’t finish setup. In a fresh profile, the model download also failed. After we added the model manually, mask creation crashed until we installed older packages in Terminal.\n\nFor captions, we installed the Speech to Text plugin with VOSK and added a small English model from a ZIP after the in-app download failed. The exported MP4 showed “sailing” for “sailings” and “key as” for “kiosk” in synthetic speech. One short clip produced no captions until we added silence at the end.\n\nOn a clip with simulated shake, movement between frames fell from 16.1 to 0.4 pixels after stabilization. We didn’t test handheld footage.\n\nFor the backup check, we saved a project with one clip, added a second clip on another track and saved again. The backup matched the first save byte for byte. Opening it left the second file on disk unchanged. In a separate six-second project, we clicked between two angles during playback with the Multicam Tool. We checked the cuts in the saved timeline and compared frames from the exported 1280 × 720 MP4. We didn’t test number keys or automatic alignment. We planned 20 different timelines using public video clips and built them with a script.",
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
      "For the OpenTimelineIO example, we used one 35-second film. We saved it from Kdenlive 26.12 as OpenTimelineIO and opened it with FilmCraft 0.21.1’s command-line tool, without its window. Three transitions became crossfades, and Kdenlive had left the color adjustments out of the file.",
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
      "In a ten-minute project on a Mac mini, each jump along the timeline took more than half a second.",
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
            "**Yes, but setting it up takes patience.** Kdenlive can ",
            {
              text: "listen to your video and write the captions",
              href: "https://docs.kdenlive.org/en/getting_started/configure_kdenlive/configuration_plugins.html",
            },
            " on your own computer. We saw them in the exported MP4.",
          ],
        },
        {
          text: [
            "You can also type captions, or open a caption file someone sends you.",
          ],
        },
        {
          text: [
            "**You can see every caption lined up with the footage.** Pick one and its words and timing open beside the timeline, ready to fix.",
          ],
        },
        {
          text: [
            "**Install the Speech to Text plugin and a speech model first.** We had to add the model from a ZIP. Check the words before exporting.",
          ],
        },
      ],
      credit: [...creditParts([works.tearsOfSteel])],
    },
    {
      kind: "story",
      id: "can-you-trust-kdenlive-with-an-important-project",
      heading: "What can I recover if an edit goes wrong?",
      blocks: [
        {
          text: [
            "**Choose File > Open Backup File to go back to an earlier edit.** In Kdenlive 26.12.0 for Mac, we opened the version from before we added a second clip. The newer version stayed on disk with both clips intact.",
          ],
        },
        {
          text: [
            "One editor has made documentaries in Kdenlive for seven years, and another reported losing work less often than in Premiere Pro. A third reported crashes in earlier versions.",
          ],
        },
        {
          text: [
            "We haven’t tested crash recovery, so we can’t say how much work you’d get back after the last save.",
          ],
        },
      ],
    },
    {
      kind: "story",
      id: "can-kdenlive-do-serious-color-work",
      heading: "Can I grade 10-bit footage without losing color depth?",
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
            "**You can lose the extra color depth of 10-bit footage when you add effects or transitions.** Separate wheels change the shadows, midtones and highlights, and the scopes show what each move does to the picture.",
          ],
        },
        {
          text: [
            "If the brightest parts have already hit the top, you know that brightening the whole shot could wash out a pale sky.",
          ],
        },
        {
          text: [
            "The scopes also help you match the color of two shots. You can also load a ready-made look, called a LUT.",
          ],
        },
        {
          text: [
            "Kdenlive’s export guide says a finished video ",
            {
              text: "keeps that extra depth",
              href: "https://docs.kdenlive.org/en/exporting/render.html",
            },
            " only if you use no effects or transitions, apart from a few marked as safe. That’s a real limit for paid camera work.",
          ],
        },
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
            "**The standard Mac setup failed in our test.** Object Mask crashed when we tried to make a cutout.",
          ],
        },
        {
          text: [
            "We got a mask only after installing older packages in Terminal. We didn’t test a moving person.",
          ],
        },
        {
          text: [
            "**If you have a green screen, use Chroma Key instead.** The replacement background showed up in our exported MP4.",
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
      "**Yes.** It’s open source, made by a small, mostly volunteer team, and paid for by donations.\n\nThere’s no paid version. Premiere Pro costs US$22.99 a month in the United States on a yearly plan, or about $276 a year.",
      "Adobe’s price for Premiere",
      "https://www.adobe.com/products/premiere/plans.html",
    ],
    [
      "Does Kdenlive work on a Mac?",
      "**Yes, on macOS 14.4 or later**, with separate downloads for Apple silicon and Intel Macs. Your Mac may warn you the first time you open it, and Kdenlive’s manual shows what to do.",
      "Kdenlive’s downloads",
      "https://kdenlive.org/download/",
    ],
    [
      "Can Kdenlive edit HDR video?",
      "**We can’t say it’s ready for that.** Many effects and transitions drop 10-bit color, and we haven’t tested HDR.",
      "What the manual says about 10-bit video",
      "https://docs.kdenlive.org/en/exporting/render.html",
    ],
    [
      "Is Kdenlive a good replacement for Final Cut Pro?",
      "**It is if you’re leaving the Mac or want something free.** You’ll miss the magnetic timeline, finding a shot by describing it, and automatic framing for vertical video.\n\nYou keep color wheels, multicam editing and object tracking. A five-minute film took more than twice as long to export as in Final Cut Pro on our Mac.",
      "How editing works in Kdenlive",
      "https://docs.kdenlive.org/en/cutting_and_assembling/editing.html",
    ],
    [
      "Is Kdenlive a good replacement for CapCut?",
      "**On a computer, yes, if you want more control and don’t mind learning.** It has a layout for vertical video, with guides for keeping text in view.\n\nThere’s no phone app and no ready-made videos to fill in, and we couldn’t find a way to make a voice from text.",
      "Vertical video in Kdenlive",
      "https://kdenlive.org/news/releases/25.12.0/",
    ],
    [
      "Is it safe to open a Kdenlive project from someone else?",
      "**Update first.** Version 26.12 fixed two security holes that a harmful project file could use to damage your files or run code on your computer.\n\nEven then, only open projects from people you trust.",
      "What’s new in Kdenlive 26.12",
      "https://kdenlive.org/news/releases/26.12.0/",
    ],
  ],
};
