import { AsyncLocalStorage } from "node:async_hooks";

export type GmailOpenSource =
  | "open:thread"
  | "open:attachment"
  | "open:draft"
  /** The contact column's People API details for the sender a person highlighted. */
  | "open:contact"
  | "search"
  | "settings";

export type GmailCallScope =
  /** A read-only action: a request path. Gmail reads are refused. */
  | { kind: "read"; action: string }
  /** A person explicitly opened something; one bounded read is allowed. */
  | { kind: "open"; source: GmailOpenSource; action: string }
  /** A write action; its provider calls are writes or write preconditions. */
  | { kind: "write"; action: string }
  /** A named background owner (sync worker, outbox drain, sweeps). */
  | { kind: "worker"; source: string }
  | { kind: "prefetch"; action: "prefetch-mail-thread" };

const scopeStore = new AsyncLocalStorage<GmailCallScope>();

export function runWithGmailCallScope<T>(
  scope: GmailCallScope,
  work: () => T,
): T {
  return scopeStore.run(scope, work);
}

export function currentGmailCallScope(): GmailCallScope | undefined {
  return scopeStore.getStore();
}

/**
 * Marks the work as an explicit open inside whatever action runs it, so the
 * action keeps its name in the census. Used for input-dependent opens, such as
 * a typed search inside the inbox list action.
 */
export function runAsGmailOpen<T>(source: GmailOpenSource, work: () => T): T {
  const outer = scopeStore.getStore();
  const action =
    outer && outer.kind !== "worker" ? outer.action : "unknown-action";
  return scopeStore.run({ kind: "open", source, action }, work);
}

const inFlightWorkers = new Set<Promise<unknown>>();

/** Wraps a background handler so its calls count under one worker label. */
export function gmailWorker<A extends unknown[], R>(
  source: string,
  handler: (...args: A) => R,
): (...args: A) => R {
  return (...args: A) => {
    const result = scopeStore.run({ kind: "worker", source }, () =>
      handler(...args),
    );
    if (result instanceof Promise) {
      const tracked: Promise<unknown> = result.then(
        () => undefined,
        () => undefined,
      );
      inFlightWorkers.add(tracked);
      void tracked.finally(() => inFlightWorkers.delete(tracked));
    }
    return result;
  };
}

export async function settleGmailWorkers(): Promise<void> {
  while (inFlightWorkers.size > 0) {
    await Promise.allSettled([...inFlightWorkers]);
  }
}

/**
 * Read-only actions allowed to read Gmail, each because a person opened the
 * thing it reads. Anything not listed here reads the local store only. Adding
 * an entry is a reviewed decision: request-path-gmail.spec.ts pins this list.
 */
export const GMAIL_OPEN_ACTIONS: Readonly<Record<string, GmailOpenSource>> = {
  // The conversation reader: bodies are fetched on open, never stored in SQL.
  "get-gmail-thread": "open:thread",
  "get-gmail-thread-data": "open:thread",
  "get-selected-gmail-thread-metadata": "open:thread",
  // The agent reading one conversation it was asked about is the same open.
  "read-mail-thread": "open:thread",
  "get-draft-style": "search",
  // Summarize reads the body of the conversation the person has open.
  "read-mail-summary-input": "open:thread",
  "validate-mail-summary": "open:thread",
  "get-gmail-attachment": "open:attachment",
  "get-gmail-forward-attachments": "open:attachment",
  "get-gmail-draft": "open:draft",
  // Opening the Drafts folder: serves the stored snapshot while it is fresh
  // and refreshes it from Gmail otherwise.
  "list-gmail-drafts": "open:draft",
  // Account settings pages and the compose From picker read Gmail settings,
  // which the mailbox store does not hold.
  "get-mail-vacation-settings": "settings",
  "get-mail-delivery-settings": "settings",
  "get-mail-identity-aliases": "settings",
  "list-gmail-labels": "settings",
  "list-gmail-sender-controls": "settings",
};

/** The scope an action from the registry runs in. */
export function scopeForAction(
  name: string,
  entry: { readOnly?: unknown; tool?: { readOnly?: unknown } },
): GmailCallScope {
  const open = GMAIL_OPEN_ACTIONS[name];
  if (open) return { kind: "open", source: open, action: name };
  const readOnly = entry.readOnly === true || entry.tool?.readOnly === true;
  if (name === "prefetch-mail-thread" && readOnly)
    return { kind: "prefetch", action: name };
  return readOnly
    ? { kind: "read", action: name }
    : { kind: "write", action: name };
}

type RunnableEntry = {
  run: (...args: any[]) => any;
  readOnly?: unknown;
  tool?: { readOnly?: unknown };
};

/**
 * Runs every registry action inside its scope. The wrapper is a spread copy,
 * which keeps the entry's symbol-keyed execution key and flags.
 */
export function scopeMailActions<T extends Record<string, unknown>>(
  registry: T,
): T {
  const scoped: Record<string, unknown> = {};
  for (const [name, raw] of Object.entries(registry)) {
    const entry = (raw as { default?: unknown })?.default ?? raw;
    if (!entry || typeof (entry as RunnableEntry).run !== "function") {
      scoped[name] = raw;
      continue;
    }
    const runnable = entry as RunnableEntry;
    const scope = scopeForAction(name, runnable);
    const run = runnable.run;
    const wrapped = {
      ...runnable,
      run: (...args: unknown[]) =>
        scopeStore.run(scope, () => run.apply(runnable, args)),
    };
    scoped[name] =
      raw === entry
        ? wrapped
        : { ...(raw as Record<string, unknown>), default: wrapped };
  }
  return scoped as T;
}

export type GmailCallClass = {
  /** Census label: `read:<action>`, `open:thread:<action>`, `worker:sync`, ... */
  label: string;
  /** True when this call must not reach Gmail. */
  refuse: boolean;
};

/** Gmail API paths; People API and userinfo reads are not mailbox reads. */
function isGmailApiPath(path: string): boolean {
  return path.startsWith("/users/") || path.startsWith("users/");
}

export function classifyGmailCall(
  path: string,
  method: string,
  scope: GmailCallScope | undefined = currentGmailCallScope(),
): GmailCallClass {
  if (!scope) return { label: "background", refuse: false };
  switch (scope.kind) {
    case "worker":
      return { label: `worker:${scope.source}`, refuse: false };
    case "open":
      return { label: `${scope.source}:${scope.action}`, refuse: false };
    case "write":
      return { label: `write:${scope.action}`, refuse: false };
    case "prefetch":
      return {
        label: `prefetch:${scope.action}`,
        refuse:
          method.toUpperCase() !== "GET" ||
          !/^\/users\/me\/threads\/[^/?#]+$/.test(path),
      };
    case "read":
      return {
        label: `read:${scope.action}`,
        refuse: isGmailApiPath(path) && method.toUpperCase() === "GET",
      };
  }
}
