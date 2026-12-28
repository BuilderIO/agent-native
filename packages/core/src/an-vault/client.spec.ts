import {
  createHash,
  createPublicKey,
  generateKeyPairSync,
  verify,
} from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import {
  AN_VAULT_ID_PATTERN,
  AnVaultError,
  AppClient,
  createAppWithToken,
  generateAppKey,
  importAppKey,
  publicKeyFingerprint,
  publicKeyOf,
  readVaultResponse,
  signRequest,
} from "./client.js";

const NOW = new Date("2027-01-04T10:00:00.000Z");
const sha256Hex = (data: string) =>
  createHash("sha256").update(data).digest("hex");

function verifyCanonical(
  lines: string[],
  signature: string,
  publicKeyB64: string,
): boolean {
  const key = createPublicKey({
    key: {
      kty: "OKP",
      crv: "Ed25519",
      x: Buffer.from(publicKeyB64, "base64").toString("base64url"),
    },
    format: "jwk",
  });
  return verify(
    null,
    Buffer.from(lines.join("\n")),
    key,
    Buffer.from(signature, "base64url"),
  );
}

describe("AN_VAULT_ID_PATTERN", () => {
  it("accepts ids up to 128 characters that start alphanumeric", () => {
    for (const id of ["a", "Acme.app_1-x", `a${"b".repeat(127)}`])
      expect(AN_VAULT_ID_PATTERN.test(id)).toBe(true);
  });

  it("rejects other ids", () => {
    for (const id of [
      "",
      "-app",
      ".app",
      "app/x",
      "app x",
      `a${"b".repeat(128)}`,
      "app\n",
    ])
      expect(AN_VAULT_ID_PATTERN.test(id)).toBe(false);
  });
});

describe("app keys", () => {
  it("generates an Ed25519 pair whose public half is the raw 32-byte key", () => {
    const key = generateAppKey();
    expect(Buffer.from(key.publicKeyB64, "base64")).toHaveLength(32);
    expect(publicKeyOf(key.privateKeyB64)).toBe(key.publicKeyB64);
    expect(importAppKey(key.privateKeyB64).asymmetricKeyType).toBe("ed25519");
    expect(generateAppKey().publicKeyB64).not.toBe(key.publicKeyB64);
  });

  it("refuses a private key that isn't Ed25519", () => {
    const p256 = generateKeyPairSync("ec", { namedCurve: "P-256" })
      .privateKey.export({ format: "der", type: "pkcs8" })
      .toString("base64");
    expect(() => importAppKey(p256)).toThrow(
      "The AN Vault app key must be an Ed25519 key",
    );
  });

  it("fingerprints the raw key as unpadded base64 SHA-256", () => {
    expect(publicKeyFingerprint(Buffer.alloc(32).toString("base64"))).toBe(
      "SHA256:Zmh6rfhivXdsj8GLjp+OIAiXFIVu4jOzkCpZHQ1fKSU",
    );
  });
});

describe("signRequest", () => {
  const key = generateAppKey();
  const privateKey = importAppKey(key.privateKeyB64);

  it("signs every field of AN-VAULT-SIG-V1 and sends the claims and bearer", () => {
    const body = JSON.stringify({ value: "placeholder" });
    const claims = { subjectId: "subj-1", org: "acme", role: "member" };
    const headers = signRequest({
      workspaceId: "ws_1",
      appId: "mail",
      privateKey,
      method: "put",
      pathAndQuery: "/v1/items/KEY?version=2",
      body,
      claims,
      accessToken: "access-placeholder",
      now: NOW,
      nonce: "nonce-1",
    });
    const claimsHeader = Buffer.from(JSON.stringify(claims)).toString(
      "base64url",
    );
    expect(headers).toMatchObject({
      "AN-Vault-Workspace": "ws_1",
      "AN-Vault-App": "mail",
      "AN-Vault-Timestamp": String(NOW.getTime() / 1000),
      "AN-Vault-Nonce": "nonce-1",
      "AN-Vault-Claims": claimsHeader,
      authorization: "Bearer access-placeholder",
    });
    expect(headers["AN-Vault-Deployment"]).toBeUndefined();
    const canonical = [
      "AN-VAULT-SIG-V1",
      "PUT",
      "/v1/items/KEY?version=2",
      "ws_1",
      "mail",
      String(NOW.getTime() / 1000),
      "nonce-1",
      sha256Hex(body),
      claimsHeader,
      sha256Hex("access-placeholder"),
    ];
    const signature = headers["AN-Vault-Signature"] ?? "";
    expect(verifyCanonical(canonical, signature, key.publicKeyB64)).toBe(true);
    expect(
      verifyCanonical(
        canonical.map((line, i) =>
          i === 2 ? "/v1/items/OTHER?version=2" : line,
        ),
        signature,
        key.publicKeyB64,
      ),
    ).toBe(false);
    expect(
      verifyCanonical(
        canonical.map((line, i) =>
          i === 3 ? "mail" : i === 4 ? "ws_1" : line,
        ),
        signature,
        key.publicKeyB64,
      ),
    ).toBe(false);
  });

  it("signs empty claims and token fields and omits their headers when absent", () => {
    const headers = signRequest({
      workspaceId: "ws_1",
      appId: "mail",
      privateKey,
      method: "GET",
      pathAndQuery: "/v1/items",
      now: new Date("2027-01-04T10:00:00.900Z"),
    });
    expect(headers["AN-Vault-Claims"]).toBeUndefined();
    expect(headers.authorization).toBeUndefined();
    expect(headers["AN-Vault-Timestamp"]).toBe(String(NOW.getTime() / 1000));
    const nonce = headers["AN-Vault-Nonce"] ?? "";
    expect(Buffer.from(nonce, "base64url")).toHaveLength(18);
    expect(
      verifyCanonical(
        [
          "AN-VAULT-SIG-V1",
          "GET",
          "/v1/items",
          "ws_1",
          "mail",
          String(NOW.getTime() / 1000),
          nonce,
          sha256Hex(""),
          "",
          "",
        ],
        headers["AN-Vault-Signature"] ?? "",
        key.publicKeyB64,
      ),
    ).toBe(true);
  });
});

describe("readVaultResponse", () => {
  it("returns the parsed body, or undefined for an empty one", async () => {
    await expect(
      readVaultResponse(new Response('{"ok":true}', { status: 200 })),
    ).resolves.toEqual({ ok: true });
    await expect(
      readVaultResponse(new Response(null, { status: 204 })),
    ).resolves.toBeUndefined();
  });

  it("turns the vault's error body into a typed error", async () => {
    const error = await readVaultResponse(
      new Response(
        JSON.stringify({
          error: { code: "forbidden", message: "Not allowed" },
        }),
        { status: 403 },
      ),
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AnVaultError);
    expect(error).toMatchObject({
      name: "AnVaultError",
      status: 403,
      code: "forbidden",
      message: "Not allowed",
    });
  });

  it("names the status when an error has no body", async () => {
    await expect(
      readVaultResponse(new Response("", { status: 502 })),
    ).rejects.toMatchObject({
      status: 502,
      code: "http_error",
      message: "AN Vault returned HTTP 502",
    });
  });

  it("keeps the vault's Retry-After on a rate limit, in seconds or as a date", async () => {
    const limited = (retryAfter: string, status = 429) =>
      readVaultResponse(
        new Response(
          JSON.stringify({ error: { code: "rate_limited", message: "Slow" } }),
          { status, headers: { "retry-after": retryAfter } },
        ),
      ).catch((e: unknown) => e);
    expect(await limited("120")).toMatchObject({
      code: "rate_limited",
      retryAfterMs: 120_000,
    });
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse("2027-01-04T10:00:00.000Z"));
    try {
      expect(await limited("Mon, 04 Jan 2027 10:01:30 GMT", 503)).toMatchObject(
        { retryAfterMs: 90_000 },
      );
    } finally {
      vi.useRealTimers();
    }
    expect(await limited("soon")).toMatchObject({ retryAfterMs: undefined });
    expect(await limited("120", 403)).toMatchObject({
      retryAfterMs: undefined,
    });
  });

  it("reports a body that isn't JSON instead of guessing", async () => {
    await expect(
      readVaultResponse(new Response("<html>", { status: 200 })),
    ).rejects.toMatchObject({
      status: 200,
      code: "invalid_response",
      message: "AN Vault returned HTTP 200 with a body that isn't JSON",
    });
  });
});

describe("AppClient", () => {
  const key = generateAppKey();
  const tokens = {
    accessToken: "access-placeholder",
    accessTokenExpiresAt: "2027-01-04T10:15:00.000Z",
    refreshToken: "refresh-placeholder",
    refreshTokenExpiresAt: "2027-02-03T10:00:00.000Z",
  };

  function client() {
    const calls: Array<{ request: Request; body: string }> = [];
    const app = new AppClient(
      {
        url: "https://vault.example.test",
        workspaceId: "ws_1",
        appId: "mail",
        privateKeyB64: key.privateKeyB64,
      },
      {
        now: () => NOW,
        fetchImpl: async (input, init) => {
          const request = new Request(input, init);
          calls.push({ request, body: await request.clone().text() });
          return new Response(JSON.stringify(tokens), { status: 200 });
        },
      },
    );
    return { app, calls };
  }

  function signedOver(request: Request, body: string): string[] {
    const url = new URL(request.url);
    const h = (name: string) => request.headers.get(name) ?? "";
    const bearer = /^Bearer (\S+)$/.exec(h("authorization"))?.[1];
    return [
      "AN-VAULT-SIG-V1",
      request.method,
      url.pathname + url.search,
      h("AN-Vault-Workspace"),
      h("AN-Vault-App"),
      h("AN-Vault-Timestamp"),
      h("AN-Vault-Nonce"),
      sha256Hex(body),
      h("AN-Vault-Claims"),
      bearer ? sha256Hex(bearer) : "",
    ];
  }

  it("trades an enrollment code with a signed JSON request", async () => {
    const { app, calls } = client();
    await expect(app.enroll("anv_ec_placeholder")).resolves.toEqual(tokens);
    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call.request.method).toBe("POST");
    expect(call.request.url).toBe("https://vault.example.test/v1/auth/enroll");
    expect(call.request.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call.body)).toEqual({ code: "anv_ec_placeholder" });
    expect(call.request.headers.get("AN-Vault-Workspace")).toBe("ws_1");
    expect(call.request.headers.get("AN-Vault-App")).toBe("mail");
    expect(
      verifyCanonical(
        signedOver(call.request, call.body),
        call.request.headers.get("AN-Vault-Signature") ?? "",
        key.publicKeyB64,
      ),
    ).toBe(true);
  });

  it("refreshes with the refresh token", async () => {
    const { app, calls } = client();
    await app.refresh("refresh-placeholder");
    expect(calls[0]?.request.url).toBe(
      "https://vault.example.test/v1/auth/refresh",
    );
    expect(JSON.parse(calls[0]?.body ?? "")).toEqual({
      refreshToken: "refresh-placeholder",
    });
  });

  it("signs the query, claims and bearer of a request without a body", async () => {
    const { app, calls } = client();
    await app.request("GET", "/v1/items?prefix=A", {
      claims: { org: "acme" },
      accessToken: "access-placeholder",
    });
    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call.body).toBe("");
    expect(call.request.headers.get("content-type")).toBeNull();
    expect(call.request.headers.get("authorization")).toBe(
      "Bearer access-placeholder",
    );
    expect(call.request.headers.get("AN-Vault-Claims")).toBe(
      Buffer.from('{"org":"acme"}').toString("base64url"),
    );
    const lines = signedOver(call.request, call.body);
    expect(lines[2]).toBe("/v1/items?prefix=A");
    expect(
      verifyCanonical(
        lines,
        call.request.headers.get("AN-Vault-Signature") ?? "",
        key.publicKeyB64,
      ),
    ).toBe(true);
  });

  it("sends a body for a JSON value even when it is falsy", async () => {
    const { app, calls } = client();
    await app.request("POST", "/v1/echo", { json: 0 });
    expect(calls[0]?.body).toBe("0");
    expect(calls[0]?.request.headers.get("content-type")).toBe(
      "application/json",
    );
  });
});

describe("createAppWithToken", () => {
  const input = {
    url: "https://vault.example.test",
    token: "anv_et_placeholder",
    workspaceId: "ws_dev",
    appId: "dispatch--austral-3fa9c1d2e4",
    publicKeyB64: generateAppKey().publicKeyB64,
  };

  it("posts the public key with the token and refuses redirects", async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const result = await createAppWithToken(input, {
      fetchImpl: async (url, init) => {
        seen = { url: String(url), init: init ?? {} };
        return new Response(
          JSON.stringify({ app: {}, enrollmentCode: "anv_ec_1" }),
          { status: 201 },
        );
      },
    });
    expect(result).toEqual({ enrollmentCode: "anv_ec_1" });
    expect(seen?.url).toBe("https://vault.example.test/v1/manage/apps");
    expect(seen?.init.redirect).toBe("error");
    expect(new Headers(seen?.init.headers).get("authorization")).toBe(
      "Bearer anv_et_placeholder",
    );
    expect(JSON.parse(String(seen?.init.body))).toEqual({
      workspaceId: "ws_dev",
      appId: "dispatch--austral-3fa9c1d2e4",
      publicKey: input.publicKeyB64,
    });
  });

  it("passes the vault's refusal through", async () => {
    const error = await createAppWithToken(input, {
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ error: { code: "app_exists", message: "taken" } }),
          { status: 409 },
        ),
    }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AnVaultError);
    expect(error).toMatchObject({ status: 409, code: "app_exists" });
  });

  it("refuses a success with no enrollment code", async () => {
    await expect(
      createAppWithToken(input, {
        fetchImpl: async () =>
          new Response(JSON.stringify({ app: {} }), { status: 201 }),
      }),
    ).rejects.toMatchObject({ code: "invalid_response" });
  });
});
