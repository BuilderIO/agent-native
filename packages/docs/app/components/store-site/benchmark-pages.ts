import type { MetaFunction } from "react-router";

import {
  SITE_URL,
  storeSocialImageMeta,
  withDefaultSocialImage,
} from "../../seo";
import { reviewFor } from "./guides";
import { alternativesPath } from "./store-alternatives-data";

// English research pages share their metadata with the sitemap and Markdown exports.
export const benchmarkIndex = {
  path: "/oss-benchmarks/",
  title: "Benchmarks for Apps With Open Source Code", // i18n-ignore: English research pages only.
  /* i18n-ignore: English research pages only. */ description:
    "See how apps with open source code rank on features, compatibility and development. Some also have paid or closed parts. Open any app to see its checks.",
};
export const benchmarkMethodology = {
  path: "/oss-benchmarks/methodology/",
  title: "How we benchmark apps with open source code", // i18n-ignore: English research pages only.
  /* i18n-ignore: English research pages only. */ description:
    "See how we choose tasks, check exported files, time apps and grade each alternative. Follow the results back to the test files and code.",
};

/** What readers should know about our ties to an app we rank. */
export const connections: Partial<Record<string, string>> = {
  t3: "Agent-Native Desktop, which we make, is built on T3 Code.",
};

/** The page an app’s grades in the ranking come from. */
export function benchmarkHref(
  { slug, id }: { slug: string; id: string },
  guidePath: (path: string) => string = (path) => path,
) {
  const review = reviewFor(id);
  return review?.original === slug
    ? review.path
    : guidePath(alternativesPath + slug + "/") + "#score-" + id;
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
