import { createContext, useContext } from "react";

export type ReportReviewComment = (surface: "design" | "interact") => void;

export const ReviewCommentEventContext =
  createContext<ReportReviewComment | null>(null);

export function useReportReviewComment(): ReportReviewComment | null {
  return useContext(ReviewCommentEventContext);
}
