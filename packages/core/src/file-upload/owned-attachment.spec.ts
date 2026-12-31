import { randomFillSync } from "node:crypto";

import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MAX_INLINE_IMAGE_BASE64_CHARS } from "./inline-attachment-limits.js";
import {
  describeOwnedImageReadFailure,
  hydrateOwnedFileUrl,
  hydrateOwnedImageUrl,
  MAX_OWNED_IMAGE_FETCH_BYTES,
} from "./owned-attachment.js";
import { JPEG_BASE64 } from "./test-image-fixtures.js";

const findProviderMock = vi.hoisted(() => vi.fn());
const ssrfSafeFetchMock = vi.hoisted(() => vi.fn());

vi.mock("./registry.js", () => ({
  findFileUploadProviderOwningUrl: findProviderMock,
}));

vi.mock("../extensions/url-safety.js", () => ({
  ssrfSafeFetch: ssrfSafeFetchMock,
}));

ssrfSafeFetchMock.mockImplementation((url: string, init?: RequestInit) =>
  fetch(url, init),
);

describe("hydrateOwnedFileUrl", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("charges text to its own pool so it cannot starve sibling images", async () => {
    findProviderMock.mockResolvedValue({ id: "owned-storage" });
    const markdown = "x".repeat(2 * 1024 * 1024);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(markdown, {
            status: 200,
            headers: { "content-type": "text/markdown" },
          }),
      ),
    );
    const budget = {
      deadlineAt: Date.now() + 5_000,
      remainingCandidates: 6,
      remainingBytes: 1_000,
      remainingTextBytes: 8 * 1024 * 1024,
    };

    await expect(
      hydrateOwnedFileUrl(
        "https://storage.example/DESIGN.md",
        "text/markdown",
        "DESIGN.md",
        budget,
      ),
    ).resolves.toMatchObject({ kind: "hydrated" });
    expect(budget.remainingBytes).toBe(1_000);
    expect(budget.remainingTextBytes).toBe(6 * 1024 * 1024);
  });

  it("uses the guarded fetch and keeps provider-trusted private origins", async () => {
    findProviderMock.mockResolvedValue({
      id: "owned-storage",
      trustedPrivateOriginsForOwnedUrl: async () => ["https://10.0.0.5"],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("private bucket doc", {
            status: 200,
            headers: { "content-type": "text/markdown" },
          }),
      ),
    );

    await expect(
      hydrateOwnedFileUrl(
        "https://10.0.0.5/uploads/private.md",
        "text/markdown",
        "private.md",
      ),
    ).resolves.toMatchObject({ kind: "hydrated" });
    expect(ssrfSafeFetchMock).toHaveBeenCalledWith(
      "https://10.0.0.5/uploads/private.md",
      expect.objectContaining({
        method: "GET",
        credentials: "omit",
        redirect: "manual",
      }),
      expect.objectContaining({
        followRedirects: false,
        allowedPrivateOrigins: ["https://10.0.0.5"],
      }),
    );
  });

  it("keeps a declared text type when storage reports a non-text one", async () => {
    findProviderMock.mockResolvedValue({ id: "owned-storage" });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("#!/bin/sh\necho hi\n", {
            status: 200,
            headers: { "content-type": "application/x-sh" },
          }),
      ),
    );

    await expect(
      hydrateOwnedFileUrl(
        "https://storage.example/deploy.sh",
        "text/plain",
        "deploy.sh",
      ),
    ).resolves.toMatchObject({ kind: "hydrated", mediaType: "text/plain" });
  });
});

describe("hydrateOwnedImageUrl", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("fails closed when the guarded fetch blocks the connection", async () => {
    findProviderMock.mockResolvedValue({ id: "owned-storage" });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    ssrfSafeFetchMock.mockRejectedValueOnce(
      new Error("SSRF blocked: refusing to fetch private/internal address"),
    );

    await expect(
      hydrateOwnedImageUrl("https://rebind.example/image.png", "image/png"),
    ).resolves.toEqual({ kind: "failed", code: "fetch-failed" });
    expect(ssrfSafeFetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not fetch a URL without a configured storage owner", async () => {
    findProviderMock.mockResolvedValue(null);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      hydrateOwnedImageUrl("https://external.example/image.png", "image/png"),
    ).resolves.toEqual({ kind: "unowned", code: "unowned-url" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects redirects without following them", async () => {
    findProviderMock.mockResolvedValue({ id: "owned-storage" });
    const fetchMock = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://169.254.169.254/latest/meta-data" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      hydrateOwnedImageUrl("https://storage.example/image.png", "image/png"),
    ).resolves.toEqual({ kind: "failed", code: "redirect-rejected" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      redirect: "manual",
      credentials: "omit",
      method: "GET",
    });
    expect(fetchMock.mock.calls[0]?.[1]).not.toHaveProperty("Authorization");
  });

  it("rejects oversized streamed bodies even without Content-Length", async () => {
    findProviderMock.mockResolvedValue({ id: "owned-storage" });
    const fetchMock = vi.fn(
      async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(
                new Uint8Array(MAX_OWNED_IMAGE_FETCH_BYTES + 1),
              );
              controller.close();
            },
          }),
          { headers: { "content-type": "image/png" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      hydrateOwnedImageUrl("https://storage.example/image.png", "image/png"),
    ).resolves.toEqual({ kind: "failed", code: "image-too-large" });
  });

  it("hydrates a storage image above the inline limit so it can be downscaled", async () => {
    findProviderMock.mockResolvedValue({ id: "owned-storage" });
    const png = await sharp(randomFillSync(new Uint8Array(1500 * 1500 * 3)), {
      raw: { width: 1500, height: 1500, channels: 3 },
    })
      .png({ compressionLevel: 0 })
      .toBuffer();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(png, { headers: { "content-type": "image/png" } }),
      ),
    );

    const result = await hydrateOwnedImageUrl(
      "https://storage.example/image.png",
      "image/png",
    );

    expect(result).toMatchObject({ kind: "hydrated", mediaType: "image/png" });
    expect(
      result.kind === "hydrated" ? result.dataUrl.length : 0,
    ).toBeGreaterThan(MAX_INLINE_IMAGE_BASE64_CHARS);
  });

  it("charges successful reads to a shared aggregate byte budget", async () => {
    findProviderMock.mockResolvedValue({ id: "owned-storage" });
    const jpegBytes = Buffer.from(JPEG_BASE64, "base64");
    const budget = {
      deadlineAt: Date.now() + 5_000,
      remainingBytes: jpegBytes.byteLength + 4,
    };
    const cancelMock = vi.fn();
    let requestCount = 0;
    const fetchMock = vi.fn(async () => {
      requestCount += 1;
      if (requestCount > 1) {
        return new Response(
          new ReadableStream<Uint8Array>({ cancel: cancelMock }),
          {
            headers: {
              "content-type": "image/jpeg",
              "content-length": String(jpegBytes.byteLength),
            },
          },
        );
      }
      return new Response(jpegBytes, {
        headers: {
          "content-type": "image/jpeg",
          "content-length": String(jpegBytes.byteLength),
        },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      hydrateOwnedImageUrl(
        "https://storage.example/first.jpg",
        "image/jpeg",
        budget,
      ),
    ).resolves.toMatchObject({ kind: "hydrated" });
    expect(budget.remainingBytes).toBe(4);

    await expect(
      hydrateOwnedImageUrl(
        "https://storage.example/second.jpg",
        "image/jpeg",
        budget,
      ),
    ).resolves.toEqual({ kind: "failed", code: "request-byte-limit" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(budget.remainingBytes).toBe(4);
  });

  it("cancels the ownership provider check when the request aborts", async () => {
    const controller = new AbortController();
    let notifyOwnershipCheckStarted!: () => void;
    const ownershipCheckStarted = new Promise<void>((resolve) => {
      notifyOwnershipCheckStarted = resolve;
    });
    let ownershipSignal: AbortSignal | undefined;
    findProviderMock.mockImplementation(
      (_url: string, signal?: AbortSignal) =>
        new Promise((resolve) => {
          ownershipSignal = signal;
          notifyOwnershipCheckStarted();
          signal?.addEventListener("abort", () => resolve(null), {
            once: true,
          });
        }),
    );
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const pending = hydrateOwnedImageUrl(
      "https://storage.example/image.png",
      "image/png",
      undefined,
      controller.signal,
    );
    await ownershipCheckStarted;
    controller.abort();

    await expect(pending).resolves.toEqual({
      kind: "failed",
      code: "request-time-limit",
    });
    expect(ownershipSignal?.aborted).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cancels a body reader when its signal aborts before listener registration", async () => {
    const controller = new AbortController();
    const cancelReader = vi.fn(async () => {});
    const releaseReader = vi.fn();
    const body = {
      cancel: vi.fn(async () => {}),
      getReader: () => {
        controller.abort();
        return {
          cancel: cancelReader,
          read: vi.fn(),
          releaseLock: releaseReader,
        };
      },
    };
    findProviderMock.mockResolvedValue({ id: "owned-storage" });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          ({
            ok: true,
            status: 200,
            headers: new Headers(),
            body,
          }) as unknown as Response,
      ),
    );

    await expect(
      hydrateOwnedImageUrl(
        "https://storage.example/image.png",
        "image/png",
        undefined,
        controller.signal,
      ),
    ).resolves.toEqual({ kind: "failed", code: "request-time-limit" });
    expect(cancelReader).toHaveBeenCalledOnce();
    expect(releaseReader).toHaveBeenCalledOnce();
  });

  it("uses one absolute deadline across successive image reads", async () => {
    vi.useFakeTimers();
    findProviderMock.mockResolvedValue({ id: "owned-storage" });
    const budget = {
      deadlineAt: Date.now() + 100,
      remainingBytes: 10_000,
    };
    let notifyFetchStarted: (() => void) | undefined;
    const fetchStarted = new Promise<void>((resolve) => {
      notifyFetchStarted = resolve;
    });
    const fetchMock = vi.fn(
      async (_url: URL, init: RequestInit) =>
        await new Promise<Response>((_resolve, reject) => {
          notifyFetchStarted?.();
          init.signal?.addEventListener(
            "abort",
            () => reject(new Error("aborted")),
            { once: true },
          );
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const slowRead = hydrateOwnedImageUrl(
      "https://storage.example/slow.jpg",
      "image/jpeg",
      budget,
    );
    await fetchStarted;
    await vi.advanceTimersByTimeAsync(100);
    await expect(slowRead).resolves.toEqual({
      kind: "failed",
      code: "request-time-limit",
    });
    await expect(
      hydrateOwnedImageUrl(
        "https://storage.example/next.jpg",
        "image/jpeg",
        budget,
      ),
    ).resolves.toEqual({ kind: "failed", code: "request-time-limit" });
    expect(findProviderMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("requires a valid HTTPS URL without embedded credentials or fragments", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      hydrateOwnedImageUrl("http://storage.example/image.png", "image/png"),
    ).resolves.toEqual({ kind: "failed", code: "invalid-url" });
    await expect(
      hydrateOwnedImageUrl(
        "https://user:pass@storage.example/image.png",
        "image/png",
      ),
    ).resolves.toEqual({ kind: "failed", code: "invalid-url" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(findProviderMock).not.toHaveBeenCalled();
  });
});

describe("describeOwnedImageReadFailure", () => {
  it("names the upload cap in megabytes for oversized images", () => {
    expect(describeOwnedImageReadFailure("image-too-large")).toBe(
      "the image exceeds the 25 MB upload limit",
    );
  });
});
