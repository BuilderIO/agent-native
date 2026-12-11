import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { DEFAULT_MODEL } from "../agent/default-model.js";
import { MODEL_CATALOG } from "../agent/model-catalog.js";
import {
  upgradeModelForProvider,
  type ModelEngineConfig,
} from "../agent/model-version.js";

export { DEFAULT_MODEL };
import {
  DEFAULT_REASONING_EFFORT,
  getReasoningEffortOptionsForModel,
  resolveReasoningEffortSelection,
  type ReasoningEffort,
} from "../shared/reasoning-effort.js";
import { fetchOllamaModels } from "./agent-engine-key.js";
import {
  buildChatModelGroups,
  resolveDefaultModelSelection,
  usesLiveOllamaModels,
  type ChatModelEngineEntry,
  type EngineModelGroup,
} from "./chat-model-groups.js";
import {
  fetchBuilderStatus,
  fetchEnvironmentStatus,
} from "./client-status-requests.js";
import { callAction } from "./use-action.js";

export type { EngineModelGroup } from "./chat-model-groups.js";

export interface UseChatModelsResult {
  availableModels: EngineModelGroup[];
  configuredModels: EngineModelGroup[];
  defaultModel: string;
  /**
   * Where a picker starts before anyone chooses (`resolveDefaultModelSelection`),
   * so a host holding an unavailable choice can offer the same default.
   */
  defaultSelection: { model: string; engine: string } | null;
  selectedModel: string;
  selectedEngine: string;
  selectedEffort: ReasoningEffort;
  isLoading: boolean;
  /**
   * The catalog could not be read, retries included. An empty
   * `availableModels` then means unreadable, not that nothing is connected.
   */
  isError: boolean;
  /** Same condition as `isError`. */
  catalogUnavailable: boolean;
  selectionReady: boolean;
  unavailableSelection: PersistedModelSelection | null;
  onModelChange: (model: string, engine: string) => void;
  onEffortChange: (effort: ReasoningEffort) => void;
  refreshEngines: () => void;
}

export interface UseChatModelsOptions {
  storageKey?: string | null;
  enabled?: boolean;
  /**
   * Keep an unavailable explicit choice visible for the host to resolve rather
   * than silently replacing it with a model from another provider.
   */
  unavailableSelectionPolicy?: "fallback" | "require-explicit";
}

const DEFAULT_STORAGE_KEY = "agent-native:chat-models:selection";

export function chatModelSelectionStorageKey(
  namespace?: string | null,
): string {
  return namespace
    ? `${DEFAULT_STORAGE_KEY}:${namespace}`
    : DEFAULT_STORAGE_KEY;
}

export const CHAT_MODEL_SELECTION_CHANGED_EVENT =
  "agent-native:chat-model-selection-changed";
const MODEL_DISCOVERY_RETRY_DELAYS_MS = [250, 1_000] as const;

export interface PersistedModelSelection {
  model?: string;
  engine?: string;
  effort?: ReasoningEffort;
}

interface EngineCatalog {
  engines: readonly ChatModelEngineEntry[];
  current?: { engine?: string; model?: string };
}

type EngineCatalogResult =
  | { state: "available"; value: EngineCatalog }
  | { state: "unavailable" };

let engineCatalogGeneration = 0;
let engineCatalogRequest:
  | { generation: number; promise: Promise<EngineCatalogResult> }
  | undefined;
if (
  typeof window !== "undefined" &&
  typeof window.addEventListener === "function"
) {
  window.addEventListener("agent-engine:configured-changed", () => {
    engineCatalogGeneration += 1;
  });
}

function fetchEngineCatalog(): Promise<EngineCatalogResult> {
  const shared = engineCatalogRequest;
  if (shared?.generation === engineCatalogGeneration) return shared.promise;
  const request = {
    generation: engineCatalogGeneration,
    promise: readEngineCatalog().finally(() => {
      if (engineCatalogRequest === request) engineCatalogRequest = undefined;
    }),
  };
  engineCatalogRequest = request;
  return request.promise;
}

async function readEngineCatalog(): Promise<EngineCatalogResult> {
  try {
    const result = (await callAction(
      "manage-agent-engine" as any,
      { action: "list" } as any,
      { priority: "low" },
    )) as unknown;
    if (
      !result ||
      typeof result !== "object" ||
      !("engines" in result) ||
      !Array.isArray(result.engines)
    ) {
      return { state: "unavailable" };
    }
    return { state: "available", value: result as EngineCatalog };
  } catch {
    return { state: "unavailable" };
  }
}

export type ChatModelCatalogLoad =
  | {
      state: "available";
      groups: EngineModelGroup[];
      /** Runtime normalization config for the engines represented in groups. */
      modelEngines: Readonly<Record<string, ModelEngineConfig>>;
      /** The server-selected engine, independent of a persisted chat choice. */
      currentModelEngine: ModelEngineConfig | null;
      /** The server's current model, or `DEFAULT_MODEL` when it names none. */
      defaultModel: string;
      /** The server's current engine, when it names one. */
      defaultEngine?: string;
      /**
       * The catalog again with Ollama's installed models in place of its
       * static suggestions, or null when there is nothing to swap in (Ollama
       * isn't the current engine, its models are checked, or it is
       * unreachable). A separate call so the picker's first paint never waits
       * on a local network round trip.
       */
      loadLiveGroups: () => Promise<EngineModelGroup[] | null>;
    }
  | {
      state: "unavailable";
      /** The engine list itself failed, not just a readiness lookup. */
      enginesUnavailable: boolean;
    };

/**
 * Fetch the engine catalog and readiness, and build the model picker's groups.
 * The one source for every surface with a model picker (`useChatModels`,
 * `MultiTabAssistantChat`), so they can't disagree about what is offered.
 */
export async function loadChatModelCatalog(): Promise<ChatModelCatalogLoad> {
  const [engineResult, envResult, builderResult] = await Promise.all([
    fetchEngineCatalog(),
    fetchEnvironmentStatus<Array<{ key: string; configured: boolean }>>(),
    fetchBuilderStatus<{ configured?: boolean }>(),
  ]);
  if (
    engineResult.state !== "available" ||
    envResult.state !== "available" ||
    builderResult.state !== "available"
  ) {
    return {
      state: "unavailable",
      enginesUnavailable: engineResult.state !== "available",
    };
  }
  const enginesData = engineResult.value;
  const configuredKeys = new Set(
    envResult.value.filter((k) => k.configured).map((k) => k.key),
  );
  const builderConnected = builderResult.value?.configured === true;
  const currentEngineName = enginesData.current?.engine;
  const currentModel = enginesData.current?.model;
  const currentEngine = enginesData.engines.find(
    (engine) => engine.name === currentEngineName,
  );
  const build = (engines: readonly ChatModelEngineEntry[]) =>
    buildChatModelGroups({
      engines,
      configuredKeys,
      builderConnected,
      currentEngineName,
      currentModel,
    });
  const groups = build(enginesData.engines);
  const modelEngines = Object.fromEntries(
    enginesData.engines.flatMap((engine) => {
      if (!engine.defaultModel) return [];
      const selectableModels = groups
        .filter((group) => group.engine === engine.name)
        .flatMap((group) => group.models);
      const supportedModels =
        engine.runtimeSupportedModels ??
        engine.supportedModels ??
        selectableModels;
      if (supportedModels.length === 0) return [];
      return [
        [
          engine.name,
          {
            name: engine.name,
            label: engine.label,
            defaultModel: engine.defaultModel,
            supportedModels,
            selectableModels,
            ...(engine.acceptsCustomModels
              ? { acceptsCustomModels: true }
              : {}),
            ...(engine.preserveCustomModels
              ? { preserveCustomModels: true }
              : {}),
            ...(engine.keepsUnlistedModels
              ? { keepsUnlistedModels: true }
              : {}),
          },
        ],
      ];
    }),
  ) as Record<string, ModelEngineConfig>;
  const currentModelEngine = currentEngineName
    ? (modelEngines[currentEngineName] ?? null)
    : null;
  const currentEngineModels = groups
    .filter((group) => group.engine === currentEngineName)
    .flatMap((group) => group.models);
  const defaultModelCandidates =
    currentEngine?.runtimeSupportedModels ?? currentEngineModels;
  const defaultModel = currentModel
    ? currentEngine?.preserveCustomModels
      ? currentModel
      : (upgradeModelForProvider(
          currentModel,
          defaultModelCandidates,
          currentEngineName ?? "",
        ) ?? currentModel)
    : DEFAULT_MODEL;

  return {
    state: "available",
    groups,
    modelEngines,
    currentModelEngine,
    defaultModel,
    ...(currentEngineName ? { defaultEngine: currentEngineName } : {}),
    loadLiveGroups: async () => {
      // Gated on Ollama actually being the current engine (not merely present
      // in the catalog, which it always is): every app registers it by
      // default, so an unconditional probe would 502 on every chat load for
      // the vast majority of setups that never touched Ollama.
      const ollama = enginesData.engines.find(
        (engine) => engine.name === "ai-sdk:ollama",
      );
      if (
        currentEngineName !== "ai-sdk:ollama" ||
        !ollama ||
        !usesLiveOllamaModels(ollama)
      ) {
        return null;
      }
      let liveModels: string[];
      try {
        liveModels = await fetchOllamaModels();
        // coercion-ok: an unreachable Ollama keeps the groups already rendered, which list its static suggestions.
      } catch {
        return null;
      }
      if (liveModels.length === 0) return null;
      return build(
        enginesData.engines.map((engine) =>
          engine === ollama
            ? { ...engine, supportedModels: liveModels }
            : engine,
        ),
      );
    },
  };
}

function readPersisted(key: string | null): PersistedModelSelection {
  if (!key || typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as PersistedModelSelection) : {};
  } catch {
    return {};
  }
}

function writePersisted(key: string | null, value: PersistedModelSelection) {
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    queueMicrotask(() => {
      window.dispatchEvent(
        new CustomEvent(CHAT_MODEL_SELECTION_CHANGED_EVENT, {
          detail: { key },
        }),
      );
    });
  } catch {}
}

export function useChatModels({
  storageKey = DEFAULT_STORAGE_KEY,
  enabled = true,
  unavailableSelectionPolicy = "fallback",
}: UseChatModelsOptions = {}): UseChatModelsResult {
  const [availableModels, setAvailableModels] = useState<EngineModelGroup[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(enabled);
  const [isError, setIsError] = useState(false);
  const [unavailableSelection, setUnavailableSelection] =
    useState<PersistedModelSelection | null>(null);
  const unavailableSelectionRef = useRef<{
    selectedModel: string;
    selectedEngine: string;
    selectedEffort: ReasoningEffort;
  } | null>(null);
  const [defaultModel, setDefaultModel] = useState<string>(DEFAULT_MODEL);
  const [defaultEngine, setDefaultEngine] = useState<string | undefined>();

  const initialPersisted = readPersisted(storageKey);
  const hasExplicitSelectionRef = useRef(Boolean(initialPersisted.model));
  const [selectedModel, setSelectedModel] = useState<string>(
    initialPersisted.model ?? DEFAULT_MODEL,
  );
  const [selectedEngine, setSelectedEngine] = useState<string>(
    initialPersisted.engine ?? "",
  );
  const [selectedEffort, setSelectedEffort] = useState<ReasoningEffort>(
    resolveReasoningEffortSelection(
      initialPersisted.model ?? DEFAULT_MODEL,
      initialPersisted.effort,
    ),
  );
  const selectionRef = useRef({
    selectedModel,
    selectedEngine,
    selectedEffort,
  });
  const mountedRef = useRef(true);
  const refreshGenerationRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    selectionRef.current = {
      selectedModel,
      selectedEngine,
      selectedEffort,
    };
  }, [selectedEffort, selectedEngine, selectedModel]);

  useEffect(() => {
    if (!storageKey || typeof window === "undefined") return;

    const syncPersistedSelection = (event?: Event) => {
      const detail = (event as CustomEvent<{ key?: string }> | undefined)
        ?.detail;
      if (detail?.key && detail.key !== storageKey) return;

      const next = readPersisted(storageKey);
      if (!next.model) return;

      hasExplicitSelectionRef.current = true;
      setSelectedModel(next.model);
      setSelectedEngine(next.engine ?? "");
      setSelectedEffort(
        resolveReasoningEffortSelection(next.model, next.effort),
      );
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === storageKey) syncPersistedSelection();
    };

    window.addEventListener(
      CHAT_MODEL_SELECTION_CHANGED_EVENT,
      syncPersistedSelection,
    );
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(
        CHAT_MODEL_SELECTION_CHANGED_EVENT,
        syncPersistedSelection,
      );
      window.removeEventListener("storage", handleStorage);
    };
  }, [storageKey]);

  const onModelChange = useCallback(
    (model: string, engine: string) => {
      hasExplicitSelectionRef.current = true;
      unavailableSelectionRef.current = null;
      setUnavailableSelection(null);
      const effortOptions = getReasoningEffortOptionsForModel(model);
      setSelectedModel(model);
      setSelectedEngine(engine);
      setSelectedEffort((prevEffort) => {
        const next = effortOptions.includes(prevEffort)
          ? prevEffort
          : DEFAULT_REASONING_EFFORT;
        writePersisted(storageKey, { model, engine, effort: next });
        return next;
      });
    },
    [storageKey],
  );

  const onEffortChange = useCallback(
    (effort: ReasoningEffort) => {
      hasExplicitSelectionRef.current = true;
      setSelectedEffort(effort);
      writePersisted(storageKey, {
        model: selectedModel,
        engine: selectedEngine,
        effort,
      });
    },
    [selectedEngine, selectedModel, storageKey],
  );

  const refreshEngines = useCallback(() => {
    if (!enabled) return;

    refreshGenerationRef.current += 1;
    const refreshGeneration = refreshGenerationRef.current;
    if (retryTimerRef.current !== null) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setIsLoading(true);
    setIsError(false);

    const isCurrentRefresh = () =>
      mountedRef.current && refreshGenerationRef.current === refreshGeneration;
    const finish = (failed = false) => {
      if (!isCurrentRefresh()) return;
      setIsLoading(false);
      setIsError(failed);
    };

    function scheduleRetry(attempt: number): boolean {
      const delay = MODEL_DISCOVERY_RETRY_DELAYS_MS[attempt];
      if (delay === undefined || !isCurrentRefresh()) return false;
      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        load(attempt + 1);
      }, delay);
      return true;
    }

    function load(attempt: number): void {
      if (!isCurrentRefresh()) return;
      loadChatModelCatalog()
        .then((catalog) => {
          if (!isCurrentRefresh()) return;
          if (catalog.state !== "available") {
            if (scheduleRetry(attempt)) return;
            if (catalog.enginesUnavailable) {
              console.warn(
                "[agent-chat] engine list unavailable; model picker is showing an unvalidated default",
              );
            }
            finish(true);
            return;
          }
          const {
            groups,
            defaultModel: nextDefaultModel,
            defaultEngine: nextDefaultEngine,
          } = catalog;
          setAvailableModels(groups);
          setDefaultModel(nextDefaultModel);
          setDefaultEngine(nextDefaultEngine);

          void catalog.loadLiveGroups().then((liveGroups) => {
            if (liveGroups && isCurrentRefresh()) {
              setAvailableModels(liveGroups);
            }
          });

          const selection =
            unavailableSelectionRef.current ?? selectionRef.current;

          const configuredGroups = groups.filter((g) => g.configured);
          const resolveRoutableSelection = () => {
            const next = resolveDefaultModelSelection(
              groups,
              nextDefaultModel,
              nextDefaultEngine,
            );
            if (!next) return null;
            return {
              ...next,
              effort: resolveReasoningEffortSelection(
                next.model,
                selection.selectedEffort,
              ),
            };
          };

          const applyFallback = (persist: boolean) => {
            const next = resolveRoutableSelection();
            setSelectedModel(next?.model ?? "");
            setSelectedEngine(next?.engine ?? "");
            if (next) {
              setSelectedEffort(next.effort);
              if (persist) writePersisted(storageKey, next);
            }
          };

          if (!hasExplicitSelectionRef.current) {
            unavailableSelectionRef.current = null;
            setUnavailableSelection(null);
            applyFallback(false);
            finish();
            return;
          }

          const selectableGroups =
            unavailableSelectionPolicy === "require-explicit" ||
            !selection.selectedEngine
              ? configuredGroups
              : groups;
          const exactSelectedGroups = selectableGroups.filter(
            (group) =>
              (group.models.includes(selection.selectedModel) ||
                (selection.selectedEngine === group.engine &&
                  group.preserveCustomModels)) &&
              (!selection.selectedEngine ||
                group.engine === selection.selectedEngine),
          );
          const exactSelectedGroup = selection.selectedEngine
            ? exactSelectedGroups[0]
            : new Set(exactSelectedGroups.map((group) => group.engine)).size ===
                1
              ? exactSelectedGroups[0]
              : undefined;
          const upgradeCandidates = exactSelectedGroup
            ? []
            : selectableGroups.flatMap((group) => {
                if (
                  selection.selectedEngine &&
                  group.engine !== selection.selectedEngine
                ) {
                  return [];
                }
                const model =
                  group.preserveCustomModels &&
                  selection.selectedEngine === group.engine
                    ? selection.selectedModel
                    : upgradeModelForProvider(
                        selection.selectedModel,
                        group.models,
                        group.engine,
                      );
                return model ? [{ group, model }] : [];
              });
          const upgradeCandidateKeys = new Set(
            upgradeCandidates.map(({ group, model }) =>
              JSON.stringify([group.engine, model]),
            ),
          );
          const upgradedSelection =
            upgradeCandidateKeys.size === 1 ? upgradeCandidates[0] : undefined;
          const selectedGroup = exactSelectedGroup ?? upgradedSelection?.group;
          if (selectedGroup) {
            const selectedModel =
              upgradeModelForProvider(
                selection.selectedModel,
                selectedGroup.models,
                selectedGroup.engine,
              ) ?? selection.selectedModel;
            const nextSelection = {
              ...selection,
              selectedModel,
              selectedEngine: selectedGroup.engine,
            };
            unavailableSelectionRef.current = null;
            setUnavailableSelection(null);
            if (selectionRef.current.selectedEngine !== selectedGroup.engine) {
              setSelectedEngine(selectedGroup.engine);
            }
            if (selectionRef.current.selectedModel !== selectedModel) {
              setSelectedModel(selectedModel);
              setSelectedEffort(
                resolveReasoningEffortSelection(
                  selectedModel,
                  selection.selectedEffort,
                ),
              );
            }
            if (
              selection.selectedModel !== selectedModel ||
              selection.selectedEngine !== selectedGroup.engine
            ) {
              selectionRef.current = nextSelection;
              writePersisted(storageKey, {
                model: selectedModel,
                engine: selectedGroup.engine,
                effort: resolveReasoningEffortSelection(
                  selectedModel,
                  selection.selectedEffort,
                ),
              });
            }
            finish();
            return;
          }
          if (unavailableSelectionPolicy === "require-explicit") {
            const unavailable = {
              model: selection.selectedModel,
              engine: selection.selectedEngine,
              effort: selection.selectedEffort,
            };
            unavailableSelectionRef.current = selection;
            setUnavailableSelection(unavailable);
            setSelectedModel("");
            setSelectedEngine("");
            finish();
            return;
          }
          const savedModelIsKnown =
            !!selection.selectedEngine &&
            MODEL_CATALOG.some((entry) => entry.id === selection.selectedModel);
          applyFallback(!savedModelIsKnown);
          finish();
        })
        .catch((error: unknown) => {
          if (!isCurrentRefresh()) return;
          console.error("[agent-chat] model catalog processing failed", error);
          finish(true);
        });
    }

    load(0);
  }, [enabled, storageKey, unavailableSelectionPolicy]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      refreshGenerationRef.current += 1;
      if (retryTimerRef.current !== null) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      refreshGenerationRef.current += 1;
      if (retryTimerRef.current !== null) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      setIsLoading(false);
      setIsError(false);
      return;
    }
    refreshEngines();
    window.addEventListener("agent-engine:configured-changed", refreshEngines);
    return () =>
      window.removeEventListener(
        "agent-engine:configured-changed",
        refreshEngines,
      );
  }, [enabled, refreshEngines]);

  const defaultSelection = useMemo(
    () =>
      resolveDefaultModelSelection(
        availableModels,
        defaultModel,
        defaultEngine,
      ),
    [availableModels, defaultEngine, defaultModel],
  );

  return {
    availableModels,
    configuredModels: availableModels.filter((group) => group.configured),
    defaultModel,
    defaultSelection,
    selectedModel,
    selectedEngine,
    selectedEffort,
    isLoading,
    isError,
    catalogUnavailable: isError,
    selectionReady:
      !isLoading &&
      unavailableSelection === null &&
      selectedModel.length > 0 &&
      selectedEngine.length > 0,
    unavailableSelection,
    onModelChange,
    onEffortChange,
    refreshEngines,
  };
}
