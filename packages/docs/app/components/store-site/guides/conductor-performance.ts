import type { Trial } from "../store-fieldwork";

const conductorSummary =
  "**T3 Code showed a very large file in its terminal far sooner than Conductor.** Conductor reopened the project fastest in the three-app test. Conductor and T3 Code both cloned it faster than Emdash.\n\n**OpenCode Desktop also displayed the file much faster than Conductor in a separate test.** On all three launches, Conductor reopened a different workspace. We couldn’t compare how quickly the two apps got back to the right project.";
export const conductorTrial = {
  summary: conductorSummary,
  graded: true,
  fullGroup: true,
  platform: "mac",
  scope: "Median of three rounds per job · Mac · December 28, 2026",
  method:
    "December 28, 2026 · We used Conductor 0.107.2, T3 Code Beta and Emdash on one Mac with an M4, 16 GB of memory and macOS 27.0.1. Cloning used T3 Code 0.1.18 and Emdash 1.2.29. Reopening and the terminal used T3 Code 0.1.17 and Emdash 1.2.24. Nothing was sent to an AI model. Conductor was signed in, T3 Code had no AI provider set up and Emdash used OpenCode 2.6.7.\n\nWe recorded the screen at 60 frames a second. Each job ended at the last large change in the window, followed by five quiet seconds that don’t count. The apps took turns going first, and we used the middle time of three rounds.\n\nFor cloning, we copied a 21,501-file project and added up how long each app took to respond to every click and Return until the new project’s chat was ready for typing. Typing and our own pauses don’t count. Conductor needed four inputs and the others five. In the first round, our first click in Conductor did nothing, so we left that round out for all three apps and ran a fourth. In Conductor’s fourth round, a late redraw added about six seconds. We kept it.\n\nFor reopening, we quit all the apps and timed from a click in the Dock until the cloned project’s chat was ready for typing. Emdash took 8.2 seconds in the first round and about 3.4 seconds after that.\n\nFor the terminal, we pressed Return on a command that shows a 110 MB file with 5 million lines and timed until the last line appeared. Each app kept its usual terminal size. One Emdash run took 7.1 seconds while the others took about 3.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/conductor-t3-code/README.md",
  images: [],
  runs: [
    {
      app: "Conductor",
      tasks: [
        {
          task: "Show a 110 MB file in the terminal",
          ms: [20251.6, 20530.3, 20630.4],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the app",
          ms: [1180.2, 1160.1, 1196.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Clone a 21,501-file project",
          ms: [2025.5, 1982.7, 7946.8],
          rounds: [2, 3, 4],
        },
      ],
    },
    {
      app: "T3 Code",
      tasks: [
        {
          task: "Show a 110 MB file in the terminal",
          ms: [2157.3, 1747.1, 1793.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the app",
          ms: [2151.8, 2357.9, 2187.7],
          rounds: [1, 2, 3],
        },
        {
          task: "Clone a 21,501-file project",
          ms: [2223.7, 2262.4, 2199.3],
          rounds: [2, 3, 4],
        },
      ],
    },
    {
      app: "Emdash",
      tasks: [
        {
          task: "Show a 110 MB file in the terminal",
          ms: [2983.8, 2928.2, 7087.0],
          rounds: [1, 2, 3],
        },
        {
          task: "Reopen the app",
          ms: [8189.9, 3360.7, 3468.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Clone a 21,501-file project",
          ms: [4799.5, 4964.1, 4654.1],
          rounds: [2, 3, 4],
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
    "\n\nSeparate test, excluded from the grades. On December 28, OpenCode Desktop 2.6.7 displayed the last line and prompt in 0.82 seconds against 20.49 seconds for Conductor 0.107.2. These are medians of three runs with the same 110 MB file. We created a blank OpenCode session before timing so we could use its terminal. We excluded Conductor’s retries after selecting the correct workspace and found no matching clone command in OpenCode.",
  limits: "We timed work on the Mac only, not AI responses.",
  evidence: "How we timed the apps and every run",
};
