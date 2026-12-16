export type InvariantViolation = {
  reducer: string;
  invariant: string;
  event: unknown;
  prev: unknown;
  next: unknown;
  stack: string;
  at: number;
};

export type Invariant<S, E> = {
  name: string;
  holds: (prev: S, next: S, event: E) => boolean;
};

const MAX_VIOLATIONS = 200;
const store: InvariantViolation[] = [];
const seen = new Set<string>();

function devEnabled(): boolean {
  try {
    return Boolean(
      (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV,
    );
  } catch {
    return false;
  }
}

export function readInvariantViolations(): readonly InvariantViolation[] {
  return store;
}

export function clearInvariantViolations(): void {
  store.length = 0;
  seen.clear();
}

function record(violation: InvariantViolation): void {
  const key = `${violation.reducer}|${violation.invariant}|${safeJson(violation.event)}|${safeJson(violation.prev)}`;
  if (seen.has(key) || store.length >= MAX_VIOLATIONS) return;
  seen.add(key);
  store.push(violation);
  const target = globalThis as { __invariantViolations?: unknown };
  target.__invariantViolations = store;
  console.error(
    `[invariant] ${violation.reducer}: ${violation.invariant}`,
    violation,
  );
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value) ?? "undefined";
  } catch {
    return "[unserializable]";
  }
}

export function withInvariants<S, E>(
  name: string,
  reducer: (state: S, event: E) => S,
  invariants: readonly Invariant<S, E>[],
  options: { enabled?: boolean } = {},
): (state: S, event: E) => S {
  if (!(options.enabled ?? devEnabled())) return reducer;
  return (state, event) => {
    const next = reducer(state, event);
    for (const invariant of invariants) {
      let ok = true;
      try {
        ok = invariant.holds(state, next, event);
      } catch {
        ok = false;
      }
      if (!ok) {
        record({
          reducer: name,
          invariant: invariant.name,
          event,
          prev: state,
          next,
          stack: new Error(invariant.name).stack ?? "",
          at: Date.now(),
        });
      }
    }
    return next;
  };
}
