import { useSyncExternalStore } from "react";

import {
  externalRecipientsOf,
  internalRecipientsOf,
  recipientDomainsOf,
} from "./external-recipients";

/** What the open composer tells the command palette about its recipients. */
export type ComposeRecipientSnapshot = {
  recipients: readonly string[];
  senderEmail: string;
};

export type ComposeRecipientCommand =
  | { kind: "external" }
  | { kind: "internal" }
  | { kind: "domain"; domain: string };

export type ComposeRecipientFacts = {
  hasExternal: boolean;
  hasInternal: boolean;
  domains: readonly string[];
};

const NO_FACTS: ComposeRecipientFacts = {
  hasExternal: false,
  hasInternal: false,
  domains: [],
};

let snapshot: ComposeRecipientSnapshot | null = null;
let facts: ComposeRecipientFacts = NO_FACTS;
let handler: ((command: ComposeRecipientCommand) => void) | null = null;
const listeners = new Set<() => void>();

function sameSnapshot(
  left: ComposeRecipientSnapshot | null,
  right: ComposeRecipientSnapshot | null,
) {
  return (
    left?.senderEmail === right?.senderEmail &&
    (left?.recipients ?? []).join("\n") === (right?.recipients ?? []).join("\n")
  );
}

/** The open composer publishes its recipients; null when it closes. */
export function publishComposeRecipients(
  next: ComposeRecipientSnapshot | null,
) {
  if (sameSnapshot(snapshot, next)) return;
  snapshot = next;
  facts = next
    ? {
        hasExternal:
          externalRecipientsOf(next.recipients, next.senderEmail).length > 0,
        hasInternal:
          internalRecipientsOf(next.recipients, next.senderEmail).length > 0,
        domains: recipientDomainsOf(next.recipients),
      }
    : NO_FACTS;
  for (const listener of listeners) listener();
}

export function registerComposeRecipientHandler(
  next: (command: ComposeRecipientCommand) => void,
) {
  handler = next;
  return () => {
    if (handler === next) handler = null;
  };
}

export function runComposeRecipientCommand(command: ComposeRecipientCommand) {
  handler?.(command);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function subscribeInactive() {
  return () => {};
}

export function useComposeRecipientFacts(open: boolean): ComposeRecipientFacts {
  return useSyncExternalStore(
    open ? subscribe : subscribeInactive,
    () => (open ? facts : NO_FACTS),
    () => NO_FACTS,
  );
}
