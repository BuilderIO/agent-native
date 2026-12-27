import { guideData } from "../components/store-site/guides/comparisons";
import { alternatives } from "../components/store-site/store-alternatives-data";
import { questionsFor } from "../components/store-site/store-comparison-questions";
import { guideScores } from "./store-report.server";

export function comparisonBundleInput(
  slug: string,
  report?: ReturnType<typeof guideScores>,
) {
  if (!report) {
    const guide = alternatives.find((item) => item.slug === slug);
    if (!guide) throw new Error("Missing comparison: " + slug);
    report = guideScores(guide);
  }
  const data = guideData(slug);
  const { trial, additionalTrials } = report.fieldwork ?? {};
  const speedNotes: Record<string, string> = {};
  for (const row of [report.originalScores, ...report.rows]) {
    if (!row.performanceNote) continue;
    const app = "app" in row ? row.app : row.name;
    const name = trial?.timedAs?.[app] ?? app;
    if (row.performanceNote !== trial?.gradeNotes?.[name]) {
      speedNotes[app] = row.performanceNote;
    }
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
