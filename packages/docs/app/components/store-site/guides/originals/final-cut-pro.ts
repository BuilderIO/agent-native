import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const finalCutPro: OriginalGuide = {
  slug: "final-cut-pro",
  name: "Final Cut Pro",
  icon: "/store-preview/brands/final-cut-pro.png",
  slides: [
    {
      src: "/store-preview/guides/final-cut-pro/main-final-cut-pro.webp",
      alt: "Final Cut Pro with a music film on its Magnetic Timeline, beside a vectorscope and color waveforms",
      caption:
        "Final Cut Pro. Connected clips and sound roles on the Magnetic Timeline. Picture by Apple.",
      source: "https://www.apple.com/final-cut-pro/",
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
      "**Export is where Final Cut Pro pulls ahead.** It finished our five-minute film in 43 seconds. Kdenlive took 99, FilmCraft 100 and Shotcut 186, nearly twice as long as those two. Jumping around is close: all four usually showed the new picture in under a fifth of a second.",
    scope:
      "Three rounds each on one M5 Pro MacBook Pro. We don’t grade speed here, because all four apps share only two of these jobs and a grade takes three.",
    method:
      "On December 22, 2026, we made the same edit from 4K clips in all four apps, as a 1080p film. We restarted each app before every round and changed the order each time. A jump starts when the mouse is pressed on the timeline and ends at the first right picture with all its detail. Each round is the middle of six jumps. An export ends when the finished file stops growing. Opening starts once the file is chosen and confirmed, and ends when the picture and the timeline are on screen. That doesn’t tell you when an app was ready for a click.",
    limits:
      "Final Cut Pro isn’t in the opening times. It switched to a project in a library that was already open, in 0.16 seconds, while the other three opened a file. FilmCraft draws all ten minutes of the project. Kdenlive and Shotcut draw about the first minute, and Kdenlive’s loading box takes until about 1.2 to 1.3 seconds to fade away. All four exported H.264 at about 20 Mb/s, though the bit rate of FilmCraft’s video was about 4% lower than Final Cut Pro’s. This is one film on one Mac, so your times will differ.",
    evidence: "Test details and measurements",
    shortLabels: {
      "Jump to another point": "Jump",
      "Export a five-minute film": "Export",
    },
  },
  studies: [],
};
