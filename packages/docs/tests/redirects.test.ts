import { readFileSync } from "node:fs";

import {
  SSR_HTML_CONTENT_TYPE,
  SSR_QUERY_CACHE_KEY_HEADER,
} from "@agent-native/core/shared";
import { describe, expect, it } from "vitest";

import { USE_CASE_SLUG_REDIRECTS } from "../app/components/site-content/use-case-redirects";
import { loader as localeLoader } from "../app/routes/$locale";
import { loader as localizedModLoader } from "../app/routes/$locale.apps.mods.$slug";
import { loader as localizedUseCaseLoader } from "../app/routes/$locale.use-cases.$slug";
import { loader as modLoader } from "../app/routes/apps.mods.$slug";
import { loader as localizedDocsLoader } from "../app/routes/docs.$locale.$slug";
import { loader as docsSlugLoader } from "../app/routes/docs.$slug";
import { loader as corePhilosophyLoader } from "../app/routes/docs.core-philosophy";
import { loader as databaseAdaptersLoader } from "../app/routes/docs.database-adapters";
import { loader as modsLoader } from "../app/routes/mods";
import { loader as templatesLoader } from "../app/routes/templates";
import { loader as useCaseLoader } from "../app/routes/use-cases.$slug";
import { loadSiteContent } from "../lib/site-content.server";

function captureRedirect(run: () => unknown): Response {
  try {
    run();
  } catch (error) {
    return error as Response;
  }
  throw new Error("Expected the route loader to throw a redirect response");
}

function returnedRedirect(value: unknown): Response {
  if (value instanceof Response) return value;
  throw new Error("Expected the route loader to return a redirect response");
}

async function captureAsyncRedirect(
  run: () => Promise<unknown>,
): Promise<Response> {
  try {
    await run();
  } catch (error) {
    return error as Response;
  }
  throw new Error("Expected the route loader to throw a redirect response");
}

function expectHtmlRedirect(
  response: Response,
  status: number,
  location: string,
) {
  expect(response).toBeInstanceOf(Response);
  expect(response.status).toBe(status);
  expect(response.headers.get("location")).toBe(location);
  expect(response.headers.get("content-type")).toBe(SSR_HTML_CONTENT_TYPE);
}

describe("public docs redirects", () => {
  it("marks locale and slug aliases as shared-cacheable HTML", async () => {
    const localized = await captureAsyncRedirect(() =>
      localizedDocsLoader({
        params: { locale: "en-US", slug: "key-concepts" },
        request: new Request(
          "https://www.agent-native.com/en-US/docs/key-concepts",
        ),
        url: new URL("https://www.agent-native.com/en-US/docs/key-concepts"),
      } as Parameters<typeof localizedDocsLoader>[0]),
    );
    expectHtmlRedirect(localized, 301, "/docs/key-concepts/");

    const locale = captureRedirect(() =>
      localeLoader({
        params: { locale: "en-US" },
        url: new URL("https://www.agent-native.com/en-US/docs/key-concepts"),
      } as Parameters<typeof localeLoader>[0]),
    );
    expectHtmlRedirect(locale, 301, "/docs/key-concepts/");

    const legacySlug = await captureAsyncRedirect(() =>
      docsSlugLoader({
        params: { slug: "fr-FR" },
      } as Parameters<typeof docsSlugLoader>[0]),
    );
    expectHtmlRedirect(legacySlug, 302, "/fr-fr/docs/");
  });

  it("marks public docs aliases and template paths as shared-cacheable HTML", () => {
    const corePhilosophy = corePhilosophyLoader(
      {} as Parameters<typeof corePhilosophyLoader>[0],
    );
    expectHtmlRedirect(corePhilosophy, 302, "/docs/key-concepts/");

    const databaseAdapters = databaseAdaptersLoader(
      {} as Parameters<typeof databaseAdaptersLoader>[0],
    );
    expectHtmlRedirect(databaseAdapters, 302, "/docs/deployment/");

    const templates = captureRedirect(() =>
      templatesLoader({
        request: new Request(
          "https://www.agent-native.com/templates/mail?source=docs",
        ),
      } as Parameters<typeof templatesLoader>[0]),
    );
    expectHtmlRedirect(templates, 301, "/apps/mail/?source=docs");
    expect(templates.headers.get(SSR_QUERY_CACHE_KEY_HEADER)).toBe("query");
  });
});

it.each([
  ["/mods", "/apps/mods/"],
  ["/mods/?app=figcraft", "/apps/mods/?app=figcraft"],
  ["/fr-fr/mods/", "/fr-fr/apps/mods/"],
])("sends %s to the Mods page", (from, to) => {
  const response = returnedRedirect(
    modsLoader({
      request: new Request("https://www.agent-native.com" + from),
    } as Parameters<typeof modsLoader>[0]),
  );
  expectHtmlRedirect(response, 301, to);
});

describe("moved use-case pages", () => {
  it("redirects every old address to its new page, in every language", () => {
    for (const [from, to] of Object.entries(USE_CASE_SLUG_REDIRECTS)) {
      const english = returnedRedirect(
        useCaseLoader({
          params: { slug: from },
        } as Parameters<typeof useCaseLoader>[0]),
      );
      expectHtmlRedirect(english, 301, `/use-cases/${to}/`);

      const german = returnedRedirect(
        localizedUseCaseLoader({
          params: { locale: "de-de", slug: from },
          request: new Request(
            `https://www.agent-native.com/de-de/use-cases/${from}/`,
          ),
        } as Parameters<typeof localizedUseCaseLoader>[0]),
      );
      expectHtmlRedirect(german, 301, `/de-de/use-cases/${to}/`);
    }
  });

  it("redirects only to pages that exist, and never from one", () => {
    const content = loadSiteContent();
    const live = new Set(content.useCases.map((page) => page.slug));
    for (const [from, to] of Object.entries(USE_CASE_SLUG_REDIRECTS)) {
      expect(live.has(to), to).toBe(true);
      expect(live.has(from), from).toBe(false);
    }
  });
});

type NetlifyRedirect = { from: string; to: string; status: number };

function readNetlifyRedirects(): NetlifyRedirect[] {
  const toml = readFileSync(
    new URL("../netlify.toml", import.meta.url),
    "utf8",
  );
  return toml
    .split("[[redirects]]")
    .slice(1)
    .map((block) => {
      const field = (name: string) =>
        block.match(new RegExp(`^${name}\\s*=\\s*"?([^"\\n]*)"?`, "m"))?.[1];
      const from = field("from");
      const to = field("to");
      const status = Number(field("status"));
      if (!from || !to || !Number.isInteger(status)) {
        throw new Error(`Unparseable netlify.toml redirect: ${block.trim()}`);
      }
      return { from, to, status };
    });
}

// Netlify applies the first matching rule: `:name` matches one path segment
// and a trailing `*` matches the rest.
function resolveNetlifyRedirect(
  rules: NetlifyRedirect[],
  pathname: string,
): { to: string; status: number } | undefined {
  for (const rule of rules) {
    const params: Record<string, string> = {};
    const fromSegments = rule.from.split("/");
    const pathSegments = pathname.split("/");
    let matched = true;
    for (let index = 0; index < fromSegments.length; index++) {
      const pattern = fromSegments[index];
      if (pattern === "*") {
        params.splat = pathSegments.slice(index).join("/");
        break;
      }
      const segment = pathSegments[index];
      if (segment === undefined) {
        matched = false;
        break;
      }
      if (pattern.startsWith(":")) params[pattern.slice(1)] = segment;
      else if (pattern !== segment) {
        matched = false;
        break;
      }
      if (
        index === fromSegments.length - 1 &&
        pathSegments.length !== fromSegments.length
      ) {
        matched = false;
      }
    }
    if (!matched) continue;
    const to = rule.to.replace(/:(\w+)/g, (_, name: string) => params[name]);
    return { to, status: rule.status };
  }
  return undefined;
}

describe("netlify redirect rules", () => {
  // A click inside the site never reaches Netlify, so a redirected address
  // shows "Page not found" there.
  it("has no use-case page that links to a redirected address", () => {
    const rules = readNetlifyRedirects();
    const text = JSON.stringify(loadSiteContent().useCases);
    const links = [
      ...text.matchAll(/\]\(https:\/\/www\.agent-native\.com(\/[^)?#\s]*)/g),
    ].flatMap((match) => match.at(1) ?? []);

    expect(links).toContain("/docs/what-is-agent-native/");
    expect(
      links.filter((pathname) => resolveNetlifyRedirect(rules, pathname)),
    ).toEqual([]);
  });

  it("never appends a slash directly after a splat", () => {
    const toml = readFileSync(
      new URL("../netlify.toml", import.meta.url),
      "utf8",
    );

    expect(toml).not.toMatch(/to\s*=\s*"[^"]*:splat\/"/);
  });

  it("sends Brain app and template URLs to the Brain docs", () => {
    const rules = readNetlifyRedirects();

    for (const pathname of [
      "/apps/brain",
      "/apps/brain/",
      "/templates/brain",
      "/templates/brain/",
    ]) {
      expect(resolveNetlifyRedirect(rules, pathname)).toEqual({
        to: "/docs/template-brain/",
        status: 301,
      });
    }
    for (const pathname of ["/es-es/apps/brain/", "/es-es/templates/brain"]) {
      expect(resolveNetlifyRedirect(rules, pathname)).toEqual({
        to: "/es-es/docs/template-brain/",
        status: 301,
      });
    }
  });

  it("sends retired excalidraw-dark mod URLs to the Excalidraw Store page", async () => {
    const rules = readNetlifyRedirects();

    for (const pathname of [
      "/apps/mods/excalidraw-dark",
      "/apps/mods/excalidraw-dark/",
    ]) {
      expect(resolveNetlifyRedirect(rules, pathname)).toEqual({
        to: "/apps/store/excalidraw/",
        status: 301,
      });
    }
    for (const pathname of [
      "/de-de/apps/mods/excalidraw-dark",
      "/de-de/apps/mods/excalidraw-dark/",
    ]) {
      expect(resolveNetlifyRedirect(rules, pathname)).toEqual({
        to: "/de-de/apps/store/excalidraw/",
        status: 301,
      });
    }

    const english = returnedRedirect(
      modLoader({
        params: { slug: "excalidraw-dark" },
        request: new Request(
          "https://www.agent-native.com/apps/mods/excalidraw-dark/",
        ),
      }),
    );
    expectHtmlRedirect(english, 301, "/apps/store/excalidraw/");

    const german = returnedRedirect(
      await localizedModLoader({
        params: { locale: "de-de", slug: "excalidraw-dark" },
        request: new Request(
          "https://www.agent-native.com/de-de/apps/mods/excalidraw-dark/",
        ),
      } as Parameters<typeof localizedModLoader>[0]),
    );
    expectHtmlRedirect(german, 301, "/de-de/apps/store/excalidraw/");
  });

  it("sends /home to the homepage and keeps other template paths on /apps/", () => {
    const rules = readNetlifyRedirects();

    expect(resolveNetlifyRedirect(rules, "/home")).toEqual({
      to: "/",
      status: 301,
    });
    expect(resolveNetlifyRedirect(rules, "/home/")).toEqual({
      to: "/",
      status: 301,
    });
    expect(resolveNetlifyRedirect(rules, "/templates/mail")).toEqual({
      to: "/apps/mail",
      status: 301,
    });
    expect(resolveNetlifyRedirect(rules, "/apps/mail/")).toBeUndefined();
  });

  // oracle-change(packages/docs/app/routes/apps.guides.excalidraw-dark-mode.test.tsx): The guide and its interactive comparison were removed. Both URL forms now redirect to the app review.
  it("sends the removed Excalidraw dark mode guide URL to the Excalidraw review", () => {
    const rules = readNetlifyRedirects();

    for (const pathname of [
      "/apps/guides/excalidraw-dark-mode",
      "/apps/guides/excalidraw-dark-mode/",
    ]) {
      expect(resolveNetlifyRedirect(rules, pathname)).toEqual({
        to: "/apps/reviews/excalidraw/",
        status: 301,
      });
    }
  });
});
