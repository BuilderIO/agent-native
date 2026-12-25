import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pitchTrial: Trial = {
  fullGroup: true,
  summary:
    "Open Slide exported the 93-slide deck to PDF in about eight seconds. DeckCraft took 42. Replacing pictures was also quicker in Open Slide, but both opened the deck in about a second. We couldn’t reliably time picture changes in Pitch.",
  method:
    "December 24, 2026 · We tested on a Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2 and Chrome 159. We tested the Open Slide you install from a terminal, version 2.6.0, and DeckCraft’s web edition, version 0.20.0, both from a small server on the same Mac, taking turns. Three rounds count for opening and replacing pictures, and five rounds count for the PDF. DeckCraft opened the PowerPoint file. Open Slide can’t open PowerPoint files, so we rebuilt the deck for it with the same pictures and text. Opening ends when the slide and the previews beside it stop changing. In Open Slide, it starts with the click on the deck. In DeckCraft, it starts when the file is chosen. DeckCraft opened the deck from an editor that was already running, which may help it. Open Slide started from its deck list, freshly loaded. For the pictures, we add up eight waits, each from choosing the file until the slide stops changing. Open Slide’s saving time is included. DeckCraft exports the edited deck without a save. Open Slide uses Chrome’s own printing, and our test browser saved the file without showing the print window, where you would also click Save. The PDFs differ a lot in size, about 73 MB from Open Slide and 414 MB from DeckCraft. During the test, macOS looked for updates for up to two minutes while Pitch had its turn. It didn’t download or install anything. A separate AI reader checked the recorded pictures without seeing any times. In two of nine sequences, both from Pitch, the slide looked finished more than 50 ms before our timer stopped. That’s a fault in our measuring, not in Pitch. We first planned to give no grade at all if one of the three apps failed a check. Our timer got two of Pitch’s steps wrong, so Pitch has no grade. We then decided to compare the other two, before we looked at any times. Moving between slides and opening menus isn’t in the times. A small loading step after the slide has stood still for 3 seconds isn’t in the times either. Our timer can miss the last faint step of a fade, about 17 ms per picture.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pitch-deck-pair/README.md",
  images: [],
  runs: [
    {
      app: "Open Slide",
      tasks: [
        {
          task: "Open a 93-slide deck",
          ms: [902.5010693437653, 905.5639306562953, 913.0868613282219],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace eight pictures",
          ms: [1113.2783125468413, 1099.5250302655622, 1086.6879511871375],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 93 pages as a PDF",
          ms: [
            7768.400625000009, 7789.1233749999665, 7780.9038749998435,
            7783.274542000145, 7791.227541999891,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "DeckCraft",
      tasks: [
        {
          task: "Open a 93-slide deck",
          ms: [1134.4280439374852, 1130.3674130938016, 1134.718663093634],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace eight pictures",
          ms: [3481.736836890457, 3475.348739250214, 3470.3391777339857],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 93 pages as a PDF",
          ms: [
            42016.43299999996, 42033.05420799996, 41945.958916999865,
            42122.21549999993, 42064.26170800021,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
