import type { Trial } from "../store-fieldwork";
import { filmcraftNote } from "./capcut-performance";

const premiereRounds = [1, 2, 3, 4, 5];

const premiereNote =
  "Premiere Pro’s Progress Dashboard icon changes a second time about five seconds after the project has opened. We left that second change out. With it, Premiere Pro would get D (38.1).";

const kdenliveNote =
  "Kdenlive’s times for opening and importing include small messages of its own that disappear once everything is loaded. Without them, Kdenlive would get D (30.1).";

const variedNotes: string[] = [
  "Premiere Pro opened the project in about 1.5 seconds in two rounds and about 6 seconds in the other three. With its first three rounds alone, it would get C (62.0).",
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

export const premiereProTrial: Trial = {
  fullGroup: true,
  ownSession: ["Premiere Pro"],
  gradeNotes: {
    "Premiere Pro": premiereNote,
    Kdenlive: kdenliveNote,
    FilmCraft: filmcraftNote,
  },
  originalReviewNote:
    "Premiere Pro’s speed grade comes from a separate test with FilmCraft, Kdenlive and Shotcut.",
  originalReviewExtra: { filmcraft: "In that test, FilmCraft got an A." },
  scope:
    "Premiere Pro ran five rounds and the other three editors ran three each. The grade uses the middle time.",
  summary:
    "We timed all four editors on the same Mac with the same clips on December 27, 2026. AI models that saw no times checked where each step ended. Premiere Pro’s fourth round stopped after its last timed step, and we kept its times. Premiere Pro ran five rounds and the other three editors ran three each. The grade uses the middle time. Premiere Pro opened the project in about 1.5 seconds in two rounds and about 6 seconds in the other three. With its first three rounds alone, it would get C (62.0). Premiere Pro’s Progress Dashboard icon changes a second time about five seconds after the project has opened. We left that second change out. With it, Premiere Pro would get D (38.1). Kdenlive’s times for opening and importing include small messages of its own that disappear once everything is loaded. Without them, Kdenlive would get D (30.1). These grades come from the four-editor test that included Premiere Pro. Our FilmCraft, Kdenlive and Shotcut reviews use the earlier CapCut test, which compared a different group of editors.",
  method: [
    "We timed all four editors on the same Mac with the same clips on December 27, 2026. AI models that saw no times checked where each step ended. Premiere Pro’s fourth round stopped after its last timed step, and we kept its times.",
    ...variedNotes,
  ].join(" "),
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/capcut-shotcut/README.md#premiere-pro-speed-test",
  runs: [
    {
      app: "Premiere Pro",
      tasks: jobs(
        premiereRounds,
        [
          1552.5601249933243, 5977.496874988079, 1485.3394166231155,
          6267.839625000954, 5913.21304166317,
        ],
        [
          1590.163166642189, 1636.886541724205, 1601.4602916240692,
          1624.5566666722298, 1594.0813750624657,
        ],
        [
          589.6241666674614, 517.8955417275429, 546.1588333845139,
          561.5452916622162, 594.5816251635551,
        ],
        [
          7220.380374908447, 7263.381375014782, 7250.545333325863,
          7264.903000116348, 7241.78483325243,
        ],
      ),
    },
    {
      app: "Kdenlive",
      tasks: jobs(
        [1, 2, 3],
        [4245.491708397865, 4329.503875017166, 4306.199583292007],
        [8598.127708375454, 8994.5237916708, 8631.263083338737],
        [4807.792583227158, 4786.065833389759, 4784.416458368301],
        [9123.211749970913, 9109.418208301067, 9114.058250010014],
      ),
    },
    {
      app: "FilmCraft",
      tasks: jobs(
        [1, 2, 3],
        [269.9547083377838, 278.0751665830612, 259.93495839834213],
        [969.4022499918938, 963.6224166750908, 967.8394584059715],
        [717.9275832772255, 688.8500000238419, 666.3117082715034],
        [6638.090208292007, 6641.764541625977, 6640.544791698456],
      ),
    },
    {
      app: "Shotcut",
      tasks: jobs(
        [1, 2, 3],
        [4907.117791652679, 5011.780375003815, 5386.672541618347],
        [2409.5849167108536, 2495.98054176569, 2435.7344583272934],
        [3220.578500032425, 3194.7288333177567, 3236.13270843029],
        [8813.230624973774, 8850.50287503004, 8848.41416656971],
      ),
    },
  ],
  images: [],
};
