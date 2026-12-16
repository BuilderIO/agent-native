import { eq } from "drizzle-orm";
import {
  defineEventHandler,
  getHeader,
  readBody,
  setResponseStatus,
  type H3Event,
} from "h3";
import { createRemoteJWKSet, jwtVerify } from "jose";

import { getDb } from "../../../db/index.js";
import { mailSyncAccounts } from "../../../db/schema.js";
import { recordInboxPushInvalidation } from "../../../lib/mail-inbox-store.js";
import { runPushedMailboxSyncs } from "../../../lib/mail-sync-worker.js";

const GOOGLE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

async function verifyPubSubToken(authHeader: string): Promise<void> {
  if (!authHeader.startsWith("Bearer ")) {
    throw new Error("missing bearer token");
  }
  const token = authHeader.slice(7);
  // guard:allow-env-credential — deployment-level Pub/Sub audience, shared by all users, not a user credential
  const audience = process.env.GMAIL_PUSH_AUDIENCE;
  if (!audience) {
    throw new Error("GMAIL_PUSH_AUDIENCE not configured");
  }

  const { payload } = await jwtVerify(token, GOOGLE_JWKS, {
    issuer: GOOGLE_ISSUERS,
    audience,
  });

  if (payload.email_verified !== true) {
    throw new Error("email_verified claim is not true");
  }

  // guard:allow-env-credential — deployment-level Pub/Sub signer identity, shared by all users, not a user credential
  const expectedSigner = process.env.GMAIL_PUSH_SIGNER_EMAIL;
  if (!expectedSigner) {
    throw new Error("GMAIL_PUSH_SIGNER_EMAIL not configured");
  }
  if (payload.email !== expectedSigner) {
    throw new Error(`unexpected signer: ${String(payload.email)}`);
  }
}

type PushPayload = {
  emailAddress?: string;
  historyId?: string;
};

export default defineEventHandler(async (event: H3Event) => {
  // guard:allow-env-credential — deployment-level Pub/Sub audience, shared by all users, not a user credential
  const audience = process.env.GMAIL_PUSH_AUDIENCE;
  if (!audience) {
    setResponseStatus(event, 503);
    return { ok: false, error: "push endpoint disabled" };
  }

  const authHeader = getHeader(event, "authorization") || "";
  try {
    await verifyPubSubToken(authHeader);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "unknown error";
    console.warn(`[gmail-push] OIDC verify failed: ${message}`);
    setResponseStatus(event, 401);
    return { ok: false, error: "unauthorized" };
  }

  let body: any;
  try {
    body = await readBody(event);
  } catch {
    console.warn("[gmail-push] malformed body");
    return { ok: true };
  }

  const encoded = body?.message?.data;
  if (typeof encoded !== "string") {
    console.warn("[gmail-push] missing message.data");
    return { ok: true };
  }

  let payload: PushPayload;
  try {
    const decoded = Buffer.from(encoded, "base64").toString("utf-8");
    payload = JSON.parse(decoded);
  } catch {
    console.warn("[gmail-push] failed to decode/parse message.data");
    return { ok: true };
  }

  const accountEmail = payload.emailAddress;
  if (!accountEmail) {
    console.warn("[gmail-push] payload missing emailAddress");
    return { ok: true };
  }

  try {
    const rows = await getDb()
      .select({ ownerEmail: mailSyncAccounts.ownerEmail })
      .from(mailSyncAccounts)
      .where(eq(mailSyncAccounts.accountEmail, accountEmail.toLowerCase()));

    for (const row of rows) {
      await recordInboxPushInvalidation(row.ownerEmail, accountEmail);
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "unknown error";
    console.warn(`[gmail-push] processing failed: ${message}`);
    setResponseStatus(event, 500);
    return { ok: false, error: "processing failed" };
  }

  // The push is persisted above (the generation is what the 60 s sweep keys
  // runs the mailbox's leased history sync within a short deadline and never
  // fails the acknowledgement. A held lease means a sync is already running,
  // and that owner drains the new generation before it lets go.
  try {
    await runPushedMailboxSyncs(accountEmail);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.name : "unknown";
    console.warn(`[gmail-push] inline sync failed: ${message}`);
  }

  return { ok: true };
});
