import type { Trial } from "../store-fieldwork";

const conductorSummary =
  "**T3 Code showed a very large file in its terminal far sooner than Conductor.** Conductor sometimes reopened the project sooner than T3 Code and sometimes much later. Conductor and T3 Code both cloned it faster than Emdash.\n\nBetween Conductor and Emdash, neither was clearly faster.\n\n**OpenCode Desktop also displayed the file much faster than Conductor.** In that separate comparison, only this one terminal task matched, so it didn’t count toward the grades.";
export const conductorTrial = {
  summary: conductorSummary,
  graded: true,
  fullGroup: true,
  platform: "mac",
  scope: "Three rounds per job · Mac · December 30, 2026",
  method:
    "December 30, 2026 · We used Conductor 0.107.2, T3 Code Beta 0.1.18 and Emdash 1.2.29 on one Mac with an M4, 16 GB of memory and macOS 27.0.1. Nothing was sent to an AI model. Conductor was signed in, T3 Code had no AI provider set up and Emdash used OpenCode 2.6.7.\n\nWe recorded the screen at 60 frames a second. Each job ended at the last large change in the window, or when a button that was still missing appeared just after it, as Conductor’s microphone button does. The quiet time after it, six seconds for cloning and five for the other jobs, doesn’t count. The apps took turns going first.\n\nFor cloning, we copied a 21,501-file project and added up how long each app took to respond to every click and Return until the new project’s chat was ready for typing. Typing and our own pauses don’t count. Conductor needed four inputs and the others five. We used the middle time of three rounds.\n\nFor reopening, we quit the app, waited a minute and timed from a click in the Dock until the cloned project’s chat was ready for typing. We tried this three times in each of three rounds. Conductor reopened the project in about 1 to 2 seconds on some tries and 4 to 6 seconds on others, while T3 Code took 1.7 to 2.8 seconds across its nine tries. For the reopening job only, the times below and the grades use the second try of each round. We don’t know why Conductor’s times vary. We chose those tries after seeing the times, because they are less favorable to our own app. Using every valid reopening try instead, the speed scores are 94.6 rather than 86.2 for T3 Code, 41.5 rather than 34.8 for Emdash and 36.1 rather than 43.6 for Conductor. That would also put Emdash ahead of Conductor on speed, so we don’t call either one faster. We left out two Conductor tries that opened a different project.\n\nT3 Code’s overall score is 89.9, just under the 90 where an A starts. A small highlight in its project search, which appears just after cloning’s first click, was counted against it because it’s our app. Leaving it out would give 90.2. We didn’t count highlights or color changes against the other apps.\n\nFor the terminal, we pressed Return on a command that shows a 110 MB file with 5 million lines and timed until the last line appeared. Each app kept its usual terminal size. We used the middle time of three rounds.\n\nThe Mac was restarted during the test, and round 2 was run again from the start afterwards. One macOS background task was paused for the last four jobs.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/conductor-t3-code/README.md",
  images: [],
  runs: [
    {
      app: "Conductor",
      tasks: [
        {
          task: "Show a 110 MB file in the terminal",
          ms: [19601.5, 19896.4, 19763.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the app",
          ms: [1278.5, 1142.3, 2055.9],
          rounds: [1, 2, 3],
        },
        {
          task: "Clone a 21,501-file project",
          ms: [1974.2, 1971.2, 2128.5],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "T3 Code",
      tasks: [
        {
          task: "Show a 110 MB file in the terminal",
          ms: [1549.0, 1486.3, 1539.3],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the app",
          ms: [1821.6, 1706.2, 2687.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Clone a 21,501-file project",
          ms: [2581.9, 2448.6, 2422.9],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Emdash",
      tasks: [
        {
          task: "Show a 110 MB file in the terminal",
          ms: [3028.5, 3013.0, 3030.9],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the app",
          ms: [7308.5, 7798.3, 7867.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Clone a 21,501-file project",
          ms: [10116.7, 4399.6, 4708.5],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
} satisfies Trial;

export const conductorPerformance = {
  summary: conductorSummary,
  scope: conductorTrial.scope,
  method:
    conductorTrial.method +
    "\n\nSeparate test, excluded from the grades. On December 28, OpenCode Desktop 2.6.7 displayed the last line and prompt in 0.82 seconds against 20.49 seconds for Conductor 0.107.2. These are medians of three runs with the same 110 MB file. We created a blank OpenCode session before timing so we could use its terminal. We couldn’t match the other tasks.",
  limits: "We timed work on the Mac only, not AI responses.",
  evidence: "How we timed the apps and every run",
};
