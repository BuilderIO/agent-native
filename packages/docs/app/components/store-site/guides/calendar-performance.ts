import type { Trial } from "../store-fieldwork";

export const calendarSummary =
  "**Agent-Native Calendar imported 5,000 events in 1.2 seconds. Thunderbird took nearly three minutes.** Moving through five months was also quicker in Agent-Native Calendar. Thunderbird found five events a little faster.";
export const calendarTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  summary: calendarSummary,
  scope: "Three rounds per job · One Mac · December 27, 2026",
  gradeNotes: {
    "Agent-Native Calendar":
      "We ran Agent-Native Calendar locally on the same Mac as Thunderbird. Google Calendar and the hosted edition weren’t in this test.",
    Thunderbird:
      "We timed Thunderbird’s calendar against Agent-Native Calendar. Its mail results come from a different test.",
  },
  method:
    "We ran both apps locally on one Mac and alternated which went first. We used the same 5,000 made-up events. Agent-Native Calendar accepts up to 250 events per file, so we dropped 20 files together. Thunderbird took one file with all 5,000. We selected the files before timing and stopped at the first screen confirming the import.\n\nOne month change or search took under a second in both apps. We added the waits for five month changes and, separately, five searches for known events. We left out the gaps between actions. Each wait ended when the result was readable. We captured Agent-Native Calendar about every 16 milliseconds and Thunderbird about every 200 to 470 milliseconds, so small differences are less certain. Google Calendar wasn’t part of this comparison.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/calendar-thunderbird/README.md",
  images: [],
  runs: [
    {
      app: "Agent-Native Calendar",
      tasks: [
        {
          task: "Import 5,000 events",
          ms: [1306, 1197, 1174],
          rounds: [1, 2, 3],
        },
        {
          task: "Move through five months",
          ms: [3424, 3376, 3357],
          rounds: [1, 2, 3],
        },
        {
          task: "Find five known events",
          ms: [2768, 2478, 2548],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Thunderbird",
      tasks: [
        {
          task: "Import 5,000 events",
          ms: [171192, 171904, 172047],
          rounds: [1, 2, 3],
        },
        {
          task: "Move through five months",
          ms: [3860, 3970, 3996],
          rounds: [1, 2, 3],
        },
        {
          task: "Find five known events",
          ms: [2356, 2283, 2252],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
