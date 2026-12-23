import { createHash } from "node:crypto";

import { signA2AToken } from "@agent-native/core/a2a";
import { resetAppConfigForTests } from "@agent-native/core/app-config";
import { googleSuiteScopes } from "@agent-native/core/connections";
import { closeDbExec, getDbExec } from "@agent-native/core/db";
import { saveOAuthTokens } from "@agent-native/core/oauth-tokens";
import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { H3 } from "h3";
import { afterEach, expect, it, vi } from "vitest";

import drive from "../../../brain/actions/list-shared-google-drive-file-ids.js";
import calendar from "../../../calendar/actions/list-shared-google-calendar-ids.js";
import mail from "../../../mail/actions/list-shared-gmail-message-ids.js";
import issueGoogleAppGrant from "../../actions/issue-google-app-grant.js";
import { googleBrokerAdmission } from "../lib/google-broker-owner.js";
import brokerPlugin from "./google-broker.js";

const fixture = vi.hoisted(() => ({
  labEnabled: false,
  googleFetchToken: "fake-google-provider-token",
}));
const owner = "owner@example.test";
const other = "other@example.test";
const hub = "https://dispatch.example.test";
const cases = [
  {
    appId: "mail",
    service: "gmail",
    operation: "listMail",
    providerList: "messages",
    action: mail,
  },
  {
    appId: "calendar",
    service: "calendar",
    operation: "listCalendars",
    providerList: "items",
    action: calendar,
  },
  {
    appId: "brain",
    service: "drive",
    operation: "listDriveFiles",
    providerList: "files",
    action: drive,
  },
] as const;

vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  getH3App: (app: H3) => app,
}));
vi.mock("@agent-native/core/labs/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/labs/server")>()),
  getUserLabEnabled: async () => fixture.labEnabled,
}));

const keyFor = (appId: string) =>
  createHash("sha256")
    .update("fake-fixture-deploy-key:" + appId)
    .digest("hex");

afterEach(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  resetAppConfigForTests();
  fixture.labEnabled = false;
});

it.each(cases)(
  "uses the $service grant from its hosted app action with a fake Google provider",
  async ({ appId, service, operation, providerList, action }) => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    vi.stubEnv("APP_URL", `https://${appId}.agent-native.com`);
    vi.stubEnv("AGENT_NATIVE_IDENTITY_HUB_URL", hub);
    vi.stubEnv("BETTER_AUTH_SECRET", keyFor("dispatch-at-rest"));
    vi.stubEnv("SECRETS_ENCRYPTION_KEY", keyFor("dispatch-at-rest"));
    vi.stubEnv("A2A_SECRET", "");
    vi.stubEnv("AGENT_NATIVE_IDENTITY_FEDERATION_SECRET", keyFor(appId));
    for (const { appId: registered } of cases) {
      vi.stubEnv(
        `AGENT_NATIVE_IDENTITY_FEDERATION_SECRET_${registered.toUpperCase()}`,
        keyFor(registered),
      );
    }
    vi.stubEnv("GOOGLE_CLIENT_ID", "fake-oauth-client-id");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "fake-oauth-client-secret");
    resetAppConfigForTests();
    const { runDispatchMigrations } =
      await import("@agent-native/dispatch/server");
    await runDispatchMigrations({});
    const db = getDbExec();
    await db.execute(
      'CREATE TABLE "user" (id text primary key, email text unique, email_verified boolean)',
    );
    await db.execute({
      sql: 'INSERT INTO "user" (id, email, email_verified) VALUES (?, ?, TRUE), (?, ?, TRUE)',
      args: ["owner", owner, "different-user", other],
    });
    await saveOAuthTokens(
      "google",
      "fake-google-account",
      {
        access_token: "fake-expired-google-token",
        refresh_token: "fake-google-refresh-token",
        expiry_date: Date.now() - 1000,
        scope: googleSuiteScopes([
          "gmail",
          "google_calendar",
          "google_drive",
        ]).join(" "),
      },
      owner,
    );
    const app = new H3();
    await brokerPlugin(app);
    const fetchGoogle = vi.fn(async (request: Request) => {
      expect(request.headers.get("authorization")).toBe(
        `Bearer ${fixture.googleFetchToken}`,
      );
      return Response.json({ [providerList]: [{ id: "fixture-resource-id" }] });
    });
    const refreshGoogle = vi.fn(() =>
      Response.json({
        access_token: fixture.googleFetchToken,
        expires_in: 3600,
        token_type: "Bearer",
      }),
    );
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      const request = new Request(url, init);
      if (request.url === "https://oauth2.googleapis.com/token")
        return refreshGoogle();
      if (request.url === `${hub}/_agent-native/a2a-google`)
        return app.fetch(request);
      if (
        ["gmail.googleapis.com", "www.googleapis.com"].includes(
          new URL(request.url).hostname,
        )
      ) {
        return fetchGoogle(request);
      }
      throw new Error("Unexpected fetch in the Google broker fixture");
    });

    const issue = (userEmail: string) =>
      runWithRequestContext({ userEmail }, () =>
        issueGoogleAppGrant.run(
          { appId, accountId: "fake-google-account" },
          {
            userEmail,
            caller: "frontend",
            actionName: "issue-google-app-grant",
          },
        ),
      );
    await expect(issue(owner)).rejects.toMatchObject({
      errorCode: "google_broker_unavailable",
    });

    const run = (email: string) =>
      runWithRequestContext({ userEmail: email }, () => action.run({}));
    await expect(run(owner)).rejects.toMatchObject({
      errorCode: "google_broker_denied",
    });
    fixture.labEnabled = true;
    await expect(issue(other)).rejects.toMatchObject({
      errorCode: "google_broker_account_unavailable",
    });
    await expect(issue(owner)).resolves.toEqual({ issued: true });
    await expect(issue(owner)).resolves.toEqual({ issued: false });
    await expect(run(owner)).resolves.toEqual({ ids: ["fixture-resource-id"] });
    await expect(run(other)).rejects.toMatchObject({
      errorCode: "google_broker_denied",
    });

    const otherApp = appId === "mail" ? "calendar" : "mail";
    const makeToken = (key: string) =>
      signA2AToken(owner, undefined, keyFor(key), {
        audience: "urn:agent-native:dispatch:google-broker",
        expiresIn: "1m",
        extraClaims: { app_id: appId, scope: "dispatch.google-broker" },
      });
    const claim = (token: string, requestedOperation: string) =>
      fetch(`${hub}/_agent-native/a2a-google`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "google/claim",
          params: { operation: requestedOperation },
        }),
      });
    expect((await claim(await makeToken(otherApp), operation)).status).toBe(
      403,
    );
    const wrongOperation = appId === "mail" ? "listCalendars" : "listMail";
    expect((await claim(await makeToken(appId), wrongOperation)).status).toBe(
      403,
    );

    const [grant] = await googleBrokerAdmission.list("owner");
    if (typeof grant?.id !== "string")
      throw new Error("Expected the issued grant");
    await expect(googleBrokerAdmission.revoke("owner", grant.id)).resolves.toBe(
      true,
    );
    await expect(run(owner)).rejects.toMatchObject({
      errorCode: "google_broker_denied",
    });
    expect(fetchGoogle).toHaveBeenCalledTimes(1);
    expect(refreshGoogle).toHaveBeenCalledTimes(1);
  },
);
