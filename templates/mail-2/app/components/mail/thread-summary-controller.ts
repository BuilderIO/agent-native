import {
  callAction,
  getBrowserTabId,
  writeClientAppState,
} from "@agent-native/core/client/hooks";
import { z } from "zod";

import {
  mailSummaryActionScopeSchema,
  mailSummarySelectionSchema,
  type MailSummaryActionScope,
  type MailSummarySelection,
} from "../../../shared/mail-summary-scope";
import type {
  ThreadSummaryAgentKitRunner,
  ThreadSummaryRunHandle,
  ThreadSummaryRunInput,
} from "./thread-summary-agentkit";
import { ThreadSummaryAgentKitError } from "./thread-summary-error";
import { createLazyThreadSummaryAgentKitRunner } from "./thread-summary-lazy-runner";

export const THREAD_SUMMARY_ERROR_REASON = "mail_summary_failed" as const;
export type ThreadSummaryErrorReason = typeof THREAD_SUMMARY_ERROR_REASON;

/** Prefix for the dedicated, isolated AgentKit thread of one request. */
export const MAIL_SUMMARY_THREAD_PREFIX = "mail-summary-";

/**
 * Verified binding supplied by the parent: actor/org/status must already be
 * proven, and `connectionId`/`accountEmail` must be the ones the parent
 * resolved. `key` is the parent's authority key, never model text; it exists
 * only so the React wrapper can key one controller instance per identity.
 */
export interface ThreadSummaryIdentity {
  key: string;
  connectionId: string;
  accountEmail: string;
  threadId: string;
}

export type ThreadSummarySnapshot =
  | { readonly state: "hint" }
  | { readonly state: "loading" }
  | {
      readonly state: "ready";
      readonly summary: string;
      readonly preview: string;
      readonly expanded: boolean;
    }
  | { readonly state: "error"; readonly reason: ThreadSummaryErrorReason };

export interface ThreadSummarySelectionInput {
  accountEmail: string;
  threadId: string;
  nonce: string;
}

/**
 * The small injectable surface the controller drives. Every method returns
 * `unknown` where the server owns the shape so the controller can reject a
 * forged or drifted payload instead of trusting it.
 */
export interface ThreadSummaryControllerPorts {
  lookupSelection(input: ThreadSummarySelectionInput): Promise<unknown>;
  writeSelection(selection: MailSummarySelection): Promise<void>;
  clearSelection(): Promise<void>;
  prepare(): Promise<unknown>;
  run(input: ThreadSummaryRunInput): ThreadSummaryRunHandle;
  validate(scope: MailSummaryActionScope): Promise<unknown>;
}

export interface ThreadSummaryControllerOptions {
  identity: ThreadSummaryIdentity;
  tabId?: string;
  ports?: ThreadSummaryControllerPorts;
  createNonce?: () => string;
}

export interface ThreadSummaryDefaultPortsOptions {
  tabId: string;
  apiUrl?: string;
  fetch?: typeof fetch;
  runner?: ThreadSummaryAgentKitRunner;
}

export function threadSummarySelectionKey(tabId: string): string {
  return `mail-summary-selection:${tabId}`;
}

/**
 * The per-tab selection key carries only identifiers. Cleanup writes `{}`,
 * which fails the strict server schema and clears the selection; it can never
 * carry a body.
 */
export function createDefaultThreadSummaryPorts(
  options: ThreadSummaryDefaultPortsOptions,
): ThreadSummaryControllerPorts {
  const { apiUrl, fetch: fetchPort } = options;
  const runner =
    options.runner ??
    createLazyThreadSummaryAgentKitRunner({
      load: async () => {
        const { createThreadSummaryAgentKitRunner } =
          await import("./thread-summary-agentkit");
        return createThreadSummaryAgentKitRunner({
          ...(apiUrl === undefined ? {} : { apiUrl }),
          ...(fetchPort === undefined ? {} : { fetch: fetchPort }),
        });
      },
    });
  const selectionKey = threadSummarySelectionKey(options.tabId);
  return {
    lookupSelection: (input) =>
      callAction("get-mail-summary-selection", input, {
        method: "POST",
        uiOnly: true,
      }),
    writeSelection: async (selection) => {
      await writeClientAppState(selectionKey, selection, {
        requestSource: options.tabId,
      });
    },
    clearSelection: async () => {
      await writeClientAppState(
        selectionKey,
        {},
        { requestSource: options.tabId },
      );
    },
    prepare: () =>
      callAction("prepare-mail-summary", {}, { method: "POST", uiOnly: true }),
    run: (input) => runner.run(input),
    validate: (scope) =>
      callAction("validate-mail-summary", scope, {
        method: "POST",
        uiOnly: true,
      }),
  };
}

const validationResultSchema = z.object({ current: z.boolean() }).strict();

// In-memory ownership of the per-tab selection key. It exists only so a stale
// controller's asynchronous cleanup cannot clear a newer controller's
// selection. It is not storage and holds no mail content.
const selectionOwners = new Map<string, symbol>();

function claimSelectionOwnership(key: string, token: symbol): void {
  selectionOwners.set(key, token);
}

/**
 * Ephemeral, headless summary lifecycle for exactly one conversation identity.
 * It owns no React state, persistence, or logging, stores only the final
 * summary text in memory, and rotates a fresh nonce per request so a later
 * request synchronously discards an older result.
 *
 * The caller must mount one instance per identity and remount (React `key`)
 * when the identity changes, so the old controller's unmount cleanup is
 * initiated before the new controller activates. The ownership token below is
 * the belt-and-suspenders guard for the reverse ordering.
 */
export class ThreadSummaryController {
  private readonly identity: Readonly<ThreadSummaryIdentity>;
  private readonly tabId: string;
  private readonly ports: ThreadSummaryControllerPorts;
  private readonly createNonce: () => string;
  private readonly selectionKey: string;
  private readonly ownerToken = Symbol("mail-thread-summary-owner");
  private generation = 0;
  private disposed = false;
  private owned: ThreadSummaryRunHandle | null = null;
  private inFlight: Promise<void> | null = null;
  private disposePromise: Promise<void> | null = null;
  private readonly listeners = new Set<() => void>();
  private snapshot: ThreadSummarySnapshot = Object.freeze({ state: "hint" });

  constructor(options: ThreadSummaryControllerOptions) {
    this.identity = Object.freeze({
      key: options.identity.key,
      accountEmail: options.identity.accountEmail,
      connectionId: options.identity.connectionId,
      threadId: options.identity.threadId,
    });
    this.tabId = options.tabId ?? getBrowserTabId();
    this.ports =
      options.ports ?? createDefaultThreadSummaryPorts({ tabId: this.tabId });
    this.createNonce =
      options.createNonce ?? (() => globalThis.crypto.randomUUID());
    this.selectionKey = threadSummarySelectionKey(this.tabId);
  }

  getSnapshot(): ThreadSummarySnapshot {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Acknowledge loading synchronously, then run the body-free scoped flow. A
   * repeat request while one is in flight reuses the same promise and never
   * starts a duplicate run. In `error` a fresh call retries with a fresh nonce;
   * there is no automatic retry.
   */
  request(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.inFlight) return this.inFlight;
    const generation = ++this.generation;
    const nonce = this.createNonce();
    claimSelectionOwnership(this.selectionKey, this.ownerToken);
    this.setState({ state: "loading" });
    const task = this.runRequest(generation, nonce).finally(() => {
      if (this.inFlight === task) this.inFlight = null;
    });
    this.inFlight = task;
    return task;
  }

  /** Collapse or expand a ready summary without any new model run. */
  toggle(): void {
    if (this.disposed) return;
    const current = this.snapshot;
    if (current.state !== "ready") return;
    this.setState({
      state: "ready",
      summary: current.summary,
      preview: current.preview,
      expanded: !current.expanded,
    });
  }

  /**
   * Drop in-flight work and the server selection, then return to `hint`. A
   * cancelled or stale run is discarded, never surfaced as an error.
   */
  invalidate(): void {
    if (this.disposed) return;
    this.generation += 1;
    this.inFlight = null;
    const owned = this.owned;
    this.owned = null;
    if (owned) void owned.dispose();
    this.clearSelectionIfOwned();
    this.setState({ state: "hint" });
  }

  /**
   * Mark dead first so no later phase can start, invalidate the server
   * selection immediately, then shut down the one owned client exactly once.
   */
  dispose(): Promise<void> {
    if (this.disposePromise) return this.disposePromise;
    this.disposed = true;
    this.generation += 1;
    this.inFlight = null;
    const owned = this.owned;
    this.owned = null;
    this.clearSelectionIfOwned();
    this.listeners.clear();
    this.disposePromise = (async () => {
      if (owned) await owned.dispose().catch(() => undefined);
    })();
    return this.disposePromise;
  }

  private async runRequest(generation: number, nonce: string): Promise<void> {
    const isCurrent = () => !this.disposed && this.generation === generation;
    try {
      const selectionValue = await this.ports.lookupSelection({
        accountEmail: this.identity.accountEmail,
        threadId: this.identity.threadId,
        nonce,
      });
      if (!isCurrent()) return;
      const selection = this.acceptSelection(selectionValue, nonce);
      await this.ports.writeSelection(selection);
      if (!isCurrent()) return;
      const prepared = await this.ports.prepare();
      if (!isCurrent()) return;
      const actionScope = this.acceptActionScope(prepared);
      const handle = this.ports.run({
        actionScope,
        browserTabId: this.tabId,
        threadId: `${MAIL_SUMMARY_THREAD_PREFIX}${actionScope.requestId}`,
      });
      if (!isCurrent()) {
        void handle.dispose();
        return;
      }
      this.owned = handle;
      const result = await handle.completion;
      if (this.owned === handle) this.owned = null;
      if (!isCurrent()) return;
      const validation = validationResultSchema.safeParse(
        await this.ports.validate(actionScope),
      );
      if (!isCurrent()) return;
      if (!validation.success || validation.data.current !== true) {
        throw new ThreadSummaryAgentKitError();
      }
      this.setState({
        state: "ready",
        summary: result.summary,
        preview: result.preview,
        expanded: true,
      });
    } catch {
      if (isCurrent()) {
        this.setState({
          state: "error",
          reason: THREAD_SUMMARY_ERROR_REASON,
        });
      }
    }
  }

  private acceptSelection(value: unknown, nonce: string): MailSummarySelection {
    const parsed = mailSummarySelectionSchema.safeParse(value);
    if (
      !parsed.success ||
      parsed.data.accountEmail !== this.identity.accountEmail ||
      parsed.data.threadId !== this.identity.threadId ||
      parsed.data.nonce !== nonce ||
      parsed.data.connectionId !== this.identity.connectionId
    ) {
      throw new ThreadSummaryAgentKitError();
    }
    return parsed.data;
  }

  private acceptActionScope(value: unknown): MailSummaryActionScope {
    const parsed = mailSummaryActionScopeSchema.safeParse(value);
    if (!parsed.success) throw new ThreadSummaryAgentKitError();
    return parsed.data;
  }

  // The app-state layer serializes per-tab mutations, so a clear initiated
  // while this instance owns the key cannot land after a later write from the
  // instance that takes ownership next. The ownership token prevents the
  // delayed case where a stale instance cleans up after a newer one activated.
  private clearSelectionIfOwned(): void {
    if (selectionOwners.get(this.selectionKey) !== this.ownerToken) return;
    selectionOwners.delete(this.selectionKey);
    void this.ports.clearSelection().catch(() => undefined);
  }

  private setState(next: ThreadSummarySnapshot): void {
    this.snapshot = Object.freeze(next);
    for (const listener of this.listeners) listener();
  }
}

export function createThreadSummaryController(
  options: ThreadSummaryControllerOptions,
): ThreadSummaryController {
  return new ThreadSummaryController(options);
}
