import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { McpOAuthRefreshUnavailableError } from "../mcp-client/oauth-client.js";
import { builderFileUploadProvider } from "./builder.js";
import {
  findFileUploadProviderOwningUrl,
  getActiveFileUploadProvider,
  getActiveFileUploadProviderForRequest,
  listFileUploadProviderStatusesForRequest,
  listFileUploadProviders,
  registerFileUploadProvider,
  unregisterFileUploadProvider,
  uploadFile,
} from "./registry.js";
import type { FileUploadProvider } from "./types.js";

const canAuthorizeBuilderApiRequestMock = vi.hoisted(() => vi.fn());
const hasBuilderApiCredentialCustodyMock = vi.hoisted(() => vi.fn());
const hasStoredBuilderApiOAuthGrantMock = vi.hoisted(() => vi.fn());

vi.mock("../server/builder-api-auth.js", () => ({
  canAuthorizeBuilderApiRequest: canAuthorizeBuilderApiRequestMock,
  hasBuilderApiCredentialCustody: hasBuilderApiCredentialCustodyMock,
  hasStoredBuilderApiOAuthGrant: hasStoredBuilderApiOAuthGrantMock,
}));

function makeProvider(
  id: string,
  configured: boolean,
  upload?: FileUploadProvider["upload"],
): FileUploadProvider {
  return {
    id,
    name: id,
    isConfigured: () => configured,
    upload:
      upload ??
      (async () => ({ url: `https://cdn/${id}`, id: `${id}-1`, provider: id })),
  };
}

describe("file-upload registry", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    for (const p of listFileUploadProviders()) {
      unregisterFileUploadProvider(p.id);
    }
    process.env = { ...originalEnv };
    delete process.env.BUILDER_PRIVATE_KEY;
    vi.clearAllMocks();
    canAuthorizeBuilderApiRequestMock.mockReset().mockResolvedValue(false);
    hasBuilderApiCredentialCustodyMock.mockReset().mockResolvedValue(false);
    hasStoredBuilderApiOAuthGrantMock.mockReset().mockResolvedValue(false);
  });

  afterEach(() => {
    for (const p of listFileUploadProviders()) {
      unregisterFileUploadProvider(p.id);
    }
    process.env = { ...originalEnv };
  });

  describe("registration and lookup", () => {
    it("registers, lists, and unregisters providers", () => {
      const p = makeProvider("s3", true);
      registerFileUploadProvider(p);
      expect(listFileUploadProviders()).toContain(p);

      unregisterFileUploadProvider("s3");
      expect(listFileUploadProviders()).not.toContain(p);
    });

    it("is idempotent per id — re-registering the same id replaces it", () => {
      const first = makeProvider("dup", false);
      const second = makeProvider("dup", true);
      registerFileUploadProvider(first);
      registerFileUploadProvider(second);

      const matches = listFileUploadProviders().filter((p) => p.id === "dup");
      expect(matches).toHaveLength(1);
      expect(matches[0]).toBe(second);
    });

    it("continues ownership checks after one provider fails", async () => {
      const failure = new Error("credential store unavailable");
      registerFileUploadProvider({
        ...makeProvider("s3", true),
        isOwnedUrl: vi.fn(async () => {
          throw failure;
        }),
      });

      await expect(
        findFileUploadProviderOwningUrl("https://cdn.builder.io/image.png"),
      ).resolves.toBe(builderFileUploadProvider);
    });

    it("preserves an ownership check failure when no provider can verify the URL", async () => {
      const failure = new Error("credential store unavailable");
      registerFileUploadProvider({
        ...makeProvider("s3", true),
        isOwnedUrl: vi.fn(async () => {
          throw failure;
        }),
      });

      await expect(
        findFileUploadProviderOwningUrl(
          "https://storage.example.test/image.png",
        ),
      ).rejects.toMatchObject({
        name: "AggregateError",
        errors: [failure],
      });
    });
  });

  describe("findFileUploadProviderOwningUrl", () => {
    const throwingOwner = () => ({
      ...makeProvider("s3", true),
      isOwnedUrl: vi.fn(async () => {
        throw new Error("secrets unavailable");
      }),
    });

    it("claims a Builder CDN URL without consulting a failing provider", async () => {
      const s3 = throwingOwner();
      registerFileUploadProvider(s3);

      await expect(
        findFileUploadProviderOwningUrl(
          "https://cdn.builder.io/api/v1/image/assets%2Fspace%2Fasset-id",
        ),
      ).resolves.toBe(builderFileUploadProvider);
      expect(s3.isOwnedUrl).not.toHaveBeenCalled();
    });

    it("returns a later provider's claim when an earlier provider throws", async () => {
      registerFileUploadProvider(throwingOwner());
      const r2 = { ...makeProvider("r2", true), isOwnedUrl: () => true };
      registerFileUploadProvider(r2);

      await expect(
        findFileUploadProviderOwningUrl("https://files.example.com/a.png"),
      ).resolves.toBe(r2);
    });

    it("throws unverifiable, not unowned, when nobody claims and a provider threw", async () => {
      registerFileUploadProvider(throwingOwner());

      await expect(
        findFileUploadProviderOwningUrl("https://files.example.com/a.png"),
      ).rejects.toThrow(/unverifiable: s3/);
    });

    it("returns null when every provider answers not-owned", async () => {
      registerFileUploadProvider({
        ...makeProvider("s3", true),
        isOwnedUrl: async () => false,
      });

      await expect(
        findFileUploadProviderOwningUrl("https://files.example.com/a.png"),
      ).resolves.toBeNull();
    });
  });

  describe("getActiveFileUploadProvider", () => {
    it("returns the first configured user provider", () => {
      registerFileUploadProvider(makeProvider("unconfigured", false));
      const configured = makeProvider("configured", true);
      registerFileUploadProvider(configured);

      expect(getActiveFileUploadProvider()).toBe(configured);
    });

    it("falls back to the builder builtin when its env is set", () => {
      registerFileUploadProvider(makeProvider("unconfigured", false));
      process.env.BUILDER_PRIVATE_KEY = "bpk-123";

      expect(getActiveFileUploadProvider()).toBe(builderFileUploadProvider);
    });

    it("returns null when nothing is configured", () => {
      registerFileUploadProvider(makeProvider("unconfigured", false));
      expect(getActiveFileUploadProvider()).toBeNull();
    });

    it("prefers a configured user provider over the builder builtin", () => {
      process.env.BUILDER_PRIVATE_KEY = "bpk-123";
      const s3 = makeProvider("s3", true);
      registerFileUploadProvider(s3);
      expect(getActiveFileUploadProvider()).toBe(s3);
    });

    it("resolves request-scoped async provider configuration", async () => {
      const s3 = {
        ...makeProvider("s3", false),
        isConfiguredForRequest: vi.fn(async () => true),
      };
      registerFileUploadProvider(s3);

      expect(getActiveFileUploadProvider()).toBeNull();
      await expect(getActiveFileUploadProviderForRequest()).resolves.toBe(s3);
      expect(s3.isConfiguredForRequest).toHaveBeenCalled();
    });

    it("propagates request-scoped provider lookup failures", async () => {
      const failure = new Error("credential store unavailable");
      const s3 = {
        ...makeProvider("s3", false),
        isConfiguredForRequest: vi.fn(async () => {
          throw failure;
        }),
      };
      registerFileUploadProvider(s3);

      await expect(getActiveFileUploadProviderForRequest()).rejects.toBe(
        failure,
      );
    });

    it("resolves a request-scoped Builder connection", async () => {
      canAuthorizeBuilderApiRequestMock.mockResolvedValue(true);

      await expect(getActiveFileUploadProviderForRequest()).resolves.toBe(
        builderFileUploadProvider,
      );
      expect(canAuthorizeBuilderApiRequestMock).toHaveBeenCalled();
    });
  });

  describe("listFileUploadProviderStatusesForRequest", () => {
    it.each(["sync", "async"])(
      "isolates a failed %s provider check without reporting it as absent",
      async (kind) => {
        const failed = makeProvider("failed", false);
        if (kind === "sync") {
          failed.isConfigured = () => {
            throw new Error("unreadable credential");
          };
        } else {
          failed.isConfiguredForRequest = async () => {
            throw new Error("unreadable credential");
          };
        }
        const healthy = makeProvider("healthy", true);
        registerFileUploadProvider(failed);
        registerFileUploadProvider(healthy);

        await expect(
          listFileUploadProviderStatusesForRequest(),
        ).resolves.toEqual([
          { provider: failed, configured: false, unavailable: true },
          { provider: healthy, configured: true, unavailable: false },
        ]);
      },
    );

    it("detects each provider once, in the order the active lookup walks", async () => {
      const envBacked = {
        ...makeProvider("env-backed", true),
        isConfiguredForRequest: vi.fn(async () => false),
      };
      const s3 = {
        ...makeProvider("s3", false),
        isConfiguredForRequest: vi.fn(async () => true),
      };
      registerFileUploadProvider(makeProvider("unconfigured", false));
      registerFileUploadProvider(envBacked);
      registerFileUploadProvider(s3);

      const statuses = await listFileUploadProviderStatusesForRequest();

      expect(
        statuses.map(({ provider, configured }) => [provider.id, configured]),
      ).toEqual([
        ["unconfigured", false],
        ["env-backed", true],
        ["s3", true],
      ]);
      expect(envBacked.isConfiguredForRequest).not.toHaveBeenCalled();
      expect(s3.isConfiguredForRequest).toHaveBeenCalledTimes(1);
      expect(statuses.find((status) => status.configured)?.provider).toBe(
        await getActiveFileUploadProviderForRequest(),
      );
    });
  });

  describe("uploadFile dispatch", () => {
    it("uses a configured user provider directly without resolving builder creds", async () => {
      hasStoredBuilderApiOAuthGrantMock.mockResolvedValue(true);
      const upload = vi.fn(async () => ({
        url: "https://cdn/s3/x",
        provider: "s3",
      }));
      registerFileUploadProvider(makeProvider("s3", true, upload));

      const input = { data: new Uint8Array([1, 2, 3]), filename: "x.png" };
      const result = await uploadFile(input);

      expect(result).toEqual({ url: "https://cdn/s3/x", provider: "s3" });
      expect(upload).toHaveBeenCalledWith(input);
      // The builder credential path must not be touched for user providers.
      expect(canAuthorizeBuilderApiRequestMock).not.toHaveBeenCalled();
      expect(hasStoredBuilderApiOAuthGrantMock).not.toHaveBeenCalled();
    });

    it("uses a request-scoped user provider before resolving builder creds", async () => {
      const upload = vi.fn(async () => ({
        url: "https://cdn/s3/scoped",
        provider: "s3",
      }));
      registerFileUploadProvider({
        ...makeProvider("s3", false, upload),
        isConfiguredForRequest: vi.fn(async () => true),
      });

      const input = { data: new Uint8Array([1]), filename: "x.png" };
      const result = await uploadFile(input);

      expect(result).toEqual({
        url: "https://cdn/s3/scoped",
        provider: "s3",
      });
      expect(upload).toHaveBeenCalledWith(input);
      expect(canAuthorizeBuilderApiRequestMock).not.toHaveBeenCalled();
    });

    it("resolves builder credentials async and uploads via the builtin", async () => {
      canAuthorizeBuilderApiRequestMock.mockResolvedValue(true);
      const uploadSpy = vi
        .spyOn(builderFileUploadProvider, "upload")
        .mockResolvedValue({
          url: "https://cdn.builder.io/abc",
          id: "abc",
          provider: "builder",
        });

      const input = { data: new Uint8Array([9]), mimeType: "image/png" };
      const result = await uploadFile(input);

      expect(result).toEqual({
        url: "https://cdn.builder.io/abc",
        id: "abc",
        provider: "builder",
      });
      expect(uploadSpy).toHaveBeenCalledWith(input);
      expect(canAuthorizeBuilderApiRequestMock).toHaveBeenCalledTimes(1);
      uploadSpy.mockRestore();
    });

    it("keeps the null contract for a queue caller with an unusable grant", async () => {
      hasStoredBuilderApiOAuthGrantMock.mockResolvedValue(true);
      await expect(
        uploadFile({ data: new Uint8Array([1]) }),
      ).resolves.toBeNull();
      expect(hasStoredBuilderApiOAuthGrantMock).not.toHaveBeenCalled();
    });

    it("does not treat deployment custody as a stored user grant", async () => {
      hasBuilderApiCredentialCustodyMock.mockResolvedValue(true);
      await expect(
        uploadFile({
          data: new Uint8Array([1]),
          reportBuilderReauthorization: true,
        }),
      ).resolves.toBeNull();
    });

    it("never dispatches a registered built-in without request authorization", async () => {
      const configured = vi
        .spyOn(builderFileUploadProvider, "isConfigured")
        .mockReturnValue(true);
      const upload = vi
        .spyOn(builderFileUploadProvider, "upload")
        .mockRejectedValue(new Error("unexpected upload"));
      try {
        registerFileUploadProvider(builderFileUploadProvider);
        await expect(
          getActiveFileUploadProviderForRequest(),
        ).resolves.toBeNull();
        await expect(
          uploadFile({ data: new Uint8Array([1]) }),
        ).resolves.toBeNull();
        expect(upload).not.toHaveBeenCalled();
      } finally {
        upload.mockRestore();
        configured.mockRestore();
      }
    });

    it("returns a typed provider outage if a queue caller loses storage during the second lookup", async () => {
      const failure = new Error("credential store unavailable");
      canAuthorizeBuilderApiRequestMock
        .mockResolvedValueOnce(false)
        .mockRejectedValueOnce(failure);
      await expect(
        uploadFile({ data: new Uint8Array([1]) }),
      ).rejects.toMatchObject({
        errorCode: "file_upload_provider_unavailable",
        statusCode: 503,
        cause: failure,
      });
    });

    it("requests reauthorization for a stored unusable Builder grant", async () => {
      hasStoredBuilderApiOAuthGrantMock.mockResolvedValue(true);

      await expect(
        uploadFile({
          data: new Uint8Array([1]),
          reportBuilderReauthorization: true,
        }),
      ).rejects.toMatchObject({
        name: "ActionContractError",
        errorCode: "builder_oauth_reauthorization_required",
        statusCode: 400,
      });
    });

    it("uploads when Builder becomes usable during the status lookup", async () => {
      canAuthorizeBuilderApiRequestMock
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);
      const uploadSpy = vi
        .spyOn(builderFileUploadProvider, "upload")
        .mockResolvedValue({
          url: "https://cdn.builder.io/abc",
          provider: "builder",
        });
      const input = { data: new Uint8Array([1]) };

      await expect(uploadFile(input)).resolves.toEqual({
        url: "https://cdn.builder.io/abc",
        provider: "builder",
      });
      expect(uploadSpy).toHaveBeenCalledWith(input);
      uploadSpy.mockRestore();
    });

    it("propagates failures while checking stored Builder grants", async () => {
      const failure = new Error("grant lookup unavailable");
      hasStoredBuilderApiOAuthGrantMock.mockRejectedValue(failure);

      await expect(
        uploadFile({
          data: new Uint8Array([1]),
          reportBuilderReauthorization: true,
        }),
      ).rejects.toMatchObject({
        errorCode: "file_upload_provider_unavailable",
        statusCode: 503,
        cause: failure,
      });
    });

    it("maps a transient OAuth refresh failure during the status lookup", async () => {
      canAuthorizeBuilderApiRequestMock
        .mockResolvedValueOnce(false)
        .mockRejectedValueOnce(new McpOAuthRefreshUnavailableError());

      await expect(
        uploadFile({ data: new Uint8Array([1]) }),
      ).rejects.toMatchObject({
        name: "FileUploadProviderUnavailableError",
        errorCode: "file_upload_provider_unavailable",
        statusCode: 503,
      });
    });

    it("returns null when no object-storage credentials resolve", async () => {
      canAuthorizeBuilderApiRequestMock.mockResolvedValue(false);
      const result = await uploadFile({ data: new Uint8Array([1]) });
      expect(result).toBeNull();
    });

    it("propagates credential lookup failures instead of treating them as missing storage", async () => {
      canAuthorizeBuilderApiRequestMock.mockRejectedValue(new Error("db down"));

      await expect(uploadFile({ data: new Uint8Array([1]) })).rejects.toThrow(
        "db down",
      );
    });

    it("keeps transient Builder OAuth refresh failures distinct from missing storage", async () => {
      canAuthorizeBuilderApiRequestMock.mockRejectedValue(
        new McpOAuthRefreshUnavailableError(),
      );

      await expect(
        uploadFile({ data: new Uint8Array([1]) }),
      ).rejects.toMatchObject({
        name: "FileUploadProviderUnavailableError",
        errorCode: "file_upload_provider_unavailable",
        statusCode: 503,
      });
    });

    it("does NOT swallow a real upload failure as a fallback", async () => {
      canAuthorizeBuilderApiRequestMock.mockResolvedValue(true);
      const uploadSpy = vi
        .spyOn(builderFileUploadProvider, "upload")
        .mockRejectedValue(new Error("network blip"));

      await expect(uploadFile({ data: new Uint8Array([1]) })).rejects.toThrow(
        /network blip/,
      );
      uploadSpy.mockRestore();
    });
  });
});
