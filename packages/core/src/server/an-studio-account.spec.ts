import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  provision: vi.fn(),
  readSecret: vi.fn(),
  writeSecret: vi.fn(),
  execute: vi.fn(),
  putSetting: vi.fn(),
  getSetting: vi.fn(),
  deleteSetting: vi.fn(),
  session: vi.fn(),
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
  deleteAppSecret: vi.fn(),
}));
vi.mock("../settings/store.js", () => ({
  getSetting: mocks.getSetting,
  putSetting: mocks.putSetting,
  deleteSetting: mocks.deleteSetting,
}));
vi.mock("./builder-oauth.js", () => ({
  BUILDER_CONTENT_WRITE_SCOPE: "builder:content:write",
  getBuilderOAuthSession: mocks.session,
}));
vi.mock("./builder-browser.js", () => ({
  BuilderAccountProvisioningError: class extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  },
  provisionBuilderAccount: mocks.provision,
  removeBuilderSpaceMember: vi.fn(),
}));

import { deleteAppSecret } from "../secrets/storage.js";
import {
  AnStudioAccountError,
  anStudioLinkPendingKey,
  fetchWithAnStudioKey,
  getAnStudioKey,
  linkAnStudioKey,
  removeAnStudioMember,
} from "./an-studio-account.js";
import {
  BuilderAccountProvisioningError,
  removeBuilderSpaceMember,
} from "./builder-browser.js";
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

describe("fetchWithAnStudioKey", () => {
  beforeEach(() => {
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
  });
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

describe("Studio link", () => {
  beforeEach(() => {
    mocks.execute.mockReset().mockImplementation(async ({ sql }) => ({
      rows: sql.includes('FROM "user"')
        ? [{ id: "an_owner", name: "Owner" }]
        : sql.includes("FROM org_members")
          ? [{ "?column?": 1 }]
          : [],
    }));
    mocks.readSecret.mockReset().mockResolvedValue(null);
    mocks.putSetting.mockReset();
    mocks.getSetting.mockReset().mockResolvedValue(null);
    mocks.deleteSetting.mockReset();
    mocks.session.mockReset().mockResolvedValue(null);
    mocks.provision.mockReset();
  });

  it("refuses to link someone removed since they last joined", async () => {
    mocks.getSetting.mockResolvedValue({ at: 500 });
    mocks.execute.mockImplementation(async ({ sql }) => ({
      rows: sql.includes('FROM "user"')
        ? [{ id: "an_owner", name: "Owner" }]
        : [],
    }));
    await expect(linkAnStudioKey(owner, "fake-token")).rejects.toMatchObject({
      code: "not_a_member",
    });
    expect(mocks.getSetting).toHaveBeenCalledWith(
      "an-studio-removed:org1:owner@example.com",
      { bypassCache: true },
    );
    expect(mocks.execute).toHaveBeenCalledWith(
      expect.objectContaining({ args: ["org1", "owner@example.com", 500] }),
    );
    expect(mocks.provision).not.toHaveBeenCalled();
  });

  it("links an existing Builder account from the saved connection", async () => {
    mocks.provision
      .mockRejectedValueOnce(
        new (BuilderAccountProvisioningError as unknown as new (
          code: string,
        ) => Error)("account_exists"),
      )
      .mockResolvedValueOnce({
        publicKey: "space-1",
        userId: "b1",
        privateKey: "pk",
      });
    mocks.session.mockResolvedValue({
      accessToken: "tok",
      scopes: ["builder:projects:write", "builder:content:write"],
      scope: "builder:projects:write",
    });
    await expect(getAnStudioKey(owner)).resolves.toEqual({
      key: { privateKey: "pk", builderUserId: "b1", spaceId: "space-1" },
      anUserId: "an_owner",
    });
    expect(mocks.session).toHaveBeenCalledWith(
      "owner@example.com",
      "org1",
      "builder:projects:write",
    );
    expect(mocks.provision).toHaveBeenLastCalledWith(
      expect.objectContaining({
        studio: expect.objectContaining({ builderAccessToken: "tok" }),
      }),
    );
    expect(mocks.deleteSetting).toHaveBeenCalledWith(
      "an-studio-link:owner@example.com",
    );
  });

  it.each([
    ["no saved connection", null],
    [
      "a saved connection without content write",
      { accessToken: "tok", scopes: ["builder:projects:write"] },
    ],
  ])("keeps the connect card when there is %s", async (_case, session) => {
    mocks.provision.mockRejectedValue(
      new (BuilderAccountProvisioningError as unknown as new (
        code: string,
      ) => Error)("account_exists"),
    );
    mocks.session.mockResolvedValue(session);
    await expect(getAnStudioKey(owner)).rejects.toMatchObject({
      code: "account_exists",
    });
    expect(mocks.provision).toHaveBeenCalledTimes(1);
    expect(mocks.deleteSetting).not.toHaveBeenCalled();
  });

  it("keeps the connect card when the saved connection cannot be read", async () => {
    mocks.provision.mockRejectedValue(
      new (BuilderAccountProvisioningError as unknown as new (
        code: string,
      ) => Error)("account_exists"),
    );
    mocks.session.mockRejectedValue(new Error("builder sign-in unavailable"));
    await expect(getAnStudioKey(owner)).rejects.toMatchObject({
      code: "account_exists",
    });
    expect(mocks.deleteSetting).not.toHaveBeenCalled();
  });

  it("marks an existing Builder account so the next connect links it", async () => {
    mocks.provision.mockRejectedValue(
      new (BuilderAccountProvisioningError as unknown as new (
        code: string,
      ) => Error)("account_exists"),
    );
    await expect(getAnStudioKey(owner)).rejects.toMatchObject({
      code: "account_exists",
    });
    expect(mocks.putSetting).toHaveBeenCalledWith(
      "an-studio-link:owner@example.com",
      expect.anything(),
    );
  });

  it.each([
    ["email_mismatch", "wrong_builder_account"],
    ["account_linked", "account_linked"],
    ["insufficient_scope", "missing_builder_access"],
  ])("reports a %s link refusal as %s", async (builderCode, code) => {
    mocks.provision.mockRejectedValue(
      new (BuilderAccountProvisioningError as unknown as new (
        code: string,
      ) => Error)(builderCode),
    );
    const error = await linkAnStudioKey(owner, "fake-token").catch((e) => e);
    expect(error).toBeInstanceOf(AnStudioAccountError);
    expect(error.code).toBe(code);
    expect(mocks.provision).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "owner@example.com",
        studio: expect.objectContaining({ builderAccessToken: "fake-token" }),
      }),
    );
  });
});

describe("removeAnStudioMember", () => {
  const gone = { email: " Gone@Example.com ", orgId: "org1" };
  const builderError = (code: string) =>
    new (BuilderAccountProvisioningError as unknown as new (
      code: string,
    ) => Error)(code);

  beforeEach(() => {
    mocks.execute.mockReset().mockImplementation(async ({ sql }) => ({
      rows: sql.includes('FROM "user"')
        ? [{ id: "an_gone", name: "Gone" }]
        : sql.includes("FROM an_studio_spaces")
          ? [{ space_id: "space-1" }]
          : [],
    }));
    vi.mocked(removeBuilderSpaceMember).mockReset();
    vi.mocked(deleteAppSecret).mockReset();
  });

  it("removes the member by AN user id under the key lock and drops their key", async () => {
    await removeAnStudioMember(gone);
    expect(mocks.execute).toHaveBeenCalledWith(
      expect.objectContaining({ args: ["an-studio-key:gone@example.com"] }),
    );
    expect(mocks.putSetting).toHaveBeenCalledWith(
      "an-studio-removed:org1:gone@example.com",
      { at: expect.any(Number) },
    );
    expect(removeBuilderSpaceMember).toHaveBeenCalledWith({
      email: "gone@example.com",
      spaceId: "space-1",
      agentNativeUserId: "an_gone",
    });
    expect(deleteAppSecret).toHaveBeenCalledWith({
      key: expect.stringContaining("space-1"),
      scope: "user",
      scopeId: "gone@example.com",
    });
  });

  it("omits the AN user id when there is no AN user", async () => {
    mocks.execute.mockImplementation(async ({ sql }) => ({
      rows: sql.includes("FROM an_studio_spaces")
        ? [{ space_id: "space-1" }]
        : [],
    }));
    await removeAnStudioMember(gone);
    expect(removeBuilderSpaceMember).toHaveBeenCalledWith(
      expect.objectContaining({ agentNativeUserId: undefined }),
    );
  });

  it.each(["member_not_found", "owner_cannot_be_removed"])(
    "still drops the key when Builder says %s",
    async (code) => {
      vi.mocked(removeBuilderSpaceMember).mockRejectedValue(builderError(code));
      await removeAnStudioMember(gone);
      expect(deleteAppSecret).toHaveBeenCalled();
    },
  );

  it("keeps the key and fails when Builder removal fails otherwise", async () => {
    vi.mocked(removeBuilderSpaceMember).mockRejectedValue(
      builderError("setup_failed"),
    );
    await expect(removeAnStudioMember(gone)).rejects.toMatchObject({
      code: "setup_failed",
    });
    expect(deleteAppSecret).not.toHaveBeenCalled();
  });
});
