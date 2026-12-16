import { useCallback, useEffect, useRef, useState } from "react";

import {
  isSameAddressedMail,
  plainMailText,
  sameRecipients,
} from "../../shared/agent-sent-reply";
import { withoutAutomaticBcc } from "../../shared/mail-auto-bcc";
import {
  AGENT_COMPOSE_MATCH,
  type AgentComposeTarget,
} from "../lib/agent-draft-navigation";
import type { MailComposeRequestKind } from "../lib/mail-compose-request";

const STORAGE_KEY = "mail-2:agent-compose-write:v1";

interface ComposeContent {
  to: string;
  cc: string[];
  bcc: string[];
  subject: string;
  body: string;
}

export interface AgentComposeWrite extends ComposeContent {
  kind: MailComposeRequestKind;
  agentBody: string;
  accountEmail: string;
  threadId: string | null;
  draftId: string | null;
}

export interface HeldCompose {
  accountEmail: string | undefined;
  threadId: string | null;
  draft: { to: string; subject: string; body: string };
  cc: string[];
  bcc: string[];
  attachmentCount: number;
  pendingRecipients: { to: string; cc: string; bcc: string };
}

interface Input extends HeldCompose {
  composeOpen: boolean;
  mode: string;
  draftId: string | null;
  signature: string;
  autoBccAddresses: readonly string[];
}

function readStoredWrite(): AgentComposeWrite | null {
  if (typeof window === "undefined") return null;
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "null",
    );
    return stored && typeof stored === "object" && "agentBody" in stored
      ? (stored as AgentComposeWrite)
      : null;
  } catch (error) {
    console.warn(
      "[mail-2] The agent's last compose write is unreadable",
      error,
    );
    return null;
  }
}

function storeWrite(write: AgentComposeWrite): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(write));
  } catch (error) {
    console.warn("[mail-2] The agent's last compose write was not kept", error);
  }
}

const recipients = (value: string) => value.split(",");

function isUnchangedWrite(
  write: AgentComposeWrite,
  live: HeldCompose,
  account: Pick<Input, "signature" | "autoBccAddresses">,
): boolean {
  const bcc = (value: string[]) =>
    withoutAutomaticBcc(value, account.autoBccAddresses);
  const text = plainMailText(live.draft.body);
  return (
    write.accountEmail === live.accountEmail &&
    write.threadId === live.threadId &&
    live.attachmentCount === 0 &&
    !Object.values(live.pendingRecipients).some((value) => value.trim()) &&
    write.subject.trim() === live.draft.subject.trim() &&
    sameRecipients(recipients(write.to), recipients(live.draft.to)) &&
    sameRecipients(write.cc, live.cc) &&
    sameRecipients(bcc(write.bcc), bcc(live.bcc)) &&
    (text === plainMailText(write.body) ||
      text === plainMailText(`${write.body} ${account.signature}`))
  );
}

export function useAgentComposeWrite(input: Input) {
  const liveRef = useRef(input);
  liveRef.current = input;
  const writeRef = useRef<AgentComposeWrite | null | undefined>(undefined);
  if (writeRef.current === undefined) writeRef.current = readStoredWrite();
  const [recorded, setRecorded] = useState<{
    kind: MailComposeRequestKind;
    agentBody: string;
  } | null>(null);
  useEffect(() => {
    if (!recorded) return;
    const live = liveRef.current;
    if (!live.composeOpen || !live.accountEmail) return;
    writeRef.current = {
      ...recorded,
      accountEmail: live.accountEmail,
      threadId: live.threadId,
      draftId: live.draftId,
      to: live.draft.to,
      subject: live.draft.subject,
      body: live.draft.body,
      cc: live.cc,
      bcc: live.bcc,
    };
    storeWrite(writeRef.current);
  }, [recorded]);
  const record = useCallback(
    (kind: MailComposeRequestKind, agentBody: string) =>
      setRecorded({ kind, agentBody }),
    [],
  );
  const holdsWrite = useCallback((held: HeldCompose) => {
    const write = writeRef.current;
    return Boolean(write && isUnchangedWrite(write, held, liveRef.current));
  }, []);
  const readUnchanged = useCallback(
    () =>
      liveRef.current.composeOpen && holdsWrite(liveRef.current)
        ? (writeRef.current ?? null)
        : null,
    [holdsWrite],
  );
  useEffect(() => {
    const write = writeRef.current;
    if (!write || !input.draftId || write.draftId === input.draftId) return;
    if (!readUnchanged()) return;
    writeRef.current = { ...write, draftId: input.draftId };
    storeWrite(writeRef.current);
  }, [input.draftId, readUnchanged, recorded]);
  const readSameNew = useCallback(
    (request: { to: string[]; cc: string[] }) => {
      const write = readUnchanged();
      return write?.kind === "new" &&
        isSameAddressedMail(
          write,
          { to: request.to, cc: request.cc },
          write.accountEmail,
        )
        ? write
        : null;
    },
    [readUnchanged],
  );
  useEffect(() => {
    const onMatch = (event: Event) => {
      const target = (event as CustomEvent<AgentComposeTarget>).detail;
      const live = liveRef.current;
      if (!live.composeOpen) return;
      if (
        target.kind === "new"
          ? readSameNew(target)
          : live.mode !== "new" &&
            (live.mode === "forward") === (target.kind === "forward") &&
            target.threadId !== null &&
            live.threadId === target.threadId
      )
        event.preventDefault();
    };
    window.addEventListener(AGENT_COMPOSE_MATCH, onMatch);
    return () => window.removeEventListener(AGENT_COMPOSE_MATCH, onMatch);
  }, [readSameNew]);
  const lastWrite = useCallback(() => writeRef.current ?? null, []);
  const isBlank = useCallback(() => {
    const text = plainMailText(liveRef.current.draft.body);
    return !text || text === plainMailText(liveRef.current.signature);
  }, []);
  return {
    record,
    readUnchanged,
    readSameNew,
    holdsWrite,
    lastWrite,
    isBlank,
  };
}
