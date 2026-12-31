import { createServer } from "node:http";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createSsrfSafeDispatcher,
  isBlockedExtensionUrl,
  isBlockedExtensionUrlWithDns,
  isMissingCoreUndiciModuleError,
  ssrfSafeFetch,
} from "./url-safety.js";

type DispatcherOptions = {
  connect: {
    lookup: (
      hostname: string,
      options: { all?: boolean },
      callback: (
        error: NodeJS.ErrnoException | null,
        addresses: { address: string; family: number }[],
      ) => void,
    ) => void;
  };
};

describe("createSsrfSafeDispatcher", () => {
  it.each([
    "::7f00:1",
    "64:ff9b::a9fe:a9fe",
    "64:ff9b:1:a9fe:a9:fe00::",
    "2002:a9fe:a9fe::",
  ])(
    "blocks transition IPv6 addresses at connect time: %s",
    async (address) => {
      let dispatcherOptions: DispatcherOptions | undefined;
      const connectLookup = vi.fn<DispatcherOptions["connect"]["lookup"]>(
        (_hostname, _options, callback) =>
          callback(null, [{ address, family: 6 }]),
      );
      class MockAgent {
        dispatch = vi.fn();

        constructor(options: DispatcherOptions) {
          dispatcherOptions = options;
        }
      }
      const Agent = vi.fn(MockAgent);
      vi.doMock("@agent-native/core-undici", () => ({ Agent }));
      vi.doMock("undici", () => ({ Agent }));
      vi.doMock("node:dns", () => ({ lookup: connectLookup }));
      vi.resetModules();

      try {
        const mod = await import("./url-safety.js");
        await mod.createSsrfSafeDispatcher();
        if (!dispatcherOptions) {
          throw new Error("Dispatcher options were not captured.");
        }
        const callback = vi.fn();
        dispatcherOptions.connect.lookup(
          "attacker.example.com",
          { all: true },
          callback,
        );

        expect(callback).toHaveBeenCalledWith(
          expect.objectContaining({ code: "EAI_BLOCKED" }),
        );
        expect(connectLookup).toHaveBeenCalledTimes(1);
      } finally {
        vi.doUnmock("@agent-native/core-undici");
        vi.doUnmock("undici");
        vi.doUnmock("node:dns");
        vi.resetModules();
      }
    },
  );

  it("loads the packaged server dispatcher instead of falling back to bare fetch", async () => {
    await expect(createSsrfSafeDispatcher()).resolves.toMatchObject({
      dispatch: expect.any(Function),
    });
  });

  it("reuses private-origin dispatchers for each configured destination origin", async () => {
    const origin = "http://127.0.0.1:43123";
    const otherOrigin = "http://127.0.0.1:43124";
    const first = await createSsrfSafeDispatcher([origin], `${origin}/first`, {
      required: true,
    });
    const sameDestination = await createSsrfSafeDispatcher(
      [origin, otherOrigin],
      `${origin}/second`,
      { required: true },
    );
    const otherDestination = await createSsrfSafeDispatcher(
      [origin, otherOrigin],
      `${otherOrigin}/third`,
      { required: true },
    );
    const publicDestination = await createSsrfSafeDispatcher(
      [origin, otherOrigin],
      "https://provider.example.invalid/fourth",
      { required: true },
    );

    expect(sameDestination).toBe(first);
    expect(otherDestination).not.toBe(first);
    expect(publicDestination).not.toBe(first);
  });

  it("reuses one dispatcher for required requests without private-origin exceptions", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);
    try {
      await ssrfSafeFetch(
        "https://93.184.216.34/first",
        {},
        {
          requireDispatcher: true,
        },
      );
      await ssrfSafeFetch(
        "https://93.184.216.34/second",
        {},
        {
          requireDispatcher: true,
        },
      );

      const first = (
        fetchMock.mock.calls[0]?.[1] as RequestInit & {
          dispatcher?: unknown;
        }
      )?.dispatcher;
      const second = (
        fetchMock.mock.calls[1]?.[1] as RequestInit & {
          dispatcher?: unknown;
        }
      )?.dispatcher;
      expect(first).toBeDefined();
      expect(second).toBe(first);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("blocks a public hostname that resolves privately at connect time", async () => {
    let requestCount = 0;
    const server = createServer((_request, response) => {
      requestCount += 1;
      response.end("unexpected request");
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );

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
    vi.resetModules();

    try {
      const mod = await import("./url-safety.js");
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Test server did not expose a TCP port.");
      }

      const error = await mod
        .ssrfSafeFetch(
          `http://rebind.example.com:${address.port}/secret`,
          {},
          { requireDispatcher: true },
        )
        .then(
          () => null,
          (cause: unknown) => cause,
        );

      const messages: string[] = [];
      for (let cause = error; cause instanceof Error; cause = cause.cause) {
        messages.push(cause.message);
      }
      expect(messages.join("\n")).toContain(
        "rebind.example.com resolved to private address 127.0.0.1",
      );
      expect(preflightLookup).toHaveBeenCalledTimes(1);
      expect(connectLookup).toHaveBeenCalledTimes(1);
      expect(requestCount).toBe(0);
    } finally {
      vi.doUnmock("node:dns");
      vi.doUnmock("node:dns/promises");
      vi.resetModules();
      await new Promise<void>((resolve, reject) =>
        server.close((closeError) =>
          closeError ? reject(closeError) : resolve(),
        ),
      );
    }
  });

  it("rejects requests when the dispatcher is unavailable", async () => {
    vi.doMock("node:dns", () => {
      throw new Error("node:dns unavailable");
    });
    vi.doMock("node:dns/promises", () => ({
      lookup: vi
        .fn()
        .mockResolvedValue([{ address: "93.184.216.34", family: 4 }]),
    }));
    vi.resetModules();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    try {
      const mod = await import("./url-safety.js");
      await expect(mod.createSsrfSafeDispatcher()).rejects.toThrow(
        /dispatcher could not be loaded/,
      );
      await expect(
        mod.createSsrfSafeDispatcher([], undefined, { required: true }),
      ).rejects.toThrow(/dispatcher could not be loaded/);
      await expect(
        mod.ssrfSafeFetch("https://example.com/data"),
      ).rejects.toThrow(/dispatcher could not be loaded/);
      await expect(
        mod.ssrfSafeFetch(
          "https://example.com/data",
          {},
          { requireDispatcher: false },
        ),
      ).rejects.toThrow(/dispatcher could not be loaded/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock("node:dns");
      vi.doUnmock("node:dns/promises");
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });

  it("allows a configured loopback hostname at its exact port through the real dispatcher", async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { "content-type": "text/plain" });
      response.end("ok");
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    try {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Test server did not expose a TCP port.");
      }
      const origin = `http://localhost:${address.port}`;
      const response = await ssrfSafeFetch(
        `${origin}/health`,
        {},
        {
          allowedPrivateOrigins: [origin],
        },
      );
      await expect(response.text()).resolves.toBe("ok");
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });
});

describe("isBlockedExtensionUrl", () => {
  it.each([
    "http://127.0.0.1/",
    "http://10.0.0.1/",
    "http://172.31.255.255/",
    "http://192.168.1.1/",
    "http://169.254.169.254/",
    "http://100.64.0.1/",
    "http://192.0.2.1/",
    "http://198.18.0.1/",
    "http://198.51.100.1/",
    "http://203.0.113.1/",
    "http://224.0.0.1/",
    "http://[::1]/",
    "http://[fc00::1]/",
    "http://[fe80::1]/",
    "http://[ff00::1]/",
    "http://[::ffff:7f00:1]/",
    "http://[0:0:0:0:0:ffff:7f00:1]/",
    "http://[::7f00:1]/",
    "http://[64:ff9b::a9fe:a9fe]/",
    "http://[64:ff9b:1:a9fe:a9:fe00::]/",
    "http://[2002:a9fe:a9fe::]/",
    "https://127.0.0.1.nip.io/",
    "https://169.254.169.254.nip.io/",
    "http://metadata.google.internal/",
  ])("blocks non-public target %s", (url) => {
    expect(isBlockedExtensionUrl(url)).toBe(true);
  });

  it("allows ordinary public HTTP origins", () => {
    expect(isBlockedExtensionUrl("https://93.184.216.34/api")).toBe(false);
    expect(isBlockedExtensionUrl("https://example.com/api")).toBe(false);
    expect(isBlockedExtensionUrl("https://[2606:4700:4700::1111]/")).toBe(
      false,
    );
    expect(isBlockedExtensionUrl("http://192.0.1.1/")).toBe(false);
    expect(isBlockedExtensionUrl("https://fc.example.com/")).toBe(false);
  });
});

describe("isBlockedExtensionUrlWithDns (DNS rebinding guard)", () => {
  it.each([
    "::7f00:1",
    "64:ff9b::a9fe:a9fe",
    "64:ff9b:1:a9fe:a9:fe00::",
    "2002:a9fe:a9fe::",
  ])(
    "blocks a public hostname resolving to transition IPv6 %s",
    async (address) => {
      vi.doMock("node:dns/promises", () => ({
        lookup: async () => [{ address, family: 6 }],
      }));
      vi.resetModules();
      try {
        const mod = await import("./url-safety.js");
        await expect(
          mod.isBlockedExtensionUrlWithDns("https://attacker.example.com/"),
        ).resolves.toBe(true);
      } finally {
        vi.doUnmock("node:dns/promises");
        vi.resetModules();
      }
    },
  );

  it("blocks a public hostname that resolves to a private IP", async () => {
    vi.doMock("node:dns/promises", () => ({
      lookup: async () => [{ address: "169.254.169.254", family: 4 }],
    }));
    vi.resetModules();
    const mod = await import("./url-safety.js");
    expect(
      await mod.isBlockedExtensionUrlWithDns("https://attacker.example.com/"),
    ).toBe(true);
    vi.doUnmock("node:dns/promises");
    vi.resetModules();
  });

  it("blocks even when one of multiple resolved IPs is private", async () => {
    vi.doMock("node:dns/promises", () => ({
      lookup: async () => [
        { address: "93.184.216.34", family: 4 },
        { address: "10.0.0.1", family: 4 },
      ],
    }));
    vi.resetModules();
    const mod = await import("./url-safety.js");
    expect(await mod.isBlockedExtensionUrlWithDns("https://example.com/")).toBe(
      true,
    );
    vi.doUnmock("node:dns/promises");
    vi.resetModules();
  });

  it("blocks a hostname when DNS lookup fails", async () => {
    vi.doMock("node:dns/promises", () => ({
      lookup: async () => {
        throw new Error("DNS unavailable");
      },
    }));
    vi.resetModules();
    try {
      const mod = await import("./url-safety.js");
      expect(
        await mod.isBlockedExtensionUrlWithDns("https://example.com/"),
      ).toBe(true);
    } finally {
      vi.doUnmock("node:dns/promises");
      vi.resetModules();
    }
  });

  it("allows a hostname that resolves to a public IP", async () => {
    vi.doMock("node:dns/promises", () => ({
      lookup: async () => [{ address: "93.184.216.34", family: 4 }],
    }));
    vi.resetModules();
    const mod = await import("./url-safety.js");
    expect(await mod.isBlockedExtensionUrlWithDns("https://example.com/")).toBe(
      false,
    );
    vi.doUnmock("node:dns/promises");
    vi.resetModules();
  });
});

describe("ssrfSafeFetch per-hop policies", () => {
  const httpsOrigin = "https://93.184.216.34/image.png";
  const httpOrigin = "http://93.184.216.34/image.png";

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    "http://[::7f00:1]/",
    "http://[64:ff9b::a9fe:a9fe]/",
    "http://[64:ff9b:1:a9fe:a9:fe00::]/",
    "http://[2002:a9fe:a9fe::]/",
  ])(
    "rejects private transition IPv6 targets before fetch: %s",
    async (url) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      await expect(ssrfSafeFetch(url)).rejects.toThrow(
        /SSRF blocked: refusing to fetch private\/internal address/,
      );
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("allows a normal public IPv6 URL through the SSRF guard", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      ssrfSafeFetch("https://[2606:4700:4700::1111]/"),
    ).resolves.toMatchObject({ status: 200 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a non-HTTPS initial URL before any request is sent", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      ssrfSafeFetch(httpOrigin, {}, { httpsOnly: true }),
    ).rejects.toThrow(/SSRF blocked: refusing to fetch non-HTTPS/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an HTTPS→HTTP redirect downgrade before following it", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(null, { status: 302, headers: { location: httpOrigin } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      ssrfSafeFetch(httpsOrigin, {}, { httpsOnly: true }),
    ).rejects.toThrow(/SSRF blocked: refusing to fetch non-HTTPS/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(httpsOrigin);
  });

  it("still follows HTTP redirects when httpsOnly is not set", async () => {
    const redirectResponse = new Response("moved", {
      status: 302,
      headers: { location: httpOrigin },
    });
    const fetchMock = vi.fn(async (url: string) =>
      url === httpsOrigin
        ? redirectResponse
        : new Response("ok", { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const response = await ssrfSafeFetch(httpsOrigin);
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(redirectResponse.bodyUsed).toBe(true);
  });

  it("preserves request data on same-origin 307 redirects", async () => {
    const redirectUrl = "https://93.184.216.34/next";
    const fetchMock = vi.fn(async (url: string) =>
      url === httpsOrigin
        ? new Response(null, {
            status: 307,
            headers: { location: redirectUrl },
          })
        : new Response("ok", { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      ssrfSafeFetch(httpsOrigin, {
        method: "POST",
        headers: {
          Authorization: "Bearer example-token",
          "Content-Type": "text/plain",
        },
        body: "same-origin payload",
      }),
    ).resolves.toMatchObject({ status: 200 });

    const redirectedRequest = fetchMock.mock.calls[1]?.[1] as
      | RequestInit
      | undefined;
    expect(redirectedRequest?.method).toBe("POST");
    expect(redirectedRequest?.body).toBe("same-origin payload");
    expect(new Headers(redirectedRequest?.headers).get("authorization")).toBe(
      "Bearer example-token",
    );
  });

  it("reports a same-origin redirect that requires replaying a stream", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(null, { status: 307, headers: { location: "/next" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      ssrfSafeFetch(httpsOrigin, {
        method: "POST",
        body: new Blob(["example upload"]).stream(),
      }),
    ).rejects.toThrow("Cannot replay a one-shot streamed request body");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    { status: 301, method: "POST" },
    { status: 302, method: "POST" },
    { status: 303, method: "PUT" },
  ])(
    "rewrites cross-origin $status $method redirects to GET and allowlists headers",
    async ({ status, method }) => {
      const redirectUrl = "https://93.184.216.35/image.png";
      const fetchMock = vi.fn(async (url: string) =>
        url === httpsOrigin
          ? new Response(null, {
              status,
              headers: { location: redirectUrl },
            })
          : new Response("ok", { status: 200 }),
      );
      vi.stubGlobal("fetch", fetchMock);

      await expect(
        ssrfSafeFetch(httpsOrigin, {
          method,
          headers: {
            Authorization: "Bearer example-token",
            Cookie: "session=example-cookie",
            "Proxy-Authorization": "Bearer example-proxy-token",
            "X-API-Key": "example-api-key",
            "X-Request-Id": "example-request",
            Accept: "image/png",
            "Content-Type": "application/json",
          },
          body: "sensitive payload",
        }),
      ).resolves.toMatchObject({ status: 200 });

      const originalRequest = fetchMock.mock.calls[0]?.[1] as
        | RequestInit
        | undefined;
      expect(originalRequest?.method).toBe(method);
      expect(originalRequest?.body).toBe("sensitive payload");

      const redirectedRequest = fetchMock.mock.calls[1]?.[1] as
        | RequestInit
        | undefined;
      expect(redirectedRequest?.method).toBe("GET");
      expect(redirectedRequest?.body).toBeUndefined();
      const redirectedHeaders = new Headers(redirectedRequest?.headers);
      expect(redirectedHeaders.get("authorization")).toBeNull();
      expect(redirectedHeaders.get("cookie")).toBeNull();
      expect(redirectedHeaders.get("proxy-authorization")).toBeNull();
      expect(redirectedHeaders.get("x-api-key")).toBeNull();
      expect(redirectedHeaders.get("x-request-id")).toBeNull();
      expect(redirectedHeaders.get("content-type")).toBeNull();
      expect(redirectedHeaders.get("accept")).toBe("image/png");
    },
  );

  it.each([307, 308])(
    "does not follow cross-origin %s redirects with a non-GET method",
    async (status) => {
      const redirectResponse = new Response(null, {
        status,
        headers: { location: "https://93.184.216.35/other" },
      });
      const fetchMock = vi.fn(async () => redirectResponse);
      vi.stubGlobal("fetch", fetchMock);

      await expect(
        ssrfSafeFetch(httpsOrigin, {
          method: "POST",
          body: "sensitive payload",
        }),
      ).rejects.toThrow(/cross-origin redirect with a non-GET request/);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it("can return a validated redirect for a caller with its own redirect policy", async () => {
    const redirectResponse = new Response("moved", {
      status: 302,
      headers: { location: httpOrigin },
    });
    const fetchMock = vi.fn(async () => redirectResponse);
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      ssrfSafeFetch(httpsOrigin, {}, { followRedirects: false }),
    ).resolves.toBe(redirectResponse);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(redirectResponse.bodyUsed).toBe(false);
  });

  it("rejects a redirect to a private literal before making the second request", async () => {
    const redirectResponse = new Response(null, {
      status: 302,
      headers: { location: "http://127.0.0.1:43123/secret" },
    });
    const fetchMock = vi.fn(async () => redirectResponse);
    vi.stubGlobal("fetch", fetchMock);

    await expect(ssrfSafeFetch(httpsOrigin)).rejects.toThrow(
      /SSRF blocked: refusing to fetch private\/internal address/,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("allows configured loopback aliases without allowing an unconfigured port", async () => {
    const fetchMock = vi.fn(async () => new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      ssrfSafeFetch(
        "http://localhost:4123/health",
        {},
        { allowedPrivateOrigins: ["http://127.0.0.1:4123"] },
      ),
    ).resolves.toMatchObject({ status: 200 });
    await expect(
      ssrfSafeFetch(
        "http://localhost:4124/health",
        {},
        {
          allowedPrivateOrigins: ["http://127.0.0.1:4123"],
        },
      ),
    ).rejects.toThrow(/SSRF blocked/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a caller-disallowed redirect before forwarding sensitive request data", async () => {
    const redirectUrl = "https://93.184.216.35/steal";
    const redirectResponse = new Response("moved", {
      status: 302,
      headers: { location: redirectUrl },
    });
    const fetchMock = vi.fn(async () => redirectResponse);
    const assertUrlAllowed = vi.fn((url: string) => {
      if (url !== httpsOrigin) {
        throw new Error(`URL ${url} is not in the credential allowlist`);
      }
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      ssrfSafeFetch(
        httpsOrigin,
        {
          method: "POST",
          headers: { Authorization: "Bearer example-token" },
          body: "sensitive payload",
        },
        { assertUrlAllowed },
      ),
    ).rejects.toThrow(/not in the credential allowlist/);

    expect(assertUrlAllowed).toHaveBeenNthCalledWith(1, httpsOrigin);
    expect(assertUrlAllowed).toHaveBeenNthCalledWith(2, redirectUrl);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(httpsOrigin);
    expect(redirectResponse.bodyUsed).toBe(true);
  });
});

describe("isMissingCoreUndiciModuleError", () => {
  const moduleNotFound = (message: string) =>
    Object.assign(new Error(message), { code: "ERR_MODULE_NOT_FOUND" });

  it("allows fallback only when the dedicated Core package itself is absent", () => {
    expect(
      isMissingCoreUndiciModuleError(
        moduleNotFound(
          "Cannot find package '@agent-native/core-undici' imported from /srv/index.mjs",
        ),
      ),
    ).toBe(true);
  });

  it("allows fallback when Vite's dev module runner cannot find the dedicated Core package", () => {
    expect(
      isMissingCoreUndiciModuleError(
        moduleNotFound(
          "Cannot find module '@agent-native/core-undici' imported from '/repo/packages/core/src/extensions/url-safety.ts'",
        ),
      ),
    ).toBe(true);
  });

  it("does not fall back for a present Core package with a missing entry point", () => {
    expect(
      isMissingCoreUndiciModuleError(
        moduleNotFound(
          "Cannot find package '/srv/node_modules/@agent-native/core-undici/missing.js' imported from /srv/index.mjs",
        ),
      ),
    ).toBe(false);
  });

  it("does not fall back for a missing transitive ESM import inside Core's copy", () => {
    expect(
      isMissingCoreUndiciModuleError(
        moduleNotFound(
          "Cannot find module '/srv/node_modules/@agent-native/core-undici/lib/dep.js' imported from /srv/node_modules/@agent-native/core-undici/index.js",
        ),
      ),
    ).toBe(false);
  });

  it("does not fall back for a missing bare dependency of Core's copy", () => {
    expect(
      isMissingCoreUndiciModuleError(
        moduleNotFound(
          "Cannot find package 'some-other-package' imported from /srv/node_modules/@agent-native/core-undici/index.js",
        ),
      ),
    ).toBe(false);
  });

  it("does not fall back for unrelated errors or non-error values", () => {
    expect(
      isMissingCoreUndiciModuleError(
        new Error("Cannot find package '@agent-native/core-undici'"),
      ),
    ).toBe(false);
    expect(isMissingCoreUndiciModuleError(null)).toBe(false);
  });
});
