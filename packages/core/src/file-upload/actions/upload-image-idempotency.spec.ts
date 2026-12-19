import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  appStateCompareAndSet: vi.fn(),
  appStateListByKeyPrefix: vi.fn(),
  compareAndSetAppState: vi.fn(),
  deleteUploadedFile: vi.fn(),
  readAppState: vi.fn(),
  uploadFile: vi.fn(),
}));

vi.mock("../../application-state/index.js", () => ({
  compareAndSetAppState: mocks.compareAndSetAppState,
  readAppState: mocks.readAppState,
}));
vi.mock("../../application-state/store.js", () => ({
  appStateCompareAndSet: mocks.appStateCompareAndSet,
  appStateListByKeyPrefix: mocks.appStateListByKeyPrefix,
}));
vi.mock("../registry.js", () => ({
  deleteUploadedFile: mocks.deleteUploadedFile,
  uploadFile: mocks.uploadFile,
}));

import action, {
  commitUploadReceiptsForImport,
  runUploadReceiptCleanupOnce,
} from "./upload-image.js";

const uploadArgs = {
  data: "data:image/png;base64,AQ==",
  filename: "figma-image.png",
  idempotencyKey: "fig-import:image-1",
};

describe("upload-image idempotency receipts", () => {
  beforeEach(() => {
    mocks.appStateCompareAndSet.mockReset().mockResolvedValue(true);
    mocks.appStateListByKeyPrefix.mockReset().mockResolvedValue([]);
    mocks.compareAndSetAppState.mockReset().mockResolvedValue(true);
    mocks.deleteUploadedFile.mockReset();
    mocks.readAppState.mockReset().mockResolvedValue(null);
    mocks.uploadFile.mockReset().mockResolvedValue({
      id: "asset-1",
      provider: "builder",
      url: "https://cdn.builder.io/asset-1.png",
    });
  });

  it("explains both storage setup paths when no provider is connected", async () => {
    mocks.uploadFile.mockResolvedValue(null);

    await expect(
      action.run({ data: "data:image/png;base64,AQ==", filename: "image.png" }),
    ).resolves.toEqual({
      error:
        "No object storage is connected. Use Builder.io's managed storage (free) or configure your own S3-compatible storage keys in Settings → File uploads.",
      configured: false,
    });
  });

  it("uploads parameterized data URLs with the normalized media type", async () => {
    await action.run({
      data: "data:IMAGE/PNG;charset=binary;base64,AQ==",
      filename: "image.png",
    });

    expect(mocks.uploadFile).toHaveBeenCalledWith(
      expect.objectContaining({
        data: new Uint8Array([1]),
        filename: "image.png",
        mimeType: "image/png",
      }),
    );
  });

  it("replays a stored provider result instead of uploading twice", async () => {
    const first = await action.run(uploadArgs);

    expect(first).toMatchObject({
      id: "asset-1",
      provider: "builder",
      url: "https://cdn.builder.io/asset-1.png",
    });
    expect(mocks.uploadFile).toHaveBeenCalledOnce();
    expect(mocks.compareAndSetAppState).toHaveBeenCalledTimes(2);
    expect(mocks.compareAndSetAppState).toHaveBeenLastCalledWith(
      "file-upload-receipt:fig-import:image-1",
      expect.objectContaining({ status: "pending" }),
      expect.objectContaining({
        id: "asset-1",
        provider: "builder",
        status: "staged",
        url: "https://cdn.builder.io/asset-1.png",
      }),
    );

    mocks.readAppState.mockResolvedValue({
      filename: "figma-image.png",
      id: "asset-1",
      provider: "builder",
      url: "https://cdn.builder.io/asset-1.png",
    });
    await action.run(uploadArgs);

    expect(mocks.uploadFile).toHaveBeenCalledOnce();
  });

  it("deletes the provider object before releasing its receipt", async () => {
    mocks.readAppState.mockResolvedValue({
      filename: "figma-image.png",
      id: "asset-1",
      provider: "builder",
      url: "https://cdn.builder.io/asset-1.png",
    });
    mocks.deleteUploadedFile.mockResolvedValue(true);

    await expect(
      action.run({
        cleanup: "delete",
        idempotencyKey: "fig-import:image-1",
      }),
    ).resolves.toMatchObject({ deleted: true });

    expect(mocks.deleteUploadedFile).toHaveBeenCalledWith("builder", {
      id: "asset-1",
      url: "https://cdn.builder.io/asset-1.png",
    });
    expect(mocks.compareAndSetAppState).toHaveBeenCalledTimes(2);
    expect(mocks.compareAndSetAppState).toHaveBeenLastCalledWith(
      "file-upload-receipt:fig-import:image-1",
      expect.objectContaining({ status: "deleting" }),
      null,
    );
  });

  it("keeps an expired deleting receipt queued and does not upload when its delete fails", async () => {
    mocks.readAppState.mockResolvedValue({
      expiresAt: Date.now() - 1,
      leaseExpiresAt: Date.now() - 1,
      filename: "figma-image.png",
      id: "asset-1",
      provider: "builder",
      status: "deleting",
      url: "https://cdn.builder.io/asset-1.png",
    });
    mocks.deleteUploadedFile.mockResolvedValue(false);

    await expect(action.run(uploadArgs)).rejects.toThrow(
      "Image upload cleanup is still pending",
    );

    expect(mocks.uploadFile).not.toHaveBeenCalled();
    expect(mocks.deleteUploadedFile).toHaveBeenCalledOnce();
    expect(mocks.compareAndSetAppState).toHaveBeenLastCalledWith(
      "file-upload-receipt:fig-import:image-1",
      expect.objectContaining({ status: "deleting" }),
      expect.objectContaining({
        status: "deleting",
        leaseExpiresAt: expect.any(Number),
      }),
    );
    expect(mocks.compareAndSetAppState).not.toHaveBeenCalledWith(
      "file-upload-receipt:fig-import:image-1",
      expect.anything(),
      expect.objectContaining({ status: "pending" }),
    );
  });

  it("retries the atomic reservation instead of racing a provider upload", async () => {
    mocks.compareAndSetAppState
      .mockReset()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true)
      .mockResolvedValue(true);

    await expect(action.run(uploadArgs)).resolves.toMatchObject({
      id: "asset-1",
    });

    expect(mocks.uploadFile).toHaveBeenCalledOnce();
    expect(mocks.compareAndSetAppState).toHaveBeenCalledTimes(3);
  });

  it("deletes an unrecorded provider object when receipt staging loses a race", async () => {
    mocks.compareAndSetAppState
      .mockReset()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false);
    mocks.readAppState
      .mockReset()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    mocks.deleteUploadedFile.mockResolvedValue(true);

    await expect(action.run(uploadArgs)).rejects.toThrow(
      "Could not record the image upload receipt.",
    );

    expect(mocks.deleteUploadedFile).toHaveBeenCalledWith("builder", {
      id: "asset-1",
      url: "https://cdn.builder.io/asset-1.png",
    });
  });

  it("surfaces provider cleanup failure after receipt staging loses a race", async () => {
    mocks.compareAndSetAppState
      .mockReset()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false);
    mocks.readAppState
      .mockReset()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    mocks.deleteUploadedFile.mockResolvedValue(false);

    await expect(action.run(uploadArgs)).rejects.toThrow(
      "Image upload cleanup failed",
    );
  });

  it("records delete intent on a live pending receipt without deleting anything", async () => {
    mocks.readAppState.mockResolvedValue({
      expiresAt: Date.now() + 60_000,
      filename: "figma-image.png",
      reservationId: "reservation-1",
      status: "pending",
    });

    await expect(
      action.run({
        cleanup: "delete",
        idempotencyKey: "fig-import:image-1",
      }),
    ).resolves.toEqual({
      idempotencyKey: "fig-import:image-1",
      deleted: false,
    });

    expect(mocks.compareAndSetAppState).toHaveBeenCalledWith(
      "file-upload-receipt:fig-import:image-1",
      expect.objectContaining({ status: "pending" }),
      expect.objectContaining({
        status: "pending",
        reservationId: "reservation-1",
        deleteRequested: true,
      }),
    );
    expect(mocks.deleteUploadedFile).not.toHaveBeenCalled();
  });

  describe("when delete was requested while the upload was in flight", () => {
    const key = "file-upload-receipt:fig-import:image-1";

    function markPendingAfterReservation() {
      mocks.readAppState.mockReset().mockImplementation(async () => {
        const reserved = mocks.compareAndSetAppState.mock.calls[0]?.[2];
        return reserved ? { ...reserved, deleteRequested: true } : null;
      });
      mocks.compareAndSetAppState
        .mockReset()
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false)
        .mockResolvedValue(true);
    }

    it("deletes the uploaded object and rejects instead of returning its URL", async () => {
      markPendingAfterReservation();
      mocks.deleteUploadedFile.mockResolvedValue(true);

      await expect(action.run(uploadArgs)).rejects.toMatchObject({
        statusCode: 409,
        message: "Image upload was deleted before the upload result returned.",
      });

      expect(mocks.deleteUploadedFile).toHaveBeenCalledWith("builder", {
        id: "asset-1",
        url: "https://cdn.builder.io/asset-1.png",
      });
      expect(mocks.compareAndSetAppState).toHaveBeenCalledWith(
        key,
        expect.objectContaining({ status: "pending", deleteRequested: true }),
        expect.objectContaining({ status: "deleting", id: "asset-1" }),
      );
      expect(mocks.compareAndSetAppState).toHaveBeenCalledWith(
        key,
        expect.objectContaining({ status: "deleting" }),
        null,
      );
    });

    it("keeps a retryable deleting receipt and rejects when the provider delete fails", async () => {
      markPendingAfterReservation();
      mocks.deleteUploadedFile.mockResolvedValue(false);

      await expect(action.run(uploadArgs)).rejects.toMatchObject({
        statusCode: 409,
        message: expect.stringContaining("still queued for retry"),
      });

      expect(mocks.compareAndSetAppState).toHaveBeenCalledWith(
        key,
        expect.objectContaining({ status: "deleting" }),
        expect.objectContaining({
          status: "deleting",
          id: "asset-1",
          url: "https://cdn.builder.io/asset-1.png",
          leaseExpiresAt: expect.any(Number),
        }),
      );
      expect(mocks.compareAndSetAppState).not.toHaveBeenCalledWith(
        key,
        expect.objectContaining({ status: "deleting" }),
        null,
      );
    });
  });

  it("marks a receipt committed instead of deleting it during release", async () => {
    mocks.readAppState.mockResolvedValue({
      filename: "figma-image.png",
      id: "asset-1",
      provider: "builder",
      status: "staged",
      url: "https://cdn.builder.io/asset-1.png",
    });

    await expect(
      action.run({
        cleanup: "release",
        idempotencyKey: "fig-import:image-1",
      }),
    ).resolves.toMatchObject({ released: true });

    expect(mocks.compareAndSetAppState).toHaveBeenCalledWith(
      "file-upload-receipt:fig-import:image-1",
      expect.objectContaining({ status: "staged" }),
      expect.objectContaining({ status: "committed" }),
    );
    expect(mocks.deleteUploadedFile).not.toHaveBeenCalled();
  });

  it("deletes a committed receipt when a completed import is rolled back", async () => {
    mocks.readAppState.mockResolvedValue({
      filename: "figma-image.png",
      id: "asset-1",
      provider: "builder",
      status: "committed",
      url: "https://cdn.builder.io/asset-1.png",
    });
    mocks.deleteUploadedFile.mockResolvedValue(true);

    await expect(
      action.run({
        cleanup: "delete",
        idempotencyKey: "fig-import:image-1",
      }),
    ).resolves.toMatchObject({ deleted: true });

    expect(mocks.deleteUploadedFile).toHaveBeenCalledWith("builder", {
      id: "asset-1",
      url: "https://cdn.builder.io/asset-1.png",
    });
  });

  it("commits every staged receipt in a completed import batch", async () => {
    const now = Date.now();
    mocks.appStateListByKeyPrefix.mockResolvedValue([
      {
        key: "file-upload-receipt:batch-1:figma-image.png",
        sessionId: "owner@example.com",
        value: {
          expiresAt: now + 1,
          filename: "figma-image.png",
          id: "asset-1",
          provider: "builder",
          status: "staged",
          url: "https://cdn.builder.io/asset-1.png",
        },
      },
    ]);

    await commitUploadReceiptsForImport("batch-1");

    expect(mocks.appStateCompareAndSet).toHaveBeenCalledWith(
      "owner@example.com",
      "file-upload-receipt:batch-1:figma-image.png",
      expect.objectContaining({ status: "staged" }),
      expect.objectContaining({ status: "committed" }),
    );
  });

  it("prunes expired staged receipts without deleting the provider object", async () => {
    const now = Date.now();
    mocks.appStateListByKeyPrefix.mockResolvedValue([
      {
        key: "file-upload-receipt:fig-import:image-1",
        sessionId: "owner@example.com",
        value: {
          expiresAt: now - 1,
          filename: "figma-image.png",
          id: "asset-1",
          provider: "builder",
          status: "staged",
          url: "https://cdn.builder.io/asset-1.png",
        },
      },
    ]);
    await expect(
      runUploadReceiptCleanupOnce({ force: true, now }),
    ).resolves.toMatchObject({ deleted: 0, failed: 0, released: 1, scanned: 1 });

    expect(mocks.deleteUploadedFile).not.toHaveBeenCalled();
    expect(mocks.appStateCompareAndSet).toHaveBeenCalledWith(
      "owner@example.com",
      "file-upload-receipt:fig-import:image-1",
      expect.objectContaining({ status: "staged" }),
      null,
    );
  });

  it("keeps an expired committed receipt as the explicit-delete handle", async () => {
    const now = Date.now();
    mocks.appStateListByKeyPrefix.mockResolvedValue([
      {
        key: "file-upload-receipt:fig-import:image-1",
        sessionId: "owner@example.com",
        value: {
          expiresAt: now - 1,
          filename: "figma-image.png",
          id: "asset-1",
          provider: "builder",
          status: "committed",
          url: "https://cdn.builder.io/asset-1.png",
        },
      },
    ]);

    await expect(
      runUploadReceiptCleanupOnce({ force: true, now }),
    ).resolves.toMatchObject({
      deleted: 0,
      failed: 0,
      released: 0,
      scanned: 1,
    });

    expect(mocks.appStateListByKeyPrefix).toHaveBeenCalledWith(
      "file-upload-receipt:",
      expect.any(Number),
      { excludeStatus: "committed" },
    );
    expect(mocks.appStateCompareAndSet).not.toHaveBeenCalled();
    expect(mocks.deleteUploadedFile).not.toHaveBeenCalled();
  });

  it("prunes a short-lived legacy staged receipt without deleting the provider object", async () => {
    const now = Date.now();
    mocks.appStateListByKeyPrefix.mockResolvedValue([
      {
        key: "file-upload-receipt:fig-import:image-1",
        sessionId: "owner@example.com",
        value: {
          expiresAt: now - 1,
          filename: "figma-image.png",
          id: "asset-1",
          provider: "builder",
          status: "staged",
          url: "https://cdn.builder.io/asset-1.png",
        },
      },
    ]);
    await expect(
      runUploadReceiptCleanupOnce({ force: true, now }),
    ).resolves.toMatchObject({
      deleted: 0,
      failed: 0,
      released: 1,
      scanned: 1,
    });

    expect(mocks.deleteUploadedFile).not.toHaveBeenCalled();
    expect(mocks.appStateCompareAndSet).toHaveBeenCalledWith(
      "owner@example.com",
      "file-upload-receipt:fig-import:image-1",
      expect.objectContaining({ status: "staged" }),
      null,
    );
  });

  it("reaps expired deleting receipts through the provider before deleting state", async () => {
    const now = Date.now();
    mocks.appStateListByKeyPrefix.mockResolvedValue([
      {
        key: "file-upload-receipt:fig-import:image-1",
        sessionId: "owner@example.com",
        value: {
          expiresAt: now - 1,
          leaseExpiresAt: now - 1,
          filename: "figma-image.png",
          id: "asset-1",
          provider: "builder",
          status: "deleting",
          url: "https://cdn.builder.io/asset-1.png",
        },
      },
    ]);
    mocks.deleteUploadedFile.mockResolvedValue(true);

    await expect(
      runUploadReceiptCleanupOnce({ force: true, now }),
    ).resolves.toMatchObject({ deleted: 1, failed: 0, scanned: 1 });

    expect(mocks.deleteUploadedFile).toHaveBeenCalledWith("builder", {
      id: "asset-1",
      url: "https://cdn.builder.io/asset-1.png",
    });
    expect(mocks.appStateCompareAndSet).toHaveBeenLastCalledWith(
      "owner@example.com",
      "file-upload-receipt:fig-import:image-1",
      expect.objectContaining({ status: "deleting" }),
      null,
    );
  });

  it("requeues a provider error and continues reaping the cleanup batch", async () => {
    const now = Date.now();
    mocks.appStateListByKeyPrefix.mockResolvedValue([
      {
        key: "file-upload-receipt:fig-import:first",
        sessionId: "owner@example.com",
        value: {
          expiresAt: now - 1,
          filename: "first.png",
          id: "asset-1",
          provider: "builder",
          leaseExpiresAt: now - 1,
          status: "deleting",
          url: "https://cdn.builder.io/asset-1.png",
        },
      },
      {
        key: "file-upload-receipt:fig-import:second",
        sessionId: "owner@example.com",
        value: {
          expiresAt: now - 1,
          filename: "second.png",
          id: "asset-2",
          provider: "builder",
          leaseExpiresAt: now - 1,
          status: "deleting",
          url: "https://cdn.builder.io/asset-2.png",
        },
      },
    ]);
    mocks.deleteUploadedFile
      .mockRejectedValueOnce(new Error("provider unavailable"))
      .mockResolvedValueOnce(true);

    await expect(
      runUploadReceiptCleanupOnce({ force: true, now }),
    ).resolves.toMatchObject({
      scanned: 2,
      deleted: 1,
      failed: 1,
    });

    expect(mocks.appStateCompareAndSet).toHaveBeenCalledWith(
      "owner@example.com",
      "file-upload-receipt:fig-import:first",
      expect.objectContaining({ status: "deleting" }),
      expect.objectContaining({
        status: "deleting",
        expiresAt: now + 15 * 60 * 1000,
        leaseExpiresAt: now + 15 * 60 * 1000,
      }),
    );
    expect(mocks.deleteUploadedFile).toHaveBeenCalledWith("builder", {
      id: "asset-2",
      url: "https://cdn.builder.io/asset-2.png",
    });
  });

  it("prunes expired receipt metadata while keeping uploaded bytes readable", async () => {
    const objects = new Map<string, Uint8Array>();
    const url = "https://cdn.example.test/asset-1.png";
    const key = "file-upload-receipt:fig-import:image-1";
    const sessionId = "owner@example.com";
    const receipts = new Map<string, Record<string, unknown>>();
    mocks.uploadFile.mockImplementation(async ({ data }) => {
      objects.set(url, data);
      return { id: "asset-1", provider: "builder", url };
    });
    mocks.deleteUploadedFile.mockImplementation(async (_provider, object) =>
      objects.delete(object.url),
    );
    mocks.compareAndSetAppState.mockImplementation(
      async (key, _previous, next) => {
        receipts.set(key, next);
        return true;
      },
    );
    mocks.appStateListByKeyPrefix.mockImplementation(async () =>
      Array.from(receipts, ([key, value]) => ({ key, sessionId, value })),
    );
    mocks.appStateCompareAndSet.mockImplementation(
      async (_sessionId, key, previous, next) => {
        if (receipts.get(key) !== previous) return false;
        if (next === null) receipts.delete(key);
        else receipts.set(key, next);
        return true;
      },
    );

    const uploaded = await action.run(uploadArgs);
    expect(uploaded).toMatchObject({ url });
    expect(receipts.has(key)).toBe(true);

    const cleanup = await runUploadReceiptCleanupOnce({
      force: true,
      now: Date.now() + 24 * 60 * 60 * 1000,
    });

    expect(receipts.has(key)).toBe(false);
    expect(objects.get(url)).toEqual(new Uint8Array([1]));
    expect(cleanup).toMatchObject({ scanned: 1, released: 1, failed: 0 });
    expect(mocks.deleteUploadedFile).not.toHaveBeenCalled();
  });
});
