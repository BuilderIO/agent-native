import { createServer } from "node:http";

import { describe, expect, it, vi } from "vitest";

describe("owned attachment connection-time SSRF policy", () => {
  it("blocks a hostname that resolves to a private address at connect time", async () => {
    let connectionCount = 0;
    const server = createServer((_request, response) => {
      response.end("unexpected request");
    });
    server.on("connection", () => {
      connectionCount += 1;
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );

    const findProviderMock = vi.fn().mockResolvedValue({ id: "owned-storage" });
    const preflightLookup = vi
      .fn()
      .mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
    const connectLookup = vi.fn(
      (
        _hostname: string,
        _options: unknown,
        callback: (
          error: NodeJS.ErrnoException | null,
          addresses: { address: string; family: number }[],
        ) => void,
      ) => callback(null, [{ address: "127.0.0.1", family: 4 }]),
    );
    vi.doMock("node:dns", () => ({ lookup: connectLookup }));
    vi.doMock("node:dns/promises", () => ({ lookup: preflightLookup }));
    vi.doMock("./registry.js", () => ({
      findFileUploadProviderOwningUrl: findProviderMock,
    }));
    vi.resetModules();

    try {
      const { hydrateOwnedImageUrl } = await import("./owned-attachment.js");
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Test server did not expose a TCP port.");
      }

      await expect(
        hydrateOwnedImageUrl(
          `https://rebind.example.com:${address.port}/image.png`,
          "image/png",
        ),
      ).resolves.toEqual({ kind: "failed", code: "fetch-failed" });
      expect(preflightLookup).toHaveBeenCalledTimes(1);
      expect(connectLookup).toHaveBeenCalledTimes(1);
      expect(connectionCount).toBe(0);
    } finally {
      vi.doUnmock("node:dns");
      vi.doUnmock("node:dns/promises");
      vi.doUnmock("./registry.js");
      vi.resetModules();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });
});
