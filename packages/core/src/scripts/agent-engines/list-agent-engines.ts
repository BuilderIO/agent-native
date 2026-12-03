import { getAgentAppModelDefaultForCurrentRequest } from "../../agent/app-model-defaults.js";
import {
  readBuilderGatewayModels,
  type BuilderGatewayModelsResult,
} from "../../agent/builder-gateway-models.js";
import { CHATGPT_SUBSCRIPTION_ENGINE_NAME } from "../../agent/chatgpt-subscription-contract.js";
import {
  isDefaultAgentEngineScopeResolved,
  readDefaultAgentEngineSettingDetailed,
  resolveDefaultAgentEngineAuthority,
} from "../../agent/default-agent-engine.js";
import { resolveDefaultAgentEngineModel } from "../../agent/engine-status.js";
import { listChatGPTSubscriptionModels } from "../../agent/engine/chatgpt-subscription-engine.js";
import {
  listAgentEngines,
  registerBuiltinEngines,
  detectEngineFromEnv,
  detectEngineFromUserSecrets,
  getAgentEngineEntry,
  isAgentEnginePackageInstalled,
  isStoredEngineUsableForRequest,
  resolveEngineAcceptsCustomModels,
  resolveEnginePreservesCustomModels,
} from "../../agent/engine/index.js";
import {
  applyProviderModelSelection,
  providerForEngineName,
  resolveEffectiveProviderModelSelection,
  resolveUncheckedDefaultModelReplacement,
  type EffectiveProviderModelSelection,
  type ProviderModelSelectionProvider,
} from "../../agent/provider-model-selection.js";
import type { ActionTool } from "../../agent/types.js";
import { getAppConfig } from "../../app-config/index.js";
import { CHATGPT_SUBSCRIPTION_LAB } from "../../labs/core-labs.js";
import { getUserLabEnabled } from "../../labs/store.js";
import { isAnStudioChatActive } from "../../server/an-studio-service-account.js";
import {
  CredentialStoreUnavailableError,
  prefetchSecrets,
  readProviderCredentialRejections,
  resolveSecretDetailed,
  type ProviderCredentialRejection,
} from "../../server/credential-provider.js";
import { getRequestUserEmail } from "../../server/request-context.js";
import { ForbiddenError } from "../../sharing/errors.js";

export const tool: ActionTool = {
  description:
    'List all available AI agent engines (Anthropic, OpenAI, Gemini, Groq, etc.), the currently selected engine, and whether the caller can change the organization default (canUpdateDefault). supportedModels is what the model picker shows: the models checked for that provider (modelSelection.state "selected") or its recommendedModels. credentialRejected marks an engine whose saved key its provider rejected; chats with it stop until the key is replaced. Use this to check what engines are available before calling manage-agent-engine with action="set".',
  parameters: {
    type: "object",
    properties: {},
    required: [],
  },
};

type KeyRejectionState = ProviderCredentialRejection | null | undefined;

/**
 * The provider's last rejection of each saved key: a rejection, `null` for
 * none, or `undefined` when the key or its marker couldn't be read.
 */
async function readSavedKeyRejections(
  keys: readonly string[],
): Promise<Map<string, KeyRejectionState>> {
  const result = new Map<string, KeyRejectionState>();
  const saved: Array<{ key: string; value: string }> = [];
  for (const key of keys) {
    const detail = await resolveSecretDetailed(key);
    if (detail.value && detail.source && detail.source !== "env") {
      saved.push({ key, value: detail.value });
    } else {
      // Deployment env keys aren't shown in Settings, so they aren't flagged.
      result.set(key, detail.lookupFailed && !detail.value ? undefined : null);
    }
  }
  try {
    const rejections = await readProviderCredentialRejections(saved);
    for (const { key } of saved) result.set(key, rejections.get(key) ?? null);
  } catch {
    for (const { key } of saved) result.set(key, undefined);
  }
  return result;
}

export async function run(args: Record<string, string> = {}): Promise<string> {
  registerBuiltinEngines();

  const availableEngines = listAgentEngines();
  const requestEmail = getRequestUserEmail();
  const chatGPTLabEnabled =
    requestEmail &&
    availableEngines.some(
      (entry) => entry.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME,
    )
      ? await getUserLabEnabled(requestEmail, CHATGPT_SUBSCRIPTION_LAB)
      : false;
  const registeredEngines = availableEngines.filter(
    (entry) =>
      entry.name !== CHATGPT_SUBSCRIPTION_ENGINE_NAME || chatGPTLabEnabled,
  );
  const builderCatalogPromise: Promise<BuilderGatewayModelsResult | undefined> =
    registeredEngines.some((entry) => entry.name === "builder")
      ? readBuilderGatewayModels()
      : Promise.resolve(undefined);
  const chatGPTEntry = registeredEngines.find(
    (entry) => entry.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME,
  );
  let chatGPTCatalog:
    | Awaited<ReturnType<typeof listChatGPTSubscriptionModels>>
    | undefined;
  let chatGPTCatalogError: string | undefined;
  if (
    chatGPTEntry &&
    requestEmail &&
    (await isStoredEngineUsableForRequest(
      { engine: chatGPTEntry.name },
      chatGPTEntry,
    ))
  ) {
    try {
      chatGPTCatalog = await listChatGPTSubscriptionModels(requestEmail);
    } catch (error) {
      chatGPTCatalogError =
        error instanceof Error ? error.message : String(error);
    }
  }
  const builderCatalog = await builderCatalogPromise;
  const withDynamicModels = <T extends (typeof registeredEngines)[number]>(
    entry: T,
  ): T => {
    if (entry.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME && chatGPTCatalog) {
      return {
        ...entry,
        defaultModel: chatGPTCatalog.models[0] ?? "",
        supportedModels: chatGPTCatalog.models,
        modelDisplayNames: chatGPTCatalog.modelDisplayNames,
      } as T;
    }
    if (entry.name === "builder" && builderCatalog?.state === "available") {
      return {
        ...entry,
        supportedModels: builderCatalog.modelIds,
      } as T;
    }
    return entry;
  };
  const engines = registeredEngines.map(withDynamicModels);
  const engineFor = (name: string) => {
    const entry =
      engines.find((candidate) => candidate.name === name) ??
      getAgentEngineEntry(name);
    return entry ? withDynamicModels(entry) : undefined;
  };
  const providerKeys = [
    ...new Set(
      engines
        .filter(
          (entry) =>
            entry.name !== "builder" && isAgentEnginePackageInstalled(entry),
        )
        .flatMap((entry) => entry.requiredEnvVars),
    ),
  ];
  await prefetchSecrets(providerKeys);
  const keyRejections = await readSavedKeyRejections(providerKeys);
  const selections = new Map<
    ProviderModelSelectionProvider,
    Promise<EffectiveProviderModelSelection>
  >();
  const selectionFor = (provider: ProviderModelSelectionProvider) => {
    let pending = selections.get(provider);
    if (!pending) {
      pending = resolveEffectiveProviderModelSelection(provider);
      selections.set(provider, pending);
    }
    return pending;
  };
  // An unresolved scope cannot say which default applies. Listing engines
  // must still work, so the read is skipped and reported as "unresolved"
  // instead of "none", which would claim no default is saved.
  const defaultAuthority = await resolveDefaultAgentEngineAuthority();
  const scopeUnresolved = !isDefaultAgentEngineScopeResolved();
  const defaultSetting: {
    value: Record<string, unknown> | null;
    source: string;
  } = scopeUnresolved
    ? { value: null, source: "unresolved" }
    : await readDefaultAgentEngineSettingDetailed();
  const current = defaultSetting.value
    ? (defaultSetting.value as { engine?: string; model?: string })
    : null;

  let currentEngine: { engine: string; model: string | undefined } | null =
    null;
  let currentError: string | undefined;
  try {
    const storedEntry =
      typeof current?.engine === "string"
        ? engineFor(current.engine)
        : undefined;
    const storedUsable =
      !!storedEntry &&
      (await isStoredEngineUsableForRequest(current, storedEntry));
    const appDefault = await getAgentAppModelDefaultForCurrentRequest(
      args.appId,
    );
    const appDefaultEntry =
      typeof appDefault?.engine === "string"
        ? engineFor(appDefault.engine)
        : undefined;
    const appDefaultUsable =
      !!appDefault &&
      !!appDefaultEntry &&
      (await isStoredEngineUsableForRequest(appDefault, appDefaultEntry));
    const detectedFromUser = await detectEngineFromUserSecrets();
    const configuredEngine = getAppConfig().agent.engine;
    const envEntry = configuredEngine ? engineFor(configuredEngine) : undefined;
    const envUsable =
      !!envEntry &&
      (await isStoredEngineUsableForRequest(
        { engine: envEntry.name },
        envEntry,
      ));
    const envUnavailable = !!envEntry && !envUsable;
    const detectedFromEnv = detectEngineFromEnv();
    const envSelectedEntry = envUsable ? envEntry : undefined;

    const currentEntry = envUnavailable
      ? undefined
      : (envSelectedEntry ??
        (appDefaultUsable ? appDefaultEntry : undefined) ??
        (storedUsable ? storedEntry : undefined) ??
        detectedFromUser ??
        detectedFromEnv ??
        getAgentEngineEntry("anthropic"));
    const configuredModel = getAppConfig().agent.model?.trim();
    const currentModelCandidate =
      configuredModel && configuredModel !== "auto"
        ? configuredModel
        : appDefaultUsable && currentEntry?.name === appDefault.engine
          ? appDefault.model
          : storedUsable && currentEntry?.name === current?.engine
            ? current?.model
            : undefined;
    currentEngine = currentEntry
      ? {
          engine: currentEntry.name,
          model: await resolveDefaultAgentEngineModel(
            currentEntry,
            currentModelCandidate,
            (entry) =>
              resolveUncheckedDefaultModelReplacement(entry, selectionFor),
          ),
        }
      : null;
  } catch (error) {
    if (!(error instanceof CredentialStoreUnavailableError)) throw error;
    currentError = error.message;
  }
  const engineEntries = await Promise.all(
    engines.map(async (e) => {
      // Resolved per engine, not across the set: one provider whose credential
      // store is momentarily unreadable must not reject the whole listing. The
      // chat refresh catches that rejection and renders an empty catalog, so a
      // single unrelated provider would make every engine unselectable — the
      // exact symptom this readiness plumbing exists to fix.
      //
      // A read error is its own state, left as `configured: undefined` so the
      // client falls back to its env heuristic. Folding it into `false` would
      // claim the engine needs an API key when nobody actually knows.
      let configured: boolean | undefined;
      let configuredError: string | undefined;
      try {
        // The service account supplies Builder's credentials, so the picker
        // must not ask these users to connect.
        configured =
          (e.name === "builder" && (await isAnStudioChatActive())) ||
          (await isStoredEngineUsableForRequest(
            { engine: e.name, model: e.defaultModel },
            e,
          ));
      } catch (error) {
        if (error instanceof ForbiddenError) throw error;
        configuredError =
          error instanceof Error ? error.message : String(error);
      }
      if (e.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME && chatGPTCatalogError) {
        configuredError = chatGPTCatalogError;
      }
      // Builder's credentials carry their own markers and reconnect flow.
      const rejectionStates =
        e.name === "builder" || !isAgentEnginePackageInstalled(e)
          ? []
          : e.requiredEnvVars.map((key) => keyRejections.get(key));
      const rejection = rejectionStates.find((state) => !!state);
      const provider = providerForEngineName(e.name);
      const modelSelection =
        provider && isAgentEnginePackageInstalled(e)
          ? await selectionFor(provider)
          : null;
      const credentialRejected = rejection
        ? true
        : rejectionStates.includes(undefined)
          ? undefined
          : false;
      return {
        name: e.name,
        label: e.label,
        description: e.description,
        defaultModel: e.defaultModel,
        runtimeSupportedModels: e.supportedModels,
        supportedModels:
          e.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME
            ? (chatGPTCatalog?.models ?? [])
            : applyProviderModelSelection(e.supportedModels, modelSelection),
        ...(e.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME && chatGPTCatalog
          ? { modelDisplayNames: chatGPTCatalog.modelDisplayNames }
          : e.name === "builder" && builderCatalog?.state === "available"
            ? { modelDisplayNames: builderCatalog.displayNames }
            : {}),
        recommendedModels:
          e.name === CHATGPT_SUBSCRIPTION_ENGINE_NAME
            ? (chatGPTCatalog?.models ?? [])
            : e.supportedModels,
        ...(modelSelection
          ? {
              modelSelection:
                modelSelection.state === "unreadable"
                  ? { state: modelSelection.state, error: modelSelection.error }
                  : {
                      state: modelSelection.state,
                      scope: modelSelection.scope,
                    },
            }
          : {}),
        acceptsCustomModels: await resolveEngineAcceptsCustomModels(e),
        preserveCustomModels: await resolveEnginePreservesCustomModels(e),
        ...(e.keepsUnlistedModels ? { keepsUnlistedModels: true } : {}),
        capabilities: e.capabilities,
        requiredEnvVars: e.requiredEnvVars,
        installPackage: e.installPackage,
        packageInstalled: isAgentEnginePackageInstalled(e),
        configured,
        configuredError,
        // The provider rejected the saved key and it hasn't worked since.
        // `undefined` means it couldn't be checked, not that it works.
        credentialRejected,
        ...(rejection ? { credentialRejectedAt: rejection.at } : {}),
      };
    }),
  );
  const result = {
    engines: engineEntries,
    current: currentEngine,
    ...(currentError ? { currentError } : {}),
    canUpdateDefault: defaultAuthority.allowed,
    defaultSource: defaultSetting.source,
  };

  return JSON.stringify(result, null, 2);
}
