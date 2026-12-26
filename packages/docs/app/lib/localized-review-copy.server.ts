import type { DocsLocale } from "../components/docs-locale";
import { reviewOriginal, reviews } from "../components/store-site/guides";
import { highlightsFor } from "../components/store-site/guides/highlights";
import { questionsFor } from "../components/store-site/store-comparison-questions";
import { gradeReasons } from "./grade-reasons.server";
import { applyReviewBundle, loadGuideI18n } from "./guides-i18n.server";

export function localizedReviewCopy(
  locale: DocsLocale,
  review: (typeof reviews)[number],
) {
  const revBundle = loadGuideI18n(locale, "review", review.id);
  if (!revBundle) return null;
  const origBundle = loadGuideI18n(locale, "comparison", review.original);
  const fallbackQs = !review.questions?.length
    ? questionsFor(review.id)
    : undefined;
  return applyReviewBundle(revBundle, origBundle, review.id, {
    rev: fallbackQs?.length ? { ...review, questions: fallbackQs } : review,
    orig: reviewOriginal(review),
    hl: highlightsFor(review.id),
    gr: gradeReasons["reviews/" + review.id],
  });
}
