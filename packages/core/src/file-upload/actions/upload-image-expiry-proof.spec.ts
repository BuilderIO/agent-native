import { describe, expect, it, vi } from "vitest";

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
  appStateGet: vi.fn(),
  appStateListByKeyPrefix: mocks.appStateListByKeyPrefix,
}));
vi.mock("../registry.js", () => ({
  deleteUploadedFile: mocks.deleteUploadedFile,
  uploadFile: mocks.uploadFile,
}));

import { runUploadReceiptCleanupOnce } from "./upload-image.js";

describe("expired staged upload receipts", () => {
  it("commits the receipt without deleting the uploaded object", async () => {
    const now = Date.now();
    const value = {
      expiresAt: now - 1,
      filename: "report-image.png",
      id: "asset-1",
      provider: "builder",
      status: "staged",
      url: "https://cdn.builder.io/asset-1.png",
    };
    mocks.appStateCompareAndSet.mockResolvedValue(true);
    mocks.appStateListByKeyPrefix.mockResolvedValue([
      {
        key: "file-upload-receipt:report-image",
        sessionId: "owner@example.com",
        value,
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
      "file-upload-receipt:report-image",
      value,
      expect.objectContaining({
        status: "committed",
        expiresAt: now + 24 * 60 * 60 * 1000,
      }),
    );
  });
});
