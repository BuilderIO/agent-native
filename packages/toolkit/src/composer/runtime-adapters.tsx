import {
  createContext,
  useContext,
  useMemo,
  type ComponentType,
  type MouseEventHandler,
  type ReactElement,
  type ReactNode,
} from "react";

import type { ComposerContextMenuItem } from "./ComposerContextMenu.js";
import type { MentionItemMedia } from "./types.js";

const referenceEventTargets = new WeakMap<Event, HTMLElement>();

export function setComposerReferenceEventTarget(
  event: Event,
  target: HTMLElement,
) {
  referenceEventTargets.set(event, target);
}

export function getComposerReferenceEventTarget(event: Event) {
  return referenceEventTargets.get(event);
}

export type ComposerTranslate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

export type ReasoningEffort =
  | "auto"
  | "none"
  | "minimal"
  | "low"
  | "medium"
  | "high"
  | "xhigh"
  | "max";

export type ComposerAgentEngineState =
  | "unknown"
  | "unavailable"
  | "missing"
  | "configured";

export interface ComposerAgentEngineSource {
  statusUrl?: string;
  credentials?: RequestCredentials;
}

export interface EngineModelGroup {
  engine: string;
  label: string;
  models: string[];
  modelDisplayNames?: Readonly<Record<string, string>>;
  configured: boolean;
  statusLabel?: string;
  isSubscription?: boolean;
}

/** How the active engine pays for a request. */
export type ComposerModelBilling =
  | { kind: "builder-credits" }
  | { kind: "provider-key"; provider: string }
  | { kind: "subscription"; plan: string };

/**
 * What the host knows about one model on one engine. `known: false` is a model
 * with no catalog entry (a custom id, a newly listed plan model): it carries
 * engine facts only, never a guessed name, rating, or description.
 */
export interface ComposerModelDescription {
  modelId: string;
  engine?: string;
  known: boolean;
  /** Catalog id, which keys per-model copy such as the description. */
  catalogId?: string;
  name?: string;
  shortName?: string;
  /** Stable id for the descriptor's translation. */
  descriptorId?: string;
  descriptor?: string;
  description?: string;
  provider?: string;
  ratings?: { cost: number; reasoning: number; speed: number };
  recommended: boolean;
  recommendedRank?: number;
  /** Position in the picker's root list; undefined for the rest. */
  rootRank?: number;
  contextWindow?: number;
  efforts: ReasoningEffort[];
  billing?: ComposerModelBilling;
  /** The level the provider applies when no effort is sent, when documented. */
  providerDefaultEffort?: ReasoningEffort;
  /** Whether efforts and the window came from the provider's own model list. */
  source?: "provider" | "catalog";
}

export interface ComposerModelState {
  selectedModel: string;
  selectedEngine: string;
  selectedEffort: ReasoningEffort;
  availableModels: EngineModelGroup[];
  isLoading: boolean;
  /** The catalog could not be read; an empty list is then not "nothing connected". */
  isError?: boolean;
  onModelChange: (model: string, engine: string) => void;
  onEffortChange: (effort: ReasoningEffort) => void;
}

export interface ComposerBuilderConnectFlow {
  hasFetchedStatus: boolean;
  configured: boolean;
  envManaged: boolean;
  connecting: boolean;
  statusResolved: boolean;
  statusReadSettledCount?: number;
  error: string | null;
  agentNativeProvisioningEnabled?: boolean;
  accountExists?: boolean;
  start: (options?: { provisionAccount?: boolean }) => void;
  retry?: () => boolean | void;
}

export interface ComposerBuilderConnectPopoverProps {
  flow: ComposerBuilderConnectFlow;
  children: ReactElement<{
    onClick?: MouseEventHandler<HTMLElement>;
  }>;
  onConnect?: (provisionAccount: boolean) => void;
  onTriggerClick?: MouseEventHandler<HTMLElement>;
  keepOpenOnFocusOutside?: boolean;
}

export interface AgentChatContextItem {
  key: string;
  title: string;
  context: string;
  status?: "ready" | "pending" | "error";
  statusMessage?: string;
  removable?: boolean;
  blocksSubmission?: boolean;
}

export interface ComposerAgentChatMessage {
  message: string;
  context?: string;
  contextItems?: readonly Readonly<AgentChatContextItem>[];
  mode?: "plan" | "act";
  submit?: boolean;
}

export interface ComposerAgentChatContextSetOptions extends AgentChatContextItem {
  openSidebar?: boolean;
  focus?: boolean;
}

export interface ComposerAgentChatOpenThreadRequest {
  threadId: string;
  onlyIfActiveThreadId?: string;
}

export interface ComposerBuilderConnectFlowOptions {
  enabled?: boolean;
  popupUrl?: string;
  provisionAccount?: boolean;
  trackingSource?: string;
  trackingFlow?: string;
  onConnected?: (state: { orgName: string | null }) => void | Promise<void>;
}

export interface AgentComposerReference {
  label: string;
  icon?: string;
  media?: MentionItemMedia;
  source?: string;
  refType: string;
  refId?: string | null;
  refPath?: string | null;
  slotKey?: string;
  slotLabel?: string;
  metadata?: Record<string, unknown>;
  clearsSlots?: string[];
  relatedReferences?: AgentComposerReference[];
}
export interface AgentComposerReferenceInsertPayload extends AgentComposerReference {
  insertMessageId: string;
}

export interface VoiceContextPack {
  surface?: string;
  mode?: string;
  snippets?: Array<{ label: string; value: string }>;
  terms?: Array<{ term: string; replacement?: string }>;
}

export interface WorkspaceComposerMenuOptions {
  enabled: boolean;
  onRestoreFocus?: () => void;
  onSelectIntegration: (reference: AgentComposerReference) => void;
}
export interface WorkspaceComposerMenuContribution {
  scopeKey?: string;
  items: readonly ComposerContextMenuItem[];
  loading?: boolean;
  error?: string;
  onRetry?: () => void | Promise<unknown>;
  overlays?: ReactNode;
}

export interface ComposerRuntimeAdapters {
  resolvePath?: (path: string) => string;
  translate?: ComposerTranslate;
  formatNumber?: (value: number, options?: Intl.NumberFormatOptions) => string;
  models?: {
    useChatModels?: (options: { enabled: boolean }) => ComposerModelState;
    useAgentEngineConfigured?: (
      enabled: boolean,
      options?: { source?: ComposerAgentEngineSource },
    ) => {
      missing: boolean;
      setupHint?: boolean;
      state: ComposerAgentEngineState;
    };
    fetchAgentEngineConfiguredState?: (
      enabled: boolean,
      options: {
        fresh?: boolean;
        timeoutMs?: number;
        source?: ComposerAgentEngineSource;
      },
    ) => Promise<ComposerAgentEngineState>;
    BuilderSetupCard?: ComponentType<any>;
    BuilderSetupContent?: ComponentType<any>;
    ProviderSettingsLink?: ComponentType;
    /** Catalog facts for the picker rows, hover card, and effort control. */
    describe?: (model: string, engine?: string) => ComposerModelDescription;
    /**
     * `describe` with live provider facts merged in for the listed engines.
     * A hook, so a host can read a provider's model list for the open picker.
     */
    useDescribeModel?: (
      engines: readonly string[],
    ) =>
      | ((model: string, engine?: string) => ComposerModelDescription)
      | undefined;
    reasoning?: {
      defaultEffort?: ReasoningEffort;
      getOptionsForModel?: (model?: string) => ReasoningEffort[];
      label?: (effort: ReasoningEffort) => string;
      resolve?: (model: string, effort?: ReasoningEffort) => ReasoningEffort;
    };
  };
  agentChat?: {
    sendToAgentChat?: (input: ComposerAgentChatMessage) => void;
    /**
     * True when prompts go to a chat that surrounds the app, which owns the
     * model and its connection, so the composer neither picks a model nor
     * asks for one to be connected.
     */
    useHostChat?: () => boolean;
    setContextItem?: (input: ComposerAgentChatContextSetOptions) => void;
    requestThreadOpen?: (input: ComposerAgentChatOpenThreadRequest) => void;
    formatContextItems?: (
      items: readonly AgentChatContextItem[] | undefined,
    ) => string;
    normalizeReference?: (reference: unknown) => AgentComposerReference | null;
    StaleIndexBoundary?: ComponentType<any>;
  };
  builder?: {
    useConnectFlow?: (
      options: ComposerBuilderConnectFlowOptions,
    ) => ComposerBuilderConnectFlow;
    BuilderConnectPopover?: ComponentType<ComposerBuilderConnectPopoverProps>;
    /** Whether the Builder choice may mention free credits. Defaults to true. */
    creditsOffered?: () => boolean;
    tryDelegateBuildRequest?: (text: string) => boolean;
    isTrustedFrameMessage?: (event: MessageEvent) => boolean;
    isTrustedBuilderMessage?: (event: MessageEvent) => boolean;
  };
  resources?: {
    useWorkspaceMenu?: (
      options: WorkspaceComposerMenuOptions,
    ) => WorkspaceComposerMenuContribution;
    useOrg?: () => {
      data?: { orgId?: string | null; role?: string | null } | null;
    };
    isMcpIntegrationAvailable?: () => boolean;
    getIntegrationPromptPresets?: () => readonly {
      name: string;
      aliases: readonly string[];
      keywords: readonly string[];
      matchesHostname?: (hostname: string) => boolean;
      personal: boolean;
      workspace: boolean;
    }[];
    useCreateMcpServer?: () => {
      mutateAsync: (input: any) => Promise<unknown>;
    };
    McpIntegrationDialog?: ComponentType<any>;
  };
  voice?: {
    useProviderStatus?: () => {
      status: { builder?: boolean; openai?: boolean } | null;
      refresh: () => void;
    };
    getBrowserTabId?: () => string;
    readAppState?: <T>(
      key: string,
    ) => T | null | undefined | Promise<T | null | undefined>;
    setAppState?: (key: string, value: unknown) => void | Promise<unknown>;
    subscribeSidebarState?: (
      listener: (detail: { open?: boolean } | undefined) => void,
    ) => () => void;
    applyContextReplacements?: (
      text: string,
      context: VoiceContextPack | undefined,
    ) => string;
    /** Sends a voice analytics event; properties never carry transcript text. */
    trackEvent?: (name: string, properties: Record<string, unknown>) => void;
  };
}

const identityPath = (path: string) => path;
export const fallbackTranslate: ComposerTranslate = (key, options) => {
  const template =
    typeof options?.defaultValue === "string" ? options.defaultValue : key;

  return template.replace(/{{\s*([\w$.-]+)\s*}}/g, (match, name: string) => {
    const value = options?.[name];
    return value == null
      ? match
      : typeof value === "object"
        ? JSON.stringify(value)
        : typeof value === "string" ||
            typeof value === "number" ||
            typeof value === "boolean"
          ? String(value)
          : JSON.stringify(value);
  });
};
const fallbackModels = {
  useChatModels: () => ({
    selectedModel: "auto",
    selectedEngine: "auto",
    selectedEffort: "high" as ReasoningEffort,
    availableModels: [],
    isLoading: false,
    onModelChange: () => {},
    onEffortChange: () => {},
  }),
  useAgentEngineConfigured: () => ({
    missing: false,
    setupHint: false,
    state: "unknown" as const,
  }),
  fetchAgentEngineConfiguredState: async () => "unavailable" as const,
};
const FragmentBoundary: ComponentType<{ children?: ReactNode }> = ({
  children,
}) => <>{children}</>;
const fallbackBuilderFlow = {
  hasFetchedStatus: false,
  configured: false,
  envManaged: false,
  connecting: false,
  statusResolved: false,
  statusReadSettledCount: 0,
  error: null,
  agentNativeProvisioningEnabled: false,
  accountExists: false,
  start: () => {},
  retry: () => false,
};

type AdapterGroup<K extends keyof ComposerRuntimeAdapters> = NonNullable<
  ComposerRuntimeAdapters[K]
>;

/** What the context always carries: the fallbacks fill these in. */
type ResolvedComposerRuntimeAdapters = ComposerRuntimeAdapters &
  Required<
    Pick<ComposerRuntimeAdapters, "resolvePath" | "translate" | "formatNumber">
  > & {
    agentChat: AdapterGroup<"agentChat"> & // i18n-ignore -- type intersection, not UI text
      Required<
        Pick<
          AdapterGroup<"agentChat">,
          | "sendToAgentChat"
          | "setContextItem"
          | "requestThreadOpen"
          | "formatContextItems"
          | "normalizeReference"
          | "StaleIndexBoundary"
        >
      >;
    voice: AdapterGroup<"voice"> & // i18n-ignore -- type intersection, not UI text
      Required<
        Pick<
          AdapterGroup<"voice">,
          | "useProviderStatus"
          | "getBrowserTabId"
          | "readAppState"
          | "setAppState"
          | "subscribeSidebarState"
          | "applyContextReplacements"
          | "trackEvent"
        >
      >;
  };

const fallbackAdapters: ResolvedComposerRuntimeAdapters = {
  resolvePath: identityPath,
  translate: fallbackTranslate,
  formatNumber: (value, options) =>
    new Intl.NumberFormat("en-US", options).format(value),
  models: fallbackModels,
  agentChat: {
    sendToAgentChat: () => {},
    setContextItem: () => {},
    requestThreadOpen: () => {},
    formatContextItems: () => "",
    normalizeReference: (reference) =>
      reference &&
      typeof reference === "object" &&
      typeof (reference as AgentComposerReference).label === "string" &&
      typeof (reference as AgentComposerReference).refType === "string"
        ? (reference as AgentComposerReference)
        : null,
    StaleIndexBoundary: FragmentBoundary,
  },
  builder: {
    useConnectFlow: () => fallbackBuilderFlow,
    creditsOffered: () => true,
    tryDelegateBuildRequest: () => false,
    isTrustedFrameMessage: () => false,
    isTrustedBuilderMessage: () => false,
  },
  resources: {
    useOrg: () => ({ data: null }),
    isMcpIntegrationAvailable: () => false,
    useCreateMcpServer: () => ({ mutateAsync: async () => undefined }),
  },
  voice: {
    useProviderStatus: () => ({ status: null, refresh: () => {} }),
    getBrowserTabId: () => "",
    readAppState: () => undefined,
    setAppState: () => {},
    subscribeSidebarState: () => () => {},
    applyContextReplacements: applyVoiceContextReplacements,
    trackEvent: () => {},
  },
};

const ComposerRuntimeAdaptersContext =
  createContext<ResolvedComposerRuntimeAdapters>(fallbackAdapters);

export function ComposerRuntimeAdaptersProvider({
  adapters,
  children,
}: {
  adapters: ComposerRuntimeAdapters;
  children: ReactNode;
}) {
  const value = useMemo(
    () => ({
      ...fallbackAdapters,
      ...adapters,
      models: { ...fallbackModels, ...adapters.models },
      agentChat: { ...fallbackAdapters.agentChat, ...adapters.agentChat },
      builder: { ...fallbackAdapters.builder, ...adapters.builder },
      resources: { ...fallbackAdapters.resources, ...adapters.resources },
      voice: { ...fallbackAdapters.voice, ...adapters.voice },
    }),
    [adapters],
  );
  return (
    <ComposerRuntimeAdaptersContext.Provider value={value}>
      {children}
    </ComposerRuntimeAdaptersContext.Provider>
  );
}

export function useComposerRuntimeAdapters() {
  return useContext(ComposerRuntimeAdaptersContext);
}

/** Unset: requests carry no effort and the provider's default applies. */
export const DEFAULT_REASONING_EFFORT: ReasoningEffort = "auto";
export function getReasoningEffortOptionsForModel(
  _model?: string,
): ReasoningEffort[] {
  return ["low", "medium", "high"];
}
export function reasoningEffortLabel(effort: ReasoningEffort): string {
  return effort === "xhigh"
    ? "Extra high"
    : effort[0].toUpperCase() + effort.slice(1);
}
export function resolveReasoningEffortSelection(
  _model: string,
  effort?: ReasoningEffort,
): ReasoningEffort {
  return effort ?? DEFAULT_REASONING_EFFORT;
}

export const AGENT_CHAT_INSERT_REFERENCE_EVENT =
  "agentNative:insert-composer-reference";
export const AGENT_CHAT_INSERT_REFERENCE_MESSAGE_TYPE =
  "agentNative.insertComposerReference";

export function formatPromptContextItems(
  items: readonly AgentChatContextItem[] | undefined,
): string {
  return (
    items
      ?.map((item) => item.context ?? item.title ?? "")
      .filter(Boolean)
      .join("\n\n") ?? ""
  );
}

export function applyVoiceContextReplacements(
  text: string,
  context: VoiceContextPack | undefined,
): string {
  const isAlphaNumeric = (value: string | undefined) =>
    value != null && /[\p{L}\p{N}_]/u.test(value);
  const isSafeBoundary = (
    value: string,
    index: number,
    direction: "before" | "after",
  ) => {
    const char = value[index];
    if (char == null) return true;
    if (isAlphaNumeric(char) || "@/\\:".includes(char)) return false;
    if (".-+".includes(char)) {
      const neighbor =
        direction === "before" ? value[index - 1] : value[index + 1];
      return !isAlphaNumeric(neighbor);
    }
    return true;
  };
  let next = text;
  for (const term of context?.terms ?? []) {
    const source = term.term.trim();
    const replacement = term.replacement?.trim();
    if (!replacement || source.length < 2 || replacement === source) continue;
    const escaped = source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    next = next.replace(new RegExp(escaped, "giu"), (match, offset: number) => {
      const end = offset + match.length;
      return isSafeBoundary(next, offset - 1, "before") &&
        isSafeBoundary(next, end, "after")
        ? replacement
        : match;
    });
  }
  return next;
}
