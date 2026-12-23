import { benchmarkIndex, benchmarkMethodology } from "./benchmark-pages";
import { lettersNeedRecheck } from "./store-community-data";
import { benchmarkFields, defaults, weightsText } from "./store-scoring";

const docs =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/";
const evidence = docs + "scripts/store-evidence/";
const components = docs + "app/components/store-site/";

const topic = (i: number) =>
  [
    benchmarkFields[i],
    defaults[i] ? Math.round(defaults[i]) + "%" : "Not counted yet",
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
          "We give the most weight to tasks we can verify in the original app. Full support earns one point, partial support or a required mod earns half, and missing support earns zero. Every row counts the same, and the score is the points as a share of the list. The list can include things readers need that the original doesn’t do. Being able to read the source code isn’t counted here. Every “yes” needs a source or a test of our own. Without one, the row counts as unknown. When more than one row in five is unknown, we give no grade. Otherwise we work out the score without the unknown rows and again as if the app lacked those features. If both earn the same letter we show the lower number, and if not we give no grade. Some guides also have a longer list of features we checked for one app, which can lower that app’s grade but never raise it.",
        sources: [
          ["Feature checks", evidence + "README.md#feature-checks"],
          ["Comparison data", docs + "app/lib/store-report.server.ts"],
        ],
      },
      {
        topic: topic(1),
        explanation:
          "Only work files you can move between apps count here. We choose one set of files for each comparison and use it for every app we test there. A test can stop as soon as a step fails. The steps are to open a file, make a small edit, save a copy and open that copy in the original. A file passes if it looks right in the app, the original opens the copy with the edit in place, and the copy looks right there too. The grade is the share that pass. For Photoshop the files are PSDs. For Excel they’re 20 workbooks, where we change one cell and Excel has to open the copy without asking to repair it. For video editors they’re projects and the timeline formats other editors export, such as XML, EDL and OpenTimelineIO. An app gets 0 when it has no way to open the files and its maker’s own pages agree. An app that could open them but hasn’t been tested has no grade. We don’t grade .fig files yet. Extension support counts under Features. For VS Code (OSS), we also look up the extensions three projects recommend in Open VSX, but that’s background information. When the files are in the original app’s own format, such as PSD for Photoshop, the original gets an A that says “Sets the standard” instead of a score. We don’t measure that grade. It counts as 100 in the original’s overall grade.",
        sources: [
          ["File test criteria", benchmarkMethodology.path + "#evidence"],
          ["Workbook tests", "/apps/alternatives/excel/#file-compatibility"],
          ["Shotcut tests", "/apps/reviews/shotcut/#file-compatibility"],
          ["Recorded file comparisons", components + "store-file-results.ts"],
          ["Extension catalog checks", evidence + "editors/catalog/README.md"],
        ],
      },
      {
        topic: topic(2),
        explanation:
          "Only a few apps have a speed grade so far, and speed doesn’t count toward the overall grade. Pages with timings show the times themselves. We time desktop-first products in their desktop apps, web-first products in a browser and command-line tools in a terminal. We exclude timings when we can’t confirm which edition ran. A speed grade takes at least three different jobs that match the other apps’, with at least three valid rounds of each. An app that skipped one of its group’s jobs gets no speed grade, but the job still counts for the others. We skip jobs that take every app less than a second and give full credit to any app within a tenth of a second of the fastest, counting only the extra wait beyond that. A wait under a second rarely breaks your train of thought, so those jobs say little about which app to pick. We also skip a job if leaving out one round would put every app under a second. When people repeat an action over and over, we can time eight in a row as one job. That job shows the total wait, and each of the eight actions gets its own tenth of a second. For each job, we divide an app’s middle time by the longest time that still earns full credit. A time within that limit counts as 1, so no job can lift a score above 100. We combine those ratios with a geometric mean, and the score is 100 divided by that mean. Taking twice as long as full credit allows earns 50. When a score is within two points of a letter’s cutoff, we work it out again without each round in turn, using the same jobs and finding the fastest app’s time again. A repeat of one round takes that round’s place, and a new round counts on its own. If the letter changes, we call the grade “borderline” and show the range of scores. Desktop editor timings use the first captured readable text and first visible edit on the M2 Pro. We gave Claude Code 2.1.353 and OpenCode 1.19.6 the same two scripted tasks and checked for the same results. Local scripts used each client’s own protocol. No AI model ran, so those times say nothing about the code either one writes.",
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
        explanation: `We need 40 firsthand reports in total across the sources we count. Bug trackers and support forums don’t count. Positive reports earn one point, mixed reports half and negative reports zero, and the score is the average out of 100. We work out the letter again without each source in turn, and give no grade if any result is more than one letter away. That check needs at least two sources, so an app with reports from only one can still get a grade. If an app has at least 20 reports that passed our final check but no grade, we show how many are positive, such as “45 of 74 positive”, and say why there’s no grade. With only 40 reports, chance alone can move the score by about 15 points either way. That’s a rough guide, because the people who post aren’t a random sample. We changed this rule on December 22, 2026, because a few posts could switch a whole source on or off. ${lettersNeedRecheck ? "An app has no grade until we’ve rechecked it under the new rule." : "We’re rechecking every app under the new rule. Until we get to one, it keeps its earlier grade, which needed 40 reports from a single source."} People with strong opinions may be overrepresented.`,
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
          "We search Hacker News and Bluesky for the app’s name, sometimes with a word like “browser”. We start on March 10 and September 10 in each year from 2023 to 2026. Some searches go back to January 2023 or the app’s launch, whichever came later. Bluesky cut some results short. We read app store reviews in date order, including short ones. For Linux app store reviews, we use the maker’s own listing. A report about an office suite counts only for the app it clearly describes. We leave out reports from people who say they make or sell the app or a rival that was already available when they wrote. We exclude automated accounts when a profile clearly and seriously says it’s automated, the site gives it a bot badge, or it’s plainly a feed. A joke or a username alone doesn’t count as evidence. For reposts, we check the original and count the writer’s own experience once. Some earlier counts still include reports labeled from summaries. When we recheck a report, we need the writer’s own words. A quote can illustrate a point without counting toward the grade.",
        sources: [
          [
            "Source counts",
            evidence + "community/december/feedback-counts.json",
          ],
        ],
      },
      {
        topic: "Overall grades",
        explanation: `${weightsText()} Our guides and reviews use the same rule and weights, so scores there can say “so far” too. Compatibility doesn’t apply when there are no work files to move, as with a browser, so we leave it out and share its weight among the rest. A browser with 100 for features and 90 for development scores (100 × 40 + 90 × 10) ÷ 50 = 98. The other grades still have their own columns once an app has one.`,
        sources: [["Grading code", components + "store-scoring.ts"]],
      },
      {
        topic: "Places in the ranking",
        explanation:
          "We rank eligible open source alternatives that have a features grade. The ranking page explains why some apps don’t have a place yet. When a grade that counts is missing, the score is a weighted average of the others and says “so far”. A letter waits for every grade that applies and counts. We hold our own apps until they have a letter. We also hold a score when our file tests suggest it could change by more than 10 points. Guides and reviews hold back the same scores and say why. Each page checks the features people need when switching from that original, so an app we compare with several has several features grades. The ranking uses one: the original whose main job is closest to what the app’s own maker says it is. That choice doesn’t depend on the scores. Apps that show the same score share a place, and a complete grade is listed before one “so far”.",
        sources: [
          ["Ranked apps", docs + "app/lib/store-report.server.ts"],
          ["Ranking rule", components + "store-scoring.ts"],
        ],
      },
      {
        topic: "Changing the weights",
        explanation:
          "You can move the weights on the ranking page. It reorders the apps there and leaves our guides alone. Setting a weight to zero doesn’t finish the score of an app that’s still missing that grade.",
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
          "The ranking covers the apps in our guides and reviews that have open source code. Some of them also have paid or closed parts. Each guide uses the default weights above. Changing the weights updates the rankings only. Each original has its own task list, so compare alternatives for the same job first.",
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
