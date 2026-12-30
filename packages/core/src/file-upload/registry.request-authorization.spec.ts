import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { builderFileUploadProvider } from "./builder.js";
import {
  getActiveFileUploadProviderForRequest,
  registerFileUploadProvider,
  unregisterFileUploadProvider,
  uploadFile,
} from "./registry.js";

const canAuthorizeBuilderApiRequestMock = vi.hoisted(() => vi.fn());
const hasBuilderApiCredentialCustodyMock = vi.hoisted(() => vi.fn());
const hasStoredBuilderApiOAuthGrantMock = vi.hoisted(() => vi.fn());

vi.mock("../server/builder-api-auth.js", () => ({
  canAuthorizeBuilderApiRequest: canAuthorizeBuilderApiRequestMock,
  hasBuilderApiCredentialCustody: hasBuilderApiCredentialCustodyMock,
  hasStoredBuilderApiOAuthGrant: hasStoredBuilderApiOAuthGrantMock,
}));

beforeEach(() => {
  vi.stubEnv("BUILDER_PRIVATE_KEY", undefined);
  canAuthorizeBuilderApiRequestMock.mockReset().mockResolvedValue(false);
  hasBuilderApiCredentialCustodyMock.mockReset().mockResolvedValue(false);
  hasStoredBuilderApiOAuthGrantMock.mockReset().mockResolvedValue(false);
});

afterEach(() => {
  unregisterFileUploadProvider(builderFileUploadProvider.id);
  vi.unstubAllEnvs();
});

it("keeps the null contract for a queue caller with an unusable grant", async () => {
  hasStoredBuilderApiOAuthGrantMock.mockResolvedValue(true);
  await expect(uploadFile({ data: new Uint8Array([1]) })).resolves.toBeNull();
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
    await expect(getActiveFileUploadProviderForRequest()).resolves.toBeNull();
    await expect(uploadFile({ data: new Uint8Array([1]) })).resolves.toBeNull();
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
  await expect(uploadFile({ data: new Uint8Array([1]) })).rejects.toMatchObject(
    {
      errorCode: "file_upload_provider_unavailable",
      statusCode: 503,
      cause: failure,
    },
  );
});
