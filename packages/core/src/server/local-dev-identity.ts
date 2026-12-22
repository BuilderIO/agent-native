import type { H3Event } from "h3";

import {
  isAnonymousPublicViewerEmail,
  isAnonymousWaitlistSessionEmail,
} from "./anonymous-identity.js";
import { isLoopbackRequest, isPublicDevContainer } from "./loopback.js";
import { isDevEnvironment } from "./oauth-return-url.js";
import {
  getRequestIsLoopback,
  getRequestRunContext,
} from "./request-context.js";
import { isSameOriginRequest } from "./request-origin.js";

/**
 * The identity every request gets under `AUTH_DISABLED`, which is also the
 * local auto dev account. It belongs to whoever reaches the server, so it is
 * the developer only when the request comes from the developer's own machine.
 */
export const LOCAL_DEV_IDENTITY_EMAIL = "dev@local.test";

/**
 * Pre-`dev@local.test` local dev databases may still hold this account. It is
 * the dev account too, so it never counts as a real signup.
 */
export const LEGACY_LOCAL_DEV_IDENTITY_EMAIL = "dev@local";

export function isLocalDevIdentityEmail(email: string | undefined): boolean {
  const normalized = email?.trim().toLowerCase();
  return (
    normalized === LOCAL_DEV_IDENTITY_EMAIL ||
    normalized === LEGACY_LOCAL_DEV_IDENTITY_EMAIL
  );
}

/**
 * The owner Plan's local mode gives every request without a session. Like the
 * dev identity, it is whoever reaches the server.
 */
const LOCAL_PLAN_OWNER_EMAIL = "local@agent-native.local";

/**
 * Where to read whether the request is loopback: the H3 event, for a route
 * handler, or `"request-context"`, for code running inside the request context
 * (actions and the helpers they call). `undefined` means there is no request to
 * check.
 */
export type LocalDevCredentialRequest = H3Event | "request-context" | undefined;

/**
 * Whether a credential for `email` must be refused, whether being issued or
 * presented: the local dev identity holds one only on a loopback request to a
 * development server on the developer's own machine, and with no request to
 * check it holds none. A Builder cloud dev container never counts, whatever
 * its local-dev settings: its public preview proxy delivers every visitor's
 * request as loopback. A background worker's request is server-to-server, so
 * a loopback address on it is not the developer's machine either. Every
 * credential path for the dev identity goes through this check.
 */
export function refusesLocalDevCredential(
  email: string | undefined,
  request: LocalDevCredentialRequest,
  options: { providerRedirect?: boolean } = {},
): boolean {
  if (
    !isLocalDevIdentityEmail(email) &&
    email?.trim().toLowerCase() !== LOCAL_PLAN_OWNER_EMAIL
  ) {
    return false;
  }
  if (!isDevEnvironment() || isPublicDevContainer()) return true;
  if (getRequestRunContext()?.isBackgroundWorker === true) return true;
  if (request === "request-context") return !getRequestIsLoopback();
  if (!request) return true;
  return options.providerRedirect
    ? !isLoopbackRequest(request)
    : !isLocalDevLoopbackRequest(request);
}

/**
 * A loopback request that a page on another site could not have sent. The dev
 * identity rides no cookie, so cookie rules never stop another site's form
 * from posting to the developer's localhost server: only its origin does. The
 * CLI and other local tools send no Origin, and pass.
 */
export function isLocalDevLoopbackRequest(event: H3Event): boolean {
  return isLoopbackRequest(event) && isSameOriginRequest(event);
}

export const LOCAL_DEV_CREDENTIAL_REFUSED_MESSAGE =
  "Credentials are not issued to anonymous visitors, or to the local development identity outside local development. Sign in, configure authentication for this deployment, or connect from this machine over localhost.";

export class LocalDevCredentialRefusedError extends Error {
  readonly statusCode = 403;
  constructor() {
    super(LOCAL_DEV_CREDENTIAL_REFUSED_MESSAGE);
    this.name = "LocalDevCredentialRefusedError";
  }
}

/** Throws `LocalDevCredentialRefusedError` when `refusesLocalDevCredential` refuses. */
export function assertLocalDevCredentialIssuable(
  email: string | undefined,
  request: LocalDevCredentialRequest,
): void {
  if (
    isAnonymousWaitlistSessionEmail(email) ||
    isAnonymousPublicViewerEmail(email) ||
    refusesLocalDevCredential(email, request)
  ) {
    throw new LocalDevCredentialRefusedError();
  }
}
