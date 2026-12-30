import type {
  AgentRequestContext,
  AgentTransport,
  AgentToolCall,
} from "@agent-native/agentkit/protocol";
import type { AgentChatAttachment } from "@agent-native/core";
import type { AgentChatMessage } from "@agent-native/core/client/agent-chat";
import type { AgentChatContextItem } from "@agent-native/core/client/agent-chat";
import type { AgentDynamicSuggestionsOption } from "@agent-native/core/client/agent-chat";
import type {
  ChatThreadScope,
  ChatThreadSnapshot,
} from "@agent-native/core/client/agent-chat";
import type { AgentChatRuntime } from "@agent-native/core/client/agent-chat";
import type { CreateAgentNativeChatRuntimeOptions } from "@agent-native/core/client/agent-chat";
import type { ReasoningEffort } from "@agent-native/core/shared";
import type { ThinkingDisplay } from "@agent-native/core/shared/thinking-display";
import type {
  AgentComposerLayoutVariant,
  AgentSuggestionInput,
  ComposerContextMenuItem,
  ComposerContextSnapshot,
  MentionItem,
  MentionMediaRenderer,
  MentionPopoverOptions,
  Reference,
} from "@agent-native/toolkit/composer";
import type {
  ComposerAgentOption,
  ComposerEnterSubmitMode,
  ComposerImageModelMenu,
} from "@agent-native/toolkit/composer/TiptapComposer";
import type { ExportedMessageRepository } from "@assistant-ui/react";
import type * as React from "react";

import type { AgentUserMessageMentionsRenderInput } from "../../agentkit/react/components.js";
import type { AgentKitWorkedForSummaryRenderProps } from "../../agentkit/react/context.js";
import type { AgentChatDataChartLayout } from "../../agentkit/react/data-chart-layout.js";
import type { AgentMessageContentOrderResolver } from "../../agentkit/react/message-content-order.js";
import type {
  AgentChatTranscriptLayout,
  AgentChatWorkedForRowLayout,
} from "../../agentkit/react/transcript-layout.js";
import type { AssistantChatHistoryConfig } from "./history-types.js";
import type { BuilderSetupCardLayout } from "./run-recovery.js";

export type AgentRequestMode = "act" | "plan";
type AgentActionScope = NonNullable<AgentChatMessage["actionScope"]>;
export type AgentRecoveryAction = "continue" | "retry";

export type AgentChatSurfaceKind = "app" | "dev-frame" | "desktop";

export type AssistantChatSnapshotSaveSource =
  | "transport"
  | "metadata"
  | "host-fallback";

export interface AssistantChatSendOptions {
  trackInRunsTray?: boolean;
  requestMode?: AgentRequestMode;
  attachments?: AgentChatAttachment[];
  references?: AgentChatMessage["references"];
  /** Correlates with `AGENT_CHAT_SUBMIT_RESULT_EVENT` — see agent-chat.ts. */
  submitMessageId?: string;
  /** Drop a queued submit instead of handing it to chat after this time. */
  submissionExpiresAt?: number;
  /** See `AgentChatMessage.usageLabel`. */
  usageLabel?: string;
  actionScope?: AgentActionScope;
  /** See `AgentChatMessage.approvedToolCalls`. */
  approvedToolCalls?: string[];
  /** Send as a protocol continuation that stays out of visible history. */
  hideUserMessage?: boolean;
  /** The app surface this send came from, reported with the turn's analytics. */
  surface?: string;
}

export type AssistantChatSubmitResult =
  | { status: "submitted" }
  | {
      status: "rejected";
      reason:
        | "engine-not-configured"
        | "submission-unavailable"
        | "submission-expired";
    };

export interface AssistantChatHandle {
  /** Programmatically submit a message and learn whether the chat accepted it. */
  sendMessage(
    text: string,
    images?: string[],
    options?: AssistantChatSendOptions,
  ): Promise<AssistantChatSubmitResult>;
  /** Implement the latest plan when the plan-mode callout is available. */
  implementPlan(): boolean;
  /** Programmatically prefill the composer without submitting. */
  prefillMessage(text: string): void;
  /**
   * Add or replace keyed context for the next composer submission.
   * Focuses the composer by default; pass `{ focus: false }` for passive
   * context mirroring (e.g. canvas selection) that must not steal focus.
   */
  setComposerContextItem(
    item: AgentChatContextItem,
    options?: { focus?: boolean; threadScoped?: boolean },
  ): void | Promise<AgentChatContextItem | void>;
  /** Whether the composer can hold this item alongside the context it already has. */
  canStageComposerContextItem(item: AgentChatContextItem): boolean;
  /** Remove a keyed context item from the composer. */
  removeComposerContextItem(
    key: string,
    options?: { threadScoped?: boolean; stagingId?: string },
  ): void | Promise<void>;
  /** Clear all staged context items from the composer. */
  clearComposerContextItems(): void;
  /** Programmatically send a recovery prompt without replacing the original request. */
  sendRecoveryMessage(
    text: string,
    recoveryAction: AgentRecoveryAction,
    images?: string[],
  ): Promise<AssistantChatSubmitResult>;
  /** Queue a message to send after the current run finishes */
  queueMessage(
    text: string,
    images?: string[],
  ): Promise<AssistantChatSubmitResult>;
  /** Whether the chat is currently running */
  isRunning(): boolean;
  /**
   * Whether the current run has a tool call or sub-agent (A2A) call that
   * hasn't returned a result yet. Mirrors the server's in-flight-work
   * tracking client-side so callers (e.g. `RunStuckBanner`) can tell a
   * genuinely stalled run apart from one still waiting on a long-running
   * tool/A2A call before treating "no progress" as safe to abort.
   */
  hasInFlightWork(): boolean;
  /** Focus the composer input */
  focusComposer(): void;
  /** Export the currently visible client-side thread for operations like fork. */
  exportThreadSnapshot(): ChatThreadSnapshot | null;
}

export type AssistantChatThreadFooterSlot =
  | React.ReactNode
  | ((context: {
      threadId: string | null;
      tabId: string | null;
    }) => React.ReactNode);

/** Key of the composer item that names the resource a scoped chat is open on. */
export const AGENT_RESOURCE_CONTEXT_KEY = "agent-current-resource-context";

export type AssistantChatSuggestionVisibility =
  | "always"
  | "after-agent-response";

export interface AssistantChatComposerContext {
  menuItems: ComposerContextMenuItem[];
  contextItems: ComposerContextSnapshot;
  onRemoveContextItem: (key: string) => void;
  onRetryContextItem?: (key: string) => void;
  onInspectContextItem?: (key: string) => void;
  /**
   * Claims a paste as app context before the composer handles it. Return true
   * when the paste was taken, so nothing is inserted or attached.
   */
  onPasteContext?: (clipboard: DataTransfer) => boolean;
  dialogs?: React.ReactNode;
  /** Revalidate only the captured app-owned items before dispatch. */
  prepareSubmission: (
    snapshot: ComposerContextSnapshot,
  ) => Promise<ComposerContextSnapshot>;
  /** Receive the exact prepared snapshot after dispatch accepts it. */
  submissionAccepted: (snapshot: ComposerContextSnapshot) => void;
}

export interface AssistantChatComposerContextProviderProps {
  threadId: string;
  tabId?: string;
  isActive: boolean;
  children: (context: AssistantChatComposerContext) => React.ReactNode;
}

export function shouldShowAssistantChatSuggestions(
  visibility: AssistantChatSuggestionVisibility,
  hasAssistantMessage: boolean,
): boolean {
  return visibility === "always" || hasAssistantMessage;
}

export interface AssistantChatAdapterContext {
  apiUrl: string;
  streamingUrl?: string;
  tabId?: string;
  threadId?: string;
  modelRef: { current: string | undefined };
  engineRef: { current: string | undefined };
  effortRef: { current: ReasoningEffort | undefined };
  harnessRef?: { current: string | undefined };
  hostedHarnessRef?: { current: boolean };
  browserTabId?: string;
  scopeRef: { current: ChatThreadScope | null | undefined };
  surface: AgentChatSurfaceKind;
}

export interface AssistantChatProps {
  /** API endpoint URL. Default: "/_agent-native/agent-chat" */
  apiUrl?: string | undefined;
  /** Optional Nitro response-streaming endpoint, usually supplied by VITE_AGENT_NATIVE_AGENT_CHAT_STREAM_URL. */
  streamingUrl?: string;
  /** Stable tab identifier passed to the adapter for event correlation */
  tabId?: string;
  /** Stable browser tab id used for tab-scoped app-state context. */
  browserTabId?: string;
  /** Thread ID for SQL-backed persistence. When set, messages are loaded from and saved to the server. */
  threadId?: string;
  /** Resource scope to include with chat requests for server-side context. */
  contextScope?: ChatThreadScope | null;
  /** Optional host-owned resource history used for chat-side reverts. */
  chatHistory?: AssistantChatHistoryConfig<any, any, any>;
  /** Restrict server-side thread restores to the supplied app scope. */
  isolateHistoryByScope?: boolean;
  /** Namespace used to hide ambient composer context from other host surfaces. */
  contextNamespace?: string;
  /**
   * Composer context item keys this surface owns but does not render as chips.
   * Hidden items stay in the submitted prompt with the same readiness, staging,
   * namespace, and size validation as visible context. User context and
   * attachments are never hidden unless the host names their key here.
   * Default: undefined (render and submit every registered item).
   */
  hiddenComposerContextItemKeys?: readonly string[];
  /** Whether this chat owns the active visible composer context snapshot. */
  isActiveComposer?: boolean;
  /**
   * Identifies which surface hosts this chat. Defaults to "app", which keeps
   * dev filesystem/bash code-editing tools out of in-product sidebars.
   */
  agentChatSurface?: AgentChatSurfaceKind | undefined;
  /** Whether the desktop host is currently showing its unauthenticated identity gate. */
  desktopIdentityUnauthenticated?: boolean | undefined;
  /** Whether the desktop host has just established its authenticated identity session. */
  desktopIdentityAuthenticated?: boolean | undefined;
  /** Route completed first-party open_app calls through the host app pane. */
  suppressInlineOpenApp?: boolean | undefined;
  /** Placeholder text for empty state */
  emptyStateText?: string | undefined;
  /** Initial empty-thread starters. Completed turns use the runtime's model-authored suggestions. */
  suggestions?: AgentSuggestionInput[] | undefined;
  /** Initial empty-thread suggestion behavior; never disables or replaces runtime follow-ups. */
  dynamicSuggestions?: AgentDynamicSuggestionsOption | undefined;
  /** Exclude providers whose connection flow is handled by the host app. */
  mcpSuggestionExcludedIntegrationIds?: readonly string[] | undefined;
  /** Where suggestions appear. Context chips use a next-action bar at the thread base. */
  suggestionPlacement?:
    | "empty-state"
    | "context-chips"
    | "after-composer"
    | "hidden";
  /** When suggestions become visible. Full-page chat can defer them until the agent has replied. */
  suggestionVisibility?: AssistantChatSuggestionVisibility;
  /**
   * How the row of suggestions above the composer lays out: one line that
   * scrolls sideways, or wrapped onto as many lines as it needs. Default:
   * "single-line".
   */
  suggestionLayout?: "wrap" | "single-line";
  /**
   * Called with true once the chat in view shows everything it opens with:
   * its restored messages, whether it can chat, and its first suggestions.
   * False while it still waits on one, so a host can hold one placeholder
   * instead of showing each part as it lands.
   */
  onSettledChange?: (settled: boolean) => void;
  /** Optional content rendered as part of the conversation before persisted messages. */
  threadContentSlot?: AssistantChatThreadFooterSlot;
  /** Optional content rendered at the bottom of the scrollable thread, after messages. */
  threadFooterSlot?: AssistantChatThreadFooterSlot;
  /** Optional content rendered in the empty state, above the suggestion buttons. */
  emptyStateAddon?: React.ReactNode;
  /** Visual size for initial suggestion buttons in the empty state. Defaults to compact. */
  emptyStateSuggestionSize?: "compact" | "comfortable";
  /** Optional initial-starter arrangement; follow-up suggestion controls keep their defaults. */
  emptyStateSuggestionsLayout?: "wrap" | "single-line" | "stacked";
  /** Host-owned decorative content inside an initial starter's existing submit button. */
  renderEmptyStateSuggestion?: (
    suggestion: Exclude<AgentSuggestionInput, string>,
  ) => React.ReactNode;
  /** Optional content rendered in the empty state, below the suggestion
   *  buttons. Unlike `threadFooterSlot` this never survives the first message. */
  emptyStateFooter?: React.ReactNode;
  /** Optional transcript geometry. Omitted values keep the shared defaults. */
  transcriptLayout?: AgentChatTranscriptLayout;
  /** Optional sizing and typography for built-in chat data charts. */
  dataChartLayout?: AgentChatDataChartLayout;
  /** Optional elapsed-work row geometry. Omitted values keep the shared defaults. */
  workedForRowLayout?: AgentChatWorkedForRowLayout;
  /** Optional duration text for the shared completed-work row. */
  formatWorkedForDuration?: (durationMs: number) => string;
  composerDefaultModelLabel?: string | undefined;
  /** Whether to show the header bar. Default: true */
  showHeader?: boolean;
  /** CSS class for the outer container */
  className?: string;
  /** Callback when user clicks "Use CLI" button */
  onSwitchToCli?: () => void;
  /** Callback when message count changes */
  onMessageCountChange?: (count: number) => void;
  /** Return `false` to keep a failed snapshot retryable; other legacy return values count as success. */
  onSaveThread?: (
    threadId: string,
    data: {
      threadData: string;
      title: string;
      preview: string;
      messageCount: number;
      titleSource?: "fallback";
    },
    context?: AgentRequestContext,
    source?: AssistantChatSnapshotSaveSource,
  ) => unknown;
  /** Called after the thread record and its transcript snapshot both save. */
  onThreadSnapshotPersisted?: (threadId: string, messageCount: number) => void;
  /** Callback to generate a title from the first user message, on the model it was sent with */
  onGenerateTitle?: (
    threadId: string,
    message: string,
    selection: { engine?: string; model?: string },
  ) => void;
  /** Optional content rendered just above the composer input */
  composerSlot?: React.ReactNode;
  /** Optional row rendered inside the message box, above its context chips. */
  composerHeaderSlot?: React.ReactNode;
  composerProviderSetupSlot?: React.ReactNode;
  admitComposerMessage?: (input: {
    text: string;
    files: readonly File[];
    references: readonly Reference[];
    model?: string | undefined;
    engine?: string | undefined;
    validateScope: () => void;
  }) => Promise<{ threadId: string }>;
  onComposerAttachmentsChange?: (files: File[]) => void;
  queuedComposerPlaceholder?: string;
  stopButtonLabel?: string;
  workingLabel?: string;
  resolveToolStepLabel?: (tool: AgentToolCall) => string | undefined;
  renderToolStepDetails?: (tool: AgentToolCall) => React.ReactNode;
  /** Optional shared context banner rendered above the composer input. */
  composerContextBannerSlot?: React.ReactNode;
  /** Optional renderer for the shared work-summary disclosure row. */
  workedForSummarySlot?: React.ComponentType<AgentKitWorkedForSummaryRenderProps>;
  /** Optional ordering policy for assistant message text and attached widgets. */
  resolveMessageContentOrder?: AgentMessageContentOrderResolver;
  /** App-owned context controller, mounted separately for each chat thread. */
  composerContextProvider?:
    | React.ComponentType<AssistantChatComposerContextProviderProps>
    | undefined;
  /** Optional home content rendered above the composer on an empty chat. */
  homeIntroSlot?: React.ReactNode;
  /** Optional content rendered below the composer on an empty chat. */
  afterComposerSlot?: React.ReactNode;
  /**
   * Chip skin for the built-in after-composer suggestions. The source renders
   * those cards as 28px filled rows at ~6px radius, stacked one per row, so a
   * host asking for "after-composer" placement passes "filled" to match it.
   * Defaults to "pill" so every existing host keeps the same look.
   */
  afterComposerSuggestionsVariant?: "pill" | "filled";
  /**
   * Called with the active composer's current plain text when it initializes
   * and as it changes.
   * Host apps can use this to render contextual, non-destructive affordances
   * beside the shared composer without replacing the composer stack.
   */
  onComposerTextChange?: ((text: string) => void) | undefined;
  /** Class applied to the shared composer area for host-specific sizing/skin. */
  composerAreaClassName?: string;
  /** Placeholder for the shared composer in its normal idle state. */
  composerPlaceholder?: string | undefined;
  /** Controls the compactness of the provider setup panel attached above the composer. */
  missingApiKeySetupLayout?: BuilderSetupCardLayout;
  /** Hide the provider setup panel when another host surface owns that prompt. */
  showMissingApiKeySetup?: boolean | undefined;
  /** Keep chat-owned recovery cards hidden when the host renders the setup card. */
  setupCardOwner?: "chat" | "host" | undefined;
  /** Visual density for the shared composer shell. */
  composerLayoutVariant?: AgentComposerLayoutVariant;
  /** Enable inline rich-text marks and links in the shared composer. Defaults to false. */
  richTextEnabled?: boolean;
  /** Text inserted between blocks and hard breaks when submitting. Defaults to a newline. */
  textBlockSeparator?: string;
  /** Center the composer on a fresh empty chat instead of pinning it low. */
  centerComposerWhenEmpty?: boolean;
  /** Hide the default empty-state icon/text/suggestions for custom start screens. */
  emptyStateDisplay?: "default" | "hidden";
  /** Optional content rendered inside the composer toolbar after the attach button. */
  composerToolbarSlot?: React.ReactNode;
  /** Optional action rendered beside the voice/send controls. */
  composerExtraActionButton?: React.ReactNode;
  /** Host items for the composer's @ popover, filtered by what the user types. */
  composerMentionItems?: MentionItem[] | undefined;
  /** Keep the built-in @ search (files, agents) beside the host items. Defaults to true. */
  composerIncludeDefaultMentionSearch?: boolean | undefined;
  /** Opt-in @ popover tweaks. Leaving it out keeps the default popover. */
  composerMentionPopoverOptions?: MentionPopoverOptions | undefined;
  /**
   * Draws mention media (popover rows, composer chips, sent messages) for the
   * mention kinds the host owns; return undefined to keep the built-in icon.
   */
  renderMentionMedia?: MentionMediaRenderer | undefined;
  /**
   * "above" takes a sent message's mentions out of its text and shows them as
   * a row of chips above it. Defaults to "inline".
   */
  userMessageMentionPlacement?: "inline" | "above" | undefined;
  /** Replaces the default chip row when mentions are drawn above the text. */
  renderUserMessageMentions?:
    | ((input: AgentUserMessageMentionsRenderInput) => React.ReactNode)
    | undefined;
  /** Allow file input when storage is ready. Defaults to true. */
  composerAttachmentsEnabled?: boolean;
  /** Show app context menu and selection entries; staged context remains available. */
  showContextPicker?: boolean;
  /** Show the framework model picker in the shared composer. Defaults to true. */
  showModelSelector?: boolean | undefined;
  /** How Enter submits in the shared composer; defaults to generic chat behavior. */
  enterSubmitMode?: ComposerEnterSubmitMode;
  /** Disable the composer for capability-gated surfaces while still showing history. */
  composerDisabled?: boolean;
  /** Block sending while keeping the composer editable. */
  composerSubmissionDisabled?: boolean;
  /** The model choice is still loading: Enter is held and sent once it resolves. */
  composerModelSelectionPending?: boolean;
  /** Placeholder to show while the composer is disabled by the host surface. */
  composerDisabledPlaceholder?: string;
  /** When true, skip the restore skeleton (used for freshly created threads with no messages) */
  isNewThread?: boolean;
  /** Replace an active tab when its saved thread no longer exists. */
  onThreadRestoreNotFound?: () => void;
  /** Defer restore until the owning thread list has reconciled the active id. */
  isThreadStateLoading?: boolean;
  /** Called when a slash command (e.g. /clear, /help) is executed */
  onSlashCommand?: (command: string) => void;
  /** Hide `/plan`, so every message from this chat acts. */
  planModeDisabled?: boolean;
  /** Selected model override for this conversation (undefined = use server default) */
  selectedModel?: string;
  /** Default model from server config (shown in picker when no override is set) */
  defaultModel?: string;
  /** Selected engine override for this conversation */
  selectedEngine?: string;
  /** Selected effort override for this conversation */
  selectedEffort?: ReasoningEffort;
  /** Available engine/model list for the model picker */
  availableModels?:
    | Array<{
        engine: string;
        label: string;
        models: string[];
        configured: boolean;
      }>
    | undefined;
  /** Whether the model list is still being resolved. */
  modelListLoading?: boolean | undefined;
  /** Whether the model list failed to load. */
  modelListError?: boolean;
  /** Retry loading a host-managed model list. */
  onRetryModelList?: () => void;
  /** Callback when user picks a model from the picker */
  onModelChange?: (model: string, engine: string) => void;
  /** Callback when user picks an effort from the picker */
  onEffortChange?: (effort: ReasoningEffort) => void;
  /** Local or hosted agent runtimes shown above the model list. */
  availableAgents?: ComposerAgentOption[] | undefined;
  /** Selected agent runtime identifier. */
  selectedAgent?: string | undefined;
  /** Mark the selected runtime as the hosted tools-only harness mode. */
  hostedHarness?: boolean;
  /** Callback when the user picks an agent runtime. */
  onAgentChange?: ((agent: string) => void) | undefined;
  /**
   * Optional secondary model menu (e.g. an image-generation model) shown inside
   * the composer's model picker. Opt-in; chat-only apps omit it.
   */
  imageModelMenu?: ComposerImageModelMenu | undefined;
  /** Callback when user clicks "Fork Chat" in the message actions menu */
  onForkChat?: () => void | boolean | Promise<void | boolean>;
  /** Override Builder/provider connect routing for embedded hosts. */
  onConnectProvider?: (() => void) | undefined;
  /** Route local runtime setup through the host's native bridge. */
  onConnectLocalRuntime?: ((engine: string) => void) | undefined;
  /**
   * Controls the shared composer + menu. Sidebar keeps the full menu by default;
   * hosts without the sidebar provider stack can use upload-only.
   */
  plusMenuMode?: "full" | "upload-only" | "hidden";
  /** Replace the built-in transport with an AgentKit-native BYO transport. */
  createTransport?: (context: AssistantChatAdapterContext) => AgentTransport;
  /** Hide the default guided-question card when another host owns its flow. */
  showGuidedQuestions?: boolean | undefined;
  /**
   * Bring-your-own agent runtime. When supplied, AssistantChat keeps the
   * standard composer/transcript/tool rendering shell but sends turns through
   * this runtime instead of the built-in Agent-Native SSE endpoint.
   */
  runtime?: AgentChatRuntime | undefined;
  /**
   * How much earlier tool work the built-in runtime carries into follow-up
   * messages. When omitted, Core's defaults apply (64 tool calls, 256 KiB in
   * total, 64 KiB per value). Only positive safe integers override defaults.
   * The per-value limit is capped at the total byte budget.
   * Changing a limit value rebuilds the transport;
   * a new object with the same values does not reset the active chat. Hosts
   * that supply `runtime` or `createTransport` configure this themselves.
   */
  historyLimits?: CreateAgentNativeChatRuntimeOptions["historyLimits"];
  /**
   * Explicitly recreate an injected adapter or runtime when its identity
   * changes. Omit for the production sidebar so parent rerenders do not reset
   * active chats.
   */
  adapterReloadKey?: unknown;
  /**
   * Advanced host override for thread replay. Defaults to SQL thread fetch when
   * `threadId` is set, or sessionStorage for legacy tab chats.
   */
  loadHistoryRepository?: () => Promise<ExportedMessageRepository | null>;
  /** Re-run `loadHistoryRepository` when the host's external transcript changes. */
  historyReloadKey?: string | number | null;
  /** Smooth the last assistant message while an external transcript is updating. */
  externalStreaming?: boolean;
  /** Keep stopped-response actions visible for an embedded host's stop action. */
  externalUserStopped?: boolean;
  /** Notify an embedded host when the shared composer stop control is used. */
  onStop?: () => void | Promise<unknown>;
  /**
   * Optional host hooks for the inline `needsApproval` affordance beyond the
   * built-in Approve and action-type policy. Code sessions pass their
   * exact-command callback through for the standalone banner, but suppress the
   * shared action-type menu (see CodeAgentsApp).
   */
  approvalActions?: {
    onDeny?: (approvalKey: string) => void;
    onAlwaysAllow?: (
      approvalKey: string,
      toolName: string,
    ) => void | Promise<void>;
    alwaysAllowScope?: "action" | "exact-command";
  };
  /**
   * Pin how much model reasoning this chat shows: "expanded" opens the live
   * cell, "collapsed" keeps it one click away, "hidden" renders none. Omit to
   * let the reader's own preference apply, which is what surfaces the in-chat
   * control — a pinned mode hides it rather than leaving a dead menu item.
   */
  thinkingDisplay?: ThinkingDisplay | undefined;
}
