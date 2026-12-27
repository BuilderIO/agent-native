import type { Trial } from "../store-fieldwork";

const summary =
  "**PdfCraft saved separate extracts and combined files faster than Acrobat.** You’ll notice the gap when assembling several packets.";
const method =
  "The middle times for extracting pages were 1.7 seconds in PdfCraft and 4.8 in Acrobat. Appending took 2.6 and 7.0 seconds respectively, and rearranging took about seven seconds in both. We timed three jobs in a 600-page PDF on December 26, 2026: saving 56 pages as a new file, adding a 31-page PDF at the end, and turning, deleting and moving pages. Both apps ran on the same Mac mini with 10 cores, 16 GB of memory and macOS 26.6.2. Adobe Acrobat 26.003.22210 ran as a Mac app, with its generative AI features turned off. PdfCraft 0.23.2 ran in Google Chrome 159, signed out, from a copy stored on that Mac. Each app did every job three times, taking turns to go first, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. The time runs from our click until the result is on the screen and has stopped changing. Small late changes count in both apps. A save ends when the saved file stops changing and is complete. We didn’t count anything the app still did on screen after that. We don’t count our own typing or mouse movements. Acrobat asks where new pages should go. We set that to “Last” after each time we started it, before the clock ran. PdfCraft doesn’t ask. It adds new pages after the ones you’ve selected, so we chose “All pages” first, and its response to those two clicks counts. To move 20 pages, PdfCraft needed two clicks for smaller page pictures and one press of Tab. Its response to those counts. A separate AI reader checked the recorded pictures without seeing any times. We didn’t time opening a file, scrolling, search, editing text, forms or signatures. The PDFs are NASA’s “Earth at Night” and “Expanding Our View”. NASA doesn’t endorse this test.";
const limits =
  "This is our second test of these two apps. The first one gave no grade, because the result changed with how we counted two things: the work the apps did between steps, and small late changes on the screen. We then changed our counting rule. We already knew the times from the first test when we did that. We wrote the new rule down before the second test, and we ran both apps again from scratch. No time from the first test is used. Both apps also did some work of their own between our steps, when we weren’t waiting for them. We didn’t add it to the times: about 3.3 seconds in Acrobat while saving pages and up to 1.7 seconds while organizing them, and about 3.3 seconds in PdfCraft while organizing. With that time added, Acrobat would get a D and PdfCraft would keep its A. Our timer watches the screen by comparing pictures. Before the counted rounds, we wanted every comparison in PdfCraft to take 11 thousandths of a second or less. Two were slower, at 11.4 and 13. One in an early Acrobat practice took 24.6. We then changed that rule before the first counted round, without having seen any times: instead of stopping, we work out how much slow comparisons could add to each step and calculate the grades again without it. The most it could add is 0.06 seconds per step in Acrobat and 0.08 in PdfCraft. Taken off, Acrobat gets a C or a D and PdfCraft keeps its A. PdfCraft would then be slightly faster or slightly slower than Acrobat at turning, deleting and moving pages, so that job is too close to name a faster app. Acrobat’s file window opened in the folder where our test saves its own files, so its list grew from 9 entries in round 1 to 15 and 21. From round 2 on, the list no longer fit in the window. PdfCraft’s list always had 5. A longer list can only cost Acrobat time. We noticed this after round 1 and decided, still without seeing times, to calculate again without that step. Both letters stay the same. Some pictures were taken in a signed-in account, so we covered private details with gray boxes before the reader saw them. In 9 of Acrobat’s 105 steps and 3 of PdfCraft’s 96, a box hid the result. For these, a script compared the uncovered pictures and confirmed where our timer stopped. We knew about Acrobat’s nine before the reading. PdfCraft’s three only turned up during it, and we settled how to treat them while the times were still closed. In 14 other steps, a box covered part of a change, so the script decided when the picture had stopped changing. Six steps the first reader couldn’t judge went once to a second reader, who wasn’t told why. We also calculated the grades with the first picture that already looked finished to the reader, even if something small still changed afterward. For the 12 hidden steps, we tried both our timer’s stop and the very first picture. In all eight calculations PdfCraft gets a B, and Acrobat gets a B or a C. With 0.1 seconds free per click or key press, which we had planned at first, both letters stay the same. They also stay the same without any one of the three rounds. We saw no other window over either app while the clock ran, macOS didn’t check for updates during the rounds, and no round was thrown out. The letters compare these two apps only. We timed ONLYOFFICE separately against PdfCraft on different jobs. The two tests use different jobs.";
const closeCall =
  "Close call: counted another way, Acrobat moves to a B or D and PdfCraft to a B, largely because Acrobat keeps making small screen updates for about two seconds per job after its first clicks.";

export const acrobatTrial: Trial = {
  fullGroup: true,
  separateGradeSources: {
    shared: "PdfCraft",
    other: "Adobe Acrobat",
    extra: "ONLYOFFICE Document Editor",
    sentence:
      "ONLYOFFICE’s speed grade comes from a separate PDF test against PdfCraft. PdfCraft keeps its grade from the Acrobat test.",
  },
  gradeNotes: {
    "ONLYOFFICE Document Editor":
      "On a Mac, we compared ONLYOFFICE with PdfCraft on opening a 600-page PDF, jumping between pages and saving after deleting a page.",
    "Adobe Acrobat": closeCall,
    PdfCraft: closeCall,
  },
  untimedReviewNote:
    "Acrobat’s speed grade comes from our comparison with PdfCraft. We timed ONLYOFFICE separately against PdfCraft on different jobs. The two tests use different jobs.",
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/acrobat-pdfcraft/README.md",
  images: [],
  runs: [
    {
      app: "Adobe Acrobat",
      tasks: [
        {
          task: "Save 56 of 600 pages as a new PDF",
          ms: [4756.173125, 4700.380917, 4789.743083],
          rounds: [1, 2, 3],
        },
        {
          task: "Add a 31-page PDF at the end of a 600-page PDF",
          ms: [6996.71225, 6994.949625, 6934.332417],
          rounds: [1, 2, 3],
        },
        {
          task: "Turn, delete and move pages in a 600-page PDF",
          ms: [6966.865, 6922.400875, 6915.141542],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PdfCraft",
      tasks: [
        {
          task: "Save 56 of 600 pages as a new PDF",
          ms: [1610.982667, 1658.49075, 1696.63425],
          rounds: [1, 2, 3],
        },
        {
          task: "Add a 31-page PDF at the end of a 600-page PDF",
          ms: [2703.868458, 2640.062542, 2583.804958],
          rounds: [1, 2, 3],
        },
        {
          task: "Turn, delete and move pages in a 600-page PDF",
          ms: [7442.205, 7378.611917, 7354.742542],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const acrobatPerformance = {
  summary,
  method,
  limits,
  scope:
    "Turning, moving and deleting pages took about the same time in both apps. Both speed grades are close calls.",
  evidence: "How we timed it, and every run",
};

const pdfEditorSummary =
  "**PdfCraft saved the edited book sooner than ONLYOFFICE, by a few seconds.** PdfCraft also opened the big book sooner. ONLYOFFICE was quicker at jumping between pages, but only by a fraction of a second.\n\nONLYOFFICE earned a C and PdfCraft an A on these three jobs. The Acrobat test used different jobs, so its grades aren’t directly comparable.";

export const onlyofficePdfTrial: Trial = {
  graded: true,
  apart: true,
  platform: "mac",
  fullGroup: true,
  metric: "Opening, reading and editing a PDF",
  scope: "Three rounds on one Mac, December 26, 2026",
  summary: pdfEditorSummary,
  method:
    "We ran ONLYOFFICE Desktop Editors 10.0.0 as a Mac app, signed out with the network on. Its helper made connections to destinations we couldn’t identify. PdfCraft 0.23.2 ran from a local copy in Chrome 159, restricted to the local site. We alternated which app went first and used the middle of three times. We chose the single-page edit before timing and checked all 599 remaining pages in each saved PDF. A separate AI reader checked the recorded changes without seeing the times. Removing one page and saving took 1.99 seconds in PdfCraft and 4.59 in ONLYOFFICE, opening the 600-page book took 1.70 against 2.39, and eight page jumps took 1.25 against 0.69. We allow 0.1 seconds per jump in the grade, so both get full credit there; with one allowance for all eight jumps, PdfCraft would get a B and ONLYOFFICE would keep its C.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/onlyoffice-pdfcraft/README.md",
  images: [],
  runs: [
    {
      app: "ONLYOFFICE Document Editor",
      tasks: [
        {
          task: "Open a 600-page PDF",
          ms: [2419.23825, 2378.718292, 2392.763417],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight pages",
          ms: [660.551417, 694.991333, 690.346083],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Delete page 444 and save a new PDF",
          ms: [4562.429167, 4587.606708, 4594.705792],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "PdfCraft",
      tasks: [
        {
          task: "Open a 600-page PDF",
          ms: [1724.843792, 1703.965042, 1699.413917],
          rounds: [1, 2, 3],
        },
        {
          task: "Jump to eight pages",
          ms: [1247.206083, 1202.618042, 1275.297042],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Delete page 444 and save a new PDF",
          ms: [1991.425792, 1970.286292, 2012.7725],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
