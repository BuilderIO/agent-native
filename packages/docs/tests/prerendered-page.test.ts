import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CHUNK_RECOVERY_BROWSER_CACHE_CONTROL } from "../../core/src/shared/cache-control.js";
import { CHUNK_RECOVERY_PATH_SUFFIX } from "../../core/src/shared/route-chunk-recovery-bootstrap.js";
import { recoverPrerenderedPage } from "../server/lib/prerendered-page";

vi.mock("@agent-native/core/server", () => ({
  getAppProductionUrl: (_app: unknown, options: { fallback: string }) =>
    options.fallback,
}));

const PAGE = "https://www.agent-native.com/de-de/docs/actions/";
const RECOVERY = new URL(
  `https://www.agent-native.com/de-de/docs/actions${CHUNK_RECOVERY_PATH_SUFFIX}/?tab=1`,
);
const html = (body: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": "text/html" } });

describe("recovery address of a page the function can't render", () => {
  const fetchPage = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchPage.mockReset();
    vi.stubGlobal("fetch", fetchPage);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("answers with the prerendered page, which no cache may keep", async () => {
    fetchPage.mockResolvedValue(html("<p>Aktionen</p>"));

    const response = await recoverPrerenderedPage(html("error", 500), RECOVERY);

    expect(String(fetchPage.mock.calls[0]?.[0])).toBe(PAGE);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("<p>Aktionen</p>");
    expect(response.headers.get("cache-control")).toBe(
      CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
    );
    expect(response.headers.get("netlify-cdn-cache-control")).toBe("no-store");
  });

  it("keeps the error when there is no prerendered page either", async () => {
    const failure = html("error", 500);

    fetchPage.mockResolvedValueOnce(html("not found", 404));
    expect(await recoverPrerenderedPage(failure, RECOVERY)).toBe(failure);
    fetchPage.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await recoverPrerenderedPage(failure, RECOVERY)).toBe(failure);
  });

  it.each([
    `${CHUNK_RECOVERY_PATH_SUFFIX}.data`,
    `${CHUNK_RECOVERY_PATH_SUFFIX}/_.data`,
    `${CHUNK_RECOVERY_PATH_SUFFIX}${CHUNK_RECOVERY_PATH_SUFFIX}/`,
  ])("never requests a recovery address itself: %s", async (suffix) => {
    const failure = html("error", 500);
    const url = new URL(
      `https://www.agent-native.com/de-de/docs/actions${suffix}`,
    );

    expect(await recoverPrerenderedPage(failure, url)).toBe(failure);
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it("leaves rendered pages and ordinary errors alone", async () => {
    const rendered = html("ok");
    const failure = html("error", 500);

    expect(await recoverPrerenderedPage(rendered, RECOVERY)).toBe(rendered);
    expect(await recoverPrerenderedPage(failure, new URL(PAGE))).toBe(failure);
    expect(fetchPage).not.toHaveBeenCalled();
  });
});
