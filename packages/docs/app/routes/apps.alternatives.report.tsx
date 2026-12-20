import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { StoreReport } from "../components/store-site/store-report";
import {
  reportTitle,
  reportPath,
  reportDescription,
} from "../components/store-site/store-report-shared";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { storeReport } from "../lib/store-report.server";
import { SITE_URL, withDefaultSocialImage } from "../seo";

export function loader({ request }: Pick<LoaderFunctionArgs, "request">) {
  if (!storeRequestEnabled(request)) return data(null, { status: 404 });
  return storeReport();
}
export const meta: MetaFunction<typeof loader> = ({ loaderData }) => {
  if (!loaderData) return [{ name: "robots", content: "noindex" }];
  const image = SITE_URL + "/store-preview/social/report.jpg?v=2";
  return withDefaultSocialImage(
    [
      { title: reportTitle + " | Agent-Native" },
      { name: "description", content: reportDescription },
      { property: "og:title", content: reportTitle },
      { property: "og:type", content: "article" },
      { property: "og:image", content: image },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: reportTitle },
      { name: "twitter:image", content: image },
      { name: "twitter:title", content: reportTitle },
      { name: "twitter:description", content: reportDescription },
      {
        tagName: "link",
        rel: "alternate",
        type: "text/markdown",
        href: SITE_URL + reportPath.slice(0, -1) + ".md",
      },
      {
        "script:ld+json": {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: reportTitle,
          description: reportDescription,
          image,
          url: SITE_URL + reportPath,
          author: { "@type": "Organization", name: "Agent-Native" },
        },
      },
    ],
    image,
  );
};
export default function ReportPage() {
  const result = useLoaderData<typeof loader>();
  return result ? <StoreReport report={result} /> : null;
}
