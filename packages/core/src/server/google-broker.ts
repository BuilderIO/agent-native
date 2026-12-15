import { z } from "zod";

import { signA2AToken } from "../a2a/client.js";
import { defineAction, fail } from "../action.js";
import { getDbExec } from "../db/client.js";
import { readBoundedResponseBytes } from "../ingestion/media.js";
import { readDeployCredentialEnv } from "./credential-provider.js";
import { getIdentityHubUrl } from "./identity-sso-store.js";
import { getRequestContext } from "./request-context.js";

const audience = "urn:agent-native:dispatch:google-broker";
const scope = "dispatch.google-broker";

const handleResult = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.literal(1),
  result: z.object({ handle: z.string().regex(/^[a-f0-9]{64}$/) }),
});

const idsResult = z.object({ ids: z.array(z.string().max(254)).max(25) });

const listResult = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.literal(1),
  result: idsResult,
});

const sharedGoogleLists = {
  mail: {
    operation: "listMail",
    description:
      "List up to 25 Gmail message IDs through your Dispatch Google grant.",
  },
  calendar: {
    operation: "listCalendars",
    description:
      "List up to 25 Google Calendar IDs through your Dispatch Google grant.",
  },
  brain: {
    operation: "listDriveFiles",
    description:
      "List up to 25 Google Drive file IDs through your Dispatch Google grant.",
  },
} as const;

export function createSharedGoogleListAction(
  appId: keyof typeof sharedGoogleLists,
) {
  return defineAction({
    description: sharedGoogleLists[appId].description,
    schema: z.object({}),
    outputSchema: idsResult,
    readOnly: true,
    mcpTool: false,
    persistInBrowser: false,
    async run() {
      const ctx = getRequestContext();
      const email = ctx?.userEmail?.trim().toLowerCase();
      if (!email || ctx?.a2aIdentityAssurance || ctx?.mcpRequestId) {
        fail("A signed-in app user is required.", {
          statusCode: 401,
          errorCode: "user_required",
        });
      }
      const { rows } = await getDbExec().execute({
        sql: 'SELECT id FROM "user" WHERE email = ? AND email_verified = TRUE LIMIT 1',
        args: [email],
      });
      if (typeof rows[0]?.id !== "string") {
        fail("A verified app user is required.", {
          statusCode: 403,
          errorCode: "verified_user_required",
        });
      }
      const hub = getIdentityHubUrl();
      const secret = readDeployCredentialEnv(
        "AGENT_NATIVE_IDENTITY_FEDERATION_SECRET",
      )?.trim();
      if (!hub || !secret) {
        fail("Dispatch Google access is unavailable in this app.", {
          statusCode: 503,
          errorCode: "google_broker_unavailable",
        });
      }
      const token = await signA2AToken(email, undefined, secret, {
        audience,
        expiresIn: "1m",
        extraClaims: { app_id: appId, scope },
      });
      return listSharedGoogle({
        url: `${hub}/_agent-native/a2a-google`,
        token,
        operation: sharedGoogleLists[appId].operation,
      });
    },
  });
}

async function listSharedGoogle(options: {
  url: string;
  token: string;
  operation: (typeof sharedGoogleLists)[keyof typeof sharedGoogleLists]["operation"];
}) {
  const signal = AbortSignal.timeout(20_000);
  const headers = new Headers({
    authorization: `Bearer ${options.token}`,
    "content-type": "application/json",
  });

  async function call(method: "google/claim" | "google/execute") {
    let response: Response;
    try {
      response = await fetch(options.url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method,
          params: { operation: options.operation },
        }),
        redirect: "error",
        cache: "no-store",
        signal,
      });
    } catch {
      fail("Dispatch Google access is unavailable.", {
        statusCode: 502,
        errorCode: "google_broker_unavailable",
      });
    }
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 403) {
        fail("This app does not have an active Dispatch Google grant.", {
          statusCode: 403,
          errorCode: "google_broker_denied",
        });
      }
      if (response.status === 429) {
        fail("Dispatch Google access reached its request limit.", {
          statusCode: 429,
          errorCode: "google_broker_rate_limited",
        });
      }
      fail("Dispatch Google access is unavailable.", {
        statusCode: 502,
        errorCode: "google_broker_unavailable",
      });
    }
    try {
      const bytes = await readBoundedResponseBytes(response, 16 * 1024);
      return JSON.parse(Buffer.from(bytes).toString("utf8"));
    } catch {
      fail("Dispatch returned an invalid Google response.", {
        statusCode: 502,
        errorCode: "google_broker_invalid_response",
      });
    }
  }

  const claim = handleResult.safeParse(await call("google/claim"));
  if (!claim.success) {
    fail("Dispatch returned an invalid Google grant.", {
      statusCode: 502,
      errorCode: "google_broker_invalid_response",
    });
  }
  headers.set("x-agent-native-google-grant", claim.data.result.handle);
  const result = listResult.safeParse(await call("google/execute"));
  if (!result.success) {
    fail("Dispatch returned an invalid Google result.", {
      statusCode: 502,
      errorCode: "google_broker_invalid_response",
    });
  }
  return result.data.result;
}
