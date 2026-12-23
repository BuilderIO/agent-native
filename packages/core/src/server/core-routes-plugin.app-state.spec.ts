import { H3 } from "h3";
import { describe, expect, it, vi } from "vitest";

vi.mock("../application-state/handlers.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../application-state/handlers.js")>();
  const seen = (event: { context?: Record<string, unknown> }) => ({
    readFilter:
      typeof event.context?.[actual.APP_STATE_READ_FILTER_CONTEXT_KEY] ===
      "function",
    anonymousOwner:
      typeof event.context?.[actual.APP_STATE_ANONYMOUS_OWNER_CONTEXT_KEY] ===
      "function",
  });
  return { ...actual, getStateMany: seen, getState: seen };
});

const { mountApplicationStateRoutes } = await import("./core-routes-plugin.js");

async function read(app: H3, path: string) {
  const response = await app.fetch(new Request(`http://example.test${path}`));
  return response.json();
}

describe("mountApplicationStateRoutes anonymous owner", () => {
  it("hands the app's anonymous owner to the handlers when given one", async () => {
    const app = new H3();
    mountApplicationStateRoutes({}, "/_agent-native", app as never, {
      anonymousOwner: () => "anon@example.test",
    });

    await expect(
      read(app, "/_agent-native/application-state?keys=navigation"),
    ).resolves.toEqual({ readFilter: false, anonymousOwner: true });
  });

  it("leaves the handlers without one by default", async () => {
    const app = new H3();
    mountApplicationStateRoutes({}, "/_agent-native", app as never);

    await expect(
      read(app, "/_agent-native/application-state?keys=navigation"),
    ).resolves.toEqual({ readFilter: false, anonymousOwner: false });
  });
});

it("mounts a read filter on both state routes only for the configured app", async () => {
  // The framework passes the suffix after the mounted prefix to each handler.
  const use = vi.fn();
  mountApplicationStateRoutes({}, "/_agent-native", { use } as never, {
    readFilter: () => false,
  });
  const mount = use.mock.calls.find(
    ([path]) => path === "/_agent-native/application-state",
  );
  const app = new H3();
  app.use(mount?.[1]);
  await expect(read(app, "/navigation")).resolves.toEqual({
    anonymousOwner: false,
    readFilter: true,
  });
  await expect(read(app, "/?keys=navigation")).resolves.toEqual({
    anonymousOwner: false,
    readFilter: true,
  });
});
