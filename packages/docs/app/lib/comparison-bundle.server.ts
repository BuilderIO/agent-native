import { reviews } from "../components/store-site/guides";
import { guideData } from "../components/store-site/guides/comparisons";
import { alternatives } from "../components/store-site/store-alternatives-data";
import { questionsFor } from "../components/store-site/store-comparison-questions";
import type { Trial } from "../components/store-site/store-fieldwork";
import { guideScores } from "./store-report.server";

// Notes on the same app can differ between trials. Match the source before
// looking up the translation at the corresponding position in the bundle.
export function gradingTrialIndex(
  trial: Trial | undefined,
  extras: readonly Trial[] | undefined,
  name: string,
  note: string,
) {
  return [trial, ...(extras ?? [])].findIndex(
    (test) => test?.gradeNotes?.[name] === note,
  );
}

export function comparisonBundleInput(
  slug: string,
  report?: ReturnType<typeof guideScores>,
) {
  const guide = alternatives.find((item) => item.slug === slug);
  if (!guide) throw new Error("Missing comparison: " + slug);
  report ??= guideScores(guide);
  const data = guideData(slug);
  const { trial, additionalTrials } = report.fieldwork ?? {};
  const speedNotes: Record<string, string> = {};
  function collect(scores: ReturnType<typeof guideScores>, reviewId?: string) {
    for (const row of [scores.originalScores, ...scores.rows]) {
      if (reviewId && "app" in row && row.id !== reviewId) continue;
      if (!row.performanceNote) continue;
      const app = "app" in row ? row.app : row.name;
      const name = trial?.timedAs?.[app] ?? app;
      if (
        gradingTrialIndex(trial, additionalTrials, name, row.performanceNote) >=
          0 ||
        row.performanceNote === speedNotes[app]
      )
        continue;
      const ownKey =
        reviewId &&
        (slug !== "premiere-pro" ||
          Boolean(
            app === "Premiere Pro" && trial?.originalReviewExtra?.[reviewId],
          ));
      speedNotes[ownKey ? reviewId + ":" + app : app] = row.performanceNote;
    }
  }
  collect(report);
  for (const review of reviews) {
    if (review.original === slug)
      collect(guideScores(guide, review), review.id);
  }
  return {
    ...data,
    slug,
    questions: data?.questions.length ? data.questions : questionsFor(slug),
    trial,
    additionalTrials,
    speedNotes,
  };
}

export function missingPairedNotes(trial?: Trial, local?: Trial) {
  return (
    Boolean(trial?.pairedGradeNotice) &&
    (!local?.pairedGradeNotice ||
      local.pairedGradeNotice === trial?.pairedGradeNotice ||
      Object.entries(trial?.gradeNotes ?? {}).some(([name, source]) => {
        const note = local.gradeNotes?.[name];
        return source && (!note || note === source);
      }))
  );
}
