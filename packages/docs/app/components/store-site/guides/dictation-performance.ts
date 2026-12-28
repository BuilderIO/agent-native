import type { Trial } from "../store-fieldwork";

const summary =
  "Handy showed the final text in under 0.4 seconds after we stopped recording. Wispr Flow took about half a second for the short sentence and just under a second for each longer passage. The speed grade covers only the wait for the finished text after we released the shortcut, across three recordings of different lengths. In all three garden tests, OpenWhispr wrote “overlooking theoking the water” instead of “overlooking the water”. Handy, Hex and Wispr Flow got the words right in all nine tries each. OpenWhispr did so in four of nine.";
export const dictationTrial: Trial = {
  summary,
  fullGroup: true,
  ownSession: ["Wispr Flow"],
  apart: true,
  platform: "mac",
  metric: "Time from stopping dictation to seeing the text",
  scope: "Three recordings, three rounds each · Mac · December 27, 2026",
  method:
    "We played the same three synthetic English recordings through a virtual microphone on one Mac at 48 kHz. Handy 0.10.3 and Hex 3.9.1 used Parakeet Unified English. OpenWhispr 1.12.8 used Ribbon 1 with cleanup off. We started the clock when we released the stop key and stopped on the first screen frame showing the final text in an empty text field. We checked the preceding frame too. Handy, Hex and OpenWhispr each went first once. We tested Wispr Flow 1.6.1959 later on the same M4 Mac mini with the same recordings. The Mac was online throughout. We ignored punctuation, capitalization, spacing and numbers written as digits when checking the words. We used the middle of three times per recording. The recordings lasted 2.822, 64.364 and 66.365 seconds. Recording time is excluded.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/dictation-mac/README.md",
  images: [],
  runs: [
    {
      app: "Handy",
      tasks: [
        {
          task: "Meeting sentence (2.8 seconds)",
          ms: [291.7319583296776, 299.1452499628067, 276.7508749961853],
          rounds: [1, 2, 3],
        },
        {
          task: "Garden description (64 seconds)",
          ms: [353.4935417175293, 355.7624999284744, 347.1421250104904],
          rounds: [1, 2, 3],
        },
        {
          task: "Weekly update (66 seconds)",
          ms: [342.9789583683014, 336.10116666555405, 329.345583319664],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Hex",
      tasks: [
        {
          task: "Meeting sentence (2.8 seconds)",
          ms: [386.78891664743423, 393.98508328199387, 410.7803750038147],
          rounds: [1, 2, 3],
        },
        {
          task: "Garden description (64 seconds)",
          ms: [1354.277499973774, 1388.8760417103767, 1401.699583351612],
          rounds: [1, 2, 3],
        },
        {
          task: "Weekly update (66 seconds)",
          ms: [1386.949458360672, 1421.5957916975021, 1395.3328749537468],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "OpenWhispr",
      tasks: [
        {
          task: "Meeting sentence (2.8 seconds)",
          ms: [1080.0087916254997, 1036.8857083320618, 1087.4306250214577],
          rounds: [1, 2, 3],
        },
        {
          task: "Garden description (64 seconds)",
          ms: [2366.980875015259, 2366.782416641712, 2353.303291618824],
          rounds: [1, 2, 3],
        },
        {
          task: "Weekly update (66 seconds)",
          ms: [2046.8394583463669, 2039.2304166555405, 2053.051291704178],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Wispr Flow",
      tasks: [
        {
          task: "Meeting sentence (2.8 seconds)",
          ms: [488.3208333849907, 487.00066661834717, 546.9831249713898],
          rounds: [1, 2, 3],
        },
        {
          task: "Garden description (64 seconds)",
          ms: [871.6925833821297, 1002.438416659832, 924.1284166574478],
          rounds: [1, 2, 3],
        },
        {
          task: "Weekly update (66 seconds)",
          ms: [920.2604583501816, 886.8642500042915, 912.1290000081062],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
