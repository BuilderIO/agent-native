import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finalCutPro: OriginalGuide = {
  slug: "final-cut-pro",
  name: "Final Cut Pro",
  icon: "/store-preview/brands/final-cut-pro.png",
  slides: [
    {
      src: "/store-preview/guides/final-cut-pro/main-final-cut-pro.webp",
      alt: "Final Cut Pro open with the Arctic Norway travel film",
      caption:
        "Final Cut Pro. A travel film with titles, crossfades and music.",
      credit: {
        text: "Footage by anotherview, CC BY 3.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/final-cut-pro/color-final-cut-pro.webp",
      alt: "Final Cut Pro with its color tools beside a frozen waterfall",
      caption: "Final Cut Pro. Color controls and scopes beside the shot.",
      credit: {
        text: "Footage by anotherview, CC BY 3.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/final-cut-pro/captions-final-cut-pro.webp",
      alt: "Final Cut Pro with captions on a scene from Tears of Steel",
      caption: "Final Cut Pro. The film’s original subtitles on the timeline.",
      credit: {
        text: "Footage from Tears of Steel, (CC) Blender Foundation, CC BY 3.0",
        href: "https://mango.blender.org/",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/final-cut-pro/audio-final-cut-pro.webp",
      alt: "Final Cut Pro with the music track selected and its volume controls open",
      caption:
        "Final Cut Pro. Volume controls for the music, and its fades on the timeline.",
      credit: {
        text: "Footage by anotherview, CC BY 3.0. Music from Frost Waltz by Kevin MacLeod, CC BY 4.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
      width: 3200,
      height: 2000,
    },
    {
      src: "/store-preview/guides/final-cut-pro/search-final-cut-pro.webp",
      alt: "Final Cut Pro finding clips that match the words climbing stairs",
      caption:
        "Final Cut Pro. Searching footage by what’s in the shot. Picture by Apple.",
      source: "https://www.apple.com/final-cut-pro/",
    },
  ],
  plans:
    "Apple lists Final Cut Pro for Mac at $299.99 in the U.S. Apple Creator Studio includes it for $12.99 a month or $129 a year after a 30-day free trial. Checked December 2026.",
  choices: [
    [
      "Concat",
      "https://github.com/jub0t/Concat",
      "for a magnetic timeline you can switch on, according to Concat’s makers",
    ],
    [
      "Flowblade",
      "https://github.com/jliljebl/flowblade",
      "for a full editor on Linux",
    ],
    [
      "LosslessCut",
      "https://github.com/mifi/lossless-cut",
      "for trimming recordings without re-encoding the video",
    ],
  ],
  guideLink: "Best free Final Cut Pro alternatives in 2027",
  performance: {
    summary:
      "**Final Cut Pro exported our five-minute film in 43 seconds.** Kdenlive took 99 seconds and Shotcut took 186.",
    scope:
      "We ran each task three times on one M5 Pro MacBook Pro. A speed grade takes three comparable tasks. We have only one for these three editors.",
    method:
      "We prepared the test projects beforehand. These projects are for speed only. They say nothing about how well files move between apps. We restarted each app before every round and changed the order each time. An export ends when the finished file stops growing. Opening starts once the file is chosen and confirmed, and ends when the picture and the timeline are on screen. That doesn’t tell you when an app was ready for a click.",
    limits:
      "Final Cut Pro switched to a project in an open library, so we left it out of the opening times. Kdenlive and Shotcut each opened a file and drew about the first minute of the timeline. Kdenlive’s loading box took about 1.2 to 1.3 seconds to fade away. All three exported H.264 at about 20 Mb/s. Your times may differ on another Mac or another film.",
    evidence: "Test details and measurements",
    shortLabels: {
      "Export a five-minute film": "Export",
    },
  },
  studies: [],
};
