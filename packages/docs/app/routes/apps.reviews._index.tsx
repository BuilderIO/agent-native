import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type ShouldRevalidateFunctionArgs,
  type MetaFunction,
} from "react-router";

import { reviews } from "../components/store-site/guides";
import { guideClientLoader } from "../components/store-site/guides/load";
import { reviewsDirectory } from "../components/store-site/reviews-directory";
import { StoreReviewsPage } from "../components/store-site/store-reviews-page";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { socialCard } from "../lib/social-card.server";
import { reviewScores } from "../lib/store-report.server";
import { SITE_URL, storeSocialImageMeta, withDefaultSocialImage } from "../seo";

export function loader({ request }: Pick<LoaderFunctionArgs, "request">) {
  if (!storeRequestEnabled(request)) return data(null, { status: 404 });
  return {
    scores: reviewScores(),
    card: socialCard(reviewsDirectory.path),
  };
}

// The category is in the address and needs no new data.
export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) =>
  currentUrl.pathname !== nextUrl.pathname && defaultShouldRevalidate;

export const meta: MetaFunction<typeof loader> = ({ loaderData }) => {
  if (!loaderData) return [{ name: "robots", content: "noindex" }];
  const { title, description, path } = reviewsDirectory;
  const url = (itemPath: string) => SITE_URL + itemPath;
  const graph = [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Apps", item: url("/apps/") },
        { "@type": "ListItem", position: 2, name: title, item: url(path) },
      ],
    },
    {
      "@type": "ItemList",
      name: title,
      itemListElement: reviews.map((review, index) => {
        const shot = review.pairs?.windows[0] ?? review.window;
        return {
          "@type": "ListItem",
          position: index + 1,
          item: {
            "@type": "SoftwareApplication",
            name: review.name,
            url: url(review.path),
            description: review.choice,
            ...(shot ? { image: url(shot.src) } : {}),
          },
        };
      }),
    },
  ];
  return withDefaultSocialImage([
    { title: title + " | Agent-Native" },
    { name: "description", content: description },
    { name: "robots", content: "max-image-preview:large" },
    { property: "og:title", content: title },
    { property: "og:type", content: "website" },
    { property: "og:description", content: description },
    ...storeSocialImageMeta(loaderData.card, title),
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    {
      tagName: "link",
      rel: "alternate",
      type: "text/markdown",
      href: url(path).slice(0, -1) + ".md",
    },
    {
      "script:ld+json": { "@context": "https://schema.org", "@graph": graph },
    },
  ]);
};

export const clientLoader = guideClientLoader;

export default function ReviewsDirectoryPage() {
  const page = useLoaderData<typeof loader>();
  return page ? <StoreReviewsPage scores={page.scores} /> : <h1>404</h1>;
}
