import {
  DEFAULT_DOCS_LOCALE,
  docsLocaleFromSegment,
} from "../components/docs-locale";
import { reviewFor, reviewOriginal } from "../components/store-site/guides";
import { highlightsFor } from "../components/store-site/guides/highlights";
import { questionsFor } from "../components/store-site/store-comparison-questions";
import { gradeReasons } from "./grade-reasons.server";
import { applyReviewBundle, loadGuideI18nAsync } from "./guides-i18n.server";
import { socialCard } from "./social-card.server";
import { reviewReport } from "./store-review.server";
export async function loadLocalizedReview(
  localeSegment: string | undefined,
  slug: string | undefined,
) {
  const review = reviewFor(slug);
  if (!review) return null;
  const locale = localeSegment
    ? docsLocaleFromSegment(localeSegment)
    : DEFAULT_DOCS_LOCALE;
  if (!locale) return null;
  if (locale === "en-US") {
    return {
      ...reviewReport(review),
      original: reviewOriginal(review),
      questions: undefined as ReturnType<typeof questionsFor>,
      locale,
      card: socialCard(review.path),
    };
  }
  const [revBundle, origBundle] = await Promise.all([
    loadGuideI18nAsync(locale, "review", review.id),
    loadGuideI18nAsync(locale, "comparison", review.original),
  ]);
  const fallbackQs = !review.questions?.length
    ? questionsFor(review.id)
    : undefined;
  const applied = applyReviewBundle(revBundle, origBundle, review.id, {
    rev: fallbackQs?.length ? { ...review, questions: fallbackQs } : review,
    orig: reviewOriginal(review),
    hl: highlightsFor(review.id),
    gr: gradeReasons["reviews/" + review.id],
  });
  if (!applied) return null;
  const base = reviewReport(review);
  return {
    ...base,
    review: applied.rev,
    original: applied.orig ?? reviewOriginal(review),
    highlights: applied.hl ?? base.highlights,
    questions: applied.rev.questions,
    locale,
    card: socialCard(review.path),
  };
}
