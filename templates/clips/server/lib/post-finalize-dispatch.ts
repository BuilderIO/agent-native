import {
  AGENT_BACKGROUND_PROCESSOR_FIELD,
  AGENT_BACKGROUND_PROCESSOR_ROUTE,
  AGENT_BACKGROUND_PROCESSOR_ROUTE_FIELD,
  dispatchPathTargetsNetlifyBackgroundFunction,
  resolveDurableBackgroundDispatchPath,
  scopedAgentAccessResourceId,
  signShortLivedToken,
} from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";

export type PostFinalizeJobKind =
  | "media-ready"
  | "seekable"
  | "thumbnail"
  | "transcript"
  | "brain-export"
  | "loom-import"
  | "meeting-finalize"
  | "stitch";

export const POST_FINALIZE_JOB_TOKEN_KIND = "clips-post-finalize-job";

const DISPATCH_SETTLE_MS = 250;
const DISPATCH_ACCEPTANCE_TIMEOUT_MS = 10_000;

function normalizeBasePath(value: string | undefined): string {
  const normalized = (value ?? "").trim().replace(/^\/+|\/+$/g, "");
  return normalized ? `/${normalized}` : "";
}

function resolveWorkerUrl(pathname: string): string {
  const configuredOrigin =
    process.env.APP_URL ||
    process.env.URL ||
    process.env.DEPLOY_URL ||
    process.env.BETTER_AUTH_URL;
  const origin =
    configuredOrigin ||
    `http://localhost:${process.env.NITRO_PORT || process.env.PORT || "3000"}`;
  const url = new URL(origin);
  url.pathname = pathname;
  url.search = "";
  url.hash = "";
  return url.toString();
}

function postFinalizeProcessorRoute(): string {
  const basePath = normalizeBasePath(
    process.env.VITE_APP_BASE_PATH || process.env.APP_BASE_PATH,
  );
  return `${basePath}/api/_agent-native-background/post-finalize-worker`;
}

/** Whether dispatched jobs run in a Netlify background function (15 minutes). */
export function postFinalizeRunsInBackgroundFunction(): boolean {
  return dispatchPathTargetsNetlifyBackgroundFunction(
    resolveDurableBackgroundDispatchPath(postFinalizeProcessorRoute()),
  );
}

export function postFinalizeJobResourceId(
  recordingId: string,
  kind: PostFinalizeJobKind,
  requestedByEmail?: string,
): string {
  return requestedByEmail
    ? `${recordingId}:${kind}:caller:${encodeURIComponent(requestedByEmail)}`
    : `${recordingId}:${kind}`;
}

export async function dispatchPostFinalizeJob(args: {
  recordingId: string;
  kind: PostFinalizeJobKind;
  delayMs?: number;
  retryAttempt?: number;
  uploadAttemptId?: string | null;
  uploadGenerationId?: string | null;
  regenerate?: boolean;
  replaceImportId?: string | null;
  requireAccepted?: boolean;
  /**
   * Waits for a durable background function to accept the job (a quick 202),
   * but on a long-lived server only lets the request leave, like the default:
   * there the worker runs the job inside that request, which may take long.
   * A refused durable dispatch throws instead of running the job inline.
   */
  awaitDurableAcceptance?: boolean;
  requestedByEmail?: string;
}): Promise<void> {
  const {
    requireAccepted = false,
    awaitDurableAcceptance = false,
    requestedByEmail: suppliedCaller,
    ...options
  } = args;
  const requestedByEmail =
    args.kind === "transcript" || args.kind === "meeting-finalize"
      ? (suppliedCaller ?? getRequestUserEmail())?.trim().toLowerCase()
      : undefined;
  const job = { ...options, ...(requestedByEmail ? { requestedByEmail } : {}) };
  // Older owner-processing jobs keep their scope. Caller-bound transcript/meeting
  // jobs must fail closed if routed to a worker that predates caller binding.
  const token = signShortLivedToken({
    resourceId: scopedAgentAccessResourceId(
      POST_FINALIZE_JOB_TOKEN_KIND,
      postFinalizeJobResourceId(job.recordingId, job.kind, requestedByEmail),
    ),
    ttlSeconds: 10 * 60,
  });
  const processorRoute = postFinalizeProcessorRoute();
  const dispatchPath = resolveDurableBackgroundDispatchPath(processorRoute);
  const workerUrl = resolveWorkerUrl(dispatchPath);
  const usesDurableBackground =
    dispatchPathTargetsNetlifyBackgroundFunction(dispatchPath);
  const awaitAcceptance =
    requireAccepted || (awaitDurableAcceptance && usesDurableBackground);
  const body = JSON.stringify({
    ...job,
    token,
    ...(usesDurableBackground
      ? {
          [AGENT_BACKGROUND_PROCESSOR_FIELD]: AGENT_BACKGROUND_PROCESSOR_ROUTE,
          [AGENT_BACKGROUND_PROCESSOR_ROUTE_FIELD]: processorRoute,
        }
      : {}),
  });
  console.log("[post-finalize] dispatching", {
    recordingId: args.recordingId,
    kind: args.kind,
    workerUrl,
    usesDurableBackground,
  });
  const post = (url: string, signal?: AbortSignal) =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      ...(signal ? { signal } : {}),
    });
  const responseError = (response: Response) => {
    throw new Error(
      `Post-finalize ${args.kind} worker returned HTTP ${response.status}`,
    );
  };
  const requestDurableAcceptance = async () => {
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        post(workerUrl, controller.signal),
        new Promise<Response>((_, reject) => {
          timeout = setTimeout(() => {
            reject(
              new Error(
                `Post-finalize ${args.kind} worker acceptance timed out after ${DISPATCH_ACCEPTANCE_TIMEOUT_MS}ms`,
              ),
            );
            controller.abort();
          }, DISPATCH_ACCEPTANCE_TIMEOUT_MS);
        }),
      ]);
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  };
  const dispatch = (async () => {
    const initialResponse =
      usesDurableBackground && awaitAcceptance
        ? await requestDurableAcceptance()
        : await post(workerUrl);
    const response =
      usesDurableBackground && !initialResponse.ok && !awaitDurableAcceptance
        ? await post(resolveWorkerUrl(processorRoute))
        : initialResponse;
    if (response.ok) {
      console.log("[post-finalize] dispatch accepted", {
        recordingId: args.recordingId,
        kind: args.kind,
        status: response.status,
      });
      return;
    }
    responseError(response);
  })();

  dispatch.catch((err) => {
    console.error("[post-finalize] worker dispatch failed", {
      recordingId: args.recordingId,
      kind: args.kind,
      workerUrl,
      error: err instanceof Error ? err.message : String(err),
    });
  });

  if (awaitAcceptance) {
    await dispatch;
    return;
  }

  await Promise.race([
    dispatch,
    new Promise<void>((resolve) => setTimeout(resolve, DISPATCH_SETTLE_MS)),
  ]);
}
