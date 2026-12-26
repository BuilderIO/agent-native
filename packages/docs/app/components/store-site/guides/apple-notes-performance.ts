import type { Trial } from "../store-fieldwork";

const summary =
  "**Apple Notes opened a note of about 176,000 words in 0.14 seconds.** Memos took 0.79 seconds and AFFiNE took 18.3. Memos was quickest to paste the text at 0.40 seconds before Save, against 1.17 seconds in Apple Notes and 4 minutes 51 seconds in AFFiNE. Finding a word took 0.13 seconds in Memos using Chrome’s search, 0.19 in Apple Notes and 1.86 in AFFiNE. Shorter notes may feel much closer.";
const method =
  "We timed Apple Notes 4.13, AFFiNE 0.27.4 and Memos 26.11.3 on December 26, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). Each app got the same made-up Markdown guide of about 176,000 words. We ran each job three times, rotated which app went first and used the middle time. The first tenth of a second behind the fastest app costs no points. We took pictures back to back. The median gap was 19 milliseconds for Apple Notes, 22 for AFFiNE and 28 for Memos.";
const limits =
  "We pasted into a blank note and waited for the last line to appear. Apple Notes kept the Markdown symbols as text. AFFiNE turned the text into formatted blocks. Memos showed lists and checkboxes in its editor before we clicked Save. Saving was outside the clock. To open the saved note we clicked it in the list and waited for the first screen of text. For search we entered a word that appeared just once, in the last line. After early untimed tries we settled on waiting for both the line and a confirmed match. We stopped at the first correct picture that stayed still for 0.2 seconds, excluding that wait. Apple Notes stored its notes on the Mac. Memos ran on the same Mac in Chrome 159.0.8154.113. An administrator raised its limit per memo from 8 to 1,024 KiB to fit our 933 KiB guide. Memos has no search inside a note, so we used Chrome’s. AFFiNE ran offline behind a proxy that refused connections. It crashed every time we quit it offline, after timing ended. We reopened each saved guide and saw its first and last lines. We found no lost work.";

export const appleNotesTrial: Trial = {
  fullGroup: true,
  gradeNotes: {
    "Apple Notes":
      "Apple Notes scored 75.6, just above the 75 needed for a B. A difference of a few hundredths of a second could bring it down to a C.",
    Memos:
      "We timed the paste before Save and used Chrome’s search inside the memo.",
    AFFiNE:
      "AFFiNE turned about 176,000 words into formatted blocks. It crashed each time we quit it offline. We found no lost work when we reopened the notes.",
  },
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/notes-long-guide/README.md",
  images: [],
  runs: [
    {
      app: "Apple Notes",
      tasks: [
        {
          task: "Paste about 176,000 words",
          ms: [1116.4, 1167.9, 1178.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Open the saved note",
          ms: [141.7, 150.2, 138.8],
          rounds: [1, 2, 3],
        },
        {
          task: "Find a word in the last line",
          ms: [190.1, 189.8, 193.8],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "AFFiNE",
      tasks: [
        {
          task: "Paste about 176,000 words",
          ms: [291226.5, 289329.4, 290780.9],
          rounds: [1, 2, 3],
        },
        {
          task: "Open the saved note",
          ms: [18271.6, 18281.7, 18226],
          rounds: [1, 2, 3],
        },
        {
          task: "Find a word in the last line",
          ms: [1852.2, 1855.6, 1867.5],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Memos",
      tasks: [
        {
          task: "Paste about 176,000 words",
          ms: [413.4, 401.8, 404.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Open the saved note",
          ms: [775.2, 791.8, 876],
          rounds: [1, 2, 3],
        },
        {
          task: "Find a word in the last line",
          ms: [130.6, 133.4, 126.2],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};

export const appleNotesPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for one note of about 176,000 words, three rounds per app · December 26, 2026",
  evidence: "How we timed it, and every run",
};
