import type { Trial } from "../store-fieldwork";

const fiveRounds = [1, 2, 3, 4, 5];

const premiereNote =
  "Premiere Pro was sometimes much slower to open the project, while its timeline was still filling in. Had every open been one of its quick ones, it would get C (59.1). Its status icon later returns to idle, which we don’t count. With it, Premiere Pro would get D (35.7).";

const kdenliveNote =
  "Kdenlive shows small messages of its own that disappear once everything is loaded. We don’t count them. With the ones at opening and importing, Kdenlive would get D (18.4).";

const shotcutNote =
  "Shotcut’s grade depends on what counts. Its “Opening” message closes by itself, so we don’t count it. With it, Shotcut would get D (30.9). It also depends on a filled cache, as the note above the table says.";

const variedNotes: string[] = [
  "Leaving out any one round doesn’t change any app’s letter.",
];

const jobs = (
  rounds: number[],
  open: number[],
  bringIn: number[],
  jump: number[],
  save: number[],
) => [
  { task: "Open a 10-minute 1080p project", ms: open, rounds },
  {
    task: "Import 10 one-minute clips and a 10-minute soundtrack",
    ms: bringIn,
    rounds,
  },
  {
    task: "Jump to 8 points in a 10-minute edit",
    ms: jump,
    rounds,
    actions: 8 as const,
  },
  { task: "Export 1 minute of 1080p video", ms: save, rounds },
];

const premiereSummary =
  "**FilmCraft for Mac exported a minute of video in under 10 seconds.** Get installs FilmCraft’s web edition. Its export took much longer on a different Mac because it couldn’t use the Mac’s video hardware.";

export const premiereProTrial: Trial = {
  fullGroup: true,
  ownSession: ["Premiere Pro"],
  gradeNotes: {
    "Premiere Pro": premiereNote,
    Kdenlive: kdenliveNote,
    Shotcut: shotcutNote,
  },
  tableNote:
    "Shotcut’s C depends on a filled cache. With an empty cache for every app when opening, Shotcut would get D (35.8), below Premiere Pro.",
  timedAs: { FilmCraft: "FilmCraft for Mac" },
  originalReviewNote:
    "Premiere Pro’s speed grade comes from a separate test with FilmCraft, Kdenlive and Shotcut.",
  scope:
    "All four editors ran five rounds each. The grade uses the middle time.",
  summary: premiereSummary,
  method: [
    "We timed all four editors on the same Mac with the same clips on December 31, 2026. A message that closes by itself doesn’t count, and a double-click counts from the second click. A second AI checker that saw no times agreed on where every step ended. Premiere Pro opened the project in about 1.5 seconds in two rounds and in 5.6 to 8.7 seconds in the other three.",
    "FilmCraft’s web edition ran on another Mac. It opened the project in 1.08 seconds, brought in the footage in 2.52, made the eight jumps in 1.38 and took 119.3 seconds to export. The Premiere Pro, Kdenlive and Shotcut grades come from the test that included Premiere Pro.",
    ...variedNotes,
  ].join(" "),
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/capcut-shotcut/README.md#premiere-pro-speed-test",
  runs: [
    {
      app: "Premiere Pro",
      tasks: jobs(
        fiveRounds,
        [8684.0, 5649.0, 1441.0, 5626.0, 1467.0],
        [1682.0, 1696.0, 1669.0, 1688.0, 1652.0],
        [540.0, 520.0, 555.0, 549.0, 526.0],
        [7628.0, 7609.0, 7529.0, 7659.0, 7599.0],
      ),
    },
    {
      app: "Kdenlive",
      tasks: jobs(
        fiveRounds,
        [2110.0, 2128.0, 2111.0, 2160.0, 2095.0],
        [4252.0, 4064.0, 4049.0, 4114.0, 4176.0],
        [3975.0, 3928.0, 3959.0, 3931.0, 3919.0],
        [9219.0, 9184.0, 9181.0, 9197.0, 9215.0],
      ),
    },
    {
      app: "FilmCraft for Mac",
      tasks: jobs(
        fiveRounds,
        [182.0, 220.0, 186.0, 183.0, 187.0],
        [1057.0, 1056.0, 1081.0, 1081.0, 1085.0],
        [597.0, 590.0, 622.0, 585.0, 599.0],
        [6619.0, 6619.0, 6618.0, 6624.0, 6643.0],
      ),
    },
    {
      app: "Shotcut",
      tasks: jobs(
        fiveRounds,
        [320.0, 305.0, 331.0, 294.0, 332.0],
        [2566.0, 2507.0, 2557.0, 2495.0, 2548.0],
        [2762.0, 2744.0, 2711.0, 2712.0, 2722.0],
        [9048.0, 9037.0, 9067.0, 9072.0, 9078.0],
      ),
    },
  ],
  images: [],
};
