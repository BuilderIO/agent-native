import { abletonLivePerformance } from "../ableton-live-performance";
import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const abletonLive: OriginalGuide = {
  slug: "ableton-live",
  name: "Ableton Live",
  icon: "/store-preview/brands/ableton-live.png",
  window: {
    src: "/store-preview/guides/ableton-live/ableton-live-12.4.17-mac10.png",
    width: 1920,
    height: 960,
    alt: "Ableton Live’s Arrangement View above the drum editor",
  },
  plans:
    "Ableton Live 12 Intro normally costs $99 once and allows up to 16 tracks. Ableton listed a temporary price of $79 when we checked in December 2026. Standard and Suite are the other editions.",
  performance: abletonLivePerformance,
  guideLink: "See every Ableton Live alternative",
  slides: [
    {
      src: "/store-preview/guides/ableton-live/ableton-live-main.webp",
      alt: "Session View in Ableton Live 12, with a grid of colored clips above a chain of devices",
      caption:
        "Ableton and Live are trademarks of Ableton AG, which has no connection to this guide.",
      source: "https://www.ableton.com/en/press/",
    },
  ],
  studies: [
    {
      kind: "images",
      id: "helio-arpeggios",
      heading: "Can a held chord become a pattern of single notes?",
      body: "Live includes an arpeggiator, while **Helio needs a pattern first.** You can make one from selected notes or add five with the Arpeggio patterns mod.\n\nEach pattern applies to a chord of at least three notes, and Undo restores the original chord.",
      images: [
        {
          label: "Helio with the Arpeggio patterns mod",
          src: "/store-preview/guides/helio/arpeggio-helio.webp",
          alt: "Five arpeggio patterns in a Helio menu, from Alberti to Up and down, beside the notes one of them made",
        },
      ],
    },
  ],
  choices: [
    {
      name: "GarageBand",
      href: "https://apps.apple.com/us/app/garageband/id682658836?mt=12",
      fit: "for making songs on a Mac, free but not open source",
    },
    {
      name: "LMMS",
      href: "https://lmms.io/",
      fit: "for beats and MIDI on Windows, Mac or Linux, free and open source",
    },
    {
      name: "Waveform Free",
      href: "https://www.tracktion.com/products/waveform-free",
      fit: "for a full studio with VST plug-ins, free but not open source",
    },
  ],
};
