import type { useT } from "@agent-native/core/client/i18n";

import { gradeStatusLabel } from "./store-grade";
import {
  gradeSample,
  type GradeTextCopy,
  type GradeValue,
} from "./store-scoring";

type Translator = ReturnType<typeof useT>;
export const columnTextKeys: Record<string, string> = {
  Overall: "col.overall",
  Features: "col.features",
  Compatibility: "col.compatibility",
  Performance: "col.performance",
  "User feedback": "col.userFeedback",
  Development: "col.development",
  Price: "grades.price",
  Customization: "grades.customization",
};
const statusTextKeys: Record<string, string> = {
  "Not tested": "status.notTested",
  "Not graded": "status.notGraded",
  "Not compared": "status.notCompared",
  "Can't test yet": "status.cantTestYet",
  "Can’t test yet": "status.cantTestYet",
  "Doesn't apply": "status.doesNotApply",
  "Doesn’t apply": "status.doesNotApply",
  "Too few reports": "status.tooFewReports",
  "Not enough reviews yet": "status.notEnoughReviews",
  New: "status.new",
  "No dated releases": "status.noDatedReleases",
  "No public record": "status.couldntCheck",
  "No longer available": "status.noLongerAvailable",
};

export function gradeTextCopy(t: Translator): GradeTextCopy {
  return {
    notGraded: t("status.notGraded"),
    notYetGraded: t("grades.notYetGraded"),
    discontinued: t("grades.noLongerAvailable"),
    doesNotApply: t("grades.doesNotApply"),
    native: t("grades.native"),
    borderline: t("grades.borderline"),
    roundOmitted: t("grades.roundOmitted"),
    rangeJoiner: t("grades.rangeTo"),
    statusLabel: (status) =>
      statusTextKeys[status]
        ? t(statusTextKeys[status])
        : gradeStatusLabel(status),
  };
}
export function feedbackSample(count: number, t: Translator) {
  if (count < 3)
    return t(
      count === 0
        ? "feedback.noPublic"
        : count === 1
          ? "feedback.onlyOne"
          : "feedback.onlyTwo",
    );
  const reports = t("feedback.reportsCount", { total: count });
  return count < 10 ? reports + " · " + t("feedback.smallSample") : reports;
}
export function gradeSampleLabel(
  item: GradeValue,
  english: boolean,
  t: Translator,
) {
  const result = item.fileResult;
  const specificSample =
    result?.separate &&
    !result.otherFiles &&
    (!result.openingOnly || result.format || result.sampleLabel);
  return english || specificSample
    ? gradeSample(item)
    : item.count
      ? t(
          item.count === 1
            ? "feedback.reportsCountOne"
            : "feedback.reportsCount",
          { total: item.count },
        )
      : gradeSample(item) && item.fileResult
        ? item.fileResult.instead
          ? t("grades.noImport")
          : t(
              item.fileResult.bookmarks
                ? "grades.bookmarkCount"
                : item.fileResult.importChecks
                  ? "grades.importChecks"
                  : item.fileResult.otherFiles
                    ? "grades.otherFilesCount"
                    : item.fileResult.openingOnly
                      ? "grades.openingCount"
                      : "grades.fileCount",
              {
                passed: item.fileResult.passed,
                total: item.fileResult.total,
              },
            )
        : undefined;
}
