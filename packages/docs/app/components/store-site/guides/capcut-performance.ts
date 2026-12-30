import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
export const startScreens =
  "CapCut starts on its home screen and has to build its editor. FilmCraft, Shotcut and Kdenlive start with an empty editor already open.";

export const capcutTrial: Trial = {
  retiming: "retest",
  fullGroup: true,
  scope: "Median times for four jobs · December 28, 2026",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/capcut-shotcut/README.md",
  summary:
    "**CapCut and Concat came out close.** CapCut was the quickest at bringing in footage, jumping between shots and exporting. Concat opened a project fastest, but took longest to bring in footage.\n\nFilmCraft’s web edition took about two minutes to export a one-minute video, where the others took 5 to 9 seconds. In Kdenlive and Shotcut a jump is slow enough to notice when you’re hunting for a shot." +
    "\n\n" +
    startScreens +
    " Concat starts on its home screen and builds its editor when a project opens.",
  method:
    "December 28, 2026 · We tested CapCut 10.0.0, Concat 0.2.14, FilmCraft’s web edition 0.21.1, Shotcut 26.11.15 and Kdenlive 26.12 on a Mac mini with M4 and 16 GB, macOS 26.6.2, with a 1920 × 1200 point screen. Each app did the same four jobs. Jumps and export ran three times. Opening and importing ran five times, because CapCut’s opening and Kdenlive’s import varied by more than 15%. After five rounds they still varied by about 20%. The middle time counts. A tenth of a second per job is free, and for the jumps a tenth of a second per jump. The order of the apps changed each round. We reran the first round in all five apps: Concat crashed when we quit it with its file window open, the macOS crash notice stayed on screen during later jobs, and Concat’s export had used the wrong bitrate. Each app filled the screen width, about 1918 × 959 points. The video preview was about 628 × 353 points in the four Mac apps and 574 × 323 in FilmCraft, which runs in a Chrome window. Importing ends at the last change on screen before it stays still. CapCut: 25 frames a second, hardware encoding and decoding on (its default), no smaller stand-in files, automatic rendering off, full preview, H.264 1080p at 20 Mbit/s, signed out. Shotcut: H.264 with the Mac’s hardware encoder at 20 Mbit/s, the hardware decoder for export turned on (it is off by default), no stand-in files or preview scaling, and a taller timeline so its preview matches CapCut’s size. Kdenlive: 1080p at 25 frames a second, hardware decoding, no stand-in files, full-size preview, H.264 hardware export at 20 Mbit/s with AAC sound at 192 kbit/s. Concat: we set the export rate to 35 Mbit/s, because its files come out below the number you type. FilmCraft: its hardware encoder setting was on, but the web edition encodes in software on one processor core, which is why its export took about two minutes. The exported files averaged 17.4 Mbit/s in CapCut, 15.8 in Concat, 19 in Shotcut and Kdenlive, and 20 in FilmCraft. FilmCraft’s file window opened in the project folder. The File menu, Open Project and folder clicks aren’t timed. With them, opening takes about 2.01 seconds and importing about 2.81, and FilmCraft would still get a D.",
  runs: [
    {
      app: "CapCut",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [1514, 1355, 1365, 1306, 1224],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [1286, 1240, 1306, 1279, 1255],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [476, 483, 485],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [4897, 4855, 4842],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Concat",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [112, 112, 130, 125, 126],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [5234, 5226, 5249, 5239, 5227],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [641, 624, 647],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [7476, 7448, 7482],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "FilmCraft",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [1106, 1111, 1105, 1107, 1103],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [1708, 1735, 1713, 1725, 1752],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [1092, 1122, 1130],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [122086, 121640, 121343],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Shotcut",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [4920, 5443, 5420, 4934, 5023],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [2427, 2423, 2413, 2384, 2394],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [3174, 3182, 3182],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [8813, 8831, 8809],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Kdenlive",
      tasks: [
        {
          task: "Open a 10-minute 1080p project",
          ms: [4407, 4395, 4372, 4421, 4324],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Import 10 one-minute clips and a 10-minute soundtrack",
          ms: [5473, 4541, 4539, 4563, 4646],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to 8 points in a 10-minute edit",
          ms: [5584, 5580, 5635],
          rounds: [1, 2, 3],
          actions: 8,
        },
        {
          task: "Export 1 minute of 1080p video",
          ms: [9104, 9115, 9094],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
  images: [],
};
