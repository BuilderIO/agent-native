import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  use: vi.fn(),
  resolveAccess: vi.fn(),
  assertAccess: vi.fn(),
  seenSeeders: [] as unknown[],
  getCollabState: vi.fn(),
  postCollabUpdate: vi.fn(async () => ({ ok: true })),
}));

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getMethod: (event: { method: string }) => event.method,
  setResponseStatus: (event: { status?: number }, status: number) => {
    event.status = status;
  },
}));
vi.mock("../collab/payload.js", () => ({
  DEFAULT_COLLAB_MAX_PAYLOAD_BYTES: 1_000_000,
  readCollabBody: vi.fn(async () => ({})),
}));
vi.mock("../collab/routes.js", () => ({
  getCollabState: mocks.getCollabState,
  postCollabUpdate: mocks.postCollabUpdate,
  postCollabText: vi.fn(),
  postCollabSearchReplace: vi.fn(),
}));
vi.mock("./auth.js", () => ({
  getSession: vi.fn(async () => ({ email: "editor@example.com" })),
}));
vi.mock("../sharing/access.js", () => ({
  resolveAccess: mocks.resolveAccess,
  assertAccess: mocks.assertAccess,
}));
vi.mock("../collab/emitter.js", () => ({
  getCollabEmitter: () => ({ on: vi.fn() }),
}));
vi.mock("../org/context.js", () => ({
  getOrgContext: vi.fn(async () => null),
}));
vi.mock("./framework-request-handler.js", () => ({
  awaitBootstrap: vi.fn(async () => {}),
  getH3App: () => ({ use: mocks.use }),
}));
vi.mock("./core-routes-plugin.js", () => ({
  FRAMEWORK_ROUTE_PREFIX: "/_agent-native",
}));
vi.mock("./poll.js", () => ({ recordChange: vi.fn() }));
vi.mock("./request-context.js", () => ({
  runWithRequestContext: (_context: unknown, callback: () => unknown) =>
    callback(),
}));

import { createCollabPlugin } from "./collab-plugin.js";

type Seeder = (docId: string) => Promise<boolean>;

async function mount(
  seedUnwritten: Seeder,
): Promise<(method: string, path: string) => Promise<void>> {
  mocks.use.mockReset();
  await createCollabPlugin({
    autoSeed: false,
    access: { mode: "resource", resourceType: "document" },
    seedUnwritten,
  })({});
  const handler = mocks.use.mock.calls.at(-1)?.[1] as (
    event: unknown,
  ) => Promise<unknown>;
  return async (method, path) => {
    await handler({
      method,
      url: new URL(`http://localhost/${path}`),
      headers: new Headers(),
      context: {},
    });
  };
}

function lastSeeder(): Seeder {
  const seeder = mocks.seenSeeders.at(-1);
  if (typeof seeder !== "function") {
    throw new Error("the state read was offered no seeder");
  }
  return seeder as Seeder;
}

beforeEach(() => {
  mocks.seenSeeders.length = 0;
  mocks.getCollabState.mockReset().mockImplementation(async (event) => {
    mocks.seenSeeders.push(event.context._collabSeedUnwritten);
    return { state: "" };
  });
  mocks.resolveAccess.mockReset().mockResolvedValue({
    role: "editor",
    resource: { ownerEmail: "editor@example.com" },
  });
  mocks.assertAccess.mockReset().mockResolvedValue({
    role: "editor",
    resource: { ownerEmail: "editor@example.com" },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("collab seeding of docs nothing has written", () => {
  it("offers the seeder to an editor's state read", async () => {
    const seed = vi.fn(async () => true);
    const request = await mount(seed);

    await request("GET", "page-1/state");

    expect(await lastSeeder()("page-1")).toBe(true);
    expect(seed).toHaveBeenCalledWith("page-1");
  });

  it.each(["viewer", "commenter"])(
    "keeps the seeder from a %s's state read",
    async (role) => {
      mocks.resolveAccess.mockResolvedValue({ role, resource: {} });
      const request = await mount(vi.fn(async () => true));

      await request("GET", "page-1/state");

      expect(mocks.seenSeeders).toEqual([undefined]);
    },
  );

  it("runs one seed for reads of the same doc that arrive together", async () => {
    const pending: Array<(seeded: boolean) => void> = [];
    const seed = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          pending.push(resolve);
        }),
    );
    const request = await mount(seed);
    await request("GET", "page-1/state");
    const seeder = lastSeeder();

    const first = seeder("page-1");
    const second = seeder("page-1");
    await vi.waitFor(() => expect(seed).toHaveBeenCalledTimes(1));
    pending[0]?.(true);
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(seed).toHaveBeenCalledTimes(1);

    const later = seeder("page-1");
    await vi.waitFor(() => expect(seed).toHaveBeenCalledTimes(2));
    pending[1]?.(false);
    expect(await later).toBe(false);
  });

  it("logs a failed seed and lets the read answer without it", async () => {
    const failure = new Error("seed task failed");
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const request = await mount(vi.fn(async () => Promise.reject(failure)));
    await request("GET", "page-1/state");

    expect(await lastSeeder()("page-1")).toBe(false);
    expect(logged).toHaveBeenCalledWith(
      "[collab] seeding unwritten doc page-1 failed",
      failure,
    );
  });
});
