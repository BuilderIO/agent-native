import { createDbExec, type DbExec } from "@agent-native/core/db";
import { readDeployCredentialEnv } from "@agent-native/core/server";
import { mockEvent } from "h3";
import {
  beforeAll,
  beforeEach,
  afterAll,
  afterEach,
  assert,
  expect,
  it,
  vi,
} from "vitest";

import handler from "./desktop-link.post";

let db: DbExec;
vi.mock("@agent-native/core/db", async (original) => ({
  ...(await original<typeof import("@agent-native/core/db")>()),
  getDbExec: () => db,
}));
vi.mock("@agent-native/core/server", () => ({
  readDeployCredentialEnv: vi.fn((key: string) =>
    key === "EMAIL_FROM" ? "Agent-Native <docs@example.org>" : "mock",
  ),
  isTestIdentity: (email: string) => email.endsWith(".invalid"),
}));

const send = vi.fn<typeof fetch>();
const origin = "https://www.agent-native.com";
const email = "reader@example.org";

function post(body: unknown, headers: Record<string, string> = {}) {
  return handler(
    mockEvent(origin + "/api/desktop-link", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        origin,
        "x-nf-client-connection-ip": "192.0.2.1",
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  );
}

beforeAll(async () => {
  db = await createDbExec({ url: "pglite:memory" });
  await db.execute(
    "CREATE UNLOGGED TABLE _framework_cache (namespace text, key text, value text, expires_at bigint, PRIMARY KEY(namespace,key))",
  );
}, 30000);
beforeEach(async () => {
  await db.execute("DELETE FROM _framework_cache");
  send.mockReset().mockResolvedValue(new Response(null, { status: 202 }));
  vi.stubGlobal("fetch", send);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
afterAll(async () => {
  await db.close?.();
});

it.each([
  [{ email }, "/download/"],
  [
    { email, locale: "de-DE", hash: "#store=app/openpencil" },
    "/de-de/download/#store=app/openpencil",
  ],
  [
    { email, hash: "#store=mod/excalidraw-tidy-diagram" },
    "/download/#store=mod/excalidraw-tidy-diagram",
  ],
] as const)(
  "preserves the requested desktop destination %s",
  async (payload, path) => {
    const result = await post(payload);
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({ ok: true });
    expect(send).toHaveBeenCalledOnce();
    const call = send.mock.calls.at(0);
    assert.isDefined(call);
    const [endpoint, init] = call;
    expect(endpoint).toBe("https://api.sendgrid.com/v3/mail/send");
    const message = JSON.parse(String(init?.body));
    expect(message.personalizations).toEqual([{ to: [{ email }] }]);
    expect(message.content[0].value).toContain(origin + path + "\n");
    expect(message.content[1].value).toContain('href="' + origin + path + '"');
    expect(message.tracking_settings.click_tracking.enable).toBe(false);
    const buckets = await db.execute("SELECT * FROM _framework_cache");
    expect(JSON.stringify(buckets.rows)).not.toContain(email);
    expect(JSON.stringify(buckets.rows)).not.toContain("192.0.2.1");
  },
);

it("rejects arbitrary links, additional fields, malformed addresses and cross-site submissions before sending", async () => {
  for (const invalid of [
    { email, hash: "#store=app/unknown-host" },
    { email, hash: "#store=mod/fake-mod" },
    { email, hash: "https://example.org" },
    { email, locale: "../de" },
    { email, url: "https://example.org" },
    { email: "reader@example.org\nBcc: fake@example.org" },
    { email: "test@example.invalid" },
  ])
    expect((await post(invalid)).status).toBe(400);
  expect(
    (await post({ email }, { origin: "https://example.org" })).status,
  ).toBe(403);
  expect((await post({ email }, { "content-type": "text/plain" })).status).toBe(
    415,
  );
  expect((await post({ email, hash: "x".repeat(1200) })).status).toBe(413);
  expect(send).not.toHaveBeenCalled();
});

it("admits only one concurrent request per recipient even across clients, then reopens the window", async () => {
  const responses = await Promise.all([
    post({ email }),
    post(
      { email: "Reader+sale@example.org" },
      { "x-nf-client-connection-ip": "192.0.2.2" },
    ),
  ]);
  expect(responses.map((r) => r.status).sort()).toEqual([200, 429]);
  expect(send).toHaveBeenCalledOnce();
  await db.execute("UPDATE _framework_cache SET expires_at = 0");
  expect((await post({ email })).status).toBe(200);
});

it("caps requests from one client even for distinct recipients", async () => {
  for (let i = 0; i < 6; i++)
    expect((await post({ email: "person" + i + "@example.org" })).status).toBe(
      200,
    );
  expect((await post({ email })).status).toBe(429);
  expect(send).toHaveBeenCalledTimes(6);
});

it("fails closed without disclosing provider errors or bypassing the shared limit", async () => {
  send.mockResolvedValueOnce(new Response(email, { status: 400 }));
  const result = await post({ email });
  expect(result.status).toBe(502);
  expect(await result.json()).toEqual({ ok: false });
  vi.spyOn(db, "execute").mockRejectedValueOnce(new Error("unavailable"));
  expect((await post({ email: "other@example.org" })).status).toBe(503);
  expect(send).toHaveBeenCalledOnce();
});

it("does not send when the deployment has no mail provider", async () => {
  vi.mocked(readDeployCredentialEnv)
    .mockReturnValueOnce("docs@example.org")
    .mockReturnValueOnce(undefined);
  expect((await post({ email })).status).toBe(503);
  expect(send).not.toHaveBeenCalled();
});
