import type { Trial } from "../store-fieldwork";

export const calendarSummary =
  "**Agent-Native Calendar imported a full calendar far sooner than Thunderbird.** On the same Mac, Thunderbird was quicker at switching to month view.";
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
    "We ran both apps locally on one Mac and alternated which went first. We used the same 5,000 made-up events. Agent-Native Calendar accepts up to 250 events per file, so we dropped 20 files together. Thunderbird took one file with all 5,000. We selected the files before timing and stopped when the message confirming the import had fully appeared.\n\nOne search took under a second in both apps. We added the waits for five searches for known events. We left out the gaps between actions. Each wait ended when the result was readable. We captured Agent-Native Calendar about every 16 milliseconds and Thunderbird about every 200 to 470 milliseconds, so small differences are less certain. To switch to month view, Thunderbird takes one click and Agent-Native Calendar takes two. Google Calendar wasn’t part of this comparison.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/calendar-thunderbird/README.md",
  images: [],
  runs: [
    {
      app: "Agent-Native Calendar",
      tasks: [
        {
          task: "Import 5,000 events",
          ms: [1506, 1480, 1424],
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
  "Agent-Native Calendar ran locally. Google Calendar’s times include the internet connection.";

const calendarPairGradeNote =
  "Google Calendar ran online and Agent-Native Calendar ran locally on the same Mac. We didn’t test the hosted edition of Agent-Native Calendar.";

export const googleCalendarTrial: Trial = {
  retiming: "retest",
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
    "Agent-Native Calendar": calendarPairGradeNote,
    "Google Calendar": calendarPairGradeNote,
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
  summary: // i18n-ignore: Translated under orig:google-calendar:perf.summary.
    "**Google Calendar opened sooner.** Thunderbird moved through months in about a third of the time and found events sooner. Its search clock started later, because it searches as you type.",
  scope: "One Mac · December 31, 2026 · Five rounds per job",
  method:
    "We used Google Calendar online in Chrome 159 and Thunderbird 162 with a local calendar, on the same Mac (M2 Pro, 16 GB, macOS 26.5.2). Google’s times include the network wait. Both calendars held the same 5,420 made-up events, 420 of them in December 2026.\n\nWe ran five rounds of each job. We timed each launch until the whole December month and its events showed. We checked that moving to January worked after all ten launches. One Google launch took 7.33 seconds, and we kept it. We didn’t count recordings that cut off during a launch, and recorded replacements.\n\nIn each round we added the waits for five month moves and, separately, five searches for known events. We left out the gaps between actions. Each wait ended when the whole result showed. A month move was timed from the release of the click. Google’s search clock started at Enter. Thunderbird filters as you type, so its clock started at the key that brought up the whole result. In four of the five searches, that was before the last letter.\n\nThe Mac’s internet connection was shared. We set aside some month and search runs because of other traffic on it. We had already seen the totals of one of them before we got the report of that traffic. Some counted runs had other traffic too. We kept two of them because they had already replaced set-aside runs, a choice we made during testing rather than a rule set in advance. Two other counted month and search runs had no traffic reading. We kept the counted runs and can’t rule out that this traffic affected them. We also repeated attempts made while the Mac was too busy.",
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
          ms: [1705.77, 7326.62, 1888.08, 2629.59, 1879.28],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Move through five months",
          ms: [1863.84, 2229.08, 2583.01, 2165.01, 2493.47],
          rounds: [1, 2, 3, 4, 5],
          actions: 5,
        },
        {
          task: "Find five known events",
          ms: [1351.85, 1389.17, 1374.47, 1270.43, 1314.68],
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
          ms: [2333.93, 2379.15, 2956.81, 2368.93, 2713.01],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Move through five months",
          ms: [718.91, 770.04, 759.37, 774.22, 807.63],
          rounds: [1, 2, 3, 4, 5],
          actions: 5,
        },
        {
          task: "Find five known events",
          ms: [159.49, 144.91, 141.82, 166.45, 158.93],
          rounds: [1, 2, 3, 4, 5],
          actions: 5,
        },
      ],
    },
  ],
};
