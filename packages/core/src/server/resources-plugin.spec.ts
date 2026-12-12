import { mockEvent, type H3Event } from "h3";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createResourcesPlugin } from "./resources-plugin.js";

type Mounted = (event: H3Event) => unknown;

const mounted = vi.hoisted(() => ({
  routes: new Map<string, Mounted>(),
}));

vi.mock("./framework-request-handler.js", () => ({
  getH3App: () => ({
    use: (path: string, handler: Mounted) => {
      mounted.routes.set(path, handler);
    },
  }),
  markDefaultPluginProvided: vi.fn(),
}));

const handlers = vi.hoisted(() => ({
  handleSkillImport: vi.fn(async () => "skill-import"),
  handleGetResource: vi.fn(async () => "get-resource"),
}));

vi.mock("../resources/skill-import-handler.js", () => ({
  handleSkillImport: handlers.handleSkillImport,
}));

vi.mock("../resources/handlers.js", () => ({
  handleListResources: vi.fn(),
  handleGetResourceTree: vi.fn(),
  handleGetEffectiveResourceContext: vi.fn(),
  handleGetResource: handlers.handleGetResource,
  handleCreateResource: vi.fn(),
  handleUpdateResource: vi.fn(),
  handleDeleteResource: vi.fn(),
  handleUploadResource: vi.fn(),
  handleExportResourcePack: vi.fn(),
  handleImportResourcePack: vi.fn(),
}));

function route(path: string): Mounted {
  const handler = mounted.routes.get(path);
  if (!handler) throw new Error(`Nothing is mounted at ${path}`);
  return handler;
}

async function send(path: string, method: string, at: string) {
  const event = mockEvent(`http://localhost${at}`, { method });
  const body = await route(path)(event);
  return { status: event.res.status ?? 200, body };
}

describe("createResourcesPlugin", () => {
  beforeEach(async () => {
    mounted.routes.clear();
    handlers.handleSkillImport.mockClear();
    handlers.handleGetResource.mockClear();
    await createResourcesPlugin()({});
  });

  it("sends a POST to the skill import route to its handler", async () => {
    expect(
      await send("/_agent-native/resources/skills-import", "POST", "/"),
    ).toEqual({ status: 200, body: "skill-import" });
    expect(handlers.handleSkillImport).toHaveBeenCalledTimes(1);
  });

  it("refuses any other method on the skill import route", async () => {
    expect(
      await send("/_agent-native/resources/skills-import", "GET", "/"),
    ).toEqual({ status: 405, body: { error: "Method not allowed" } });
    expect(handlers.handleSkillImport).not.toHaveBeenCalled();
  });

  it("leaves the skill import path to its own route, not a resource id", async () => {
    expect(
      await send("/_agent-native/resources", "GET", "/skills-import"),
    ).toEqual({ status: 200, body: undefined });
    expect(handlers.handleGetResource).not.toHaveBeenCalled();
    expect(await send("/_agent-native/resources", "GET", "/abc123")).toEqual({
      status: 200,
      body: "get-resource",
    });
  });
});
