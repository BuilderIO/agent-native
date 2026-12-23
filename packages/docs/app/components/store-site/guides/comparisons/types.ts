import type { Question } from "../../store-comparison-questions";
import type { Feedback, Trial } from "../../store-fieldwork";
import type { FeatureGrid } from "../../store-photo-report-data";

export type GuideFeedback = Pick<
  Feedback,
  "name" | "love" | "miss" | "takeaway" | "quotes"
>;

export type GuideData = {
  slug: string;
  grid: FeatureGrid;
  gridIntro?: string;
  feedback: GuideFeedback[];
  trial?: Trial;
  additionalTrials?: Trial[];
  /** Show the recorded timings: graded across the whole guide, or ungraded for the apps that ran them. */
  recordedTimings?: "graded" | "ungraded";
  questions: Question[];
  takeaway?: string;
  method?: string;
};
