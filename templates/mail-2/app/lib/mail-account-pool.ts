import type {
  MailCacheScope,
  MailSyncProfile,
} from "../../shared/mail-local-types.js";
import type { MailLocalStore, MailLocalTransport } from "./mail-local-store.js";

export interface MailAccountPoolEntry {
  scope: MailCacheScope;
  store: MailLocalStore;
  transport: MailLocalTransport;
  sync: (reason: "poll" | "visibility" | "online") => Promise<void>;
  dispose?: () => void;
}

function key(scope: MailCacheScope): string {
  return JSON.stringify([
    scope.ownerId,
    scope.orgId,
    scope.accountEmail.trim().toLowerCase(),
    scope.connectionId,
  ]);
}

export class MailAccountPool {
  private readonly entries = new Map<string, MailAccountPoolEntry>();
  private readonly opening = new Map<
    string,
    { entry: MailAccountPoolEntry; result: Promise<MailAccountPoolEntry> }
  >();

  open(
    scope: MailCacheScope,
    profile: MailSyncProfile,
    create: () => MailAccountPoolEntry,
  ): Promise<MailAccountPoolEntry> {
    const id = key(scope);
    const entry = this.entries.get(id);
    if (entry?.store.getSnapshot().status === "closed") {
      this.entries.delete(id);
    } else if (entry) {
      return Promise.resolve(entry);
    }
    const pending = this.opening.get(id);
    if (pending) return pending.result;

    const next = create();
    const result = next.store
      .open(profile)
      .then(() => {
        if (this.opening.get(id)?.entry !== next)
          throw new DOMException(
            "Mail cache opening was cancelled.",
            "AbortError",
          );
        return this.retain(next);
      })
      .catch((error) => {
        next.dispose?.();
        next.store.close();
        throw error;
      })
      .finally(() => {
        if (this.opening.get(id)?.entry === next) this.opening.delete(id);
      });
    this.opening.set(id, { entry: next, result });
    return result;
  }

  get(scope: MailCacheScope): MailAccountPoolEntry | undefined {
    return this.entries.get(key(scope));
  }

  getAccount(
    ownerId: string,
    orgId: string | null,
    accountEmail: string,
  ): MailAccountPoolEntry | undefined {
    const normalized = accountEmail.trim().toLowerCase();
    const entry = [...this.entries.values()].find(
      (entry) =>
        entry.scope.ownerId === ownerId &&
        entry.scope.orgId === orgId &&
        entry.scope.accountEmail.trim().toLowerCase() === normalized,
    );
    if (entry?.store.getSnapshot().status === "closed") {
      this.entries.delete(key(entry.scope));
      return undefined;
    }
    return entry;
  }

  list(): readonly MailAccountPoolEntry[] {
    return [...this.entries.values()];
  }

  retain(entry: MailAccountPoolEntry): MailAccountPoolEntry {
    const id = key(entry.scope);
    const previous = this.entries.get(id);
    if (previous) {
      entry.dispose?.();
      if (entry.store !== previous.store) entry.store.close();
      return previous;
    }
    this.entries.set(id, entry);
    return entry;
  }

  updateTransport(
    entry: Pick<
      MailAccountPoolEntry,
      "scope" | "transport" | "sync" | "dispose"
    >,
  ): MailAccountPoolEntry | undefined {
    const id = key(entry.scope);
    const previous = this.entries.get(id);
    if (!previous) return undefined;
    if (previous.store.getSnapshot().status === "closed") {
      this.entries.delete(id);
      return undefined;
    }
    previous.dispose?.();
    previous.store.replaceTransport(entry.transport);
    previous.sync = entry.sync;
    if (entry.dispose) previous.dispose = entry.dispose;
    else delete previous.dispose;
    return previous;
  }

  syncAll(reason: "poll" | "visibility" | "online"): Promise<void[]> {
    return Promise.all(this.list().map((entry) => entry.sync(reason)));
  }

  disposeAccount(
    ownerId: string,
    orgId: string | null,
    accountEmail: string,
  ): void {
    const normalized = accountEmail.trim().toLowerCase();
    this.disposeMatching(
      (scope) =>
        scope.ownerId === ownerId &&
        scope.orgId === orgId &&
        scope.accountEmail.trim().toLowerCase() === normalized,
    );
  }

  disposeOwner(ownerId: string): void {
    this.disposeMatching((scope) => scope.ownerId === ownerId);
  }

  disposeAll(): void {
    this.disposeMatching(() => true);
  }

  private disposeMatching(matches: (scope: MailCacheScope) => boolean): void {
    for (const [id, entry] of this.entries) {
      if (!matches(entry.scope)) continue;
      this.entries.delete(id);
      entry.dispose?.();
      entry.store.close();
    }
    for (const [id, { entry }] of this.opening) {
      if (!matches(entry.scope)) continue;
      this.opening.delete(id);
      entry.dispose?.();
      entry.store.close();
    }
  }
}

export const mailAccountPool = new MailAccountPool();
