import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import {
  DEFAULT_DOCS_LOCALE,
  DOCS_LOCALES,
  sitePathForLocale,
} from "../components/docs-locale";
import { reviewFor, reviewOriginal } from "../components/store-site/guides";
import { guideClientLoader } from "../components/store-site/guides/load";
import { makerWindows } from "../components/store-site/guides/maker-windows";
import { searchTitles } from "../components/store-site/search-titles";
import { questionsFor } from "../components/store-site/store-comparison-questions";
import { StoreReview } from "../components/store-site/store-review";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { localeAlternates } from "../lib/site-content-seo";
import { socialCard } from "../lib/social-card.server";
import { reviewReport } from "../lib/store-review.server";
import {
  DEFAULT_SOCIAL_IMAGE,
  SITE_URL,
  storeSocialImageMeta,
  withDefaultSocialImage,
} from "../seo";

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
  const searchTitle =
    loaderData.locale === DEFAULT_DOCS_LOCALE
      ? (searchTitles[path] ?? title)
      : title;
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
    ...localeAlternates(path, DOCS_LOCALES),
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: title,
        description,
        url: SITE_URL + sitePathForLocale(path, loaderData.locale),
        ...(window && {
          image: useDefault ? DEFAULT_SOCIAL_IMAGE : SITE_URL + window.src,
        }),
        about: { "@type": "SoftwareApplication", name },
      },
    },
  ]);
};

export const clientLoader = guideClientLoader;

export default function ReviewPage() {
  const report = useLoaderData<typeof loader>();
  return report ? <StoreReview {...report} /> : <h1>404</h1>;
}
