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
      "CapCut writes your captions and starts you off with a template. Concat is a free editor that listens to your video on your own computer, so **can you trust the words, and could you manage without the templates?**",
    good: [
      "**You can take your captions with you.** Fix mistakes in the caption list beside the video and export the corrected words and timings as an SRT file you can reuse outside Concat.",
      "**You can finish a video without paying.** Concat’s documentation says you don’t need an account, and our export had no watermark (we didn’t check 4K). In CapCut, some caption options can trigger a Pro prompt at export.",
      "**Moving a file doesn’t mean rebuilding the edit.** Concat flags the clips that use a video you’ve moved, and locating it once reconnects them.",
    ],
    bad: [
      "**Subtitles can run past the last shot.** If an imported subtitle file is longer than your edit, the export keeps going over a black screen. Remove any lines past the last shot before exporting.",
      "**Automatic captions need proofreading.** Even with a clear computer voice, Concat got a couple of words wrong. Read the whole list before posting.",
      "**Plan to build your first layout yourself.** Concat’s template gallery starts empty, though you can save your own projects as templates (we didn’t test reusing one). CapCut’s full gallery lives on phones, while Concat lists Android and has no current iPhone build.",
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
  headline: "What’s it like to cut a short in Concat?",
  body: "**If you edit in CapCut on a computer, the layout will feel familiar.** The media, text and captions tabs, the preview and the timeline share one window, with a color each for captions, sound and video.\n\nSelect a sound and its volume and fades appear beside the picture. Hide that panel when you want to judge how easy a caption is to read.",
  result:
    "Once you split a clip, color adjustments stay isolated to the side you edited.",
  snag: "Watch which block is selected before pressing Delete. It is easy to mean to remove a transition and delete a title instead; Undo brings it back, though the mistake is easy to miss until export.",
  comparison: "Features",
  tradeoff:
    "CapCut’s guide shows how to make a label follow a moving subject automatically. In Concat, **you have to keyframe the position yourself**, or the label stays put while the subject moves away.\n\nThe Tracking setting under Text only changes the space between letters.",
  stories: [
    {
      kind: "images",
      id: "correct-captions",
      heading: "How much work is it to fix automatic captions?",
      body: "**Not much if Concat gets the same word wrong throughout.** Replace all fixes every one at once, and you can save the corrected captions as an SRT file for another app.\n\nYou can also make them larger or put a dark strip behind them. Style them in the Text panel, because a new style in the caption-generation panel doesn’t change captions you already have.",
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
      kind: "images",
      id: "speed-curves",
      heading: "What happens to your edit when you change a clip’s speed?",
      body: "**Captions keep up with the voice, but you may have to close gaps yourself.** When we sped up and slowed down a narration, its captions shifted to match.\n\nWe haven’t checked the timing by ear.\n\nThe next clip doesn’t move over when one gets shorter. One of our clips left an empty gap after it, so you’d have to drag the next one into place.",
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
      body: "**Yes, but expect to reframe it shot by shot.** In a wide video, vertical clips get black bars at the sides unless you enlarge them.\n\nYou can zoom and pan within a shot to keep the subject in view.\n\nWe’ve only exported a vertical version, and it was made from animated photos, so try a recording from your own phone before you switch.",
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
      body: "**Yes, for a simple inset.** A mask can cut a photo to a circle and set it over the shot.\n\nOurs was still in place after we reopened the project. We haven’t tried it with a second video, such as a webcam recording.\n\n**Don’t count on Concat to replace an uneven background.** It cleared most of a blue sky, but streaks remained around the launch towers.\n\nWe didn’t test an actual green screen or its automatic cutout for people.",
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
            "Our simple project opened with all three clips in order. In a larger one made by a script, the five shots, two sound clips and six text blocks came in, and an edited title survived reopening.",
          ],
        },
        {
          app: "Source files",
          cells: [
            { status: "verified", text: "20 of 20" },
            "Edits to 12 videos, three photos, four audio files and one subtitle file were still there after reopening and in the exported MP4s. The videos had no usable audio, so **check sync with your own footage**.",
          ],
        },
        {
          app: "Finished MP4",
          cells: [
            { status: "verified", text: "Worked once" },
            "A short Concat video opened in CapCut, and Concat opened it again after a trim and a volume change there. Concat’s video export window has no option for a separate caption file, so we brought our own into CapCut.",
          ],
        },
      ],
      caption:
        "Our 18-second edit was the only project we tested that came from CapCut. A script made the Linux example, and we never opened it in CapCut. We couldn’t find 10 published projects with their original media, so we didn’t grade this import. We didn’t grade the MP4 exchange or test encrypted or complex projects, vertical phone footage, 4K camera footage or HDR.",
    },
    body: "**Keep the original CapCut project.** Only the basic cut is likely to come across.\n\nConcat’s import code skips effects, filters, transitions, stickers, keyframes and masks. All three clips from our simple project arrived in order, but deleting the middle one left a gap in the timeline.\n\n**Select the individual project folder.** Choosing its parent folder gives an error.",
    evidence: {
      label: "What Concat leaves out on import",
      href: "https://github.com/jub0t/Concat/blob/v0.2.14/src/crates/concat-host/src/capcut.rs#L90-L95",
    },
  },
  takeaway:
    "**We’d switch for a new short built around a voiceover.** Concat lets you correct the captions, put the words on screen and keep a separate subtitle file for the next version.\n\nTry a recording of your own voice first, because we haven’t listened to a finished mix, judged noise reduction by ear or checked lip sync.\n\n**Keep CapCut if you edit on an iPhone, rely on its phone templates, need automatic motion tracking or share editable projects with other CapCut users.** If you’re midway through a series, try Concat on one new episode before moving the rest.",
  activity:
    "Concat first came out in August 2026. It had **a public release in September, October and November**, its first three full months. That’s a short history for a beta.",
  feedback:
    "We used Concat’s desktop window on Debian 13.7 Linux for the edits and file checks. We tried automatic captions, subtitle files, speed curves, keyframes, a dissolve and vertical export. On a Mac we opened projects built by script, checked the template gallery and color wheels and exported a travel film. We used the makers’ documentation for the remaining features and for CapCut.",
  method: [
    [
      "On Linux, a tool sent mouse clicks and keystrokes to Concat. We moved one source file in a separate sample project and reconnected both uses with Locate.",
    ],
    [
      "For the 20 public files, we reopened both edits and inspected the exports in the app. Scripts checked individual frames, the duration of each export and the waveforms of the four sound effects.",
    ],
    [
      "Six video excerpts had no audio track and six had silent tracks. The Linux machine had no audio output.",
    ],
    [
      "We set fades, mixed music with narration and enabled Reduce noise, but couldn’t listen to the mix or judge noise reduction.",
    ],
    [
      "On Linux, we checked the controls for titles, stickers and masks against Concat’s published source. Concat confirmed a template save.",
    ],
    [
      "We also imported one unencrypted CapCut-format project made by a script with pycapcut on Linux. We never opened it in CapCut.",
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
      "The Mac app showed “No templates yet” and offered to save a project as one. We used the default export settings and checked the beginning, middle and end for a watermark.",
    ],
    [
      "User feedback is still ungraded. GitHub issues and discussions don’t count toward User feedback.",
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
      "Concat’s automatic captions needed two word corrections on a synthetic voice. CapCut says some caption options require Pro; we haven’t verified CapCut’s automatic captions on a free plan.",
    templates:
      "CapCut offers its full gallery on phones and official templates on desktop. Concat’s gallery starts empty; you can save a project as a template, though we didn’t test reusing one.",
    ramps:
      "Concat’s Hero speed curve shortened narration and shifted captions automatically. The Montage curve shortened a clip and left a gap before the next photo.",
    green:
      "Both list green-screen removal. Concat’s color key left streaks on an uneven blue sky; we didn’t test an actual green screen.",
    cutout: "Both list automatic background removal (untested on people).",
    color:
      "Both list color wheels (Concat includes Lift, Gamma and Gain in Adjust); scopes couldn’t be confirmed in either app.",
    noise:
      "Both list noise removal; we turned on Reduce noise in Concat but haven’t listened to the result.",
    steady: "Both list stabilization (untested on handheld footage).",
    tracking:
      "Concat’s Tracking setting only changes letter spacing. We found no automatic motion tracking for stickers, titles or masks, so use position keyframes instead.",
    tts: "Both list text-to-speech (untested in either app).",
    phone:
      "CapCut offers iPhone and Android versions. Concat’s guide lists Android and says iPhone builds stopped after 0.2.12.",
    watermark:
      "CapCut says a free 4K web export may carry a watermark. We saw none at the start, middle or end of a film exported from Concat on a Mac with the default settings. We didn’t check a 4K export for one.",
    exchange:
      "Concat opened our simple CapCut project with all three clips in order. We found no way to send an editable timeline back to CapCut.",
    srt: "CapCut documents SRT import on desktop and web. Concat imports and exports edited SRT files; remove lines past the last shot or export continues over black.",
    vertical:
      "Concat switches between vertical, square and wide layouts and exports vertical video; check framing shot by shot.",
    dissolves: "Both support dissolves (verified in Concat).",
    keyframes:
      "Both support position and scale keyframes to zoom and pan across shots (verified in Concat).",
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
      "**Export your CapCut captions as an SRT file** (where available on desktop) and import that SRT into Concat’s Captions panel. Keep your original subtitle files too, because CapCut can leave out text overlays and some imported tracks.",
      "CapCut’s guide to saving subtitles",
      "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
    ],
    [
      "Can Concat caption a video offline?",
      "**Yes, after downloading a speech model** to transcribe locally on your device (documented). Concat misheard two words from a clear computer voice in our test, so proofread names and similar-sounding words before posting.",
      "How Concat makes captions",
      "https://concatapp.com/guides/auto-captions",
    ],
    [
      "How do I fit a wide shot into a vertical short?",
      "Use **Fill** if you can crop the edges, or fit the entire shot inside the vertical frame with a blurred background. Check whether anyone walks out of the crop.",
      "Concat’s vertical video guide",
      "https://concatapp.com/guides/vertical-video",
    ],
    [
      "Will I lose my Concat edits if I move the footage?",
      "**No, as long as you still have the moved file.** Relocating a moved video once restored both clips that used it in our test, and the links held after saving and reopening the project.",
      "How we checked the edit",
      "#scoring",
    ],
    [
      "Does Concat run on my phone or computer?",
      "Concat lists Windows, Mac, Linux and Android.\n\n**There’s no current iPhone version.**",
      "Concat’s system requirements",
      "https://concatapp.com/guides/system-requirements",
    ],
  ],
  studies: {},
};
