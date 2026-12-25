import type { OriginalGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const audition: OriginalGuide = {
  slug: "audition",
  name: "Adobe Audition",
  icon: "/store-preview/brands/audition.png",
  plans:
    "Audition comes with an Adobe subscription, on its own or with the rest of Adobe’s apps. You can’t buy it outright. Adobe’s own plans page has the current price.",
  guideLink: "See every Audition alternative",
  slides: [
    {
      src: "/store-preview/guides/audition/audition-main.webp",
      alt: "A narrated episode in Audition’s Multitrack view, with voice clips on one track and music on three others",
      credit: {
        text: "Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
      },
    },
    {
      src: "/store-preview/guides/audition/audition-spectral.webp",
      alt: "Audition’s spectral view of a voice recording, with one of two bright bars selected",
      caption: "Narration: Farthest North, LibriVox, public domain.",
      credit: {
        text: "Narration: Farthest North, LibriVox, public domain.",
      },
    },
    {
      src: "/store-preview/guides/audition/audition-mixer.webp",
      alt: "Audition’s mixer while an episode plays, with the narrator’s meter high and the music lower",
      credit: {
        text: "Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0.",
      },
    },
  ],
  studies: [
    {
      kind: "images",
      id: "soundcraft-music-under-voice",
      heading: "How do you keep music below a voiceover?",
      body: "The white lines show where the music gets quieter under the narration. Move a dot in SoundCraft to adjust a fade. **Clear the selection before exporting the episode.** With one clip selected on the Mac, we got just 20 seconds of a four-minute show.",
      images: [
        {
          label: "SoundCraft",
          src: "/store-preview/guides/audition/soundcraft-main.webp",
          alt: "Volume lines dipping under the narrator’s voice on two music tracks in SoundCraft",
        },
      ],
      credit: [
        "Narration: ",
        {
          text: "Farthest North",
          href: "https://archive.org/details/farthestnorth_2506_librivox",
        },
        ", LibriVox, public domain.",
        " Music: Frost Waltz, Reawakening and Ascending the Vale by ",
        {
          text: "Kevin MacLeod",
          href: "https://incompetech.com",
        },
        ", CC BY 4.0.",
      ],
    },
  ],
  choices: [],
};
