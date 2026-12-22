import type { AlternativesGuide } from "../types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const sibeliusAlternatives: AlternativesGuide = {
  slug: "sibelius",
  lead: "Sibelius has filled a great many music stands, and the people who know it well can write in it almost without looking. MuseScore Studio asks for nothing, not even for a full orchestra, **so the interesting question is what happens when an orchestra’s worth of music moves from one to the other.**",
  overview:
    "Choose MuseScore Studio if you teach, arrange for a school or community group, or write for more than eight staves without wanting to pay for it. **Stay with Sibelius if a publisher, copyist or ensemble expects Sibelius files**, or your parts are already approved and in rehearsal.",
  original: {
    intro:
      "Sibelius is Avid’s notation software, used to write, print and hand out sheet music. **Its strength is a working habit**: number pad, keyboard, next bar, without your hands ever leaving home.",
    unique:
      "**Your colleagues may already use Sibelius.** Sending the original file to a copyist, a conductor or a publisher who works in it is easier than converting anything.",
    good: "Sibelius keeps parts tied to the full score, so a corrected note is corrected everywhere. You can enter notes from the number pad or play them in on a MIDI keyboard. **Sibelius Ultimate, the top edition, has the full set of controls for how each part looks on the stand**.",
    bad: "**The free edition of Sibelius makes it hard to take your music elsewhere.** It can’t export a PDF, a recording, MIDI or MusicXML, and it stops at eight staves. Bigger scores open, but only to read. Sibelius Artist goes to 24 staves, and an orchestra needs Ultimate.",
    slides: [
      {
        src: "/store-preview/guides/sibelius-alternatives/sibelius-first-main.webp",
        alt: "The free Sibelius First edition showing two pages of a wind octet by Carl Reinecke, dimmed behind a small Welcome to Sibelius window",
        caption:
          "Sibelius First, the free edition, the first time it opens. Close the welcome window and the score is ready to edit. This is Avid’s own picture. Sibelius is a trademark of Avid, which has no connection to this guide.",
        source:
          "https://resources.avid.com/SupportFiles/Sibelius/2025.10/Whats_New_in_Sibelius.pdf",
      },
    ],
  },
  apps: {
    musescore: {
      intro:
        "MuseScore Studio is a free, open-source notation app for Mac, Windows and Linux. **It has no small version and no staff limit**, so a school band and a symphony get the same tools.",
      unique:
        "**MuseScore Studio makes every player’s part by itself.** Open the parts list and they’re already there, linked to the score, ready to export as separate PDFs in one go.",
      good: "MuseScore Studio plays what you write as you write it, and the page looks the way it will print. It takes notes from a MIDI keyboard, and it **shares music with other apps through MusicXML**, so you’re not locked in again.",
      bad: "**MuseScore Studio can’t open Sibelius files directly.** You move music across as MusicXML, which keeps the notes but can shift spacing and page turns. Adding a beat in the middle of a tune doesn’t push the later notes along across the barlines either, which frustrates people who like to sketch first and fix the rhythm later.",
      slides: [
        {
          src: "/store-preview/guides/sibelius-alternatives/musescore-main.webp",
          alt: "The first page of Beethoven’s Grosse Fuge for string quartet open in MuseScore Studio, with palettes of symbols on the left",
          caption:
            "Beethoven’s Grosse Fuge in MuseScore Studio, on the page as it will print. Score from OpenScore, free to reuse under CC0.",
        },
      ],
    },
  },
};
