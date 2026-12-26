import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "**MailCraft’s desktop app was quicker at all three jobs in a folder of 100,000 messages.** Sorting by sender took half a second, compared with about 2.6 seconds in Thunderbird. Finding one sender’s mail took 0.3 seconds, compared with about 2.7.\n\nThunderbird showed its first results after a little over a second, but its list kept changing. Our times run until it stops.\n\nThe gap may be smaller in an ordinary mailbox. We didn’t time Outlook.";
const method =
  "On December 26, 2026, we ran MailCraft 0.19.0 and Thunderbird 162.0 on the same Linux virtual computer (8 processor cores, Ubuntu 24.04, no physical screen). Both had the same 100,000 made-up messages, with no account or mail server. We timed MailCraft’s desktop app, not the web edition that Get installs. Each app did every job three times, taking turns, and the middle time counts. Each app gets a tenth of a second per job without losing points.";
const limits =
  "MailCraft imported the messages itself. For Thunderbird, we put the mail file into a local folder that belongs to an empty feed entry. Its full search doesn’t cover that kind of folder, so we used Quick Filter, which searches the open folder. Each time runs from the last click or paste until the message list stops changing. We added that rule after we had seen one Thunderbird time. Counting only until the result first appears gives the same letters. We measured from pictures taken 0.05 seconds apart, so MailCraft’s 0.05 seconds for opening the folder means only that it was ready by the next picture. We didn’t test either app on a Mac or Windows, with a live account, or while downloading mail.";
const scope =
  "Median time until the message list stops changing, three rounds each · December 26, 2026";

export const mailcraftNote =
  "We timed MailCraft’s desktop app on Linux, not the web edition that Get installs. Its grade compares it with Thunderbird only, in a folder of 100,000 made-up messages.";
export const thunderbirdNote =
  "We timed Thunderbird on Linux against MailCraft only, in a local folder of 100,000 made-up messages. The search was its Quick Filter. Counting only until results first appear, Thunderbird would still get a D.";

export const outlookTrial: Trial = {
  fullGroup: true,
  platform: "linux",
  gradeNotes: { MailCraft: mailcraftNote, Thunderbird: thunderbirdNote },
  translatedNotes: ["speed.mailAppsTimed"],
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

export const outlookPerformance = {
  summary,
  method,
  limits,
  scope,
  evidence: "How we timed it, and every run",
};
