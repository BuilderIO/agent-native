import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pitchTrial: Trial = {
  fullGroup: true,
  ownSession: ["DeckCraft"],
  summary:
    "**Open Slide exported the big deck to PDF fastest by far, and Pitch was slowest at replacing pictures.** All three opened the deck quickly. Pitch showed each new picture almost at once, even though the slide kept changing for seconds afterward. DeckCraft’s grade covers its web edition only.",
  method:
    "December 26 and 28, 2026 · We tested on two Mac minis of the same model, each with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2 and Chrome 159.0.8154.113. We used Pitch on the web with its free plan, the Open Slide you install from a terminal, version 2.6.0, and DeckCraft’s web edition, version 0.20.0. Pitch works over the internet, so its times depend on the connection. The other two ran from a small server on the same Mac. All three apps took turns for three rounds on December 26. Pitch’s opening times varied, so it got rounds 4 and 5. Open Slide ran its own afterwards, when we already knew the earlier times, and not in turn with Pitch. DeckCraft’s times come from five rounds by itself on the second Mac on December 28, because the edition Get installs makes PDFs faster than the one we tested first. One run of that first edition on the second Mac came within 2% of its earlier times. All five rounds count for each app. The first three alone would give the same grades. DeckCraft’s C is close to a D: without the time to open the deck, it would get a D. The deck is NASA’s public 31-slide presentation about the Roman Space Telescope, plus two more sets of those slides with mirrored or cropped pictures. We tripled it to make a heavier test than a short everyday presentation. Pitch and DeckCraft got it as a PowerPoint file of about 51 MB, which we had imported into Pitch beforehand. Open Slide can’t open PowerPoint files, so we rebuilt the deck in its own format with the same slides, pictures and text. Opening ends with the last visible change on slide 1 or in the previews you can see beside it. We didn’t wait for all 93 previews. In Pitch and Open Slide, it starts with the click on the deck in the freshly loaded deck list. In DeckCraft, it starts when the file is chosen in an editor that was already running, which may help it. For the pictures, we replaced one on each of slides 1, 3, 10, 11, 15, 19, 23 and 27. The new ones were enlarged NASA pictures with grain added, up to 4.6 MB each. We add up eight waits, each from choosing the file until the slide stops changing. Pitch showed each new picture sharp, then softer, then sharp again, and our time ends with that last change. If we stopped at the first full picture instead, Pitch’s eight waits would add up to about 1.4 seconds rather than 28, and all three grades would stay the same. Open Slide’s saving time is included, until it says “Saved”. Pitch saves by itself and doesn’t show when, so no saving time is in its result. DeckCraft exports the edited deck without a save. For the PDF, we used the edited deck and timed from the last export click until the finished file was in the Downloads folder. Pitch makes the PDF on its own servers, so its time includes the download. We chose its high-quality PDF. On the free plan, it adds a page of its own after the 93 slides. Open Slide uses Chrome’s own printing, and our test browser saved the file without showing the print window, where you would also click Save. The PDFs differ a lot in size: about 73 MB from Open Slide, 305 MB from DeckCraft and 307 MB from Pitch. Before we looked at a round’s times, a script compared the last picture of every opened deck and replaced picture, and every PDF, with our own drawings of the slides. All were right. Moving between slides and opening menus isn’t in the times. The 3 seconds we wait to be sure a slide has stopped changing aren’t in the times either. Our timer can miss the last faint step of a fade, about 17 ms per picture. On December 26, our own checks used up to 12% of one of the ten processor cores, a little more with Pitch than with the others. A log kept about four times a second showed no other program in front of the browser. It could miss something shorter. A check planned beforehand would have given Open Slide a C; we left it out because it takes off more time than some of the waits lasted.",
  gradeNotes: {
    "Open Slide": "Close to a C on a stricter count.",
    Pitch:
      "Pitch works over the internet, so its times depend on your connection. Counted only to the first full picture, Pitch would still get a D.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pitch-deck-pair/README.md",
  images: [],
  runs: [
    {
      app: "Pitch",
      tasks: [
        {
          task: "Open a 93-slide deck to the first slide",
          ms: [
            1089.1349081874978, 1387.9747011718737, 1208.1764531249974,
            1390.3377607343755, 1291.300342765624,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace 8 pictures in a 93-slide deck",
          ms: [
            29563.648977499986, 28901.420999015638, 28208.19820898435,
            26409.07790132809, 27373.046735296877,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
        {
          task: "Export 93 pages as a PDF",
          ms: [
            55267.95725000001, 56553.499083, 58150.81841699997, 71994.237291,
            56716.755542,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Open Slide",
      tasks: [
        {
          task: "Open a 93-slide deck to the first slide",
          ms: [
            914.5711005937501, 905.194379890625, 911.1814550781255,
            901.5837245937491, 916.0400849687503,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace 8 pictures in a 93-slide deck",
          ms: [
            1094.7810751718644, 1135.9620029375255, 1150.018629859369,
            1113.1200175156446, 1112.2594042812452,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
        {
          task: "Export 93 pages as a PDF",
          ms: [
            7761.913792000007, 7767.538625000016, 7770.350875000004,
            7768.007874999981, 7741.650207999977,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "DeckCraft",
      tasks: [
        {
          task: "Open a 93-slide deck to the first slide",
          ms: [
            1121.162045906247, 1127.3524228594033, 1122.9689511874458,
            1122.0605742187472, 1121.9237431562506,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace 8 pictures in a 93-slide deck",
          ms: [
            3369.880030265602, 3348.7801650936017, 3354.8050732655684,
            3311.2431386407698, 3349.5720712812617,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
        {
          task: "Export 93 pages as a PDF",
          ms: [
            26203.598999999987, 26013.95750000002, 26017.743958000094,
            26125.231625000015, 26009.184584000148,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

const longDeckSummary =
  "**With 465 slides, DeckCraft was faster than Pitch at everything except opening the deck.** Duplicating all the slides took DeckCraft 0.4 seconds and Pitch 2.2. Undoing that took 0.3 seconds and 2.2.";

export const pitchLongDeckTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  metric: "Editing a 465-slide deck",
  scope: "Three rounds of four jobs · Mac · December 27, 2026",
  gradeNotes: {
    Pitch:
      "Pitch opened the deck fastest, and it was already imported. It took longer at the other three jobs.",
    DeckCraft:
      "DeckCraft’s web edition earned an A here and a C on the 93-slide deck. That test timed different jobs, including replacing pictures and exporting a PDF. The table shows the grade from that test.",
  },
  summary: longDeckSummary,
  method:
    "December 27, 2026 · We used one 465-slide PowerPoint file in both apps. It repeats our 93-slide deck five times and is 51.5 MB. Both apps ran in Chrome 159.0.8154.113 on a Mac with an M4 chip, 16 GB of memory and macOS 26.6.2.\n\nOpening wasn’t the same work. Pitch opened a deck we’d already imported online, and DeckCraft web 0.20.0 opened the file from the Mac, where DeckCraft itself also ran. Pitch’s times include its servers and our connection.\n\nWe selected all the slides before the clock started. We duplicated them with one shortcut in Pitch and with copy and paste in DeckCraft. Each time ends at the last change in the slide and the slide list. We checked the number of slides after duplicating and undoing.\n\nWe used the middle of three times for each job. We timed opening and jumping again because a wait in our script had got into Pitch’s first times. Pitch’s times for opening and undoing varied by more than 15%, as did DeckCraft’s for jumping and duplicating, so we ran a fourth round to check. Counting it gives the same letters. We didn’t run a fifth, which couldn’t have changed them.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pitch-deckcraft-465/README.md",
  images: [],
  runs: [
    {
      app: "Pitch",
      tasks: [
        {
          task: "Open a 465-slide deck",
          ms: [1495, 1235, 1454],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to slide 465",
          ms: [1613, 1621, 1623],
          rounds: [1, 2, 3],
        },
        {
          task: "Duplicate all 465 slides",
          ms: [2240, 2232, 2261],
          rounds: [1, 2, 3],
        },
        {
          task: "Undo duplicating 465 slides",
          ms: [2132, 2513, 2153],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "DeckCraft",
      tasks: [
        {
          task: "Open a 465-slide deck",
          ms: [1793, 1795, 1834],
          rounds: [1, 2, 3],
        },
        { task: "Jump to slide 465", ms: [583, 659, 527], rounds: [1, 2, 3] },
        {
          task: "Duplicate all 465 slides",
          ms: [403, 474, 422],
          rounds: [1, 2, 3],
        },
        {
          task: "Undo duplicating 465 slides",
          ms: [359, 330, 336],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
