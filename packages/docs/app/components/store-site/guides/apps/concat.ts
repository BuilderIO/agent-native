import type { AppGuide } from "../types";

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
      "Concat is a free desktop editor for cutting and captioning short videos locally without an account or watermark, and **you can change the pace of a voiceover without moving each caption by hand**. If your workflow starts with ready-made templates on an iPhone, CapCut’s mobile gallery gives you a head start.",
    good: [
      "**You can take your captions with you.** Fix mistakes in the caption list beside the video and export the corrected words and timings as an SRT file you can reuse outside Concat.",
      "**You can finish a video without paying.** Concat requires no account and exports without a watermark. CapCut’s help notes that some caption options can trigger a Pro prompt at export.",
      "**Moving a file doesn’t mean rebuilding the edit.** If you move source footage, Concat flags every clip that uses it, and locating the file once reconnects all of them.",
    ],
    bad: [
      "**Subtitles can run past the last shot.** If an imported subtitle file is longer than your edit, Concat keeps exporting over black until the last line ends. In our test, a 36-second edit exported as 140 seconds. Check where the last line ends before exporting.",
      "**Even a clear synthetic voice fooled it.** The Tiny English speech model wrote “university” for “universe” and “weights” for “waits.” Read the whole caption list before posting.",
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
      credit: {
        text: "Footage by Intel IoT DevKit, CC BY 4.0. Helicopter by senorstudy and rain by cognito perceptu via Karol J. Piczak, CC BY 3.0",
        href: "https://github.com/karoldvl/ESC-50/blob/33c8ce9eb2cf0b1c2f8bcf322eb349b6be34dbb6/LICENSE",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/concat-review/aisle-concat.webp",
      alt: "A caption reads “From stockroom to shelf” over rows of white dishes in Concat",
      credit: {
        text: "Footage by Intel IoT DevKit, CC BY 4.0",
        href: "https://github.com/intel-iot-devkit/sample-videos",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/concat-review/opening-concat.webp",
      alt: "The words IN TRANSIT above a yellow hard hat, with Concat’s title styles at left",
      credit: {
        text: "Footage by Intel IoT DevKit, CC BY 4.0",
        href: "https://github.com/intel-iot-devkit/sample-videos",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/concat-review/tracking-concat.webp",
      alt: "A red pepper has rolled left of a white ring in Concat. Diamonds beside Position X and Y let you set keyframes for the ring.",
      credit: {
        text: "Footage by Intel IoT DevKit, CC BY 4.0",
        href: "https://github.com/intel-iot-devkit/sample-videos",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/concat-review/mac-color-concat.webp",
      alt: "Concat on a Mac with a frozen waterfall beside the Lift, Gamma and Gain color wheels",
      credit: {
        text: "Footage by anotherview, CC BY 3.0. Frost Waltz by Kevin MacLeod, CC BY 4.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
    },
  ],
  headline: "What’s it like to cut a short in Concat?",
  body: "You can see an entire short at once. **Follow the pink blocks to see when the words come in**, the green ones for sound and the blue ones for video. Select a sound and its volume and fades appear beside the picture. Hide that panel when you want to judge how easy a caption is to read.",
  result:
    "Once you’ve split a clip, color adjustments stay isolated to that shot. Changing the color on one side of a cut left the adjacent shot untouched in the exported video.",
  snag: "Watch which block is selected before pressing Delete. It is easy to mean to remove a transition and delete a title instead; Undo brings it back, though the mistake is easy to miss until export.",
  comparison: "Features",
  tradeoff:
    "CapCut’s guide shows how to make a label follow a moving subject automatically. In Concat, **you have to keyframe the position yourself**: a ring placed around a rolling pepper stayed put while the pepper moved away. The Tracking setting under Text only changes the space between letters.",
  stories: [
    {
      kind: "images",
      id: "correct-captions",
      heading: "Can I fix automatic captions without generating them again?",
      body: "Yes. **Replace all fixes repeated caption mistakes at once**, and you can export the corrected words and timings as a separate SRT file.\n\nFor a line that’s hard to read, select it on the timeline and style it in the Text panel. Enlarging the words and adding a translucent background both survived reopening the project. Picking Box in the caption-generation panel left existing captions unchanged.",
      images: [
        {
          label: "Concat on Linux, corrected words",
          src: "/store-preview/guides/concat-review/captions-concat.webp",
          alt: "Four corrected captions beside the rocket, with Replace all above them and Export SRT at left",
        },
        {
          label: "Concat on Linux, after reopening",
          src: "/store-preview/guides/concat-review/restyle-concat.webp",
          alt: "The corrected word “universe” in larger type on a dark translucent strip across the rocket",
        },
      ],
      credit: [
        "Beyond the Cape, made on Linux from public domain photos by ",
        {
          text: "SpaceX",
          href: "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.22.0/skimage/data/rocket.jpg",
        },
        " and ",
        {
          text: "NASA",
          href: "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.22.0/skimage/data/hubble_deep_field.jpg",
        },
        ". We used FFmpeg to animate the photos and generate the voice, then added our own music.",
      ],
    },
    {
      kind: "images",
      id: "speed-curves",
      heading: "What moves when I speed up a clip?",
      body: "Applying Concat’s Hero speed curve sped up the start and end of a voiceover while slowing the middle, and **the captions shifted automatically to match the shorter narration** (our test computer had no audio output, so we couldn’t verify spoken timing by ear).\n\n**Look at the next cut, too.** Shortening a clip with the Montage curve left an empty gap before the closing photo instead of pulling it closed, so drag the next clip left if you want it to start right away.",
      images: [
        {
          label: "Concat on Linux, voiceover",
          src: "/store-preview/guides/concat-review/curve-concat.webp",
          alt: "The Hero speed curve dips in the middle beside a highlighted caption over the launch pad",
        },
        {
          label: "Concat on Linux, gap after the video",
          src: "/store-preview/guides/concat-review/restored-concat.webp",
          alt: "The selected blue video ends before the final purple photo starts, with the Montage curve open at right",
        },
      ],
      credit: [
        "Beyond the Cape, made on Linux from public domain photos by ",
        {
          text: "SpaceX",
          href: "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.22.0/skimage/data/rocket.jpg",
        },
        " and ",
        {
          text: "NASA",
          href: "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.22.0/skimage/data/hubble_deep_field.jpg",
        },
        ". We used FFmpeg to animate the photos and generate the voice, then added our own music.",
      ],
    },
    {
      kind: "images",
      id: "vertical-video",
      heading: "Can I use one edit for vertical and wide video?",
      body: "Yes, but **check the framing shot by shot**. Switching a project between vertical, square and wide layouts left black bars beside vertical clips in wide view, while an enlarged photo filled the frame.\n\nKeyframes on Scale and Position let you zoom and pan to reframe a shot. We exported only the vertical version and tested with animated photos rather than phone footage, so test a recording from your own phone before you switch.",
      images: [
        {
          label: "Concat on Linux, vertical crop",
          src: "/store-preview/guides/concat-review/motion-concat.webp",
          alt: "A narrow view of the galaxies with diamonds beside Scale and Position X and two keyframes on the timeline",
        },
        {
          label: "Concat on Linux, wide crop",
          src: "/store-preview/guides/concat-review/wide-concat.webp",
          alt: "The enlarged galaxy photo fills the wide frame, with Reduce noise enabled for the selected voice track",
        },
      ],
      credit: [
        "Beyond the Cape, made on Linux from public domain photos by ",
        {
          text: "SpaceX",
          href: "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.22.0/skimage/data/rocket.jpg",
        },
        " and ",
        {
          text: "NASA",
          href: "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.22.0/skimage/data/hubble_deep_field.jpg",
        },
        ". We used FFmpeg to animate the photos and generate the voice, then added our own music.",
      ],
    },
    {
      kind: "images",
      id: "background-removal",
      heading: "Can I replace a background?",
      body: "Test a few frames before relying on color keying. Removing an uneven blue sky with Concat’s eyedropper cleared most of it, but **streaks remained around the launch towers**. We didn’t test an actual green screen or Concat’s automatic cutout for people.\n\nIf you just want to show a second picture over the first, a mask is more predictable: a circular inset stayed in place after reopening the project.",
      images: [
        {
          label: "Concat on Linux, circular mask",
          src: "/store-preview/guides/concat-review/inset-concat.webp",
          alt: "A circle of galaxies layered over the top of the rocket with the blue sky still in place",
        },
      ],
      credit: [
        "Beyond the Cape, made on Linux from public domain photos by ",
        {
          text: "SpaceX",
          href: "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.22.0/skimage/data/rocket.jpg",
        },
        " and ",
        {
          text: "NASA",
          href: "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.22.0/skimage/data/hubble_deep_field.jpg",
        },
        ". We used FFmpeg to animate the photos and generate the voice, then added our own music.",
      ],
    },
  ],
  compatibility: {
    heading: "Can I keep working on a CapCut project in Concat?",
    body: "**Keep your original if you’ll need to work in CapCut again.** Concat can open an unencrypted CapCut project one way: in our test (using a generated unencrypted project rather than one saved directly by CapCut), five shots, two sound clips and six text blocks carried over, and an edited title survived saving and reopening. To import one, select the folder containing draft_content.json directly; choosing the parent folder gives an error.\n\n**We found no way to send an editable timeline back to CapCut**, and Concat’s import code skips effects, filters, transitions, stickers, keyframes and masks. We didn’t test encrypted or complex projects.\n\nStarting from your source media is a safer bet. All 20 public test files (12 landscape videos, three photos, four sound recordings and one subtitle file) plus 20 synthetic samples (including simulated phone rotation and 4K frames) opened, kept their edits on reopen and exported to MP4. Because the public video clips had no usable audio track and we didn’t test real vertical phone recordings, 4K camera footage or HDR, check audio sync and your own camera clips before migrating.\n\nFor finished video handoffs, a rendered MP4 round-trip worked: a 22-second MP4 from Concat imported into CapCut, took a one-second trim, a 6 dB volume drop and externally supplied captions, and the re-exported MP4 opened cleanly back in Concat. Concat’s own export dialog offered no separate caption file alongside that export.",
    evidence: {
      label: "What Concat leaves out on import",
      href: "https://github.com/jub0t/Concat/blob/v0.2.14/src/crates/concat-host/src/capcut.rs#L90-L95",
    },
  },
  takeaway:
    "**We’d switch for a new short built around a voiceover.** Concat lets you correct the captions, put the words on screen and keep a separate subtitle file for the next version. Try a recording of your own voice first: our test computer had no audio output, so we couldn’t hear the mix, judge noise reduction or check lip sync.\n\n**Keep CapCut if you edit on an iPhone, rely on its phone templates, need automatic motion tracking or share editable projects with other CapCut users.** If you’re midway through a series, try Concat on one new episode before moving the rest.",
  activity:
    "Concat first came out in August 2026. It had a public release in September, October and November, its first three full months. That’s a short history for a beta.",
  feedback:
    "We used Concat’s desktop window on Debian 13.7 Linux for the edits and file checks. We tried automatic captions, subtitle files, speed curves, keyframes, a dissolve and vertical export. On a Mac we opened projects built by script, checked the template gallery and color wheels and exported a travel film. We used the makers’ documentation for the remaining features and for CapCut.",
  method: [
    [
      "On Linux, a tool sent mouse clicks and keystrokes to Concat. We moved one source file in a separate sample project and reconnected both uses with Locate. For the 20 public files, we reopened both edits and inspected the exports in the app. Scripts checked individual frames, the duration of each export and the waveforms of the four sound effects. Six video excerpts had no audio track and six had silent tracks. The Linux machine had no audio output. We set fades, mixed music with narration and enabled Reduce noise, but couldn’t listen to the mix or judge noise reduction.",
    ],
    [
      "On Linux, we checked the controls for titles, stickers and masks against Concat’s published source. Concat confirmed a template save. We also imported one unencrypted CapCut-format project made by a script with pycapcut. We never opened it in CapCut. The one-way import counts partly toward Features. We then checked one rendered trip on a Mac with Concat 0.2.14 and CapCut 10.0.0: Concat’s MP4 into CapCut with a caption file we supplied, a one-second trim and a volume change, and the returned MP4 back into Concat. The captions were supplied separately, so that trip shows nothing about a caption export from Concat, and no editable project went either way.",
    ],
    [
      "The Mac app showed “No templates yet” and offered to save a project as one. We used the default export settings and checked the beginning, middle and end for a watermark. User feedback is still ungraded. GitHub issues and discussions don’t count toward User feedback.",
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
  credits: [
    {
      text: "The CapCut pictures are CapCut’s own, from its Mac App Store page. We cropped out the headlines and haven’t checked them against the current version.",
    },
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
      "Both editors document green-screen removal. Concat’s color key left streaks around an uneven blue sky; we didn’t test an actual green screen.",
    cutout:
      "Both makers describe automatic background removal. We didn’t try either tool on a person.",
    color:
      "CapCut documents color wheels. Concat includes Lift, Gamma and Gain wheels in its Adjust panel. We couldn’t confirm scopes in either app.",
    noise:
      "Both makers document noise removal. We enabled Reduce noise in Concat, but our test machine had no audio output, so we couldn’t judge how the voice or mix sounded.",
    steady:
      "Both makers list stabilization. We haven’t compared how well they steady a handheld shot.",
    tracking:
      "Concat’s Tracking setting only changes letter spacing. We found no automatic motion tracking for stickers, titles or masks, so use position keyframes instead.",
    tts: "Both editors document turning text into speech; we didn’t test either app’s built-in voice generator.",
    phone:
      "CapCut offers iPhone and Android versions. Concat’s guide lists Android and says iPhone builds stopped after 0.2.12.",
    watermark:
      "CapCut says a free 4K web export may carry a watermark. Concat exported without a watermark.",
    exchange:
      "Concat opened an unencrypted generated CapCut project one way and kept a title edit after reopening. We found no way to send an editable timeline back to CapCut.",
    srt: "CapCut documents SRT import on desktop and web. Concat imports and exports edited SRT files; remove lines past the last shot or export continues over black.",
    vertical:
      "Concat switches between vertical, square and wide layouts and exports vertical video; check framing shot by shot.",
    dissolves:
      "Both editors support crossfades; Concat blended adjacent shots cleanly in exported frames.",
    keyframes:
      "Concat supports position and scale keyframes to zoom and pan across shots. CapCut documents both movements.",
  },
  reports: [
    {
      name: "CapCut",
      love: "One desktop editor especially liked **the interface**.",
      miss: "Another wanted **more of the phone app’s tools on desktop**. CapCut’s own help describes a smaller template selection there.",
      quotes: [
        {
          text: "IMO it has the best UI of any video editing software I've used",
          source: "Hacker News, July 2025",
          href: "https://news.ycombinator.com/item?id=44708451",
        },
        {
          text: "their desktop app is missing a bunch of features the mobile app has",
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
          source: "GitHub, December 2026",
          href: "https://github.com/jub0t/Concat/issues/1016",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I bring my CapCut captions into Concat?",
      "**Save the words as an SRT file.** For automatic captions, CapCut’s desktop guide says to open Export, turn on Captions or Caption export and choose SRT if available. Keep your original subtitle files, too, as CapCut can leave out text overlays and some imported tracks. In Concat, import the SRT file from the Captions panel.",
      "CapCut’s guide to saving subtitles",
      "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
    ],
    [
      "Can Concat caption a video offline?",
      "**Yes, after downloading a speech model.** Concat then transcribes speech locally on your device. Even with a clear synthetic voice, the Tiny English model misheard a few words, so proofread names and similar-sounding words before posting.",
      "How Concat makes captions",
      "https://concatapp.com/guides/auto-captions",
    ],
    [
      "How do I fit a wide shot into a vertical short?",
      "Concat’s guide recommends **Fill** if you can crop the edges. To keep the entire shot, fit it inside the frame and blur the space behind it. Check whether anyone walks out of the crop.",
      "Concat’s vertical video guide",
      "https://concatapp.com/guides/vertical-video",
    ],
    [
      "Will I lose my Concat edits if I move the footage?",
      "**No, locate the moved file once to reconnect every clip.** Choose Locate in Missing Media and point Concat to the moved file; it restores all clips referencing that footage and keeps the links after reopening.",
      "How we checked the edit",
      "#scoring",
    ],
    [
      "Does Concat run on my phone or computer?",
      "Concat lists Windows, Mac, Linux and Android. **There’s no current iPhone version.** On our Mac, the system initially blocked Concat during its signing check, so try opening it before you have a deadline.",
      "Concat’s system requirements",
      "https://concatapp.com/guides/system-requirements",
    ],
  ],
  studies: {},
};
