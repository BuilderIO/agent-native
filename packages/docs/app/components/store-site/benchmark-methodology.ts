import {
  benchmarkIndex,
  benchmarkMethodology,
  photoshopStudy,
} from "./benchmark-pages";

const docs =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/";
const evidence = docs + "scripts/store-evidence/";
const components = docs + "app/components/store-site/";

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
        topic: "Core features · 40%",
        explanation:
          "We give the most weight to tasks we can verify in the original app. Full support earns one point, partial support or a required mod earns half, and missing or unverified support earns zero. We divide by the number of tasks and express the result as a percentage.",
        sources: [
          ["Feature checks", evidence + "README.md#feature-checks"],
          ["Comparison data", docs + "app/lib/store-report.server.ts"],
        ],
      },
      {
        topic: "Compatibility · 20%",
        explanation:
          "We score the share of comparable files or extension IDs that pass each check. For VS Code (OSS), we look up the recommended extensions of three projects in Open VSX by publisher and ID. This measures catalog availability only. For PSD and Figma files we check visual differences. For Office files we check content after export, editing and reopening. A decoder check alone earns no compatibility score.",
        sources: [
          ["File test criteria", benchmarkMethodology.path + "#evidence"],
          [
            "Recorded file comparisons",
            components + "store-benchmark-compatibility.ts",
          ],
          ["Extension catalog checks", evidence + "editors/catalog/README.md"],
        ],
      },
      {
        topic: "Performance · 20%",
        explanation:
          "We need at least two matching tasks with three or more trials per app. For each task we divide the app’s median time by the fastest median in its group. The score is 100 divided by the median of those ratios. Taking twice as long earns 50. Board navigation compares a 120-pixel pan and restoring the fitted view. Frame exports compare SVG, PDF, PNG and JPEG across Figma and both alternatives. Photoshop and PhotoCraft use PNG and JPEG saves to disk. File sizes, compression and automation differ, so these scores describe the tested workflows. Desktop editor scores use the first captured readable text and first visible edit on the M2 Pro. VS Code (OSS) uses the visible edit, a 10 MiB save and two 50 MiB commands against VS Code. Scripted CLI tasks measure the clients with identical local responses and no AI inference.",
        sources: [
          ["Timing rules", components + "store-fieldwork.tsx"],
          ["Client trials", evidence + "fieldwork/dev/README.md"],
          ["Browser trials", evidence + "fieldwork/files/README.md"],
          [
            "Board navigation",
            evidence + "fieldwork/boards/README.md#diagram-navigation",
          ],
        ],
      },
      {
        topic: "Active development · 10%",
        explanation:
          "For Chrome we count weeks with stable Mac release announcements. For public repositories we count weeks with commits. One commit counts as much as a hundred in a week. Nine active weeks out of 12 earn 75 points. Archived projects score zero. We count the whole default branch, including automated work. Our Mail, Calendar and Clips guides show the same activity because those apps share a repository.",
        sources: [
          ["Project mapping", evidence + "activity/repos.json"],
          ["GitHub queries", evidence + "activity/collect.mjs"],
          ["Recorded activity", evidence + "activity/snapshot.json"],
        ],
      },
      {
        topic: "User sentiment · 10%",
        explanation:
          "We require 40 firsthand reports per source for each product and exclude GitHub issues and Super User. Positive reports earn one point, mixed reports half and negative reports zero. We pool qualifying reports and round the average to a score out of 100. People with strong opinions may be overrepresented.",
        sources: [
          ["How we found reports", evidence + "fieldwork/README.md"],
          ["Source counts", evidence + "community/december/counts.json"],
        ],
      },
      {
        topic: "Changing the weights",
        explanation:
          "Multiply each score by its weight and divide the sum by the total weight of the available scores. If only core features and activity have scores, 90 for features and 75 for activity gives (90 × 40 + 75 × 10) ÷ 50 = 87. We drop the weight of any missing score. Overall grades start at 90 for A, 75 for B and 50 for C. Lower scores earn D. A dash appears if no available score has weight.",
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
          "We scripted Photoshop and drove PhotoCraft in a browser. Both opened 26 PSDs. Three needed tone mapping and one exported at different dimensions. Of 22 comparable pairs, 12 matched exactly on black and white backgrounds. With a tolerance of eight levels per color channel, 17 passed. A small patch can change the design even when most pixels match.",
        sources: [
          ["Photoshop study", photoshopStudy.path],
          ["PSD protocol", evidence + "psd-import/README.md"],
          ["Pixel comparison code", evidence + "psd-import/compare.py"],
        ],
      },
      {
        topic: "Grade Figma imports",
        explanation:
          "FigCraft and OpenPencil opened all 25 public Figma files. We could compare 21 nonblank designs to embedded previews at the same crop and scale. Three files lacked previews and another had no page content. We count a pixel as different if any RGB channel shifts by more than 16 levels out of 255. A file passes if at most 5% of its pixels differ. The grade is 100 × passes ÷ 21, rounded to the nearest integer. These cutoffs allow for small rendering differences. A stale preview or a missing font can still affect this visual check.",
        sources: [
          ["Design files", evidence + "fig-files/manifest.json"],
          ["Rendering protocol", evidence + "fig-files/README.md"],
          ["Per-file results", evidence + "fig-files/report.json"],
        ],
      },
      {
        topic: "Check an edited file",
        explanation:
          "We changed a cell in each of 20 workbooks and checked 160 formulas and their stored answers independently. We also introduced six errors across the Office examples to make sure the checks caught them. A file can preserve text yet display missing characters, so we record visual problems separately.",
        sources: [
          ["Office cases", evidence + "fieldwork/office/fidelity/cases.csv"],
          ["File checks", evidence + "fieldwork/office/fidelity/check.py.txt"],
          [
            "Deliberate errors",
            evidence + "fieldwork/office/fidelity/controls.py.txt",
          ],
        ],
      },
      {
        topic: "Separate speed from success",
        explanation:
          "A server can deliver a script before an app is usable. We timed startup and browser rendering separately for OpenCode and T3 Code. In a different test, a scripted provider supplied identical edits and retries. That isolates how the clients handle failures without judging a model’s coding ability.",
        sources: [
          ["Startup timings", evidence + "coding-tools/README.md"],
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
          "The ranking covers selected comparisons. Each original has its own task list, so compare alternatives for the same job first. Guides skip unverified features and give additional features 25% of the grade when available. A starts at 90%, B at 75%, C at 50% and D falls below 50%. The ranking counts all eligible core tasks.",
        sources: [
          ["Guide grading code", components + "store-quick-review.tsx"],
          ["Comparison guides", "/apps/alternatives/"],
        ],
      },
      {
        topic: "Different evidence thresholds",
        explanation:
          "A guide can show sentiment with 20 reports outside support forums if those reports make up at least half the sample. The ranking requires the larger sample per source. We compare task times only within a matched group. Each file format has its own pass criteria.",
        sources: [
          ["Guide sentiment rules", components + "store-community-data.ts"],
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
