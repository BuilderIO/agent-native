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
      "In Concat you can **change the pace of a voiceover without moving each caption by hand**, as we did on Linux. If your first step is choosing a ready-made template on your phone, CapCut’s gallery gives you a head start.",
    good: [
      "**You can take your captions with you.** On Linux we fixed mistakes in a list beside the video and saved the corrected words and timings as an SRT file. That gives you a copy you can use outside Concat.",
      "**You can finish a video without paying.** Concat’s makers say you don’t need an account. We saw no watermark on a travel film we built with a script and exported from the Mac app. CapCut says some caption options can trigger a Pro prompt at export.",
      "**Moving a file doesn’t mean rebuilding the edit.** After we moved a video on Linux, Concat flagged both places we’d used it. Pointing Concat to the file once brought back both clips.",
    ],
    bad: [
      "**Subtitles can run past the last shot.** On Linux we imported a subtitle file longer than the edit. Our script measured a 140-second export for 36 seconds of pictures. Subtitles continued over black. Check where the last line ends.",
      "**Even a clear computer voice fooled it.** On Linux the Tiny English model wrote “university” for “universe” and “weights” for “waits.” Read the whole caption list before posting.",
      "**Plan to build your first layout yourself.** On a Mac, Concat showed an empty template gallery and an option to save a project as a template. On Linux, Concat confirmed it had saved our template. We didn’t try reusing it. CapCut’s help puts its full gallery on phones. Concat lists Android but has no current iPhone build.",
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
      src: "/store-preview/guides/concat-review/aisle-concat.webp",
      alt: "A caption reads “From stockroom to shelf” over rows of white dishes in Concat",
      caption:
        "Concat on Linux. Hide the controls on the right for a larger view of the captions. We wrote and imported these lines for In Transit.",
      credit: {
        text: "Footage by Intel IoT DevKit, CC BY 4.0",
        href: "https://github.com/intel-iot-devkit/sample-videos",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/concat-review/transit-concat.webp",
      alt: "Concat shows a warehouse worker from behind, pink captions, blue shots and two green sound effects",
      caption:
        "The same 33-second edit on Linux. Select a sound to see its level and fades.",
      credit: {
        text: "Footage by Intel IoT DevKit, CC BY 4.0. Helicopter by senorstudy and rain by cognito perceptu via Karol J. Piczak, CC BY 3.0",
        href: "https://github.com/karoldvl/ESC-50/blob/33c8ce9eb2cf0b1c2f8bcf322eb349b6be34dbb6/LICENSE",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/concat-review/opening-concat.webp",
      alt: "The words IN TRANSIT above a yellow hard hat, with Concat’s title styles at left",
      caption:
        "Concat on Linux. The Poster title sits on its own track, so it can disappear before the first caption comes in.",
      credit: {
        text: "Footage by Intel IoT DevKit, CC BY 4.0",
        href: "https://github.com/intel-iot-devkit/sample-videos",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/concat-review/tracking-concat.webp",
      alt: "A red pepper has rolled left of a white ring in Concat. Diamonds beside Position X and Y let you set keyframes for the ring.",
      caption:
        "Concat on Linux. We put a ring around the pepper. As the pepper rolled left, the ring stayed put.",
      credit: {
        text: "Footage by Intel IoT DevKit, CC BY 4.0",
        href: "https://github.com/intel-iot-devkit/sample-videos",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/concat-review/exchange-concat.webp",
      alt: "The IN TRANSIT title selected in Concat after reopening, with its size set to 15% and five shots on the timeline",
      caption:
        "Concat on Linux kept our larger title after we reopened the import. A script made this CapCut-format project. We never opened it in CapCut.",
      credit: {
        text: "Footage by Intel IoT DevKit, CC BY 4.0",
        href: "https://github.com/intel-iot-devkit/sample-videos",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    {
      src: "/store-preview/guides/concat-review/mac-color-concat.webp",
      alt: "Concat on a Mac with a frozen waterfall beside the Lift, Gamma and Gain color wheels",
      caption:
        "On a Mac, we opened a travel film built by script. The Adjust panel puts the color wheels below the sliders.",
      credit: {
        text: "Footage by anotherview, CC BY 3.0. Frost Waltz by Kevin MacLeod, CC BY 4.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
    },
  ],
  headline: "What’s it like to cut a short in Concat?",
  body: "On Linux, you can see an entire short at once. **Follow the pink blocks to see when the words come in**, the green ones for sound and the blue ones for video. Select a sound and its volume and fades appear beside the picture. Hide that panel when you want to judge how easy a caption is to read.",
  result:
    "Once you’ve cut the footage, you can still change the look of a single shot. On Linux we made the sky bluer after a cut. In frames we checked with FFmpeg, the color change stayed on that side of the cut.",
  snag: "Watch which block is selected before pressing Delete. On Linux we meant to remove a transition and took out the title instead. Undo brought it back, but we only spotted the mistake in the exported video.",
  comparison: "Features",
  tradeoff:
    "CapCut’s guide shows how to make a label follow a moving subject. In Concat, **you have to set the positions yourself with keyframes**. On Linux we put a ring around a red pepper. The pepper rolled away and the ring stayed put. The Tracking setting under Text changes the space between letters.",
  stories: [
    {
      kind: "images",
      id: "correct-captions",
      heading: "Can I fix automatic captions without generating them again?",
      body: "Yes. On Linux, **Replace all fixed both mistakes in the captions**. We exported the corrected captions as a separate file, with a start and end time for each line.\n\nFor a line that’s hard to read, select it on the timeline and open Text. We made the words larger and put a translucent background behind them. Both changes survived reopening. Picking Box in the panel that generates captions left the existing words looking the same.",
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
      body: "On Linux, Concat’s Hero curve sped up the beginning and end of our computer voice and slowed down the middle. The narration ended sooner, and the captions shifted with it. We couldn’t listen to check the timing against the spoken words.\n\n**Look at the next cut, too.** The Montage curve shortened the galaxy clip but left the closing photo in place. See the empty space between the last blue clip and the purple photo? Drag the photo left if you want it to start as soon as the video ends.",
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
      body: "Yes, but **check the framing shot by shot**. On Linux we switched a sample project from vertical to square to wide and back. In the wide view, the vertical clip had black bars down the sides. A photo we’d enlarged filled the screen.\n\nThe diamonds beside Scale and Position let us zoom and pan across that photo. We exported the vertical version only. We made these clips from photos, so try a recording from your own phone before you switch.",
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
      body: "For a cutout, try a few frames first. On Linux we used Concat’s eyedropper to remove the blue sky around the launch towers. Most of the blue disappeared, but **streaks remained around the towers**. The sky was uneven. We didn’t try an actual green screen or Concat’s automatic cutout for people.\n\nIf you just want to show a second picture over the first, a mask is simpler. The circular inset shown here stayed in place when we reopened the project.",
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
    body: "**Keep your original if you’ll need to work in CapCut again.** On Linux, Concat opened one unencrypted CapCut-format project that we made with a script and never opened in CapCut. Five shots, two sound clips and six text blocks came through. We enlarged the title, saved the new Concat project and reopened it. The title was still editable at the new size.\n\nIn Concat, choose Open project and select the folder containing draft_content.json. Choosing the folder above it gave us an error. **We found no way to send an editable timeline back to CapCut.** Concat’s import notes say it skips effects, filters, transitions, stickers, keyframes and masks. We didn’t try encrypted or complex projects.\n\nStarting from the original clips is a better bet. On Linux, all 20 public files opened, kept their edits when we reopened the projects and made it into two MP4 exports. They included 12 landscape videos, three photos, four sound recordings and one subtitle file. A script found no usable sound in the video excerpts, so we couldn’t tell whether sound stays in sync with the picture.\n\nOn Linux we also edited and exported **20 separate samples we made ourselves**. Those included a simulated phone rotation and a 4K frame size. We still don’t know how Concat handles real vertical phone recordings, 4K camera footage or HDR.",
    evidence: {
      label: "What Concat leaves out on import",
      href: "https://github.com/jub0t/Concat/blob/v0.2.14/src/crates/concat-host/src/capcut.rs#L90-L95",
    },
  },
  takeaway:
    "**We’d switch for a new short built around a voiceover.** Concat lets you correct the captions, put the words on screen and keep a separate subtitle file for the next version. Try a recording of your own voice first. Our Linux computer had no audio output, so we couldn’t hear the mix, judge noise reduction or check lip sync.\n\n**Keep CapCut if you edit on an iPhone, rely on its phone templates, need automatic motion tracking or share editable projects with other CapCut users.** If you’re midway through a series, try Concat on one new episode before moving the rest.",
  activity:
    "Concat first came out in August 2026. It had a public release in September, October and November, its first three full months. That’s a short history for a beta.",
  feedback:
    "We used Concat’s desktop window on Debian 13.7 Linux for the edits and file checks. We tried automatic captions, subtitle files, speed curves, keyframes, a dissolve and vertical export. On a Mac we opened projects built by script, checked the template gallery and color wheels and exported a travel film. We used the makers’ documentation for the remaining features and for CapCut. We didn’t run CapCut.",
  method: [
    [
      "On Linux, a tool sent mouse clicks and keystrokes to Concat. We moved one source file in a separate sample project and reconnected both uses with Locate. For the 20 public files, we reopened both edits and inspected the exports in the app. Scripts checked individual frames, the duration of each export and the waveforms of the four sound effects. Six video excerpts had no audio track and six had silent tracks. The Linux machine had no audio output. We set fades, mixed music with narration and enabled Reduce noise, but couldn’t listen to the mix or judge noise reduction.",
    ],
    [
      "On Linux, we checked the controls for titles, stickers and masks against Concat’s published source. Concat confirmed a template save. We also imported one unencrypted CapCut-format project made by a script with pycapcut. We never opened it in CapCut. The one-way import counts partly toward Features. We can’t grade Compatibility without checking projects made in CapCut and reopening the edits there.",
    ],
    [
      "The Mac app showed “No templates yet” and offered to save a project as one. We used the default export settings and checked the beginning, middle and end for a watermark. We didn’t compare speed because the Linux machine drew the interface in software and we had no matching CapCut run. User feedback is still ungraded. GitHub issues and discussions don’t count toward User feedback.",
    ],
    [
      "In Transit uses trimmed and color-adjusted footage from ",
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
      "On Linux we corrected two words in Concat’s automatic captions. CapCut says some caption options require Pro. We haven’t verified a free captioned export in CapCut.",
    templates:
      "CapCut offers its full gallery on phones and official templates on desktop. Concat’s Mac gallery was empty. On Linux, Concat confirmed saving our project as a template. We didn’t try reusing it.",
    ramps:
      "In Concat on Linux the Hero speed curve shortened the narration and moved the captions. The Montage curve shortened a video clip and left a gap before the closing photo.",
    green:
      "Both editors document green screen removal. We tried Concat’s color key on an uneven blue sky on Linux. It left streaks around the towers. We didn’t try a green screen.",
    cutout:
      "Both makers describe automatic background removal. We didn’t try either tool on a person.",
    color:
      "CapCut documents color wheels. We saw Lift, Gamma and Gain wheels in Concat’s Adjust panel on a Mac. We couldn’t confirm scopes in either app.",
    noise:
      "Both makers document noise removal. On Linux, we turned on Reduce noise in Concat. That computer had no audio output, so we couldn’t judge how the voice or the mix sounded.",
    steady:
      "Both makers list stabilization. We haven’t compared how well they steady a handheld shot.",
    tracking:
      "In Concat on Linux, Tracking changed the space between letters. We found no way to make a sticker, title or mask follow a moving subject automatically. Use position keyframes instead.",
    tts: "Both editors document turning text into speech. We used FFmpeg to make the voice in our Linux example.",
    phone:
      "CapCut offers iPhone and Android versions. Concat’s guide lists Android and says iPhone builds stopped after 0.2.12.",
    watermark:
      "CapCut says a free 4K web export may carry a watermark. We saw none at the start, middle or end of a film built by script and exported from Concat on a Mac.",
    exchange:
      "On Linux, Concat opened one unencrypted CapCut-format project made by a script and never opened in CapCut. A title edit survived reopening in Concat. We found no way to send the editable timeline back to CapCut.",
    srt: "CapCut documents SRT import on desktop and web. In Concat on Linux we moved imported lines and exported corrected captions. Remove lines that run past the last shot to avoid subtitles over black.",
    vertical:
      "On a Mac we opened a vertical edit built by script. On Linux we switched between vertical, square and wide layouts in Concat and exported a vertical video made from photos.",
    dissolves:
      "On a Mac we opened a film with scripted crossfades. In Concat on Linux we added a dissolve. A frame we checked with FFmpeg showed both shots together.",
    keyframes:
      "In Concat on Linux we used keyframes to zoom and pan across a photo. CapCut documents both movements.",
  },
  reports: [
    {
      name: "CapCut",
      love: "One desktop editor especially liked **the layout**.",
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
      love: "One editor praised **how smoothly Concat ran on an older computer** and liked the way it splits clips.",
      miss: "The same editor wanted **more ready-made animations** for social videos. On Android, another editor struggled to find the font their client required.",
      quotes: [
        {
          text: "super fast, lightweight, and runs smoothly even on older hardware",
          source: "GitHub, December 2026",
          href: "https://github.com/jub0t/Concat/issues/1016",
        },
        {
          text: "now it just opens a basic font and I couldn’t find where to change it",
          source: "GitHub, Android, December 2026",
          href: "https://github.com/jub0t/Concat/discussions/1015",
        },
      ],
    },
  ],
  questions: [
    [
      "Can I bring my CapCut captions into Concat?",
      "**Save the words as an SRT file.** For automatic captions, CapCut’s desktop guide says to open Export, turn on Captions or Caption export and choose SRT if available. Keep your original subtitle files, too. CapCut can leave out text overlays and some imported tracks. In Concat on Linux, we used Import SRT under Captions.",
      "CapCut’s guide to saving subtitles",
      "https://www.capcut.com/resource/how-to-edit-subtitles-in-capcut",
    ],
    [
      "Can Concat caption a video offline?",
      "**Download a speech model first.** Concat’s guide says it then turns speech into text on your device. We tried Tiny English on Linux with a computer voice. Check names and similar-sounding words before you post.",
      "How Concat makes captions",
      "https://concatapp.com/guides/auto-captions",
    ],
    [
      "Can I use my own font in Concat?",
      "On Linux we imported a bold font and the title kept its lettering and outline after reopening. **That font was already installed on the computer.** If you need a client’s typeface, check it on the device you’ll use. An Android user had trouble finding the font control.",
      "The Android editor’s report",
      "https://github.com/jub0t/Concat/discussions/1015",
    ],
    [
      "How do I fit a wide shot into a vertical short?",
      "Concat’s guide recommends **Fill** if you can crop the edges. To keep the entire shot, fit it inside the frame and blur the space behind it. Check whether anyone walks out of the crop.",
      "Concat’s vertical video guide",
      "https://concatapp.com/guides/vertical-video",
    ],
    [
      "Will I lose my Concat edits if I move the footage?",
      "**Try Locate in Missing Media.** On Linux, we moved one file that we’d split into two clips. Locating it once restored both uses. We saved and reopened the project to check the second half.",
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
