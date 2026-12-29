import type { AppPrice } from "../../store-comparison-sources";
import type { Feedback, Trial } from "../../store-fieldwork";
import type { FeatureGrid } from "../../store-photo-report-data";
import type {
  AppReviewText,
  Credit,
  Inline,
  PerformanceText,
  StoryStudy,
  StudyClip,
} from "../types";

export type VersusApp = {
  /** Its Store id, or a short name of its own with `outside`. */
  id: string;
  /** Its name in the feature table and the timed test. */
  name: string;
  /** For an app that isn’t in the Store. */
  outside?: {
    /** A file in public/store-preview/icons. */
    icon: string;
    /** Its website, and what the link to it says. */
    href: string;
    action: string;
    price: AppPrice;
  };
  /** The window at the top of the page. */
  opening: StudyClip;
  interfaceClip?: StudyClip;
  /** This app’s section. Its clip opens the pictures. */
  text: AppReviewText;
  /** Counted reports, for an app without a review of its own. */
  reports?: Feedback;
};

/** One “X vs Y” page. Everything else on it comes from the apps’ own reviews. */
export type VersusGuide = {
  slug: string;
  path: string;
  title: string;
  description: string;
  heading: string;
  /** What makes these two different, under the heading. Blank lines split paragraphs. */
  lead: string;
  /** Optional short affiliation or editorial disclosure shown small beneath the lead. */
  disclosure?: string;
  /** One line per choice. */
  quickTake: string;
  interfaceIntro?: string;
  /** Optional mode switch (for example Desktop vs Terminal) in the "What’s it like" section. */
  interfaceModes?: {
    id: string;
    label: string;
    intro: string;
    clips: [StudyClip, StudyClip];
  }[];
  apps: [VersusApp, VersusApp];
  /** What only this comparison can say, each with its own clip. */
  stories: StoryStudy[];
  /** Both apps, in page order. Its marks make the Features grade. */
  grid: FeatureGrid;
  gridIntro?: string;
  /** Leave out each app’s standalone Compatibility grade when it tests an unrelated format. */
  compatibility?: "none";
  /** Leave out until the timings are ready. Then there’s no Performance grade. */
  performance?: {
    summary: string;
    text: PerformanceText;
    trial: Trial;
    extras?: Trial[];
    /** Shows the times without grading them. */
    ungraded?: boolean;
  };
  /** What each app costs to run, above the price table. */
  prices?: string;
  /** How we tested, in the closed section at the end. */
  method: Inline[][];
  related: { name: string; path: string; icon: string }[];
  credits?: Credit[];
  /** Closing “Should you switch?” verdict near the end of the page. Blank lines split paragraphs. */
  recommendation?: string;
};
