import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { builderFileUploadProvider } from "./builder.js";

const resolveBuilderCredentialsDetailedMock = vi.hoisted(() => vi.fn());
const resolveBuilderApiAuthorizationMock = vi.hoisted(() => vi.fn());
const resolveBuilderRequestAuthorizationMock = vi.hoisted(() => vi.fn());

vi.mock("../server/builder-api-auth.js", () => ({
  resolveBuilderApiAuthorizationWithSource: resolveBuilderApiAuthorizationMock,
  resolveBuilderRequestAuthorization: resolveBuilderRequestAuthorizationMock,
}));

vi.mock("../server/credential-provider.js", () => ({
  resolveBuilderCredentialsDetailed: resolveBuilderCredentialsDetailedMock,
}));

function jsonResponse(body: unknown, init?: { status?: number }): Response {
  return {
    ok: (init?.status ?? 200) < 400,
    status: init?.status ?? 200,
    statusText: "OK",
    headers: new Headers(),
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

function errorResponse(
  status: number,
  text = "",
  headers: Record<string, string> = {},
): Response {
  return {
    ok: false,
    status,
    statusText: `status ${status}`,
    headers: new Headers(headers),
    json: async () => ({}),
    text: async () => text,
  } as unknown as Response;
}

const GOOGLE_502_PAGE =
  "<!DOCTYPE html><html lang=en><title>Error 502 (Server Error)!!1</title><p>That's an error.</p><p>The server encountered a temporary error and could not complete your request. Please try again in 30 seconds.</p></html>";

describe("builderFileUploadProvider", () => {
  const originalEnv = { ...process.env };
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.BUILDER_APP_HOST;
    delete process.env.BUILDER_PUBLIC_APP_HOST;
    vi.clearAllMocks();
    vi.useFakeTimers();
    resolveBuilderCredentialsDetailedMock.mockResolvedValue({
      privateKey: "bpk-secret",
      publicKey: "public-key",
    });
    resolveBuilderApiAuthorizationMock.mockResolvedValue({
      authorization: "Bearer bpk-secret",
      source: "legacy",
    });
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "bpk-secret",
      authorization: "Bearer bpk-secret",
      source: "legacy",
      legacyPublicKey: "public-key",
    });
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    process.env = { ...originalEnv };
  });

  it("identifies as the builder provider and reports config from env", () => {
    expect(builderFileUploadProvider.id).toBe("builder");
    delete process.env.BUILDER_PRIVATE_KEY;
    expect(builderFileUploadProvider.isConfigured()).toBe(false);
    process.env.BUILDER_PRIVATE_KEY = "x";
    expect(builderFileUploadProvider.isConfigured()).toBe(true);
  });

  it("deletes uploaded Builder assets by URL", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));

    await expect(
      builderFileUploadProvider.delete!({
        url: "https://cdn.builder.io/api/v1/file/assets%2Fprivate.bin?token=x",
      }),
    ).resolves.toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    const parsed = new URL(url.toString());
    expect(parsed.pathname).toBe("/api/v1/assets/by-url");
    expect(parsed.searchParams.get("apiKey")).toBe("public-key");
    expect(parsed.searchParams.get("url")).toBe(
      "https://cdn.builder.io/api/v1/file/assets%2Fprivate.bin",
    );
    expect(init).toMatchObject({
      method: "DELETE",
      headers: { Authorization: "Bearer bpk-secret" },
    });
  });

  it("treats a missing Builder asset as already deleted", async () => {
    fetchMock.mockResolvedValue(errorResponse(404));

    await expect(
      builderFileUploadProvider.delete!({
        url: "https://cdn.builder.io/api/v1/file/assets%2Fmissing.bin",
      }),
    ).resolves.toBe(true);
  });

  it("deletes Builder assets with OAuth without legacy API key fields", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
      oauthScope: "user",
    });
    fetchMock.mockResolvedValue(jsonResponse({}));

    await expect(
      builderFileUploadProvider.delete!({
        url: "https://cdn.builder.io/api/v1/file/assets%2Fprivate.bin?token=x",
      }),
    ).resolves.toBe(true);

    expect(resolveBuilderRequestAuthorizationMock).toHaveBeenCalledWith({
      requiredScope: "builder:assets:write",
    });
    const [url, init] = fetchMock.mock.calls[0];
    const parsed = new URL(url.toString());
    expect(parsed.searchParams.has("apiKey")).toBe(false);
    expect(init).toMatchObject({
      method: "DELETE",
      headers: { Authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>" },
    });
  });

  it("throws when no Builder credential resolves", async () => {
    resolveBuilderApiAuthorizationMock.mockRejectedValue(
      new Error("Builder.io is not connected."),
    );
    await expect(
      builderFileUploadProvider.upload({ data: new Uint8Array([1]) }),
    ).rejects.toThrow(/Builder\.io is not connected/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts to the upload API with auth, name param, and bearer key", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ url: "https://cdn.builder.io/abc", id: "abc" }),
    );

    const result = await builderFileUploadProvider.upload({
      data: new Uint8Array([1, 2, 3]),
      filename: "photo.png",
      mimeType: "image/png",
    });

    expect(result).toEqual({
      url: "https://cdn.builder.io/abc",
      id: "abc",
      provider: "builder",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    const parsed = new URL(url.toString());
    expect(parsed.origin).toBe("https://builder.io");
    expect(parsed.pathname).toBe("/api/v1/upload");
    expect(parsed.searchParams.get("name")).toBe("photo.png");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer bpk-secret");
  });

  it("strips media-type parameters from the legacy upload Content-Type header", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ url: "https://cdn/x" }));

    await builderFileUploadProvider.upload({
      data: new Uint8Array([1]),
      mimeType: "image/png;charset=utf-8",
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers["Content-Type"]).toBe("image/png");
  });

  it("passes only stableUrl through the legacy upload path when requested", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ url: "https://cdn/x" }));

    await builderFileUploadProvider.upload({
      data: new Uint8Array([1]),
      mimeType: "image/png",
      stableUrl: true,
    });

    const [url] = fetchMock.mock.calls[0];
    const params = new URL(url.toString()).searchParams;
    expect(params.get("stableUrl")).toBe("true");
    expect(params.has("skipCompression")).toBe(false);
    expect(params.has("skipCompressionWait")).toBe(false);
  });

  it("passes record=false through the legacy upload path for internal artifacts", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ url: "https://cdn/x" }));

    await builderFileUploadProvider.upload({
      data: new Uint8Array([1]),
      mimeType: "image/png",
      recordAsset: false,
    });

    const [url] = fetchMock.mock.calls[0];
    expect(new URL(url.toString()).searchParams.get("record")).toBe("false");
  });

  it("routes video uploads through the signed URL path even when small", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          uploadUrl: "https://storage.example.com/upload",
          assetId: "asset-1",
          requiredHeaders: {
            "Content-Type": "video/webm",
            "x-goog-content-length-range": "0,3",
          },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({}, { status: 200 }))
      .mockResolvedValueOnce(
        jsonResponse({ url: "https://cdn.builder.io/video", id: "asset-1" }),
      );

    const result = await builderFileUploadProvider.upload({
      data: new Uint8Array([1, 2, 3]),
      filename: "clip.webm",
      mimeType: "video/webm;codecs=vp8,opus",
    });

    expect(result).toEqual({
      url: "https://cdn.builder.io/video",
      id: "asset-1",
      provider: "builder",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [signedUrl, signedInit] = fetchMock.mock.calls[0];
    expect(new URL(signedUrl.toString()).pathname).toBe(
      "/api/v1/upload/signed-url",
    );
    expect(JSON.parse(String(signedInit.body))).toMatchObject({
      fileName: "clip.webm",
      contentType: "video/webm",
      size: 3,
    });
    const [putUrl, putInit] = fetchMock.mock.calls[1];
    expect(putUrl).toBe("https://storage.example.com/upload");
    expect(putInit.method).toBe("PUT");
    expect(putInit.headers).toEqual({
      "Content-Type": "video/webm",
      "x-goog-content-length-range": "0,3",
    });
    expect(
      new URL(fetchMock.mock.calls[2][0].toString()).searchParams.has(
        "skipCompressionWait",
      ),
    ).toBe(false);
    expect(
      new URL(fetchMock.mock.calls[2][0].toString()).searchParams.has(
        "skipCompression",
      ),
    ).toBe(false);
  });

  it("refreshes the access token and retries once when the signed-URL request gets 401", async () => {
    resolveBuilderApiAuthorizationMock
      .mockResolvedValueOnce({
        authorization: "Bearer revoked-token",
        source: "oauth",
      })
      .mockResolvedValueOnce({
        authorization: "Bearer fresh-token",
        source: "oauth",
      });
    fetchMock
      .mockResolvedValueOnce(errorResponse(401, "Unauthorized"))
      .mockResolvedValueOnce(
        jsonResponse({
          uploadUrl: "https://storage.example.com/session",
          assetId: "asset-2",
          requiredHeaders: {},
        }),
      )
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: new Headers({ location: "https://storage.example.com/s/1" }),
        text: async () => "",
      } as unknown as Response);

    const session = await builderFileUploadProvider.resumable!.startSession(
      "rec.webm",
      "video/webm",
      1024,
    );

    expect(session.sessionId).toBe("https://storage.example.com/s/1");
    expect(resolveBuilderApiAuthorizationMock).toHaveBeenNthCalledWith(
      2,
      expect.any(String),
      { forceRefresh: true },
    );
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(
      "Bearer revoked-token",
    );
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe(
      "Bearer fresh-token",
    );
  });

  it("marks a 401 after a real refresh as rejected Builder credentials", async () => {
    resolveBuilderApiAuthorizationMock
      .mockResolvedValueOnce({
        authorization: "Bearer revoked-token",
        source: "oauth",
      })
      .mockResolvedValueOnce({
        authorization: "Bearer also-refused",
        source: "oauth",
      });
    fetchMock.mockResolvedValue(errorResponse(401, "Unauthorized"));

    await expect(
      builderFileUploadProvider.resumable!.startSession(
        "rec.webm",
        "video/webm",
        1024,
      ),
    ).rejects.toMatchObject({
      status: 401,
      errorCode: "builder_credentials_rejected",
      credentialSource: "oauth",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("marks a 401 as rejected credentials without resending when the refresh could not change the token", async () => {
    fetchMock.mockResolvedValue(errorResponse(401, "Unauthorized"));

    await expect(
      builderFileUploadProvider.resumable!.startSession(
        "rec.webm",
        "video/webm",
        1024,
      ),
    ).rejects.toMatchObject({
      status: 401,
      errorCode: "builder_credentials_rejected",
      credentialSource: "legacy",
    });
    expect(resolveBuilderApiAuthorizationMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("marks a rejected Builder key as a persistent authorization failure", async () => {
    resolveBuilderCredentialsDetailedMock.mockResolvedValue({
      privateKey: "btk-rejected-key",
      publicKey: "public-key",
    });
    resolveBuilderApiAuthorizationMock.mockResolvedValue({
      authorization: "Bearer btk-rejected-key",
      source: "legacy",
    });
    fetchMock.mockResolvedValue(errorResponse(401, "Unauthorized"));

    await expect(
      builderFileUploadProvider.resumable!.startSession(
        "rec.webm",
        "video/webm",
        1024,
      ),
    ).rejects.toMatchObject({
      status: 401,
      errorCode: "builder_credentials_rejected",
      credentialSource: "legacy",
    });
    expect(resolveBuilderApiAuthorizationMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refreshes and retries the small-file upload path on 401", async () => {
    resolveBuilderApiAuthorizationMock
      .mockResolvedValueOnce({
        authorization: "Bearer revoked-token",
        source: "oauth",
      })
      .mockResolvedValueOnce({
        authorization: "Bearer fresh-token",
        source: "oauth",
      });
    fetchMock
      .mockResolvedValueOnce(errorResponse(401, "Unauthorized"))
      .mockResolvedValueOnce(
        jsonResponse({ url: "https://cdn.builder.io/abc", id: "abc" }),
      );

    const result = await builderFileUploadProvider.upload({
      data: new Uint8Array([1, 2, 3]),
      filename: "photo.png",
      mimeType: "image/png",
    });

    expect(result.url).toBe("https://cdn.builder.io/abc");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(
      "Bearer revoked-token",
    );
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe(
      "Bearer fresh-token",
    );
  });

  it("includes the target space when uploading with a personal access token", async () => {
    resolveBuilderApiAuthorizationMock.mockResolvedValue({
      authorization: "Bearer btk-agent-native",
      source: "legacy",
    });
    resolveBuilderCredentialsDetailedMock.mockResolvedValue({
      privateKey: "btk-agent-native",
      publicKey: "space-agent-native",
    });
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          uploadUrl: "https://storage.example.com/upload",
          assetId: "asset-1",
          requiredHeaders: {},
        }),
      )
      .mockResolvedValueOnce(jsonResponse({}))
      .mockResolvedValueOnce(
        jsonResponse({ url: "https://cdn.builder.io/video", id: "asset-1" }),
      );

    await builderFileUploadProvider.upload({
      data: new Uint8Array([1, 2, 3]),
      filename: "clip.webm",
      mimeType: "video/webm",
    });

    expect(
      new URL(fetchMock.mock.calls[0][0].toString()).searchParams.get("apiKey"),
    ).toBe("space-agent-native");
    expect(
      new URL(fetchMock.mock.calls[2][0].toString()).searchParams.get("apiKey"),
    ).toBe("space-agent-native");
  });

  it.each([
    { privateKey: "btk-user", publicKey: "" },
    { privateKey: "btk-org", publicKey: "space-org" },
  ])(
    "types invalid upload configuration before contacting storage (%#)",
    async (credentials) => {
      resolveBuilderApiAuthorizationMock.mockResolvedValue({
        authorization: "Bearer btk-user",
        source: "legacy",
      });
      resolveBuilderCredentialsDetailedMock.mockResolvedValue(credentials);

      await expect(
        builderFileUploadProvider.upload({
          data: new Uint8Array([1]),
          filename: "clip.webm",
          mimeType: "video/webm",
        }),
      ).rejects.toMatchObject({ errorCode: "builder_storage_configuration" });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("rejects a credential scope mismatch instead of substituting another PAT", async () => {
    resolveBuilderApiAuthorizationMock.mockResolvedValue({
      authorization: "Bearer btk-user",
      source: "legacy",
    });
    resolveBuilderCredentialsDetailedMock.mockResolvedValue({
      privateKey: "btk-org",
      publicKey: "space-org",
    });

    await expect(
      builderFileUploadProvider.upload({
        data: new Uint8Array([1]),
        filename: "clip.webm",
        mimeType: "video/webm",
      }),
    ).rejects.toThrow(
      "Builder credential scope mismatch: the connection holding the upload space is not the one authorized for this request.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("propagates credential lookup failures instead of reporting a missing space", async () => {
    const lookupError = new Error("secrets store unavailable");
    resolveBuilderApiAuthorizationMock.mockResolvedValue({
      authorization: "Bearer btk-agent-native",
      source: "legacy",
    });
    resolveBuilderCredentialsDetailedMock.mockResolvedValue({
      privateKey: "btk-agent-native",
      publicKey: "space-agent-native",
      lookupFailed: true,
      cause: lookupError,
    });

    await expect(
      builderFileUploadProvider.upload({
        data: new Uint8Array([1]),
        filename: "clip.webm",
        mimeType: "video/webm",
      }),
    ).rejects.toBe(lookupError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cancels a resumable session so a hosted retry can restart it", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 499,
      statusText: "Client Closed Request",
      headers: new Headers(),
      text: async () => "",
    } as unknown as Response);

    await expect(
      builderFileUploadProvider.resumable!.abortSession!({
        sessionId: "https://storage.googleapis.com/session",
        meta: { assetId: "asset-1" },
      }),
    ).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      "https://storage.googleapis.com/session",
      expect.objectContaining({
        method: "DELETE",
        headers: { "Content-Length": "0" },
        body: expect.any(Uint8Array),
      }),
    );
  });

  it("passes only stableUrl through signed URL completion when requested", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          uploadUrl: "https://storage.example.com/upload",
          assetId: "asset-1",
          requiredHeaders: {
            "Content-Type": "video/webm",
            "x-goog-content-length-range": "0,3",
          },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({}, { status: 200 }))
      .mockResolvedValueOnce(
        jsonResponse({ url: "https://cdn.builder.io/video", id: "asset-1" }),
      );

    await builderFileUploadProvider.upload({
      data: new Uint8Array([1, 2, 3]),
      filename: "clip.webm",
      mimeType: "video/webm",
      stableUrl: true,
    });

    const completeUrl = new URL(fetchMock.mock.calls[2][0].toString());
    expect(completeUrl.pathname).toBe("/api/v1/upload/complete");
    expect(completeUrl.searchParams.get("stableUrl")).toBe("true");
    expect(completeUrl.searchParams.has("skipCompression")).toBe(false);
    expect(completeUrl.searchParams.has("skipCompressionWait")).toBe(false);
  });

  it("passes record=false through signed URL completion for internal artifacts", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          uploadUrl: "https://storage.example.com/upload",
          assetId: "asset-1",
          requiredHeaders: {
            "Content-Type": "video/webm",
            "x-goog-content-length-range": "0,3",
          },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({}, { status: 200 }))
      .mockResolvedValueOnce(
        jsonResponse({ url: "https://cdn.builder.io/video", id: "asset-1" }),
      );

    await builderFileUploadProvider.upload({
      data: new Uint8Array([1, 2, 3]),
      filename: "clip.webm",
      mimeType: "video/webm",
      recordAsset: false,
    });

    const [completeUrl, completeInit] = fetchMock.mock.calls[2];
    expect(new URL(completeUrl.toString()).searchParams.get("record")).toBe(
      "false",
    );
    expect(JSON.parse(String(completeInit.body))).toMatchObject({
      assetId: "asset-1",
      record: false,
    });
  });

  it("defaults Content-Type to application/octet-stream when no mime given", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ url: "https://cdn/x" }));

    await builderFileUploadProvider.upload({ data: new Uint8Array([1]) });

    const [url, init] = fetchMock.mock.calls[0];
    expect(new URL(url.toString()).searchParams.has("name")).toBe(false);
    expect(init.headers["Content-Type"]).toBe("application/octet-stream");
  });

  it("uses BUILDER_APP_HOST when set, preferring it over the public host", async () => {
    process.env.BUILDER_APP_HOST = "https://app.example.com";
    process.env.BUILDER_PUBLIC_APP_HOST = "https://public.example.com";
    fetchMock.mockResolvedValue(jsonResponse({ url: "https://cdn/x" }));

    await builderFileUploadProvider.upload({ data: new Uint8Array([1]) });

    expect(new URL(fetchMock.mock.calls[0][0].toString()).origin).toBe(
      "https://app.example.com",
    );
  });

  it("retries a transient 5xx once then succeeds", async () => {
    fetchMock
      .mockResolvedValueOnce(errorResponse(500, "Internal Error"))
      .mockResolvedValueOnce(jsonResponse({ url: "https://cdn/ok", id: "ok" }));

    const promise = builderFileUploadProvider.upload({
      data: new Uint8Array([1]),
    });
    await vi.advanceTimersByTimeAsync(600);
    const result = await promise;

    expect(result.url).toBe("https://cdn/ok");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does NOT retry a 4xx — surfaces it immediately", async () => {
    fetchMock.mockResolvedValue(errorResponse(400, "No image specified"));

    await expect(
      builderFileUploadProvider.upload({ data: new Uint8Array([1]) }),
    ).rejects.toThrow(/Builder.io upload failed \(400\): No image specified/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does NOT retry a 501 (treated as non-transient)", async () => {
    fetchMock.mockResolvedValue(errorResponse(501, "Not Implemented"));

    await expect(
      builderFileUploadProvider.upload({ data: new Uint8Array([1]) }),
    ).rejects.toThrow(/\(501\)/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives up after exhausting retries on persistent 5xx", async () => {
    fetchMock.mockResolvedValue(errorResponse(503, "Unavailable"));

    const promise = builderFileUploadProvider.upload({
      data: new Uint8Array([1]),
    });
    const expectation = expect(promise).rejects.toThrow(/\(503\): Unavailable/);
    await vi.advanceTimersByTimeAsync(600);
    await vi.advanceTimersByTimeAsync(1800);
    await expectation;
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("throws when the upload response has no url", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "abc" }));

    await expect(
      builderFileUploadProvider.upload({ data: new Uint8Array([1]) }),
    ).rejects.toThrow(/returned no URL/);
  });

  it("passes only stableUrl through resumable completion options", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ url: "https://cdn.builder.io/video", id: "asset-1" }),
    );

    const url = await builderFileUploadProvider.resumable!.completeSession(
      {
        sessionId: "https://storage.example.com/session",
        meta: { assetId: "asset-1" },
      },
      "clip.webm",
      { stableUrl: true },
    );

    expect(url).toBe("https://cdn.builder.io/video");
    const completeUrl = new URL(fetchMock.mock.calls[0][0].toString());
    expect(completeUrl.pathname).toBe("/api/v1/upload/complete");
    expect(completeUrl.searchParams.get("stableUrl")).toBe("true");
    expect(completeUrl.searchParams.has("skipCompression")).toBe(false);
    expect(completeUrl.searchParams.has("skipCompressionWait")).toBe(false);
  });

  it("passes record=false through resumable completion options", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ url: "https://cdn.builder.io/video", id: "asset-1" }),
    );

    await builderFileUploadProvider.resumable!.completeSession(
      {
        sessionId: "https://storage.example.com/session",
        meta: { assetId: "asset-1" },
      },
      "clip.webm",
      { recordAsset: false },
    );

    const [completeUrl, completeInit] = fetchMock.mock.calls[0];
    expect(new URL(completeUrl.toString()).searchParams.get("record")).toBe(
      "false",
    );
    expect(JSON.parse(String(completeInit.body))).toMatchObject({
      record: false,
    });
  });

  describe("gateway retries", () => {
    const html502 = () =>
      errorResponse(502, GOOGLE_502_PAGE, {
        "content-type": "text/html; charset=UTF-8",
        server: "Google Frontend",
      });
    const signedUrl = () =>
      jsonResponse({
        uploadUrl: "https://storage.example.com/session-start",
        assetId: "asset-1",
        requiredHeaders: { "x-goog-content-length-range": "0,100" },
      });
    const sessionStarted = () =>
      ({
        ok: true,
        status: 200,
        statusText: "OK",
        headers: new Headers({
          location: "https://storage.example.com/session/abc",
        }),
        text: async () => "",
      }) as unknown as Response;
    const traceHeader = (call: unknown[]) =>
      (call[1] as { headers: Record<string, string> }).headers[
        "X-Cloud-Trace-Context"
      ];

    beforeEach(() => {
      // 0.5 makes the retry jitter exactly the nominal delay.
      vi.spyOn(Math, "random").mockReturnValue(0.5);
      vi.spyOn(console, "log").mockImplementation(() => {});
      vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    it("retries a Google 502 page on the signed-URL request, then opens the session", async () => {
      fetchMock
        .mockResolvedValueOnce(html502())
        .mockResolvedValueOnce(signedUrl())
        .mockResolvedValueOnce(sessionStarted());

      const started = builderFileUploadProvider.resumable!.startSession(
        "clip.webm",
        "video/webm",
        100,
      );
      await vi.advanceTimersByTimeAsync(500);
      const session = await started;

      expect(session.sessionId).toBe("https://storage.example.com/session/abc");
      expect(fetchMock).toHaveBeenCalledTimes(3);
      expect(new URL(fetchMock.mock.calls[1][0].toString()).pathname).toBe(
        "/api/v1/upload/signed-url",
      );
      expect(traceHeader(fetchMock.mock.calls[0])).toMatch(
        /^[0-9a-f]{32}\/1;o=1$/,
      );
      expect(traceHeader(fetchMock.mock.calls[1])).not.toBe(
        traceHeader(fetchMock.mock.calls[0]),
      );
      expect(traceHeader(fetchMock.mock.calls[2])).toBeUndefined();
    });

    it("retries a 503 from the storage session start", async () => {
      fetchMock
        .mockResolvedValueOnce(signedUrl())
        .mockResolvedValueOnce(errorResponse(503, "backend unavailable"))
        .mockResolvedValueOnce(sessionStarted());

      const started = builderFileUploadProvider.resumable!.startSession(
        "clip.webm",
        "video/webm",
        100,
      );
      await vi.advanceTimersByTimeAsync(500);

      await expect(started).resolves.toBeDefined();
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it("retries a 502 on upload complete, then registers the asset", async () => {
      fetchMock
        .mockResolvedValueOnce(html502())
        .mockResolvedValueOnce(
          jsonResponse({ url: "https://cdn.builder.io/video", id: "asset-1" }),
        );

      const done = builderFileUploadProvider.resumable!.completeSession(
        {
          sessionId: "https://storage.example.com/session/abc",
          meta: { assetId: "asset-1" },
        },
        "clip.webm",
        { stableUrl: true },
      );
      await vi.advanceTimersByTimeAsync(500);

      await expect(done).resolves.toBe("https://cdn.builder.io/video");
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(
        new URL(fetchMock.mock.calls[1][0].toString()).searchParams.get(
          "stableUrl",
        ),
      ).toBe("true");
    });

    it("reports a storage upload failure without keeping the HTML page", async () => {
      fetchMock
        .mockResolvedValueOnce(signedUrl())
        .mockResolvedValueOnce(html502());

      await expect(
        builderFileUploadProvider.upload({
          data: new Uint8Array([1, 2, 3]),
          filename: "clip.webm",
          mimeType: "video/webm",
        }),
      ).rejects.toMatchObject({
        status: 502,
        message:
          "GCS upload failed (502): HTML error page returned instead of JSON",
      });
    });
  });
});
