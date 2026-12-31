import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const startScreens =
  "CapCut starts on its home screen and has to build its editor. FilmCraft, Shotcut and Kdenlive start with an empty editor already open.";

export const capcutTrial: Trial = {
  fullGroup: true,
  scope: "Median times for four jobs · December 30, 2026",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/capcut-shotcut/README.md",
  gradeNotes: {
    CapCut:
      "We time reopening a project after the app has saved its thumbnails and waveforms. With those deleted, CapCut and Concat would both get a B for speed.",
    Concat:
      "A close call: Concat scored 89.3, and an A needs 90. Its letter rose partly because the rules for when a job ends and our test setup changed, so this doesn’t show Concat got faster.",
    Shotcut:
      "A close call on Overall: on the FilmCraft, Kdenlive and Shotcut reviews, Shotcut scores 49.8, and a C needs 50.",
  },
  summary:
    "**CapCut was the quickest at jumping between shots and exporting.** Concat was quickest at bringing in footage, reopened a recent project almost at once, and got the higher speed grade. Without saved thumbnails and waveforms, Concat and CapCut both get a B.\n\nFilmCraft’s web edition took about two minutes to export a one-minute video, far longer than the others. In Kdenlive and Shotcut a jump is slow enough to notice when you’re hunting for a shot." +
    "\n\n" +
    startScreens +
    " Concat starts on its home screen and builds its editor when a project opens.",
  method:
    "December 30, 2026 · We tested CapCut 10.0.0, Concat 0.2.14, FilmCraft’s web edition 0.21.1, Shotcut 26.11.15 and Kdenlive 26.12 on a Mac mini with M4 and 16 GB, macOS 27.2.1, with a 1920 × 1080 point screen. Each app did the same four jobs. We ran five rounds. One full round was thrown away and repeated because another agent signed in to the Mac. We also dropped jobs that our own status checks overlapped, so opening, importing and exporting count four rounds. Jumps got three extra rounds later that evening for the same reason, and count five. The middle time counts. A tenth of a second per job is free, and for the jumps a tenth of a second per jump. The order of the apps changed each round. Each app filled the screen width, about 1918 × 959 points. The video preview was about 628 × 353 points in CapCut, Concat and Shotcut, 630 × 353 in Kdenlive and 573 × 323 in FilmCraft, which runs in a Chrome window. The pointer was moved to the menu bar after each click or key. A job ends when its result is all on screen. Anything still loading or changing holds the clock. Notices, tooltips, color changes and window repaints don’t. An export ends when the file is finished. AI readers picked each end from screen pictures without seeing any times. CapCut: 25 frames a second, hardware encoding and decoding on (its default), no smaller stand-in files, automatic rendering off, full preview, H.264 1080p at 20 Mbit/s, signed out. Shotcut: H.264 with the Mac’s hardware encoder at 20 Mbit/s, the hardware decoder for export turned on (it is off by default), no stand-in files or preview scaling, and a taller timeline so its preview matches CapCut’s size. Kdenlive: 1080p at 25 frames a second, hardware decoding, no stand-in files, full-size preview, H.264 hardware export at 20 Mbit/s with AAC sound at 192 kbit/s. Concat: we set the export rate to 35 Mbit/s, because its files come out below the number you type. FilmCraft: its hardware encoder setting was on, but the web edition likely encodes in software on one processor core, which would explain why its export took about two minutes. The exported files averaged 17.4 Mbit/s in CapCut, 15.8 in Concat, 19 in Shotcut and Kdenlive, and 20 in FilmCraft. FilmCraft was opened from its Open window, because its Recent list empties when the page reloads. That window opened in the project folder, and the steps that brought it up aren’t timed. We timed the FilmCraft that Agent-Native Desktop 0.2.2425 installs. On December 31, 2026 we checked it against the one in 0.2.2697, then that one against 0.2.2705, on a second Mac mini with M4. In each check every job was within 5%, so the grades stay.",
  runs: [
    {
      app: "CapCut",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [1445, 1377, 1533, 1459],
          rounds: [2, 3, 4, 5],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [1083, 1116, 1080, 1092],
          rounds: [1, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [473, 479, 478, 489, 469],
          rounds: [4, 5, 6, 7, 8],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [4604, 4342, 4628, 4597],
          rounds: [1, 2, 4, 5],
        },
      ],
    },
    {
      app: "Concat",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [125, 130, 129, 124],
          rounds: [2, 3, 4, 5],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [660, 667, 667, 677],
          rounds: [1, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [682, 663, 636, 677, 654],
          rounds: [4, 5, 6, 7, 8],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [7391, 7392, 7393, 7377],
          rounds: [1, 2, 4, 5],
        },
      ],
    },
    {
      app: "FilmCraft",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [1086, 1080, 1060, 1097],
          rounds: [2, 3, 4, 5],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [2082, 2099, 2950, 3400],
          rounds: [1, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [1383, 1380, 1374, 1361, 1412],
          rounds: [4, 5, 6, 7, 8],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [119510, 119558, 118930, 119161],
          rounds: [1, 2, 4, 5],
        },
      ],
    },
    {
      app: "Shotcut",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [3341, 4611, 2926, 7293],
          rounds: [2, 3, 4, 5],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [1626, 1611, 1615, 1605],
          rounds: [1, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [3313, 3310, 3300, 3320, 3301],
          rounds: [4, 5, 6, 7, 8],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [8587, 8584, 8586, 8596],
          rounds: [1, 2, 4, 5],
        },
      ],
    },
    {
      app: "Kdenlive",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [2098, 2114, 2080, 2047],
          rounds: [2, 3, 4, 5],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [4578, 4707, 4807, 4782],
          rounds: [1, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [5680, 5847, 5725, 5786, 5804],
          rounds: [4, 5, 6, 7, 8],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [9217, 9208, 9199, 9215],
          rounds: [1, 2, 4, 5],
        },
      ],
    },
  ],
  images: [],
};
