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
  "A photo editor can handle everyday retouching and still flatten a client’s layered file. Here’s how to read a grade, see what it covers and find out what happened to files like yours before you switch.";

export const methodSections: MethodSection[] = [
  {
    id: "scoring",
    heading: "Ranking criteria", // i18n-ignore: English research pages only.
    rows: [
      {
        topic: topic(0),
        explanation:
          "Each feature counts equally. Full support earns one point. Partial support, a required mod or a paid upgrade within the installed app earns half a point. Missing features and those that require a different edition or app earn zero.",
        sources: [["Feature checks", evidence + "README.md#feature-checks"]],
      },
      {
        topic: "Choosing features",
        explanation:
          "When choosing tasks, we give priority to ones we can verify in the original app. We also include tasks readers need even if the original can’t do them. Access to source code earns no points here.",
        sources: [],
      },
      {
        topic: "Unconfirmed features",
        explanation:
          "Every “yes” needs a source or a check of our own. If more than one feature in five is unknown, we withhold the grade.",
        sources: [],
      },
      {
        topic: "How unknowns affect the score",
        explanation:
          "We calculate the percentage twice, first omitting unknowns and then counting them as missing. If the letters agree, we show the lower score. Otherwise we give no grade. A longer checklist for one app can lower its grade but never raise it.",
        sources: [["Comparison data", docs + "app/lib/store-report.server.ts"]],
      },
      {
        topic: topic(1),
        explanation:
          "We choose the same files, folders or exports and the same tasks for each alternative before we start. A file must open correctly. After we edit and save a copy, it must reopen in the original app with the edit intact and everything else unchanged.",
        sources: [
          ["File test criteria", benchmarkMethodology.path + "#evidence"],
        ],
      },
      {
        topic: "Opening only",
        explanation:
          "When we can’t bring copies back, we check only whether the contents open correctly. We label the grade “opening only” and never add those files to the same count as files we could send back. The grade counts toward Overall, unless we mark it as a separate test.",
        sources: [],
      },
      {
        topic: "How many files count",
        explanation:
          "A letter needs 10 different files. We use files other people have published. We show the pass count beside the grade. Unclear results don’t pass, and small samples are less certain.",
        sources: [
          ["Recorded file comparisons", components + "store-file-results.ts"],
        ],
      },
      {
        topic: "When files aren’t available",
        explanation:
          "When a format’s projects aren’t published anywhere, we make ten in the original app ourselves and say so. We choose varied tasks and record the files, checksums and pass criteria before opening any of them in the alternative. We never swap projects after testing starts.",
        sources: [],
      },
      {
        topic: "Unsupported formats",
        explanation:
          "An app gets 0 (F) if the maker’s documentation or code and our own attempt both show that it can’t open the format at all.",
        sources: [],
      },
      {
        topic: "The original app",
        explanation:
          "On its own page, the original app is the reference, free or paid. When its files are its own and we haven’t graded them, Compatibility says Native, with no letter or number. Overall leaves it out, and the other grades share its weight. Alternatives are never Native.",
        sources: [],
      },
      {
        topic: "Exceptions",
        explanation:
          "Arc has no Overall because it shut down on December 22, 2026. There’s nothing to bring over for TinyPNG, so Compatibility doesn’t apply.",
        sources: [],
      },
      {
        topic: "Terminal colors",
        explanation:
          "We check 20 published themes in each terminal’s own format. The text, background and 16 terminal colors must match. After we change the background, save and reload, only the background should change.",
        sources: [],
      },
      {
        topic: "Excel and AutoCAD",
        explanation:
          "We change one cell in each of 20 workbooks. Excel must open the copy without asking to repair it. In AutoCAD drawings, page tabs and units must match. Even adding or dropping an unused layer or spare line type counts as an extra change.",
        sources: [
          ["Workbook tests", "/apps/alternatives/excel/#file-compatibility"],
        ],
      },
      {
        topic: "Whiteboards and video",
        explanation:
          "We copy each board into the other app. Shapes and arrows must stay separate and editable after saving, reopening and pasting back into the original. For video editors we use projects and exported timelines, including XML, EDL and OpenTimelineIO.",
        sources: [
          ["Shotcut tests", "/apps/reviews/shotcut/#file-compatibility"],
        ],
      },
      {
        topic: "Photoshop and Figma",
        explanation:
          "We use PSD files for Photoshop. For Figma, we changed one heading and counted a failure as soon as any step failed, including a visible difference in either editor.",
        sources: [],
      },
      {
        topic: "Missing views in Figma",
        explanation:
          "If the copy looked right in Figma but we couldn’t check the first view, we left the file out of the grade. That can make the result look worse.",
        sources: [],
      },
      {
        topic: "Code editor extensions",
        explanation:
          "Extension support counts under Features. For VS Code (OSS), we also look up the extensions three projects recommend in Open VSX. That check is background information only.",
        sources: [
          ["Extension catalog checks", evidence + "editors/catalog/README.md"],
        ],
      },
      {
        topic: topic(2),
        explanation:
          "A speed grade needs at least three comparable jobs with at least three valid rounds each. An app that skips a group job gets no grade. The job still counts for the others.",
        sources: [],
      },
      {
        topic: "Where we time apps",
        explanation:
          "We use the desktop app for products designed for desktop, a browser for web apps and a terminal for command-line tools. We exclude times if we can’t confirm which edition ran. Many apps still lack a grade. Pages with timings show the times themselves.",
        sources: [["Browser trials", evidence + "fieldwork/files/README.md"]],
      },
      {
        topic: "Short waits",
        explanation:
          "We skip a job if every app takes less than a second, since a shorter wait rarely interrupts your work. We also skip it if leaving out even one round would put every app under a second.",
        sources: [],
      },
      {
        topic: "Full credit",
        explanation:
          "An app within a tenth of a second of the fastest median time gets full credit. For actions people repeat often, we can time a series as one job. We report the total wait and allow a tenth of a second per action.",
        sources: [],
      },
      {
        topic: "The speed calculation",
        explanation:
          "For each job we divide the app’s median time by the longest time that earns full credit. We count any ratio below 1 as 1 so no job can push the score above 100. The score is 100 divided by the geometric mean of the ratios. Taking twice as long as the full-credit limit earns 50.",
        sources: [["Timing rules", components + "store-fieldwork.tsx"]],
      },
      {
        topic: "Close grades",
        explanation:
          "Within two points of a cutoff, we leave out each round in turn, keep the same jobs and find the fastest time again. A repeat replaces its original round. A new round counts separately. If the letter changes, we mark it “borderline” and show the score range.",
        sources: [],
      },
      {
        topic: "Coding tools",
        explanation:
          "We gave Codex CLI 0.180.0, Claude Code 2.1.355 and OpenCode 2.6.7 the same three scripted jobs in a terminal and checked each result. A stand-in on the same Mac supplied identical replies. No AI model ran, so the timings tell you nothing about the code these tools write.",
        sources: [
          ["Client trials", evidence + "fieldwork/coding-agents/README.md"],
        ],
      },
      {
        topic: topic(3),
        explanation: developmentRule,
        sources: [["Release months", evidence + "activity/releases.json"]],
      },
      {
        topic: "Release records",
        explanation: developmentLimits,
        sources: [
          ["Method and project mapping", evidence + "activity/README.md"],
        ],
      },
      {
        topic: "Newer apps",
        explanation:
          "Until December 24, 2026, an app needed at least six full months of releases. We now show how short a newer app’s record is. The small charts track changes to public code and don’t affect the grade.",
        sources: [["Recorded activity", evidence + "activity/snapshot.json"]],
      },
      {
        topic: topic(4),
        explanation:
          "A grade needs 3 firsthand reports. We label samples of 3 to 9 as small. With fewer than 3, we leave User feedback out of Overall. Positive reports earn one point, mixed reports half a point and negative reports zero. We average the points and multiply by 100. Each report counts equally, whatever its source.",
        sources: [],
      },
      {
        topic: "How much one source matters",
        explanation:
          "We recalculate the letter without each source in turn. If removing one source moves the result by more than one letter, we keep the grade and name that source under “About these grades”. We also name a source that supplied every report.",
        sources: [],
      },
      {
        topic: "Limits of user feedback",
        explanation:
          "Until December 24, 2026, a large shift could cost an app its grade. That change in the rule can change a grade even if the app hasn’t changed. Small samples are less certain, and people with strong opinions may be overrepresented.",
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
          "We search Hacker News by app name, starting on March 10 and September 10 each year from 2023 to 2026. For a common name like Arc, we also look for a word like “browser”.",
        sources: [],
      },
      {
        topic: "Review sites and forums",
        explanation:
          "We take Linux app store reviews in date order, including short ones. Elsewhere we follow the review site’s order. For some apps we read public forums without signing in, using their software sections and fixed searches for the same period.",
        sources: [],
      },
      {
        topic: "YouTube and X",
        explanation:
          "For some apps we use each site’s official API to read YouTube comments from the same period and posts on X. We exclude comments under the maker’s own videos and replies from the channel that posted a video.",
        sources: [],
      },
      {
        topic: "Dates on X",
        explanation:
          "All searches end on December 21, 2026. They start on March 10, 2023, January 1, 2025 or December 18, 2026, depending on the app. We take the newest posts first and stop at a fixed limit per app, so coverage starts later for busier apps.",
        sources: [],
      },
      {
        topic: "Sources we exclude",
        explanation:
          "Each app lists its sources. We skip sites that turn us away or prohibit this use, forums run by the maker, and communities devoted to a product we compare or a direct rival. We also exclude bug trackers and support forums.",
        sources: [],
      },
      {
        topic: "Whose opinions count",
        explanation:
          "We count each person’s latest opinion per site and count it only once if we can tell they posted on several sites. We exclude automated accounts and people who say they make or sell the app or a competing product.",
        sources: [],
      },
      {
        topic: "Which product counts",
        explanation:
          "We exclude opinions solely about a related product or superseded version, such as Photoshop Elements or Photoshop CS6 for Photoshop. Forum opinions solely about phone or tablet versions don’t count either.",
        sources: [],
      },
      {
        topic: "Office suites",
        explanation:
          "We count a report about an editor only if it discusses that editor specifically or evaluates a feature unique to it. A comment about the whole suite doesn’t count.",
        sources: [],
      },
      {
        topic: "How we classify opinions",
        explanation:
          "Using an app doesn’t by itself mean someone likes it. Two AI models from different companies judge each report independently. When they disagree, another AI model reads it too.",
        sources: [
          [
            "Source counts",
            evidence + "community/december/feedback-counts.json",
          ],
        ],
      },
      {
        topic: "Overall grades",
        explanation: weightsText(),
        sources: [],
      },
      {
        topic: "A score with missing grades",
        explanation:
          "An app with 100 for features, 50 for performance and 90 for development scores (100 × 40 + 50 × 20 + 90 × 10) ÷ 70 = 84.3. It’s 70% tested. The same weights apply in guides and reviews, so a new grade can change those scores too. Apps earn no bonus for beating the original, being popular or being ours.",
        sources: [["Grading code", components + "store-scoring.ts"]],
      },
      {
        topic: "Places in the ranking",
        explanation:
          "We rank eligible open source alternatives with a Features grade once we’ve tested at least 80% of the full weight. Apps we’ve tested less show their score under “Still being tested”, without a rank. The ranking page also names apps without a score. If a grade is missing, the score is a weighted average of the others and can change. The letter always follows the score.",
        sources: [["Ranked apps", docs + "app/lib/store-report.server.ts"]],
      },
      {
        topic: "Changes to eligibility",
        explanation:
          "Until December 24, 2026, we withheld some scores, including those for our own apps and apps with unfinished file tests. We now apply the same rule to every app. Until December 25, 2026, performance and user feedback didn’t count and a compatibility grade alone was enough for a score.",
        sources: [],
      },
      {
        topic: "Withdrawn results",
        explanation:
          "If we withdraw a file result, the app’s other grades determine its score until we have a replacement. Guides and reviews show the same scores.",
        sources: [],
      },
      {
        topic: "Apps with several comparisons",
        explanation:
          "An app can have several Features grades because each comparison covers a different job. For the ranking we choose the original whose main job most closely matches the purpose the alternative’s maker describes. The scores don’t influence that choice.",
        sources: [],
      },
      {
        topic: "Ties and filters",
        explanation:
          "Apps with the same displayed score share a place. We list the app with more coverage first. Filtering for apps that are at least 80% tested hides the others without changing scores or overall places.",
        sources: [["Ranking rule", components + "store-scoring.ts"]],
      },
      {
        topic: "Changing the weights",
        explanation:
          "Adjusting weights changes the order on the ranking page. Guides keep their usual weights. Setting a weight to zero doesn’t complete a score that’s missing that grade.",
        sources: [
          ["Ranking code", components + "store-benchmark-ranking.tsx"],
          ["Adjust the weights", benchmarkIndex.path],
        ],
      },
      {
        topic: "Colors in the grade table",
        explanation:
          "A and B are green, C is yellow, and D and F are red. Price and customization don’t affect Overall.",
        sources: [],
      },
      {
        topic: "Price colors",
        explanation:
          "Free apps, free tiers and apps free for non-commercial use appear in green. Paid apps appear in yellow, or red from $20 a month or $100 for a one-time purchase. We divide yearly prices by 12 and use the price shown in the table when an app has several.",
        sources: [["Recorded prices", evidence + "prices.json"]],
      },
      {
        topic: "Customization colors",
        explanation:
          "Green means open source code, yellow means extensions and red means settings alone.",
        sources: [["Color rules", components + "store-comparison-sources.ts"]],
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
          "We choose tasks from product docs, project checklists and firsthand accounts of switching apps. We use public files or examples with known answers and record versions, commands and checks. AI agents help run tests and classify feedback. Human editors review the findings and refine the writing and recommendations.",
        sources: [
          ["Test directory", evidence + "README.md"],
          ["Workflow notes", evidence + "fieldwork/README.md"],
        ],
      },
      {
        topic: "Compare the pixels",
        explanation:
          "We opened 26 small PSDs from an open-source test set in the Mac apps PhotoCraft 0.24.6 and Compositor 2.1.1. We compared each exported PNG with Photoshop’s over black and white backgrounds. A small difference can change a design even when most pixels match.",
        sources: [
          ["Pixel comparison code", evidence + "psd-import/compare.py"],
        ],
      },
      {
        topic: "What the PSD check covered",
        explanation:
          "We added an empty layer, saved a copy and opened it in Photoshop. We didn’t change masks, text or filters, or save copies that already looked wrong in Compositor. These files isolate individual features. They don’t show how large projects open or count toward a grade.",
        sources: [["PSD protocol", evidence + "psd-import/mac-apps/README.md"]],
      },
      {
        topic: "Files we left out",
        explanation:
          "We excluded three 32-bit files that Compositor rejected and one file with an artboard. Allowing eight levels of difference per color channel, 17 of the other 22 passed in PhotoCraft and nine in Compositor.",
        sources: [],
      },
      {
        topic: "Lost editing options",
        explanation:
          "Five of Compositor’s nine passing files came back less editable. A color adjustment disappeared, or Smart Objects, shapes or fill layers became plain pixels.",
        sources: [],
      },
      {
        topic: "Photoshop templates",
        explanation:
          "We used free templates from two design sites with PhotoCraft’s web edition 0.24.6 and Compositor 1.9.5. We compared each template with Photoshop’s view, then saved one edit as a PSD and compared it in Photoshop with the same edit made there.",
        sources: [],
      },
      {
        topic: "How we judged the edits",
        explanation:
          "A script checked that each edit was present. Two AI reviewers compared pictures without knowing which app made them. A third decided when they disagreed.",
        sources: [],
      },
      {
        topic: "Why we used 19 templates",
        explanation:
          "We planned to use 20 templates, but only 19 passed our checks. One download exceeded our usual 100 MB limit. After others dropped out, we raised the limit to 250 MB to include it.",
        sources: [],
      },
      {
        topic: "Differences in PhotoCraft",
        explanation:
          "In three templates, texture, shine or shading was missing or looked flatter when opened. All three saved copies looked right in Photoshop.",
        sources: [],
      },
      {
        topic: "Differences in Compositor",
        explanation:
          "In seven templates, texture, light or shading was missing or looked flatter. Two showed clearly different colors.",
        sources: [["Photoshop study", "/apps/alternatives/photoshop/"]],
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
