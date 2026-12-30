import { auditionPerformance } from "../audition-performance";
import type { OriginalGuide } from "../types";
import { creditParts, works } from "../works";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const audition: OriginalGuide = {
  slug: "audition",
  name: "Adobe Audition",
  icon: "/store-preview/brands/audition.png",
  plans:
    "Audition comes with an Adobe subscription, on its own or with the rest of Adobe’s apps. You can’t buy it outright. Adobe’s own plans page has the current price.",
  guideLink: "See every Audition alternative",
  performance: auditionPerformance,
  slides: [
    {
      src: "/store-preview/guides/audition/audition-main.webp",
      alt: "A narrated episode in Audition’s Multitrack view, with voice clips on one track and music on three others",
      credit: works.macleod,
    },
    {
      src: "/store-preview/guides/audition/audition-spectral.webp",
      alt: "Audition’s spectral view of a voice recording, with one of two bright bars selected",
    },
    {
      src: "/store-preview/guides/audition/audition-mixer.webp",
      alt: "Audition’s mixer while an episode plays, with the narrator’s meter high and the music lower",
      credit: works.macleod,
    },
  ],
  studies: [
    {
      kind: "images",
      id: "soundcraft-music-under-voice",
      heading: "How do you keep music below a voiceover?",
      body: "The white lines show where the music gets quieter under the narration. **Move a dot in SoundCraft to adjust a fade.**",
      images: [
        {
          label: "SoundCraft",
          src: "/store-preview/guides/audition/soundcraft-main.webp",
          alt: "Volume lines dipping under the narrator’s voice on two music tracks in SoundCraft",
        },
      ],
      credit: [...creditParts([works.macleod])],
    },
  ],
  choices: [
    {
      name: "REAPER",
      href: "https://www.reaper.fm/purchase.php",
      fit: "for a full multitrack studio, $60 for personal and small-business use; it isn’t open source",
    },
    {
      name: "DaVinci Resolve",
      href: "https://www.blackmagicdesign.com/products/davinciresolve",
      fit: "for the free Fairlight audio tools inside a video editor; it isn’t open source",
    },
    {
      name: "ocenaudio",
      href: "https://www.ocenaudio.com/",
      fit: "for quick edits to a single file, free but not open source",
    },
    {
      name: "GarageBand",
      href: "https://apps.apple.com/us/app/garageband/id682658836?mt=12",
      fit: "for recording and mixing on a Mac, free but not open source",
    },
  ],
};
