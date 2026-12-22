import {
  actionErrorMessage,
  callAction,
  useActionMutation,
  useActionQuery,
  useSession,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { buildSignInReturnHref } from "@agent-native/core/client/sign-in-return";
import { Button, ButtonLink } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Callout,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import { Code } from "@agent-native/toolkit/ui/base-ui/code";
import {
  DataList,
  DataListItem,
  DataListLabel,
  DataListValue,
} from "@agent-native/toolkit/ui/base-ui/data-list";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@agent-native/toolkit/ui/base-ui/dialog";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  ChatBubbleIcon,
  CheckCircledIcon,
  EnterIcon,
  InfoCircledIcon,
  LockClosedIcon,
} from "@radix-ui/react-icons";
import { IconDeviceFloppy, IconFolderOpen } from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { useLocation, useNavigate } from "react-router";

import { sendToDesignAgentChat } from "@/lib/agent-chat";
import {
  LOCALHOST_CONSENT_RETURN_PARAM,
  localhostConsentRequestDisposition,
  localhostConsentRequestRefetchInterval,
  localhostConsentReturnPath,
} from "@/pages/design-editor/localhost-consent-request";

export interface LocalhostWriteConsentPayload {
  rootPath: string;
  files: string[];
  onGranted: (grant: {
    grantId: string;
    rootPath: string;
    grantedUntil: string;
  }) => void;
  onCancel: () => void;
  onError?: ((error: unknown) => void) | undefined;
}

type ConsentRefusal = "sign-in" | "denied";

// The grant needs the visitor's own browser sign-in, which a Visual Edit link
// or embed credential never supplies: 401 asks for that sign-in, 403 means the
// signed-in account itself lacks editor access.
function refusalForGrantError(error: unknown): ConsentRefusal | null {
  const status = (error as { status?: unknown } | null)?.status;
  if (status === 401) return "sign-in";
  if (status === 403) return "denied";
  return null;
}

interface LocalhostWriteConsentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  designId: string;
  connectionId: string;
  payload: LocalhostWriteConsentPayload | null;
}

export function LocalhostWriteConsentDialog({
  open,
  onOpenChange,
  designId,
  connectionId,
  payload,
}: LocalhostWriteConsentDialogProps) {
  const t = useT();
  const { status: sessionStatus } = useSession();
  const [grantingFor, setGrantingFor] =
    useState<LocalhostWriteConsentPayload | null>(null);
  const [preparingFor, setPreparingFor] =
    useState<LocalhostWriteConsentPayload | null>(null);
  const [refusal, setRefusal] = useState<{
    payload: LocalhostWriteConsentPayload;
    kind: ConsentRefusal;
  } | null>(null);
  const granting = grantingFor !== null && grantingFor === payload;
  const preparingSignIn = preparingFor !== null && preparingFor === payload;
  const awaitingAnswer = granting || preparingSignIn;
  const sessionPending =
    sessionStatus === "loading" || sessionStatus === "signing-out";
  const blocked =
    (refusal?.payload === payload ? refusal.kind : null) ??
    (sessionStatus === "unauthenticated" ? "sign-in" : null);

  // A grant or sign-in save belongs to the request, design, and connection it
  // started from; once any of them changes or the dialog unmounts, its late
  // result must not run the edit, report, close a newer request, or navigate.
  const liveRequestRef = useRef<object | null>(null);
  useEffect(() => {
    liveRequestRef.current = {};
    return () => {
      liveRequestRef.current = null;
    };
  }, [payload, designId, connectionId]);

  async function handleAllowWrites() {
    if (!payload || !designId || !connectionId || sessionPending || blocked) {
      return;
    }
    const requested = payload;
    const live = liveRequestRef.current;
    setGrantingFor(requested);
    try {
      const result = await callAction<{
        grantId: string;
        rootPath: string;
        grantedUntil: string;
      }>("grant-localhost-write-consent", {
        designId,
        connectionId,
      });
      if (liveRequestRef.current !== live) return;
      requested.onGranted(result);
      onOpenChange(false);
    } catch (error) {
      if (liveRequestRef.current !== live) return;
      const kind = refusalForGrantError(error);
      if (kind) {
        setRefusal({ payload: requested, kind });
        return;
      }
      // The request stays open and pending so Allow writes can be retried.
      if (requested.onError) requested.onError(error);
      else
        toast.add({
          type: "error",
          title: actionErrorMessage(error) ?? t("common.genericError"),
        });
    } finally {
      setGrantingFor((current) => (current === requested ? null : current));
    }
  }

  // Sign-in reloads the page, so this mount's callback cannot survive it.
  // Only the request metadata goes to the server and only its ID rides the
  // return URL; the reopened dialog grants for whoever signed in.
  async function handleSignIn(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    if (!payload || !designId || !connectionId || preparingSignIn) return;
    const requested = payload;
    const live = liveRequestRef.current;
    const returnPath = window.location.pathname;
    setPreparingFor(requested);
    try {
      const queued = await callAction<{ requestId?: string } | null>(
        "request-localhost-write-consent",
        {
          designId,
          connectionId,
          files: requested.files,
          resumeAfterSignIn: true,
        },
      );
      if (liveRequestRef.current !== live) return;
      if (!queued?.requestId) {
        toast.add({
          type: "error",
          title: t("designEditor.localhostConsent.prepareSignInError"),
        });
        return;
      }
      window.location.assign(
        buildSignInReturnHref({
          returnTo: localhostConsentReturnPath(returnPath, queued.requestId),
        }),
      );
    } catch (error) {
      if (liveRequestRef.current !== live) return;
      toast.add({
        type: "error",
        title: actionErrorMessage(error) ?? t("common.genericError"),
      });
    } finally {
      setPreparingFor((current) => (current === requested ? null : current));
    }
  }

  // Cancel, Escape, and the backdrop all wait for a grant or sign-in save in
  // flight: cancelling under it would end a request whose answer is still
  // coming, and a copy saved for sign-in would stay pending and reopen.
  function handleCancel() {
    if (awaitingAnswer) return;
    payload?.onCancel();
    onOpenChange(false);
  }

  if (!payload) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) onOpenChange(next);
        else handleCancel();
      }}
    >
      <DialogPopup>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IconDeviceFloppy />
            {"Allow file writes" /* i18n-ignore */}
          </DialogTitle>
          <DialogDescription>
            {
              "The agent wants to write source files on your machine. This access is scoped to the folder below and expires automatically after 8 hours." /* i18n-ignore */
            }
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <DataList orientation="vertical">
            <DataListItem>
              <DataListLabel>
                <IconFolderOpen aria-hidden />
                {t("localhostWrite.rootFolder")}
              </DataListLabel>
              <DataListValue>
                <Code className="break-all">{payload.rootPath}</Code>
              </DataListValue>
            </DataListItem>
            {payload.files.length > 0 && (
              <DataListItem>
                <DataListLabel>
                  {t("localhostWrite.filesToWrite")}
                </DataListLabel>
                <DataListValue>
                  <ul className="flex flex-col gap-1">
                    {payload.files.map((file) => (
                      <li key={file}>
                        <Code className="break-all">{file}</Code>
                      </li>
                    ))}
                  </ul>
                </DataListValue>
              </DataListItem>
            )}
          </DataList>

          <Text as="p" color="gray">
            {
              "Only text and code files can be written — never secrets like .env or key files. Paths outside the root folder are always blocked." /* i18n-ignore */
            }
          </Text>

          {blocked ? (
            <Callout role="alert" variant="surface" color="warning">
              <CalloutIcon>
                <LockClosedIcon />
              </CalloutIcon>
              <CalloutText>
                {blocked === "sign-in"
                  ? t("localhostWrite.signedOutDescription")
                  : t("localhostWrite.deniedTitle")}
              </CalloutText>
            </Callout>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={awaitingAnswer}
            color="gray"
          >
            {"Cancel" /* i18n-ignore */}
          </Button>
          {blocked === "sign-in" ? (
            <ButtonLink
              href={
                typeof window === "undefined"
                  ? buildSignInReturnHref()
                  : buildSignInReturnHref({
                      returnTo: window.location.pathname,
                    })
              }
              aria-disabled={preparingSignIn || undefined}
              onClick={(event) => void handleSignIn(event)}
            >
              {preparingSignIn ? <Spinner /> : <EnterIcon />}
              {t("localhostWrite.signIn")}
            </ButtonLink>
          ) : blocked === "denied" ? null : (
            <Button
              onClick={() => void handleAllowWrites()}
              disabled={granting || sessionPending}
            >
              {
                granting ? (
                  <>
                    <Spinner />
                    {"Granting…" /* i18n-ignore */}
                  </>
                ) : (
                  "Allow writes"
                ) /* i18n-ignore */
              }
            </Button>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

export type LocalhostWriteConsentNotice =
  | { kind: "approved"; rootPath: string }
  | { kind: "unavailable" };

export interface LocalhostWriteConsentLocalRequest {
  connectionId: string;
  rootPath: string;
  files: string[];
  onGranted: LocalhostWriteConsentPayload["onGranted"];
  onCancel?: (() => void) | undefined;
  onError?: LocalhostWriteConsentPayload["onError"];
}

interface PendingConsentRequest {
  designId: string;
  connectionId: string;
  rootPath: string;
  files: string[];
  requestedAt: string;
  requestId?: string | undefined;
}

function consentRequestKey(designId: string, request: PendingConsentRequest) {
  return `${designId}:${request.requestedAt}:${request.requestId ?? ""}`;
}

/**
 * Editor-wide owner of the write-consent dialog. Agent requests (and requests
 * saved for sign-in) live on the server until the user grants or cancels, so
 * a fresh mount after sign-in reopens the same request. A request that comes
 * back from the server has no edit callback: approving it asks the user to run
 * the edit again instead of replaying anything.
 */
export function useLocalhostWriteConsent({
  designId,
  canEditDesign,
}: {
  designId: string | undefined;
  canEditDesign: boolean;
}) {
  const t = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [payload, setPayload] = useState<LocalhostWriteConsentPayload | null>(
    null,
  );
  const [connectionId, setConnectionId] = useState("");
  const [notice, setNotice] = useState<LocalhostWriteConsentNotice | null>(
    null,
  );
  const [failedClearKey, setFailedClearKey] = useState<string | null>(null);
  const lastHandledKeyRef = useRef<string | null>(null);
  const resolvedReturnRequestIdRef = useRef<string | null>(null);
  const returnRequestId = new URLSearchParams(location.search).get(
    LOCALHOST_CONSENT_RETURN_PARAM,
  );

  // The editor already loads this list; the same query key shares its cache.
  const connectionsQuery = useActionQuery<{ connections?: unknown[] }>(
    "list-localhost-connections",
    { designId: designId ?? "" },
    { enabled: Boolean(designId && canEditDesign) },
  );
  const noLocalhostConnection =
    connectionsQuery.data?.connections?.length === 0;

  // Agent requests run in a design-scoped capability session, separate from
  // the browser's app-state session, so retrieve the handoff through an editor
  // action instead of reading it from client app state.
  const requestQuery = useActionQuery(
    "get-localhost-write-consent-request",
    { designId: designId ?? "" },
    {
      enabled: Boolean(designId && canEditDesign),
      refetchInterval: (query) => {
        const request = query.state.data?.request;
        return localhostConsentRequestRefetchInterval({
          requestKey:
            request && designId ? consentRequestKey(designId, request) : null,
          failedClearKey,
          queryFailed: query.state.status === "error",
          noLocalhostConnection,
        });
      },
      notifyOnChangeProps: [
        "data",
        "error",
        "status",
        ...(failedClearKey ? (["dataUpdatedAt"] as const) : []),
        ...(returnRequestId ? (["isFetchedAfterMount"] as const) : []),
      ],
    },
  );
  const clearRequestAsync = useActionMutation(
    "clear-localhost-write-consent-request",
  ).mutateAsync;
  const refetchRequest = requestQuery.refetch;

  const clearRequest = useCallback(
    (request: PendingConsentRequest, quiet: boolean) => {
      if (!designId) return;
      const requestKey = consentRequestKey(designId, request);
      void clearRequestAsync({
        designId,
        requestedAt: request.requestedAt,
        ...(request.requestId ? { requestId: request.requestId } : {}),
      })
        .then(async () => {
          setFailedClearKey(null);
          await refetchRequest();
        })
        .catch((error) => {
          setFailedClearKey(requestKey);
          if (!quiet) {
            toast.add({
              type: "error",
              title: actionErrorMessage(error) ?? t("common.genericError"),
            });
          }
        });
    },
    [clearRequestAsync, designId, refetchRequest, t],
  );

  const request = requestQuery.data?.request ?? null;
  const requestLoaded =
    requestQuery.status === "success" && requestQuery.isFetchedAfterMount;

  useEffect(() => {
    if (!designId || !canEditDesign || !requestLoaded) return;
    if (
      returnRequestId &&
      resolvedReturnRequestIdRef.current !== returnRequestId
    ) {
      resolvedReturnRequestIdRef.current = returnRequestId;
      const search = new URLSearchParams(location.search);
      search.delete(LOCALHOST_CONSENT_RETURN_PARAM);
      const nextSearch = search.toString();
      void navigate(
        {
          pathname: location.pathname,
          search: nextSearch ? `?${nextSearch}` : "",
          hash: location.hash,
        },
        { replace: true },
      );
      if (
        !request ||
        request.designId !== designId ||
        !request.connectionId ||
        request.requestId !== returnRequestId
      ) {
        setNotice({ kind: "unavailable" });
        return;
      }
    }
    if (!request || request.designId !== designId || !request.connectionId) {
      return;
    }
    const requestKey = consentRequestKey(designId, request);
    const disposition = localhostConsentRequestDisposition({
      requestKey,
      lastHandledKey: lastHandledKeyRef.current,
      failedClearKey,
    });
    if (disposition === "ignore") return;
    if (disposition === "retry-clear") {
      clearRequest(request, true);
      return;
    }
    // Wait for the dialog or notice on screen; this request stays pending.
    if (payload || notice) return;
    lastHandledKeyRef.current = requestKey;
    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      clearRequest(request, false);
    };
    setConnectionId(request.connectionId);
    setPayload({
      rootPath: request.rootPath,
      files: request.files,
      onGranted: () => {
        settle();
        setNotice({ kind: "approved", rootPath: request.rootPath });
      },
      onCancel: settle,
      onError: (error) => {
        toast.add({
          type: "error",
          title: actionErrorMessage(error) ?? t("common.genericError"),
        });
      },
    });
    setOpen(true);
  }, [
    canEditDesign,
    clearRequest,
    designId,
    failedClearKey,
    location.hash,
    location.pathname,
    location.search,
    navigate,
    notice,
    payload,
    request,
    requestLoaded,
    requestQuery.dataUpdatedAt,
    returnRequestId,
    t,
  ]);

  const openLocalConsent = useCallback(
    (local: LocalhostWriteConsentLocalRequest) => {
      setConnectionId(local.connectionId);
      setPayload({
        rootPath: local.rootPath,
        files: local.files,
        onGranted: local.onGranted,
        onCancel: local.onCancel ?? (() => {}),
        onError: local.onError,
      });
      setOpen(true);
    },
    [],
  );

  // Closing is not cancelling: a granted request closes through here too, so
  // only the dialog's own Cancel calls onCancel.
  const onOpenChange = useCallback((next: boolean) => {
    if (!next) setPayload(null);
    setOpen(next);
  }, []);

  const closeNotice = useCallback(() => setNotice(null), []);

  return {
    open,
    payload,
    connectionId,
    notice,
    openLocalConsent,
    onOpenChange,
    closeNotice,
  };
}

export type LocalhostWriteConsentState = ReturnType<
  typeof useLocalhostWriteConsent
>;

function LocalhostWriteConsentNoticeDialog({
  notice,
  onClose,
}: {
  notice: LocalhostWriteConsentNotice | null;
  onClose: () => void;
}) {
  const t = useT();
  if (!notice) return null;
  const approved = notice.kind === "approved";
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogPopup>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {approved ? <CheckCircledIcon /> : <InfoCircledIcon />}
            {approved
              ? t("designEditor.localhostConsent.approvedTitle")
              : t("designEditor.localhostConsent.unavailableTitle")}
          </DialogTitle>
          <DialogDescription>
            {approved
              ? t("designEditor.localhostConsent.approvedDescription")
              : t("designEditor.localhostConsent.unavailableDescription")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant={approved ? "outline" : "solid"} onClick={onClose}>
            {t("designEditor.localhostConsent.close")}
          </Button>
          {notice.kind === "approved" ? (
            <Button
              onClick={() => {
                sendToDesignAgentChat({
                  message: t("designEditor.localhostConsent.retryPrompt", {
                    rootPath: notice.rootPath,
                  }),
                  submit: false,
                  openSidebar: true,
                });
                onClose();
              }}
            >
              <ChatBubbleIcon />
              {t("designEditor.localhostConsent.retryInChat")}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

export function LocalhostWriteConsentSurface({
  designId,
  consent,
}: {
  designId: string;
  consent: LocalhostWriteConsentState;
}) {
  return (
    <>
      {consent.connectionId ? (
        <LocalhostWriteConsentDialog
          open={consent.open}
          onOpenChange={consent.onOpenChange}
          designId={designId}
          connectionId={consent.connectionId}
          payload={consent.payload}
        />
      ) : null}
      <LocalhostWriteConsentNoticeDialog
        notice={consent.notice}
        onClose={consent.closeNotice}
      />
    </>
  );
}
