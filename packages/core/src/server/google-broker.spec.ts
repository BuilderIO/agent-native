import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createSharedGoogleListAction } from "./google-broker.js";
import { runWithRequestContext } from "./request-context.js";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  hub: vi.fn(),
  secret: vi.fn(),
  sign: vi.fn(),
}));

vi.mock("../db/client.js", () => ({
  getDbExec: () => ({ execute: mocks.execute }),
}));
vi.mock("../a2a/client.js", () => ({ signA2AToken: mocks.sign }));
vi.mock("./identity-sso-store.js", () => ({ getIdentityHubUrl: mocks.hub }));
vi.mock("./credential-provider.js", () => ({
  readDeployCredentialEnv: mocks.secret,
}));

const fetchBroker = vi.fn<typeof fetch>();
const handle = "a".repeat(64);
const owner = { userEmail: " Owner@Example.test " };
const run = (
  app: "mail" | "calendar" | "brain" = "mail",
  context: Parameters<typeof runWithRequestContext>[0] = owner,
) =>
  runWithRequestContext(context, () =>
    createSharedGoogleListAction(app).run({}),
  );
const rpc = (result: unknown) =>
  Response.json({ jsonrpc: "2.0", id: 1, result });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.execute.mockResolvedValue({ rows: [{ id: "verified-user" }] });
  mocks.hub.mockReturnValue("https://dispatch.example.test");
  mocks.secret.mockReturnValue(" fake-app-key ");
  mocks.sign.mockResolvedValue("fake-signed-assertion");
  vi.stubGlobal("fetch", fetchBroker);
});

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["mail", "listMail", "Gmail message"],
  ["calendar", "listCalendars", "Google Calendar"],
  ["brain", "listDriveFiles", "Google Drive file"],
] as const)(
  "uses the signed %s grant only for its matching Google operation",
  async (app, operation, label) => {
    fetchBroker.mockImplementation(async (input, init) => {
      const request = new Request(input, init);
      expect(request.url).toBe(
        "https://dispatch.example.test/_agent-native/a2a-google",
      );
      expect(request.method).toBe("POST");
      expect(request.redirect).toBe("error");
      expect(request.cache).toBe("no-store");
      expect(request.headers.get("authorization")).toBe(
        "Bearer fake-signed-assertion",
      );
      expect(request.headers.get("content-type")).toBe("application/json");
      const grant = request.headers.get("x-agent-native-google-grant");
      expect(await request.json()).toEqual({
        jsonrpc: "2.0",
        id: 1,
        method: grant ? "google/execute" : "google/claim",
        params: { operation },
      });
      expect(grant).toBe(fetchBroker.mock.calls.length === 1 ? null : handle);
      return grant ? rpc({ ids: ["item-id"], handle }) : rpc({ handle });
    });
    const action = createSharedGoogleListAction(app);
    expect(action.tool.description).toContain(label);
    expect(action).toMatchObject({
      readOnly: true,
      mcpTool: false,
      persistInBrowser: false,
    });
    await expect(run(app)).resolves.toEqual({ ids: ["item-id"] });
    expect(mocks.execute).toHaveBeenCalledWith({
      sql: 'SELECT id FROM "user" WHERE email = ? AND email_verified = TRUE LIMIT 1',
      args: ["owner@example.test"],
    });
    expect(mocks.secret).toHaveBeenCalledWith(
      "AGENT_NATIVE_IDENTITY_FEDERATION_SECRET",
    );
    expect(mocks.sign).toHaveBeenCalledWith(
      "owner@example.test",
      undefined,
      "fake-app-key",
      {
        audience: "urn:agent-native:dispatch:google-broker",
        expiresIn: "1m",
        extraClaims: { app_id: app, scope: "dispatch.google-broker" },
      },
    );
    expect(fetchBroker).toHaveBeenCalledTimes(2);
  },
);

it.each([
  {},
  { userEmail: "   " },
  { ...owner, a2aIdentityAssurance: "organization" as const },
  { ...owner, mcpRequestId: "remote" },
])(
  "rejects absent or delegated user identity before looking up a grant (%j)",
  async (context) => {
    await expect(run("mail", context)).rejects.toMatchObject({
      statusCode: 401,
      errorCode: "user_required",
    });
    expect(mocks.execute).not.toHaveBeenCalled();
    expect(fetchBroker).not.toHaveBeenCalled();
  },
);

it("requires a locally verified account before signing", async () => {
  mocks.execute.mockResolvedValue({ rows: [] });
  await expect(run()).rejects.toMatchObject({
    statusCode: 403,
    errorCode: "verified_user_required",
  });
  expect(mocks.sign).not.toHaveBeenCalled();
});

it.each(["hub", "secret"] as const)(
  "fails closed when the deployment lacks its %s",
  async (missing) => {
    mocks[missing].mockReturnValue(undefined);
    await expect(run()).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "google_broker_unavailable",
    });
    expect(mocks.sign).not.toHaveBeenCalled();
  },
);

it.each([
  [403, "google_broker_denied"],
  [429, "google_broker_rate_limited"],
  [502, "google_broker_unavailable"],
] as const)(
  "stops at the claim on a broker HTTP %i (including Lab-off denial)",
  async (status, errorCode) => {
    fetchBroker.mockResolvedValueOnce(
      new Response("fake private error detail", { status }),
    );
    await expect(run()).rejects.toMatchObject({
      statusCode: status,
      errorCode,
    });
    expect(fetchBroker).toHaveBeenCalledTimes(1);
  },
);

it("honors revocation between claim and execution without returning data", async () => {
  fetchBroker
    .mockResolvedValueOnce(rpc({ handle }))
    .mockResolvedValueOnce(new Response(null, { status: 403 }));
  await expect(run()).rejects.toMatchObject({
    statusCode: 403,
    errorCode: "google_broker_denied",
  });
  expect(fetchBroker).toHaveBeenCalledTimes(2);
});

it("reports a transport failure as unavailable", async () => {
  fetchBroker.mockRejectedValueOnce(new Error("fake transport failure"));
  await expect(run()).rejects.toMatchObject({
    statusCode: 502,
    errorCode: "google_broker_unavailable",
  });
});

it.each([
  () => rpc({ handle: "bad-handle" }),
  () => Response.json({ jsonrpc: "1.0", id: 1, result: { handle } }),
  () => Response.json({ jsonrpc: "2.0", id: 2, result: { handle } }),
  () => new Response("not-json"),
  () => new Response("x".repeat(16 * 1024 + 1)),
])(
  "rejects an invalid claim before sending an execute request",
  async (response) => {
    fetchBroker.mockResolvedValueOnce(response());
    await expect(run()).rejects.toMatchObject({
      statusCode: 502,
      errorCode: "google_broker_invalid_response",
    });
    expect(fetchBroker).toHaveBeenCalledTimes(1);
  },
);

it.each([
  { jsonrpc: "1.0", id: 1, result: { ids: [] } },
  { jsonrpc: "2.0", id: 2, result: { ids: [] } },
  { jsonrpc: "2.0", id: 1, result: { ids: Array<string>(26).fill("item") } },
  { jsonrpc: "2.0", id: 1, result: { ids: ["x".repeat(255)] } },
])("rejects an invalid execution result", async (response) => {
  fetchBroker
    .mockResolvedValueOnce(rpc({ handle }))
    .mockResolvedValueOnce(Response.json(response));
  await expect(run()).rejects.toMatchObject({
    statusCode: 502,
    errorCode: "google_broker_invalid_response",
  });
});
