export const SOURCE_HYDRATION_MAX_BYTES = 16 * 1024 * 1024;
export const EAGER_SOURCE_MAX_BYTES = 1 * 1024 * 1024;
export const EAGER_SOURCE_MAX_FILE_BYTES = 200 * 1024;
export const SOURCE_HYDRATION_MAX_IN_VIEW = 16;
const EAGER_SOURCE_MAX_FILES = 64;

/** Every source of a design small enough to load whole; none otherwise. */
export function eagerSourceIds(
  files: readonly { id: string; contentBytes?: number | null }[],
): string[] {
  if (files.length > EAGER_SOURCE_MAX_FILES) return [];
  let bytes = 0;
  for (const file of files) {
    if (typeof file.contentBytes !== "number") return [];
    if (file.contentBytes > EAGER_SOURCE_MAX_FILE_BYTES) return [];
    bytes += file.contentBytes;
    if (bytes > EAGER_SOURCE_MAX_BYTES) return [];
  }
  return files.map((file) => file.id);
}

export type SourceHydrationState =
  | { status: "unloaded" }
  | { status: "loading" }
  | {
      status: "ready";
      content: string;
      updatedAt: string;
      refreshing?: boolean;
      refreshError?: unknown;
    }
  | { status: "error"; error: unknown };

export interface SourceHydrationFile {
  id: string;
  updatedAt: string;
  contentBytes?: number | null;
}

export type SourceHydrationRead = (
  id: string,
  signal: AbortSignal,
) => Promise<{ content: string; updatedAt: string }>;

/** The demand and file metadata a render is about to hand the loader. */
export interface UpcomingSourceDemand {
  pinned: ReadonlySet<string>;
  wantedRank: ReadonlyMap<string, number>;
  inView: ReadonlySet<string>;
  files: ReadonlyMap<string, SourceHydrationFile>;
}

interface QueuedRead {
  low: boolean;
  start: () => void;
  cancel: () => void;
}

export function admitInView(
  inView: readonly string[],
  wantedRank: ReadonlyMap<string, number>,
  pinned: ReadonlySet<string>,
  dependenciesOf: ReadonlyMap<string, readonly string[]> = new Map(),
): ReadonlySet<string> {
  const admitted = new Set<string>();
  let screens = 0;
  for (const id of inView) {
    if (screens >= SOURCE_HYDRATION_MAX_IN_VIEW) break;
    if (!wantedRank.has(id) && !pinned.has(id)) continue;
    screens += 1;
    admitted.add(id);
    for (const dependency of dependenciesOf.get(id) ?? [])
      if (wantedRank.has(dependency)) admitted.add(dependency);
  }
  return admitted;
}

/** Keeps unrequested, failed, and genuinely empty source distinct. */
export class SourceHydration {
  private readonly controller = new AbortController();
  private readonly states = new Map<string, SourceHydrationState>();
  private readonly versions = new Map<string, string>();
  private readonly lru = new Map<string, number>();
  private readonly sizes = new Map<
    string,
    { version: string; bytes: number }
  >();
  private readonly reading = new Set<string>();
  private pinned = new Set<string>();
  private readonly leases = new Map<string, number>();
  private dirty = new Set<string>();
  private readonly needsRefresh = new Set<string>();
  private readonly primedBeforeMetadata = new Set<string>();
  private readonly pending = new Map<string, Promise<void>>();
  private readonly queue: QueuedRead[] = [];
  private readonly lowQueue = new Map<string, QueuedRead>();
  private wantedRank = new Map<string, number>();
  private inViewIds: readonly string[] = [];
  private inViewDependencies: ReadonlyMap<string, readonly string[]> =
    new Map();
  private inView: ReadonlySet<string> = new Set();
  private budgeted = 0;
  private active = 0;
  private disposed = false;

  constructor(
    private readonly read: SourceHydrationRead,
    private readonly changed: () => void,
    private readonly concurrency = 4,
    private readonly maxBytes = SOURCE_HYDRATION_MAX_BYTES,
  ) {}

  sync(files: readonly SourceHydrationFile[]): void {
    const ids = new Set(files.map((file) => file.id));
    let invalidated = false;
    for (const id of this.versions.keys()) {
      if (ids.has(id)) {
        this.primedBeforeMetadata.delete(id);
      } else if (!this.primedBeforeMetadata.has(id)) {
        this.versions.delete(id);
        this.sizes.delete(id);
        this.removeReady(id);
        invalidated = this.states.delete(id) || invalidated;
      }
    }
    for (const file of files) {
      const previous = this.versions.get(file.id);
      this.versions.set(file.id, file.updatedAt);
      // A size measured from a read outranks metadata for that version:
      // admission and eviction must judge a source by the same size.
      if (
        typeof file.contentBytes === "number" &&
        this.sizes.get(file.id)?.version !== file.updatedAt
      )
        this.sizes.set(file.id, {
          version: file.updatedAt,
          bytes: file.contentBytes,
        });
      if (previous !== undefined && previous !== file.updatedAt) {
        invalidated = this.invalidate(file.id) || invalidated;
      }
    }
    if (invalidated) this.changed();
  }

  /** Seeds source the editor just wrote, so a created screen is usable at once. */
  prime(id: string, file: { content: string; updatedAt: string }): void {
    if (this.disposed) return;
    if (!this.versions.has(id)) this.primedBeforeMetadata.add(id);
    this.versions.set(id, file.updatedAt);
    this.needsRefresh.delete(id);
    this.removeReady(id);
    this.states.set(id, { status: "ready", ...file });
    const bytes = new TextEncoder().encode(file.content).byteLength;
    this.sizes.set(id, { version: file.updatedAt, bytes });
    this.setResident(id, bytes);
    this.evict();
    this.changed();
  }

  // A held source keeps its last version while the new one loads; dropping it
  // unmounts the screen's preview and blanks the frame.
  private invalidate(id: string): boolean {
    const state = this.states.get(id);
    if (state?.status === "ready" && this.isHeld(id)) {
      this.needsRefresh.add(id);
      if (!state.refreshing)
        this.states.set(id, { ...state, refreshing: true });
      return true;
    }
    this.needsRefresh.delete(id);
    this.removeReady(id);
    return this.states.delete(id);
  }

  private isHeld(id: string): boolean {
    return this.pinned.has(id) || this.dirty.has(id) || this.leases.has(id);
  }

  get(id: string): SourceHydrationState {
    const state = this.states.get(id) ?? { status: "unloaded" };
    if (state.status === "ready") {
      const size = this.lru.get(id);
      if (size !== undefined) {
        this.lru.delete(id);
        this.lru.set(id, size);
      }
    }
    return state;
  }

  setPinned(ids: ReadonlySet<string>): void {
    this.setDemand(
      ids,
      [...this.wantedRank.keys()],
      this.inViewIds,
      this.inViewDependencies,
    );
  }

  lease(id: string): () => void {
    this.leases.set(id, (this.leases.get(id) ?? 0) + 1);
    return () => {
      const remaining = (this.leases.get(id) ?? 1) - 1;
      if (remaining > 0) {
        this.leases.set(id, remaining);
        return;
      }
      this.leases.delete(id);
      // Even with nothing evicted, the freed bytes may fit a preview the
      // budget turned away, and only a change makes the hook ask again.
      this.release();
      if (!this.disposed) this.changed();
    };
  }

  /** Drops stale sources nothing holds any more, then trims to the budget. */
  private release(): boolean {
    let released = false;
    for (const id of this.needsRefresh) {
      if (this.isHeld(id) || this.pending.has(id)) continue;
      released = this.invalidate(id) || released;
    }
    return this.evict() || released;
  }

  /**
   * Sources worth loading when nothing held needs the budget, nearest first.
   * They load after every held request and are evicted farthest first.
   */
  setWanted(ids: readonly string[]): void {
    this.setDemand(this.pinned, ids, this.inViewIds, this.inViewDependencies);
  }

  /**
   * Pinned and wanted change together: a source moving from one to the other
   * is in neither between two separate updates, and is evicted while still
   * on screen.
   */
  setDemand(
    pinned: ReadonlySet<string>,
    wanted: readonly string[],
    inView: readonly string[],
    inViewDependencies: ReadonlyMap<string, readonly string[]> = new Map(),
  ): void {
    this.pinned = new Set(pinned);
    let changed = false;
    if (
      wanted.length !== this.wantedRank.size ||
      wanted.some((id, index) => this.wantedRank.get(id) !== index)
    ) {
      this.wantedRank = new Map(wanted.map((id, index) => [id, index]));
      for (const [id, entry] of this.lowQueue) {
        if (this.wantedRank.has(id)) continue;
        entry.cancel();
        changed = true;
      }
    }
    this.inViewIds = inView;
    this.inViewDependencies = inViewDependencies;
    this.inView = admitInView(
      inView,
      this.wantedRank,
      this.pinned,
      inViewDependencies,
    );
    this.budgeted = 0;
    for (const [id, size] of this.lru)
      if (!this.inView.has(id)) this.budgeted += size;
    if (this.release() || changed) this.changed();
    this.pump();
  }

  private sizeOf(id: string, file?: SourceHydrationFile): number {
    const resident = this.lru.get(id);
    if (resident !== undefined) return resident;
    const known = this.sizes.get(id);
    const version = file ? file.updatedAt : this.versions.get(id);
    if (known && known.version === version) return known.bytes;
    return typeof file?.contentBytes === "number" ? file.contentBytes : 0;
  }

  /**
   * A held source, or a wanted one that fits in the budget behind every held
   * source and nearer wanted one, loaded or still reading. A wanted source
   * bigger than the whole budget never loads. A render passes the demand and
   * metadata its effects are about to hand over, so its answer matches the
   * one the loader gives once they have run.
   */
  canLoad(id: string, upcoming?: UpcomingSourceDemand): boolean {
    const pinned = upcoming?.pinned ?? this.pinned;
    const wantedRank = upcoming?.wantedRank ?? this.wantedRank;
    const inView = upcoming?.inView ?? this.inView;
    const held = (target: string) =>
      pinned.has(target) || this.dirty.has(target) || this.leases.has(target);
    const size = (target: string) =>
      this.sizeOf(target, upcoming?.files.get(target));
    if (held(id) || inView.has(id)) return true;
    const rank = wantedRank.get(id);
    if (rank === undefined) return false;
    let bytesAhead = 0;
    for (const aheadId of new Set([...this.lru.keys(), ...this.reading])) {
      if (aheadId === id || inView.has(aheadId)) continue;
      const aheadRank = wantedRank.get(aheadId);
      if (held(aheadId) || (aheadRank !== undefined && aheadRank < rank))
        bytesAhead += size(aheadId);
    }
    return bytesAhead + size(id) <= this.maxBytes;
  }

  setDirty(ids: ReadonlySet<string>): void {
    const previous = this.dirty;
    this.dirty = new Set(ids);
    let invalidated = false;
    for (const id of previous) {
      if (this.dirty.has(id)) continue;
      const state = this.states.get(id);
      if (
        state?.status === "ready" &&
        state.updatedAt !== this.versions.get(id)
      ) {
        invalidated = this.invalidate(id) || invalidated;
      }
    }
    if (this.release() || invalidated) this.changed();
  }

  private removeReady(id: string): void {
    const size = this.lru.get(id);
    if (size === undefined) return;
    this.lru.delete(id);
    if (!this.inView.has(id)) this.budgeted -= size;
  }

  private setResident(id: string, bytes: number): void {
    this.removeReady(id);
    this.lru.set(id, bytes);
    if (!this.inView.has(id)) this.budgeted += bytes;
  }

  private drop(id: string): void {
    this.needsRefresh.delete(id);
    this.removeReady(id);
    this.states.delete(id);
  }

  private evict(): boolean {
    const inView = this.inView;
    let budgeted = this.budgeted;
    let evicted = false;
    for (const [id, size] of this.lru) {
      if (budgeted <= this.maxBytes) break;
      if (inView.has(id) || this.isHeld(id) || this.wantedRank.has(id))
        continue;
      this.drop(id);
      budgeted -= size;
      evicted = true;
    }
    if (budgeted <= this.maxBytes) return evicted;
    // Must agree with canLoad: a wanted source dropped here and still
    // reachable by it would reload and be dropped again forever.
    let kept = 0;
    const wanted: string[] = [];
    for (const [id, size] of this.lru) {
      if (inView.has(id)) continue;
      if (this.isHeld(id)) kept += size;
      else if (this.wantedRank.has(id)) wanted.push(id);
    }
    wanted.sort(
      (a, b) => (this.wantedRank.get(a) ?? 0) - (this.wantedRank.get(b) ?? 0),
    );
    for (const id of wanted) {
      const size = this.sizeOf(id);
      if (kept + size <= this.maxBytes) {
        kept += size;
        continue;
      }
      this.drop(id);
      evicted = true;
    }
    return evicted;
  }

  refreshVisible(): Promise<void> {
    return Promise.all(
      [...new Set([...this.pinned, ...this.inView])].map(async (id) => {
        if (!this.versions.has(id)) return;
        await this.pending.get(id);
        if (this.disposed || !this.versions.has(id)) return;
        this.needsRefresh.add(id);
        await this.request(id);
      }),
    ).then(() => {});
  }

  /** `low` loads a wanted source after held ones, and only within the budget. */
  request(id: string, priority: "high" | "low" = "high"): Promise<void> {
    if (this.disposed) return Promise.resolve();
    const existing = this.pending.get(id);
    if (existing) {
      const queued = this.lowQueue.get(id);
      if (queued && priority === "high") {
        this.lowQueue.delete(id);
        queued.low = false;
        this.queue.push(queued);
        this.pump();
      }
      return existing;
    }
    if (!this.versions.has(id)) return Promise.resolve();
    if (priority === "low" && !this.canLoad(id)) return Promise.resolve();
    const previous = this.get(id);
    if (previous.status === "ready" && !this.needsRefresh.has(id))
      return Promise.resolve();
    const version = this.versions.get(id);
    this.states.set(
      id,
      previous.status === "ready"
        ? { ...previous, refreshing: true, refreshError: undefined }
        : { status: "loading" },
    );
    this.changed();
    const promise = new Promise<void>((resolve) => {
      const complete = () => {
        this.pending.delete(id);
        if (!this.disposed) this.changed();
        this.pump();
        if (
          !this.disposed &&
          this.versions.has(id) &&
          this.versions.get(id) !== version
        ) {
          void this.request(id, entry.low ? "low" : "high").then(resolve);
        } else {
          resolve();
        }
      };
      const shed = () => {
        if (this.states.get(id)?.status === "loading") {
          this.states.delete(id);
        }
        complete();
      };
      const entry: QueuedRead = {
        low: priority === "low",
        start: () => {
          if (this.versions.get(id) !== version) {
            complete();
            return;
          }
          if (entry.low && !this.canLoad(id)) {
            shed();
            return;
          }
          this.active++;
          this.reading.add(id);
          void Promise.resolve()
            .then(() => {
              const { signal } = this.controller;
              signal.throwIfAborted();
              return this.read(id, signal);
            })
            .then(
              (file) => {
                if (!this.disposed && this.versions.get(id) === version) {
                  // A read returns the current source; one newer than the
                  // metadata is the latest save, not a failed load.
                  this.versions.set(id, file.updatedAt);
                  this.removeReady(id);
                  this.needsRefresh.delete(id);
                  this.states.set(id, { status: "ready", ...file });
                  const bytes = new TextEncoder().encode(
                    file.content,
                  ).byteLength;
                  this.sizes.set(id, { version: file.updatedAt, bytes });
                  this.setResident(id, bytes);
                  this.evict();
                }
              },
              (error) => {
                if (!this.disposed && this.versions.get(id) === version) {
                  this.states.set(
                    id,
                    previous.status === "ready"
                      ? { ...previous, refreshing: false, refreshError: error }
                      : { status: "error", error },
                  );
                }
              },
            )
            .finally(() => {
              this.active--;
              this.reading.delete(id);
              complete();
            });
        },
        cancel: () => {
          this.lowQueue.delete(id);
          if (entry.low) shed();
          else complete();
        },
      };
      if (entry.low) this.lowQueue.set(id, entry);
      else this.queue.push(entry);
      this.pump();
    });
    this.pending.set(id, promise);
    return promise;
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  dispose(): void {
    this.disposed = true;
    for (const entry of this.queue.splice(0)) entry.cancel();
    for (const entry of [...this.lowQueue.values()]) entry.cancel();
    this.states.clear();
    this.lru.clear();
    this.controller.abort();
  }

  private nextLow(): QueuedRead | undefined {
    let nearest: string | undefined;
    for (const id of this.lowQueue.keys()) {
      if (
        nearest === undefined ||
        (this.wantedRank.get(id) ?? Infinity) <
          (this.wantedRank.get(nearest) ?? Infinity)
      )
        nearest = id;
    }
    if (nearest === undefined) return undefined;
    const entry = this.lowQueue.get(nearest);
    this.lowQueue.delete(nearest);
    return entry;
  }

  private pump(): void {
    while (!this.disposed && this.active < this.concurrency) {
      const next = this.queue.shift() ?? this.nextLow();
      if (!next) break;
      next.start();
    }
  }
}
