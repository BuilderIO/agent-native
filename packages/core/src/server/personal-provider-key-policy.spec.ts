import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOrgSetting: vi.fn(),
  mutateOrgSetting: vi.fn(),
  execute: vi.fn(),
  resolveOrgIdForEmail: vi.fn(),
  getOrgContext: vi.fn(),
  request: {
    ctx: undefined as object | undefined,
    email: undefined as string | undefined,
    orgId: undefined as string | undefined,
  },
}));

vi.mock("../settings/org-settings.js", () => ({
  getOrgSetting: mocks.getOrgSetting,
  mutateOrgSetting: mocks.mutateOrgSetting,
}));
vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => ({ execute: mocks.execute }),
}));
vi.mock("../org/context.js", () => ({
  resolveOrgIdForEmail: mocks.resolveOrgIdForEmail,
  getOrgContext: mocks.getOrgContext,
}));
vi.mock("./request-context.js", () => ({
  getRequestContext: () => mocks.request.ctx,
  getRequestUserEmail: () => mocks.request.email,
  getRequestOrgId: () => mocks.request.orgId,
}));

import {
  OLLAMA_BASE_URL_ENV_VAR,
  OPENAI_BASE_URL_ENV_VAR,
} from "../agent/engine/provider-env-vars.js";
import {
  isPersonalProviderKeyUseRestricted,
  isPersonalProviderPolicyKey,
  personalProviderKeyWriteDenial,
  personalRunBuilderGatewayOrgId,
  personalRunProviderKeyOrgId,
  readOrgMemberRole,
  readStoredOrgMemberRole,
  readPersonalProviderKeyPolicy,
  resolvePersonalProviderKeySaveDenial,
  writePersonalProviderKeyPolicy,
} from "./personal-provider-key-policy.js";

function restricted(value: boolean) {
  mocks.getOrgSetting.mockImplementation(async (_orgId, key) =>
    key === "restrict-personal-provider-keys"
      ? { restricted: value, updatedAt: 5, updatedBy: "owner@example.com" }
      : null,
  );
}

function role(value: string | null) {
  mocks.execute.mockResolvedValue({ rows: value ? [{ role: value }] : [] });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.request.ctx = undefined;
  mocks.request.email = undefined;
  mocks.request.orgId = undefined;
  mocks.getOrgSetting.mockResolvedValue(null);
  mocks.resolveOrgIdForEmail.mockResolvedValue(null);
  role("member");
});

describe("isPersonalProviderPolicyKey", () => {
  it("covers model provider keys, their endpoints, and the Builder.io key pair only", () => {
    for (const key of [
      "ANTHROPIC_API_KEY",
      "OPENAI_API_KEY",
      "OPENAI_BASE_URL",
      "OLLAMA_BASE_URL",
      "GOOGLE_GENERATIVE_AI_API_KEY",
      "GEMINI_API_KEY",
      "OPENROUTER_API_KEY",
      "BUILDER_PRIVATE_KEY",
      "BUILDER_PUBLIC_KEY",
    ]) {
      expect(isPersonalProviderPolicyKey(key)).toBe(true);
    }
    for (const key of ["NOTION_TOKEN", "RESEND_API_KEY", "S3_BUCKET"]) {
      expect(isPersonalProviderPolicyKey(key)).toBe(false);
    }
  });
});

/** A personal automation run by member@example.com, whose org is org-a. */
function personalRun(userEmail = "member@example.com") {
  mocks.request.ctx = { providerKeyOrg: { orgId: "org-a", userEmail } };
  mocks.request.email = "member@example.com";
}

describe("personalRunProviderKeyOrgId", () => {
  it("names the creator's org for a model key in the creator's own personal run", () => {
    personalRun(" Member@Example.com ");
    mocks.request.email = " MEMBER@example.com";
    expect(personalRunProviderKeyOrgId("OPENAI_API_KEY")).toBe("org-a");
    expect(personalRunProviderKeyOrgId("ANTHROPIC_API_KEY")).toBe("org-a");
  });

  it("names no org outside the creator's own personal run", () => {
    expect(personalRunProviderKeyOrgId("OPENAI_API_KEY")).toBeUndefined();
    personalRun();
    mocks.request.email = undefined;
    expect(personalRunProviderKeyOrgId("OPENAI_API_KEY")).toBeUndefined();
    mocks.request.email = "someone@example.com";
    expect(personalRunProviderKeyOrgId("OPENAI_API_KEY")).toBeUndefined();
    mocks.request.email = "member@example.com";
    mocks.request.orgId = "org-b";
    expect(personalRunProviderKeyOrgId("OPENAI_API_KEY")).toBeUndefined();
  });

  it("names no org for keys outside the policy or for the Builder.io key pair", () => {
    personalRun();
    expect(personalRunProviderKeyOrgId("NOTION_TOKEN")).toBeUndefined();
    expect(personalRunProviderKeyOrgId("BUILDER_PRIVATE_KEY")).toBeUndefined();
    expect(personalRunProviderKeyOrgId("BUILDER_PUBLIC_KEY")).toBeUndefined();
  });

  it("names the org for an endpoint only when the key sent with it is that org's", () => {
    personalRun();
    for (const key of [OPENAI_BASE_URL_ENV_VAR, OLLAMA_BASE_URL_ENV_VAR]) {
      expect(personalRunProviderKeyOrgId(key)).toBeUndefined();
      expect(
        personalRunProviderKeyOrgId(key, {
          scope: "user",
          scopeId: "member@example.com",
        }),
      ).toBeUndefined();
      expect(
        personalRunProviderKeyOrgId(key, { scope: "org", scopeId: "org-b" }),
      ).toBeUndefined();
      expect(
        personalRunProviderKeyOrgId(key, { scope: "user", scopeId: "org-a" }),
      ).toBeUndefined();
      expect(
        personalRunProviderKeyOrgId(key, { scope: "org", scopeId: "org-a" }),
      ).toBe("org-a");
      expect(
        personalRunProviderKeyOrgId(key, {
          scope: "workspace",
          scopeId: "org-a",
        }),
      ).toBe("org-a");
    }
  });
});

describe("personalRunBuilderGatewayOrgId", () => {
  it("names the creator's org for the creator's own personal run", () => {
    personalRun(" Member@Example.com ");
    expect(personalRunBuilderGatewayOrgId(" MEMBER@example.com")).toBe("org-a");
  });

  it("names no org without a personal run, for another user, or on an org request", () => {
    expect(
      personalRunBuilderGatewayOrgId("member@example.com"),
    ).toBeUndefined();
    personalRun();
    expect(personalRunBuilderGatewayOrgId(undefined)).toBeUndefined();
    expect(personalRunBuilderGatewayOrgId(null)).toBeUndefined();
    expect(personalRunBuilderGatewayOrgId("  ")).toBeUndefined();
    expect(personalRunBuilderGatewayOrgId("other@example.com")).toBeUndefined();
    mocks.request.orgId = "org-b";
    expect(
      personalRunBuilderGatewayOrgId("member@example.com"),
    ).toBeUndefined();
  });
});

describe("readOrgMemberRole", () => {
  it.each(["owner", "admin"] as const)(
    "caps a matching delegated %s identity at member",
    async (storedRole) => {
      role(storedRole);
      mocks.request.ctx = {
        a2aIdentityAssurance: "org-member",
        userEmail: " OWNER@example.com ",
        orgId: " org-1 ",
      };

      await expect(
        readOrgMemberRole("org-1", "owner@example.com"),
      ).resolves.toBe("member");
    },
  );

  it.each([
    {
      label: "a different request email",
      context: {
        a2aIdentityAssurance: "org-member",
        userEmail: "other@example.com",
        orgId: "org-1",
      },
      email: "owner@example.com",
      orgId: "org-1",
      expectedRole: null,
    },
    {
      label: "a different request organization",
      context: {
        a2aIdentityAssurance: "org-member",
        userEmail: "owner@example.com",
        orgId: "org-2",
      },
      email: "owner@example.com",
      orgId: "org-1",
      expectedRole: null,
    },
    {
      label: "a deployment user identity",
      context: {
        a2aIdentityAssurance: "user",
        userEmail: "owner@example.com",
        orgId: "org-1",
      },
      email: "owner@example.com",
      orgId: "org-1",
      expectedRole: "owner",
    },
  ])(
    "returns $expectedRole for $label",
    async ({ context, email, orgId, expectedRole }) => {
      role("owner");
      mocks.request.ctx = context;

      await expect(readOrgMemberRole(orgId, email)).resolves.toBe(expectedRole);
      if (expectedRole === null) expect(mocks.execute).not.toHaveBeenCalled();
    },
  );
});

describe("readStoredOrgMemberRole", () => {
  it("keeps a matching delegated identity's stored role and refuses a mismatched one", async () => {
    role("owner");
    mocks.request.ctx = {
      a2aIdentityAssurance: "org-member",
      userEmail: "owner@example.com",
      orgId: "org-1",
    };
    await expect(
      readStoredOrgMemberRole("org-1", "owner@example.com"),
    ).resolves.toBe("owner");
    await expect(
      readStoredOrgMemberRole("org-1", "other@example.com"),
    ).resolves.toBeNull();
  });
});

describe("isPersonalProviderKeyUseRestricted", () => {
  it("restricts members of a restricted org", async () => {
    restricted(true);
    await expect(
      isPersonalProviderKeyUseRestricted({
        email: "Member@Example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(true);
    expect(mocks.execute).toHaveBeenCalledWith(
      expect.objectContaining({ args: ["org-1", "member@example.com"] }),
    );
  });

  it("never restricts owners and admins", async () => {
    restricted(true);
    for (const value of ["owner", "admin"]) {
      role(value);
      await expect(
        isPersonalProviderKeyUseRestricted({
          email: "lead@example.com",
          orgId: "org-1",
        }),
      ).resolves.toBe(false);
    }
    // A role the caller already read skips the lookup.
    mocks.execute.mockClear();
    await expect(
      isPersonalProviderKeyUseRestricted({
        email: "lead@example.com",
        orgId: "org-1",
        role: "admin",
      }),
    ).resolves.toBe(false);
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("reads no role while the org allows personal keys", async () => {
    restricted(false);
    await expect(
      isPersonalProviderKeyUseRestricted({
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).resolves.toBe(false);
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("never restricts a caller with no organization", async () => {
    restricted(true);
    await expect(
      isPersonalProviderKeyUseRestricted({
        email: "member@example.com",
        orgId: null,
      }),
    ).resolves.toBe(false);
    await expect(
      isPersonalProviderKeyUseRestricted({ email: "member@example.com" }),
    ).resolves.toBe(false);
    expect(mocks.getOrgSetting).not.toHaveBeenCalled();
  });

  it("uses the request's org for the request's own user, else their active org", async () => {
    restricted(true);
    mocks.request.email = "member@example.com";
    mocks.request.orgId = "org-request";
    await isPersonalProviderKeyUseRestricted({ email: "member@example.com" });
    expect(mocks.getOrgSetting).toHaveBeenLastCalledWith(
      "org-request",
      "restrict-personal-provider-keys",
    );
    expect(mocks.resolveOrgIdForEmail).not.toHaveBeenCalled();

    mocks.resolveOrgIdForEmail.mockResolvedValue("org-active");
    await isPersonalProviderKeyUseRestricted({ email: "other@example.com" });
    expect(mocks.resolveOrgIdForEmail).toHaveBeenCalledWith(
      "other@example.com",
    );
    expect(mocks.getOrgSetting).toHaveBeenLastCalledWith(
      "org-active",
      "restrict-personal-provider-keys",
    );
  });

  it("throws when the policy or role can't be read", async () => {
    mocks.getOrgSetting.mockRejectedValue(new Error("settings unavailable"));
    await expect(
      isPersonalProviderKeyUseRestricted({
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).rejects.toThrow("settings unavailable");

    restricted(true);
    mocks.execute.mockRejectedValue(new Error("org_members unavailable"));
    await expect(
      isPersonalProviderKeyUseRestricted({
        email: "member@example.com",
        orgId: "org-1",
      }),
    ).rejects.toThrow("org_members unavailable");
  });

  it("answers once per request and retries a failed read", async () => {
    mocks.request.ctx = {};
    mocks.getOrgSetting.mockRejectedValueOnce(new Error("blip"));
    const input = { email: "member@example.com", orgId: "org-1" };
    await expect(isPersonalProviderKeyUseRestricted(input)).rejects.toThrow(
      "blip",
    );
    restricted(true);
    await expect(isPersonalProviderKeyUseRestricted(input)).resolves.toBe(true);
    await expect(isPersonalProviderKeyUseRestricted(input)).resolves.toBe(true);
    expect(mocks.getOrgSetting).toHaveBeenCalledTimes(2);
  });

  it("fresh asks bypass the memo and replace the cached answer", async () => {
    mocks.request.ctx = {};
    restricted(false);
    const input = { email: "member@example.com", orgId: "org-1" };
    await expect(isPersonalProviderKeyUseRestricted(input)).resolves.toBe(
      false,
    );

    restricted(true);
    await expect(
      isPersonalProviderKeyUseRestricted({ ...input, fresh: true }),
    ).resolves.toBe(true);
    expect(mocks.getOrgSetting).toHaveBeenLastCalledWith(
      "org-1",
      "restrict-personal-provider-keys",
      { bypassCache: true },
    );

    await expect(isPersonalProviderKeyUseRestricted(input)).resolves.toBe(true);
    expect(mocks.getOrgSetting).toHaveBeenCalledTimes(2);
  });

  it("fresh bypasses a stale settings snapshot while default memo stays cached", async () => {
    mocks.request.ctx = {};
    restricted(false);
    const input = { email: "member@example.com", orgId: "org-1" };
    await expect(isPersonalProviderKeyUseRestricted(input)).resolves.toBe(
      false,
    );

    // A different request changed the policy. The default answer is still the
    // old memoized promise; a fresh ask must read the native setting again.
    restricted(true);
    await expect(
      isPersonalProviderKeyUseRestricted({ ...input, fresh: true }),
    ).resolves.toBe(true);
    await expect(isPersonalProviderKeyUseRestricted(input)).resolves.toBe(true);
  });

  it("an old rejected pending cannot delete a newer fresh cache entry", async () => {
    mocks.request.ctx = {};
    let rejectOld: ((error: Error) => void) | undefined;
    mocks.getOrgSetting.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectOld = reject;
        }),
    );
    const input = { email: "member@example.com", orgId: "org-1" };
    const old = isPersonalProviderKeyUseRestricted(input);
    const oldSettled = old.catch(() => undefined);

    restricted(true);
    await expect(
      isPersonalProviderKeyUseRestricted({ ...input, fresh: true }),
    ).resolves.toBe(true);
    mocks.getOrgSetting.mockClear();

    rejectOld?.(new Error("old failed read"));
    await oldSettled;

    await expect(isPersonalProviderKeyUseRestricted(input)).resolves.toBe(true);
    expect(mocks.getOrgSetting).not.toHaveBeenCalled();
  });
});

describe("policy reads and writes", () => {
  it("reads an unset policy as allowed", async () => {
    await expect(readPersonalProviderKeyPolicy("org-1")).resolves.toEqual({
      restricted: false,
      updatedAt: null,
      updatedBy: null,
    });
  });

  it("reports whether a write changed the policy and drops this request's answers", async () => {
    mocks.request.ctx = {};
    restricted(false);
    const input = { email: "member@example.com", orgId: "org-1" };
    await expect(isPersonalProviderKeyUseRestricted(input)).resolves.toBe(
      false,
    );

    let stored: Record<string, unknown> | null = { restricted: false };
    mocks.mutateOrgSetting.mockImplementation(async (_orgId, _key, update) => {
      stored = await update(stored);
      return stored;
    });
    const first = await writePersonalProviderKeyPolicy("org-1", {
      restricted: true,
      updatedBy: "owner@example.com",
    });
    expect(first).toMatchObject({
      changed: true,
      policy: { restricted: true, updatedBy: "owner@example.com" },
    });
    const again = await writePersonalProviderKeyPolicy("org-1", {
      restricted: true,
      updatedBy: "owner@example.com",
    });
    expect(again.changed).toBe(false);

    restricted(true);
    await expect(isPersonalProviderKeyUseRestricted(input)).resolves.toBe(true);
  });
});

describe("personal save denials", () => {
  it("refuses only policy keys, and only for restricted callers", async () => {
    restricted(true);
    await expect(
      personalProviderKeyWriteDenial({
        key: "ANTHROPIC_API_KEY",
        email: "member@example.com",
        orgId: "org-1",
        role: "member",
      }),
    ).resolves.toBe("Owners and admins restricted personal API keys.");
    await expect(
      personalProviderKeyWriteDenial({
        key: "NOTION_TOKEN",
        email: "member@example.com",
        orgId: "org-1",
        role: "member",
      }),
    ).resolves.toBeNull();
    await expect(
      personalProviderKeyWriteDenial({
        key: "ANTHROPIC_API_KEY",
        email: "owner@example.com",
        orgId: "org-1",
        role: "owner",
      }),
    ).resolves.toBeNull();
  });

  it("reads the route's org and role from the request", async () => {
    restricted(true);
    mocks.getOrgContext.mockResolvedValue({ orgId: "org-1", role: "member" });
    await expect(
      resolvePersonalProviderKeySaveDenial(
        {} as never,
        "member@example.com",
        "OPENAI_API_KEY",
      ),
    ).resolves.toBe("Owners and admins restricted personal API keys.");
    expect(mocks.execute).not.toHaveBeenCalled();

    mocks.getOrgContext.mockRejectedValue(new Error("org unreadable"));
    await expect(
      resolvePersonalProviderKeySaveDenial(
        {} as never,
        "member@example.com",
        "OPENAI_API_KEY",
      ),
    ).rejects.toThrow("org unreadable");
  });
});
