import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetSession = vi.fn();
const mockGetOrgContext = vi.fn();
const mockGetRequiredSecret = vi.fn();
const mockWriteAppSecret = vi.fn();
const mockGetOrgSetting = vi.fn();

vi.mock("./auth.js", () => ({
  getSession: (...args: any[]) => mockGetSession(...args),
}));

vi.mock("../org/context.js", () => ({
  getOrgContext: (...args: any[]) => mockGetOrgContext(...args),
}));

vi.mock("../secrets/register.js", () => ({
  getRequiredSecret: (...args: any[]) => mockGetRequiredSecret(...args),
}));

vi.mock("../secrets/storage.js", () => ({
  writeAppSecret: (...args: any[]) => mockWriteAppSecret(...args),
}));

vi.mock("../settings/org-settings.js", () => ({
  getOrgSetting: (...args: any[]) => mockGetOrgSetting(...args),
  mutateOrgSetting: vi.fn(),
}));

import {
  findUnsupportedScopedKeyNames,
  saveKeyValuesToScopedSecrets,
  ScopedKeyStorageError,
} from "./scoped-key-storage.js";

const event = {} as any;

describe("saveKeyValuesToScopedSecrets", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({ email: "alice@example.com" });
    mockGetOrgContext.mockResolvedValue({
      orgId: "org_1",
      role: "owner",
    });
    mockGetRequiredSecret.mockReturnValue(undefined);
    mockWriteAppSecret.mockResolvedValue("sec_1");
    mockGetOrgSetting.mockResolvedValue(null);
  });

  it("refuses a restricted member's personal provider key before writing anything", async () => {
    mockGetOrgSetting.mockImplementation(async (_orgId: string, key: string) =>
      key === "restrict-personal-provider-keys" ? { restricted: true } : null,
    );
    mockGetOrgContext.mockResolvedValue({ orgId: "org_1", role: "member" });

    const attempt = saveKeyValuesToScopedSecrets(event, [
      { key: "OPENAI_API_KEY", value: "sk-example" },
    ]);
    await expect(attempt).rejects.toBeInstanceOf(ScopedKeyStorageError);
    await expect(attempt).rejects.toMatchObject({
      statusCode: 403,
      message: "Owners and admins restricted personal API keys.",
    });
    expect(mockWriteAppSecret).not.toHaveBeenCalled();

    // Other personal keys still save.
    await expect(
      saveKeyValuesToScopedSecrets(event, [
        { key: "S3_BUCKET", value: "clips" },
      ]),
    ).resolves.toMatchObject({ saved: ["S3_BUCKET"] });
  });

  it.each(["dev@local.test", "anon-1234@agent-native.com"])(
    "refuses to save keys for %s, which every visitor shares",
    async (email) => {
      mockGetSession.mockResolvedValue({ email });
      await expect(
        saveKeyValuesToScopedSecrets(event, [
          { key: "S3_BUCKET", value: "clips" },
        ]),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(mockWriteAppSecret).not.toHaveBeenCalled();
    },
  );

  it("saves arbitrary keys to the current user by default", async () => {
    const result = await saveKeyValuesToScopedSecrets(event, [
      { key: "S3_BUCKET", value: "clips" },
    ]);

    expect(result.saved).toEqual(["S3_BUCKET"]);
    expect(mockWriteAppSecret).toHaveBeenCalledWith({
      key: "S3_BUCKET",
      value: "clips",
      scope: "user",
      scopeId: "alice@example.com",
    });
  });

  it("saves workspace keys to the active org for owners and admins", async () => {
    await saveKeyValuesToScopedSecrets(
      event,
      [{ key: "S3_ENDPOINT", value: "https://r2.example.com" }],
      "workspace",
    );

    expect(mockWriteAppSecret).toHaveBeenCalledWith({
      key: "S3_ENDPOINT",
      value: "https://r2.example.com",
      scope: "workspace",
      scopeId: "org_1",
    });
  });

  it("rejects workspace writes from org members", async () => {
    mockGetOrgContext.mockResolvedValue({
      orgId: "org_1",
      role: "member",
    });

    await expect(
      saveKeyValuesToScopedSecrets(
        event,
        [{ key: "S3_BUCKET", value: "clips" }],
        "workspace",
      ),
    ).rejects.toMatchObject({
      statusCode: 403,
      message:
        "Only organization owners and admins can set workspace-scoped keys",
    });
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("uses registered secret scope and validator when present", async () => {
    const validator = vi.fn(async () => true);
    mockGetRequiredSecret.mockReturnValue({
      key: "GROQ_API_KEY",
      label: "Groq",
      scope: "user",
      kind: "api-key",
      validator,
    });

    await saveKeyValuesToScopedSecrets(
      event,
      [{ key: "GROQ_API_KEY", value: "gsk_valid" }],
      "workspace",
    );

    expect(validator).toHaveBeenCalledWith("gsk_valid");
    expect(mockWriteAppSecret).toHaveBeenCalledWith({
      key: "GROQ_API_KEY",
      value: "gsk_valid",
      scope: "user",
      scopeId: "alice@example.com",
    });
  });

  it("saves a model provider key for the organization when asked by name", async () => {
    mockGetRequiredSecret.mockReturnValue({
      key: "GOOGLE_GENERATIVE_AI_API_KEY",
      label: "Gemini",
      scope: "user",
      kind: "api-key",
    });

    await saveKeyValuesToScopedSecrets(
      event,
      [{ key: "GOOGLE_GENERATIVE_AI_API_KEY", value: "AI-example" }],
      "org",
    );
    expect(mockWriteAppSecret).toHaveBeenLastCalledWith({
      key: "GOOGLE_GENERATIVE_AI_API_KEY",
      value: "AI-example",
      scope: "org",
      scopeId: "org_1",
    });

    mockGetOrgContext.mockResolvedValue({ orgId: "org_1", role: "member" });
    mockWriteAppSecret.mockClear();
    await expect(
      saveKeyValuesToScopedSecrets(
        event,
        [{ key: "GOOGLE_GENERATIVE_AI_API_KEY", value: "AI-example" }],
        "org",
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });

  it("rejects invalid key names before writing", async () => {
    await expect(
      saveKeyValuesToScopedSecrets(event, [
        { key: "bad key", value: "secret" },
      ]),
    ).rejects.toBeInstanceOf(ScopedKeyStorageError);
    expect(mockWriteAppSecret).not.toHaveBeenCalled();
  });
});

describe("findUnsupportedScopedKeyNames", () => {
  it("deduplicates key names that are not in the allowlist", () => {
    expect(
      findUnsupportedScopedKeyNames(
        [
          { key: "GOOGLE_CLIENT_ID", value: "id" },
          { key: "UNKNOWN_KEY", value: "secret" },
          { key: " UNKNOWN_KEY ", value: "secret-again" },
        ],
        ["GOOGLE_CLIENT_ID"],
      ),
    ).toEqual(["UNKNOWN_KEY"]);
  });
});
