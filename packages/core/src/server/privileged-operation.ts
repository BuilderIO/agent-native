import {
  defineEventHandler,
  getMethod,
  setResponseStatus,
  type EventHandler,
  type H3Event,
} from "h3";

import { fail, type ActionRunContext } from "../action.js";
import {
  isAnonymousPublicViewerEmail,
  isAnonymousWaitlistSessionEmail,
} from "./anonymous-identity.js";
import {
  refusesLocalDevCredential,
  type LocalDevCredentialRequest,
} from "./local-dev-identity.js";
import { getRequestContext, getRequestUserEmail } from "./request-context.js";

export const PRIVILEGED_OPERATION_REFUSED_ERROR_CODE =
  "privileged_operation_refused";

export const PRIVILEGED_OPERATION_REFUSED_MESSAGE =
  "Only a signed-in account can change credentials or deployment settings, or send requests with stored credentials. Everyone who opens this app without signing in shares one identity, so it cannot. Sign in, set the value in the deployment's environment variables, or make the change from the app's dev server on localhost.";

/**
 * Whether `email` must be refused a privileged operation: one that writes
 * credentials or deployment configuration, or sends requests out with stored
 * credentials. Such an operation needs an identity that is one person's: a
 * missing identity and an anonymous public session are everyone's, and so is
 * the AUTH_DISABLED dev identity anywhere `refusesLocalDevCredential` refuses
 * it, which is everywhere but the developer's own machine.
 */
export function refusesPrivilegedOperation(
  email: string | null | undefined,
  request: LocalDevCredentialRequest,
): boolean {
  if (!email?.trim()) return true;
  if (
    isAnonymousWaitlistSessionEmail(email) ||
    isAnonymousPublicViewerEmail(email)
  ) {
    return true;
  }
  return refusesLocalDevCredential(email, request);
}

/**
 * `refusesPrivilegedOperation` for an OAuth provider's redirect back to the
 * app. That redirect is a cross-site navigation by design, so the dev identity
 * is not held to the same-origin half of the loopback rule here. The flow
 * state the start route bound, and that route does hold it to that half, is
 * what ties the callback to the developer.
 */
export function refusesPrivilegedOAuthCallback(
  email: string | null | undefined,
  event: H3Event,
): boolean {
  if (!email?.trim()) return true;
  if (
    isAnonymousWaitlistSessionEmail(email) ||
    isAnonymousPublicViewerEmail(email)
  ) {
    return true;
  }
  return refusesLocalDevCredential(email, event, { providerRedirect: true });
}

/**
 * The refusal body for a privileged route, with its status set, or `null`
 * when `email` may proceed.
 */
export function privilegedRequestRefusal(
  event: H3Event,
  email: string | null | undefined,
): { error: string; errorCode?: string } | null {
  if (!email?.trim()) {
    setResponseStatus(event, 401);
    return { error: "Authentication required" };
  }
  if (!refusesPrivilegedOperation(email, event)) return null;
  setResponseStatus(event, 403);
  return {
    error: PRIVILEGED_OPERATION_REFUSED_MESSAGE,
    errorCode: PRIVILEGED_OPERATION_REFUSED_ERROR_CODE,
  };
}

/**
 * Why a privileged action call is refused, or `null` when every identity it
 * runs under may run one. The CLI is a process on this machine, or the dev
 * action bridge, which demands a token only such a process can read.
 */
function privilegedActionCallerRefusal(
  ctx: ActionRunContext | undefined,
): "unauthenticated" | "refused" | null {
  if (ctx?.caller === "cli") return null;
  const anonymousRun = getRequestContext()?.agentRunAnonymous === true;
  const emails = [ctx?.userEmail, getRequestUserEmail()].filter(
    (email): email is string => Boolean(email?.trim()),
  );
  if (
    !anonymousRun &&
    emails.length > 0 &&
    emails.every(
      (email) => !refusesPrivilegedOperation(email, "request-context"),
    )
  ) {
    return null;
  }
  return emails.length === 0 && !anonymousRun ? "unauthenticated" : "refused";
}

/** Whether `assertPrivilegedActionCaller` would let this call through. */
export function mayRunPrivilegedAction(
  ctx: ActionRunContext | undefined,
): boolean {
  return privilegedActionCallerRefusal(ctx) === null;
}

/** Refuses a privileged action call unless `mayRunPrivilegedAction`. */
export function assertPrivilegedActionCaller(
  ctx: ActionRunContext | undefined,
): void {
  const refusal = privilegedActionCallerRefusal(ctx);
  if (!refusal) return;
  if (refusal === "unauthenticated") {
    fail("Not authenticated.", { errorCode: "unauthorized", statusCode: 401 });
  }
  fail(PRIVILEGED_OPERATION_REFUSED_MESSAGE, {
    errorCode: PRIVILEGED_OPERATION_REFUSED_ERROR_CODE,
    statusCode: 403,
  });
}

/**
 * `run` with `assertPrivilegedActionCaller` in front of the calls
 * `isPrivileged` names, for a framework entry built without `defineAction`.
 */
export function guardPrivilegedRun<TArgs, TResult>(
  run: (args: TArgs, ctx?: ActionRunContext) => Promise<TResult>,
  isPrivileged: (args: TArgs) => boolean,
): (args: TArgs, ctx?: ActionRunContext) => Promise<TResult> {
  return async (args, ctx) => {
    if (isPrivileged(args)) assertPrivilegedActionCaller(ctx);
    return run(args, ctx);
  };
}

const isWriteMethod = (event: H3Event) => {
  const method = getMethod(event);
  return method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
};

/**
 * `handler` behind `privilegedRequestRefusal` for the requests `applies`
 * names, by default every write. The caller is the request's session.
 */
export function privilegedRouteHandler(
  handler: EventHandler,
  applies: (event: H3Event) => boolean = isWriteMethod,
): EventHandler {
  return defineEventHandler(async (event) => {
    if (applies(event)) {
      const refusal = await privilegedSessionRefusal(event);
      if (refusal) return refusal;
    }
    return handler(event);
  });
}

/** `privilegedRequestRefusal` for the request's own session. */
export async function privilegedSessionRefusal(
  event: H3Event,
): Promise<{ error: string; errorCode?: string } | null> {
  const { getSession } = await import("./auth.js");
  const session = await getSession(event);
  return privilegedRequestRefusal(event, session?.email);
}

export const everyRequest = () => true;
