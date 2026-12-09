import { createApp, toWebHandler } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

// oracle-change: The JSON endpoint now reads a single desktop release, replacing the standalone version and channel selectors.
import handler from "../server/routes/api/clips-latest.json.get";

const request = toWebHandler(
  createApp().use("/api/clips-latest.json", handler),
);

afterEach(() => vi.unstubAllGlobals());

describe("Clips latest download manifest", () => {
  it("keeps the JSON contract and advertises the Agent-Native desktop installer", async () => {
    const fetchRelease = vi.fn(async () =>
      Response.json({
        tag_name: "v1.2.3",
        published_at: "2026-12-08T10:00:00Z",
        body: "Release notes",
        assets: [
          { name: "Agent-Native-1.2.3-arm64.dmg", size: 1000 },
          { name: "Agent-Native-arm64.dmg", size: 1000 },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchRelease);

    const response = await request(
      new Request("http://localhost/api/clips-latest.json?channel=nightly"),
    );

    expect(fetchRelease).toHaveBeenCalledWith(
      "https://api.github.com/repos/BuilderIO/agent-native-desktop-releases/releases/latest",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("max-age=300");
    expect(await response.json()).toEqual({
      version: "1.2.3",
      tag: "v1.2.3",
      pub_date: "2026-12-08T10:00:00Z",
      notes: "Release notes",
      assets: [
        {
          name: "Agent-Native-arm64.dmg",
          url: "https://github.com/BuilderIO/agent-native-desktop-releases/releases/latest/download/Agent-Native-arm64.dmg",
          size: 1000,
          kind: "mac-arm64",
        },
      ],
    });
  });

  it("reports an upstream failure instead of advertising an unavailable installer", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));

    const response = await request(
      new Request("http://localhost/api/clips-latest.json"),
    );

    expect(response.status).toBe(502);
  });
});
