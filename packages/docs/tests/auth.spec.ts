import { mockEvent } from "h3";
import { describe, expect, it } from "vitest";

import {
  docsAuthOptions,
  isDocsWebMcpPath,
  shouldCreateDocsSessionForPath,
} from "../server/plugins/auth.js";

describe("docs auth session scoping", () => {
  it("marks docs pages as public in runtime auth config", () => {
    expect(docsAuthOptions.workspaceAppAudience).toBe("public");
    expect(docsAuthOptions.publicPaths).toEqual(
      expect.arrayContaining([
        "/.well-known",
        "/mcp/server-card",
        "/mcp/catalog",
      ]),
    );
  });

  it("resolves browser identity only from an existing docs cookie", async () => {
    const event = mockEvent(
      "https://docs.example.com/_agent-native/ui-capability",
      {
        headers: { cookie: "an_docs_session=existing" },
      },
    );
    await expect(docsAuthOptions.getBrowserSession!(event)).resolves.toEqual({
      email: "anon-existing@agent-native.com",
      userId: "existing",
    });
  });

  it("does not create a browser session from a bearer or an anonymous request", async () => {
    for (const headers of [{}, { authorization: "Bearer docs-test-session" }]) {
      const event = mockEvent(
        "https://docs.example.com/_agent-native/ui-capability",
        { headers },
      );
      await expect(
        docsAuthOptions.getBrowserSession!(event),
      ).resolves.toBeNull();
      expect(event.res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("creates anonymous sessions for framework and API routes under a mount path", () => {
    expect(
      shouldCreateDocsSessionForPath(
        "/docs/_agent-native/auth/session",
        "/docs",
      ),
    ).toBe(true);
    expect(shouldCreateDocsSessionForPath("/docs/api/search", "/docs")).toBe(
      true,
    );
  });

  it("does not create anonymous sessions for public page routes under a mount path", () => {
    expect(shouldCreateDocsSessionForPath("/docs", "/docs")).toBe(false);
    expect(
      shouldCreateDocsSessionForPath("/docs/getting-started", "/docs"),
    ).toBe(false);
  });

  it("does not authenticate WebMCP requests with the synthetic docs cookie", async () => {
    expect(
      isDocsWebMcpPath("/docs/_agent-native/webmcp/manifest", "/docs"),
    ).toBe(true);
    expect(isDocsWebMcpPath("/docs/mcp/tool/search-docs", "/docs")).toBe(true);

    const event = mockEvent(
      "https://docs.example.com/_agent-native/webmcp/manifest",
      { headers: { cookie: "an_docs_session=existing" } },
    );
    await expect(docsAuthOptions.getSession!(event)).resolves.toBeNull();
    await expect(docsAuthOptions.getBrowserSession!(event)).resolves.toBeNull();
  });

  it("preserves WebMCP auth exclusion after mounted-route path stripping", async () => {
    const event = mockEvent("https://docs.example.com/webmcp/manifest", {
      headers: { cookie: "an_docs_session=existing" },
    });
    (event as any).context = {
      _mountedPathname: "/_agent-native/webmcp/manifest",
      _mountPrefix: "/_agent-native/webmcp",
    };

    await expect(docsAuthOptions.getSession!(event)).resolves.toBeNull();
    await expect(docsAuthOptions.getBrowserSession!(event)).resolves.toBeNull();
  });
});
