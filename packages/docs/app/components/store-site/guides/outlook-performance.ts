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

const macSummary =
  "**MailCraft’s desktop app was fastest on Mac at showing the inbox, searching and opening messages.** Outlook opened a batch of messages more slowly than MailCraft and Thunderbird. It showed the inbox sooner than Thunderbird but searched more slowly.";
export const outlookPerformance = {
  summary: macSummary,
  scope:
    "Middle time per job over three or five rounds · Mac · December 28, 2026",
  method:
    "On December 28, 2026, we timed Microsoft Outlook 16.118, Thunderbird 162.0 and MailCraft 0.19.0’s Mac desktop app on the same Mac mini (M2, 16 GB, macOS 26.6.2). All three used made-up mail on our own local server, with 6,001 messages in the inbox, 2,000 in Archive and 300 in Sent. We started each app after quitting all three and stopped once the inbox list stopped changing. In Archive we pasted three searches for known notes and stopped when the matching results showed. We opened seven downloaded messages and timed each click until the reading pane stopped changing. We added the waits for each job and left out pauses between actions. The app order changed each round. The start job ran five times and the other jobs three. The last two starts ran later the same day with a new local test certificate.",
  limits:
    "Thunderbird searched with Quick Filter, Outlook with Current Folder selected and MailCraft with its search box. In Outlook we also pressed Return. Each app opened the first seven messages in its own Archive order, so they weren’t the same messages, and they had already been opened in practice. We checked all three folder counts in MailCraft and Thunderbird; in Outlook we didn’t check the Archive total. In one round Thunderbird’s start took about five seconds: its inbox rows were readable just before a late reply count finished the list. Leaving out one round at a time kept Thunderbird at C. Opening an attachment took under a second in all three, so it doesn’t count. Outlook and MailCraft reached the server through a local encrypting relay; Thunderbird connected directly. A remote server could change these times. We didn’t record background activity for each round.",
  evidence: "How we timed all three apps and every round",
};
export const outlookTrial: Trial = {
  fullGroup: true,
  platform: "mac",
  summary: macSummary,
  scope: outlookPerformance.scope,
  method: outlookPerformance.method + " " + outlookPerformance.limits,
  images: [],
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/outlook-thunderbird/README.md",
  runs: [
    {
      app: "Microsoft Outlook",
      tasks: [
        {
          task: "Start the app and show the inbox",
          ms: [1025, 993, 997, 1011, 1024],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Search Archive three times",
          ms: [1765, 1849, 1860],
          rounds: [1, 2, 3],
          actions: 3,
        },
        {
          task: "Open seven messages",
          ms: [3020, 3035, 2960],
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
          ms: [1395, 5025, 1445, 1371, 1381],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Search Archive three times",
          ms: [1082, 1038, 1042],
          rounds: [1, 2, 3],
          actions: 3,
        },
        {
          task: "Open seven messages",
          ms: [914, 896, 996],
          rounds: [1, 2, 3],
          actions: 7,
        },
      ],
    },
    {
      app: "MailCraft",
      tasks: [
        {
          task: "Start the app and show the inbox",
          ms: [487, 485, 509, 489, 470],
          rounds: [1, 2, 3, 4, 5],
          actions: 1,
        },
        {
          task: "Search Archive three times",
          ms: [155, 190, 176],
          rounds: [1, 2, 3],
          actions: 3,
        },
        {
          task: "Open seven messages",
          ms: [798, 809, 842],
          rounds: [1, 2, 3],
          actions: 7,
        },
      ],
    },
  ],
};
