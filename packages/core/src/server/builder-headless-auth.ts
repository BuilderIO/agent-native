import { createHash, createHmac, randomBytes } from "node:crypto";

import { getAppConfig } from "../app-config/index.js";
import {
  BuilderAccountProvisioningError,
  BuilderApiTimeoutError,
  fetchBuilderApi,
  getBuilderApiHost,
} from "./builder-browser.js";
import {
  BUILDER_DESIGN_CLIENT_INFORMATION,
  BUILDER_OAUTH_ISSUER,
  BUILDER_OAUTH_RESOURCE,
  finishBuilderOAuthAuthorization,
  startBuilderOAuthAuthorization,
} from "./builder-oauth.js";

const HEADLESS_VERSION = "agent-native-account-v4";

export function isRetryableHeadlessFailure(error: unknown): boolean {
  if (!(error instanceof BuilderAccountProvisioningError)) return true;
  if (error.transport) return true;
  if (
    error.code === "account_provisioning" ||
    error.code === "request_replayed"
  )
    return true;
  if (
    error.code === "headless_authorization_disabled" ||
    error.code === "agent_native_not_configured"
  )
    return false;
  const status = error.upstreamStatus;
  return status === 429 || (status !== null && status >= 500);
}

export function isBuilderHeadlessAuthConfigured(): boolean {
  return Boolean(getAppConfig().onboarding.builderHeadlessAuthSecret);
}

/** The PKCE verifier stays on this server, so Builder's code is useless to anyone else. */
export async function authorizeBuilderHeadless(input: {
  ownerEmail: string;
  name?: string;
  agentNativeApp?: string;
  redirectUri: string;
}): Promise<void> {
  const secret = getAppConfig().onboarding.builderHeadlessAuthSecret;
  if (!secret) {
    throw new Error(
      "BUILDER_HEADLESS_AUTH_SECRET is required for headless Builder authorization.",
    );
  }
  const email = input.ownerEmail.trim().toLowerCase();
  const started = await startBuilderOAuthAuthorization({
    ownerEmail: email,
    redirectUri: input.redirectUri,
    state: randomBytes(32).toString("base64url"),
    clientInformation: BUILDER_DESIGN_CLIENT_INFORMATION,
  });
  const params = new URL(started.authorizationUrl).searchParams;
  const rawBody = JSON.stringify({
    email,
    name:
      input.name?.trim().slice(0, 120) || email.slice(0, email.indexOf("@")),
    ...(input.agentNativeApp ? { agentNativeApp: input.agentNativeApp } : {}),
    authorization: {
      client_id: params.get("client_id"),
      redirect_uri: params.get("redirect_uri"),
      response_type: params.get("response_type"),
      code_challenge: params.get("code_challenge"),
      code_challenge_method: params.get("code_challenge_method"),
      state: params.get("state"),
      scope: params.get("scope"),
      resource: params.get("resource") ?? BUILDER_OAUTH_RESOURCE,
    },
  });
  const timestamp = String(Date.now());
  const requestId = randomBytes(32).toString("base64url");
  const signature = createHmac("sha256", secret)
    .update(
      [
        HEADLESS_VERSION,
        timestamp,
        requestId,
        createHash("sha256").update(rawBody).digest("hex"),
      ].join("\n"),
    )
    .digest("base64url");
  let response: Response;
  try {
    response = await fetchBuilderApi(
      new URL("/api/v1/accounts/agent-native", getBuilderApiHost()),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-agent-native-account-version": HEADLESS_VERSION,
          "x-agent-native-account-timestamp": timestamp,
          "x-agent-native-account-request-id": requestId,
          "x-agent-native-account-signature": signature,
        },
        body: rawBody,
      },
      "headless authorization",
    );
  } catch (error) {
    throw new BuilderAccountProvisioningError(
      "Builder headless authorization failed",
      undefined,
      null,
      null,
      null,
      error instanceof BuilderApiTimeoutError ? "timeout" : "unreachable",
    );
  }
  const body: unknown = await response.json().catch(
    () => null, // coercion-ok: an unreadable body still fails below on the status or the missing code
  );
  const parsed =
    body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  if (!response.ok) {
    throw new BuilderAccountProvisioningError(
      `Builder headless authorization failed (${response.status})`,
      typeof parsed?.code === "string" ? parsed.code : undefined,
      response.status,
    );
  }
  if (typeof parsed?.code !== "string" || !parsed.code) {
    throw new BuilderAccountProvisioningError(
      "Builder headless authorization returned no code",
      undefined,
      response.status,
      null,
      null,
      "invalid_response",
    );
  }
  await finishBuilderOAuthAuthorization({
    ownerEmail: email,
    scope: "user",
    code: parsed.code,
    iss: BUILDER_OAUTH_ISSUER,
    pending: started.pending,
  });
}
