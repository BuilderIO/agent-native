import { benchmarkIndex, benchmarkMethodology } from "./benchmark-pages";
import { developmentRule, developmentLimits } from "./store-development";
import { benchmarkFields, defaults, weightsText } from "./store-scoring";

const docs =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/";
const evidence = docs + "scripts/store-evidence/";
const components = docs + "app/components/store-site/";

const topic = (i: number) =>
  [benchmarkFields[i], defaults[i] + "%"].join(" · ");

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
          "We give the most weight to tasks we can verify in the original app. Full support earns one point, partial support or a required mod earns half, and missing support earns zero. If the version we graded lacks a feature but its maker sells it in a paid plan or another edition, that also earns half a point. Every row counts the same, and the score is the points as a share of the list. The list can include things readers need that the original doesn’t do. Being able to read the source code isn’t counted here. Every “yes” needs a source or a test of our own. Without one, the row counts as unknown. When more than one row in five is unknown, we give no grade. Otherwise we work out the score without the unknown rows and again as if the app lacked those features. If both earn the same letter we show the lower number, and if not we give no grade. Some guides also have a longer list of features we checked for one app, which can lower that app’s grade but never raise it.",
        sources: [
          ["Feature checks", evidence + "README.md#feature-checks"],
          ["Comparison data", docs + "app/lib/store-report.server.ts"],
        ],
      },
      {
        topic: topic(1),
        explanation:
          "Compatibility is what you can bring with you: files, or the settings, bookmarks, extensions and projects of apps that don’t keep files. For terminals, we check 20 published color themes in each app’s own format. The text, background and 16 terminal colors must match the theme. After we change the background, save and reload the settings, only the background should change. It applies to every app except the ones we compare with TinyPNG, where there’s nothing to bring. We choose one set of files for each comparison and use it for every app we test there. A test can stop as soon as a step fails. For documents, the steps are to open a file, make a small edit, save a copy and open that copy in the original. A file passes if it looks right in the app, the original opens the copy with the edit in place, and the copy looks right there too. The grade is the share that pass. A letter needs clear results for at least 10 different files published by other people. Unclear results don’t count as passes. Small samples are less certain. If we made the files ourselves, we show the count without a letter, whatever the result. An app that can’t open the file type at all gets 0, an F, even without 10 files. We check the maker’s code or documentation and look for a way in the app ourselves first. An app that could open the files but hasn’t been tested has no grade. For Photoshop the files are PSDs. For Excel they’re 20 workbooks, where we change one cell and Excel has to open the copy without asking to repair it. For AutoCAD drawings, the page tabs and units also have to match, and nothing besides our edit may change. Unused entries that an app adds or drops, such as an empty layer or a spare line type, count as a change. For whiteboards, we copy each board and paste it into the other app. Its shapes and arrows have to stay separate and editable, and still be there after we save it, reopen it and paste it back into the original. For video editors they’re projects and the timeline formats other editors export, such as XML, EDL and OpenTimelineIO. For Figma we changed one heading. We counted a file as soon as a step failed, including a visible difference in either editor. If the copy looked right in Figma but we couldn’t check the first view, we left that file out of the grade. That can make the result look worse. Extension support counts under Features. For VS Code (OSS), we also look up the extensions three projects recommend in Open VSX, but that’s background information. When the files are in the own format of an original with a paid plan, such as PSD for Photoshop, that original is the reference, so it has no letter there. Without a measured result, it counts as 100 in the original’s overall grade, but not toward the percentage tested. Ranked apps never get this credit.",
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
          "Many apps don’t have a speed grade yet. Pages with timings show the times themselves. We time desktop-first products in their desktop apps, web-first products in a browser and command-line tools in a terminal. We exclude timings when we can’t confirm which edition ran. A speed grade takes at least three different jobs that match the other apps’, with at least three valid rounds of each. An app that skipped one of its group’s jobs gets no speed grade, but the job still counts for the others. We skip jobs that take every app less than a second and give full credit to any app within a tenth of a second of the fastest, counting only the extra wait beyond that. A wait under a second rarely breaks your train of thought, so those jobs say little about which app to pick. We also skip a job if leaving out one round would put every app under a second. When people repeat an action over and over, we can time a run of repeats as one job. That job shows the total wait, and each repeated action gets its own tenth of a second. For each job, we divide an app’s middle time by the longest time that still earns full credit. A time within that limit counts as 1, so no job can lift a score above 100. We combine those ratios with a geometric mean, and the score is 100 divided by that mean. Taking twice as long as full credit allows earns 50. When a score is within two points of a letter’s cutoff, we work it out again without each round in turn, using the same jobs and finding the fastest app’s time again. A repeat of one round takes that round’s place, and a new round counts on its own. If the letter changes, we call the grade “borderline” and show the range of scores. We gave Codex CLI 0.180.0, Claude Code 2.1.355 and OpenCode 2.6.7 the same three scripted jobs in a terminal and checked each run’s work. A stand-in for the AI model on the same Mac gave all three the same scripted replies. No AI model ran, so those times say nothing about the code any of them writes.",
        sources: [
          ["Timing rules", components + "store-fieldwork.tsx"],
          ["Client trials", evidence + "fieldwork/coding-agents/README.md"],
          ["Browser trials", evidence + "fieldwork/files/README.md"],
        ],
      },
      {
        topic: topic(3),
        explanation: `${developmentRule} ${developmentLimits} Until December 24, 2026, an app needed at least six full months of releases. Newer apps can now have this grade too, and the details say how short their record is. The small charts show how often the public code changed. They don’t affect the grade.`,
        sources: [
          ["Release months", evidence + "activity/releases.json"],
          ["Method and project mapping", evidence + "activity/README.md"],
          ["Recorded activity", evidence + "activity/snapshot.json"],
        ],
      },
      {
        topic: topic(4),
        explanation:
          "A grade needs 10 firsthand reports. Small samples are less certain. Positive reports earn one point, mixed reports half a point and negative reports zero. We average the points and multiply by 100. Every report counts the same, wherever it comes from. We also work out the letter without each source. If it would move by more than one grade, we keep the grade and name that source under “About these grades”. We also name the source when it accounts for every report. Until December 24, 2026, such a difference could cost an app its letter, so a grade can change even when the app hasn’t. People with strong opinions may be overrepresented.",
        sources: [
          [
            "Source counts",
            evidence + "community/december/feedback-counts.json",
          ],
        ],
      },
      {
        topic: "How we collect reports",
        explanation:
          "We search Hacker News by app name, starting on March 10 and September 10 each year from 2023 to 2026. For common names like Arc, we also check for a word like “browser”. We take Linux app store reviews in date order, including short ones. On review sites, we follow the site’s own order. For some apps, we also read public forums without signing in. We go through a forum’s software sections and a fixed list of searches, and keep reports from the same period. For some apps, we also count comments under YouTube videos and posts on X, read through each site’s official API. The YouTube comments come from the same period. On X, every search ends on December 21, 2026. It starts on March 10, 2023, January 1, 2025 or December 18, 2026, depending on the app. We stop at a set number of posts per app, newest first, so the posts for busier apps start later. We exclude comments under the maker’s own videos and replies by the channel that posted the video. Each app’s sources are listed with its reports. We leave out forums whose rules don’t allow this, any site that turns us away, forums run by an app’s maker, and communities built around one of the apps we compare or a direct rival. We count each person’s latest opinion on each site, and only once when we can tell that the same person posts on several. An opinion only about a sister product or a replaced version, such as Photoshop Elements or Photoshop CS6 for Photoshop, doesn’t count. We count a report for an editor only when it discusses that editor specifically or assesses a feature unique to it. General comments about the office suite don’t count. In forums, we also leave out opinions that are only about an app’s phone or tablet version. Using an app alone doesn’t mean someone likes it. Two AI models from different companies judge each report independently. Where they disagree, another AI model reads it too. We exclude bug trackers, support forums, automated accounts and people who say they make or sell the app or a competing product.",
        sources: [
          [
            "Source counts",
            evidence + "community/december/feedback-counts.json",
          ],
        ],
      },
      {
        topic: "Overall grades",
        explanation: `${weightsText()} Our guides and reviews use the same rule and weights, so a score there can change too when a missing grade comes in. An app with 100 for features, 50 for performance and 90 for development scores (100 × 40 + 50 × 20 + 90 × 10) ÷ 70 = 84.3, and is 70% tested. An app doesn’t get extra points for beating the original, for being popular or for being ours.`,
        sources: [["Grading code", components + "store-scoring.ts"]],
      },
      {
        topic: "Places in the ranking",
        explanation:
          "We rank eligible open source alternatives that have a features grade. The ranking page names the apps that don’t have a place yet. When a grade is missing, the score is a weighted average of the others and can still change. The letter always follows the score. Until December 24, 2026, we held back some scores, such as those of our own apps and of apps with an unfinished file test. Now they show too, by the same rule for every app. Until December 25, 2026, performance and user feedback didn’t count, and a compatibility grade alone was enough for a score. If we withdraw a file test result, the score uses the app’s other grades until we have a new one. Guides and reviews show the same scores. Each page checks the features people need when switching from that original, so an app we compare with several has several features grades. The ranking uses one: the original whose main job is closest to what the app’s own maker says it is. That choice doesn’t depend on the scores. Apps that show the same score share a place, and the one we’ve tested more is listed first. You can show only the apps that are at least 80% tested. That hides the others and doesn’t change a score or an overall place.",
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
      {
        topic: "Colors in the grade table",
        explanation:
          "A and B are green, C is yellow, and D and F are red. A price is green when the app is free, has a free tier or is free for non-commercial use. A paid app is yellow, or red from $20 a month or $100 for a one-time purchase. We divide yearly prices by 12, and when an app has several prices, the one in the table counts. For customization, open source code is green, extensions are yellow and settings alone are red. Price and customization don’t count toward the overall grade.",
        sources: [
          ["Color rules", components + "store-comparison-sources.ts"],
          ["Recorded prices", evidence + "prices.json"],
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
          "We tried 26 small PSDs from an open-source test set in the PhotoCraft 0.24.6 and Compositor 2.1.1 Mac apps and compared each exported PNG with Photoshop’s, over black and white backgrounds. Then we added an empty layer, saved a copy and opened it in Photoshop. That doesn’t test changing a mask, text or a filter. We didn’t save copies of files that already looked wrong in Compositor. Three 32-bit files, which Compositor turned down, and one with an artboard aren’t counted. With a tolerance of eight levels per color channel, 17 of the other 22 passed in PhotoCraft and nine in Compositor. Five of those nine came back less editable: a color adjustment was dropped, or Smart Objects, shapes or fill layers became plain pixels. The files show whether individual Photoshop features look right, not how large real projects open. They don’t count toward a grade. A small patch can change the design even when most pixels match.\n\nWe used free Photoshop templates from two design sites with PhotoCraft’s web edition, version 0.24.6, and Compositor 1.9.5. We compared how each template looked in the app and in Photoshop. Then we made one edit in the app, saved a PSD and compared it in Photoshop with the same edit made there. A script checked that each edit was there. Two AI reviewers compared the pictures without knowing which app made them. When they disagreed, a third one decided. We’d planned 20 templates, but only 19 passed our checks. One download was larger than our usual 100 MB limit. After others had dropped out, we raised the limit to 250 MB to include it. Main problems in the templates that failed in PhotoCraft: texture, shine or shading that was missing or flatter when the file opened (3). In all three, the saved copy looked right in Photoshop. Main problems in the templates that failed in Compositor: texture, light or shading that was missing or flatter (7) and clearly different colors (2).",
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
