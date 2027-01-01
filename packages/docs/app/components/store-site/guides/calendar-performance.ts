import type { Trial } from "../store-fieldwork";

export const calendarSummary =
  "**Large imports took much longer in Thunderbird** than in our local copy of Agent-Native Calendar. For everyday use, Thunderbird switched to month view faster, and we couldn’t tell the two apart on search.";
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
      "A large local import brought down Thunderbird’s calendar grade here. Mail has its own grade.",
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
  "**Google Calendar found five known events sooner than Agent-Native Calendar, our own app.** Both opened a month about as fast, and Google moved through months a little sooner. Our hosted app’s B rests on a choice we made after seeing the results: we didn’t wait for highlight effects on events already shown. Waiting for them, both apps get an A.";

// Both apps carry one note: the text edition prints this test only when they share it.
const googleCalendarGradeNote =
  "We make Agent-Native Calendar. This test used our hosted app with a connected Google calendar. Its B depends on leaving out highlight effects on events already shown, which we decided after seeing the results. Counting them, it and Google Calendar both get an A. The main table grades Google Calendar against Thunderbird. In this test, Google’s search clock started at Return, while Agent-Native Calendar’s started at the last key.";

export const googleCalendarTrial: Trial = {
  fullGroup: true,
  graded: true,
  apart: true,
  platform: "mac",
  metric: "Opening a month, moving through months and finding events",
  scope: "Five rounds per job · One Mac · December 31, 2026",
  summary: googleCalendarSummary,
  method:
    "We used Google Calendar and our hosted Agent-Native Calendar in Chrome 159 on the same MacBook (M2 Pro, 16 GB, macOS 26.5.2), with the same window and test account. Agent-Native Calendar showed the connected Google calendar, so both read the same made-up events: 5,000 in the timed months and 420 more in December 2026. We measured the connection after the run: 317 Mbps up and 438 down. We ran five rounds and alternated which app went first. We opened each calendar by pressing Return on a pasted address in a new tab and timed until May 2027 showed. We added the waits for five month moves, June through October, from the release of each click, and separately for five searches. We used the same search words every round, so either app may have reused earlier answers.\n\nGoogle’s search clock started at Return, after we typed the words and paused for 1.5 seconds. Agent-Native Calendar shows results while you type, so its clock started at the last key. Each wait ended when the whole result showed, without waiting for highlight effects on events already shown, such as the ring Google animates around the date of a result you can already read. Our written rule didn’t include that exception. We added it after seeing both apps’ results, to match our Thunderbird test. Waiting until the screen stopped changing, Google’s middle search total was 4.28 seconds instead of 1.57, and both apps score 100, an A.\n\nAll 30 jobs worked on the first try. An AI reader that saw no scores or app labels, though the apps are recognizable on screen, agreed on the strict end of all 110 waits. One Google opening took 0.14 seconds because Chrome had loaded the page ahead; it doesn’t change the middle time. Our December 27 test timed a local copy of Agent-Native Calendar with imported events, so don’t compare those times.",
  gradeNotes: {
    "Agent-Native Calendar": googleCalendarGradeNote,
    "Google Calendar": googleCalendarGradeNote,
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
          ms: [1626.8, 949.2, 1139.1, 1057, 1093.1],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Move through five months",
          ms: [3219, 1914.3, 2462.4, 1984.7, 2314.9],
          rounds: [1, 2, 3, 4, 5],
          actions: 5,
        },
        {
          task: "Find five known events",
          ms: [4679.9, 4656.2, 4685.6, 4651.8, 4628.4],
          rounds: [1, 2, 3, 4, 5],
          actions: 5,
        },
      ],
    },
    {
      app: "Google Calendar",
      tasks: [
        {
          task: "Open a full month",
          ms: [1074.8, 1096.7, 136.9, 1190.6, 1089.4],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Move through five months",
          ms: [1749.4, 1878, 1752.1, 1843.4, 1843.2],
          rounds: [1, 2, 3, 4, 5],
          actions: 5,
        },
        {
          task: "Find five known events",
          ms: [1691.2, 1395, 1957.9, 1567.5, 1093.3],
          rounds: [1, 2, 3, 4, 5],
          actions: 5,
        },
      ],
    },
  ],
};

export const calendarPairNote =
  "Google Calendar and Thunderbird are graded against each other. Agent-Native Calendar’s grade compares its hosted edition with Google Calendar.";

export const calendarPair = {
  summary: // i18n-ignore: Translated under orig:google-calendar:perf.summary.
    "**Google Calendar opened sooner** online than Thunderbird did with a local calendar. Once open, Thunderbird took about a third as long to move through months. It also seemed quicker to search, though its clock started later because it searches as you type.",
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
