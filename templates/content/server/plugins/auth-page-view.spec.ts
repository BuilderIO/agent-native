import { H3 } from "h3";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/server", async (importOriginal) => {
  const server =
    await importOriginal<typeof import("@agent-native/core/server")>();
  return {
    ...server,
    createAuthPlugin: (
      options: Parameters<typeof server.createAuthPlugin>[0],
    ) => server.createAuthPlugin({ ...options, getSession: async () => null }),
  };
});

import authPlugin from "./auth.js";

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("AUTH_DISABLED", "");
  vi.stubEnv("ACCESS_TOKEN", "");
  vi.stubEnv("APP_BASE_PATH", "");
  vi.stubEnv("VITE_APP_BASE_PATH", "");
});

afterEach(() => vi.unstubAllEnvs());

it("serves the page view to a signed-out reader, and nothing private", async () => {
  const app = new H3();
  await authPlugin({ h3: app, hooks: { hook: vi.fn() } });
  app.all("/**", () => ({ reached: true }));
  const status = async (path: string, accept: string) =>
    (
      await app.request(
        new Request(`http://localhost${path}`, { headers: { accept } }),
      )
    ).status;

  expect(await status("/api/documents", "application/json")).toBe(401);
  expect(await status("/viewer", "application/json")).toBe(401);
  for (const path of ["/view/page", "/view/page/", "/view/page?id=page-1"]) {
    expect(await status(path, "text/html")).toBe(200);
    expect(await status(path, "application/json")).toBe(200);
  }
});
