import { beforeEach, describe, expect, it, vi } from "vitest";

import { sessionResolutionFailure } from "../server/session-resolution-errors.js";

const mocks = vi.hoisted(() => ({
  createExtension: vi.fn(),
  ensureExtensionsTables: vi.fn(),
  getOrgContext: vi.fn(),
  getSession: vi.fn(),
  readBody: vi.fn(),
  setResponseHeader: vi.fn(),
}));

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getHeader: (event: { headers?: Record<string, string> }, name: string) =>
    event.headers?.[name.toLowerCase()],
  getMethod: (event: { method?: string }) => event.method ?? "GET",
  setResponseHeader: (...args: unknown[]) => mocks.setResponseHeader(...args),
  setResponseStatus: (event: { status: number }, status: number) => {
    event.status = status;
  },
}));

vi.mock("../org/context.js", () => ({
  getOrgContext: (...args: unknown[]) => mocks.getOrgContext(...args),
}));

vi.mock("../server/auth.js", () => ({
  getSession: (...args: unknown[]) => mocks.getSession(...args),
}));

vi.mock("../server/h3-helpers.js", () => ({
  readBody: (...args: unknown[]) => mocks.readBody(...args),
}));

vi.mock("../server/request-context.js", () => ({
  getRequestOrgId: () => "org-1",
  getRequestRunContext: () => undefined,
  runWithRequestContext: (_context: unknown, run: () => Promise<unknown>) =>
    run(),
}));

vi.mock("./local.js", () => ({
  getLocalExtension: vi.fn(),
  isLocalExtensionRow: vi.fn(() => false),
  listLocalExtensions: vi.fn(async () => []),
}));

vi.mock("./store.js", () => ({
  createExtension: (...args: unknown[]) => mocks.createExtension(...args),
  deleteExtension: vi.fn(),
  ensureExtensionsTables: (...args: unknown[]) =>
    mocks.ensureExtensionsTables(...args),
  getExtension: vi.fn(),
  getExtensionHistoryVersion: vi.fn(),
  globalHideExtension: vi.fn(),
  globalUnhideExtension: vi.fn(),
  hideExtension: vi.fn(),
  listExtensionHistory: vi.fn(),
  listExtensions: vi.fn(async () => []),
  restoreExtensionHistoryVersion: vi.fn(),
  unhideExtension: vi.fn(),
  updateExtension: vi.fn(),
  updateExtensionContent: vi.fn(),
}));

import { getLocalExtension } from "./local.js";
import { createExtensionsHandler } from "./routes.js";

function createEvent(method = "POST") {
  return {
    method,
    url: new URL("http://app.test/"),
    status: 200,
  };
}

describe("createExtensionsHandler extension creation capability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      email: "owner@example.test",
      orgId: "org-1",
    });
    mocks.getOrgContext.mockResolvedValue({ orgId: "org-1" });
    mocks.readBody.mockResolvedValue({
      name: "One-off chart",
      content: "<div>Chart</div>",
    });
    mocks.createExtension.mockResolvedValue({ id: "extension-1" });
  });

  it("rejects authenticated collection creation by default", async () => {
    const event = createEvent();
    const handler = createExtensionsHandler();

    await expect(handler(event as never)).resolves.toEqual({
      error: "Extension creation is disabled for this app",
    });
    expect(event.status).toBe(403);
    expect(mocks.ensureExtensionsTables).not.toHaveBeenCalled();
    expect(mocks.readBody).not.toHaveBeenCalled();
    expect(mocks.createExtension).not.toHaveBeenCalled();
  });

  it.each([
    { code: "57014", status: 503 },
    { code: "42501", status: 500 },
  ])(
    "preserves org lookup failure $code before scoped work",
    async ({ code, status }) => {
      const cause = Object.assign(new Error("Fake membership lookup failure"), {
        code,
      });
      const error = sessionResolutionFailure(cause);
      mocks.getOrgContext.mockRejectedValue(error);
      const request = createEvent();
      await expect(
        createExtensionsHandler({ extensionTools: true })(request as never),
      ).rejects.toBe(error);
      expect(error).toMatchObject({ statusCode: status, cause });
      expect(mocks.readBody).not.toHaveBeenCalled();
      expect(mocks.createExtension).not.toHaveBeenCalled();
      expect(mocks.ensureExtensionsTables).not.toHaveBeenCalled();
    },
  );

  it("allows an opted-in app to create an extension", async () => {
    const event = createEvent();
    const handler = createExtensionsHandler({ extensionTools: true });

    await expect(handler(event as never)).resolves.toEqual({
      id: "extension-1",
    });
    expect(event.status).toBe(201);
    expect(mocks.ensureExtensionsTables).toHaveBeenCalledOnce();
    expect(mocks.createExtension).toHaveBeenCalledWith({
      name: "One-off chart",
      content: "<div>Chart</div>",
    });
  });

  it("continues to reject unauthenticated callers before capability checks", async () => {
    mocks.getSession.mockResolvedValue(null);
    const event = createEvent();
    const handler = createExtensionsHandler({ extensionTools: true });

    await expect(handler(event as never)).resolves.toEqual({
      error: "Authentication required",
    });
    expect(event.status).toBe(401);
    expect(mocks.createExtension).not.toHaveBeenCalled();
  });
});

describe("createExtensionsHandler iframe display sources", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { resetAppConfigForTests } = await import("../app-config/index.js");
    resetAppConfigForTests();
    mocks.getSession.mockResolvedValue({
      email: "viewer@example.test",
      orgId: "org-1",
    });
    mocks.getOrgContext.mockResolvedValue({ orgId: "org-1" });
  });

  function displaySourcesEvent() {
    return {
      method: "GET",
      url: new URL("http://app.test/iframe/display-sources"),
      status: 200,
    };
  }

  it("serves the configured img-src and media-src for client-rendered frames", async () => {
    const { defineAppConfig } = await import("../app-config/index.js");
    defineAppConfig({
      extensions: {
        iframeImageSources: ["'self'", "https:"],
        iframeMediaSources: ["'self'", "blob:"],
      },
    });

    const event = displaySourcesEvent();
    await expect(createExtensionsHandler()(event as never)).resolves.toEqual({
      imageSources: ["'self'", "https:"],
      mediaSources: ["'self'", "blob:"],
    });
    expect(event.status).toBe(200);
  });

  it("answers display sources without setting up the extension tables", async () => {
    const event = displaySourcesEvent();
    await expect(createExtensionsHandler()(event as never)).resolves.toEqual({
      imageSources: expect.any(Array),
      mediaSources: expect.any(Array),
    });
    expect(event.status).toBe(200);
    expect(mocks.ensureExtensionsTables).not.toHaveBeenCalled();
  });

  it("requires a session like every other extension route", async () => {
    mocks.getSession.mockResolvedValue(null);
    const event = displaySourcesEvent();

    await expect(createExtensionsHandler()(event as never)).resolves.toEqual({
      error: "Authentication required",
    });
    expect(event.status).toBe(401);
  });
});

describe("createExtensionsHandler proxy response size", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      email: "viewer@example.test",
      orgId: "org-1",
    });
    mocks.getOrgContext.mockResolvedValue({ orgId: "org-1" });
    mocks.readBody.mockResolvedValue({
      url: "https://93.184.216.34/api",
      method: "GET",
    });
  });

  it("returns an explicit gateway error for a truncated upstream body", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("partial body", {
        status: 200,
        headers: { "content-length": "2000000" },
      }),
    );
    const event = {
      method: "POST",
      url: new URL("http://app.test/proxy"),
      status: 200,
    };

    await expect(
      createExtensionsHandler()(event as never),
    ).resolves.toMatchObject({
      error: expect.stringContaining("response too large"),
    });
    expect(event.status).toBe(502);
    expect(fetchSpy).toHaveBeenCalledOnce();
  });
});

describe("createExtensionsHandler proxy with saved keys", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getOrgContext.mockResolvedValue({ orgId: "org-1" });
  });

  it("refuses the shared AUTH_DISABLED identity before resolving a saved key", async () => {
    mocks.getSession.mockResolvedValue({ email: "dev@local.test" });
    mocks.readBody.mockResolvedValue({
      url: "https://93.184.216.34/api",
      method: "POST",
      headers: { Authorization: "Bearer ${keys.API_TOKEN}" },
    });
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const event = {
      method: "POST",
      url: new URL("http://app.test/proxy"),
      status: 200,
    };

    await expect(
      createExtensionsHandler()(event as never),
    ).resolves.toMatchObject({ errorCode: "privileged_operation_refused" });
    expect(event.status).toBe(403);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("createExtensionsHandler render route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      email: "member@example.test",
      orgId: "org-1",
    });
    mocks.getOrgContext.mockResolvedValue({ orgId: "org-1" });
    vi.mocked(getLocalExtension).mockResolvedValue({
      id: "local-chart",
      name: "Local chart",
      content: "<div>Chart</div>",
      ownerEmail: "owner@example.test",
      source: { permissions: [] },
    } as never);
  });

  function renderEvent(fetchDest?: string) {
    return {
      method: "GET",
      url: new URL("http://app.test/local-chart/render"),
      headers: fetchDest ? { "sec-fetch-dest": fetchDest } : {},
      status: 200,
    };
  }

  function responseCsp(): string | undefined {
    const call = mocks.setResponseHeader.mock.calls.find(
      ([, name]) => name === "Content-Security-Policy",
    );
    return call?.[2] as string | undefined;
  }

  it("serves the frame document under a header sandbox without same-origin", async () => {
    const event = renderEvent("iframe");
    const html = await createExtensionsHandler()(event as never);

    expect(event.status).toBe(200);
    expect(html).toContain("<div>Chart</div>");
    const csp = responseCsp();
    expect(csp).toMatch(
      /(?:^|;\s*)sandbox allow-scripts allow-forms allow-downloads;/,
    );
    expect(csp).not.toContain("allow-same-origin");
  });

  it("refuses a top-level document load", async () => {
    const event = renderEvent("document");
    const result = await createExtensionsHandler()(event as never);

    expect(event.status).toBe(403);
    expect(result).toEqual({ error: expect.any(String) });
    expect(getLocalExtension).not.toHaveBeenCalled();
    expect(responseCsp()).toBeUndefined();
  });
});
