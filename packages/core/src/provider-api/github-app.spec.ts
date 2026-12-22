import { createVerify, generateKeyPairSync } from "node:crypto";
import { inspect } from "node:util";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  GitHubAppError,
  GitHubAppToken,
  createGitHubAppClient,
  createGitHubAppJwt,
  findGitHubAppInstallation,
  readGitHubAppSettings,
  requestGitHubAppInstallationToken,
  type GitHubAppCredentials,
} from "./github-app.js";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const NOW = Date.UTC(2026, 11, 8, 12, 0, 0);
const credentials: GitHubAppCredentials = {
  appId: "123",
  privateKey,
  slug: "content-bot",
};

interface Call {
  method: string;
  url: URL;
  body: unknown;
  headers: Record<string, string>;
}

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function fakeGitHub(handler: (call: Call) => Response) {
  const calls: Call[] = [];
  const fetchImpl = vi.fn<typeof fetch>(async (input, init) => {
    const call: Call = {
      method: init?.method ?? "GET",
      url: new URL(input instanceof Request ? input.url : input),
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      headers: (init?.headers ?? {}) as Record<string, string>,
    };
    calls.push(call);
    return handler(call);
  });
  return { calls, fetchImpl };
}

function settingsFrom(values: Record<string, string>) {
  return readGitHubAppSettings((name) => values[name]);
}

function decodeSegment(jwt: string, index: number): unknown {
  const segment = jwt.split(".").at(index) ?? "";
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("readGitHubAppSettings", () => {
  it("names every missing setting", () => {
    expect(settingsFrom({})).toEqual({
      status: "not-configured",
      missing: ["GITHUB_APP_ID", "GITHUB_APP_PRIVATE_KEY"],
      message:
        "GitHub App sign-in is not configured; set GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY.",
    });
    expect(settingsFrom({ GITHUB_APP_ID: "123" })).toMatchObject({
      status: "not-configured",
      missing: ["GITHUB_APP_PRIVATE_KEY"],
    });
  });

  it("rejects an app id that is not a positive integer", () => {
    expect(
      settingsFrom({ GITHUB_APP_ID: "app-123", GITHUB_APP_PRIVATE_KEY: pem }),
    ).toEqual({
      status: "invalid",
      setting: "GITHUB_APP_ID",
      message: "GITHUB_APP_ID must be a positive integer.",
    });
  });

  it("rejects an unreadable key without repeating it", () => {
    const settings = settingsFrom({
      GITHUB_APP_ID: "123",
      GITHUB_APP_PRIVATE_KEY: "not-a-key-but-secret-looking-text",
    });
    expect(settings).toMatchObject({
      status: "invalid",
      setting: "GITHUB_APP_PRIVATE_KEY",
    });
    expect(JSON.stringify(settings)).not.toContain("secret-looking");
  });

  it("rejects a key that is not RSA", () => {
    const ec = generateKeyPairSync("ec", { namedCurve: "P-256" })
      .privateKey.export({ type: "pkcs8", format: "pem" })
      .toString();
    expect(
      settingsFrom({ GITHUB_APP_ID: "123", GITHUB_APP_PRIVATE_KEY: ec }),
    ).toMatchObject({ status: "invalid", setting: "GITHUB_APP_PRIVATE_KEY" });
  });

  it("reads a one-line key and keeps the key material out of its output", () => {
    const settings = settingsFrom({
      GITHUB_APP_ID: " 123 ",
      GITHUB_APP_PRIVATE_KEY: pem.replace(/\n/g, "\\n"),
      GITHUB_APP_SLUG: " content-bot ",
    });
    expect(settings.status).toBe("configured");
    if (settings.status !== "configured") return;
    expect(settings.credentials.appId).toBe("123");
    expect(settings.credentials.slug).toBe("content-bot");
    const keyBody = pem.split("\n").at(1) ?? "";
    expect(keyBody).not.toBe("");
    expect(JSON.stringify(settings)).not.toContain(keyBody);
    expect(inspect(settings, { depth: 5 })).not.toContain(keyBody);
  });

  it("reads deployment settings by default", () => {
    vi.stubEnv("GITHUB_APP_ID", "77");
    vi.stubEnv("GITHUB_APP_PRIVATE_KEY", pem);
    vi.stubEnv("GITHUB_APP_SLUG", "");
    const settings = readGitHubAppSettings();
    expect(settings).toMatchObject({
      status: "configured",
      credentials: { appId: "77", slug: null },
    });
  });
});

describe("createGitHubAppJwt", () => {
  it("signs a nine-minute RS256 token issued a minute early", () => {
    const jwt = createGitHubAppJwt({ appId: "123", privateKey }, NOW);
    expect(decodeSegment(jwt, 0)).toEqual({ alg: "RS256", typ: "JWT" });
    const seconds = Math.floor(NOW / 1000);
    expect(decodeSegment(jwt, 1)).toEqual({
      iat: seconds - 60,
      exp: seconds + 540,
      iss: "123",
    });
    const dot = jwt.lastIndexOf(".");
    expect(
      createVerify("RSA-SHA256")
        .update(jwt.slice(0, dot))
        .verify(publicKey, jwt.slice(dot + 1), "base64url"),
    ).toBe(true);
  });

  it("signs with a PEM string too", () => {
    const jwt = createGitHubAppJwt({ appId: "123", privateKey: pem }, NOW);
    const dot = jwt.lastIndexOf(".");
    expect(
      createVerify("RSA-SHA256")
        .update(jwt.slice(0, dot))
        .verify(publicKey, jwt.slice(dot + 1), "base64url"),
    ).toBe(true);
  });

  it("fails without the key text when the key cannot sign", () => {
    const signing = () =>
      createGitHubAppJwt({ appId: "123", privateKey: "secret-not-a-key" });
    expect(signing).toThrow(GitHubAppError);
    expect(signing).toThrow(
      "The GitHub App private key could not sign a request",
    );
    expect(signing).not.toThrow(/secret-not-a-key/);
  });
});

describe("requestGitHubAppInstallationToken", () => {
  it("exchanges the signed token without a body when not narrowing", async () => {
    const { calls, fetchImpl } = fakeGitHub(() =>
      json({ token: "ghs_test", expires_at: "2026-12-08T13:00:00Z" }),
    );
    const token = await requestGitHubAppInstallationToken({
      appId: "123",
      privateKey,
      installationId: 42,
      fetchImpl,
      now: NOW,
    });
    expect(token.reveal()).toBe("ghs_test");
    expect(token.installationId).toBe("42");
    expect(token.expiresAt).toBe(Date.parse("2026-12-08T13:00:00Z"));
    const call = calls.at(0);
    expect(call?.method).toBe("POST");
    expect(call?.url.href).toBe(
      "https://api.github.com/app/installations/42/access_tokens",
    );
    expect(call?.body).toBeUndefined();
    expect(call?.headers).toEqual({
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${createGitHubAppJwt({ appId: "123", privateKey }, NOW)}`,
      "X-GitHub-Api-Version": "2022-11-28",
    });
  });

  it("narrows the token to repositories and permissions", async () => {
    const { calls, fetchImpl } = fakeGitHub(() =>
      json({ token: "ghs_test", expires_at: "2026-12-08T13:00:00Z" }),
    );
    await requestGitHubAppInstallationToken({
      appId: "123",
      privateKey,
      installationId: "42",
      repositories: ["docs"],
      permissions: { contents: "write" },
      fetchImpl,
      baseUrl: "https://ghe.example.com/api/v3/",
    });
    expect(calls.at(0)?.url.href).toBe(
      "https://ghe.example.com/api/v3/app/installations/42/access_tokens",
    );
    expect(calls.at(0)?.body).toEqual({
      repositories: ["docs"],
      permissions: { contents: "write" },
    });
    expect(calls.at(0)?.headers["Content-Type"]).toBe("application/json");
  });

  it("reports a refused exchange by status only", async () => {
    const { fetchImpl } = fakeGitHub(() =>
      json({ message: "Bad credentials" }, 401),
    );
    const request = requestGitHubAppInstallationToken({
      appId: "123",
      privateKey,
      installationId: 42,
      fetchImpl,
    });
    await expect(request).rejects.toThrow(
      "GitHub App installation token request failed: HTTP 401",
    );
    await expect(request).rejects.toMatchObject({
      code: "token-request-failed",
      status: 401,
    });
  });

  it.each([
    { body: [], message: "GitHub response was not an object" },
    {
      body: { expires_at: "2026-12-08T13:00:00Z" },
      message: "GitHub response is missing GitHub App installation token",
    },
    {
      body: { token: "ghs_test" },
      message: "GitHub response is missing GitHub App token expiry",
    },
    {
      body: { token: "ghs_test", expires_at: "soon" },
      message: "GitHub App token expiry is invalid",
    },
  ])('fails with "$message"', async ({ body, message }) => {
    const { fetchImpl } = fakeGitHub(() => json(body));
    await expect(
      requestGitHubAppInstallationToken({
        appId: "123",
        privateKey,
        installationId: 42,
        fetchImpl,
      }),
    ).rejects.toMatchObject({ code: "unexpected-response", message });
  });
});

describe("GitHubAppToken", () => {
  it("shows its value only through reveal()", () => {
    const token = new GitHubAppToken("ghs_secret_value", NOW, "42");
    expect(token.reveal()).toBe("ghs_secret_value");
    expect(JSON.stringify({ token })).not.toContain("ghs_secret_value");
    expect(String(token)).not.toContain("ghs_secret_value");
    expect(`${token}`).not.toContain("ghs_secret_value");
    expect(inspect({ token })).not.toContain("ghs_secret_value");
    expect(JSON.parse(JSON.stringify(token))).toEqual({
      token: "[redacted]",
      expiresAt: new Date(NOW).toISOString(),
      installationId: "42",
    });
  });
});

describe("findGitHubAppInstallation", () => {
  it.each([
    {
      name: "installed",
      response: () => json({ id: 42, suspended_at: null }),
      expected: { status: "installed", installationId: "42" },
    },
    {
      name: "suspended",
      response: () => json({ id: 42, suspended_at: "2026-12-01T00:00:00Z" }),
      expected: { status: "suspended", installationId: "42" },
    },
    {
      name: "not installed",
      response: () => json({ message: "Not Found" }, 404),
      expected: { status: "not-installed" },
    },
  ])("reads an installation that is $name", async ({ response, expected }) => {
    const { calls, fetchImpl } = fakeGitHub(response);
    await expect(
      findGitHubAppInstallation({
        appId: "123",
        privateKey,
        owner: "BuilderIO",
        repo: "docs",
        fetchImpl,
      }),
    ).resolves.toEqual(expected);
    expect(calls.at(0)?.url.pathname).toBe(
      "/repos/BuilderIO/docs/installation",
    );
  });

  it("reports a failed lookup", async () => {
    const { fetchImpl } = fakeGitHub(() => json({}, 500));
    await expect(
      findGitHubAppInstallation({
        appId: "123",
        privateKey,
        owner: "BuilderIO",
        repo: "docs",
        fetchImpl,
      }),
    ).rejects.toMatchObject({
      code: "installation-lookup-failed",
      message: "GitHub App installation lookup failed: HTTP 500",
    });
  });

  it("refuses a repository name that would leave the repository path", async () => {
    const { fetchImpl } = fakeGitHub(() => json({ id: 1 }));
    await expect(
      findGitHubAppInstallation({
        appId: "123",
        privateKey,
        owner: "..",
        repo: "docs",
        fetchImpl,
      }),
    ).rejects.toThrow('Invalid GitHub owner ".."');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("createGitHubAppClient", () => {
  function installedGitHub(expiresAt = "2026-12-08T13:00:00Z") {
    let issued = 0;
    return fakeGitHub((call) => {
      if (call.url.pathname.endsWith("/installation")) {
        return json({ id: 42, suspended_at: null });
      }
      issued += 1;
      return json({ token: `ghs_${issued}`, expires_at: expiresAt });
    });
  }

  it("gives a token narrowed to one repository and reuses it", async () => {
    const { calls, fetchImpl } = installedGitHub();
    const client = createGitHubAppClient({
      credentials,
      fetchImpl,
      now: () => NOW,
    });
    const repository = { owner: "BuilderIO", repo: "docs" };
    const first = await client.repositoryAccess(repository);
    const second = await client.repositoryAccess(repository);
    expect(first).toMatchObject({ status: "ready" });
    expect(second).toEqual(first);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/repos/BuilderIO/docs/installation",
      "/app/installations/42/access_tokens",
    ]);
    expect(calls.at(1)?.body).toEqual({
      repositories: ["docs"],
      permissions: { contents: "write", pull_requests: "write" },
    });
  });

  it("gets a new token a minute before the old one expires", async () => {
    const { calls, fetchImpl } = installedGitHub();
    let now = NOW;
    const client = createGitHubAppClient({
      credentials,
      fetchImpl,
      now: () => now,
    });
    const repository = { owner: "BuilderIO", repo: "docs" };
    await client.repositoryAccess(repository);
    now = Date.parse("2026-12-08T12:59:30Z");
    const later = await client.repositoryAccess(repository);
    expect(later.status === "ready" && later.token.reveal()).toBe("ghs_2");
    expect(calls).toHaveLength(4);
  });

  it("shares one request between concurrent callers", async () => {
    const { calls, fetchImpl } = installedGitHub();
    const client = createGitHubAppClient({
      credentials,
      fetchImpl,
      now: () => NOW,
    });
    const repository = { owner: "BuilderIO", repo: "docs" };
    const [a, b] = await Promise.all([
      client.repositoryAccess(repository),
      client.repositoryAccess(repository),
    ]);
    expect(a).toEqual(b);
    expect(calls).toHaveLength(2);
  });

  it("points to the install page when the App is not installed", async () => {
    const { calls, fetchImpl } = fakeGitHub(() => json({}, 404));
    const client = createGitHubAppClient({ credentials, fetchImpl });
    await expect(
      client.repositoryAccess({ owner: "BuilderIO", repo: "docs" }),
    ).resolves.toEqual({
      status: "not-installed",
      installUrl: "https://github.com/apps/content-bot/installations/new",
    });
    expect(calls).toHaveLength(1);
    expect(
      createGitHubAppClient({
        credentials: { ...credentials, slug: null },
      }).installUrl("x"),
    ).toBeNull();
    expect(client.installUrl("a b&c")).toBe(
      "https://github.com/apps/content-bot/installations/new?state=a%20b%26c",
    );
  });

  it("gives no token while the installation is suspended", async () => {
    const { calls, fetchImpl } = fakeGitHub(() =>
      json({ id: 42, suspended_at: "2026-12-01T00:00:00Z" }),
    );
    const client = createGitHubAppClient({ credentials, fetchImpl });
    await expect(
      client.repositoryAccess({ owner: "BuilderIO", repo: "docs" }),
    ).resolves.toEqual({ status: "suspended" });
    expect(calls).toHaveLength(1);
  });
});
