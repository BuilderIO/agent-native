import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  provision: vi.fn(),
  readSecret: vi.fn(),
  writeSecret: vi.fn(),
  execute: vi.fn(),
  removeMember: vi.fn(),
  deleteSecret: vi.fn(),
}));

vi.mock("../db/store-registry.js", () => ({
  defineStore: () => ({ ready: async () => {} }),
}));
vi.mock("../db/ddl-guard.js", () => ({ ensureTableExists: vi.fn() }));
vi.mock("../db/client.js", () => {
  const db = {
    execute: mocks.execute,
    transaction: (fn: (tx: unknown) => unknown) => fn(db),
  };
  return {
    getDbExec: () => db,
    withDbExec: (_tx: unknown, fn: () => unknown) => fn(),
  };
});
vi.mock("../secrets/storage.js", () => ({
  readAppSecret: mocks.readSecret,
  readAppSecretUncached: mocks.readSecret,
  writeAppSecret: mocks.writeSecret,
  deleteAppSecret: mocks.deleteSecret,
}));
vi.mock("./builder-browser.js", () => ({
  BuilderAccountProvisioningError: class extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  },
  provisionBuilderAccount: mocks.provision,
  removeBuilderSpaceMember: mocks.removeMember,
}));

import {
  fetchWithAnStudioKey,
  getAnStudioKey,
  removeAnStudioMember,
} from "./an-studio-account.js";
import { BuilderAccountProvisioningError } from "./builder-browser.js";
import { runWithRequestContext } from "./request-context.js";

const owner = { email: "owner@example.com", orgId: "org1" };

function call(...responses: Response[]) {
  const fetchSpy = vi.fn();
  for (const response of responses) fetchSpy.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetchSpy);
  const anStudio = {
    owner,
    anUserId: "an_owner",
    key: { privateKey: "old-key", spaceId: "space-1", builderUserId: "b1" },
  };
  const result = runWithRequestContext({ anStudio }, () =>
    fetchWithAnStudioKey("https://builder.test/x", {
      headers: { Authorization: "Bearer old-key" },
    }),
  ) as Promise<Response>;
  return { result, fetchSpy, anStudio };
}

function setup() {
  mocks.execute.mockReset().mockImplementation(async ({ sql }) => ({
    rows: sql.includes('FROM "user"')
      ? [{ id: "an_owner", name: "Owner" }]
      : sql.includes("FROM an_studio_spaces")
        ? [{ space_id: "space-1" }]
        : [],
  }));
  mocks.readSecret.mockReset().mockResolvedValue({
    value: JSON.stringify({ privateKey: "old-key", builderUserId: "b1" }),
  });
  mocks.writeSecret.mockReset();
  mocks.provision.mockReset().mockResolvedValue({
    privateKey: "new-key",
    publicKey: "space-1",
    userId: "b1",
  });
}

describe("fetchWithAnStudioKey", () => {
  beforeEach(setup);
  afterEach(() => vi.unstubAllGlobals());

  it("gets a fresh key once when Builder says the key is inactive", async () => {
    const { result, fetchSpy, anStudio } = call(
      new Response("Invalid or inactive personal access token", {
        status: 401,
      }),
      new Response("ok"),
    );
    expect(await (await result).text()).toBe("ok");
    expect(mocks.provision).toHaveBeenCalledWith(
      expect.objectContaining({
        studio: {
          agentNativeUserId: "an_owner",
          agentNativeOrgId: "org1",
          spaceId: "space-1",
        },
      }),
    );
    const retry = fetchSpy.mock.calls[1]?.[1] as RequestInit;
    expect(new Headers(retry.headers).get("Authorization")).toBe(
      "Bearer new-key",
    );
    expect(anStudio.key.privateKey).toBe("new-key");
  });

  it("uses a key another request already replaced instead of asking again", async () => {
    mocks.readSecret.mockResolvedValue({
      value: JSON.stringify({ privateKey: "other-key", builderUserId: "b1" }),
    });
    const { result, fetchSpy } = call(
      new Response("Invalid or inactive personal access token", {
        status: 401,
      }),
      new Response("ok"),
    );
    await result;
    expect(mocks.provision).not.toHaveBeenCalled();
    const retry = fetchSpy.mock.calls[1]?.[1] as RequestInit;
    expect(new Headers(retry.headers).get("Authorization")).toBe(
      "Bearer other-key",
    );
  });

  it("returns any other 401 as is", async () => {
    const { result, fetchSpy } = call(
      new Response("Forbidden space", { status: 401 }),
    );
    expect((await result).status).toBe(401);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(mocks.provision).not.toHaveBeenCalled();
  });
});

describe("getAnStudioKey", () => {
  beforeEach(() => {
    setup();
    mocks.execute.mockImplementation(async ({ sql }) => ({
      rows: sql.includes('FROM "user"') ? [{ id: "an_owner", name: null }] : [],
    }));
  });

  it("creates the organization's space on first use and stores the key for the user", async () => {
    await expect(getAnStudioKey(owner)).resolves.toEqual({
      key: { privateKey: "new-key", builderUserId: "b1", spaceId: "space-1" },
      anUserId: "an_owner",
    });
    expect(mocks.provision).toHaveBeenCalledWith({
      email: "owner@example.com",
      studio: { agentNativeUserId: "an_owner", agentNativeOrgId: "org1" },
    });
    expect(mocks.execute).toHaveBeenCalledWith({
      sql: expect.stringContaining("INSERT INTO an_studio_spaces"),
      args: ["org1", "space-1", expect.any(Number)],
    });
    expect(mocks.writeSecret).toHaveBeenCalledWith(
      expect.objectContaining({
        key: expect.stringContaining("space-1"),
        scope: "user",
        scopeId: "owner@example.com",
      }),
    );
  });

  it("gives a user without an organization a space of their own", async () => {
    await getAnStudioKey({ email: "Solo@Example.com", orgId: null });
    expect(mocks.provision).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "solo@example.com",
        studio: {
          agentNativeUserId: "an_owner",
          agentNativeOrgId: "user:an_owner",
        },
      }),
    );
  });

  it.each([
    ["account_exists", "account_exists"],
    ["account_disabled", "account_unavailable"],
    ["builder_error", "setup_failed"],
  ])("reports Builder's %s as %s", async (builderCode, code) => {
    mocks.provision.mockRejectedValue(
      new BuilderAccountProvisioningError(builderCode as never),
    );
    await expect(getAnStudioKey(owner)).rejects.toMatchObject({ code });
    expect(mocks.writeSecret).not.toHaveBeenCalled();
  });

  it("refuses a key Builder issued for a different space", async () => {
    mocks.execute.mockImplementation(async ({ sql }) => ({
      rows: sql.includes('FROM "user"')
        ? [{ id: "an_owner", name: "Owner" }]
        : sql.includes("FROM an_studio_spaces")
          ? [{ space_id: "space-2" }]
          : [],
    }));
    mocks.readSecret.mockResolvedValue(null);
    await expect(getAnStudioKey(owner)).rejects.toMatchObject({
      code: "setup_failed",
    });
    expect(mocks.writeSecret).not.toHaveBeenCalled();
  });
});

describe("removeAnStudioMember", () => {
  beforeEach(() => {
    setup();
    mocks.removeMember.mockReset().mockResolvedValue(undefined);
    mocks.deleteSecret.mockReset();
  });

  it("takes the member out of the space and deletes their key", async () => {
    await removeAnStudioMember({ email: "Owner@Example.com", orgId: "org1" });
    expect(mocks.removeMember).toHaveBeenCalledWith({
      email: "owner@example.com",
      spaceId: "space-1",
    });
    expect(mocks.deleteSecret).toHaveBeenCalledWith(
      expect.objectContaining({ scope: "user", scopeId: "owner@example.com" }),
    );
  });

  it("still deletes the key when Builder no longer lists the member", async () => {
    mocks.removeMember.mockRejectedValue(
      new BuilderAccountProvisioningError("member_not_found" as never),
    );
    await removeAnStudioMember(owner);
    expect(mocks.deleteSecret).toHaveBeenCalled();
  });

  it("keeps the key when Builder fails to remove the member", async () => {
    mocks.removeMember.mockRejectedValue(new Error("down"));
    await expect(removeAnStudioMember(owner)).rejects.toThrow("down");
    expect(mocks.deleteSecret).not.toHaveBeenCalled();
  });
});
