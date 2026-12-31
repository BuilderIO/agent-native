import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const pitchTrial: Trial = {
  fullGroup: true,
  summary:
    "**Pitch opened this 465-slide deck soonest, and Open Slide made the PDF far faster than the others.** In both DeckCraft and Pitch, getting to slide 387 and changing its title each took about a fifth of a second or less. We don’t name a fastest app for pictures. DeckCraft’s grade covers its web edition only.",
  scope:
    "Five rounds of six jobs · Mac · December 31, 2026. This replaces our December 26 test, and the two can’t be compared: the deck has 465 slides instead of 93, there are six jobs instead of three, and two AI readers found each end point in pictures of the screen, where a script did before.",
  method:
    "December 31, 2026 · We tested on one Mac mini with an M4 chip and 16 GB, running macOS 26.6.2 and Chrome 159.0.8154.113. We used Pitch on the web with its free plan, the Open Slide you install from a terminal, version 2.6.0, and DeckCraft’s web edition, version 0.20.0, in the build Get installs. We publish this page and ship that build, and we waited to test until it had our own fix for its slideshow.\n\nThe deck is NASA’s public 93-slide presentation about the Roman Space Telescope, repeated five times: 465 slides, 51.5 MB as PowerPoint. We had used it on December 27, so we knew how that test came out when we picked it. Pitch had already imported it online. DeckCraft opened the PowerPoint file from the Mac. Open Slide can’t open PowerPoint files, so we rebuilt the deck in its own format. Pitch works over the internet, so its times depend on the connection. The other two ran from a small server on the same Mac. The apps took turns for five rounds, and all five count.\n\nEach app’s turn began in a new browser with its caches cleared, on a copy of the deck nobody had edited. Opening starts with the press that picks the deck and ends when slide 1 and the visible previews are finished. For slide 387, we count from the click, or from the Enter key in Open Slide’s command menu, until the slide and its preview are finished. The scrolling or typing to get there isn’t counted. For the title, we pasted a new one of six words. Open Slide’s preview changes only after you press Save, so we added its pasting and saving times. Pasting alone took 0.35 seconds. For pictures, we replaced one on each of slides 1, 3, 10, 11, 15, 19, 23 and 27 and added up the eight waits, plus Open Slide’s one save. The slideshow wait ends when slide 1 is in front with nothing over it. The PDF wait ends when the complete file appears on the Mac.\n\nTwo AI readers on different models looked at full-size pictures of the screen without seeing any times. A third settled differences of more than one picture. A difference of one picture went against DeckCraft.\n\nWe name no fastest app for pictures because the order changes with the finish line. The table counts to the last change: Open Slide 3.31 seconds, DeckCraft 3.71 and Pitch 29.56. Counting only until each new picture was first fully shown gives Pitch 2.95, Open Slide 3.11 and DeckCraft 3.71. Open Slide’s lead over DeckCraft also depends on which picture of the screen we count as the end of its save. One reader counted faint undo and redo buttons that appear afterward, which would make Open Slide’s time 3.96 seconds.\n\nOpen Slide’s slideshow wait includes Chrome’s notice about leaving full screen, which covers part of the slide, and DeckCraft’s includes its own row of controls. After seeing the results, we also noted when slide 1 first appeared: Pitch 0.50 seconds, DeckCraft 0.36 and Open Slide 0.88. We hadn’t planned that, so the grades don’t use it. It would give DeckCraft a C (54.5) instead of a D.\n\nDeckCraft showed a notice about missing fonts until about 10.4 seconds after opening. Like Open Slide’s “Saved” notice, it didn’t count. If it did, DeckCraft’s speed score would be 36.1 instead of 47.3.\n\nPitch makes the PDF on its servers, so its time includes the download, and on the free plan it adds a page of its own. We logged into the Mac for a second during one of Pitch’s pictures in round 1. Leaving that round out doesn’t change the order.",
  gradeNotes: {
    "Open Slide":
      "Slower here to open the deck, reach slide 387, change a title and start the slideshow.",
    Pitch:
      "Pitch works over the internet, so its times depend on your connection.",
    DeckCraft:
      "This would be a C if the slideshow counted from when slide 1 first appeared, which we checked only after seeing the results.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pitch-deck-465/README.md",
  images: [],
  runs: [
    {
      app: "Pitch",
      tasks: [
        {
          task: "Open a 465-slide presentation",
          ms: [
            695.2822265625, 680.013427734375, 678.9755859375, 695.797119140625,
            709.27685546875,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Go to slide 387 of 465",
          ms: [
            208.660400390625, 204.9951171875, 208.80810546875, 176.739990234375,
            182.66455078125,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change a slide title",
          ms: [
            139.300048828125, 125.099853515625, 133.400146484375,
            136.400146484375, 134.099853515625,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace 8 pictures in a 465-slide deck",
          ms: [
            29449.987060546875, 32984.6328125, 30310.9638671875, 27682.796875,
            29562.9755859375,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
        {
          task: "Start the slideshow from slide one",
          ms: [
            589.531982421875, 386.73583984375, 502.359619140625, 420.619140625,
            610.912353515625,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 465 slides as a PDF",
          ms: [
            203218.37866210938, 213144.05517578125, 202459.37158203125,
            239818.24291992188, 210869.96875,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Open Slide",
      tasks: [
        {
          task: "Open a 465-slide presentation",
          ms: [
            4056.342529296875, 4053.709716796875, 4044.239990234375,
            4057.322509765625, 4057.59423828125,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Go to slide 387 of 465",
          ms: [
            1623.800048828125, 1621.300048828125, 1634.89990234375, 1634.5,
            1637.2001953125,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change a slide title",
          ms: [
            1253.71142578125, 1252.115966796875, 1253.64306640625,
            1277.86767578125, 1206.928955078125,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace 8 pictures in a 465-slide deck",
          ms: [
            3307.37451171875, 3203.33203125, 3581.078125, 3386.62109375,
            3288.599609375,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
        {
          task: "Start the slideshow from slide one",
          ms: [
            5566.08544921875, 5530.6982421875, 5545.965087890625,
            5527.737060546875, 5477.814697265625,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 465 slides as a PDF",
          ms: [
            12492.4462890625, 12453.282470703125, 12548.402587890625,
            12602.9482421875, 12510.65673828125,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "DeckCraft",
      tasks: [
        {
          task: "Open a 465-slide presentation",
          ms: [2090.400146484375, 2084.0, 2082.599853515625, 2089.5, 2083.0],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Go to slide 387 of 465",
          ms: [
            97.5380859375, 95.12841796875, 96.159912109375, 114.84521484375,
            97.12841796875,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Change a slide title",
          ms: [
            151.599853515625, 136.300048828125, 150.699951171875,
            141.099853515625, 149.199951171875,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Replace 8 pictures in a 465-slide deck",
          ms: [
            3653.651123046875, 3711.790283203125, 3632.98388671875,
            3838.934814453125, 3706.809814453125,
          ],
          rounds: [1, 2, 3, 4, 5],
          actions: 8,
        },
        {
          task: "Start the slideshow from slide one",
          ms: [
            2589.7158203125, 2589.3193359375, 2600.63525390625, 2607.62109375,
            2589.521240234375,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Export 465 slides as a PDF",
          ms: [
            99829.8125, 100071.98315429688, 100296.3857421875,
            102287.62231445312, 101055.5859375,
          ],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

const longDeckSummary =
  "**With a very long deck, DeckCraft was faster than Pitch at everything except opening it.**";

export const pitchLongDeckTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  metric: "Editing a 465-slide deck",
  scope:
    "A separate test · Three rounds of four jobs · Mac · December 27, 2026",
  gradeNotes: {
    Pitch:
      "Pitch opened the deck fastest, and it was already imported. It took longer at the other three jobs.",
    DeckCraft:
      "DeckCraft’s web edition earned a B here and a D in our December 31 test. That test timed different jobs, including replacing pictures and exporting a PDF. The table shows the grade from that test.",
  },
  summary: longDeckSummary,
  method:
    "December 27, 2026 · We used one 465-slide PowerPoint file in both apps. It repeats our 93-slide deck five times and is 51.5 MB. Both apps ran in Chrome 159.0.8154.113 on a Mac with an M4 chip, 16 GB of memory and macOS 26.6.2.\n\nOpening wasn’t the same work. Pitch opened a deck we’d already imported online, and DeckCraft web 0.20.0 opened the file from the Mac, where DeckCraft itself also ran. Pitch’s times include its servers and our connection.\n\nWe selected all the slides before the clock started. We duplicated them with one shortcut in Pitch and with copy and paste in DeckCraft. Each time ends at the last change in the slide and the slide list. We checked the number of slides after duplicating and undoing.\n\nWe used the middle of three times for each job. We timed opening and jumping again because a wait in our script had got into Pitch’s first times. Pitch’s times for undoing varied by more than 15%, as did DeckCraft’s for jumping and duplicating, so we ran a fourth round to check. Counting it gives the same letters. We didn’t run a fifth, which couldn’t have changed them.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/pitch-deckcraft-465/README.md",
  images: [],
  runs: [
    {
      app: "Pitch",
      tasks: [
        {
          task: "Open a 465-slide deck",
          ms: [932, 958, 973],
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
