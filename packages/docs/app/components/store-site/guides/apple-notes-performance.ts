import type { Trial } from "../store-fieldwork";

const summary =
  "**Apple Notes opened a very long note almost instantly, far ahead of AFFiNE.** Memos was also quick to open it and was fastest at pasting and saving it, which took AFFiNE far longer. Apple Notes and Memos also found a word faster. Shorter notes may feel much closer.";
const method =
  "We timed Apple Notes 4.13, AFFiNE 0.27.4 and Memos 26.11.3 on December 26, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). Each app got the same made-up Markdown guide of about 176,000 words. We ran each job three times, rotated which app went first and used the middle time. The first tenth of a second behind the fastest app costs no points. We took pictures back to back. The median gap was 19 milliseconds for Apple Notes, 22 for AFFiNE and 28 for Memos. We timed pasting again for Apple Notes and Memos on December 27 on another Mac mini (M4, 16 GB of memory, macOS 26.7.4), alternating which app went first. This time we counted saving. AFFiNE’s paste time is from December 26.";
const limits =
  "We pasted into a blank note and waited for the last line to appear. Apple Notes kept the Markdown symbols as text. AFFiNE turned the text into formatted blocks. Memos showed lists and checkboxes in its editor before we clicked Save. Apple Notes and AFFiNE save on their own, so their time ends when the last line appears. For Memos we added the time from the click on Save until the saved memo was on screen and stored in full. Our script needed about 0.4 seconds between the paste and that click. Memos was idle then, so we left that out. If we counted it, Memos would take 1.10 seconds and Apple Notes would score 99.7, an A. To open the saved note we clicked it in the list and waited for the first screen of text. For search we entered a word that appeared just once, in the last line. After early untimed tries we settled on waiting for both the line and a confirmed match. We stopped at the first correct picture that stayed still for 0.2 seconds, excluding that wait. Apple Notes stored its notes on the Mac. Memos ran on the same Mac in Chrome 159.0.8154.113. An administrator raised its limit per memo from 8 to 1,024 KiB to fit our 933 KiB guide. Memos has no search inside a note, so we used Chrome’s. AFFiNE ran offline behind a proxy that refused connections. It crashed every time we quit it offline, after timing ended. We reopened each saved guide and saw its first and last lines. We found no lost work.";

export const appleNotesTrial: Trial = {
  separateGradeSources: {
    shared: "Apple Notes",
    other: "AFFiNE",
    extra: "Obsidian",
    sentence:
      "Compare Obsidian with Apple Notes, AFFiNE and Memos in the four-app table. The main table keeps the other three apps’ grades from their original comparison.",
  },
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

const obsidianSummary =
  "**Obsidian pasted and opened a very long note fastest, and earned the only A here.** Apple Notes opened it nearly as fast but took longer to paste it. Memos was slower than Obsidian at both. All three cut the whole note almost instantly, while AFFiNE took minutes to paste it and longer still to cut it.\n\nWhy Apple Notes has two speed grades here: each grade scales against the fastest app in that test. Apple Notes earns a B against AFFiNE and Memos, and a C in the four-app test because Obsidian pastes faster.";

export const obsidianNotesTrial: Trial = {
  graded: true,
  apart: true,
  fullGroup: true,
  platform: "mac",
  metric: "Pasting, opening and cutting a very long note",
  scope: "Median of five rounds, three for cutting · Mac · December 28, 2026",
  summary: obsidianSummary,
  method:
    "On December 28, 2026, we timed Apple Notes 4.13, Obsidian 1.16.2, AFFiNE 0.27.4 and Memos 26.11.3 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. Memos ran in Chrome 159 from a server on the same Mac. Each app got the same made-up Markdown guide of about 176,000 words. We pasted it into a blank note, opened the saved note from the list, searched for a word in the last line, and cut the whole note. We rotated which app went first and used the middle time of five rounds, or three for cutting. Searching took less than a second in all four apps, so it doesn’t count toward the grades. The first tenth of a second behind the fastest app costs no points.\n\nA job ends when its result is on screen and stays still. Apple Notes, Obsidian and AFFiNE save on their own. For Memos we added the time from the click on Save, and left out our own pause before it. For AFFiNE’s minutes-long jobs we checked pictures of the window about once a second, so those times can be off by up to a second. We chose the cutting job after the other three, because searching turned out too quick to count. Apple Notes, Obsidian and Memos all cut the note in about a tenth of a second.\n\nThe cut text was complete in every app. AFFiNE’s plain-text copy leaves out tables, but its formatted copy has them, and they came back when we pasted it into a new AFFiNE page. AFFiNE was online without a sign-in. Obsidian’s search was sometimes three times as quick as at other times, and we don’t know why. We raised Memos’ limit for one memo to fit the guide.",
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/notes-long-guide/obsidian.md",
  images: [],
  runs: [
    {
      app: "Apple Notes",
      tasks: [
        {
          task: "Paste about 176,000 words and save",
          ms: [1133.9, 1157.3, 1164.7, 1152.2, 1147.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open the saved note",
          ms: [365.6, 362.6, 382.5, 351.1, 371.7],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Cut the whole note",
          ms: [77.7, 92.7, 91.5],
          rounds: [1, 2, 3],
        },
        {
          task: "Find a word in the last line",
          ms: [190.3, 158.7, 147.5, 137.6, 153.2],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Obsidian",
      tasks: [
        {
          task: "Paste about 176,000 words and save",
          ms: [298.2, 301.5, 290.7, 284.2, 293],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open the saved note",
          ms: [311.4, 325.2, 309.7, 310.1, 328.8],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Cut the whole note",
          ms: [97.3, 95.7, 80.6],
          rounds: [1, 2, 3],
        },
        {
          task: "Find a word in the last line",
          ms: [575.2, 579.1, 174.9, 163.6, 579.6],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "AFFiNE",
      tasks: [
        {
          task: "Paste about 176,000 words and save",
          ms: [275069.9, 278975.9, 277613.1, 277369, 275883.8],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open the saved note",
          ms: [17444.3, 17748.1, 17504.1, 17546.5, 17538.5],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Cut the whole note",
          ms: [431026, 432117, 437541],
          rounds: [1, 2, 3],
        },
        {
          task: "Find a word in the last line",
          ms: [652.8, 651.7, 663.5, 657, 650.7],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "Memos",
      tasks: [
        {
          task: "Paste about 176,000 words and save",
          ms: [699.8, 690.2, 696.1, 668.8, 705.4],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open the saved note",
          ms: [618.7, 615.8, 622.7, 604.8, 613.9],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Cut the whole note",
          ms: [101.4, 114, 108.2],
          rounds: [1, 2, 3],
        },
        {
          task: "Find a word in the last line",
          ms: [62.3, 59.1, 60, 62.8, 95.7],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};
