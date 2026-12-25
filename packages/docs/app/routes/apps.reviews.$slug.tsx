import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { reviewFor } from "../components/store-site/guides";
import { makerWindows } from "../components/store-site/guides/maker-windows";
import { searchTitles } from "../components/store-site/search-titles";
import { StoreReview } from "../components/store-site/store-review";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { socialCard } from "../lib/social-card.server";
import type { DocsLocale } from "../components/docs-locale";
import { loadGuideI18n } from "../lib/guides-i18n.server";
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
  // Stage 2 loader (PR 0: load-only; this route has no locale segment yet).
  const i18nBundle = loadGuideI18n(
    (params.locale as DocsLocale | undefined) ?? "en-US",
    "review",
    params.slug,
  );
  void i18nBundle;
  return { ...reviewReport(review), card: socialCard(review.path) };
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
