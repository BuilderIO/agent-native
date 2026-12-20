import type { MetaFunction } from "react-router";

import { SITE_URL, withDefaultSocialImage } from "../../seo";
import type { storePageLoader } from "./store-site-flag";

// English research pages share their metadata with the sitemap and Markdown exports.
export const benchmarkIndex = {
  path: "/oss-benchmarks/",
  title: "Open Source Benchmarks", // i18n-ignore: English research pages only.
  description: // i18n-ignore: English research pages only.
    "Compare open-source apps on real files and tasks. Explore measured results, the test conditions and the data behind each result.",
};
export const photoshopStudy = {
  path: "/oss-benchmarks/photoshop/",
  title: "Photoshop vs. PhotoCraft benchmarks", // i18n-ignore: English research pages only.
  description: // i18n-ignore: English research pages only.
    "Inspect 26 PSD tests, compare pixel differences across 22 matched renders, and see which edits survive a return to Photoshop. Includes a separate check of Compositor’s PSD decoder.",
};

export function benchmarkMeta(
  page: typeof benchmarkIndex,
): MetaFunction<typeof storePageLoader> {
  return ({ loaderData }) => {
    if (!loaderData) return [{ name: "robots", content: "noindex" }];
    return withDefaultSocialImage([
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
