import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary =
  "AppFlowy opened a page of about 90,000 words in roughly a third of a second. AFFiNE took nearly six. Importing a page that long and opening it took AppFlowy 1.5 seconds and AFFiNE 7.4. AFFiNE was faster at jumping to the end of a page, in 0.6 seconds against 1.3. We chose very long pages so the differences are big enough to time. Notion wasn’t in this test, because we don’t have a Notion test account signed in on a Mac we can use for timing.";
const method =
  "We timed AppFlowy 0.15.3 and AFFiNE 0.27.4 on December 26, 2026, on the same rented Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2). Both used the same three made-up Markdown files, each with about 90,000 words and about 475 KB. We didn’t sign in to either app. Each app did every job five times, the apps took turns going first, and the middle time counts. Every round started from a fresh copy of the same prepared workspace. Each app gets a tenth of a second per job without a deduction.";
const limits =
  "Each job ends when the result is on screen and the page stays still for the next 0.2 seconds, which aren’t counted. Neither app opens an imported page by itself, so the import has two parts: from confirming the file until you can open the page, then from that click until the page is shown. The time our script needed between the two isn’t counted. In AppFlowy the first part ends when the import window has closed. Its “Import completed” message stays on screen for about two and a half more seconds. If we counted those too, both letters would stay the same. Jumping to the end takes one press of the End key. It’s the only job AFFiNE won, and it keeps AppFlowy from an A. We also timed finding a word in a long page. The middle times were 0.78 seconds in AppFlowy and just under one second in AFFiNE. A job only counts if at least one app needs a second, so we left it out. With it, both letters would stay the same. A short page opened in AFFiNE in about 0.4 seconds in a quick check outside this test, so everyday notes may feel much closer. Both apps ran without the internet, behind a local proxy that refused every connection. For AppFlowy we also used the Mac’s own network block. AFFiNE crashed every time we quit it in this offline setup. That happened after the timing, and the saved work we checked was intact. We don’t know if it happens with a normal connection. AppFlowy quit normally. We checked every end picture before we looked at the times, and we didn’t set any round aside.";

export const notionTrial: Trial = {
  fullGroup: true,
  gradeNotes: {
    Notion:
      "We only timed AppFlowy and AFFiNE, because we don’t have a Notion test account signed in on a Mac we can use for timing.",
    AppFlowy:
      "This grade compares AppFlowy only with AFFiNE, on pages of about 90,000 words. Notion wasn’t in that test.",
    AFFiNE:
      "This grade compares AFFiNE only with AppFlowy, on pages of about 90,000 words. Short pages may feel much closer. Notion wasn’t in that test.",
  },
  translatedNotes: ["speed.noteAppsTimed"],
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/appflowy-affine/README.md",
  images: [],
  runs: [
    {
      app: "AppFlowy",
      tasks: [
        {
          task: "Import a 90,000-word page and open it",
          ms: [1498.2, 1512.8, 1494.1, 1489.4, 1527],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a 90,000-word page",
          ms: [349.2, 372.1, 345.2, 354.9, 353.2],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to the end of a 90,000-word page",
          ms: [1260.8, 1264, 1277.4, 1257.4, 1255.9],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
    {
      app: "AFFiNE",
      tasks: [
        {
          task: "Import a 90,000-word page and open it",
          ms: [7503.5, 7382.1, 7490.6, 7439.4, 7316.8],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Open a 90,000-word page",
          ms: [5737.2, 5959.9, 5796.7, 5861.5, 5975.4],
          rounds: [1, 2, 3, 4, 5],
        },
        {
          task: "Jump to the end of a 90,000-word page",
          ms: [581.2, 562.6, 612.7, 606.9, 631.3],
          rounds: [1, 2, 3, 4, 5],
        },
      ],
    },
  ],
};

export const notionPerformance = {
  summary,
  method,
  limits,
  scope:
    "Median times for three jobs with very long pages, five rounds each · December 26, 2026",
  evidence: "How we timed it, and every run",
};
