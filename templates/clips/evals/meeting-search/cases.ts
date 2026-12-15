/**
 * Questions about the corpus's meetings, each asked in other words than the
 * meeting used, with the meeting that answers it. Plain data with no
 * imports, like the corpus.
 */

export interface EvalCase {
  question: string;
  /** Key of the meeting that answers it. */
  expect: string;
  /** The answer is said 45 minutes into the call. */
  deep?: boolean;
}

export const CASES: EvalCase[] = [
  {
    question: "when do new employees get their laptops",
    expect: "it-onboarding",
  },
  { question: "where is the office relocating to", expect: "office-move" },
  {
    question: "how much more will our biggest customers pay",
    expect: "enterprise-pricing",
  },
  { question: "why are clients cancelling", expect: "churn-analysis" },
  {
    question: "what happened with the fake login message",
    expect: "phishing-incident",
  },
  {
    question: "how many people are we recruiting for the data team",
    expect: "data-hiring",
  },
  {
    question: "which days is the company shut over new year",
    expect: "holiday-closure",
    deep: true,
  },
  {
    question: "what's the daily meal allowance on business trips",
    expect: "travel-per-diem",
  },
  {
    question: "when is the storage system being switched over",
    expect: "database-migration",
  },
  {
    question: "why does the phone app keep closing",
    expect: "android-crash",
  },
  {
    question: "when does the seasonal discount start",
    expect: "spring-campaign",
  },
  {
    question: "how long can new mothers and fathers take off",
    expect: "parental-leave",
    deep: true,
  },
  {
    question: "did we beat our sales target last quarter",
    expect: "quarterly-results",
  },
  {
    question: "are we signing a longer deal with our hosting company",
    expect: "cloud-contract",
  },
  {
    question: "problems for blind users on our site",
    expect: "accessibility-audit",
  },
  {
    question: "how often will engineers be on call",
    expect: "on-call-rotation",
    deep: true,
  },
  {
    question: "what did people think of the training session",
    expect: "webinar-feedback",
  },
  { question: "when are we raising more money", expect: "fundraising" },
  {
    question: "is there money for a desk and chair at home",
    expect: "home-office-stipend",
    deep: true,
  },
  {
    question: "how are we cutting pollution from deliveries",
    expect: "carbon-offsets",
  },
];
