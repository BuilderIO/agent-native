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
          actions: 5,
          ms: [3424, 3376, 3357],
          rounds: [1, 2, 3],
        },
        {
          task: "Find five known events",
          actions: 5,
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
          actions: 5,
          ms: [3860, 3970, 3996],
          rounds: [1, 2, 3],
        },
        {
          task: "Find five known events",
          actions: 5,
          ms: [2356, 2283, 2252],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

const googleCalendarSummary =
  "**Five searches took 2.5 seconds in Agent-Native Calendar and 7.7 seconds in Google Calendar.** Agent-Native Calendar ran locally. Google Calendar’s times include the internet connection.";

export const googleCalendarTrial: Trial = {
  fullGroup: true,
  graded: true,
  apart: true,
  platform: "mac",
  metric: "Opening a month, moving through months and finding events",
  scope: "Three rounds per job · December 27, 2026",
  summary: googleCalendarSummary,
  method:
    "We took turns going first on one Mac with the same 5,000 made-up events already loaded. We opened a fresh page and waited for the whole month to appear. We added the waits for five moves from June through October 2027 and, separately, five searches for known events. We left out the gaps between actions. We tested the local version of Agent-Native Calendar, so these results don’t tell you how fast its hosted version is.\n\nWe didn’t time imports. Google Calendar imported no events from a single file of 5,000 events in two attempts. A file of 1,000 worked. We loaded the full set in 20 files of 250 events each.",
  gradeNotes: {
    "Agent-Native Calendar":
      "This grade compares a local copy of Agent-Native Calendar with Google Calendar online, on the same Mac. It doesn’t cover the hosted edition.",
    "Google Calendar":
      "Google Calendar ran online. We compared it with a local copy of Agent-Native Calendar on the same Mac.",
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-calendar/README.md",
  images: [],
  runs: [
    {
      app: "Agent-Native Calendar",
      tasks: [
        {
          task: "Open a full month",
          ms: [1021, 987, 1017],
          rounds: [1, 2, 3],
          actions: 1,
        },
        {
          task: "Move through five months",
          ms: [1093, 1114, 1092],
          rounds: [1, 2, 3],
          actions: 5,
        },
        {
          task: "Find five known events",
          ms: [2465, 2478, 2420],
          rounds: [1, 2, 3],
          actions: 5,
        },
      ],
    },
    {
      app: "Google Calendar",
      tasks: [
        {
          task: "Open a full month",
          ms: [1562, 1444, 1488],
          rounds: [1, 2, 3],
          actions: 1,
        },
        {
          task: "Move through five months",
          ms: [2676, 2694, 2742],
          rounds: [1, 2, 3],
          actions: 5,
        },
        {
          task: "Find five known events",
          ms: [8282, 7744, 7739],
          rounds: [1, 2, 3],
          actions: 5,
        },
      ],
    },
  ],
};
