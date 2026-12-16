import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

import type { InboxThreadMessage } from "../../shared/thread-detail";
import type { LocalMailDraft } from "../components/mail/LocalCompose";
import {
  isUnsentMessage,
  replyAccountEmail,
  replyAllMessage,
  replyAllRecipients,
  replyMessageReady,
} from "../components/mail/reply-all";
import {
  clearMailComposeRequest,
  holdMailComposeRequest,
  MAIL_COMPOSE_REQUEST_TTL_MS,
  peekMailComposeRequest,
  releaseMailComposeRequestHold,
  subscribeMailComposeRequest,
  type MailComposeRequest,
} from "../lib/mail-compose-request";
import type { useAgentComposeWrite } from "./use-agent-compose-write";

type ReplyContext = {
  threadId: string | null;
  threadMessages: InboxThreadMessage[] | undefined;
  focusedThreadMessage: { threadId: string; messageId: string } | null;
  dataSource: string | undefined;
  gmailAccountEmail: string | undefined;
  showTrashedMessageMarkers: boolean;
};
type Props = ReplyContext & {
  composeOpen: boolean;
  recoveryIdentity: string | null;
  openForward: (message: InboxThreadMessage) => void;
  openReply: (messageId?: string, options?: { all?: boolean }) => void;
  openNew: (seed: {
    to: string[];
    cc: string[];
    bcc?: string[] | undefined;
    subject: string;
    from?: string | undefined;
  }) => void;
  setComposeDraft: Dispatch<SetStateAction<LocalMailDraft>>;
  setComposeCc: Dispatch<SetStateAction<string[]>>;
  setComposeBcc: Dispatch<SetStateAction<string[]>>;
  setComposeFrom: Dispatch<SetStateAction<string | null>>;
  setComposeReplyAll: Dispatch<SetStateAction<boolean>>;
  getIdentityAliases: () => Parameters<typeof replyAllRecipients>[2];
  agentWrite: ReturnType<typeof useAgentComposeWrite>;
};

function mergeRecipients(
  current: string[],
  next: string[] | undefined,
): string[] {
  if (!next?.length) return current;
  const merged = [...current];
  for (const address of next) {
    if (!merged.includes(address)) merged.push(address);
  }
  return merged;
}

function hasComposeRequestBody(existing: string, body: string): boolean {
  const normalizedExisting = existing.trimStart();
  const normalizedBody = body.trim();
  if (!normalizedBody) return true;
  return (
    normalizedExisting === normalizedBody ||
    normalizedExisting.startsWith(`${normalizedBody}\n`)
  );
}

function applyComposeRequestBody(
  draft: LocalMailDraft,
  body: string,
): LocalMailDraft {
  if (!body.trim()) return draft;
  if (!draft.body.trim()) return { ...draft, body };
  if (hasComposeRequestBody(draft.body, body)) return draft;
  return {
    ...draft,
    body: `${body}${draft.body.startsWith("\n") ? "" : "\n\n"}${draft.body}`,
  };
}

function replaceAgentBody(
  draft: LocalMailDraft,
  previous: string,
  body: string,
): LocalMailDraft {
  const { bodyHtml: _replaced, ...rest } = draft;
  const tail = draft.body.startsWith(previous)
    ? draft.body.slice(previous.length)
    : "";
  return { ...rest, body: `${body}${tail}` };
}

function forwardTargetMessage(
  threadMessages: InboxThreadMessage[] | undefined,
  threadId: string | null,
  focusedThreadMessage: { threadId: string; messageId: string } | null,
): InboxThreadMessage | undefined {
  const received = (threadMessages ?? []).filter(
    (message) =>
      !message.labelIds?.some((label) => label === "DRAFT" || label === "CHAT"),
  );
  const focusedId =
    focusedThreadMessage?.threadId === threadId
      ? focusedThreadMessage.messageId
      : undefined;
  return (
    received.find((message) => message.id === focusedId) ?? received.at(-1)
  );
}

export function useMailComposeNavigationRequest({
  composeOpen,
  threadId,
  threadMessages,
  focusedThreadMessage,
  dataSource,
  gmailAccountEmail,
  showTrashedMessageMarkers,
  recoveryIdentity,
  openForward,
  openReply,
  openNew,
  setComposeDraft,
  setComposeCc,
  setComposeBcc,
  setComposeFrom,
  setComposeReplyAll,
  getIdentityAliases,
  agentWrite,
}: Props) {
  const contextRef = useRef<{
    request: MailComposeRequest;
    identity: string | null;
    focus: string | undefined;
  } | null>(null);
  const composeBodyToApplyRef = useRef<{
    kind: MailComposeRequest["kind"];
    body: string | undefined;
    cc: string[] | undefined;
    bcc: string[] | undefined;
    forward: boolean;
    at: number;
    identity: string | null;
    threadId: string | null;
    focus: string | undefined;
  } | null>(null);
  const heldNewRequestRef = useRef<MailComposeRequest | null>(null);
  const [requestVersion, setRequestVersion] = useState(0);
  useEffect(
    () =>
      subscribeMailComposeRequest(() =>
        setRequestVersion((version) => version + 1),
      ),
    [],
  );
  useEffect(
    () => () => {
      if (heldNewRequestRef.current) {
        releaseMailComposeRequestHold(heldNewRequestRef.current);
        heldNewRequestRef.current = null;
      }
    },
    [],
  );
  const focus =
    focusedThreadMessage?.threadId === threadId
      ? focusedThreadMessage.messageId
      : undefined;
  useEffect(() => {
    const request = peekMailComposeRequest();
    if (!request) {
      contextRef.current = null;
      heldNewRequestRef.current = null;
      return;
    }
    if (request.kind === "new") {
      const awaitingIdentity = dataSource === "gmail" && !recoveryIdentity;
      if (awaitingIdentity && !gmailAccountEmail) {
        releaseMailComposeRequestHold(request);
        heldNewRequestRef.current = null;
        return;
      }
      holdMailComposeRequest(request);
      heldNewRequestRef.current = request;
      if (composeOpen) {
        const previous = agentWrite.readSameNew(request);
        if (!previous) return;
        clearMailComposeRequest();
        heldNewRequestRef.current = null;
        const body = request.body ?? previous.agentBody;
        setComposeDraft((draft) => ({
          ...replaceAgentBody(draft, previous.agentBody, body),
          to: request.to.join(", "),
          subject: request.subject,
        }));
        setComposeCc(request.cc);
        setComposeBcc(request.bcc ?? []);
        setComposeFrom(request.from ?? null);
        agentWrite.record("new", body);
        return;
      }
      if (awaitingIdentity) return;
      clearMailComposeRequest();
      heldNewRequestRef.current = null;
      contextRef.current = null;
      composeBodyToApplyRef.current =
        request.body === undefined
          ? null
          : {
              kind: "new",
              body: request.body,
              cc: undefined,
              bcc: undefined,
              forward: false,
              at: Date.now(),
              identity: recoveryIdentity,
              threadId: null,
              focus: undefined,
            };
      openNew(request);
      return;
    }
    heldNewRequestRef.current = null;
    const context = contextRef.current;
    if (
      context?.request === request &&
      ((context.identity !== null && context.identity !== recoveryIdentity) ||
        threadId !== request.threadId ||
        (context.focus && focus && context.focus !== focus))
    ) {
      clearMailComposeRequest();
      contextRef.current = null;
      return;
    }
    if (threadId !== request.threadId) return;
    holdMailComposeRequest(request);
    if (context?.request !== request)
      contextRef.current = { request, identity: recoveryIdentity, focus };
    else {
      if (!context.identity && recoveryIdentity)
        context.identity = recoveryIdentity;
      if (!context.focus && focus) context.focus = focus;
    }
    if (composeOpen) {
      const previous = agentWrite.readUnchanged();
      if (
        previous &&
        previous.kind !== "new" &&
        (previous.kind === "forward") === (request.kind === "forward")
      ) {
        const all = request.kind === "reply-all";
        if (
          request.kind !== "forward" &&
          (request.kind !== previous.kind || request.cc || request.bcc)
        ) {
          const message = replyAllMessage(
            threadMessages,
            threadId,
            focusedThreadMessage,
            showTrashedMessageMarkers,
          );
          if (
            !message ||
            !replyMessageReady(
              message,
              dataSource,
              gmailAccountEmail,
              all,
              threadMessages,
            )
          )
            return;
          const target = replyAllRecipients(
            message,
            replyAccountEmail(dataSource, gmailAccountEmail),
            getIdentityAliases(),
          );
          setComposeDraft((draft) => ({
            ...draft,
            to: target.to.join(", "),
          }));
          setComposeCc(mergeRecipients(all ? target.cc : [], request.cc));
          setComposeBcc(request.bcc ?? []);
          setComposeReplyAll(all);
        } else if (request.kind === "forward") {
          if (request.cc) setComposeCc(request.cc);
          if (request.bcc) setComposeBcc(request.bcc);
        }
        clearMailComposeRequest();
        contextRef.current = null;
        const body = request.body ?? previous.agentBody;
        setComposeDraft((draft) =>
          replaceAgentBody(draft, previous.agentBody, body),
        );
        agentWrite.record(request.kind, body);
        return;
      }
      clearMailComposeRequest();
      contextRef.current = null;
      if (request.body !== undefined && agentWrite.isBlank())
        agentWrite.record(request.kind, request.body);
      if (request.body !== undefined) {
        const body = request.body;
        setComposeDraft((draft) => applyComposeRequestBody(draft, body));
      }
      setComposeCc((current) => mergeRecipients(current, request.cc));
      setComposeBcc((current) => mergeRecipients(current, request.bcc));
      return;
    }
    if (!threadMessages?.length) return;
    if (
      request.kind !== "forward" &&
      dataSource === "gmail" &&
      !recoveryIdentity
    )
      return;
    if (
      request.kind !== "forward" &&
      !replyMessageReady(
        replyAllMessage(
          threadMessages,
          threadId,
          focusedThreadMessage,
          showTrashedMessageMarkers,
        ),
        dataSource,
        gmailAccountEmail,
        request.kind === "reply-all",
        threadMessages,
      )
    )
      return;
    clearMailComposeRequest();
    contextRef.current = null;
    composeBodyToApplyRef.current =
      request.body === undefined && !request.cc?.length && !request.bcc?.length
        ? null
        : {
            kind: request.kind,
            body: request.body,
            cc: request.cc,
            bcc: request.bcc,
            forward: request.kind === "forward",
            at: Date.now(),
            identity: recoveryIdentity,
            threadId,
            focus,
          };
    if (request.kind === "forward") {
      const target = forwardTargetMessage(
        threadMessages,
        threadId,
        focusedThreadMessage,
      );
      if (target) openForward(target);
    } else openReply(undefined, { all: request.kind === "reply-all" });
  }, [
    composeOpen,
    dataSource,
    focusedThreadMessage,
    focus,
    gmailAccountEmail,
    openForward,
    openNew,
    openReply,
    recoveryIdentity,
    requestVersion,
    setComposeDraft,
    showTrashedMessageMarkers,
    threadId,
    threadMessages,
  ]);
  useEffect(() => {
    const pending = composeBodyToApplyRef.current;
    if (!pending) return;
    if (
      pending.identity !== recoveryIdentity ||
      (pending.threadId !== null && pending.threadId !== threadId) ||
      (pending.focus && focus && pending.focus !== focus) ||
      Date.now() - pending.at > MAIL_COMPOSE_REQUEST_TTL_MS
    ) {
      composeBodyToApplyRef.current = null;
      return;
    }
    if (!composeOpen) return;
    composeBodyToApplyRef.current = null;
    const body = pending.body;
    if (body !== undefined) {
      setComposeDraft((draft) => applyComposeRequestBody(draft, body));
      agentWrite.record(pending.kind, body);
    }
    setComposeCc((current) => mergeRecipients(current, pending.cc));
    setComposeBcc((current) => mergeRecipients(current, pending.bcc));
  }, [
    composeOpen,
    focus,
    recoveryIdentity,
    setComposeBcc,
    setComposeCc,
    setComposeDraft,
    threadId,
  ]);
}

export function useMailComposePopoutRequest({
  composeOpen,
  threadId,
  threadMessages,
  focusedThreadMessage,
  dataSource,
  gmailAccountEmail,
  showTrashedMessageMarkers,
  mode,
  messageId,
  openForward,
  openReply,
  clearMode,
}: ReplyContext & {
  composeOpen: boolean;
  mode: string | null;
  messageId?: string | null;
  openForward: Props["openForward"];
  openReply: Props["openReply"];
  clearMode: () => void;
}) {
  const consumed = useRef<string | null>(null);
  useEffect(() => {
    const request = mode ? JSON.stringify([mode, threadId, messageId]) : null;
    if (consumed.current !== request) consumed.current = null;
    if (!mode) return;
    if (composeOpen) {
      clearMode();
      return;
    }
    if (consumed.current) return;
    // The pop-out has its own reader focus. Wait for the message selected in
    // the source window instead of replying to the newly focused message.
    const sourceMessage = messageId
      ? threadMessages?.find(
          (message) => message.id === messageId && !isUnsentMessage(message),
        )
      : undefined;
    if (messageId && !sourceMessage) return;
    if (mode === "reply" || mode === "reply-all") {
      const message =
        sourceMessage ??
        replyAllMessage(
          threadMessages,
          threadId,
          focusedThreadMessage,
          showTrashedMessageMarkers,
        );
      if (
        !replyMessageReady(
          message,
          dataSource,
          gmailAccountEmail,
          mode === "reply-all",
          threadMessages,
        )
      )
        return;
      consumed.current = request;
      if (mode === "reply-all") openReply(sourceMessage?.id, { all: true });
      else if (sourceMessage) openReply(sourceMessage.id);
      else openReply();
    } else if (mode === "forward") {
      const target =
        sourceMessage ??
        forwardTargetMessage(threadMessages, threadId, focusedThreadMessage);
      if (!target) return;
      consumed.current = request;
      openForward(target);
    } else return;
    clearMode();
  }, [
    composeOpen,
    dataSource,
    focusedThreadMessage,
    gmailAccountEmail,
    messageId,
    mode,
    openForward,
    openReply,
    clearMode,
    showTrashedMessageMarkers,
    threadId,
    threadMessages,
  ]);
}
