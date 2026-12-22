import type { MetaFunction } from "react-router";

import {
  SITE_URL,
  storeSocialImageMeta,
  withDefaultSocialImage,
} from "../../seo";
import { alternativesPath } from "./store-alternatives-data";
import { reviewFor } from "./store-review-data";

// English research pages share their metadata with the sitemap and Markdown exports.
export const benchmarkIndex = {
  path: "/oss-benchmarks/",
  title: "Open Source App Benchmarks", // i18n-ignore: English research pages only.
  /* i18n-ignore: English research pages only. */ description:
    "Compare open-source alternatives on features, compatibility, performance, development and user sentiment. Open any ranking to see the measurements.",
};
export const benchmarkMethodology = {
  path: "/oss-benchmarks/methodology/",
  title: "How we benchmark open-source apps", // i18n-ignore: English research pages only.
  /* i18n-ignore: English research pages only. */ description:
    "See how we choose tasks, check exported files, measure performance and grade open-source alternatives. Follow the results back to the test files and code.",
};
export { codingStudy } from "../../../lib/benchmark-redirects";

export function benchmarkHref(
  { slug, id }: { slug: string; id: string },
  guidePath: (path: string) => string = (path) => path,
) {
  if (slug === "photoshop") {
    const review = reviewFor(id);
    if (!review) throw new Error("Missing Photoshop review for " + id);
    return review.path;
  }
  return guidePath(alternativesPath + slug + "/") + "#score-" + id;
}

export function benchmarkMeta(page: typeof benchmarkIndex): MetaFunction {
  return ({ loaderData }) => {
    if (!loaderData) return [{ name: "robots", content: "noindex" }];
    const segment = page.path.slice(benchmarkIndex.path.length, -1) || "index";
    return withDefaultSocialImage([
      ...storeSocialImageMeta("benchmarks/" + segment, page.title),
      { property: "og:title", content: page.title },
      { name: "twitter:title", content: page.title },
      { name: "twitter:description", content: page.description },
      { title: page.title + " | Agent-Native" },
      { name: "description", content: page.description },
      {
        tagName: "link",
        rel: "alternate",
        type: "text/markdown",
        href: SITE_URL + page.path.slice(0, -1) + ".md",
      },
    ]);
  };
}
