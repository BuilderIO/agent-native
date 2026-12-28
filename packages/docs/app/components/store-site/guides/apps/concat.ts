import type { AppGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const concat: AppGuide = {
  id: "concat",
  name: "Concat",
  path: "/apps/reviews/concat/",
  title: "Concat review 2027: Can it replace CapCut for captioned shorts?",
  description:
    "Concat suits people who cut and caption their own videos for free. Keep CapCut if you edit on an iPhone or start with ready-made templates.",
  edition:
    "Tested December 2026 · Concat 0.2.14 beta on Debian 13.7 Linux and Mac",
  choice: "A free, open-source CapCut alternative for captioned shorts",
  reason:
    "Concat can turn a voiceover into captions on your computer. You can correct the words, change their timing and save a separate subtitle file for free.",
  verdict: {
    intro:
      "**Concat** makes it easy to cut and caption short videos on your computer. CapCut is a better fit if you edit on your phone or start from templates.",
    good: [
      "**You can take your captions with you.** Fix mistakes in the caption list beside the video and export the corrected words and timings as an SRT file you can reuse outside Concat.",
      "**You can finish a video without paying.** You don’t need an account. Our standard export and a six-second 4K clip both came out without a visible watermark. On Mac, CapCut can generate captions for free, but exporting a video with them may require Pro.",
      "**Moving a file doesn’t mean rebuilding the edit.** Concat flags the clips that use a video you’ve moved, and locating it once reconnects them all. They stayed connected after we saved and reopened.",
    ],
    bad: [
      "**Subtitles can run past the last shot.** If an imported subtitle file is longer than your edit, the export keeps going over a black screen unless you delete the trailing lines.",
      "**Automatic captions mishear words.** Even with a clear computer voice, Concat got two words wrong (“university” for “universe” and “weights” for “waits”).",
      "**There are no ready-made templates and no current iPhone app.** You build your own templates from existing projects. On phones, Concat is available only for Android.",
    ],
  },
  window: {
    src: "/store-preview/guides/concat-review/aisle-concat.webp",
    width: 2880,
    height: 1800,
    alt: "Concat on Linux with a caption over a store aisle and five video clips on the timeline",
  },
  slides: [
    {
      src: "/store-preview/guides/concat-review/transit-concat.webp",
      alt: "Concat shows a warehouse worker from behind, pink captions, blue shots and two green sound effects",
      credit: [works.intel, works.helicopterAndRain],
    },
    {
      src: "/store-preview/guides/concat-review/aisle-concat.webp",
      alt: "A caption reads “From stockroom to shelf” over rows of white dishes in Concat",
      credit: works.intel,
    },
    {
      src: "/store-preview/guides/concat-review/opening-concat.webp",
      alt: "The words IN TRANSIT above a yellow hard hat, with Concat’s title styles at left",
      credit: works.intel,
    },
    {
      src: "/store-preview/guides/concat-review/tracking-concat.webp",
      alt: "A red pepper has rolled left of a white ring in Concat. Diamonds beside Position X and Y let you set keyframes for the ring.",
      credit: works.intel,
    },
    {
      src: "/store-preview/guides/concat-review/mac-color-concat.webp",
      alt: "Concat on a Mac with a frozen waterfall beside the Lift, Gamma and Gain color wheels",
      credit: [works.fjords, works.macleod],
    },
  ],
  hideOriginalGallery: true,
  headline: "What’s it like to cut a short in Concat?",
  body: "**If you edit in CapCut on a computer, the layout will feel familiar.** The media, text and captions tabs, the preview and the timeline share one window, with a color each for captions, sound and video.\n\nSelect a sound and its volume and fades appear beside the picture. Hide that panel when you want to judge how easy a caption is to read.",
  result:
    "**You can treat each half of a clip differently.** Once you split it, color adjustments stay on the side you edited.",
  snag: "**Pressing Delete can remove the wrong timeline item.** It’s easy to delete a title when you meant to remove a transition, though Undo brings it back.",
  comparison: "Features",
  tradeoff:
    "**A label won’t follow someone by itself.** CapCut can do that automatically, but in Concat you keyframe the position yourself or the label stays put while the subject moves away. Don’t be misled by the Tracking setting under Text, which only changes the space between letters.",
  stories: [
    {
      kind: "images",
      id: "correct-captions",
      heading: "How much work is it to fix automatic captions?",
      body: "**Replace all corrects a repeated mistake in one pass.** If Concat misspells a name throughout the video, you only need to fix it once.\n\nYou can also make them larger or put a dark strip behind them. Style them in the Text panel, because a new style in the caption-generation panel doesn’t change captions you already have.",
      images: [
        {
          label: "Concat, corrected words",
          src: "/store-preview/guides/concat-review/captions-concat.webp",
          alt: "Four corrected captions beside the rocket, with Replace all above them and Export SRT at left",
        },
        {
          label: "Concat, after reopening",
          src: "/store-preview/guides/concat-review/restyle-concat.webp",
          alt: "The corrected word “universe” in larger type on a dark translucent strip across the rocket",
        },
      ],
      credit: [...creditParts([works.hubbleDeepField])],
    },
    {
      kind: "story",
      id: "join-clips",
      heading: "Can you line up and preview several clips on the timeline?",
      blocks: [
        {
          text: [
            "**Yes. Dragging clips onto track V1 snaps them back-to-back in order.** Scrubbing the playhead across the sequence previews each shot immediately, and selecting clips on the track lets you clear them when you want to start over.",
          ],
        },
      ],
    },
    {
      kind: "images",
      id: "speed-curves",
      heading: "What happens to your edit when you change a clip’s speed?",
      body: "When we changed the speed of a voiceover, its captions moved with the audio on the timeline. We haven’t checked the timing by ear.\n\n**Speeding up a clip can leave a gap before the next one.** You may have to drag the next clip back into place.",
      images: [
        {
          label: "Concat, voiceover",
          src: "/store-preview/guides/concat-review/curve-concat.webp",
          alt: "The Hero speed curve dips in the middle beside a highlighted caption over the launch pad",
        },
        {
          label: "Concat, gap after the video",
          src: "/store-preview/guides/concat-review/restored-concat.webp",
          alt: "The selected blue video ends before the final purple photo starts, with the Montage curve open at right",
        },
      ],
      credit: [...creditParts([works.hubbleDeepField])],
    },
    {
      kind: "images",
      id: "vertical-video",
      heading: "Can you make one video for both TikTok and YouTube?",
      body: "**Yes, but expect to reframe it shot by shot.** Wide and vertical clips need enlarging or keyframed zooming and panning to avoid black bars and keep the subject in view.\n\nOur vertical export used animated photos. In a separate project, we used Concat’s MCP tools to export a wide video with a moving inset. We haven’t exported the same project in both shapes or tried real phone footage.",
      images: [
        {
          label: "Concat, vertical crop",
          src: "/store-preview/guides/concat-review/motion-concat.webp",
          alt: "A narrow view of the galaxies with diamonds beside Scale and Position X and two keyframes on the timeline",
        },
        {
          label: "Concat, wide crop",
          src: "/store-preview/guides/concat-review/wide-concat.webp",
          alt: "The enlarged galaxy photo fills the wide frame, with Reduce noise enabled for the selected voice track",
        },
      ],
      credit: [...creditParts([works.hubbleDeepField])],
    },
    {
      kind: "images",
      id: "background-removal",
      heading: "Can you place a picture over your video in Concat?",
      body: "**Yes, with a photo or a second video.** Our circular photo mask stayed in place after reopening.\n\nUsing Concat’s MCP tools, we put a smaller video in the top right corner of another one. The layout survived reopening, and both videos played in the exported MP4. We haven’t tested a live webcam.\n\n**Don’t count on Concat to clean up an uneven background.** Color keying left streaks along edges on an uneven sky in our test, though we could remove a green background in a separate export. Automatic cutout also isolated a person.",
      images: [
        {
          label: "Concat, circular mask",
          src: "/store-preview/guides/concat-review/inset-concat.webp",
          alt: "A circle of galaxies layered over the top of the rocket with the blue sky still in place",
        },
      ],
      credit: [...creditParts([works.hubbleDeepField])],
    },
  ],
  compatibility: {
    heading: "Can I keep working on a CapCut project in Concat?",
    table: {
      rowLabel: "What you bring",
      takeaway:
        "A finished video can move between the two apps, but we found no way to send an editable timeline back to CapCut.",
      columns: ["Result", "What to expect"],
      rows: [
        {
          app: "CapCut project",
          cells: [
            { status: "partial", text: "One-way import" },
            "Simple cuts survived. In a more complex edit, the clip playing at double speed disappeared.",
          ],
        },
        {
          app: "Source files",
          cells: [
            { status: "verified", text: "20 of 20" },
            "Edits across all 20 video, photo, audio and subtitle files survived reopening and MP4 export. **Audio sync wasn’t checked** because the video clips had no usable audio.",
          ],
        },
        {
          app: "Finished MP4",
          cells: [
            { status: "verified", text: "Worked once" },
            "Rendered MP4s can pass back and forth between Concat and CapCut. Save captions as a separate SRT file. On Mac, CapCut may require Pro to save the SRT file.",
          ],
        },
      ],
      caption:
        "We couldn’t find 10 published CapCut projects with their original media and permission to reuse them. We made 10 in CapCut 10.0.0 with our own synthetic footage, sound and music. We fixed the files and checks before opening them in Concat 0.2.14. All 10 opened and kept our edit after we deleted the middle clip, saved and reopened. Seven passed every check. Two editable titles became smaller and heavier, and a hard cut replaced the Right Flick transition. We didn’t test sending projects back to CapCut.",
    },
    body: "In Concat, choose **File → Open project** and select the project folder itself. Choosing its parent folder gives an error.\n\n**Compare the timeline with CapCut before deleting anything.** Outside the ten scored projects, one edit lost a double-speed clip, effects, transitions, music fades and title styling. In another, the sticker and rectangular mask disappeared. Size and position stayed at their final values instead of changing during playback. If you delete a clip, check for a gap before exporting.",
    evidence: {
      label: "What Concat leaves out on import",
      href: "https://github.com/jub0t/Concat/blob/v0.2.14/src/crates/concat-host/src/capcut.rs#L90-L95",
    },
  },
  takeaway:
    "**We’d switch to Concat to correct captions for a voiceover.** Concat lets you correct the captions, put the words on screen and keep a separate subtitle file for the next version.\n\n**Check your mix before sharing.** All three takes played at the right times in one export. We checked timing only, without listening or checking lip sync.\n\n**Keep CapCut if you edit on an iPhone, rely on its phone templates, need automatic motion tracking or share editable projects with other CapCut users.**",
  activity:
    "Concat first came out in August 2026. It had **a public release in September, October and November**, its first three full months. That’s a short history for a beta.",
  method: [
    [
      "We used Concat’s desktop window on Debian 13.7 Linux for the edits and file checks. We tried automatic captions, subtitle files, speed curves, keyframes, a dissolve and vertical export.",
    ],
    [
      "On a Mac we opened projects built by script, checked the template gallery and color wheels and exported a travel film. We used the makers’ documentation for the remaining features and for CapCut.",
    ],
    [
      "On Linux, a tool sent mouse clicks and keystrokes to Concat. We moved one source file in a separate sample project and reconnected both uses with Locate.",
    ],
    [
      "For the 20 public files (12 videos, three photos, four audio files and one subtitle file), we reopened both edits and inspected the exports in the app. Scripts checked individual frames, the duration of each export and the waveforms of the four sound effects.",
    ],
    [
      "Six video excerpts had no audio track and six had silent tracks. The Linux machine had no audio output.",
    ],
    [
      "In a project we made in CapCut 10.0.0 outside the ten scored projects, Concat 0.2.14 lost a sticker and a rectangular mask. Scale and position keyframes became fixed at their final values. Deleting the middle clip left a gap. After saving, quitting and reopening, we could still edit the clips and change their size and position. No warning appeared in the first eight seconds. We didn’t check other mask shapes.\n\nWith audio tracks in the source clips, Concat exported a 20.28-second MP4 that matched its preview at four points. The double-speed clip was missing. With no audio tracks in the source videos, export failed.\n\nOn Mac, Concat 0.2.14 kept all three speech takes within 0.1 ms of their expected positions with effects off. In a separate single-clip export with Reduce noise on, the audio was 25 ms late throughout. We didn’t isolate the cause or listen to the mix.",
    ],
    [
      "On Linux, we checked the controls for titles, stickers and masks against Concat’s published source. Concat confirmed a template save.",
    ],
    [
      "We also imported one unencrypted CapCut-format project made by a script with pycapcut on Linux (five shots, two sound clips and six text blocks). We never opened it in CapCut. An edited title in it survived reopening in Concat, and we didn’t grade the MP4 exchange.",
    ],
    [
      "On a Mac, we opened a three-clip project from CapCut 10.0.0. The Concat video we sent to CapCut was 22 seconds long.",
    ],
    [
      "With the Tiny English speech model, Concat wrote “university” for “universe” and “weights” for “waits.” One 36-second edit with a longer subtitle file came out at 140 seconds. The section pictures show Concat on Linux.",
    ],
    [
      "The one-way import counts partly toward Features. We then checked one rendered trip on a Mac with Concat 0.2.14 and CapCut 10.0.0: Concat’s MP4 into CapCut with a caption file we supplied, a one-second trim and a volume change, and the returned MP4 back into Concat.",
    ],
    [
      "The captions were supplied separately, so that trip shows nothing about a caption export from Concat, and no editable project went either way.",
    ],
    [
      "We checked the beginning, middle and end of the default Mac export for a watermark.\n\nIn Concat 0.2.14 beta on a Mac, we used the app’s scripting interface for two checks. After moving the original project, we filled one template slot with a different clip. Changes to the new project survived a restart and left the template and original untouched. We didn’t share the template across computers.\n\nThe 4K export was a six-second silent H.264 clip without titles or effects. All 150 frames decoded at 3840 × 2160. We checked the start, middle and end for a watermark.",
    ],
    [
      "We wrote and imported the caption lines for In Transit. It uses trimmed and color-adjusted footage from ",
      {
        text: "Intel IoT DevKit",
        href: "https://github.com/intel-iot-devkit/sample-videos/tree/57978890822836f2b4743852f04f62fc511757e4",
      },
      " (",
      {
        text: "CC BY 4.0",
        href: "https://creativecommons.org/licenses/by/4.0/",
      },
      "). The helicopter recording by senorstudy and rain by cognito perceptu came from ",
      {
        text: "Karol J. Piczak’s ESC-10 collection",
        href: "https://github.com/karoldvl/ESC-50/blob/33c8ce9eb2cf0b1c2f8bcf322eb349b6be34dbb6/LICENSE",
      },
      " (",
      {
        text: "CC BY 3.0",
        href: "https://creativecommons.org/licenses/by/3.0/",
      },
      "). We split both sounds in the first edit. Arctic Norway uses edited footage by anotherview (CC BY 3.0) and ",
      {
        text: "Frost Waltz by Kevin MacLeod",
        href: "https://incompetech.com/music/royalty-free/licenses/",
      },
      " (CC BY 4.0).",
    ],
  ],
  original: "capcut",
  notes: {
    captions:
      "Concat’s automatic captions needed two word corrections on a synthetic voice. On Mac, CapCut can generate captions for free, but exporting a video with them may require Pro.",
    templates:
      "CapCut exported our own reusable preset for free. We didn’t try its ready-made designs. In Concat, you can save your own intro and reuse it with new footage. Choose the replacement clip when you create the project. The titles and dissolve stayed editable, and the fixed clip came along even after we moved the original project.",
    ramps:
      "CapCut asked for Pro when we tried to export with the Montage speed curve on Mac. Concat’s Hero speed curve shortened narration and shifted captions automatically. The Montage curve shortened a clip and left a gap before the next photo.",
    green:
      "CapCut removed a green background in a free Mac export. Concat removed a green background in the exported video, but its color key left streaks on an uneven blue sky.",
    cutout:
      "CapCut removed the background from a still picture in the preview but asked for Pro to export it. Concat isolated a person in the exported video.",
    color:
      "Concat has Lift, Gamma and Gain wheels under Adjust. We found no scopes there. CapCut’s scopes are free, but exporting with the color wheels needs Pro.",
    noise:
      "CapCut asked for Pro to export with Reduce noise. The noise level dropped in Concat’s export, but we didn’t judge the sound by ear.",
    steady:
      "CapCut asked for Pro to export stabilized video on Mac. Concat reduced shake in our exported test clip.",
    tracking:
      "CapCut required Pro to export a video with a sticker tracking a moving object. Concat’s Tracking setting only changes letter spacing. We found no automatic motion tracking for stickers, titles or masks, so use position keyframes instead.",
    tts: "CapCut for Mac exported generated speech for free. Concat generated speech after a 366 MB voice download. We didn’t judge voice quality.",
    phone:
      "CapCut offers iPhone and Android versions. Concat has an Android version, but its iPhone builds have stopped.",
    watermark:
      "CapCut exported our plain clip at 1080p and 4K on Mac without a watermark or end card. CapCut says free 4K exports from its website may carry a watermark. We didn’t test the web version. Neither the standard Concat export nor a six-second 4K clip showed a watermark at the start, middle or end.",
    exchange:
      "Concat can open a simple CapCut cut with its clips in order, but we found no way to send an editable timeline back to CapCut.",
    srt: "CapCut imported an SRT on Mac but asked for Pro to export it. Concat imports and exports edited SRT files; remove lines past the last shot or export continues over black.",
    vertical:
      "CapCut exported a vertical video for free without a watermark. Concat switches between vertical, square and wide layouts and exports vertical video, though wide clips need enlarging or keyframed panning to fill a vertical frame.",
    dissolves:
      "Both exported a dissolve. CapCut’s free 1080p export blended the two shots.",
    keyframes:
      "Both let you zoom and pan across shots with keyframes. CapCut exported our zoom for free on Mac.",
  },
  reports: [
    {
      name: "CapCut",
      love: "One desktop editor especially liked **the interface**.",
      miss: "Another wanted **more of the phone app’s tools on desktop**. CapCut’s own help describes a smaller template selection there.",
      quotes: [
        {
          text: "IMO it has the best UI of any video editing software I've used",
          emphasis: "the best UI of any video editing software",
          source: "Hacker News, July 2025",
          href: "https://news.ycombinator.com/item?id=44708451",
        },
        {
          text: "their desktop app is missing a bunch of features the mobile app has",
          emphasis: "desktop app is missing a bunch of features",
          source: "Hacker News, October 2025",
          href: "https://news.ycombinator.com/item?id=45754836",
        },
      ],
    },
    {
      name: "Concat",
      love: "One editor praised **how smoothly Concat ran on an older computer**.",
      miss: "The same editor wanted **more ready-made animations** for social videos.",
      quotes: [
        {
          text: "super fast, lightweight, and runs smoothly even on older hardware",
          emphasis: "super fast, lightweight, and runs smoothly",
          source: "GitHub, December 2026",
          href: "https://github.com/jub0t/Concat/issues/1016",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I bring my CapCut captions into Concat?",
      "**Import your SRT file into Concat’s Captions panel.** If you still need the file, choose Captions or Caption export in CapCut’s desktop Export window and select SRT. On Mac, saving it may require Pro. CapCut can leave out text overlays and some imported caption tracks when exporting.",
      "CapCut’s guide to saving subtitles",
      "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
    ],
    [
      "Can Concat caption a video offline?",
      "**Yes, once you’ve downloaded a speech model.** The audio stays on your device, though Concat misheard two words even on a clear synthetic voice.",
      "How Concat makes captions",
      "https://concatapp.com/guides/auto-captions",
    ],
    [
      "How do I fit a wide shot into a vertical short?",
      "Use **Fill** if you can crop the edges, or fit the entire shot inside the vertical frame with a blurred background. Moving subjects may leave the cropped frame unless you keyframe Position X.",
      "Concat’s vertical video guide",
      "https://concatapp.com/guides/vertical-video",
    ],
    [
      "Does Concat run on my phone or computer?",
      "**Yes, unless it’s an iPhone.** Concat has versions for Windows, Mac, Linux and Android, but no current one for iPhone.",
      "Concat’s system requirements",
      "https://concatapp.com/guides/system-requirements",
    ],
  ],
  studies: {},
};
