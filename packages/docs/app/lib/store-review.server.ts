import { alternatives } from "../components/store-site/store-alternatives-data";
import {
  communitySample,
  feedbackMarkdown,
} from "../components/store-site/store-community-data";
import { questions } from "../components/store-site/store-comparison-questions";
import { prices } from "../components/store-site/store-comparison-sources";
import { dataDate } from "../components/store-site/store-data-date";
import type { compatibilityResults } from "../components/store-site/store-file-results";
import {
  labels,
  evidenceUrl,
  featureReport,
} from "../components/store-site/store-photo-report-data";
import {
  reviewCopy,
  reviewFor,
  reviews,
  type Review,
} from "../components/store-site/store-review-data";
import { benchmarkFields } from "../components/store-site/store-scoring";
import {
  templateMarkdown,
  colorMarkdown,
} from "../components/store-site/store-template-study-data";
import { guideScores } from "./store-report.server";

function requiredCell<T>(cells: T[], index: number) {
  const value = cells.at(index);
  if (value === undefined) throw new Error("Incomplete review matrix");
  return value;
}
export function reviewReport(review: Review) {
  const guide = alternatives.find((g) => g.slug === "photoshop");
  if (!guide) throw new Error("Missing Photoshop comparison");
  const { rows, fieldwork } = guideScores(guide);
  const grid = featureReport(guide.slug, review.id);
  if (!grid) throw new Error("Missing feature grid");
  const score = rows.find((row) => row.id === review.id);
  if (!score) throw new Error("Missing score for " + review.id);
  const indices = [review.name, "Photoshop"].map((name) =>
    grid.apps.indexOf(name),
  );
  if (indices.includes(-1)) throw new Error("Missing editor for " + review.id);
  const pair = {
    apps: [review.name, "Photoshop"],
    rows: grid.rows.map((row) => ({
      ...row,
      values: indices.map((i) => requiredCell(row.values, i)),
      sources: indices.map((i) => requiredCell(row.sources, i)),
      tested: indices.flatMap((i, index) =>
        row.tested?.includes(i) ? [index] : [],
      ),
    })),
  };
  const shared = fieldwork?.trial;
  if (!shared) throw new Error("Missing shared desktop study");
  const trials = [
    {
      ...shared,
      scope: review.speed,
      runs: shared.runs.filter((run) => pair.apps.includes(run.app)),
    },
    ...(fieldwork.additionalTrials ?? [])
      .filter((trial) => trial.runs.some((run) => run.app === review.name))
      .map((trial) =>
        trial.runs.length > 2
          ? {
              ...trial,
              scope: review.launch,
              runs: trial.runs.filter((run) => pair.apps.includes(run.app)),
            }
          : trial,
      ),
  ];
  const related = [
    { name: reviewCopy.guide, path: guide.path },
    ...guide.apps
      .filter((app) => app.id !== review.id)
      .map((app) => {
        const other = reviewFor(app.id);
        return other
          ? { name: other.name + " review", path: other.path }
          : { name: app.name, path: "/apps/store/" + app.id + "/" };
      }),
  ];
  return { review, score, grid: pair, trials, related };
}

export function buildReviewPages(
  guideScore: ReturnType<typeof compatibilityResults>["guideScore"],
  siteUrl: string,
) {
  return reviews.map((review) => {
    const canonical = new URL(review.path, siteUrl);
    const { score: row, grid, trials, related } = reviewReport(review);
    const { score, values, project } = guideScore(row);
    const samples = [communitySample(review.id), communitySample("photoshop")];
    const markdown = [
      "# " + review.title,
      review.description,

      "## Benchmark scores against Photoshop",
      ["Overall", ...benchmarkFields]
        .map((field, i) => {
          const value = [score, ...values][i];
          return (
            "- " +
            field +
            " · " +
            (value == null ? "Unscored" : Number(value.toFixed(1)) + "/100")
          );
        })
        .join("\n"),
      reviewCopy.scope,
      "## " + review.headline,
      review.body,

      review.result,
      review.snag,
      "[" +
        reviewCopy.proof +
        "](" +
        evidenceUrl.replace(
          "README.md",
          "fieldwork/visual/README.md#" + review.proof,
        ) +
        ")",
      colorMarkdown(review.id),
      templateMarkdown(review.id),
      "## " + review.comparison,
      review.tradeoff,
      ...grid.rows.map(
        (item) =>
          "### " +
          item.name +
          "\n\n" +
          grid.apps
            .map(
              (app, i) =>
                "[" +
                app +
                " · " +
                labels[requiredCell(item.values, i)] +
                "](" +
                item.sources[i] +
                ")",
            )
            .join(" · ") +
          "\n\n" +
          item.note,
      ),
      "## " +
        (review.id === "photocraft" ? "PSD compatibility" : reviewCopy.reader),
      review.id === "photocraft"
        ? "PhotoCraft opened 26 sample PSDs. Of 22 comparable exports, 12 matched Photoshop exactly and five had only small color differences. Three 32-bit images and a different artboard crop were excluded. [See all 26 results](/store-preview/samples/psd/results.csv)"
        : reviewCopy.caveat,
      "## Performance",
      review.edition,
      ...trials.flatMap((t) => [
        t.scope,
        t.summary,
        ...t.runs.flatMap((r) =>
          r.tasks.map(
            (task) =>
              r.app + " · " + task.task + " (ms) · " + task.ms.join(", "),
          ),
        ),
        t.method,
        "[Measurements](" + t.source + ")",
      ]),
      dataDate("performance"),
      "## Pricing",
      ...grid.apps.map((name) => {
        const price = prices[name];
        if (!price) throw new Error("Missing price for " + name);
        return `[${name} · ${price.label}](${price.url}) ${price.note}`;
      }),
      "## " + reviewCopy.voice,
      ...samples.flatMap((sample) => [
        "### " + sample.name,
        feedbackMarkdown(sample),
        ...sample.sources.map((s) => "[" + s.label + "](" + s.href + ")"),
      ]),
      review.feedback,
      ...(project
        ? ["## Development", project.active + " of 12 weeks with commits."]
        : []),
      "## Would we switch?",
      review.takeaway,
      "## Frequently asked questions",
      ...(questions[review.id] ?? []).flatMap(
        ([question, answer, label, href]) => [
          "### " + question,
          answer,
          `[${label}](${new URL(href, canonical).href})`,
        ],
      ),
      "[Get " + review.name + "](/apps/store/" + review.id + "/)",
      "## " + reviewCopy.related,
      ...related.map(
        ({ name, path }) => `- [${name}](${new URL(path, canonical).href})`,
      ),
    ].join("\n\n");
    return {
      path: review.path,
      title: review.title,
      description: review.description,
      markdown,
    };
  });
}
