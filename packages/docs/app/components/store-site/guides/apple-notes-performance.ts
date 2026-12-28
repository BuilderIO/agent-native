import type { Trial } from "../store-fieldwork";

const summary =
  "**Apple Notes opened a very long note almost instantly. AFFiNE took about 18 seconds.** Memos opened it in under a second and was fastest at pasting and saving it. The same paste and save took several minutes in AFFiNE. Apple Notes and Memos also found a word faster. Shorter notes may feel much closer.";
const method =
  "We timed Apple Notes 4.13, AFFiNE 0.27.4 and Memos 26.11.3 on December 26, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). Each app got the same made-up Markdown guide of about 176,000 words. We ran each job three times, rotated which app went first and used the middle time. The first tenth of a second behind the fastest app costs no points. We took pictures back to back. The median gap was 19 milliseconds for Apple Notes, 22 for AFFiNE and 28 for Memos. We timed pasting again for Apple Notes and Memos on December 27 on another Mac mini (M4, 16 GB of memory, macOS 26.7.4), alternating which app went first. This time we counted saving. AFFiNE’s paste time is from December 26.";
const limits =
  "We pasted into a blank note and waited for the last line to appear. Apple Notes kept the Markdown symbols as text. AFFiNE turned the text into formatted blocks. Memos showed lists and checkboxes in its editor before we clicked Save. Apple Notes and AFFiNE save on their own, so their time ends when the last line appears. For Memos we added the time from the click on Save until the saved memo was on screen and stored in full. Our script needed about 0.4 seconds between the paste and that click. Memos was idle then, so we left that out. If we counted it, Memos would take 1.10 seconds and Apple Notes would score 99.7, an A. To open the saved note we clicked it in the list and waited for the first screen of text. For search we entered a word that appeared just once, in the last line. After early untimed tries we settled on waiting for both the line and a confirmed match. We stopped at the first correct picture that stayed still for 0.2 seconds, excluding that wait. Apple Notes stored its notes on the Mac. Memos ran on the same Mac in Chrome 159.0.8154.113. An administrator raised its limit per memo from 8 to 1,024 KiB to fit our 933 KiB guide. Memos has no search inside a note, so we used Chrome’s. AFFiNE ran offline behind a proxy that refused connections. It crashed every time we quit it offline, after timing ended. We reopened each saved guide and saw its first and last lines. We found no lost work.";

export const appleNotesTrial: Trial = {
  fullGroup: true,
  gradeNotes: {
    "Apple Notes":
      "Close call: Apple Notes scored 88.7, and an A needs 90. Leaving out one paste round at a time gives 88.3 to 90.1.",
    Memos:
      "Memos has no search inside a note, so its find time used Chrome’s search. Its paste time includes saving.",
    AFFiNE:
      "AFFiNE turns the pasted text into formatted blocks. It crashed every time we quit it offline, but no work was lost on reopening.",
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
          task: "Paste about 176,000 words and save",
          ms: [1174.6, 1213.7, 1205.4],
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
          task: "Paste about 176,000 words and save",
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
          task: "Paste about 176,000 words and save",
          ms: [802.7, 741.9, 724.8],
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
    "Median times for one note of about 176,000 words, three rounds per app · December 26 and 27, 2026",
  evidence: "How we timed it, and every run",
};
