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
      credit: {
        text: "Footage by anotherview, CC BY 3.0. Music from Frost Waltz by Kevin MacLeod, CC BY 4.0",
        href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        license: "https://creativecommons.org/licenses/by/3.0/",
      },
      width: 3200,
      height: 2000,
    },
  ],
  plans:
    "Apple lists Final Cut Pro for Mac at $299.99 in the U.S. Apple Creator Studio includes it for $12.99 a month or $129 a year after a 30-day free trial. Checked December 2026.",
  choices: [
    {
      name: "Concat",
      href: "https://github.com/jub0t/Concat",
      fit: "for a magnetic timeline you can switch on, according to Concat’s makers",
    },
    {
      name: "Flowblade",
      href: "https://github.com/jliljebl/flowblade",
      fit: "for a full editor on Linux",
    },
    {
      name: "LosslessCut",
      href: "https://github.com/mifi/lossless-cut",
      fit: "for trimming recordings without re-encoding the video",
    },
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
  studies: [
    {
      kind: "images",
      id: "shotcut-tracking",
      heading: "Can you keep editing a moving label?",
      body: "**Export a movie for viewing, but keep the original project for revisions.** Our sample FCPXML file didn’t open in Shotcut 26.11.15 on Linux. In a separate clip we ran Motion Tracker on the red cabin. Shotcut’s guide says text can follow that movement, a step we didn’t try.",
      images: [
        {
          label: "Shotcut, the green box is following the cabin",
          src: "/store-preview/guides/shotcut/tracking-shotcut.webp",
          alt: "Shotcut’s Motion Tracker, with a green box over a red cabin beside a snowy stream",
          width: 3200,
          height: 2000,
        },
      ],
      credit: [
        "Footage: ",
        {
          text: "Aerial imagery of fjords and rivers in Arctic Norway",
          href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
        },
        " by anotherview, CC BY 3.0. Music: ",
        {
          text: "Frost Waltz",
          href: "https://incompetech.com/music/royalty-free/licenses/",
        },
        " by Kevin MacLeod, CC BY 4.0.",
      ],
    },
  ],
};
