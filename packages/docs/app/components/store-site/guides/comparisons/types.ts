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
  /** Show the recorded timings, without a grade. */
  recordedTimings?: true;
  questions: Question[];
  takeaway?: string;
  method?: string;
  /** Labeled companion sources shown with the research links. */
  links?: { label: string; href: string }[];
};
