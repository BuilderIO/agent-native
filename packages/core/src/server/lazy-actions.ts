import {
  ACTION_EXECUTION_KEY,
  LAZY_ACTION_ENTRY,
  LAZY_SCHEMA_TARGET,
  LazyActionNotLoadedError,
  type LazyActionLink,
} from "../action-frame.js";
import type { ActionEntry } from "../agent/production-agent.js";
import {
  inputSchemaVerdictData,
  recordInputSchemaVerdictData,
  type InputSchemaVerdictData,
} from "../json-schema/unusable-schema.js";

const LAZY_MODULE = Symbol.for("@agent-native/core.lazy-action-module");
const FUNCTION_MARKER = "__agentNativeLazyFunction";
const SCHEMA_MARKER = "__agentNativeLazySchema";
const VERDICT_MARKER = "__agentNativeLazyInputSchemaVerdict";

const ASYNC_FUNCTION_FIELDS = new Set([
  "run",
  "needsApproval",
  "mcpNeedsApproval",
  "approvalNotice",
  "agentDiscoveryAvailable",
  "mcpScriptWrite.reconcile",
  "mcpScriptWrite.fence",
]);

type Path = readonly string[];

type NormalizeActionModule = (
  name: string,
  mod: Record<string, unknown>,
) => ActionEntry | undefined;

interface LazyActionModuleSource {
  name: string;
  manifest: unknown;
  load: () => Promise<unknown>;
  preloaded?: { module: unknown };
}

export interface LazyActionModule {
  readonly [LAZY_MODULE]: LazyActionModuleSource;
}

interface LazyActionState extends LazyActionLink {
  readonly name: string;
  readonly load: () => Promise<unknown>;
  readonly normalize: NormalizeActionModule;
  entry: ActionEntry | undefined;
  loading: Promise<ActionEntry> | undefined;
  loadFailure: unknown;
}

const UNLOADED_ACTIONS = Symbol.for("@agent-native/core.unloaded-lazy-actions");
const unloadedActions: Set<LazyActionState> = ((
  globalThis as { [UNLOADED_ACTIONS]?: Set<LazyActionState> }
)[UNLOADED_ACTIONS] ??= new Set<LazyActionState>());

export { LazyActionNotLoadedError };

export function lazyActionModule(
  name: string,
  manifest: unknown,
  load: () => Promise<unknown>,
): LazyActionModule {
  return { [LAZY_MODULE]: { name, manifest, load } };
}

export function isLazyActionModule(value: unknown): value is LazyActionModule {
  return typeof value === "object" && value !== null && LAZY_MODULE in value;
}

/**
 * An entry for an action module that is already imported, built the way a
 * deploy build serves it: from its metadata after a JSON round trip, with the
 * module handed back on first use. Dev and tests run the same lazy entries as
 * production this way, without deferring any import.
 */
export function preloadedLazyActionModule(
  name: string,
  module: unknown,
  manifest: unknown,
): LazyActionModule {
  return {
    [LAZY_MODULE]: {
      name,
      manifest,
      load: async () => module,
      preloaded: { module },
    },
  };
}

/** The imported module behind a preloaded entry, or the value unchanged. */
export function preloadedActionModuleSource(value: unknown): unknown {
  return isLazyActionModule(value)
    ? (value[LAZY_MODULE].preloaded?.module ?? value)
    : value;
}

/**
 * Builds an entry from build-time metadata. Data fields are real values;
 * `run`, schemas, and other functions load the action module on first use.
 */
export function createLazyActionEntry(
  mod: LazyActionModule,
  normalize: NormalizeActionModule,
): ActionEntry {
  const { name, manifest, load } = mod[LAZY_MODULE];
  const state: LazyActionState = {
    name,
    load,
    normalize,
    entry: undefined,
    loading: undefined,
    loadFailure: undefined,
    loadEntry: () => loadLazyAction(state),
  };
  unloadedActions.add(state);
  const entry = revive(manifest, [], state) as ActionEntry;
  return Object.assign(entry, { [LAZY_ACTION_ENTRY]: state });
}

function lazyState(entry: object): LazyActionState | undefined {
  return (entry as { [LAZY_ACTION_ENTRY]?: LazyActionState })[
    LAZY_ACTION_ENTRY
  ];
}

async function loadLazyAction(state: LazyActionState): Promise<ActionEntry> {
  if (state.entry) return state.entry;
  state.loading ??= state.load().then((mod) => {
    const entry = state.normalize(state.name, mod as Record<string, unknown>);
    if (!entry) {
      throw new Error(
        `Action "${state.name}" was built as an action but its module no longer exports one.`,
      );
    }
    state.entry = entry;
    state.loadFailure = undefined;
    unloadedActions.delete(state);
    return entry;
  });
  try {
    return await state.loading;
  } catch (error) {
    state.loading = undefined;
    state.loadFailure = error;
    throw error;
  }
}

export async function ensureActionEntryLoaded(
  entry: ActionEntry | undefined,
): Promise<void> {
  const state = entry ? lazyState(entry) : undefined;
  if (state) await loadLazyAction(state);
}

/**
 * Loads every pending action. An action whose module fails to import stays
 * unloaded and is logged: its own calls fail with that error, and every other
 * action keeps working. The next call retries the import.
 */
export async function loadAllLazyActions(): Promise<void> {
  if (unloadedActions.size === 0) return;
  const pending = [...unloadedActions];
  const results = await Promise.allSettled(pending.map(loadLazyAction));
  results.forEach((result, index) => {
    if (result.status === "fulfilled") return;
    console.error(
      `[actions] Action "${pending[index]?.name}" failed to load; its calls fail until it loads.`,
      result.reason,
    );
  });
}

function valueAt(root: unknown, path: Path): unknown {
  let value = root;
  for (const key of path) {
    value = (value as Record<string, unknown> | undefined)?.[key];
  }
  return value;
}

function revive(value: unknown, path: Path, state: LazyActionState): unknown {
  if (Array.isArray(value)) {
    return value.map((item, index) =>
      revive(item, [...path, String(index)], state),
    );
  }
  if (typeof value !== "object" || value === null) return value;
  if (FUNCTION_MARKER in value) return functionStub(state, path);
  if (SCHEMA_MARKER in value) return schemaStub(state, path);
  const { [VERDICT_MARKER]: verdict, ...fields } = value as Record<
    string,
    unknown
  >;
  const revived = Object.fromEntries(
    Object.entries(fields).map(([key, item]) => [
      key,
      revive(item, [...path, key], state),
    ]),
  );
  if (verdict) {
    recordInputSchemaVerdictData(revived, verdict as InputSchemaVerdictData);
  }
  return revived;
}

function callAt(
  state: LazyActionState,
  entry: ActionEntry,
  path: Path,
  args: unknown[],
): unknown {
  const owner = valueAt(entry, path.slice(0, -1));
  const fn = valueAt(entry, path);
  if (typeof fn !== "function") {
    throw new Error(
      `Action "${state.name}" field ${path.join(".")} is no longer a function after loading.`,
    );
  }
  return Reflect.apply(fn, owner, args);
}

function functionStub(state: LazyActionState, path: Path) {
  if (ASYNC_FUNCTION_FIELDS.has(path.join("."))) {
    return async (...args: unknown[]) =>
      callAt(state, await loadLazyAction(state), path, args);
  }
  return (...args: unknown[]) => {
    if (!state.entry) {
      throw new LazyActionNotLoadedError(state.name, path, state.loadFailure);
    }
    return callAt(state, state.entry, path, args);
  };
}

function schemaStub(state: LazyActionState, path: Path): object {
  const real = () =>
    state.entry ? (valueAt(state.entry, path) as object) : undefined;
  return new Proxy(
    {},
    {
      get(_target, prop) {
        const schema = real();
        if (prop === LAZY_SCHEMA_TARGET) return schema;
        if (schema) return Reflect.get(schema, prop, schema);
        if (prop === "then" || typeof prop === "symbol") return undefined;
        throw new LazyActionNotLoadedError(
          state.name,
          [...path, prop],
          state.loadFailure,
        );
      },
      has(_target, prop) {
        const schema = real();
        return schema ? Reflect.has(schema, prop) : prop === "~standard";
      },
      ownKeys() {
        const schema = real();
        return schema ? Reflect.ownKeys(schema) : [];
      },
      getOwnPropertyDescriptor(_target, prop) {
        const schema = real();
        const descriptor = schema
          ? Reflect.getOwnPropertyDescriptor(schema, prop)
          : undefined;
        return descriptor ? { ...descriptor, configurable: true } : undefined;
      },
      getPrototypeOf() {
        const schema = real();
        return schema ? Reflect.getPrototypeOf(schema) : Object.prototype;
      },
    },
  );
}

function isStandardSchema(value: object): boolean {
  const standard = (value as { "~standard"?: { validate?: unknown } })[
    "~standard"
  ];
  return typeof standard?.validate === "function";
}

/**
 * Serializes an entry for the build-time manifest. Functions and schemas
 * become markers that `createLazyActionEntry` turns back into loaders. Throws
 * on values JSON cannot carry, so the caller can keep that action eager.
 */
export function serializeLazyActionManifest(entry: ActionEntry): unknown {
  const manifest = serializeValue(entry, [], new Set()) as {
    tool: Record<string, unknown>;
  };
  const verdict = inputSchemaVerdictData(entry.tool);
  if (verdict) manifest.tool[VERDICT_MARKER] = verdict;
  return manifest;
}

const WELL_KNOWN_SYMBOLS = new Set(
  Object.getOwnPropertyNames(Symbol)
    .map((name) => (Symbol as unknown as Record<string, unknown>)[name])
    .filter((value): value is symbol => typeof value === "symbol"),
);

function refuseDroppedSymbols(value: object, path: Path): void {
  const dropped = Object.getOwnPropertySymbols(value).find(
    (symbol) =>
      symbol !== ACTION_EXECUTION_KEY && !WELL_KNOWN_SYMBOLS.has(symbol),
  );
  if (dropped) {
    throw new Error(
      `${path.join(".") || "the entry"} has a ${String(dropped)} property`,
    );
  }
}

function serializeValue(
  value: unknown,
  path: Path,
  seen: Set<object>,
): unknown {
  if (typeof value === "function") {
    refuseDroppedSymbols(value, path);
    return { [FUNCTION_MARKER]: true };
  }
  if (value === undefined || value === null) return value;
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new Error(`${path.join(".")} is a non-finite number`);
  }
  if (typeof value !== "object") {
    if (typeof value === "bigint" || typeof value === "symbol") {
      throw new Error(`${path.join(".")} is a ${typeof value}`);
    }
    return value;
  }
  if (isStandardSchema(value)) return { [SCHEMA_MARKER]: true };
  refuseDroppedSymbols(value, path);
  if (seen.has(value)) throw new Error(`${path.join(".")} is circular`);
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item, index) =>
        serializeValue(item, [...path, String(index)], seen),
      );
    }
    const proto = Object.getPrototypeOf(value) as unknown;
    if (proto !== Object.prototype && proto !== null) {
      throw new Error(`${path.join(".")} is a class instance`);
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        serializeValue(item, [...path, key], seen),
      ]),
    );
  } finally {
    seen.delete(value);
  }
}
