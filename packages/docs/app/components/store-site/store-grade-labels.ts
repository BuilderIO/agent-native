import type { useT } from "@agent-native/core/client/i18n";

import { gradeStatusLabel } from "./store-grade";
import {
  gradeSample,
  type FileResult,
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
// These sample descriptions come from the checks in file-grades.json.
const sampleKeys: Partial<Record<string, string>> = {
  "tasks kept the right due date": "grades.dueDateCount",
  "folder copies matched Finder": "grades.folderCopyCount",
  "folder copies and ZIP jobs matched Finder": "grades.folderZipCount",
  "themes, saved colors only": "grades.themeColorCount",
  "chats, JSON import only": "grades.chatJsonCount",
  "projects, exact blank-line saves only": "grades.blankLineCount",
  "skill files, opening only": "grades.skillFileCount",
  "Markdown files, text only": "grades.markdownTextCount",
  "Markdown files, indexing only": "grades.markdownIndexCount",
};

export function localizedFileSample(result: FileResult, t: Translator) {
  const { passed, total, format, sampleLabel } = result;
  const counts = { passed, total };
  if (result.bookmarks) return t("grades.bookmarkCount", counts);
  if (result.importChecks) return t("grades.importChecks", counts);
  if (result.otherFiles)
    return format
      ? t("grades.otherFormatCount", { ...counts, format })
      : t("grades.otherFilesCount", counts);
  if (sampleLabel) {
    const key = sampleKeys[sampleLabel];
    if (!key)
      throw new Error("Missing grade sample translation for " + sampleLabel);
    return t(key, counts);
  }
  if (result.instead) return t("grades.noImport");
  if (format) return t("grades.openFormatCount", { ...counts, format });
  if (result.openingOnly) return t("grades.openingCount", counts);
  return t(
    result.separate ? "grades.saveProjectCount" : "grades.fileCount",
    counts,
  );
}

export function gradeSampleLabel(
  item: GradeValue,
  english: boolean,
  t: Translator,
) {
  if (english) return gradeSample(item);
  if (item.count)
    return t(
      item.count === 1 ? "feedback.reportsCountOne" : "feedback.reportsCount",
      {
        total: item.count,
      },
    );
  const result = item.fileResult;
  if (
    item.value == null ||
    !result?.total ||
    (result.instead && !result.openingOnly)
  )
    return undefined;
  return localizedFileSample(result, t);
}
