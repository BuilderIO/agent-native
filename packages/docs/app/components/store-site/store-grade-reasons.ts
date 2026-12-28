import enUS from "../../i18n/en-US";
import {
  countedReports,
  feedbackFinding,
  isOwnApp,
  notEnoughReviews,
} from "./store-community-data";
import { development } from "./store-development";
import type { GradeValue, ProductGrades } from "./store-scoring";

export type GradeReason = {
  status:
    | "Not tested"
    | "Not graded"
    | "Not compared"
    | "Can't test yet"
    | "Doesn't apply"
    | "Too few reports"
    | "Not enough reviews yet"
    | "New"
    | "No dated releases"
    | "No public record"
    | "No longer available";
  sentence?: string;
};
export type GradeReasons = Partial<
  Record<
    | "Overall"
    | "Features"
    | "Compatibility"
    | "Performance"
    | "User feedback"
    | "Development",
    GradeReason & { sentence: string }
  >
>;

// A later grade supersedes the explanation without waiting for a copy edit.
export function missingReason(
  grade: keyof GradeReasons,
  cell: GradeValue,
  product: ProductGrades,
  reasons: GradeReasons,
): GradeReason | undefined {
  if (cell.value != null) return;
  // The table already shows this count in the open, so it isn’t repeated here.
  if (grade === "Compatibility" && cell.note) return { status: "Not graded" };
  if (grade === "User feedback" && isOwnApp(product.name))
    return { status: notEnoughReviews, sentence: notEnoughReviews + "." };
  // A written reason beats the count, such as reports we show without a letter.
  if (grade === "User feedback" && reasons[grade]) return reasons[grade];
  if (grade === "User feedback" && cell.count) {
    const finding = feedbackFinding(product.name, cell.count);
    return {
      status: "Too few reports",
      sentence: finding ? enUS.feedback[finding] : countedReports(cell.count),
    };
  }
  if (reasons[grade]) return reasons[grade];
  if (cell.gone) return { status: "No longer available" };
  if (cell.applies === false) return { status: "Doesn't apply" };
  if (grade === "Compatibility" && product.pending?.why?.Compatibility)
    return { status: "Can't test yet" };
  if (grade === "User feedback" && cell.gap === "few")
    return { status: "Too few reports" };
  if (grade === "Development")
    return {
      status: development(product.name ?? "")?.status ?? "No public record",
    };
  return { status: "Not tested" };
}
