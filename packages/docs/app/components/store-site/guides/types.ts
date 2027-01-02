import type { Question } from "../store-comparison-questions";
import type { FeatureGrid, Status } from "../store-photo-report-data";
import type { GuideData, GuideFeedback } from "./comparisons/types";

// The shape of every comparison guide. Owners fill these in, the two templates
// draw them. Data only: no JSX, no functions, no class names.

/** Text with optional links. A plain string is text. */
export type Inline = string | { text: string; href: string };

export type GuideImage = {
  clip?: StudyClip;
  label: string;
  detail?: string;
  src: string;
  alt: string;
  width?: number;
  height?: number;
};

/** A silent loop under a section's pictures. File its credit under the MP4. */
export type StudyClip = {
  src: string;
  /** The clip's own first frame. */
  poster: string;
  width: number;
  height: number;
  alt: string;
  /** A few words, only when the clip would mislead without them. */
  caption?: string;
};

/** One image per product from the same job. Use it for color, export or AI output. */
export type ImageStudy = {
  taskGuide?: { path: string; task: string };
  kind: "images";
  id: string;
  heading: string;
  /** Set for AI output: the exact prompt every product received. */
  prompt?: string;
  body: string;
  /** Say which model each product used when they differ. */
  models?: string;
  /** Pictures come in twos to compare, so show two to a row. */
  pairs?: boolean;
  clipFirst?: boolean;
  images: GuideImage[];
  credit?: Inline[];
  clip?: StudyClip;
};

/** An original file, each product's edit of it and what happened. */
export type EditStudy = {
  kind: "edit";
  id: string;
  heading: string;
  result: string;
  taskGuide?: { path: string; task: string };
  advice: string;
  original: { src: string; alt: string; download: string; action: string };
  images: GuideImage[];
  evidence: { label: string; href: string };
  more?: { heading: string; body: string; label: string; href: string };
};

export type Study = ImageStudy | EditStudy;

/** `label` is a product name or "Original"; `detail` follows a product name. */
export type StoryImage = GuideImage & {
  width: number;
  height: number;
};

/** A worked example told in turns: some text, then the pictures it describes. */
export type StoryStudy = {
  taskGuide?: ImageStudy["taskGuide"];
  kind: "story";
  id: string;
  heading: string;
  blocks: (
    | { text: Inline[] }
    | { images: StoryImage[]; wide?: boolean; singleRow?: boolean }
  )[];
  credit?: Inline[];
  clip?: StudyClip;
};

export type PerformanceText = {
  scope: string;
  method: string;
  limits: string;
  evidence: string;
  note?: string;
  shortLabels?: Record<string, string>;
  /** The apps of the test drawn while the section is closed, if not the main one. */
  chart?: string[];
};

/** An app we name beside the graded ones. It never gets a grade, a rank or a Get button. */
export type OutsideChoice = {
  name: string;
  /** The maker's own page. */
  href: string;
  /** Who it suits, as the end of a sentence that starts with the name. */
  fit: string;
  /** How it differs from the apps we graded. */
  compared?: string;
  /** What the free version includes and where it stops. */
  free?: string;
  source?: [label: string, href: string];
  /** When we read the source, such as "December 2026". */
  checked?: string;
  /** False adds “We haven’t tested …”. */
  tested?: boolean;
};

/** Results that compare products live here once. Every guide reads them. */
export type OriginalGuide = {
  slug: string;
  name: string;
  icon: string;
  window?: GuideWindow;
  slides: GuideSlide[];
  /** Where to see the original on its own site instead of a gallery. */
  interfaceLink?: { text: string; href: string };
  /** Nobody can run it any more, so its grades read "No longer available". */
  discontinued?: boolean;
  /** What the original costs and what its plan includes. */
  plans: string;
  /** Good options outside this Store: name, link, who it suits. */
  choices: OutsideChoice[];
  /** Label for links to the alternatives page. */
  guideLink: string;
  performance?: PerformanceText & { summary: string };
  /** In page order. */
  studies: Study[];
};

/** What an app’s own review says about a shared study. The rest is inherited. */
export type StudyText = Partial<
  Omit<ImageStudy, "kind" | "id"> & Omit<EditStudy, "kind" | "id">
>;

export type GuideWindow = {
  clip?: StudyClip;
  src: string;
  width: number;
  height: number;
  alt: string;
  /** A few words, only when the picture would mislead without them. */
  caption?: string;
};

/** A close-up. `source` links to the publisher’s own image. Use `credit` for anyone else’s. */
export type GuideSlide = {
  lead?: boolean;
  src: string;
  alt: string;
  /** A few words, only when the picture would mislead without them. */
  caption?: string | undefined;
  source?: string;
  credit?: Credit | Credit[];
  /** The credit of the study a picture comes from. */
  credits?: Inline[];
  /** Pixel size, for close-ups that aren’t 8:5. */
  width?: number;
  height?: number;
  /** Plays in place of the picture. `src` is then its poster. */
  clip?: StudyClip;
};

/** A plain cell, or a result with its icon. */
export type FileCell =
  | string
  | number
  | { status: Status; text: string; source?: string };

/** How each app did with the same test files, or what happens to each kind of file. */
export type FileResults = {
  /** Heads the first column when the rows are files instead of apps. */
  rowLabel?: string;
  /** What to take away, in one sentence above the table. */
  takeaway?: string;
  columns: string[];
  /** The column that sets the grade, counting from 0. It stands out. */
  graded?: number;
  /** An app has a cell for every column, or one note across the whole row. */
  rows: { app: string; cells?: FileCell[]; note?: string }[];
  caption?: string;
};

export type Compatibility = {
  /** The reader’s question. */
  heading: string;
  /** Shown before the text. */
  table?: FileResults;
  body: string;
  evidence: { label: string; href: string };
  /** Adds the interactive results for the PSD sample set. */
  samples?: "psd";
  warning?: string;
  sampleDetails?: string;
};

/** Whoever made a picture, file, song or photo. See works.ts for the licensed ones. */
export type Credit = {
  text: string;
  href?: string;
  license?: { name: string; href: string };
};

/** One answer in a guide's feature table, with its own note. */
export type ReviewFeature = {
  value: FeatureGrid["rows"][number]["values"][number];
  source: string;
  note?: string;
  tested?: boolean;
};

export type AppGuide = {
  id: string;
  name: string;
  path: string;
  title: string;
  description: string;
  edition: string;
  /** Opening paragraph, when it differs from the search description. */
  intro?: string;
  /** The short review near the top. Grades and report totals come from the template. */
  verdict?: Verdict;
  /** Leave out to drop the launch test from this review. */
  launch?: string;
  speed?: string;
  choice: string;
  reason: string;
  /** The full app window. Leave out when there’s no picture we may show. */
  window?: GuideWindow;
  /** We may show the app’s clip but no other picture, so the clip is the window. */
  opensWithClip?: boolean;
  slides: GuideSlide[];
  /** Shown under the close-ups. */
  clip?: StudyClip;
  /** `src` of the original’s close-up to show first. */
  originalLead?: string;
  hideOriginalGallery?: boolean;
  /** Matched pictures made for this review: the app’s, then the original’s. */
  pairs?: {
    windows: [app: GuideWindow, original: GuideWindow];
    slides: [app: GuideSlide, original: GuideSlide];
  };
  headline: string;
  body: string;
  result: string;
  snag: string;
  proof?: string;
  comparison: string;
  tradeoff: string;
  /** A blank line starts a new paragraph. */
  takeaway: string;
  feedback?: string;
  /** More paragraphs for How we grade. */
  method?: Inline[][];
  credits?: Credit[];
  /** What the monthly changes mean. Shows them as bars. */
  activity?: string;
  /** The original this review leads with. */
  original: string;
  /** This app's answers to the guide's feature rows, keyed by row id, when the guide leaves the app out. */
  features?: Partial<Record<string, ReviewFeature>>;
  /** The whole feature table, when the review is out before its guide. The review then uses only its own `reports`, and no timings. */
  table?: FeatureGrid;
  /** Set for an app that isn't in the Store, unless its guide already lists it under `outside`. */
  outside?: OutsideApp;
  /** Performance in one or two sentences. */
  performance?: string;
  /** Replaces parts of the original’s performance notes. */
  performanceText?: Partial<PerformanceText>;
  /** Shown under the review’s grade table. */
  gradeNote?: string;
  compatibility: Compatibility;
  /** This review’s own examples, shown after the shared image comparisons. */
  stories?: (ImageStudy | StoryStudy)[];
  questions?: Question[];
  reports?: GuideFeedback[];
  /** Feature notes that differ from the alternatives page, keyed by row id. */
  notes?: Record<string, string>;
  /** Keyed by the original’s study id. */
  studies: Record<string, StudyText>;
};

/** What using an app is like, then its good and bad points. `**bold**` marks the scannable part. */
export type Verdict = { intro: string; good: string[]; bad: string[] };

/** An exact quote. A mixed one fits neither kind, so leave it out. */
export type ReviewQuote = {
  kind: "good" | "bad";
  emphasis?: string;
  text: string;
  source: string;
  url: string;
};

/** One app's written review on an alternatives page. */
export type AppReviewText = Verdict & {
  /** The first one leads and the rest open below it. Leave out when nobody has said anything useful yet. */
  quotes?: ReviewQuote[];
  /** A clip of the app. It opens the picture gallery. */
  clip?: StudyClip;
  /** The original’s button. Other apps already have one. */
  link?: [label: string, url: string];
  /** Questions about this app only. */
  questions: {
    q: string;
    a: string;
    sources: [label: string, url: string][];
  }[];
};

/** One product's part of an alternatives page. Leave out what isn't known. */
export type ProductSection = {
  /** One sentence: what it is and what makes it different. */
  intro: string;
  unique?: string;
  good?: string;
  bad?: string;
  /** Replaces the gallery from the app’s review or listing. */
  slides?: GuideSlide[];
  /** The page says what this window shows, so the app's loop doesn't replace it. */
  keepsWindow?: boolean;
  /** Replaces `unique`, `good` and `bad`, and draws the review layout. */
  review?: AppReviewText;
};

/** The words on one alternatives page. */
export type AlternativesGuide = {
  keepAppOrder?: boolean;
  /** Which app goes first when two show the same Overall. Defaults to `apps`. */
  tieOrder?: string[];
  slug: string;
  lead?: string;
  quickTake?: string;
  overview?: string;
  heroNote?: string;
  /** Example agent prompt shown under the guide’s mod list. */
  modPrompt?: string;
  /** Related Store apps discussed in the guide, shown only in its mod section. */
  modHosts?: string[];
  original: ProductSection;
  apps: Record<string, ProductSection>;
  outside?: OutsideApp[];
  /** What happens to people's existing files. A blank line starts a new paragraph. */
  compatibility?: Omit<Compatibility, "samples">;
  /** Footage, music and photos shown on the page. */
  credits?: Credit[];
};

export type OutsideApp = {
  id: string;
  name: string;
  icon: string;
  href: string;
  action: string;
  /** We cover this app without grading it, so it comes last, with no score and no rank. Leave it out of the guide’s feature table and name it in `gridIntro`. */
  ungraded?: true;
};

/** The pages one part of the guides adds to the lists in index.ts. */
export type GuideGroup = {
  originals: OriginalGuide[];
  reviews: AppGuide[];
  alternatives: AlternativesGuide[];
  comparisons: GuideData[];
};
