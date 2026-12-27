import type { Trial } from "../store-fieldwork";

export const calendarSummary =
  "**Agent-Native Calendar imported 5,000 events in 1.2 seconds. Thunderbird took nearly three minutes.** Moving through five months was also quicker in Agent-Native Calendar. Thunderbird found five events a little faster.";
export const calendarTrial: Trial = {
  graded: true,
  apart: true,
  metric: "Agent-Native Calendar and Thunderbird on the same Mac",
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
  "**Agent-Native Calendar found five events in about a third of the time Google Calendar needed.** Agent-Native Calendar ran locally. Google Calendar’s times include the internet connection.";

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

export const calendarPairNote =
  "Google Calendar and Thunderbird are graded against each other. Agent-Native Calendar’s grade compares its local edition with Google Calendar.";

export const calendarPair = {
  summary:
    "**Both calendars opened equally quickly.** Thunderbird switched months and found events in less than half the time Google Calendar needed.", // i18n-ignore: Translated by the guide catalog under orig:google-calendar:perf.summary.
  scope:
    "One Mac · December 27, 2026 · Five launches, three rounds of month changes and five rounds of searches",
  method:
    "We used Google Calendar online in Chrome and Thunderbird 162 with a local calendar on the same M5 Mac. Google’s times include the network wait. We fully quit both apps before each launch. We added the same 420 made-up events to December 2026 in both calendars and timed each launch until the December grid and events were ready to use. We checked that we could move to January after each launch. Google took 1.17 to 1.71 seconds to open. The difference between the two middle times was smaller than the gap between recorded frames.\n\nBefore adding the December events, we tested five month changes and five searches with the same 5,000 events in 2027. We added the waits for each group of five. Three Google searches didn’t show results on the first try. We timed the successful retries. Thunderbird completed all 25 searches on the first try.",
  limits:
    "These times cover Thunderbird’s calendar only. Its mail results are separate.",
  evidence: "How we timed both calendars and every round",
};

export const calendarPairTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  summary: calendarPair.summary,
  scope: calendarPair.scope,
  method: calendarPair.method,
  separateGradeSources: {
    shared: "Google Calendar",
    other: "Thunderbird",
    extra: "Agent-Native Calendar",
    sentence: calendarPairNote,
  },
  gradeNotes: {
    "Google Calendar":
      "Google Calendar ran online in Chrome, so its times include network delays. Thunderbird used a local calendar.",
    Thunderbird: calendarPair.limits,
  },
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/google-calendar/thunderbird.md",
  images: [],
  runs: [
    {
      app: "Google Calendar",
      tasks: [
        {
          task: "Launch the app and open December",
          ms: [1184.3, 1519.6, 1705.7, 1169.7, 1354.4],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Move through five months",
          ms: [1566, 1569, 1662],
          rounds: [1, 2, 3],
          actions: 5,
        },
        {
          task: "Find five known events",
          ms: [1638, 1505, 1281, 1711, 1522],
          rounds: [1, 2, 3, 4, 5],
          actions: 5,
        },
      ],
    },
    {
      app: "Thunderbird",
      tasks: [
        {
          task: "Launch the app and open December",
          ms: [1369.6, 1358.8, 1352, 1338.1, 1293.5],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Move through five months",
          ms: [621.2, 653.8, 632.5],
          rounds: [1, 2, 3],
          actions: 5,
        },
        {
          task: "Find five known events",
          ms: [552.3, 596.2, 606.8, 607.6, 670.9],
          rounds: [1, 2, 3, 4, 5],
          actions: 5,
        },
      ],
    },
  ],
};
