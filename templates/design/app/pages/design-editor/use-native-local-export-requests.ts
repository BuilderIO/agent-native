import {
  callAction,
  getBrowserTabId,
  readClientAppState,
  useChangeVersion,
  useSyncStreamConnected,
} from "@agent-native/core/client/hooks";
import { agentNativeApiDisabledReason } from "@agent-native/core/client/host";
import {
  classifyNativeLocalExportNavigation,
  nativeLocalExportStateKey,
  nativeLocalExportStateSchema,
  type NativeLocalExportState,
} from "@shared/native-local-export";
import { useEffect, useRef } from "react";

type LocalExportFailureCode = NonNullable<
  NativeLocalExportState["failure"]
>["code"];

export type NativeLocalExportHandler = (
  request: NativeLocalExportState,
  signal: AbortSignal,
) => Promise<{ attachmentRef: string; bytes: number }>;

const documentIdKey = Symbol.for(
  "agent-native.design.local-export.document-id",
);

export function nativeLocalExportDocumentId(doc: Document): string {
  const existing = Reflect.get(doc, documentIdKey);
  if (existing !== undefined) {
    if (typeof existing !== "string" || !/^[0-9a-f-]{36}$/i.test(existing))
      throw new NativeLocalExportClientError(
        "client-unavailable",
        "The editor document identity is unreadable.",
      );
    return existing;
  }
  const id = crypto.randomUUID();
  Object.defineProperty(doc, documentIdKey, { value: id });
  return id;
}

export class NativeLocalExportClientError extends Error {
  constructor(
    readonly code: LocalExportFailureCode,
    message: string,
  ) {
    super(message);
    this.name = "NativeLocalExportClientError";
  }
}

export async function executeNativeLocalExportRequest(args: {
  request: NativeLocalExportState;
  designId: string;
  tabId: string;
  documentId: string;
  signal: AbortSignal;
  onExport: NativeLocalExportHandler;
  invoke: (name: string, input: Record<string, unknown>) => Promise<unknown>;
  observeCancellation: (
    claimed: NativeLocalExportState,
    onCancel: () => void,
    onFailure: (error: unknown) => void,
  ) => () => void;
}): Promise<void> {
  const {
    request,
    designId,
    tabId,
    documentId,
    signal,
    onExport,
    invoke,
    observeCancellation,
  } = args;
  if (
    request.designId !== designId ||
    request.tabId !== tabId ||
    request.status !== "pending"
  )
    throw new NativeLocalExportClientError(
      "client-unavailable",
      "The local export request does not match this editor tab.",
    );
  if (request.targetDocumentId && request.targetDocumentId !== documentId)
    throw new NativeLocalExportClientError(
      "client-unavailable",
      "This editor document no longer owns the local export.",
    );
  if (signal.aborted)
    throw new NativeLocalExportClientError("canceled", "Export was canceled.");
  let claimed: NativeLocalExportState;
  try {
    claimed = nativeLocalExportStateSchema.parse(
      await invoke("claim-native-local-export", {
        designId,
        requestId: request.requestId,
        documentId,
      }),
    );
  } catch (claimError) {
    const code =
      claimError !== null &&
      typeof claimError === "object" &&
      "errorCode" in claimError
        ? claimError.errorCode
        : undefined;
    if (typeof code === "string" || request.targetDocumentId !== documentId)
      throw claimError;
    try {
      await invoke("finish-native-local-export", {
        designId,
        requestId: request.requestId,
        documentId,
        result: {
          status: "failed",
          code: "client-unavailable",
          message:
            claimError instanceof Error && claimError.message
              ? claimError.message.slice(0, 300)
              : "client-unavailable",
        },
      });
    } catch (reportError) {
      throw new NativeLocalExportReportError(claimError, reportError);
    }
    throw claimError;
  }
  if (
    claimed.status !== "running" ||
    claimed.designId !== designId ||
    claimed.tabId !== tabId ||
    claimed.ownerDocumentId !== documentId ||
    claimed.requestId !== request.requestId
  )
    throw new NativeLocalExportClientError(
      "client-unavailable",
      "The local export claim did not match this editor tab.",
    );
  const controller = new AbortController();
  let monitorFailed = false;
  let monitorFailure: unknown;
  const stopObserving = observeCancellation(
    claimed,
    () => controller.abort(),
    (error) => {
      monitorFailed = true;
      monitorFailure = error;
      controller.abort();
    },
  );
  const onAbort = () => controller.abort();
  signal.addEventListener("abort", onAbort, { once: true });
  const remainingMs = Math.max(0, claimed.expiresAt - Date.now());
  let leaseExpired = remainingMs === 0;
  let attachment: Awaited<ReturnType<NativeLocalExportHandler>>;
  if (leaseExpired) controller.abort();
  const leaseTimer = setTimeout(() => {
    leaseExpired = true;
    controller.abort();
  }, remainingMs);
  try {
    if (signal.aborted || controller.signal.aborted)
      throw new NativeLocalExportClientError(
        "canceled",
        "Export was canceled.",
      );
    attachment = await onExport(claimed, controller.signal);
  } catch (error) {
    const failure = monitorFailed ? monitorFailure : error;
    const code =
      failure instanceof NativeLocalExportClientError
        ? failure.code
        : monitorFailed
          ? "client-unavailable"
          : leaseExpired
            ? "client-unavailable"
            : controller.signal.aborted
              ? "canceled"
              : "render-failed";
    const detail =
      failure !== null &&
      typeof failure === "object" &&
      "message" in failure &&
      typeof failure.message === "string"
        ? failure.message
        : code;
    const sourceCode =
      !(failure instanceof NativeLocalExportClientError) &&
      failure !== null &&
      typeof failure === "object" &&
      "code" in failure &&
      typeof failure.code === "string"
        ? failure.code.slice(0, 80)
        : undefined;
    const message = (sourceCode ? `${sourceCode}: ${detail}` : detail).slice(
      0,
      300,
    );
    try {
      await invoke("finish-native-local-export", {
        designId,
        requestId: claimed.requestId,
        documentId,
        result: { status: "failed", code, message },
      });
    } catch (finishError) {
      throw new NativeLocalExportReportError(failure, finishError);
    }
    throw failure;
  } finally {
    clearTimeout(leaseTimer);
    signal.removeEventListener("abort", onAbort);
    stopObserving();
  }
  await invoke("finish-native-local-export", {
    designId,
    requestId: claimed.requestId,
    documentId,
    result: { status: "completed", attachmentRef: attachment.attachmentRef },
  });
}

export function observeNativeLocalExportCancellation(args: {
  request: NativeLocalExportState;
  readState: () => Promise<unknown>;
  onCancel: () => void;
  onFailure: (error: unknown) => void;
  intervalMs?: number;
}): () => void {
  let stopped = false;
  let reading = false;
  const check = async () => {
    if (stopped || reading) return;
    reading = true;
    try {
      const raw = await args.readState();
      if (stopped) return;
      if (raw === null)
        throw new NativeLocalExportClientError(
          "client-unavailable",
          "The local export request disappeared during capture.",
        );
      const current = nativeLocalExportStateSchema.parse(raw);
      if (current.requestId !== args.request.requestId)
        throw new NativeLocalExportClientError(
          "client-unavailable",
          "The local export request changed during capture.",
        );
      if (
        current.status === "cancel-requested" ||
        current.status === "canceled"
      ) {
        stopped = true;
        clearInterval(timer);
        args.onCancel();
      } else if (current.status === "expired") {
        throw new NativeLocalExportClientError(
          current.failure?.code === "editor-left"
            ? "editor-left"
            : "client-unavailable",
          current.failure?.message ?? "The local export lease expired.",
        );
      }
    } catch (error) {
      if (!stopped) {
        stopped = true;
        clearInterval(timer);
        args.onFailure(error);
      }
    } finally {
      reading = false;
    }
  };
  const timer = setInterval(() => void check(), args.intervalMs ?? 500);
  void check();
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

export class NativeLocalExportReportError extends Error {
  constructor(
    readonly exportError: unknown,
    readonly reportError: unknown,
  ) {
    super("Local export failed, and its failure could not be reported.");
    this.name = "NativeLocalExportReportError";
  }
}

const POLL_MS = 2000;
const STREAM_BACKSTOP_POLL_MS = 20_000;

export function useNativeLocalExportRequests(args: {
  designId: string | undefined;
  isSignedIn: boolean;
  enabled: boolean;
  onExport: NativeLocalExportHandler;
  onError: (error: unknown) => void;
}): void {
  const handlers = useRef({ onExport: args.onExport, onError: args.onError });
  handlers.current = { onExport: args.onExport, onError: args.onError };
  // With the stream connected the request's own app-state event wakes the
  // poll; the slower backstop still fits inside the 90 s pending window. An
  // unregistered tab keeps the fast tick, which also retries registration.
  const streamConnected = useRef(false);
  streamConnected.current = useSyncStreamConnected();
  const requestVersion = useChangeVersion(
    args.designId
      ? `app-state:${nativeLocalExportStateKey(args.designId, getBrowserTabId())}`
      : "",
  );
  const pollNow = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (requestVersion > 0) pollNow.current?.();
  }, [requestVersion]);
  useEffect(() => {
    const designId = args.designId;
    if (
      !args.enabled ||
      !args.isSignedIn ||
      !designId ||
      agentNativeApiDisabledReason()
    )
      return;
    const tabId = getBrowserTabId();
    const documentId = nativeLocalExportDocumentId(document);
    const controller = new AbortController();
    let busy = false;
    let pollAgain = false;
    let registering = false;
    let registered = false;
    let registrationFailures = 0;
    let readFailureReported = false;
    let attemptedRequestKey: string | undefined;
    const register = async () => {
      if (registering || controller.signal.aborted) return;
      registering = true;
      try {
        const navigation = await readClientAppState(`navigation:${tabId}`);
        const state = classifyNativeLocalExportNavigation(navigation, designId);
        if (state === "unreadable")
          throw new NativeLocalExportClientError(
            "client-unavailable",
            "The editor navigation state is unreadable.",
          );
        if (state !== "matching" || controller.signal.aborted) return;
        await callAction(
          "register-native-render-context",
          {
            designId,
            documentId,
          },
          { signal: controller.signal, timeoutMs: 8_000 },
        );
        registered = true;
        registrationFailures = 0;
      } catch (error) {
        registrationFailures += 1;
        if (registrationFailures === 2 && !controller.signal.aborted)
          handlers.current.onError(error);
      } finally {
        registering = false;
      }
    };
    const poll = async () => {
      if (controller.signal.aborted) return;
      if (busy) {
        pollAgain = true;
        return;
      }
      busy = true;
      let readingState = true;
      try {
        const raw = await readClientAppState(
          nativeLocalExportStateKey(designId, tabId),
        );
        if (controller.signal.aborted) return;
        if (raw === null) {
          readFailureReported = false;
          return;
        }
        const request = nativeLocalExportStateSchema.parse(raw);
        readFailureReported = false;
        readingState = false;
        const requestKey = `${request.requestId}:${request.targetDocumentId ?? ""}`;
        if (request.status !== "pending" || requestKey === attemptedRequestKey)
          return;
        attemptedRequestKey = requestKey;
        await executeNativeLocalExportRequest({
          request,
          designId,
          tabId,
          documentId,
          signal: controller.signal,
          onExport: (value, signal) => handlers.current.onExport(value, signal),
          invoke: (name, input) => callAction(name, input),
          observeCancellation: (claimed, onCancel, onFailure) =>
            observeNativeLocalExportCancellation({
              request: claimed,
              readState: () =>
                readClientAppState(nativeLocalExportStateKey(designId, tabId)),
              onCancel,
              onFailure,
            }),
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (readingState) {
          if (readFailureReported) return;
          readFailureReported = true;
        }
        handlers.current.onError(error);
      } finally {
        busy = false;
        if (pollAgain) {
          pollAgain = false;
          void poll();
        }
      }
    };
    let timer: number | undefined;
    const tick = () => {
      void poll();
      if (!registered) void register();
      timer = window.setTimeout(
        tick,
        registered && streamConnected.current
          ? STREAM_BACKSTOP_POLL_MS
          : POLL_MS,
      );
    };
    pollNow.current = () => void poll();
    tick();
    const registrationTimer = window.setInterval(() => {
      registered = false;
      void register();
    }, 15000);
    return () => {
      controller.abort();
      pollNow.current = null;
      window.clearTimeout(timer);
      window.clearInterval(registrationTimer);
    };
  }, [args.designId, args.enabled, args.isSignedIn]);
}
