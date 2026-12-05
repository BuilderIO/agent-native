import { verifyA2AToken } from "@agent-native/core/a2a";
import { googleSuiteGrants } from "@agent-native/core/connections";
import { getDbExec } from "@agent-native/core/db";
import { getUserLabEnabled } from "@agent-native/core/labs/server";
import {
  getOAuthTokens,
  resolveStoredGoogleAccountTokens,
} from "@agent-native/core/oauth-tokens";
import { decryptSecretValue } from "@agent-native/core/secrets";
import { getH3App, type NitroPluginDef } from "@agent-native/core/server";
import { handleGoogleBrokerRpc } from "@agent-native/dispatch/server";
import { GOOGLE_BROKER_LAB } from "@agent-native/dispatch/shared/labs";
import {
  assertBodySize,
  defineEventHandler,
  getHeader,
  getMethod,
  readBody,
} from "h3";

import {
  getGoogleBrokerAppRegistrations,
  googleBrokerAdmission,
  googleBrokerDestinations,
} from "../lib/google-broker-owner.js";
import { normalizeIdentityAuthority } from "../lib/identity-sso.js";

const path = "/_agent-native/a2a-google";
const audience = "urn:agent-native:dispatch:google-broker";
const serviceScope = "dispatch.google-broker";
const providerIds = {
  gmail: "gmail",
  calendar: "google_calendar",
  drive: "google_drive",
} as const;

function rpcError(status: number, code: number, message: string): Response {
  return Response.json(
    { jsonrpc: "2.0", id: null, error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

async function readVerifiedOwnerEmail(userId: string): Promise<string | null> {
  const { rows } = await getDbExec().execute({
    sql: 'SELECT email FROM "user" WHERE id = ? AND email_verified = TRUE LIMIT 1',
    args: [userId],
  });
  const email = rows[0]?.email;
  return typeof email === "string" ? email.trim().toLowerCase() : null;
}

const mount: NitroPluginDef = (app) => {
  getH3App(app).use(
    path,
    defineEventHandler(async (event) => {
      if (getMethod(event) !== "POST")
        return rpcError(405, -32600, "Invalid request");
      let body: unknown;
      try {
        await assertBodySize(event, 4 * 1024);
        body = await readBody(event);
      } catch {
        return rpcError(400, -32600, "Invalid request");
      }
      return handleGoogleBrokerRpc(
        {
          authorization: getHeader(event, "authorization") ?? "",
          handle: getHeader(event, "x-agent-native-google-grant") ?? "",
          body,
        },
        {
          async authenticateApp(authorization) {
            const token = /^Bearer ([\w.-]{1,2048})$/.exec(authorization)?.[1];
            if (!token) return null;
            for (const registration of getGoogleBrokerAppRegistrations()) {
              if (!registration.federationSecret) continue;
              const result = await verifyA2AToken(token, event, {
                expectedAudience: audience,
                requireAudience: true,
                includeClaims: true,
                globalSecretOnly: true,
                verificationSecret: registration.federationSecret,
              });
              const claims = result.claims;
              if (
                !result.email ||
                claims?.scope !== serviceScope ||
                claims.app_id !== registration.appId ||
                normalizeIdentityAuthority(claims.iss) !==
                  registration.origin ||
                typeof claims.iat !== "number" ||
                typeof claims.exp !== "number" ||
                claims.exp <= claims.iat ||
                claims.exp - claims.iat > 120 ||
                claims.iat > Date.now() / 1000 + 5
              )
                continue;
              const email = result.email.trim().toLowerCase();
              const { rows } = await getDbExec().execute({
                sql: 'SELECT id FROM "user" WHERE email = ? AND email_verified = TRUE LIMIT 1',
                args: [email],
              });
              const userId = rows[0]?.id;
              return typeof userId === "string"
                ? { appId: registration.appId, email, userId }
                : null;
            }
            return null;
          },
          admit: googleBrokerAdmission.admit,
          withActiveGrant: googleBrokerAdmission.withActiveGrant,
          async claim(userId, appId, service) {
            const destination = Object.entries(googleBrokerDestinations).find(
              ([id]) => id === appId,
            )?.[1];
            return destination?.service === service
              ? googleBrokerAdmission.claim(userId, appId, service)
              : undefined;
          },
          revealHandle: decryptSecretValue,
          async labEnabled(userId) {
            const email = await readVerifiedOwnerEmail(userId);
            return email ? getUserLabEnabled(email, GOOGLE_BROKER_LAB) : false;
          },
          async resolveGoogleCredential(
            userId,
            accountId,
            assertedEmail,
            service,
          ) {
            const email = await readVerifiedOwnerEmail(userId);
            if (!email || email !== assertedEmail) return null;
            const stored = await getOAuthTokens("google", accountId, email);
            if (!stored) return null;
            const hasScope = (bundle: { scope?: unknown }) => {
              const scopes =
                typeof bundle.scope === "string"
                  ? bundle.scope.split(/\s+/)
                  : [];
              return googleSuiteGrants(scopes).some(
                (grant) =>
                  grant.id === providerIds[service] &&
                  grant.missingScopes.length === 0,
              );
            };
            if (!hasScope(stored)) return null;
            const bundle =
              typeof stored.expiry_date === "number" &&
              stored.expiry_date <= Date.now() &&
              typeof stored.refresh_token === "string"
                ? await resolveStoredGoogleAccountTokens(accountId, email)
                : stored;
            if (
              typeof bundle.access_token !== "string" ||
              typeof bundle.expiry_date !== "number" ||
              bundle.expiry_date <= Date.now() ||
              !hasScope(bundle)
            )
              return null;
            return {
              accessToken: bundle.access_token,
              ...(typeof bundle.refresh_token === "string" && {
                refreshToken: bundle.refresh_token,
              }),
            };
          },
        },
      );
    }),
  );
};

export default mount;
