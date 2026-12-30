import type { Trial } from "../store-fieldwork";

const summary =
  "**StackEdit finished pasting sooner, but Zettlr was much quicker at replacing and undoing.** Zettlr showed the tables in about 0.23 s, though its paste took 2.92 s to finish, compared with 1.53 s in StackEdit. The biggest difference came when replacing a word thousands of times, where StackEdit took much longer to update the text and the formatted preview beside it, and to undo the change.";

const method =
  "On December 26, 2026, we ran StackEdit in Chrome and Zettlr 4.11.1 as a desktop app on the same Mac. We loaded StackEdit while signed out and went offline before editing. A script pasted the same Markdown document into each empty editor. We replaced every occurrence of Draft with Final, then undid that change. We timed each edit until the editor finished updating and checked the entire document afterwards. Pasting in Zettlr also brought up a warning icon in the margin, and we counted that wait: the icon was there in all three rounds, and our recording caught it arriving in two. We ran three rounds, alternating which editor went first. The middle time counts.";

export const stackeditPerformance = {
  summary,
  scope:
    "StackEdit’s speed grade compares it with Zettlr on a Mac. Typora wasn’t in this test.",
  method,
  limits:
    "We tested a 250,000-character document with 294 tables. Shorter notes may feel different.",
  evidence: "How we timed the edits and checked the results",
};

export const stackeditZettlrTrial: Trial = {
  platform: "mac",
  graded: true,
  metric: "Editing a long Markdown document",
  summary,
  method,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/stackedit-zettlr/README.md",
  images: [],
  runs: [
    {
      app: "StackEdit",
      tasks: [
        {
          task: "Paste the document",
          ms: [1526.368, 1547.486, 1474.578],
          rounds: [1, 2, 3],
        },
        {
          task: "Replace a word in 5,881 places",
          ms: [3036.92, 2947.113, 2916.783],
          rounds: [1, 2, 3],
        },
        {
          task: "Undo the replacement",
          ms: [2039.104, 2066.733, 2065.417],
          rounds: [1, 2, 3],
        },
      ],
    },
    {
      app: "Zettlr",
      tasks: [
        {
          task: "Paste the document",
          // Round 1 stopped recording before the warning icon appeared.
          ms: [2911.545, 2918.482, 2917.441],
          rounds: [1, 2, 3],
          moreThan: [1],
        },
        {
          task: "Replace a word in 5,881 places",
          ms: [418.334, 409.143, 388.814],
          rounds: [1, 2, 3],
        },
        {
          task: "Undo the replacement",
          ms: [361.553, 378.744, 360.627],
          rounds: [1, 2, 3],
        },
      ],
    },
  ],
};
