import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { redirectedHostFailures } from "./check-redirected-host.ts";

const HOST = "beta.mail.agent-native.com";
const TARGET = "https://beta.mail-2.agent-native.com";

function site({
  location = (url: URL) => `${TARGET}${url.pathname}${url.search}`,
  health = () => Response.json({ auth: { baseUrlHost: HOST } }),
}: {
  location?: (url: URL) => string | null;
  health?: () => Response;
} = {}) {
  return async (input: string) => {
    const url = new URL(input);
    if (url.pathname.startsWith("/_agent-native/")) return health();
    const target = location(url);
    return target === null
      ? new Response("page", { status: 200 })
      : new Response(null, { status: 302, headers: { location: target } });
  };
}

const failuresFor = (options?: Parameters<typeof site>[0]) =>
  redirectedHostFailures(HOST, TARGET, site(options), { retryDelayMs: 0 });

describe("redirected host check", () => {
  it("accepts a host that redirects pages and keeps its framework routes", async () => {
    assert.deepEqual(await failuresFor(), []);
  });

  it("rejects a host that serves pages again", async () => {
    const failures = await failuresFor({ location: () => null });
    assert.equal(failures.length, 2);
    assert.match(failures[0], /HTTP 200 with location \(none\)/);
  });

  it("rejects a redirect to any other place", async () => {
    for (const location of [
      () => "https://example.com/",
      () => `${TARGET}/`,
      (url: URL) => `${TARGET}.example.com${url.pathname}${url.search}`,
    ]) {
      assert.equal((await failuresFor({ location })).length, 2);
    }
  });

  it("rejects framework routes that redirect or answer for another host", async () => {
    const redirected = await failuresFor({
      health: () =>
        new Response(null, { status: 302, headers: { location: TARGET } }),
    });
    assert.match(redirected.join("\n"), /framework routes must stay on/);

    const other = await failuresFor({
      health: () =>
        Response.json({
          auth: { baseUrlHost: "beta.mail-2.agent-native.com" },
        }),
    });
    assert.match(other.join("\n"), /reports base URL host beta\.mail-2/);
  });

  it("retries a brief outage", async () => {
    let calls = 0;
    const healthy = site();
    const failures = await redirectedHostFailures(
      HOST,
      TARGET,
      async (url) => {
        calls += 1;
        if (calls === 1) throw new TypeError("fetch failed");
        return healthy(url);
      },
      { retryDelayMs: 0 },
    );
    assert.deepEqual(failures, []);
  });
});
