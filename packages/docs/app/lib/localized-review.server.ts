import {
  DEFAULT_DOCS_LOCALE,
  docsLocaleFromSegment,
} from "../components/docs-locale";
import { reviewFor, reviewOriginal } from "../components/store-site/guides";
import { questionsFor } from "../components/store-site/store-comparison-questions";
import { localizedReviewCopy } from "./localized-review-copy.server";
import { socialCard } from "./social-card.server";
import { localizedSpeed } from "./store-report.server";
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
  const applied = localizedReviewCopy(locale, review);
  if (!applied) return null;
  const base = reviewReport(review);
  return {
    ...base,
    score: localizedSpeed(base.score),
    originalScores: localizedSpeed(base.originalScores),
    review: applied.rev,
    original: applied.orig ?? reviewOriginal(review),
    highlights: applied.hl ?? base.highlights,
    questions: applied.rev.questions,
    locale,
    card: socialCard(review.path),
  };
}
