import { afterEach, describe, expect, it, vi } from "vitest";

import { isStorageSetupRequiredError } from "./image-drop-to-agent";
import {
  isPromptUploadNetworkError,
  isPromptUploadServiceUnavailableError,
  isPromptUploadStorageStatusError,
  promptUploadHttpError,
  promptStorageFailureMessage,
  uploadPromptFiles,
} from "./prompt-file-uploads";
import { promptImportResponseError } from "./upload-response";

const actionError = (
  message: string,
  extra: Record<string, unknown> = {},
): Error => Object.assign(new Error(message), extra);

const HTML_504 =
  "Action import-file failed: <!DOCTYPE html><html><head><title>504 Gateway Time-out</title>";

describe("import and upload failures the UI must not render raw", () => {
  it.each([
    ["a 504 gateway page", actionError(HTML_504, { status: 504 })],
    ["a gateway status with no usable body", actionError("x", { status: 502 })],
    ["a markup body behind a 500", actionError(HTML_504, { status: 500 })],
    [
      "markup that arrived with a success status",
      actionError(
        "Action import-file returned a non-JSON 200 response: <html><body>",
        { status: 200 },
      ),
    ],
    [
      "a typed upload_service_unavailable code",
      actionError("x", { code: "upload_service_unavailable" }),
    ],
    [
      "a typed upload_service_unavailable error code",
      actionError("x", { errorCode: "upload_service_unavailable" }),
    ],
    ["a client-side timeout", actionError("timed out", { timedOut: true })],
    [
      "a storage outage that resolves itself",
      actionError("File storage isn't responding", {
        status: 503,
        errorCode: "attachment_storage_unavailable",
        details: { whoCanFix: "self_resolving", retryable: true },
      }),
    ],
  ])("treats %s as a retryable service failure", (_name, error) => {
    expect(isPromptUploadServiceUnavailableError(error)).toBe(true);
    expect(isPromptUploadNetworkError(error)).toBe(true);
  });

  it.each([
    [
      "storage nobody has connected",
      actionError("No object storage is connected.", {
        status: 503,
        errorCode: "attachment_storage_unavailable",
        details: { whoCanFix: "workspace_admin", retryable: true },
      }),
    ],
    [
      "storage the deployment owner must fix",
      actionError("File storage is configured incorrectly.", {
        status: 503,
        errorCode: "attachment_storage_unavailable",
        details: { whoCanFix: "operator", retryable: true },
      }),
    ],
    [
      "an attachment that can never open",
      actionError("This uploaded file reference can't be decoded.", {
        status: 410,
        errorCode: "permanent_precondition",
        details: { attachmentErrorCode: "attachment_expired" },
      }),
    ],
    [
      "an ordinary server error",
      actionError("Action import-file failed: boom", { status: 500 }),
    ],
  ])("does not call %s a connection problem", (_name, error) => {
    expect(isPromptUploadNetworkError(error)).toBe(false);
  });

  it("recognizes storage that needs setup from the typed fixer, not the wording", () => {
    const notConnected = actionError(
      "Something the server worded differently",
      {
        status: 503,
        errorCode: "attachment_storage_unavailable",
        details: { whoCanFix: "workspace_admin" },
      },
    );

    expect(isStorageSetupRequiredError(notConnected)).toBe(true);
    expect(
      isStorageSetupRequiredError(
        actionError("x", {
          status: 503,
          errorCode: "attachment_storage_unavailable",
          details: { whoCanFix: "self_resolving" },
        }),
      ),
    ).toBe(false);
  });

  it("carries the typed code, status and details of a failed import response", () => {
    const unavailable = promptImportResponseError(
      504,
      { error: "Import failed", errorCode: "upload_service_unavailable" },
      "Import failed",
    );
    expect(isPromptUploadNetworkError(unavailable)).toBe(true);
    expect(unavailable).toMatchObject({ status: 504 });

    const stop = promptImportResponseError(
      410,
      {
        error: "This uploaded file has expired from file storage.",
        errorCode: "permanent_precondition",
        details: { attachmentErrorCode: "attachment_expired" },
      },
      "Import failed",
    );
    expect(stop.message).toBe(
      "This uploaded file has expired from file storage.",
    );
    expect(stop).toMatchObject({
      status: 410,
      errorCode: "permanent_precondition",
      details: { attachmentErrorCode: "attachment_expired" },
    });
    expect(isPromptUploadNetworkError(stop)).toBe(false);
  });

  it.each([408, 502, 504])(
    "types a %i from the upload endpoints as a retryable service failure",
    (status) => {
      const error = promptUploadHttpError(status, "deck.pdf");

      expect(error).toMatchObject({
        code: "upload_service_unavailable",
        status,
        fileName: "deck.pdf",
      });
      expect(isPromptUploadNetworkError(error)).toBe(true);
    },
  );

  it("keeps a 503 from the upload endpoints on the storage-status path", () => {
    const error = promptUploadHttpError(503, "deck.pdf");

    expect(error).toMatchObject({ code: "reference_storage_http_failed" });
    expect(isPromptUploadStorageStatusError(error)).toBe(true);
    expect(isPromptUploadNetworkError(error)).toBe(false);
  });

  it("localizes storage setup instead of showing server text", () => {
    const error = promptUploadHttpError(503, "image.png", undefined, {
      errorCode: "attachment_storage_unavailable",
      details: { whoCanFix: "workspace_admin" },
    });

    expect(error).toMatchObject({
      code: "reference_storage_unavailable",
      errorCode: "attachment_storage_unavailable",
    });
    expect(isPromptUploadStorageStatusError(error)).toBe(false);
    expect(isStorageSetupRequiredError(error)).toBe(true);
    expect(promptStorageFailureMessage(error, (key) => key)).toBe(
      "home.referenceFileStorageUnavailable",
    );
  });

  it("retries storage that reports it will recover on its own", () => {
    const error = promptUploadHttpError(503, "image.png", undefined, {
      errorCode: "attachment_storage_unavailable",
      details: { whoCanFix: "self_resolving" },
    });

    expect(isPromptUploadNetworkError(error)).toBe(true);
    expect(promptStorageFailureMessage(error, (key) => key)).toBe(
      "home.fileStorageStatusUnavailable",
    );
  });

  it.each([1, 4 * 1024 * 1024 + 1])(
    "retains the typed storage reason for %i bytes without rendering server instructions",
    async (size) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) =>
          /upload-storage-status|uploads\/status/.test(String(url))
            ? Response.json({ referenceStorageReady: true })
            : Response.json(
                {
                  error: 'File "image.png": No file storage is connected.',
                  errorCode: "attachment_storage_unavailable",
                  details: { whoCanFix: "workspace_admin" },
                  failedFileName: "image.png",
                },
                { status: 503 },
              ),
        ),
      );
      const file = new File([new Uint8Array(size)], "image.png", {
        type: "image/png",
      });

      await expect(
        uploadPromptFiles([file], "unavailable"),
      ).rejects.toMatchObject({
        message: "Reference file upload failed",
        errorCode: "attachment_storage_unavailable",
        details: { whoCanFix: "workspace_admin" },
        fileName: "image.png",
        code: "reference_storage_unavailable",
      });
    },
  );
});

afterEach(() => vi.unstubAllGlobals());
