import { benchmarkIndex, benchmarkMethodology } from "./benchmark-pages";
import { lettersNeedRecheck } from "./store-community-data";
import {
  benchmarkFields,
  defaults,
  feedbackCountsTowardOverall,
} from "./store-scoring";

const docs =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/";
const evidence = docs + "scripts/store-evidence/";
const components = docs + "app/components/store-site/";

const topic = (i: number) =>
  [
    benchmarkFields[i],
    ...(defaults[i] ? [Math.round(defaults[i]) + "%"] : []),
  ].join(" · ");

type MethodSection = {
  id: string;
  heading: string;
  rows: {
    topic: string;
    explanation: string;
    sources: [string, string][];
  }[];
};

// English research edition. The HTML and Markdown editions use the same explanations.
export const methodologyIntro =
  "We rank alternatives by how well they fit the job of a specific app. A photo editor can cover everyday retouching and still change a client’s layered file. Use the score to narrow your choices, then check what happened to files like yours.";

export const methodSections: MethodSection[] = [
  {
    id: "scoring",
    heading: "Ranking criteria", // i18n-ignore: English research pages only.
    rows: [
      {
        topic: topic(0),
        explanation:
          "We give the most weight to tasks we can verify in the original app. Full support earns one point, partial support or a required mod earns half, and missing support earns zero. The score is the points as a share of the list. Every “yes” needs a source or a test of our own. Without one, the row counts as unknown. When more than one row in five is unknown, we give no grade. Otherwise we work out the score without the unknown rows and again as if the app lacked those features. If both earn the same letter we show the lower number, and if not we give no grade. Some guides also have a longer list of features we checked for one app, which can lower that app’s grade but never raise it.",
        sources: [
          ["Feature checks", evidence + "README.md#feature-checks"],
          ["Comparison data", docs + "app/lib/store-report.server.ts"],
        ],
      },
      {
        topic: topic(1),
        explanation:
          "We score the share of comparable files or extension IDs that pass each check. For VS Code (OSS), we look up the recommended extensions of three projects in Open VSX by publisher and ID. This measures catalog availability only. For Figma files we check visual differences. A PSD has to look right in the app, then open in Photoshop from a saved copy with our edit in place and still look right. Being able to read a file earns nothing by itself.",
        sources: [
          ["File test criteria", benchmarkMethodology.path + "#evidence"],
          ["Recorded file comparisons", components + "store-file-results.ts"],
          ["Extension catalog checks", evidence + "editors/catalog/README.md"],
        ],
      },
      {
        topic: topic(2),
        explanation:
          "We time desktop-first products in their desktop apps, web-first products in a browser and command-line tools in a terminal. We exclude timings when we can’t confirm which edition ran. A score requires at least two matching tasks with three or more trials per app for each task. For each task we divide the app’s median time by the fastest median in its group. The score is 100 divided by the median of those ratios. Taking twice as long earns 50. For Photoshop and its alternatives we combine the ratios with a geometric mean instead, and grade only the editors that ran every task. Desktop editor scores use the first captured readable text and first visible edit on the M2 Pro. We gave Claude Code and OpenCode the same tasks and checked for the same results. Local scripts used each client’s own protocol. No AI model ran.",
        sources: [
          ["Timing rules", components + "store-fieldwork.tsx"],
          ["Client trials", evidence + "fieldwork/dev/README.md"],
          ["Browser trials", evidence + "fieldwork/files/README.md"],
          ["Desktop editor trials", evidence + "editors/readable/README.md"],
        ],
      },
      {
        topic: topic(3),
        explanation:
          "We divide the months that had a public release by the full months since the product first came out, counting at most the last 12. Previews and nightly builds don’t count. We leave out months we couldn’t check, and give no grade when that’s more than one in five or when a product publishes neither numbered versions nor dated notes. The small charts show how often the public code changed. They don’t affect the grade.",
        sources: [
          ["Release months", evidence + "activity/releases.json"],
          ["Method and project mapping", evidence + "activity/README.md"],
          ["Recorded activity", evidence + "activity/snapshot.json"],
        ],
      },
      {
        topic: topic(4),
        explanation: `We need 40 firsthand reports in total across the sources we count. Bug trackers and support forums don’t count. Positive reports earn one point, mixed reports half and negative reports zero, and the score is the average out of 100. We work out the letter again without each source in turn, and give no grade if any result is more than one letter away. With 40 reports, the score is good to about 15 points either way. We changed this rule on December 22, 2026, because a few posts could switch a whole source on or off. ${lettersNeedRecheck ? "An app has no grade until we’ve rechecked it under the new rule." : "We’re rechecking every app under the new rule. Until we get to one, it keeps its earlier grade, which needed 40 reports from a single source."} People with strong opinions may be overrepresented.`,
        sources: [
          ["How we found reports", evidence + "fieldwork/README.md"],
          [
            "Source counts",
            evidence + "community/december/feedback-counts.json",
          ],
        ],
      },
      {
        topic: "How we collect reports",
        explanation:
          "For the apps we’ve rechecked, we search Hacker News and Bluesky for the app’s name alone on eight fixed dates, March 10 and September 10 from 2023 to 2026, and label everything we find. If that gives fewer than 40 opinions, we take every mention since January 2023 or since the app’s launch if that’s later. We read app store reviews in date order and keep the short ones. We couldn’t read some Reddit and review site posts again, so we labeled those from our own earlier summaries. Older posts can still appear as quotes without counting toward the grade.",
        sources: [
          [
            "Source counts",
            evidence + "community/december/feedback-counts.json",
          ],
        ],
      },
      {
        topic: "Overall grades",
        explanation: `An app gets an overall grade and a place in the ranking once it has a grade in every category that applies to it${feedbackCountsTowardOverall ? "" : ", apart from user feedback"}. Our guides and reviews use the same rule and weights. Compatibility doesn’t apply when there are no files or extensions to compare, as with a browser, so we leave it out and share its weight among the rest. A browser with 100 for features, 96 for performance, 100 for development and 65 for user feedback scores ${feedbackCountsTowardOverall ? "(100 × 40 + 96 × 20 + 100 × 10 + 65 × 10) ÷ 80 = 94.6" : "(100 × 40 + 96 × 20 + 100 × 10) ÷ 70 = 98.9, because user feedback doesn’t count toward it"}. Overall grades start at 90 for A, 75 for B and 50 for C. Lower scores earn D.`,
        sources: [["Grading code", components + "store-scoring.ts"]],
      },
      {
        topic: "Changing the weights",
        explanation:
          "You can move the weights on the ranking page. It reorders the apps there and leaves our guides alone. Setting a weight to zero doesn’t rank an app that’s still missing that grade.",
        sources: [
          ["Ranking code", components + "store-benchmark-ranking.tsx"],
          ["Adjust the weights", benchmarkIndex.path],
        ],
      },
    ],
  },
  {
    id: "evidence",
    heading: "Test methods", // i18n-ignore: English research pages only.
    rows: [
      {
        topic: "Choose a task",
        explanation:
          "We look for switching problems in product documentation, project checklists and firsthand accounts. We use public files or create examples with known answers, then record the versions, commands and checks. AI agents help run the tests and classify feedback.",
        sources: [
          ["Test directory", evidence + "README.md"],
          ["Workflow notes", evidence + "fieldwork/README.md"],
        ],
      },
      {
        topic: "Compare the pixels",
        explanation:
          "We tried 26 PSDs in the PhotoCraft 0.24.6 and Compositor 2.1.1 Mac apps and compared each exported PNG with Photoshop’s, over black and white backgrounds. Then we added an empty layer, saved a copy and opened it in Photoshop. That doesn’t test changing a mask, text or a filter. We didn’t save copies of files that already looked wrong in Compositor. Three 32-bit files, which Compositor turned down, and one with an artboard aren’t counted. With a tolerance of eight levels per color channel, 17 of the other 22 passed in PhotoCraft and nine in Compositor. Five of those nine came back less editable: a color adjustment was dropped, or Smart Objects, shapes or fill layers became plain pixels. A small patch can change the design even when most pixels match.",
        sources: [
          ["Photoshop study", "/apps/alternatives/photoshop/"],
          ["PSD protocol", evidence + "psd-import/mac-apps/README.md"],
          ["Pixel comparison code", evidence + "psd-import/compare.py"],
        ],
      },
      {
        topic: "Grade Figma imports",
        explanation:
          "FigCraft and OpenPencil opened all 25 public Figma files. We could compare 21 nonblank designs to embedded previews at the same crop and scale. Three files lacked previews and another had no page content. We count a pixel as different if any RGB channel shifts by more than 16 levels out of 255. A file passes if at most 5% of its pixels differ. The grade is 100 × passes ÷ 21, rounded to one decimal place. These cutoffs allow for small rendering differences. A stale preview or a missing font can still affect this visual check.",
        sources: [
          ["Design files", evidence + "fig-files/manifest.json"],
          ["Rendering protocol", evidence + "fig-files/README.md"],
          ["Per-file results", evidence + "fig-files/report.json"],
        ],
      },
      {
        topic: "Check recovery after a failed edit",
        explanation:
          "We gave OpenCode and T3 Code the same scripted tool calls, including a failed edit and its repair. We checked that each client fixed the CSV export and preserved an existing filename and an untracked note. The script supplied the solution, so this test tells us how the clients handle errors.",
        sources: [
          ["Recovery checks", evidence + "coding-tools/controls/README.md"],
        ],
      },
    ],
  },
  {
    id: "limits",
    heading: "Guide grades and rankings", // i18n-ignore: English research pages only.
    rows: [
      {
        topic: "Coverage depends on the job",
        explanation:
          "The ranking covers selected comparisons. Each guide uses the default weights above. Changing the weights updates the rankings only. Each original has its own task list, so compare alternatives for the same job first.",
        sources: [
          ["Guide grading code", components + "store-grade-table.tsx"],
          ["Comparison guides", "/apps/alternatives/"],
        ],
      },
    ],
  },
];

export function methodologyMarkdown() {
  return [
    "# " + benchmarkMethodology.title,
    methodologyIntro,
    ...methodSections.flatMap(({ heading, rows }) => [
      "## " + heading,
      ...rows.flatMap(({ topic, explanation, sources }) => [
        "### " + topic,
        explanation,
        sources
          .map(([name, href]) => "[" + name + "](" + href + ")")
          .join(" · "),
      ]),
    ]),
    "",
  ].join("\n\n");
}
