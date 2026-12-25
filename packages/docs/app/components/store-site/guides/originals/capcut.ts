import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const capcut: OriginalGuide = {
  slug: "capcut",
  name: "CapCut",
  icon: "/store-preview/brands/capcut.png",
  slides: [
    {
      src: "/store-preview/guides/capcut/editor-capcut-by-capcut.webp",
      alt: "CapCut’s desktop editor with a skateboarder in the preview, clips on the left, settings on the right and the timeline below",
      source:
        "https://apps.apple.com/us/app/capcut-video-photo-editor/id1500855883?platform=mac",
      width: 2200,
      height: 1158,
    },
    {
      src: "/store-preview/guides/capcut/captions-capcut-by-capcut.webp",
      alt: "CapCut with a caption over a woman talking and the caption list enlarged on the right",
      source:
        "https://apps.apple.com/us/app/capcut-video-photo-editor/id1500855883?platform=mac",
      width: 2200,
      height: 1158,
    },
  ],
  plans:
    "CapCut has a free plan. On December 22, 2026, we saw Pro listed at $17.99 a month or $149.99 a year on one visit and $19.99 a month or $179.99 a year on another. Sign in to check your price.",
  choices: [
    [
      "LosslessCut",
      "https://github.com/mifi/lossless-cut",
      "for trimming long recordings without losing quality",
    ],
    [
      "OpenReel",
      "https://github.com/Augani/openreel-video",
      "for editing in a desktop browser if you’re comfortable using a beta",
    ],
    [
      "Flowblade",
      "https://github.com/jliljebl/flowblade",
      "for a full editor on Linux",
    ],
    [
      "OpenCut",
      "https://github.com/OpenCut-app/OpenCut",
      "if you want to follow the rewrite of a browser editor. Its earlier working version is archived",
    ],
    [
      "OpenShot",
      "https://github.com/OpenShot/openshot-qt/issues/6291",
      "for Windows, Linux or Intel Macs. The project says its Apple silicon build still needs work",
    ],
  ],
  guideLink: "Best free CapCut alternatives in 2027",
  studies: [
    {
      kind: "images",
      id: "concat-correct-captions",
      heading: "Do caption fixes survive reopening?",
      body: "In Concat on Linux, Replace all fixed both mistakes. We enlarged one line and put a translucent background behind it. **Both changes were still there when we reopened the project.** A separate SRT export carries the corrected words and timing.",
      images: [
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
      id: "concat-speed-curves",
      heading: "What happens at the next cut when you change speed?",
      body: "**Check the gap before the next shot.** Concat’s Montage curve shortened the video but left the closing photo in place. With the Hero curve on a voiceover, the captions moved with the shorter narration. We couldn’t check the sync by ear on that Linux machine.",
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
  ],
};
