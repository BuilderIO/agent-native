import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  website: vi.fn(),
  integrationIntent: vi.fn(),
  user: vi.fn(),
  peer: vi.fn(),
  list: vi.fn(),
  snapshot: vi.fn(),
  figma: vi.fn(),
}));
vi.mock("@agent-native/core/server", async () => ({
  ...(await import("../../../packages/core/src/server/composer-website-source.js")),
  readAgentKitIntegrationIntent: mocks.integrationIntent,
}));
vi.mock("./import-from-url.js", () => ({ default: { run: mocks.website } }));
vi.mock("@agent-native/core/a2a", () => ({
  readPeerComposerSource: mocks.peer,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: mocks.user,
}));
vi.mock(
  "@agent-native/core/shared",
  () => import("../../../packages/core/src/shared/composer-source.js"),
);
vi.mock("./list-designs.js", () => ({ default: { run: mocks.list } }));
vi.mock("./get-design-snapshot.js", () => ({
  default: { run: mocks.snapshot },
}));
vi.mock("./get-figma-design-context.js", () => ({
  default: { run: mocks.figma },
}));

import action from "./read-composer-source.js";

describe("local website references", () => {
  it("reads partial website context locally without peer discovery", async () => {
    mocks.website.mockResolvedValue({
      status: "partial",
      designMd: "# Website",
      warnings: ["Static extraction only."],
    });
    const result = await action.run({
      source: "website",
      operation: "read",
      url: "https://example.com",
      page: 1,
    });
    expect(result).toMatchObject({
      url: "https://example.com/",
      context: expect.stringContaining("Extraction status: partial"),
    });
    expect(mocks.peer).not.toHaveBeenCalled();
  });
  it("fails when the extractor returns failed instead of throwing", async () => {
    mocks.website.mockResolvedValue({
      status: "failed",
      error: "private extraction diagnostics",
    });
    await expect(
      action.run({
        source: "website",
        operation: "read",
        url: "https://example.com",
        page: 1,
      }),
    ).rejects.toMatchObject({
      errorCode: "composer_website_extraction_failed",
    });
  });
});

const input = {
  source: "design",
  operation: "read",
  id: "design-example",
  page: 1,
} as const;

beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockReturnValue("member@example.com");
});

describe("Design composer references", () => {
  it("exposes only an authenticated read contract to peers", () => {
    expect(action).toMatchObject({
      readOnly: true,
      mcpTool: true,
      http: { method: "GET" },
      publicAgent: { expose: true, readOnly: true, requiresAuth: true },
    });
  });

  it("does not relay a peer back out to another app", async () => {
    await expect(
      action.run({ ...input, source: "slides" }, { caller: "a2a" }),
    ).rejects.toMatchObject({ errorCode: "composer_source_wrong_app" });
    await expect(
      action.run({ ...input, source: "content" }, { caller: "a2a" }),
    ).rejects.toMatchObject({ errorCode: "composer_source_wrong_app" });
    expect(mocks.peer).not.toHaveBeenCalled();
  });

  it("requires identity before any source read", async () => {
    mocks.user.mockReturnValue(undefined);
    await expect(action.run(input)).rejects.toMatchObject({
      errorCode: "unauthorized",
    });
    expect(mocks.snapshot).not.toHaveBeenCalled();
    expect(mocks.peer).not.toHaveBeenCalled();
  });

  it("resolves connected integration selections into invocation intents", async () => {
    mocks.integrationIntent.mockResolvedValue({
      id: "github",
      title: "GitHub",
      context: "Use the connected GitHub tools when relevant.",
    });
    const result = await action.run(
      { source: "integration", operation: "read", id: "github", page: 1 },
      { orgId: "org-one" },
    );

    expect(mocks.integrationIntent).toHaveBeenCalledWith("design", "github", {
      userEmail: "member@example.com",
      orgId: "org-one",
    });
    expect(result).toEqual({
      id: "github",
      title: "GitHub",
      context: "Use the connected GitHub tools when relevant.",
    });
  });

  it("rejects a connection revoked after the capability list was loaded", async () => {
    mocks.integrationIntent.mockResolvedValue(null);
    await expect(
      action.run({
        source: "integration",
        operation: "read",
        id: "github",
        page: 1,
      }),
    ).rejects.toMatchObject({
      statusCode: 403,
      errorCode: "agentkit_integration_unavailable",
    });
  });

  it("lists compact scoped metadata with search and pagination", async () => {
    mocks.list.mockResolvedValue({
      designs: [{ id: "d1", title: "Example" }],
      hasMore: true,
    });
    expect(
      await action.run({
        ...input,
        operation: "list",
        search: "example",
        page: 2,
      }),
    ).toEqual({ items: [{ id: "d1", title: "Example" }], hasMore: true });
    expect(mocks.list).toHaveBeenCalledWith(
      {
        compact: "true",
        includePreview: "false",
        page: 2,
        pageSize: 30,
        search: "example",
      },
      undefined,
    );
  });

  it("uses the access-checked live snapshot and bounds excerpts", async () => {
    mocks.snapshot.mockResolvedValue({
      title: "Example",
      updatedAt: "2026-09-25",
      files: Array.from({ length: 4 }, (_, i) => ({
        id: `f${i}`,
        filename: `screen-${i}.html`,
        content: "x".repeat(5000),
      })),
      totalFileCount: 5,
    });
    const result = await action.run(input);
    expect(mocks.snapshot).toHaveBeenCalledWith(
      { designId: "design-example" },
      undefined,
    );
    expect("context" in result && result.context).toContain("3 of 5");
    expect("context" in result && result.context.length).toBeLessThan(20000);
    expect("context" in result && result.context).toContain('"partial":true');
  });

  it("propagates unreadable sources instead of synthesizing empty context", async () => {
    mocks.snapshot.mockRejectedValue(new Error("Design not found"));
    await expect(action.run(input)).rejects.toThrow("Design not found");
  });

  it("forwards Slides to the authenticated peer reader", async () => {
    mocks.peer.mockResolvedValue({
      id: "deck-example",
      title: "Deck",
      context: "Layout",
    });
    const args = { ...input, source: "slides", id: "deck-example" } as const;
    await action.run(args);
    expect(mocks.peer).toHaveBeenCalledWith(args, "design");
    expect(mocks.snapshot).not.toHaveBeenCalled();
  });

  it("forwards Content pages to the authenticated peer reader", async () => {
    mocks.peer.mockResolvedValue({
      id: "page-example",
      title: "Launch brief",
      url: "https://content.example.com/page",
      context: "Brief",
    });
    const args = { ...input, source: "content", id: "page-example" } as const;
    await expect(action.run(args)).resolves.toMatchObject({
      id: "page-example",
    });
    expect(mocks.peer).toHaveBeenCalledWith(args, "design");
    expect(mocks.snapshot).not.toHaveBeenCalled();
  });

  it("browses Figma frames, not all file nodes, and paginates", async () => {
    mocks.figma.mockResolvedValue({
      mode: "overview",
      pages: [
        {
          name: "Page",
          frames: [
            { id: "text", name: "Text", type: "TEXT" },
            ...Array.from({ length: 52 }, (_, i) => ({
              id: `1:${i}`,
              name: `Frame ${i}`,
              type: "FRAME",
            })),
          ],
        },
      ],
    });
    const result = await action.run({
      source: "figma",
      operation: "list",
      figmaUrl: "https://www.figma.com/design/exampleFile/App",
      page: 2,
    });
    expect("items" in result && result.items).toHaveLength(2);
    expect("hasMore" in result && result.hasMore).toBe(false);
    expect(mocks.figma.mock.calls[0][0]).not.toHaveProperty("figmaUrl");
  });

  it.each(["FRAME", "COMPONENT", "COMPONENT_SET"])(
    "resolves a linked deeply nested %s without a full file overview",
    async (type) => {
      mocks.figma.mockResolvedValue({
        mode: "node",
        nodeId: "99:101",
        summary: { name: "Nested frame", type },
      });
      const result = await action.run({
        source: "figma",
        operation: "list",
        figmaUrl: "https://www.figma.com/design/exampleFile/App?node-id=99-101",
        page: 1,
      });
      expect(result).toMatchObject({
        items: [{ id: "99:101", title: "Nested frame" }],
        hasMore: false,
      });
      expect(mocks.figma).toHaveBeenCalledOnce();
      expect(mocks.figma).toHaveBeenCalledWith(
        expect.objectContaining({
          fileKey: "exampleFile",
          nodeId: "99:101",
          includeScreenshot: false,
          depth: 3,
          maxNodes: 60,
        }),
        undefined,
      );
    },
  );

  it("rejects a linked non-frame with a typed actionable failure", async () => {
    mocks.figma.mockResolvedValue({
      mode: "node",
      nodeId: "1:4",
      summary: { name: "Text", type: "TEXT" },
    });
    await expect(
      action.run({
        source: "figma",
        operation: "list",
        figmaUrl: "https://www.figma.com/design/exampleFile/App?node-id=1-4",
        page: 1,
      }),
    ).rejects.toMatchObject({
      errorCode: "composer_figma_not_frame",
      message: expect.stringContaining("Use a file link"),
    });
  });

  it("reads the selected frame without importing screens or systems", async () => {
    mocks.figma.mockResolvedValue({
      mode: "node",
      nodeId: "1:2",
      summary: { name: "Frame", children: [] },
      truncated: true,
      screenshotUrl: "https://example.com/preview.png",
    });
    const result = await action.run({
      source: "figma",
      operation: "read",
      figmaUrl: "https://www.figma.com/design/exampleFile/App",
      nodeId: "1:2",
      page: 1,
    });
    expect(result).toMatchObject({
      id: "1:2",
      title: "Frame",
      context: expect.stringContaining("partial"),
    });
    expect(mocks.figma).toHaveBeenCalledWith(
      expect.objectContaining({
        nodeId: "1:2",
        maxNodes: 60,
        includeScreenshot: true,
      }),
      undefined,
    );
  });

  it("requires a selected frame and a valid Figma URL", async () => {
    await expect(
      action.run({
        source: "figma",
        operation: "read",
        figmaUrl: "https://example.com",
        page: 1,
      }),
    ).rejects.toMatchObject({ errorCode: "figma_url_invalid" });
    mocks.figma.mockResolvedValue({ mode: "overview", pages: [] });
    await expect(
      action.run({
        source: "figma",
        operation: "read",
        figmaUrl: "https://www.figma.com/design/exampleFile/App",
        page: 1,
      }),
    ).rejects.toMatchObject({ errorCode: "composer_reference_required" });
  });

  it("reads a page whose frames a large file did not list", async () => {
    mocks.user.mockReturnValue("designer@example.com");
    mocks.figma.mockResolvedValue({
      mode: "overview",
      pages: [{ id: "12:3", name: "Launch", type: "CANVAS", frames: null }],
    });
    const result = await action.run({
      source: "figma",
      operation: "read",
      id: "12:3",
      figmaUrl: "https://www.figma.com/design/exampleFile/App?node-id=12-3",
      page: 1,
    });
    expect(result).toMatchObject({ id: "12:3", title: "Launch" });
    expect("context" in result && result.context).toContain(
      "Layers: not listed for this large file",
    );
  });

  it("reads a page link as one reference the agent imports by its URL", async () => {
    mocks.user.mockReturnValue("designer@example.com");
    mocks.figma.mockResolvedValue({
      mode: "overview",
      pages: [
        {
          id: "12:3",
          name: "Launch",
          type: "CANVAS",
          frames: [
            { id: "12:4", name: "OG image", type: "FRAME", childCount: 3 },
            { id: "12:5", name: "Promo", type: "FRAME", childCount: 5 },
          ],
        },
      ],
    });
    const result = await action.run({
      source: "figma",
      operation: "read",
      id: "12:3",
      figmaUrl: "https://www.figma.com/design/exampleFile/App?node-id=12-3",
      page: 1,
    });
    expect(result).toMatchObject({
      id: "12:3",
      title: "Launch",
      url: "https://www.figma.com/design/exampleFile?node-id=12%3A3",
    });
    expect("context" in result && result.context).toContain(
      "call import-figma-frame with figmaUrl https://www.figma.com/design/exampleFile?node-id=12%3A3",
    );
    expect("context" in result && result.context).toContain(
      "Layers: OG image, Promo",
    );
  });
});
