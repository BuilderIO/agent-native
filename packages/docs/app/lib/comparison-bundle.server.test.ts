import { expect, it } from "vitest";

import { alternatives } from "../components/store-site/store-alternatives-data";
import { comparisonBundleInput } from "./comparison-bundle.server";
import { walkGuideData } from "./guides-i18n-walk";
import { guideScores } from "./store-report.server";

it("extracts the trials and speed explanations that each comparison uses", () => {
  for (const guide of alternatives) {
    const report = guideScores(guide);
    const source = comparisonBundleInput(guide.slug);
    expect(source.trial).toEqual(report.fieldwork?.trial);
    expect(source.additionalTrials).toEqual(report.fieldwork?.additionalTrials);
    const units = new Set<string>();
    walkGuideData(source, (_id, en) => {
      units.add(en);
      return en;
    });
    const required = [
      source.trial?.pairedGradeNotice,
      ...[report.originalScores, ...report.rows].map(
        (row) => row.performanceNote,
      ),
      ...[source.trial, ...(source.additionalTrials ?? [])].flatMap((trial) => [
        trial?.method,
        trial?.summary,
        ...Object.values(trial?.gradeNotes ?? {}),
      ]),
    ].filter((text): text is string => Boolean(text?.trim()));
    expect(required.filter((text) => !units.has(text))).toEqual([]);
  }
});
