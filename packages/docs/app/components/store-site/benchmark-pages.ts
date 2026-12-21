import type { MetaFunction } from "react-router";

import {
  SITE_URL,
  storeSocialImageMeta,
  withDefaultSocialImage,
} from "../../seo";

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
export const photoshopStudy = {
  path: "/oss-benchmarks/photoshop/",
  title: "Photoshop vs. PhotoCraft benchmarks", // i18n-ignore: English research pages only.
  /* i18n-ignore: English research pages only. */ description:
    "Inspect 26 PSD tests, compare pixel differences across 22 matched renders, and see which edits survive a return to Photoshop.",
};

// Keep the report data out of the site header and footer, which import this module.
function pair(id: string, slug: string, app: string, original: string) {
  const segment = id === "code-server" ? "vs-code-oss" : id;
  return {
    id,
    slug,
    app,
    original,
    path: benchmarkIndex.path + segment + "/",
    title: `${app} vs. ${original} benchmarks`,
    description: `Which ${original} tasks can you do in ${app}? Check the results behind its ranking and see where support is partial, missing or unverified.`,
  };
}

export const benchmarkPairs = [
  pair("figcraft", "figma", "FigCraft", "Figma"),
  pair("openpencil", "figma", "OpenPencil", "Figma"),
  {
    id: "photocraft",
    slug: "photoshop",
    app: "PhotoCraft",
    original: "Adobe Photoshop",
    ...photoshopStudy,
  },
  pair("compositor", "photoshop", "Compositor", "Adobe Photoshop"),
  pair("excalidraw", "miro", "Excalidraw", "Miro"),
  pair("mermaid", "miro", "Mermaid Live Editor", "Miro"),
  pair("code-server", "vs-code", "VS Code (OSS)", "Visual Studio Code"),
  pair("lapce", "vs-code", "Lapce", "Visual Studio Code"),
  pair("codeedit", "vs-code", "CodeEdit", "Visual Studio Code"),
  pair("zed", "vs-code", "Zed", "Visual Studio Code"),
  pair("opencode", "claude-code", "OpenCode", "Claude Code"),
  pair("wordcraft", "word", "WordCraft", "Microsoft Word"),
  pair("gridcraft", "excel", "GridCraft", "Microsoft Excel"),
  pair("deckcraft", "powerpoint", "DeckCraft", "Microsoft PowerPoint"),
  pair("brave", "google-chrome", "Brave", "Google Chrome"),
  pair("dbeaver", "datagrip", "DBeaver", "DataGrip"),
  {
    id: "t3-code",
    slug: "opencode-vs-t3-code",
    app: "T3 Code",
    original: "OpenCode",
    path: "/oss-benchmarks/opencode-vs-t3-code/",
    title: "OpenCode vs. T3 Code benchmarks", // i18n-ignore: English research pages only.
    /* i18n-ignore: English research pages only. */ description:
      "Compare how OpenCode and T3 Code handle approvals, isolate changes and recover from a failed edit with the same scripted instructions.",
  },
];

export function benchmarkPath(id: string) {
  const page = benchmarkPairs.find((entry) => entry.id === id);
  if (!page) throw new Error("Missing benchmark for " + id);
  return page.path;
}

export function benchmarkForSegment(segment: string | undefined) {
  return benchmarkPairs.find(
    (entry) => entry.path === benchmarkIndex.path + segment + "/",
  );
}

export function benchmarkMeta(
  staticPage?: typeof benchmarkIndex,
): MetaFunction {
  return ({ loaderData, params }) => {
    const page = staticPage ?? benchmarkForSegment(params.app);
    if (!loaderData || !page) return [{ name: "robots", content: "noindex" }];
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
