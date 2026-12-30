import { H3 } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CHUNK_RECOVERY_PATH_SUFFIX } from "../../core/src/shared/route-chunk-recovery-bootstrap.js";

// The real handler, given a server build whose translated page was pruned.
vi.mock("@agent-native/core/server/ssr-handler", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("@agent-native/core/server/ssr-handler")
    >();
  return {
    ...original,
    createH3SSRHandler: () =>
      original.createH3SSRHandler(() => {
        throw new Error("Cannot find module './template-brain.mjs'");
      }),
  };
});

import getHandler from "../server/routes/[...page].get";

const ORIGIN = "https://www.agent-native.com";

describe("recovery addresses of translated docs the function can't render", () => {
  const fetchPage = vi.fn<typeof fetch>();
  const app = new H3().use(getHandler);

  beforeEach(() => {
    fetchPage.mockReset();
    vi.stubGlobal("fetch", fetchPage);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(["ja-jp", "de-de"])(
    "serves the prerendered %s page from the page route",
    async (locale) => {
      const page = `/${locale}/docs/template-brain`;
      fetchPage.mockResolvedValue(
        new Response(`<p>${locale}</p>`, {
          headers: { "content-type": "text/html" },
        }),
      );

      const response = await app.fetch(
        new Request(`${ORIGIN}${page}${CHUNK_RECOVERY_PATH_SUFFIX}/`),
      );

      expect(response.status).toBe(200);
      expect(await response.text()).toBe(`<p>${locale}</p>`);
      expect(fetchPage).toHaveBeenCalledOnce();
      expect(new URL(String(fetchPage.mock.calls[0]?.[0])).pathname).toBe(
        `${page}/`,
      );
      expect(response.headers.get("netlify-cdn-cache-control")).toBe(
        "no-store",
      );
    },
  );

  it.each([".data", "/_.data"])(
    "doesn't call itself for a recovery address ending in %s",
    async (ending) => {
      const response = await app.fetch(
        new Request(
          `${ORIGIN}/de-de/docs/template-brain${CHUNK_RECOVERY_PATH_SUFFIX}${ending}`,
        ),
      );

      expect(response.status).toBe(500);
      expect(fetchPage).not.toHaveBeenCalled();
    },
  );

  it("still reports the error at the page's normal address", async () => {
    const response = await app.fetch(
      new Request(`${ORIGIN}/de-de/docs/template-brain/`),
    );

    expect(response.status).toBe(500);
    expect(fetchPage).not.toHaveBeenCalled();
  });
});
