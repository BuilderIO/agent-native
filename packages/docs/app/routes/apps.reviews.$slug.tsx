import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import {
  DEFAULT_DOCS_LOCALE,
  docsLocaleFromSegment,
} from "../components/docs-locale";
import { reviewFor, reviewOriginal } from "../components/store-site/guides";
import { highlightsFor } from "../components/store-site/guides/highlights";
import { makerWindows } from "../components/store-site/guides/maker-windows";
import { searchTitles } from "../components/store-site/search-titles";
import { questionsFor } from "../components/store-site/store-comparison-questions";
import { StoreReview } from "../components/store-site/store-review";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { gradeReasons } from "../lib/grade-reasons.server";
import {
  applyReviewBundle,
  loadGuideI18nAsync,
} from "../lib/guides-i18n.server";
import { socialCard } from "../lib/social-card.server";
import { reviewReport } from "../lib/store-review.server";
import {
  DEFAULT_SOCIAL_IMAGE,
  SITE_URL,
  storeSocialImageMeta,
  withDefaultSocialImage,
} from "../seo";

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

export function loader({
  params,
  request,
}: Pick<LoaderFunctionArgs, "params" | "request">) {
  const review = reviewFor(params.slug);
  if (!review || !storeRequestEnabled(request))
    return data(null, { status: 404 });
  return {
    ...reviewReport(review),
    original: reviewOriginal(review),
    questions: undefined as ReturnType<typeof questionsFor>,
    locale: DEFAULT_DOCS_LOCALE,
    card: socialCard(review.path),
  };
}

export const meta: MetaFunction<typeof loader> = ({ loaderData }) => {
  if (!loaderData) return [{ name: "robots", content: "noindex" }];
  const { title, description, path, window, name } = loaderData.review;
  const searchTitle = searchTitles[path] ?? title;
  const url = SITE_URL + path;
  const useDefault = window && makerWindows.has(window.src);
  return withDefaultSocialImage([
    { title: searchTitle },
    { name: "description", content: description },
    { name: "robots", content: "max-image-preview:large" },
    { property: "og:type", content: "article" },
    { property: "og:title", content: searchTitle },
    { property: "og:description", content: description },
    ...storeSocialImageMeta(loaderData.card, title),
    {
      tagName: "link",
      rel: "alternate",
      type: "text/markdown",
      href: url.slice(0, -1) + ".md",
    },
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: title,
        description,
        url,
        ...(window && {
          image: useDefault ? DEFAULT_SOCIAL_IMAGE : SITE_URL + window.src,
        }),
        about: { "@type": "SoftwareApplication", name },
      },
    },
  ]);
};

export default function ReviewPage() {
  const report = useLoaderData<typeof loader>();
  return report ? <StoreReview {...report} /> : <h1>404</h1>;
}
