import {
  copyAgentDraftSnapshot,
  sameAgentDraftSnapshot,
  type AgentDraftSnapshot,
} from "./agent-draft-snapshot";

type Detail = {
  draftId: string;
  messageId: string;
  attachmentDataUnavailable?: boolean;
};

type Current = {
  identity: string;
  draftId: string;
  snapshot: AgentDraftSnapshot;
  acknowledged: AgentDraftSnapshot | null;
  busy: boolean;
  hydrated?: boolean;
  composeOpen?: boolean;
};

type RefreshOptions<T extends Detail, TCache> = {
  readCurrent: () => Current;
  expectedMessageId?: string;
  fetchDraft: (signal: AbortSignal) => Promise<T>;
  readRecovery: () => Promise<unknown>;
  readAttachmentCache: () => Promise<TCache | null>;
  cancelQuery: () => Promise<void>;
  apply: (draft: T, cached: TCache | null) => void;
  conflict: () => void;
  failed: (error: unknown) => void;
  setLocked: (locked: boolean) => void;
  wait?: (ms: number) => Promise<void>;
};

const VERSION_READ_ATTEMPTS = 4;
const VERSION_READ_DELAY_MS = 750;

/** Serializes agent refreshes against the current composer and recovery data. */
export class AgentDraftRefreshCoordinator {
  private generation = 0;
  private abort: AbortController | null = null;
  private unlock: (() => void) | null = null;

  cancel() {
    this.generation += 1;
    this.abort?.abort();
    this.abort = null;
    this.unlock?.();
    this.unlock = null;
  }

  async refresh<T extends Detail, TCache>(options: RefreshOptions<T, TCache>) {
    this.abort?.abort();
    const generation = ++this.generation;
    const controller = new AbortController();
    this.abort = controller;
    options.setLocked(true);
    this.unlock = () => options.setLocked(false);
    const start = options.readCurrent();
    const identity = start.identity;
    const draftId = start.draftId;
    const captured = copyAgentDraftSnapshot(start.snapshot);
    const hasDraft = start.hydrated !== false;
    const sameOwner = () => {
      const current = options.readCurrent();
      return (
        generation === this.generation &&
        current.identity === identity &&
        current.draftId === draftId
      );
    };
    const clean = () => {
      const current = options.readCurrent();
      return (
        !current.busy &&
        sameAgentDraftSnapshot(captured, current.snapshot) &&
        (hasDraft
          ? sameAgentDraftSnapshot(current.acknowledged, current.snapshot)
          : !current.composeOpen)
      );
    };
    try {
      if (!clean()) {
        options.conflict();
        return "conflict" as const;
      }
      const wait =
        options.wait ?? ((ms) => new Promise((done) => setTimeout(done, ms)));
      let draft: T | null = null;
      for (let attempt = 1; draft === null; attempt++) {
        const read = await options.fetchDraft(controller.signal);
        if (!sameOwner()) return "superseded" as const;
        if (
          read.draftId === draftId &&
          (!options.expectedMessageId ||
            read.messageId === options.expectedMessageId)
        ) {
          draft = read;
          break;
        }
        if (attempt >= VERSION_READ_ATTEMPTS)
          throw new Error("The requested draft version is not available yet.");
        await wait(VERSION_READ_DELAY_MS);
        if (!sameOwner()) return "superseded" as const;
      }
      const recovery = await options.readRecovery();
      if (!sameOwner()) return "superseded" as const;
      const cached = draft.attachmentDataUnavailable
        ? await options.readAttachmentCache()
        : null;
      if (!sameOwner()) return "superseded" as const;
      if (recovery !== null || !clean()) {
        options.conflict();
        return "conflict" as const;
      }
      await options.cancelQuery();
      if (!sameOwner()) return "superseded" as const;
      if (!clean()) {
        options.conflict();
        return "conflict" as const;
      }
      options.apply(draft, cached);
      return "applied" as const;
    } catch (error) {
      if (!sameOwner()) return "superseded" as const;
      options.failed(error);
      return "failed" as const;
    } finally {
      if (generation === this.generation) {
        this.abort = null;
        this.unlock?.();
        this.unlock = null;
      }
    }
  }
}
