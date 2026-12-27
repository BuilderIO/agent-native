import type { Trial } from "../store-fieldwork";

const summary =
  "**MailCraft’s desktop app was quicker at all three jobs in a folder of 100,000 messages.** Sorting and finding mail took under a second there, against several seconds in Thunderbird.\n\nThunderbird’s list can keep changing for over a second after results first appear. The gap may be smaller in an ordinary mailbox. Outlook wasn’t part of this Linux comparison.";
const method =
  "On December 26, 2026, we ran MailCraft 0.19.0 and Thunderbird 162.0 on the same Linux virtual computer (8 processor cores, Ubuntu 24.04, no physical screen). Both had the same 100,000 made-up messages, with no account or mail server. We timed MailCraft’s desktop app, not the browser or Mac edition. Each app did every job three times, taking turns, and the middle time counts. Each app gets a tenth of a second per job without losing points.";
const limits =
  "MailCraft imported the messages itself. For Thunderbird, we put the mail file into a local folder that belongs to an empty feed entry. Its full search doesn’t cover that kind of folder, so we used Quick Filter, which searches the open folder. Each time runs from the last click or paste until the message list stops changing. We added that rule after we had seen one Thunderbird time. Counting only until the result first appears gives the same letters. We measured from pictures taken 0.05 seconds apart, so MailCraft’s 0.05 seconds for opening the folder means only that it was ready by the next picture. These Linux results don’t cover Mac or Windows, live accounts or downloading mail.";
const scope =
  "Median time until the message list stops changing, three rounds each · December 26, 2026";

const gradeNote =
  "The Linux comparison used a local folder of 100,000 made-up messages. MailCraft’s desktop app was timed, not the browser or Mac edition. Thunderbird’s search was its Quick Filter. Thunderbird would still get a D counted to first results.";

export const mailcraftTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "linux",
  gradeNotes: { MailCraft: gradeNote, Thunderbird: gradeNote },
  scope,
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/mailcraft-thunderbird-linux/README.md",
  images: [],
  runs: [
    {
      app: "MailCraft",
      tasks: [
        {
          task: "Open a folder of 100,000 messages",
          ms: [50, 50, 50],
          rounds: [1, 2, 3],
        },
        {
          task: "Sort 100,000 messages by sender",
          ms: [500, 500, 500],
          rounds: [1, 2, 3],
        },
        {
          task: "Find one sender’s 250 messages",
          ms: [300, 300, 300],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Thunderbird",
      tasks: [
        {
          task: "Open a folder of 100,000 messages",
          ms: [2550, 2500, 2500],
          rounds: [1, 2, 3],
        },
        {
          task: "Sort 100,000 messages by sender",
          ms: [2550, 2600, 2500],
          rounds: [1, 2, 3],
        },
        {
          task: "Find one sender’s 250 messages",
          ms: [2650, 2600, 2650],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const mailcraftSummary = summary;
const macSummary =
  "Outlook showed the inbox sooner after launch. Thunderbird found messages faster and opened seven downloaded messages in about a quarter of the time Outlook took.";
export const outlookPerformance = {
  summary: macSummary,
  scope: "Middle time of three rounds per job · Mac · December 27, 2026",
  method:
    "Both apps used made-up mail on our own local server. We started each app after quitting it and stopped when the inbox rows were readable. In Archive we searched for seven known messages and opened seven messages. We added the waits for each job and left out pauses between actions. Thunderbird’s Quick Filter searches as text arrives, so we started its clock when we pasted the search. In Outlook we pressed Return to start each search.",
  limits:
    "For startup and search we used the first readable frame. For each message we timed the click until the reading pane stopped changing. Both apps had already downloaded the folder. They sorted messages differently, so the messages had the same format and size but different contents. A remote server could change the times. Outlook scored 74.78, just below the 75 needed for a B. Leaving out one round at a time gave 74.65 to 75.59, a C or a B.",
  evidence: "How we timed both apps and every round",
};
export const outlookTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  separateGradeSources: {
    shared: "Thunderbird",
    other: "Microsoft Outlook",
    extra: "MailCraft",
    sentence:
      "Outlook and Thunderbird have grades from the Mac comparison. MailCraft’s grade comes from a separate Linux comparison with Thunderbird.",
  },
  summary: macSummary,
  scope: outlookPerformance.scope,
  method: outlookPerformance.method + " " + outlookPerformance.limits,
  gradeNotes: {
    "Microsoft Outlook":
      "Outlook opened the inbox faster but took nearly four times as long to open seven messages. Its C was close to a B.",
    Thunderbird:
      "Thunderbird’s A comes from opening and searching mail against Outlook on a Mac. It earned a D against MailCraft on Linux with 100,000 messages.",
    MailCraft: gradeNote,
  },
  images: [],
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/outlook-thunderbird/README.md",
  runs: [
    {
      app: "Microsoft Outlook",
      tasks: [
        {
          task: "Start the app and show the inbox",
          ms: [912, 887, 936],
          rounds: [1, 2, 3],
          actions: 1,
        },
        {
          task: "Search Archive seven times",
          ms: [3658, 3511, 3570],
          rounds: [1, 2, 3],
          actions: 7,
        },
        {
          task: "Open seven messages",
          ms: [3227, 3076, 3159],
          rounds: [1, 2, 3],
          actions: 7,
        },
      ],
    },
    {
      app: "Thunderbird",
      tasks: [
        {
          task: "Start the app and show the inbox",
          ms: [1139, 1200, 1191],
          rounds: [1, 2, 3],
          actions: 1,
        },
        {
          task: "Search Archive seven times",
          ms: [2483, 2423, 2434],
          rounds: [1, 2, 3],
          actions: 7,
        },
        {
          task: "Open seven messages",
          ms: [798, 805, 842],
          rounds: [1, 2, 3],
          actions: 7,
        },
      ],
    },
  ],
};
