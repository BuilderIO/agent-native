import apps from "../../../scripts/store-evidence/held-ranking.json";
import { benchmarkHref } from "./benchmark-pages";
import { doesNotApply, gradeText } from "./store-scoring";

// The scores on the benchmark page as published, with the rule it used then.
export type HeldApp = (typeof apps)[number];
export const heldApps: readonly HeldApp[] = apps;
export const heldFields = [
  "Features",
  "Compatibility",
  "Performance",
  "Development",
  "User feedback",
];
export const heldWeights = [40, 20, 20, 10, 10];

function score(app: HeldApp, weights: readonly number[]) {
  const complete = app.values.every(
    (value, i) => value !== null || (i === 1 && !app.compares),
  );
  const sum = complete
    ? weights.reduce((n, w, i) => n + (app.values[i] == null ? 0 : w), 0)
    : 0;
  const parts = app.values.map((value, i) =>
    sum ? ((value ?? 0) * (weights[i] ?? 0)) / sum : 0,
  );
  return {
    ...app,
    complete,
    parts,
    score: sum ? parts.reduce((a, b) => a + b, 0) : null,
  };
}

/** Only apps with an Overall are ranked. The rest follow by name. */
export function rankHeld(
  apps: readonly HeldApp[],
  weights: readonly number[] = heldWeights,
) {
  const scored = apps
    .map((app) => score(app, weights))
    .sort((a, b) => a.app.localeCompare(b.app, "en"));
  return {
    ranked: scored
      .filter((app) => app.score !== null)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0)),
    unranked: scored.filter((app) => app.score === null),
  };
}

export function heldNote({ ranked, unranked }: ReturnType<typeof rankHeld>) {
  if (!unranked.length) return;
  if (ranked.length)
    return `We rank an app once it has a grade in every category that applies. So far that’s ${ranked.length} of these ${ranked.length + unranked.length}.`;
  return unranked.some((app) => app.complete)
    ? "Compatibility doesn’t apply to the apps we can rank, so give another category some weight."
    : "None of these apps has a grade in every category that applies yet, so we can’t rank them.";
}

/** The same lists for the Markdown page. */
export function heldMarkdown() {
  const result = rankHeld(heldApps);
  const list = (title: string, rows: typeof result.ranked) => [
    "## " + title,
    "",
    ...rows.map(({ values, compares, ...app }) => {
      const [features, files, speed, development, feedback] = values;
      return [
        `- [${app.app} vs. ${app.original}](${benchmarkHref(app)})`,
        "Overall · " + gradeText({ value: app.score }),
        "Features · " + gradeText({ value: features }),
        "Compatibility · " +
          (compares ? gradeText({ value: files }) : doesNotApply),
        "Performance · " + gradeText({ value: speed }),
        "User feedback · " + gradeText({ value: feedback }),
        "Development · " + gradeText({ value: development }),
      ].join("; ");
    }),
    "",
  ];
  const note = heldNote(result);
  return [
    ...(note ? [note, ""] : []),
    ...list("Rankings", result.ranked),
    ...list("Not ranked yet", result.unranked),
  ];
}
