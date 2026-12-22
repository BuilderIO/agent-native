import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { DOCS_LOCALES } from "../app/components/docs-locale";
import markdownNegotiation, {
  acceptsMarkdown,
  config,
} from "../netlify/edge-functions/markdown-negotiation";

describe("markdown negotiation edge function", () => {
  it("recognizes a positive Markdown media range and respects q=0", () => {
    expect(acceptsMarkdown("text/markdown, text/html;q=0.9")).toBe(true);
    expect(acceptsMarkdown("text/markdown;q=0, text/html;q=0.9")).toBe(false);
  });

  it("rewrites extensionless pages to the SSR markdown path", () => {
    const rewrite = markdownNegotiation(
      new Request(
        "https://www.agent-native.com/docs/agent-web-surfaces?tab=api",
        {
          headers: { Accept: "text/markdown" },
        },
      ),
    );
    expect(rewrite?.pathname).toBe(
      "/__agent-native-markdown/docs/agent-web-surfaces",
    );
    expect(rewrite?.search).toBe("?tab=api");
  });

  it("leaves static Markdown assets and ordinary browser requests alone", () => {
    expect(
      markdownNegotiation(
        new Request("https://www.agent-native.com/docs/agent-web-surfaces.md", {
          headers: { Accept: "text/markdown" },
        }),
      ),
    ).toBeUndefined();
    expect(
      markdownNegotiation(
        new Request("https://www.agent-native.com/assets/font.woff2", {
          headers: { Accept: "text/markdown" },
        }),
      ),
    ).toBeUndefined();
    expect(
      markdownNegotiation(
        new Request("https://www.agent-native.com/docs/page.data", {
          headers: { Accept: "text/markdown" },
        }),
      ),
    ).toBeUndefined();
    expect(
      markdownNegotiation(
        new Request(
          "https://www.agent-native.com/examples/self-hosted-chat/Dockerfile",
          { headers: { Accept: "text/markdown" } },
        ),
      ),
    ).toBeUndefined();
    expect(
      markdownNegotiation(
        new Request("https://www.agent-native.com/docs/agent-web-surfaces", {
          headers: { Accept: "text/html" },
        }),
      ),
    ).toBeUndefined();
  });

  it.each(["", ...DOCS_LOCALES.map((locale) => "/" + locale.toLowerCase())])(
    "lets %s/mods reach its redirect without touching the pages that have Markdown",
    (prefix) => {
      const rewrite = (path: string) =>
        markdownNegotiation(
          new Request("https://www.agent-native.com" + prefix + path, {
            headers: { Accept: "text/markdown" },
          }),
        )?.pathname;
      for (const path of ["/mods", "/mods/", "/mods?app=figcraft"]) {
        expect(rewrite(path)).toBeUndefined();
      }
      for (const path of ["/apps/mods/", "/docs/mods/"]) {
        expect(rewrite(path)).toBe("/__agent-native-markdown" + prefix + path);
      }
    },
  );

  it("does not rewrite the internal root path a second time", () => {
    expect(
      markdownNegotiation(
        new Request("https://www.agent-native.com/__agent-native-markdown", {
          headers: { Accept: "text/markdown" },
        }),
      ),
    ).toBeUndefined();
  });

  it("declares the package edge directory for root-based prebuilt builds", () => {
    const config = readFileSync(
      new URL("../netlify.toml", import.meta.url),
      "utf8",
    );

    expect(config).toContain(
      'edge_functions = "packages/docs/netlify/edge-functions"',
    );
    for (const redirectPath of [
      "/examples/self-hosted-chat/Dockerfile",
      "/templates",
      "/templates/*",
      "/:locale/templates/*",
      "/docs/resources",
      "/docs/workspace",
      "/:locale/docs/workspace",
      "/docs/:locale/workspace",
    ]) {
      expect(config).toContain(`"${redirectPath}"`);
    }
    // oracle-change: Getting Started is a page again, not a redirect to /docs/.
    expect(config).not.toContain('"/docs/getting-started"');
  });
});

describe("edge function exclusions", () => {
  it("excludes every path netlify.toml redirects", () => {
    const toml = readFileSync(
      new URL("../netlify.toml", import.meta.url),
      "utf8",
    );
    const redirectSources = [...toml.matchAll(/^from\s*=\s*"([^"]+)"/gm)].map(
      (match) => match[1],
    );

    expect(redirectSources.length).toBeGreaterThan(0);

    const excluded = new Set(config.excludedPath);
    expect(redirectSources.filter((source) => !excluded.has(source))).toEqual(
      [],
    );
  });
});
