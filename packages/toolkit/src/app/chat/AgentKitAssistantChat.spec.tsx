// @vitest-environment happy-dom

// The shared node_modules link can resolve AgentKit from another worktree.
// Exercise this checkout's controller when testing the chat bridge.
vi.mock("./ConnectToYourAgent.js", () => ({
  ConnectToYourAgentPill: () => null,
}));

vi.mock(
  "@agent-native/agentkit/client",
  () => import("../../../../agentkit/src/client/index.js"),
);

import {
  AgentKitClient,
  AgentKitUploadError,
} from "@agent-native/agentkit/client";
import {
  AGENT_NATIVE_SUBMISSION_EXPIRES_AT_METADATA_KEY,
  MAX_AGENT_REQUEST_ATTACHMENT_DATA_CHARS,
} from "@agent-native/agentkit/protocol";
import type {
  AgentEvent,
  AgentInteraction,
  AgentToolCall,
  FilePart,
  AgentMessage,
  AgentTransport,
} from "@agent-native/agentkit/protocol";
import { subscribeAgentChatComposerSubmit } from "@agent-native/core/client/agent-chat";
import { compareAndSetClientAppState } from "@agent-native/core/client/application-state";
import { AgentSelectToggle } from "@agent-native/toolkit/app/agent-select";
import React, { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { toast } from "sonner";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import { AgentSuggestionBar } from "../../composer/AgentSuggestionBar.js";
import type { Reference } from "../../composer/types.js";
import {
  AgentCollaborationFeed,
  AgentInteractionItem,
} from "../agentkit/react/components.js";
import { AgentKitProvider } from "../agentkit/react/context.js";
import { agentKitPendingSubmissions } from "../agentkit/react/pending-submissions.js";
import {
  clearToolRenderersForTests,
  registerToolRenderer,
} from "./chat/tool-render-registry.js";

function largePngBytes(
  width = 2560,
  height = 1440,
  byteLength = 6_000_000,
): Uint8Array {
  const bytes = new Uint8Array(byteLength);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

const chatMocks = vi.hoisted(() => ({
  history: undefined as any,
  session: {
    authUserId: "user-1",
    email: "first@example.test",
    orgId: "workspace-1",
  },
  appState: new Map<string, unknown>(),
  composerDrafts: new Map<string, string>(),
  threadId: "thread-1",
  contextItems: [] as any[],
  renderEmptyState: false,
  pendingFiles: [] as File[],
  pendingReferences: [] as any[],
  pendingSubmissions: undefined as any,
  readThread: () => chatMocks.thread,
  thread: {
    thread: null,
    messages: [] as any[],
    events: [] as any[],
    activeRunIds: [] as string[],
    runs: {} as Record<string, any>,
    approvals: {} as Record<string, any>,
    connectionRequests: {} as Record<string, any>,
    suggestions: [] as any[],
    tools: {} as Record<string, unknown>,
    activities: {} as Record<string, unknown>,
    queuedMessages: [] as any[],
  },
  history: null as any,
  rootProps: null as any,
  chatProps: null as any,
  chatPropsLog: null as any[] | null,
  composerProps: null as any,
  resumeProps: null as any,
  stuckBannerProps: null as any,
  failureProps: null as any,
  failurePropsHistory: [] as unknown[],
  loopLimitProps: null as any,
  planCalloutProps: null as any,
  useRealPlanCallout: false,
  failureError: { code: "test-error", message: "Run failed" } as any,
  failureCopies: 1,
  failureRunIds: ["run-1"] as string[],
  connectionError: null as any,
  setupCardProps: null as any,
  setupCardPropsHistory: [] as unknown[],
  providerGateProps: null as any,
  suggestionBarProps: null as any,
  dynamicSuggestionOptions: null as any,
  approvalRequest: null as any,
  approvalCardProps: null as any,
  reasoningProps: null as any,
  thinkingDisplay: null as any,
  requestComposerFocus: vi.fn(),
  persistThreadSnapshot: vi.fn(async () => undefined),
  readiness: { canChat: true, missing: false, state: "configured" },
  readinessOptions: null as unknown,
  rememberSetupRefusal: vi.fn(),
  readinessSession: 7,
  fetchProviderState: vi.fn(async () => chatMocks.readiness.state),
  fileUploadStatus: {
    data: { configured: true },
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  } as any,
  fileStoragePopoverProps: null as any,
  guidedFlowProps: null as any,
  guidedOptions: null as any,
  guidedQuestions: [] as any[],
  runtimeOptions: null as any,
  inBuilder: false,
  hostChat: null as "desktop" | null,
  useRealRoot: false,
  renderRealToolCalls: false,
  realComposerController: null as AgentKitClient | null,
  useRealChat: false,
  routeControllerPersistenceThroughTransport: false,
  omitSnapshotPersistenceResult: false,
  snapshotPersistenceUnavailable: false,
  omitSuggestionsSlot: false,
  dynamicSuggestionsLoading: false,
  runtime: { kind: "runtime" },
  transport: {
    kind: "transport",
    persistThreadSnapshot: vi.fn(async () => undefined),
  },
  transportOptions: null as any,
  renderMarkdownToClipboardHtml: vi.fn(),
  writeClipboardText: vi.fn(),
  callAction: vi.fn(),
  control: {
    canContinueRun: false,
    continueRun: vi.fn(async (_runId: string) => undefined),
    sendMessage: vi.fn(async () => undefined),
    queueMessage: vi.fn(async () => undefined),
    resolveConnectionRequest: vi.fn(async () => undefined),
    resolveApproval: vi.fn(async () => undefined),
    fork: vi.fn(async () => ({ id: "thread-forked" })),
    cancel: vi.fn(async () => undefined),
    uploadFiles: vi.fn(async () => []),
    reserveQueuedMessage: undefined as
      | ((text: string) => { id: string })
      | undefined,
    cancelQueuedMessageReservation: undefined as
      | ((messageId: string) => void)
      | undefined,
  },
  createRuntime: vi.fn((options: unknown) => {
    chatMocks.runtimeOptions = options;
    return chatMocks.runtime;
  }),
  createTransport: vi.fn((options: unknown) => {
    chatMocks.transportOptions = options;
    return chatMocks.transport;
  }),
}));

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../agentkit/react/index.js", async () => {
  const React = await import("react");
  const {
    AgentInteractionItem,
    AgentKitChat,
    AgentKitComposer,
    AgentKitEmptyState,
    AgentKitTranscriptSkeleton,
    AgentMessageView,
    useAgentKitInWorkStep,
  } = await import("../agentkit/react/components.js");
  const {
    useAgentKit,
    useAgentKitBeginPendingSubmission,
    useAgentKitControl,
    useAgentKitPendingSubmissions,
    useAgentKitSubmissionHoldsTurn,
    useAgentKitSubmissionStarting,
    useAgentThread,
    useAgentThreadSelector,
  } = await import("../agentkit/react/context.js");
  const { AgentKitPendingSubmissionStore, visiblePendingSubmissions } =
    await import("../agentkit/react/pending-submissions.js");
  const { useAgentKitStopButton } =
    await import("../agentkit/react/stop-button.js");
  const { useThinkingDisplay } = await import("./thinking-display.js");
  const pendingStore = () =>
    (chatMocks.pendingSubmissions ??= new AgentKitPendingSubmissionStore());
  // Mirrors the real hook against the mocked thread.
  const useMockPendingSubmissions = (threadId: string) => {
    const store = pendingStore();
    const pending = React.useSyncExternalStore(
      store.subscribe,
      () => store.messages(threadId),
      () => store.messages(threadId),
    );
    return visiblePendingSubmissions(pending, chatMocks.readThread());
  };
  // The real AgentKitChat renders pending copies at the end of the transcript.
  const MockPendingMessages = () =>
    useMockPendingSubmissions(chatMocks.threadId).map((value: any) =>
      React.createElement(mockedModule.AgentMessageView, {
        key: value.id,
        value,
      }),
    );
  const mockedModule: any = {
    AgentKitEmptyState,
    AgentKitChat: (props: any) => {
      chatMocks.chatProps = props;
      chatMocks.chatPropsLog?.push(props);
      chatMocks.thinkingDisplay = useThinkingDisplay();
      if (chatMocks.useRealChat)
        return React.createElement(AgentKitChat, props);
      const slots = chatMocks.rootProps?.slots;
      const Composer = slots?.composer;
      const EmptyState = slots?.emptyState;
      const Transcript = slots?.transcript;
      const Failure = slots?.runFailure;
      const ConnectionError = slots?.connectionError;
      const Approval = slots?.approval;
      const MessageSupplement = slots?.messageSupplement;
      return React.createElement(
        React.Fragment,
        null,
        Composer
          ? React.createElement(Composer, { threadId: chatMocks.threadId })
          : null,
        EmptyState && chatMocks.renderEmptyState
          ? React.createElement(EmptyState, { threadId: chatMocks.threadId })
          : null,
        Transcript
          ? React.createElement(
              "div",
              { className: "agentkit-transcript-content" },
              React.createElement(Transcript, {
                threadId: chatMocks.threadId,
                children: React.createElement(
                  React.Fragment,
                  null,
                  React.createElement("div", {
                    "data-testid": "first-transcript-message",
                  }),
                  React.createElement(MockPendingMessages),
                ),
              }),
            )
          : null,
        Failure
          ? Array.from({ length: chatMocks.failureCopies }, (_, copy) =>
              React.createElement(Failure, {
                key: copy,
                error: chatMocks.failureError,
                runId: chatMocks.failureRunIds[copy] ?? "run-1",
                threadId: chatMocks.threadId,
              }),
            )
          : null,
        ConnectionError && chatMocks.connectionError
          ? React.createElement(ConnectionError, {
              error: chatMocks.connectionError,
              threadId: chatMocks.threadId,
              recover: vi.fn(),
              recovering: false,
              recoveryError: null,
            })
          : null,
        Approval && chatMocks.approvalRequest
          ? React.createElement(Approval, {
              value: chatMocks.approvalRequest,
              runId: "run-1",
              threadId: chatMocks.threadId,
            })
          : null,
        MessageSupplement
          ? chatMocks.thread.messages.map((value: any) =>
              React.createElement(MessageSupplement, {
                key: value.id,
                value,
                threadId: chatMocks.threadId,
              }),
            )
          : null,
      );
    },
    AgentKitComposer: (props: any) => {
      chatMocks.composerProps = props;
      React.useLayoutEffect(() => {
        if (chatMocks.realComposerController || !props.composerRef) return;
        props.composerRef.current = {
          submitWithText: async (text: string) => {
            if (props.onBeforeSubmit && !(await props.onBeforeSubmit()))
              return false;
            await props.onSubmit(
              text,
              chatMocks.pendingFiles,
              chatMocks.pendingReferences,
              {
                intent: "immediate",
                contextItems: props.contextItems,
              },
            );
            chatMocks.pendingFiles = [];
            chatMocks.pendingReferences = [];
            return true;
          },
        };
        return () => {
          props.composerRef.current = null;
        };
      });
      if (chatMocks.realComposerController) {
        return React.createElement(AgentKitComposer, props);
      }
      return React.createElement(
        "div",
        {
          "data-testid": "agentkit-composer",
        },
        props.extraActionButton,
      );
    },
    useAgentKitSubmissionHoldsTurn: (threadId?: string) =>
      chatMocks.useRealChat ? useAgentKitSubmissionHoldsTurn(threadId) : false,
    useAgentKitSubmissionStarting: (threadId?: string, requestId?: string) =>
      chatMocks.useRealChat
        ? useAgentKitSubmissionStarting(threadId, requestId)
        : false,
    // Mirrors the hook's contract against the mocked thread and control.
    useAgentKitStopButton: (options: any) => {
      if (chatMocks.useRealChat) return useAgentKitStopButton(options);
      const runIds: string[] = chatMocks.readThread().activeRunIds ?? [];
      if (runIds.length === 0) return undefined;
      return React.createElement("button", {
        type: "button",
        "aria-label": options.label,
        "data-agent-composer-slot": "stop-button",
        onClick: () =>
          void (async () => {
            if (
              options.beforeCancel &&
              (await options.beforeCancel()) === false
            )
              return;
            await Promise.all(
              runIds.map((runId) => chatMocks.control.cancel(runId)),
            );
          })().catch((error: unknown) =>
            options.onError(
              error instanceof Error ? error : new Error(String(error)),
            ),
          ),
      });
    },
    AgentApprovalPrompt: () => null,
    useAgentKitInWorkStep,
    AgentInteractionItem,
    AgentKitTranscriptSkeleton,
    AgentMessageView: ({ value }: any) => {
      if (chatMocks.useRealChat)
        return React.createElement(AgentMessageView, {
          value,
          threadId: chatMocks.threadId,
        });
      const text = (value?.parts ?? [])
        .filter((part: any) => part.type === "text")
        .map((part: any) => part.text)
        .join("\n");
      const files = (value?.parts ?? []).filter(
        (part: any) => part.type === "file",
      );
      return React.createElement(
        "div",
        {
          "data-testid": "agent-message",
          "data-parts": (value?.parts ?? [])
            .map((part: any) => part.type)
            .join(","),
          "data-files": files
            .map(
              (part: any) =>
                `${part.name}|${part.mediaType ?? ""}|${part.url ?? ""}`,
            )
            .join(","),
        },
        text,
      );
    },
    useAgentKit: () =>
      chatMocks.useRealChat
        ? useAgentKit()
        : {
            threadId: chatMocks.threadId,
            requestComposerFocus: chatMocks.requestComposerFocus,
            slots: chatMocks.rootProps?.slots ?? {},
            controller: {
              getSnapshot: () => ({
                connection: "connected",
                error: undefined,
              }),
              getThread: () => chatMocks.readThread(),
              persistThreadSnapshot: (
                threadId: string,
                messages?: AgentMessage[],
              ) => {
                const persist =
                  chatMocks.routeControllerPersistenceThroughTransport
                    ? chatMocks.rootProps?.transport?.persistThreadSnapshot
                    : undefined;
                if (typeof persist === "function") {
                  return persist({
                    threadId,
                    snapshot: {
                      messages: messages ?? [],
                      events: [],
                      runs: [],
                    },
                  });
                }
                return chatMocks.persistThreadSnapshot(threadId, messages);
              },
              ...(!chatMocks.omitSnapshotPersistenceResult && {
                persistThreadSnapshotWithResult: async (
                  threadId: string,
                  messages?: AgentMessage[],
                  context?: { signal?: AbortSignal },
                ) => {
                  if (chatMocks.snapshotPersistenceUnavailable)
                    return undefined;
                  try {
                    const persist =
                      chatMocks.routeControllerPersistenceThroughTransport
                        ? chatMocks.rootProps?.transport?.persistThreadSnapshot
                        : undefined;
                    if (typeof persist === "function") {
                      await persist(
                        {
                          threadId,
                          snapshot: {
                            messages: messages ?? [],
                            events: [],
                            runs: [],
                          },
                        },
                        context,
                      );
                    } else {
                      await chatMocks.persistThreadSnapshot(threadId, messages);
                    }
                    return true;
                  } catch {
                    return false;
                  }
                },
              }),
              assertAiSetupReady: async () => {
                const state = await chatMocks.fetchProviderState();
                if (state === "configured") return;
                throw Object.assign(
                  new Error("AI setup is required before sending."),
                  {
                    code: "AGENT_CHAT_AI_SETUP_REQUIRED",
                    state,
                  },
                );
              },
            },
          },
    useAgentKitControl: () =>
      chatMocks.useRealChat ? useAgentKitControl() : chatMocks.control,
    useAgentKitBeginPendingSubmission: () =>
      chatMocks.useRealChat
        ? useAgentKitBeginPendingSubmission()
        : (threadId: string, draft: any, options?: any) =>
            pendingStore().begin(threadId, draft, options),
    useAgentKitPendingSubmissions: (threadId?: string) =>
      chatMocks.useRealChat
        ? useAgentKitPendingSubmissions(threadId)
        : useMockPendingSubmissions(threadId ?? chatMocks.threadId),
    useAgentThread: () =>
      chatMocks.useRealChat ? useAgentThread() : chatMocks.readThread(),
    useAgentThreadSelector: (
      select: (thread: any) => unknown,
      isEqual?: (previous: unknown, next: unknown) => boolean,
      threadId?: string,
    ) =>
      chatMocks.useRealChat
        ? useAgentThreadSelector(select, isEqual, threadId)
        : select(chatMocks.readThread()),
  };
  return mockedModule;
});

vi.mock("../agentkit/react/root.js", async () => {
  const React = await import("react");
  const { AgentKitProvider } = await import("../agentkit/react/context.js");
  const actual = await import("../agentkit/react/root.js");
  return {
    AgentKitRoot: (props: any) => {
      chatMocks.rootProps = props;
      if (chatMocks.useRealRoot) {
        return React.createElement(actual.AgentKitRoot, {
          ...props,
          ...(chatMocks.realComposerController
            ? {
                controller: chatMocks.realComposerController,
                transport: undefined,
                endpoint: undefined,
              }
            : {}),
        });
      }
      if (chatMocks.realComposerController) {
        return React.createElement(AgentKitProvider, {
          ...props,
          controller: chatMocks.realComposerController,
          slots: chatMocks.omitSuggestionsSlot
            ? { ...props.slots, suggestions: undefined }
            : props.slots,
        });
      }
      return chatMocks.useRealRoot
        ? React.createElement(actual.AgentKitRoot, props)
        : props.children;
    },
  };
});

vi.mock("@agent-native/toolkit/composer", async () => {
  const contextItems = await import("../../composer/context-items.js");
  const promptAttachments =
    await import("../../composer/prompt-attachments.js");
  return {
    AGENT_PROMPT_MAX_INLINE_IMAGE_BYTES:
      promptAttachments.AGENT_PROMPT_MAX_INLINE_IMAGE_BYTES,
    readAgentPromptAttachment: promptAttachments.readAgentPromptAttachment,
    snapshotComposerContextItems: contextItems.snapshotComposerContextItems,
    composerContextFits: contextItems.composerContextFits,
    AgentSuggestionBar: (props: any) => {
      chatMocks.suggestionBarProps = props;
      if (chatMocks.realComposerController) {
        return React.createElement(AgentSuggestionBar, props);
      }
      return React.createElement(
        "div",
        {
          "data-testid": "agentkit-suggestion-bar",
          className: (props as { className?: string }).className,
        },
        props.suggestions.map((suggestion: any) =>
          React.createElement(
            "button",
            {
              key: suggestion.id,
              disabled: suggestion.disabled,
              onClick: () => props.onSelect(suggestion),
            },
            suggestion.label,
          ),
        ),
      );
    },
    agentSuggestionPrompt: (suggestion: any) =>
      typeof suggestion === "string" ? suggestion : suggestion.prompt,
  };
});

vi.mock("@agent-native/toolkit/agentkit", async (importOriginal) => {
  const { PromptComposer } = await import("../../composer/PromptComposer.js");
  return {
    ...(await importOriginal<
      typeof import("@agent-native/toolkit/agentkit")
    >()),
    PromptComposer: (props: React.ComponentProps<typeof PromptComposer>) =>
      chatMocks.useRealChat || chatMocks.realComposerController
        ? React.createElement(PromptComposer, props)
        : null,
  };
});

vi.mock("@tabler/icons-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tabler/icons-react")>()),
  ...Object.fromEntries(
    [
      "IconAlertTriangle",
      "IconCheck",
      "IconChevronDown",
      "IconLoader2",
      "IconMessage",
      "IconPlayerStopFilled",
      "IconQuote",
      "IconRefresh",
      "IconShieldCheck",
      "IconX",
    ].map((name) => [name, () => null]),
  ),
}));

vi.mock("./agentkit-chat/history.js", async () => {
  const React = await import("react");
  return {
    AgentKitDevCheckpointProvider: ({ children }: any) =>
      React.createElement(React.Fragment, null, children),
    AgentKitDevCheckpointRestore: () => null,
    useOptionalAgentKitHistory: () => chatMocks.history,
  };
});

vi.mock("./agentkit-chat/index.js", async () => {
  const React = await import("react");
  const { ComposerRuntimeAdaptersProvider } =
    await import("../../composer/runtime-adapters.js");
  return {
    CoreComposerRuntimeProvider: ({ children }: any) =>
      React.createElement(
        ComposerRuntimeAdaptersProvider,
        {
          adapters: {
            models: {
              useChatModels: () => ({
                selectedModel: "auto",
                selectedEngine: "openai",
                selectedEffort: "medium",
                availableModels: [],
                isLoading: false,
                onModelChange: () => {},
                onEffortChange: () => {},
              }),
              useAgentEngineConfigured: () => chatMocks.readiness,
              fetchAgentEngineConfiguredState: async () =>
                chatMocks.fetchProviderState(),
            },
          },
        },
        children,
      ),
    createAgentNativeAgentKitTransport: chatMocks.createTransport,
    findMcpConnectionSuggestionIntegration: () => null,
    GuidedQuestionProviderGate: (props: any) => {
      chatMocks.providerGateProps = props;
      return React.createElement(
        "div",
        { "data-testid": "provider-status-gate" },
        React.createElement(
          "span",
          null,
          props.modelListUnavailable
            ? "agentChat.setup.modelListUnavailable"
            : "agentChat.setup.providerStatusUnavailable",
        ),
        React.createElement(
          "button",
          { type: "button", onClick: props.onRetry },
          "Retry",
        ),
      );
    },
    GuidedQuestionCard: (props: unknown) => {
      chatMocks.guidedFlowProps = props;
      return null;
    },
    McpAgentKitConnectionRequestCard: () => null,
    McpAgentKitConnectionResume: (props: unknown) => {
      chatMocks.resumeProps = props;
      return null;
    },
    McpConnectionSuggestion: () => null,
    AgentKitHistoryBeginningRevert: () =>
      React.createElement("div", {
        "data-testid": "history-beginning-revert",
      }),
    AgentKitHistoryMessageSupplement: () => null,
    AgentKitHistoryProvider: ({ children }: any) =>
      React.createElement(React.Fragment, null, children),
    useGuidedQuestionFlow: (options: unknown) => {
      chatMocks.guidedOptions = options;
      return { questions: chatMocks.guidedQuestions };
    },
    useRefetchGuidedQuestionsWhenAsked: () => undefined,
  };
});

vi.mock("./agentkit-chat/parity-renderers.js", () => ({
  AgentKitFilesChangedSummary: () => null,
  AgentKitMarkdownText: () => null,
}));

vi.mock("@agent-native/core/client/application-state", () => ({
  runBeforeAgentTurnGates: vi.fn(async () => true),
  hasBeforeAgentTurnGates: () => false,
  subscribeBeforeAgentTurnGates: () => () => {},
  compareAndSetClientAppState: vi.fn(
    async (key: string, expected: unknown, next: unknown) => {
      const current = chatMocks.appState.get(key) ?? null;
      if (JSON.stringify(current) !== JSON.stringify(expected)) return false;
      if (next === null) chatMocks.appState.delete(key);
      else chatMocks.appState.set(key, next);
      return true;
    },
  ),
  deleteClientAppState: vi.fn(async (key: string) => {
    chatMocks.appState.delete(key);
  }),
  isClientAppStateMutationPending: vi.fn(() => false),
  readClientAppState: vi.fn(
    async (key: string) => chatMocks.appState.get(key) ?? null,
  ),
  writeClientAppState: vi.fn(async (key: string, value: unknown) => {
    chatMocks.appState.set(key, value);
    return value;
  }),
}));

vi.mock("@agent-native/core/client/host", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/client/host")>();
  return { ...actual, isInBuilderFrame: () => chatMocks.inBuilder };
});

vi.mock("@agent-native/core/client/host-chat", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@agent-native/core/client/host-chat")
    >();
  return { ...actual, useHostChat: () => chatMocks.hostChat };
});

vi.mock("@agent-native/core/client/agent-chat", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@agent-native/core/client/agent-chat")
    >();
  return {
    ...actual,
    getAgentEngineReadinessAnswerRevision: () =>
      chatMocks.readiness.answerRevision ?? 0,
    getAgentEngineReadinessSession: () => chatMocks.readinessSession,
    rememberAgentEngineSetupRefusal: chatMocks.rememberSetupRefusal,
    readAssistantChatComposerDraft: (key: string) =>
      chatMocks.composerDrafts.get(key) ?? null,
    writeAssistantChatComposerDraft: vi.fn((key: string, text: string) => {
      chatMocks.composerDrafts.set(key, text);
    }),
    createAgentNativeChatRuntime: chatMocks.createRuntime,
    useAgentDynamicSuggestionsResult: (options: unknown) => {
      chatMocks.dynamicSuggestionOptions = options;
      return {
        suggestions: (options as { staticSuggestions?: string[] })
          .staticSuggestions,
        isLoading: chatMocks.dynamicSuggestionsLoading,
      };
    },
    ExternalAgentNudge: () => null,
    useDevMode: () => ({ isDevMode: true }),
    useAgentEngineConfigured: (_enabled: boolean, options?: unknown) => {
      chatMocks.readinessOptions = options;
      return { setupHint: false, ...chatMocks.readiness };
    },
    fetchAgentEngineConfiguredState: chatMocks.fetchProviderState,
    isLocalRuntimeEngine: (engine?: string) =>
      ["codex-cli", "claude-cli", "pi-cli", "opencode-cli"].includes(
        engine ?? "",
      ),
    filterAgentChatContextItems: actual.filterAgentChatContextItems,
    formatAgentChatContextItemsForPrompt:
      actual.formatAgentChatContextItemsForPrompt,
    getAgentChatContextState: () => ({
      items: chatMocks.contextItems,
      updatedAt: 0,
    }),
    publishAgentChatContextItems: vi.fn((items: unknown[]) => {
      chatMocks.contextItems = items;
      return { items, updatedAt: 0 };
    }),
    setAgentChatContextItemAndPersist: async (item: unknown) => {
      const staged = await actual.setAgentChatContextItemAndPersist(
        item as Parameters<typeof actual.setAgentChatContextItemAndPersist>[0],
      );
      chatMocks.contextItems = actual.getAgentChatContextState().items;
      return staged;
    },
    removeAgentChatContextItemAndPersist: async (
      key: string,
      options?: { stagingId?: string },
    ) => {
      await actual.removeAgentChatContextItemAndPersist(key, options);
      chatMocks.contextItems = actual.getAgentChatContextState().items;
    },
    refreshAgentChatContext: vi.fn(async () => undefined),
    subscribeAgentChatContext: vi.fn(() => () => undefined),
  };
});

vi.mock("./chat/run-recovery.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./chat/run-recovery.js")>();
  return {
    ...actual,
    RunErrorRecoveryCard: (
      props: React.ComponentProps<typeof actual.RunErrorRecoveryCard>,
    ) => {
      chatMocks.failureProps = props;
      chatMocks.failurePropsHistory.push(props);
      return React.createElement("div", {
        "data-testid": "run-error-recovery-card",
        "data-run-id": props.info.runId,
        "data-compact": props.compact,
      });
    },
    BuilderSetupCard: (props: unknown) => {
      chatMocks.setupCardProps = props;
      chatMocks.setupCardPropsHistory.push(props);
      return React.createElement("div", {
        "data-testid": "builder-setup-card",
      });
    },
    LoopLimitContinueCard: (props: unknown) => {
      chatMocks.loopLimitProps = props;
      return null;
    },
    PlanModeCallout: (props: { onImplementPlan: () => void }) => {
      chatMocks.planCalloutProps = props;
      return chatMocks.useRealPlanCallout
        ? React.createElement(actual.PlanModeCallout, props)
        : null;
    },
    getRequestModeMetadata: (message: any) => message?.metadata?.requestMode,
  };
});

vi.mock("./FileStorageSetupPopover.js", async () => {
  const React = await import("react");
  return {
    FileStorageSetupPopover: (props: unknown) => {
      chatMocks.fileStoragePopoverProps = props;
      return React.createElement("div", {
        "data-testid": "file-storage-setup-popover",
      });
    },
  };
});

vi.mock("@agent-native/core/client/uploads", () => ({
  useFileUploadStatus: () => chatMocks.fileUploadStatus,
}));

vi.mock("./chat/markdown-renderer.js", () => ({
  renderMarkdownToClipboardHtml: chatMocks.renderMarkdownToClipboardHtml,
}));

vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: chatMocks.writeClipboardText,
}));

vi.mock("@agent-native/core/client/i18n", async () => {
  const { toolkitMessagesForLocale } = await import("../i18n/catalog.js");
  // Like the real hook, a key the catalog lacks resolves to its defaultValue;
  // keys it defines stay as the key so assertions can name them.
  const hasMessage = (path: string) =>
    path
      .split(".")
      .reduce<unknown>(
        (node, part) =>
          node && typeof node === "object"
            ? (node as Record<string, unknown>)[part]
            : undefined,
        toolkitMessagesForLocale("en-US"),
      ) !== undefined;
  return {
    useFormatters: () => ({
      formatNumber: String,
      formatDate: (value: string | Date) =>
        value instanceof Date ? value.toISOString() : value,
    }),
    useT: () => (key: string, options?: Record<string, unknown>) =>
      key === "agentChat.composer.previewAttachment"
        ? `Preview ${String(options?.name ?? "{{name}}")}`
        : key === "agentChat.errorMessages.invalidAttachmentNamed"
          ? `${key}:${String(options?.name ?? "{{name}}")}`
          : typeof options?.defaultValue === "string" && !hasMessage(key)
            ? options.defaultValue
            : key,
  };
});

vi.mock("./RunStuckBanner.js", () => ({
  RunStuckBanner: (props: unknown) => {
    chatMocks.stuckBannerProps = props;
    return null;
  },
}));

vi.mock("../context-xray/ThreadContextRing.js", () => ({
  ThreadContextRing: () => null,
}));

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/client/hooks")>();
  return { ...actual, callAction: chatMocks.callAction, signOut: vi.fn() };
});

vi.mock("@agent-native/core/client/use-session", () => ({
  useSession: () => ({ session: chatMocks.session, status: "authenticated" }),
}));

vi.mock("./chat/tool-call-display.js", async (importOriginal) => {
  const React = await import("react");
  const actual =
    await importOriginal<typeof import("./chat/tool-call-display.js")>();
  return {
    ChatRunningContext: actual.ChatRunningContext,
    SuppressInlineOpenAppContext: actual.SuppressInlineOpenAppContext,
    ToolCallDisplay: (props: any) =>
      chatMocks.renderRealToolCalls
        ? React.createElement(actual.ToolCallDisplay, props)
        : null,
    AgentApprovalCard: (props: any) => {
      chatMocks.approvalCardProps = props;
      return React.createElement(
        "div",
        null,
        React.createElement(
          "button",
          { type: "button", onClick: props.onDeny },
          props.denyLabel,
        ),
        props.onAlwaysAllow
          ? React.createElement(
              "button",
              { type: "button", onClick: props.onAlwaysAllow },
              props.alwaysAllowLabel,
            )
          : null,
      );
    },
    ReasoningCell: (props: any) => {
      chatMocks.reasoningProps = props;
      return React.createElement(
        "div",
        { "data-default-open": String(props.defaultOpen) },
        props.text,
      );
    },
  };
});

vi.mock("./chat/agent-approval-card.js", async () => {
  const React = await import("react");
  return {
    AgentApprovalCard: (props: any) => {
      chatMocks.approvalCardProps = props;
      return React.createElement(
        "div",
        null,
        React.createElement(
          "button",
          { type: "button", onClick: props.onDeny },
          props.denyLabel,
        ),
        props.onAlwaysAllow
          ? React.createElement(
              "button",
              { type: "button", onClick: props.onAlwaysAllow },
              props.alwaysAllowLabel,
            )
          : null,
      );
    },
  };
});

import {
  AGENT_CHAT_SUBMIT_RESULT_EVENT,
  appendAgentChatContextToMessage,
  createAgentNativeAgentKitTransport,
} from "@agent-native/core/client/agent-chat";
import {
  deleteClientAppState,
  readClientAppState,
} from "@agent-native/core/client/application-state";

import { AgentKitActionWidget } from "./agentkit-chat/action-widget.js";
import {
  AgentKitAssistantChat,
  agentMessageTextFromParts,
  updateDeferredProviderSubmissions,
  type AgentKitAssistantChatProps,
} from "./AgentKitAssistantChat.js";
import type {
  AssistantChatComposerContext,
  AssistantChatComposerContextProviderProps,
  AssistantChatHandle,
  AssistantChatSendOptions,
} from "./chat/surface-types.js";

let container: HTMLDivElement;
let root: Root;

class TestErrorBoundary extends React.Component<
  {
    children: React.ReactNode;
    onError: (error: Error) => void;
  },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error) {
    this.props.onError(error);
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

async function mount(
  props: AgentKitAssistantChatProps,
  ref?: React.Ref<AssistantChatHandle>,
) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<AgentKitAssistantChat {...props} ref={ref} />);
  });
}

async function unmount() {
  if (!root) return;
  await act(async () => root.unmount());
  container.remove();
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("host composer input controls", () => {
  it("does not attach composer instructions to an imperative send", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    await act(async () => {
      await (ref.current as AssistantChatHandle).sendMessage(
        "Sent by the host",
      );
    });
    expect(chatMocks.control.sendMessage.mock.calls[0]?.[0].text).toBe(
      "Sent by the host",
    );
  });

  it("disables attachment entry without disabling voice or the composer", async () => {
    await mount(baseProps({ composerAttachmentsEnabled: false }));
    expect(chatMocks.composerProps.attachmentsEnabled).toBe(false);
    expect(chatMocks.chatProps.composerProps.attachmentsEnabled).toBe(false);
    expect(chatMocks.composerProps.onAttachmentRequest).toBeUndefined();
    expect(chatMocks.composerProps.voiceEnabled).toBe(true);
    expect(chatMocks.composerProps.disabled).toBe(false);
  });

  it.each([undefined, true, false])(
    "preserves staged context independently of picker visibility %s",
    async (showContextPicker) => {
      const item = {
        key: "current-item",
        title: "Selected item",
        context: "Captured context",
      };
      const prepared = [{ ...item, context: "Revalidated context" }];
      const context: AssistantChatComposerContext = {
        menuItems: [
          { id: "choose-item", label: "Choose item", onSelect: vi.fn() },
        ],
        contextItems: [item],
        onRemoveContextItem: vi.fn(),
        prepareSubmission: vi.fn(async () => prepared),
        submissionAccepted: vi.fn(),
      };
      const Provider = ({
        children,
      }: AssistantChatComposerContextProviderProps) => children(context);
      await mount(
        baseProps({ showContextPicker, composerContextProvider: Provider }),
      );
      expect(chatMocks.composerProps.contextItems).toEqual([item]);
      expect(chatMocks.composerProps.contextMenuItems).toBe(
        showContextPicker === false ? undefined : context.menuItems,
      );
      const toolbarChildren = React.Children.toArray(
        chatMocks.composerProps.toolbarSlot.props.children,
      );
      expect(
        toolbarChildren.some(
          (child) =>
            React.isValidElement(child) && child.type === AgentSelectToggle,
        ),
      ).toBe(showContextPicker !== false);
      await act(async () =>
        chatMocks.composerProps.onSubmit("Use this item", [], [], {
          intent: "immediate",
          contextItems: chatMocks.composerProps.contextItems,
        }),
      );
      expect(context.prepareSubmission).toHaveBeenCalledWith([item]);
      expect(chatMocks.control.sendMessage.mock.calls[0]?.[0].text).toContain(
        "Revalidated context",
      );
      expect(context.submissionAccepted).toHaveBeenCalledExactlyOnceWith(
        prepared,
      );
    },
  );

  it("admits an app-owned turn with its staged context and references", async () => {
    const item = {
      key: "current-item",
      title: "Selected item",
      context: "Captured context",
    };
    const context: AssistantChatComposerContext = {
      contextItems: [item],
      onRemoveContextItem: vi.fn(),
      prepareSubmission: vi.fn(async (items) => items),
      submissionAccepted: vi.fn(),
    };
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) => children(context);
    const admitComposerMessage = vi.fn(async () => ({
      threadId: "admitted-thread",
    }));
    await mount(
      baseProps({ composerContextProvider: Provider, admitComposerMessage }),
    );
    const references: Reference[] = [
      { type: "file", path: "reports/q3.csv", name: "q3.csv", source: "files" },
    ];
    await act(async () =>
      chatMocks.composerProps.onSubmit("Use this item", [], references, {
        intent: "immediate",
        contextItems: chatMocks.composerProps.contextItems,
      }),
    );
    expect(admitComposerMessage).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        text: expect.stringContaining("Captured context"),
        references,
      }),
    );
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });
});

function baseProps(
  overrides: Partial<AgentKitAssistantChatProps> = {},
): AgentKitAssistantChatProps {
  return {
    threadId: chatMocks.threadId,
    isNewThread: true,
    ...overrides,
  };
}

beforeEach(() => {
  chatMocks.history = undefined;
  chatMocks.session = {
    authUserId: "user-1",
    email: "first@example.test",
    orgId: "workspace-1",
  };
  vi.mocked(readClientAppState)
    .mockReset()
    .mockImplementation(async (key) => chatMocks.appState.get(key) ?? null);
  vi.mocked(deleteClientAppState)
    .mockReset()
    .mockImplementation(async (key) => {
      chatMocks.appState.delete(key);
    });
  chatMocks.appState.clear();
  chatMocks.composerDrafts.clear();
  chatMocks.threadId = "thread-1";
  chatMocks.contextItems = [];
  chatMocks.renderEmptyState = false;
  chatMocks.pendingSubmissions = undefined;
  chatMocks.pendingFiles = [];
  chatMocks.pendingReferences = [];
  chatMocks.thread = {
    thread: null,
    messages: [],
    events: [],
    activeRunIds: [],
    runs: {},
    approvals: {},
    connectionRequests: {},
    suggestions: [],
    tools: {},
    activities: {},
    queuedMessages: [],
  };
  chatMocks.history = null;
  chatMocks.readThread = () => chatMocks.thread;
  chatMocks.rootProps = null;
  chatMocks.chatProps = null;
  chatMocks.composerProps = null;
  chatMocks.resumeProps = null;
  chatMocks.stuckBannerProps = null;
  chatMocks.failureProps = null;
  chatMocks.failurePropsHistory = [];
  chatMocks.loopLimitProps = null;
  chatMocks.planCalloutProps = null;
  chatMocks.useRealPlanCallout = false;
  chatMocks.failureError = { code: "test-error", message: "Run failed" };
  chatMocks.control.canContinueRun = false;
  chatMocks.control.continueRun.mockClear();
  chatMocks.failureCopies = 1;
  chatMocks.failureRunIds = ["run-1"];
  chatMocks.connectionError = null;
  chatMocks.readinessOptions = null;
  chatMocks.rememberSetupRefusal
    .mockReset()
    .mockImplementation(
      (session: number, _source: unknown, sentAtRevision: number) =>
        session === chatMocks.readinessSession &&
        !(
          chatMocks.readiness.state === "configured" &&
          (chatMocks.readiness.answerRevision ?? 0) > sentAtRevision
        ),
    );
  chatMocks.readinessSession = 7;
  chatMocks.setupCardProps = null;
  chatMocks.setupCardPropsHistory = [];
  chatMocks.providerGateProps = null;
  chatMocks.suggestionBarProps = null;
  chatMocks.dynamicSuggestionOptions = null;
  chatMocks.approvalRequest = null;
  chatMocks.approvalCardProps = null;
  chatMocks.reasoningProps = null;
  chatMocks.thinkingDisplay = null;
  chatMocks.requestComposerFocus.mockReset();
  chatMocks.persistThreadSnapshot.mockReset().mockResolvedValue(undefined);
  chatMocks.transport.persistThreadSnapshot
    .mockReset()
    .mockResolvedValue(undefined);
  chatMocks.readiness = {
    canChat: true,
    missing: false,
    state: "configured",
  };
  chatMocks.fetchProviderState
    .mockReset()
    .mockImplementation(async () => chatMocks.readiness.state);
  chatMocks.fileUploadStatus = {
    data: { configured: true },
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  };
  chatMocks.fileStoragePopoverProps = null;
  chatMocks.guidedFlowProps = null;
  chatMocks.guidedOptions = null;
  chatMocks.guidedQuestions = [];
  chatMocks.runtimeOptions = null;
  chatMocks.transportOptions = null;
  chatMocks.inBuilder = false;
  chatMocks.hostChat = null;
  chatMocks.useRealRoot = false;
  chatMocks.renderRealToolCalls = false;
  chatMocks.realComposerController = null;
  chatMocks.useRealChat = false;
  chatMocks.routeControllerPersistenceThroughTransport = false;
  chatMocks.omitSnapshotPersistenceResult = false;
  chatMocks.snapshotPersistenceUnavailable = false;
  chatMocks.omitSuggestionsSlot = false;
  chatMocks.dynamicSuggestionsLoading = false;
  chatMocks.control.sendMessage.mockReset().mockResolvedValue(undefined);
  chatMocks.control.queueMessage.mockReset().mockResolvedValue(undefined);
  chatMocks.control.resolveConnectionRequest
    .mockReset()
    .mockResolvedValue(undefined);
  chatMocks.control.resolveApproval.mockReset().mockResolvedValue(undefined);
  chatMocks.control.fork.mockReset().mockResolvedValue({ id: "thread-forked" });
  chatMocks.control.uploadFiles.mockReset().mockResolvedValue([]);
  chatMocks.control.reserveQueuedMessage = undefined;
  chatMocks.control.cancelQueuedMessageReservation = undefined;
  chatMocks.createRuntime.mockClear();
  chatMocks.createTransport
    .mockReset()
    .mockImplementation((options: unknown) => {
      chatMocks.transportOptions = options;
      return chatMocks.transport;
    });
  chatMocks.renderMarkdownToClipboardHtml
    .mockReset()
    .mockReturnValue("<p><strong>Ready</strong></p>");
  chatMocks.writeClipboardText.mockReset().mockResolvedValue(true);
  chatMocks.callAction.mockReset().mockResolvedValue(null);
});

afterEach(async () => {
  await unmount();
  chatMocks.realComposerController?.dispose();
  window.sessionStorage.clear();
  clearToolRenderersForTests();
});

describe("AgentKitAssistantChat host behavior", () => {
  it("reports reference readiness for the selected conversation even while hidden", async () => {
    const props = baseProps({ isActiveComposer: false });
    await mount(props);
    expect(chatMocks.composerProps.isReferenceTarget).toBe(true);
    await act(async () => {
      root.render(
        <AgentKitAssistantChat {...props} isReferenceTarget={false} />,
      );
    });
    expect(chatMocks.composerProps.isReferenceTarget).toBe(false);
    await act(async () => {
      root.render(<AgentKitAssistantChat {...props} isReferenceTarget />);
    });
    expect(chatMocks.composerProps.isReferenceTarget).toBe(true);
  });

  it("passes the worked-for row layout into the shared AgentKit root", async () => {
    const layout = {
      chevronSize: 12,
      iconGap: 8,
      fontSize: 13,
      lineHeight: 16,
      paddingBlock: 2,
      paddingInline: 4,
    };
    const formatWorkedForDuration = (durationMs: number) =>
      `${Math.round(durationMs / 1000)} seconds`;
    await mount(
      baseProps({ workedForRowLayout: layout, formatWorkedForDuration }),
    );

    expect(chatMocks.rootProps.workedForRowLayout).toEqual(layout);
    expect(chatMocks.rootProps.formatWorkedForDuration).toBe(
      formatWorkedForDuration,
    );
  });

  it("reports whether a composer can hold a prefill with its current context", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);

    expect(
      ref.current!.canStageComposerContextItem({
        key: "agent-chat-prefill-context",
        title: "Selected rows",
        context: "Selected rows: a, b",
      }),
    ).toBe(true);
    expect(
      ref.current!.canStageComposerContextItem({
        key: "agent-chat-prefill-context",
        title: "Selected rows",
        context: "x".repeat(64 * 1024 + 1),
      }),
    ).toBe(false);
  });

  it("keeps a replacement prefill staged while an earlier send was in flight", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    const stage = (context: string) =>
      act(async () =>
        ref.current!.setComposerContextItem(
          {
            key: "agent-chat-prefill-context",
            title: "Selected rows",
            context,
          },
          { focus: false, threadScoped: true },
        ),
      );
    await stage("Selected rows: a, b");
    let finishSend: (value: unknown) => void = () => {};
    chatMocks.control.sendMessage.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishSend = resolve;
        }),
    );
    await act(async () => {
      void chatMocks.composerProps.onSubmit("Tell me more", [], [], {
        intent: "immediate",
      });
    });

    await stage("Selected rows: c, d");
    await act(async () => finishSend(undefined));

    expect(chatMocks.composerProps.contextItems).toEqual([
      expect.objectContaining({
        key: "agent-chat-prefill-context:thread-1",
        context: "Selected rows: c, d",
      }),
    ]);
  });

  it("keeps a replacement staged on the shared path while an earlier send was in flight", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    const stage = (context: string) =>
      act(async () =>
        ref.current!.setComposerContextItem(
          { key: "shared-reference", title: "Reference", context },
          { focus: false },
        ),
      );
    await stage("Reference: a");
    let finishSend: (value: unknown) => void = () => {};
    chatMocks.control.sendMessage.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishSend = resolve;
        }),
    );
    await act(async () => {
      void chatMocks.composerProps.onSubmit("Use the reference", [], [], {
        intent: "immediate",
      });
    });

    await stage("Reference: b");
    await act(async () => finishSend(undefined));

    expect(chatMocks.composerProps.contextItems).toEqual([
      expect.objectContaining({
        key: "shared-reference",
        context: "Reference: b",
      }),
    ]);
  });

  it("drops a staged item from another namespace when the composer scope changes", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps({ contextNamespace: "ns-a" }), ref);
    const handle = ref.current;
    if (!handle) throw new Error("chat handle is not mounted");
    await act(async () =>
      handle.setComposerContextItem(
        {
          key: "scoped-reference",
          title: "Reference",
          context: "Reference: a",
          contextNamespace: "ns-a",
        },
        { focus: false },
      ),
    );
    expect(chatMocks.composerProps.contextItems).toHaveLength(1);

    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({ contextNamespace: "ns-b" })}
          ref={ref}
        />,
      );
    });

    expect(chatMocks.composerProps.contextItems).toEqual([]);
  });

  it("does not send an item removed before its removal has rendered", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    const handle = ref.current;
    if (!handle) throw new Error("chat handle is not mounted");
    await act(async () => {
      await handle.setComposerContextItem(
        { key: "kept", title: "Kept", context: "Kept reference" },
        { focus: false },
      );
      await handle.setComposerContextItem(
        { key: "removed", title: "Removed", context: "Removed reference" },
        { focus: false },
      );
    });
    const { onRemoveContextItem, onSubmit } = chatMocks.composerProps;

    await act(async () => {
      onRemoveContextItem("removed");
      await onSubmit("Use the reference", [], [], { intent: "immediate" });
    });

    const sent = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(sent.text).toContain("Kept reference");
    expect(sent.text).not.toContain("Removed reference");
  });

  it("restaging a read-back item during an in-flight send keeps the replacement", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    await act(async () =>
      ref.current!.setComposerContextItem(
        {
          key: "shared-reference",
          title: "Reference",
          context: "Reference: a",
        },
        { focus: false },
      ),
    );
    const [readBack] = chatMocks.composerProps.contextItems;
    let finishSend: (value: unknown) => void = () => {};
    chatMocks.control.sendMessage.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishSend = resolve;
        }),
    );
    await act(async () => {
      void chatMocks.composerProps.onSubmit("Use the reference", [], [], {
        intent: "immediate",
      });
    });

    await act(async () =>
      ref.current!.setComposerContextItem(
        { ...readBack, context: "Reference: b" },
        { focus: false },
      ),
    );
    await act(async () => finishSend(undefined));

    expect(chatMocks.composerProps.contextItems).toEqual([
      expect.objectContaining({
        key: "shared-reference",
        context: "Reference: b",
      }),
    ]);
  });

  it("keeps items staged or restaged while provider context is preparing", async () => {
    const providerItem = {
      key: "provider-reference",
      title: "Provider",
      context: "Provider reference",
    };
    let finishPreparing: () => void = () => {};
    const context: AssistantChatComposerContext = {
      menuItems: [],
      contextItems: [providerItem],
      onRemoveContextItem: vi.fn(),
      onRetryContextItem: vi.fn(),
      onInspectContextItem: vi.fn(),
      dialogs: <div />,
      prepareSubmission: vi.fn(
        () =>
          new Promise<AssistantChatComposerContext["contextItems"]>(
            (resolve) => {
              finishPreparing = () => resolve([providerItem]);
            },
          ),
      ),
      submissionAccepted: vi.fn(),
    };
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) => children(context);
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps({ composerContextProvider: Provider }), ref);
    const handle = ref.current;
    if (!handle) throw new Error("chat handle is not mounted");
    await act(async () => {
      await handle.setComposerContextItem(
        { key: "restaged", title: "Restaged", context: "Restaged: a" },
        { focus: false },
      );
    });

    let submitted: Promise<void> = Promise.resolve();
    await act(async () => {
      submitted = chatMocks.composerProps.onSubmit(
        "Use the reference",
        [],
        [],
        { intent: "immediate" },
      );
    });
    await act(async () => {
      await handle.setComposerContextItem(
        { key: "late", title: "Late", context: "Late reference" },
        { focus: false },
      );
      await handle.setComposerContextItem(
        { key: "restaged", title: "Restaged", context: "Restaged: b" },
        { focus: false },
      );
    });
    await act(async () => {
      finishPreparing();
      await submitted;
    });

    const sent = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(sent.text).toContain("Restaged: a");
    expect(sent.text).not.toContain("Late reference");
    expect(
      chatMocks.composerProps.contextItems.map(
        (item: { context: string }) => item.context,
      ),
    ).toEqual(expect.arrayContaining(["Late reference", "Restaged: b"]));
  });

  it("sends the registry's items when the composer snapshot trails it", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    const handle = ref.current;
    if (!handle) throw new Error("chat handle is not mounted");
    await act(async () => {
      await handle.setComposerContextItem(
        { key: "restaged", title: "Restaged", context: "Restaged: a" },
        { focus: false },
      );
      await handle.setComposerContextItem(
        { key: "removed", title: "Removed", context: "Removed reference" },
        { focus: false },
      );
    });
    const renderedSnapshot = chatMocks.composerProps.contextItems;

    await act(async () => {
      chatMocks.composerProps.onRemoveContextItem("removed");
      await handle.setComposerContextItem(
        { key: "restaged", title: "Restaged", context: "Restaged: b" },
        { focus: false },
      );
      await chatMocks.composerProps.onSubmit("Use the reference", [], [], {
        intent: "immediate",
        contextItems: renderedSnapshot,
      });
    });

    const sent = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(sent.text).toContain("Restaged: b");
    expect(sent.text).not.toContain("Restaged: a");
    expect(sent.text).not.toContain("Removed reference");
    expect(chatMocks.composerProps.contextItems).toEqual([]);
  });

  it("renders a menu-only provider without optional context items", async () => {
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) =>
      children({
        menuItems: [
          {
            id: "native-reference",
            label: "Native reference",
            onSelect: vi.fn(),
          },
        ],
      });
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps({ composerContextProvider: Provider }), ref);
    expect(ref.current).not.toBeNull();
  });

  it("counts provider-owned context against the prefill capacity", async () => {
    const providerItem = {
      key: "provider-reference",
      title: "Provider",
      context: "p".repeat(60 * 1024),
    };
    const context: AssistantChatComposerContext = {
      menuItems: [],
      contextItems: [providerItem],
      onRemoveContextItem: vi.fn(),
      onRetryContextItem: vi.fn(),
      onInspectContextItem: vi.fn(),
      dialogs: <div />,
      prepareSubmission: vi.fn(async () => [providerItem]),
      submissionAccepted: vi.fn(),
    };
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) => children(context);
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps({ composerContextProvider: Provider }), ref);

    expect(
      ref.current!.canStageComposerContextItem({
        key: "prefill",
        title: "Prefill",
        context: "x".repeat(1024),
      }),
    ).toBe(true);
    expect(
      ref.current!.canStageComposerContextItem({
        key: "prefill",
        title: "Prefill",
        context: "x".repeat(8 * 1024),
      }),
    ).toBe(false);
  });

  it("removing a superseded prefill leaves the replacement that took its key", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    const stage = (context: string) =>
      ref.current!.setComposerContextItem(
        { key: "agent-chat-prefill-context", title: "Selected rows", context },
        { focus: false, threadScoped: true },
      );
    let first: { stagingId?: string } | void = undefined;
    await act(async () => {
      first = await stage("Selected rows: a");
    });
    await act(async () => {
      await stage("Selected rows: b");
    });

    await act(async () =>
      ref.current!.removeComposerContextItem("agent-chat-prefill-context", {
        threadScoped: true,
        stagingId: first?.stagingId,
      }),
    );

    expect(chatMocks.composerProps.contextItems).toEqual([
      expect.objectContaining({
        key: "agent-chat-prefill-context:thread-1",
        context: "Selected rows: b",
      }),
    ]);
  });

  it("refuses a submit whose refreshed provider context pushes the combined context over the limit", async () => {
    const providerItem = {
      key: "provider-reference",
      title: "Provider",
      context: "p".repeat(1024),
    };
    const context: AssistantChatComposerContext = {
      menuItems: [],
      contextItems: [providerItem],
      onRemoveContextItem: vi.fn(),
      onRetryContextItem: vi.fn(),
      onInspectContextItem: vi.fn(),
      dialogs: <div />,
      prepareSubmission: vi.fn(async () => [
        { ...providerItem, context: "p".repeat(40 * 1024) },
      ]),
      submissionAccepted: vi.fn(),
    };
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) => children(context);
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps({ composerContextProvider: Provider }), ref);
    await act(async () =>
      ref.current!.setComposerContextItem(
        { key: "ambient", title: "Ambient", context: "a".repeat(30 * 1024) },
        { focus: false },
      ),
    );

    await act(async () => {
      await chatMocks.composerProps
        .onSubmit("Use the context", [], [], {
          intent: "immediate",
          contextItems: chatMocks.composerProps.contextItems,
        })
        .catch(() => undefined);
    });

    expect(context.prepareSubmission).toHaveBeenCalled();
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(context.submissionAccepted).not.toHaveBeenCalled();
  });

  it("uses the action widget renderer for action chat UI output", async () => {
    await mount(baseProps());

    expect(chatMocks.rootProps.slots.widget).toBe(AgentKitActionWidget);
  });

  it("shows the action question without an expandable tool row while approval is pending", async () => {
    const input = { event: { attendees: [{ email: "alex@example.com" }] } };
    const tool: AgentToolCall = {
      id: "calendar-tool",
      name: "update-calendar-event",
      input,
      status: "completed",
      runId: "run-1",
      messageId: "assistant-1",
      metadata: { chatUI: { renderer: "calendar.event" } },
    };
    const request = {
      id: "approval-1",
      title: "Update this calendar event?",
      kind: "approval",
      metadata: {
        toolCallId: tool.id,
        toolName: tool.name,
        actionQuestion: true,
        input,
      },
    };
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    chatMocks.renderRealToolCalls = true;
    chatMocks.thread.messages = [
      {
        id: "assistant-1",
        role: "assistant",
        status: "complete",
        parts: [{ type: "text", text: "Waiting for approval." }],
      },
    ];
    chatMocks.thread.tools = { [tool.id]: tool };
    chatMocks.thread.runs = {
      "run-1": { id: "run-1", status: "awaiting_approval", lastSequence: 2 },
    };
    chatMocks.thread.approvals = { [request.id]: request };
    chatMocks.thread.approvalRunIds = { [request.id]: "run-1" };
    chatMocks.thread.events = [
      {
        id: "calendar-tool-updated",
        threadId: chatMocks.threadId,
        runId: "run-1",
        sequence: 1,
        occurredAt: "2026-09-28T00:00:00.000Z",
        type: "tool.updated",
        toolCall: tool,
      },
      {
        id: "calendar-approval-requested",
        threadId: chatMocks.threadId,
        runId: "run-1",
        sequence: 2,
        occurredAt: "2026-09-28T00:00:01.000Z",
        type: "approval.requested",
        request,
      },
    ];
    await useRealComposer();
    await mount(baseProps({ isNewThread: false }));

    expect(chatMocks.approvalCardProps.question).toBe(
      "Update this calendar event?",
    );
    expect(
      container.querySelector("[data-agent-tool-call-id=calendar-tool]"),
    ).toBeNull();
    expect(container.querySelector("pre, code")).toBeNull();
    expect(container.textContent).not.toContain("alex@example.com");
  });

  it("shows failed tools through the shared fallback without an app renderer", async () => {
    const at = "2026-09-28T00:00:00.000Z";
    const failedTool: AgentToolCall = {
      id: "query-1",
      name: "query-analytics",
      input: {},
      output: "Query execution failed.",
      error: { code: "query_failed", message: "Query execution failed." },
      status: "failed",
      runId: "run-1",
      messageId: "assistant-1",
      metadata: { chatUI: { renderer: "analytics.query-result.v1" } },
    };
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    chatMocks.renderRealToolCalls = true;
    chatMocks.thread.messages = [
      {
        id: "assistant-1",
        role: "assistant",
        status: "complete",
        parts: [{ type: "text", text: "The query could not be completed." }],
      },
    ];
    chatMocks.thread.tools = { [failedTool.id]: failedTool };
    chatMocks.thread.runs = {
      "run-1": { id: "run-1", status: "failed", lastSequence: 3 },
    };
    chatMocks.thread.events = [
      {
        id: "tool-started",
        threadId: chatMocks.threadId,
        runId: "run-1",
        sequence: 1,
        occurredAt: at,
        type: "tool.started",
        toolCall: { ...failedTool, status: "running" },
      },
      {
        id: "tool-failed",
        threadId: chatMocks.threadId,
        runId: "run-1",
        sequence: 2,
        occurredAt: at,
        type: "tool.updated",
        toolCall: failedTool,
      },
      {
        id: "run-failed",
        threadId: chatMocks.threadId,
        runId: "run-1",
        sequence: 3,
        occurredAt: at,
        type: "run.failed",
        error: { code: "query_failed", message: "Query execution failed." },
      },
    ];

    await useRealComposer();
    await mount(baseProps({ isNewThread: false }));

    const toolRow = container.querySelector<HTMLButtonElement>(
      "button[aria-expanded]",
    );
    expect(toolRow?.textContent).toContain("query analytics");
    expect(toolRow?.getAttribute("aria-expanded")).toBe("false");
    expect(container.textContent).not.toContain("Query execution failed.");

    await act(async () => {
      toolRow?.click();
    });

    expect(toolRow?.getAttribute("aria-expanded")).toBe("true");
    expect(container.textContent).toContain("Query execution failed.");
  });

  it("keeps the reply toolbar under the reply and lists run details when the Worked for row opens", async () => {
    const event = (
      sequence: number,
      occurredAt: string,
      body: Record<string, unknown>,
    ) =>
      ({
        id: `host-work-${sequence}`,
        threadId: chatMocks.threadId,
        runId: "run-host-work",
        sequence,
        occurredAt,
        ...body,
      }) as AgentEvent;
    const searchTool: AgentToolCall = {
      id: "host-work-search",
      name: "search-docs",
      input: {},
      status: "completed",
      runId: "run-host-work",
    };
    const fileTool: AgentToolCall = {
      id: "host-work-file",
      name: "read-file",
      input: { path: "src/results.md" },
      status: "completed",
      runId: "run-host-work",
    };
    const reply: AgentMessage = {
      id: "host-work-reply",
      role: "assistant",
      status: "complete",
      parts: [
        {
          type: "reasoning",
          text: "**Searching the docs**\n\nLooking for the page.",
          toolCallIds: [searchTool.id],
        },
        {
          type: "reasoning",
          text: "**Opening the page**\n\nReading the details.",
          toolCallIds: [fileTool.id],
        },
        { type: "text", text: "Found it." },
      ],
    };
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    chatMocks.renderRealToolCalls = true;
    chatMocks.thread.messages = [
      {
        id: "host-work-request",
        role: "user",
        status: "complete",
        parts: [{ type: "text", text: "Find the doc" }],
        metadata: { model: "model-host" },
      },
      reply,
    ];
    chatMocks.thread.tools = {
      [searchTool.id]: searchTool,
      [fileTool.id]: fileTool,
    };
    chatMocks.thread.runs = {
      "run-host-work": {
        id: "run-host-work",
        status: "completed",
        lastSequence: 7,
      },
    };
    chatMocks.thread.events = [
      event(1, "2026-09-28T00:00:00.000Z", { type: "run.started" }),
      event(2, "2026-09-28T00:00:01.000Z", {
        type: "tool.started",
        toolCall: { ...searchTool, status: "running" },
      }),
      event(3, "2026-09-28T00:00:02.000Z", {
        type: "tool.updated",
        toolCall: searchTool,
      }),
      event(4, "2026-09-28T00:00:03.000Z", {
        type: "tool.started",
        toolCall: { ...fileTool, status: "running" },
      }),
      event(5, "2026-09-28T00:00:04.000Z", {
        type: "tool.updated",
        toolCall: fileTool,
      }),
      event(6, "2026-09-28T00:00:05.000Z", {
        type: "message.completed",
        message: reply,
      }),
      event(7, "2026-09-28T00:00:05.500Z", { type: "run.completed" }),
    ];
    chatMocks.callAction.mockImplementation(async (name: string) =>
      name === "get-usage-run"
        ? {
            durationMs: 5_000,
            billing: {
              providerCostUsd: 0.01,
              providerCostSource: "reported",
              builderCredits: 4,
              builderCreditsSource: "reported",
              incomplete: false,
            },
          }
        : null,
    );

    await useRealComposer();
    await mount(baseProps({ isNewThread: false }));

    const row = container.querySelector<HTMLElement>(
      ".agentkit-activities-row",
    );
    const summary = row?.querySelector<HTMLButtonElement>(
      ".agentkit-activities-summary",
    );
    expect(summary?.tagName).toBe("BUTTON");
    expect(row?.querySelector(".agentkit-message-toolbar")).toBeNull();
    expect(
      container.querySelector(
        '[data-message-id="host-work-reply"] .agentkit-message-toolbar',
      ),
    ).toBeTruthy();
    expect(chatMocks.callAction).not.toHaveBeenCalledWith(
      "get-usage-run",
      expect.anything(),
      expect.anything(),
    );

    await act(async () => {
      summary?.click();
    });
    await flush();

    expect(chatMocks.callAction).toHaveBeenCalledWith(
      "get-usage-run",
      { runId: "run-host-work", scope: "me" },
      expect.objectContaining({ method: "GET" }),
    );
    const details = container.querySelector(".agentkit-run-details");
    expect(details?.getAttribute("aria-label")).toBe(
      "agentChat.message.runDetails",
    );
    expect(
      Array.from(
        details?.querySelectorAll(".agentkit-run-details-row") ?? [],
        (item) => [
          item.querySelector("dt")?.textContent,
          item.querySelector("dd")?.textContent,
        ],
      ),
    ).toEqual([
      ["agentChat.message.creditsUsed", "4.0"],
      ["agentChat.message.toolCalls", "2"],
      ["agentChat.message.modelUsed", "model-host"],
    ]);
    // The details lead the expanded steps.
    expect(details?.nextElementSibling?.classList).toContain(
      "agentkit-work-steps",
    );
    // The host's tool cell renders each call inside the shared step model.
    const workSteps = Array.from(
      container.querySelectorAll<HTMLElement>(
        ".agentkit-work-steps .agentkit-work-step",
      ),
    );
    expect(
      workSteps[0]?.querySelector(".agentkit-work-group-label")?.textContent,
    ).toBe("agentChat.workSteps.searchedOne");
    expect(
      container.querySelector(".agentkit-work-steps .agentkit-activity-item"),
    ).toBeNull();
    expect(
      workSteps.map((workStep) => [
        workStep.querySelector(".agentkit-work-step-label")?.textContent,
        workStep
          .querySelector(".agentkit-work-group")
          ?.getAttribute("data-verb"),
      ]),
    ).toEqual([
      ["Searching the docs", "searched"],
      ["Opening the page", "readFiles"],
    ]);
    expect(
      workSteps.map((workStep) =>
        Boolean(
          workStep.querySelector(
            ".agentkit-activity-cluster-items .group\\/tool",
          ),
        ),
      ),
    ).toEqual([true, true]);
    expect(chatMocks.reasoningProps).toMatchObject({
      inline: true,
      text: "**Opening the page**\n\nReading the details.",
    });
  });

  it.each(["completed", "cancelled"] as const)(
    "passes %s status to custom renderers in the regular transcript",
    async (status) => {
      const at = "2026-09-28T00:00:00.000Z";
      const tool: AgentToolCall = {
        id: "status-tool-1",
        name: "example-status-tool",
        input: {},
        output: "Finished.",
        status,
        runId: "status-run-1",
        messageId: "status-assistant-1",
      };
      registerToolRenderer({
        id: "example-status-renderer",
        match: "example-status-tool",
        Component: ({ context }) => (
          <div data-testid="custom-tool-status" data-status={context.status} />
        ),
      });
      chatMocks.useRealChat = true;
      chatMocks.useRealRoot = true;
      chatMocks.renderRealToolCalls = true;
      chatMocks.thread.messages = [
        {
          id: "status-assistant-1",
          role: "assistant",
          status: "complete",
          parts: [{ type: "text", text: "The tool finished." }],
        },
      ];
      chatMocks.thread.tools = { [tool.id]: tool };
      chatMocks.thread.runs = {
        "status-run-1": {
          id: "status-run-1",
          status,
          lastSequence: 3,
        },
      };
      chatMocks.thread.events = [
        {
          id: "status-tool-started",
          threadId: chatMocks.threadId,
          runId: "status-run-1",
          sequence: 1,
          occurredAt: at,
          type: "tool.started",
          toolCall: { ...tool, status: "running" },
        },
        {
          id: "status-tool-updated",
          threadId: chatMocks.threadId,
          runId: "status-run-1",
          sequence: 2,
          occurredAt: at,
          type: "tool.updated",
          toolCall: tool,
        },
        {
          id: "status-run-ended",
          threadId: chatMocks.threadId,
          runId: "status-run-1",
          sequence: 3,
          occurredAt: at,
          type: status === "completed" ? "run.completed" : "run.cancelled",
        },
      ];

      await useRealComposer();
      await mount(baseProps({ isNewThread: false }));

      expect(
        container
          .querySelector('[data-testid="custom-tool-status"]')
          ?.getAttribute("data-status"),
      ).toBe(status);
    },
  );

  it("checks readiness on the configured chat API server", async () => {
    await mount(
      baseProps({
        apiUrl: "https://clips.example.test/_agent-native/agent-chat",
      }),
    );

    const source = {
      statusUrl: "https://clips.example.test/_agent-native/agent-engine/status",
      credentials: "include",
    };
    expect(chatMocks.readinessOptions).toMatchObject({ source });
    expect(chatMocks.composerProps.agentEngineSource).toEqual(source);
  });

  it("asks for a title on the engine and model the first prompt was sent with", async () => {
    const onGenerateTitle = vi.fn();
    const props = baseProps({ onGenerateTitle });
    await mount(props);

    chatMocks.thread = {
      ...chatMocks.thread,
      messages: [
        {
          id: "message-user-1",
          role: "user",
          parts: [{ type: "text", text: "Write forty lines" }],
          metadata: { engine: "ai-sdk:openai", model: "gpt-5.6-luna" },
        },
      ],
    };
    await act(async () => {
      root.render(<AgentKitAssistantChat {...props} />);
    });

    expect(onGenerateTitle).toHaveBeenCalledWith(
      chatMocks.threadId,
      "Write forty lines",
      { engine: "ai-sdk:openai", model: "gpt-5.6-luna" },
    );
  });

  it("waits for a voice chat turn to finish before titling or saving it", async () => {
    const onGenerateTitle = vi.fn();
    const savedSnapshots = vi.fn();
    const props = baseProps({
      onGenerateTitle,
      onSaveThread: savedSnapshots,
      runtime: {} as never,
    });
    await mount(props);
    const voiceTurn = (text: string, status: "streaming" | "complete") => ({
      id: "voice-user-1",
      role: "user",
      status,
      createdAt: "2026-10-24T12:00:00.000Z",
      parts: [{ type: "text", text }],
      metadata: { custom: { source: "realtime-voice" } },
    });

    chatMocks.thread = {
      ...chatMocks.thread,
      messages: [voiceTurn("Book a", "streaming")],
    };
    await act(async () => {
      root.render(<AgentKitAssistantChat {...props} />);
    });
    expect(onGenerateTitle).not.toHaveBeenCalled();

    await act(async () => root.render(null));
    expect(savedSnapshots).not.toHaveBeenCalled();

    await mount(props);
    chatMocks.thread = {
      ...chatMocks.thread,
      messages: [voiceTurn("Book a table for two", "complete")],
    };
    await act(async () => {
      root.render(<AgentKitAssistantChat {...props} />);
    });
    expect(onGenerateTitle).toHaveBeenCalledWith(
      chatMocks.threadId,
      "Book a table for two",
      {},
    );
  });

  it("uses a sanitized first-message fallback when the thread title is blank", async () => {
    const savedSnapshots = vi.fn();
    const message = {
      id: "message-user-title-fallback",
      role: "user",
      status: "complete",
      createdAt: "2026-10-07T12:00:00.000Z",
      parts: [
        {
          type: "text",
          text: appendAgentChatContextToMessage(
            "Summarize @[the sprint|resource:123] <context>",
            "Private context",
          ),
        },
      ],
    };
    chatMocks.thread = {
      ...chatMocks.thread,
      thread: {
        id: chatMocks.threadId,
        title: "",
        createdAt: message.createdAt,
        updatedAt: message.createdAt,
      },
      messages: [message],
      events: [],
      activeRunIds: [],
      runs: {},
      approvals: {},
      approvalRunIds: {},
      connectionRequests: {},
      connectionRequestRunIds: {},
      tools: {},
      activities: {},
      queuedMessages: [],
      tasks: {},
      taskGroups: {},
      widgets: {},
      widgetMessageIds: {},
      annotations: {},
      annotationMessageIds: {},
      agents: {},
      agentInteractions: [],
      artifacts: [],
    };

    const props = baseProps({
      onSaveThread: savedSnapshots,
      runtime: {} as never,
    });
    await mount(props);
    await act(async () => root.render(null));

    expect(savedSnapshots).toHaveBeenCalledWith(
      chatMocks.threadId,
      expect.objectContaining({
        title: "Summarize @the sprint <context>",
        preview: "Summarize @[the sprint|resource:123] <context>",
      }),
      expect.objectContaining({ signal: expect.anything() }),
      "transport",
    );
  });

  it("strips ambiguous text between legacy blocks across raw message parts", async () => {
    const savedSnapshots = vi.fn();
    const messageParts: AgentMessage["parts"] = [
      {
        type: "text",
        text: "Summarize sprint <context>private first</context>ambiguous private",
      },
      {
        type: "text",
        text: " gap<context>private second</context> visible continuation",
      },
    ];
    const message = {
      id: "message-user-legacy-context",
      role: "user",
      status: "complete",
      createdAt: "2026-10-07T12:00:00.000Z",
      parts: messageParts,
    };
    chatMocks.thread = {
      ...chatMocks.thread,
      thread: {
        id: chatMocks.threadId,
        title: "",
        createdAt: message.createdAt,
        updatedAt: message.createdAt,
      },
      messages: [message],
      events: [],
      activeRunIds: [],
      runs: {},
      approvals: {},
      approvalRunIds: {},
      connectionRequests: {},
      connectionRequestRunIds: {},
      tools: {},
      activities: {},
      queuedMessages: [],
      tasks: {},
      taskGroups: {},
      widgets: {},
      widgetMessageIds: {},
      annotations: {},
      annotationMessageIds: {},
      agents: {},
      agentInteractions: [],
      artifacts: [],
    };

    const props = baseProps({
      onSaveThread: savedSnapshots,
      runtime: {} as never,
    });
    await mount(props);
    await act(async () => root.render(null));

    expect(agentMessageTextFromParts(messageParts)).toBe(
      "Summarize sprint  visible continuation",
    );
    expect(savedSnapshots).toHaveBeenCalledWith(
      chatMocks.threadId,
      expect.objectContaining({
        title: "Summarize sprint visible continuation",
        preview: "Summarize sprint  visible continuation",
      }),
      expect.objectContaining({ signal: expect.anything() }),
      "transport",
    );
    expect(savedSnapshots.mock.calls[0]?.[1].preview).not.toContain(
      "ambiguous private",
    );
  });

  it("shows a retry when chat history fails to load", async () => {
    const retryHistory = vi.fn();
    chatMocks.history = {
      historyLoadFailed: true,
      isRetryingHistory: false,
      retryHistory,
    };

    await mount(baseProps());

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "agentChat.message.historyUnavailable",
    );
    const retry = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "agentChat.common.retry",
    );
    expect(retry).toBeDefined();

    await act(async () => retry?.click());

    expect(retryHistory).toHaveBeenCalledOnce();
  });

  it("shows Thinking in the transcript while a submitted user message is pending", async () => {
    chatMocks.history = { isSubmissionInFlight: true };
    chatMocks.thread.messages = [
      {
        id: "user-pending",
        role: "user",
        parts: [{ type: "text", text: "Summarize my inbox" }],
        metadata: {},
      },
    ];
    await mount(baseProps());

    const thinking = container.querySelector('[role="status"]');
    expect(thinking?.textContent).toBe("agentChat.status.thinking");
    expect(
      thinking?.querySelector(
        "[data-agentkit-current-activity] .agent-running-shimmer",
      ),
    ).not.toBeNull();
    expect(chatMocks.composerProps.disabled).toBe(false);
    expect(chatMocks.composerProps.submissionDisabled).toBe(true);
    expect(chatMocks.composerProps.announcePendingSubmission).toBe(false);
    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "agentChat.status.thinking",
    );
    expect(
      container.querySelector("[data-agentkit-active-run-id-copy]"),
    ).toBeNull();
  });

  it.each(["accept", "refuse", "reject"] as const)(
    "shows pending feedback while submission admission waits and cleans up on %s",
    async (outcome) => {
      const admission = Promise.withResolvers<(() => void) | null>();
      const release = vi.fn();
      chatMocks.history = {
        beginSubmission: vi.fn(() => admission.promise),
      };
      await mount(baseProps());
      let submission: Promise<unknown> | undefined;
      try {
        await act(async () => {
          submission = chatMocks.composerProps
            .onSubmit("Rewrite the intro", [], [], { intent: "immediate" })
            .catch((error: unknown) => error);
        });
        expect(container.textContent).toContain("Rewrite the intro");
        expect(container.querySelector('[role="status"]')?.textContent).toBe(
          "agentChat.status.thinking",
        );
        expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
      } finally {
        await act(async () => {
          if (outcome === "reject")
            admission.reject(new Error("History unavailable"));
          else admission.resolve(outcome === "accept" ? release : null);
          const result = await submission;
          expect(result === undefined).toBe(outcome === "accept");
          expect(result instanceof Error).toBe(outcome !== "accept");
        });
      }
      await act(async () => {
        await vi.waitFor(() =>
          expect(container.textContent).not.toContain("Rewrite the intro"),
        );
      });
      expect(container.querySelector('[role="status"]')).toBeNull();
      expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(
        outcome === "accept" ? 1 : 0,
      );
      expect(release).toHaveBeenCalledTimes(outcome === "accept" ? 1 : 0);
    },
  );

  it("shows the submitted message and Thinking before the agent client accepts the send", async () => {
    let acceptSend: () => void = () => undefined;
    chatMocks.control.sendMessage.mockImplementationOnce(
      () =>
        new Promise<undefined>((resolve) => {
          acceptSend = () => resolve(undefined);
        }),
    );
    await mount(baseProps());

    let submission: Promise<unknown> | undefined;
    await act(async () => {
      submission = chatMocks.composerProps.onSubmit(
        "Summarize my inbox",
        [],
        [],
        { intent: "immediate" },
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(container.textContent).toContain("Summarize my inbox");
    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "agentChat.status.thinking",
    );

    await act(async () => {
      acceptSend();
      await submission;
      await vi.waitFor(() =>
        expect(container.textContent).not.toContain("Summarize my inbox"),
      );
    });
  });

  it("announces a composer send before the agent client accepts it", async () => {
    chatMocks.control.sendMessage.mockImplementationOnce(
      () => new Promise<undefined>(() => undefined),
    );
    await mount(baseProps());
    const submitted: string[] = [];
    onTestFinished(
      subscribeAgentChatComposerSubmit(({ text }) => submitted.push(text)),
    );

    await act(async () => {
      void chatMocks.composerProps.onSubmit("Show my planner", [], [], {
        intent: "immediate",
        submissionId: "pending-bubble",
      });
    });

    expect(submitted).toEqual(["Show my planner"]);
  });

  it("announces a message sent through the chat handle, but not a hidden one", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    const submitted: string[] = [];
    onTestFinished(
      subscribeAgentChatComposerSubmit(({ text }) => submitted.push(text)),
    );

    await act(async () => {
      await ref.current?.sendMessage("Open my planner");
      await ref.current?.sendMessage("Background note", undefined, {
        hideUserMessage: true,
      });
    });

    expect(submitted).toEqual(["Open my planner"]);
  });

  it("withdraws a send that is rejected before it reaches the thread", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    chatMocks.control.sendMessage.mockRejectedValueOnce(
      new Error("Failed before acceptance"),
    );
    const events: Array<{ id: string; withdrawn?: boolean; queued?: boolean }> =
      [];
    onTestFinished(
      subscribeAgentChatComposerSubmit((detail) => events.push(detail)),
    );

    await act(async () => {
      await ref.current?.sendMessage("Open my planner").catch(() => undefined);
    });

    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({ queued: false });
    expect(events[1]).toEqual({ id: events[0]?.id, text: "", withdrawn: true });
  });

  it("shows attached files in the pending bubble and revokes their previews once it clears", async () => {
    const createObjectURL = vi.fn(() => "blob:preview-1");
    const revokeObjectURL = vi.fn();
    const originalUrl = {
      createObjectURL: URL.createObjectURL,
      revokeObjectURL: URL.revokeObjectURL,
    };
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    onTestFinished(() => {
      Object.assign(URL, originalUrl);
    });
    let failUpload: () => void = () => undefined;
    chatMocks.control.uploadFiles.mockImplementationOnce(
      () =>
        new Promise<never>((_, reject) => {
          failUpload = () => reject(new Error("upload failed"));
        }),
    );
    await mount(baseProps());

    let submission: Promise<unknown> | undefined;
    await act(async () => {
      submission = chatMocks.composerProps.onSubmit(
        "",
        [
          new File(["png"], "shot.png", { type: "image/png" }),
          new File(["csv"], "rows.csv", { type: "text/csv" }),
        ],
        [],
        { intent: "immediate" },
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const pending = container.querySelector<HTMLElement>(
      '[data-testid="agent-message"][data-files]',
    );
    expect(pending?.dataset.parts).toBe("file,file");
    expect(pending?.dataset.files).toBe(
      "shot.png|image/png|blob:preview-1,rows.csv|text/csv|",
    );
    expect(createObjectURL).toHaveBeenCalledOnce();

    await act(async () => {
      failUpload();
      await submission?.catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(
      container.querySelector('[data-testid="agent-message"][data-files]'),
    ).toBeNull();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");
  });

  it("clears a files-only pending bubble once its own request lands under other file names", async () => {
    chatMocks.control.uploadFiles.mockResolvedValueOnce([
      {
        type: "file",
        name: "image-1.webp",
        mediaType: "image/webp",
        url: "https://files.example.com/image-1.webp",
      },
    ]);
    let sentRequestId: unknown;
    chatMocks.control.sendMessage.mockImplementationOnce((input: any) => {
      sentRequestId = input.metadata?.clientRequestId;
      return new Promise<undefined>(() => undefined);
    });
    await mount(baseProps());

    await act(async () => {
      void chatMocks.composerProps.onSubmit(
        "",
        [new File(["png"], "shot.png", { type: "image/png" })],
        [],
        { intent: "immediate" },
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const pendingFiles = () =>
      Array.from(
        container.querySelectorAll<HTMLElement>(
          '[data-testid="agent-message"][data-files]',
        ),
        (message) => message.dataset.files ?? "",
      );
    expect(pendingFiles().some((files) => files.includes("shot.png"))).toBe(
      true,
    );
    expect(typeof sentRequestId).toBe("string");

    chatMocks.thread.messages = [
      ...chatMocks.thread.messages,
      {
        id: "files-only-send",
        role: "user",
        parts: [
          {
            type: "file",
            name: "image-1.webp",
            mediaType: "image/webp",
            url: "https://files.example.com/image-1.webp",
          },
        ],
        status: "complete",
        metadata: { clientRequestId: sentRequestId },
      },
    ];
    await act(async () => {
      root.render(<AgentKitAssistantChat {...baseProps()} />);
    });

    expect(pendingFiles().some((files) => files.includes("shot.png"))).toBe(
      false,
    );
  });

  it("does not show a pending prompt under a different thread after the surface moves", async () => {
    chatMocks.control.sendMessage.mockImplementationOnce(
      () => new Promise<undefined>(() => undefined),
    );
    await mount(baseProps());

    await act(async () => {
      void chatMocks.composerProps.onSubmit("Summarize my inbox", [], [], {
        intent: "immediate",
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(container.textContent).toContain("Summarize my inbox");

    // The thread comes from the agent context, so the switch must reach it there.
    chatMocks.threadId = "thread-2";
    await act(async () => {
      root.render(<AgentKitAssistantChat {...baseProps()} />);
    });

    expect(container.textContent).not.toContain("Summarize my inbox");
  });

  it("keeps a pending prompt visible until its own message lands, not another send's", async () => {
    chatMocks.control.sendMessage.mockImplementationOnce(
      () => new Promise<undefined>(() => undefined),
    );
    await mount(baseProps());

    await act(async () => {
      void chatMocks.composerProps.onSubmit("Summarize my inbox", [], [], {
        intent: "immediate",
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(container.textContent).toContain("Summarize my inbox");

    chatMocks.thread.messages = [
      ...chatMocks.thread.messages,
      {
        id: "other-send",
        role: "user",
        parts: [{ type: "text", text: "Another prompt" }],
        status: "complete",
      },
    ];
    await act(async () => {
      root.render(<AgentKitAssistantChat {...baseProps()} />);
    });

    expect(container.textContent).toContain("Summarize my inbox");
  });

  it("does not take a longer message that quotes the prompt for its own", async () => {
    chatMocks.control.sendMessage.mockImplementationOnce(
      () => new Promise<undefined>(() => undefined),
    );
    await mount(baseProps());

    await act(async () => {
      void chatMocks.composerProps.onSubmit("Summarize my inbox", [], [], {
        intent: "immediate",
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    chatMocks.thread.messages = [
      ...chatMocks.thread.messages,
      {
        id: "quoting-send",
        role: "user",
        parts: [{ type: "text", text: "Summarize my inbox, then archive it" }],
        status: "complete",
      },
    ];
    await act(async () => {
      root.render(<AgentKitAssistantChat {...baseProps()} />);
    });

    expect(container.textContent).toContain("Summarize my inbox");
  });

  it("copies the active run ID from its action menu", async () => {
    const props = baseProps();
    await mount(props);

    expect(
      container.querySelector("[data-agentkit-active-run-id-copy]"),
    ).toBeNull();

    chatMocks.thread = { ...chatMocks.thread, activeRunIds: ["run-active"] };
    await act(async () => root.render(<AgentKitAssistantChat {...props} />));

    const actions = container.querySelector(
      "[data-agentkit-active-run-id-copy]",
    );
    const actionsTrigger = actions?.querySelector(
      'button[aria-label="agentChat.message.actions"]',
    );
    expect(actionsTrigger).toBeTruthy();
    expect(actionsTrigger?.getAttribute("aria-haspopup")).toBe("menu");
    expect(
      actions?.querySelector(
        'button[aria-label="agentChat.message.copyRequestId"]',
      ),
    ).toBeNull();

    await act(async () => {
      actionsTrigger?.focus();
      actionsTrigger?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "ArrowDown" }),
      );
      await Promise.resolve();
    });

    const menuItems = Array.from(
      document.body.querySelectorAll('[role="menuitem"]'),
    );
    expect(menuItems.map((item) => item.textContent?.trim())).toEqual([
      "agentChat.message.copyRequestId",
    ]);

    await act(async () => {
      menuItems[0]?.click();
      await Promise.resolve();
    });

    expect(chatMocks.writeClipboardText).toHaveBeenCalledWith("run-active");
    const copiedFeedback = container.querySelector(
      '[data-agentkit-active-run-id-copy] [role="status"]',
    );
    expect(copiedFeedback?.textContent).toContain("agentChat.common.copied");
    expect(copiedFeedback?.classList.contains("sr-only")).toBe(false);

    chatMocks.writeClipboardText.mockResolvedValueOnce(false);
    await act(async () => {
      actionsTrigger?.focus();
      actionsTrigger?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "ArrowDown" }),
      );
      await Promise.resolve();
    });
    const retryMenuItem = document.body.querySelector('[role="menuitem"]');
    await act(async () => {
      retryMenuItem?.click();
      await Promise.resolve();
    });
    const failedFeedback = container.querySelector(
      '[data-agentkit-active-run-id-copy] [role="alert"]',
    );
    expect(failedFeedback?.textContent).toContain(
      "agentChat.recovery.copyFailed",
    );
    expect(failedFeedback?.classList.contains("sr-only")).toBe(false);
    expect(
      failedFeedback?.classList.contains(
        "agentkit-active-run-actions-feedback-error",
      ),
    ).toBe(true);
  });

  it("does not duplicate Thinking after the run becomes active", async () => {
    chatMocks.history = { isSubmissionInFlight: true };
    chatMocks.thread.activeRunIds = ["run-active"];
    chatMocks.thread.messages = [
      {
        id: "user-pending",
        role: "user",
        parts: [{ type: "text", text: "Summarize my inbox" }],
        metadata: {},
      },
    ];
    await mount(baseProps());

    expect(container.querySelector(".agent-thinking-indicator")).toBeNull();
  });

  it("keeps the pending announcement when the transcript has no visible user message", async () => {
    chatMocks.history = { isSubmissionInFlight: true };
    chatMocks.thread.messages = [
      {
        id: "assistant-last",
        role: "assistant",
        parts: [{ type: "text", text: "Earlier response" }],
      },
    ];
    await mount(baseProps());

    expect(chatMocks.composerProps.announcePendingSubmission).toBe(true);
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it("gives JS callers a migration error for the removed createAdapter prop", async () => {
    const errors: Error[] = [];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    const props = {
      ...baseProps(),
      createAdapter: vi.fn(),
    } as unknown as AgentKitAssistantChatProps;

    await act(async () => {
      root.render(
        <TestErrorBoundary onError={(error) => errors.push(error)}>
          <AgentKitAssistantChat {...props} />
        </TestErrorBoundary>,
      );
    });

    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toContain("createAdapter prop was removed");
    expect(errors[0]?.message).toContain("agentkit-chat.md");
  });

  function seedFollowup() {
    const suggestion = {
      id: "refine",
      runId: "run-1",
      label: "Refine layout",
      prompt: "Refine the selected design using the agreed responsive layout.",
      metadata: { context: "Use the selected design's spacing decisions." },
    };
    Object.assign(chatMocks.thread, {
      messages: [
        {
          id: "user-1",
          role: "user",
          parts: [{ type: "text", text: "Create a design" }],
        },
        {
          id: "assistant-1",
          role: "assistant",
          status: "complete",
          parts: [{ type: "text", text: "Created." }],
        },
      ],
      runs: { "run-1": { id: "run-1", status: "completed", lastSequence: 3 } },
      suggestions: [suggestion],
      suggestionsUserMessageId: "user-1",
    });
    return suggestion;
  }

  async function useRealComposer(
    startRun: AgentTransport["startRun"] = vi.fn(),
    transportOverrides: Partial<AgentTransport> = {},
  ) {
    const at = "2026-09-28T00:00:00.000Z";
    const subscribeToRun =
      transportOverrides.subscribeToRun ?? async function* () {};
    const client = new AgentKitClient({
      transport: {
        ...transportOverrides,
        capabilities: {
          suggestions: true,
          ...transportOverrides.capabilities,
        },
        getThreadSnapshot: async ({ threadId }) => ({
          id: threadId,
          createdAt: at,
          updatedAt: at,
          messages: chatMocks.thread.messages,
          events: chatMocks.thread.events,
          runs: Object.values(chatMocks.thread.runs).map((run) => ({
            ...run,
            threadId,
            startedAt: at,
            completedAt: at,
          })),
          toolCalls: Object.values(chatMocks.thread.tools),
          suggestions: chatMocks.thread.suggestions,
        }),
        startRun,
        subscribeToRun,
        assertAiSetupReady: async () => undefined,
        cancelRun: transportOverrides.cancelRun ?? (async () => {}),
      },
    });
    await client.loadThread(chatMocks.threadId);
    chatMocks.realComposerController = client;
    chatMocks.readThread = () => client.getThread(chatMocks.threadId);
    return client;
  }

  it("acknowledges a real controller handoff while its run start is pending", async () => {
    const start = Promise.withResolvers<{ runId: string }>();
    const startRun = vi.fn<AgentTransport["startRun"]>(() => start.promise);
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun);
    const ref = createRef<AssistantChatHandle>();
    const results: any[] = [];
    const listener = (event: Event) =>
      results.push((event as CustomEvent).detail);
    window.addEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
    let submission: Promise<AssistantChatSubmitResult> | undefined;
    try {
      await mount(baseProps(), ref);
      await act(async () => {
        submission = ref.current!.sendMessage("Slow run", undefined, {
          submitMessageId: "real-handoff",
        });
        void submission.catch(() => undefined);
        await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
      });
      expect(results).toEqual([
        { submitMessageId: "real-handoff", delivered: true, reason: undefined },
      ]);
      await act(async () => {
        start.resolve({ runId: "run-1" });
        await submission;
      });
      expect(results).toHaveLength(1);
    } finally {
      window.removeEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
      await act(async () => {
        start.resolve({ runId: "run-1" });
        await submission?.catch(() => undefined);
        await client.shutdown();
      });
    }
  });

  describe("Enter while the model choice is pending", () => {
    async function mountPending(
      overrides: Partial<AgentKitAssistantChatProps>,
    ) {
      const startRun = vi.fn<AgentTransport["startRun"]>(async () => ({
        runId: "run-1",
      }));
      chatMocks.useRealChat = true;
      chatMocks.useRealRoot = true;
      const client = await useRealComposer(startRun);
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);
      const render = async (next: Partial<AgentKitAssistantChatProps>) => {
        await act(async () => {
          root.render(
            <React.StrictMode>
              <AgentKitAssistantChat
                {...baseProps({
                  availableModels: [],
                  composerModelSelectionPending: true,
                  ...next,
                })}
              />
            </React.StrictMode>,
          );
        });
      };
      await render(overrides);
      return { client, startRun, render };
    }
    const pressEnter = () =>
      container
        .querySelector(".ProseMirror")
        ?.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
    const sendButton = () =>
      container.querySelector('[data-agent-composer-slot="send-button"]');

    it("keeps the draft and acknowledges, then sends once with the resolved model", async () => {
      const { client, startRun, render } = await mountPending({});
      try {
        await act(async () =>
          chatMocks.composerProps.composerRef.current.setText(
            "Show me revenue by region",
          ),
        );

        await act(async () => pressEnter());

        expect(startRun).not.toHaveBeenCalled();
        expect(sendButton()?.getAttribute("aria-busy")).toBe("true");
        expect(container.querySelector(".ProseMirror")?.textContent).toContain(
          "Show me revenue by region",
        );
        expect(client.getThread(chatMocks.threadId).messages).toEqual([]);

        await render({
          composerModelSelectionPending: false,
          selectedModel: "resolved-model",
          selectedEngine: "resolved-engine",
        });
        await act(async () => {
          await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
        });

        expect(JSON.stringify(startRun.mock.calls[0])).toContain(
          "Show me revenue by region",
        );
        expect(JSON.stringify(startRun.mock.calls[0])).toContain(
          "resolved-model",
        );
        expect(
          client
            .getThread(chatMocks.threadId)
            .messages.filter((message) => message.role === "user"),
        ).toHaveLength(1);
        expect(
          container.querySelector(".ProseMirror")?.textContent,
        ).not.toContain("Show me revenue by region");
      } finally {
        await act(async () => client.shutdown());
      }
    });

    it("sends nothing when the catalog fails and keeps the draft", async () => {
      const { client, startRun, render } = await mountPending({});
      try {
        await act(async () =>
          chatMocks.composerProps.composerRef.current.setText("Keep this"),
        );
        await act(async () => pressEnter());
        await render({
          composerModelSelectionPending: false,
          modelListError: true,
        });

        expect(startRun).not.toHaveBeenCalled();
        expect(sendButton()?.getAttribute("aria-busy")).not.toBe("true");
        expect(container.querySelector(".ProseMirror")?.textContent).toContain(
          "Keep this",
        );
      } finally {
        await act(async () => client.shutdown());
      }
    });

    it("drops the held Enter when the context scope changes", async () => {
      const { client, startRun, render } = await mountPending({
        contextScope: { type: "document", id: "doc-a" },
      });
      try {
        await act(async () =>
          chatMocks.composerProps.composerRef.current.setText("Summarize this"),
        );
        await act(async () => pressEnter());
        await render({
          contextScope: { type: "document", id: "doc-b" },
          composerModelSelectionPending: false,
          selectedModel: "resolved-model",
        });

        expect(startRun).not.toHaveBeenCalled();
        expect(container.querySelector(".ProseMirror")?.textContent).toContain(
          "Summarize this",
        );
      } finally {
        await act(async () => client.shutdown());
      }
    });
  });

  it("keeps Thinking visible after the submitted message lands and before its run starts", async () => {
    const start = Promise.withResolvers<{ runId: string }>();
    const progress = Promise.withResolvers<void>();
    const finish = Promise.withResolvers<void>();
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(() => start.promise, {
      async *subscribeToRun({ threadId, runId }) {
        await progress.promise;
        yield {
          id: "activity-started",
          type: "activity.started",
          threadId,
          runId,
          sequence: 1,
          occurredAt: "2026-09-28T00:00:01.000Z",
          activity: {
            id: "checking-changes",
            kind: "model",
            label: "Checking changes",
            status: "running",
          },
        };
        await finish.promise;
        yield {
          id: "run-completed",
          type: "run.completed",
          threadId,
          runId,
          sequence: 2,
          occurredAt: "2026-09-28T00:00:02.000Z",
        };
      },
    });
    const activityLabels = () =>
      [
        ...container.querySelectorAll(
          "[data-agentkit-current-activity] .agent-running-shimmer",
        ),
      ].map((element) => element.textContent);
    try {
      await mount(baseProps({ showModelSelector: false }));
      const composer = chatMocks.composerProps.composerRef.current;
      await act(async () => composer.setText("Show me the latest changes"));
      const send = container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="send-button"]',
      );
      expect(send?.disabled).toBe(false);
      await act(async () => {
        send?.click();
        await vi.waitFor(() =>
          expect(
            client.getThread(chatMocks.threadId).messages.at(-1)?.role,
          ).toBe("user"),
        );
      });
      expect(container.textContent).toContain("Show me the latest changes");
      expect(activityLabels()).toEqual(["agentChat.status.thinking"]);

      await act(async () => {
        start.resolve({ runId: "run-1" });
        await vi.waitFor(() =>
          expect(client.getThread(chatMocks.threadId).activeRunIds).toEqual([
            "run-1",
          ]),
        );
      });
      expect(activityLabels()).toHaveLength(1);

      await act(async () => {
        progress.resolve();
        await vi.waitFor(() =>
          expect(
            client.getThread(chatMocks.threadId).activities,
          ).toHaveProperty("checking-changes"),
        );
      });
      expect(activityLabels()).toEqual(["Checking changes"]);

      await act(async () => {
        finish.resolve();
        await vi.waitFor(() =>
          expect(
            client.getThread(chatMocks.threadId).runs["run-1"]?.status,
          ).toBe("completed"),
        );
      });
      expect(activityLabels()).toEqual([]);
    } finally {
      await act(async () => {
        start.resolve({ runId: "run-1" });
        progress.resolve();
        finish.resolve();
        await client.shutdown();
      });
    }
  });

  it("announces queued=false for a new chat's first composer send and a later send after the previous run settles", async () => {
    const at = "2026-10-09T00:00:00.000Z";
    const firstFinished = Promise.withResolvers<void>();
    const secondFinished = Promise.withResolvers<void>();
    let runCount = 0;
    const startRun = vi.fn<AgentTransport["startRun"]>(async () => {
      runCount += 1;
      return { runId: `run-${runCount}` };
    });
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun, {
      async *subscribeToRun({ threadId, runId }) {
        await (runId === "run-1"
          ? firstFinished.promise
          : secondFinished.promise);
        yield {
          id: `completed-${runId}`,
          type: "run.completed",
          threadId,
          runId,
          sequence: 1,
          occurredAt: at,
        };
      },
    });
    const events: Array<{
      text: string;
      queued?: boolean;
      threadId?: string | null;
    }> = [];
    onTestFinished(
      subscribeAgentChatComposerSubmit((detail) => events.push(detail)),
    );

    try {
      await mount(baseProps({ showModelSelector: false }));
      const composer = chatMocks.composerProps.composerRef.current;

      await act(async () => composer.setText("Show my calendar"));
      const clickSend = () => {
        const button = container.querySelector<HTMLButtonElement>(
          '[data-agent-composer-slot="send-button"]',
        );
        expect(button).not.toBeNull();
        button?.click();
      };
      await act(async () => {
        clickSend();
        await vi.waitFor(() => expect(startRun).toHaveBeenCalledTimes(1));
      });
      expect(events).toEqual([
        expect.objectContaining({
          text: "Show my calendar",
          threadId: chatMocks.threadId,
          queued: false,
        }),
      ]);

      await act(async () => {
        firstFinished.resolve();
        await vi.waitFor(() =>
          expect(client.getThread(chatMocks.threadId).activeRunIds).toEqual([]),
        );
      });

      await act(async () => composer.setText("Open my Q4 planning doc"));
      await act(async () => {
        clickSend();
        await vi.waitFor(() => expect(startRun).toHaveBeenCalledTimes(2));
      });
      expect(events).toHaveLength(2);
      expect(events[1]).toMatchObject({
        text: "Open my Q4 planning doc",
        threadId: chatMocks.threadId,
        queued: false,
      });
    } finally {
      firstFinished.resolve();
      secondFinished.resolve();
      await act(async () => {
        await client.shutdown();
      });
    }
  });

  it("announces queued=true for a composer send made while a run is active", async () => {
    const at = "2026-10-09T00:00:00.000Z";
    const activeRunFinished = Promise.withResolvers<void>();
    const startRun = vi.fn<AgentTransport["startRun"]>(async () => ({
      runId: "run-active",
    }));
    const queueMessage = vi.fn<NonNullable<AgentTransport["queueMessage"]>>(
      async ({ id, threadId, text }) => ({
        message: {
          id: id ?? "queued-active",
          threadId,
          text,
          createdAt: at,
        },
      }),
    );
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun, {
      capabilities: { messageQueue: true },
      queueMessage,
      async *subscribeToRun({ threadId, runId }) {
        await activeRunFinished.promise;
        yield {
          id: "completed-active",
          type: "run.completed",
          threadId,
          runId,
          sequence: 1,
          occurredAt: at,
        };
      },
    });
    const events: Array<{
      text: string;
      queued?: boolean;
      threadId?: string | null;
    }> = [];
    onTestFinished(
      subscribeAgentChatComposerSubmit((detail) => events.push(detail)),
    );

    try {
      await client.sendMessage({
        threadId: chatMocks.threadId,
        text: "First turn",
      });
      expect(client.getThread(chatMocks.threadId).activeRunIds).toEqual([
        "run-active",
      ]);

      await mount(baseProps({ showModelSelector: false }));
      const composer = chatMocks.composerProps.composerRef.current;
      await act(async () => composer.setText("Also open mail"));
      const send = container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="send-button"]',
      );
      expect(send).not.toBeNull();
      await act(async () => send?.click());

      expect(queueMessage).toHaveBeenCalledOnce();
      expect(events).toEqual([
        expect.objectContaining({
          text: "Also open mail",
          threadId: chatMocks.threadId,
          queued: true,
        }),
      ]);
    } finally {
      activeRunFinished.resolve();
      await act(async () => {
        await client.shutdown();
      });
    }
  });

  it("announces queued=true for a second send made while the first send holds the turn", async () => {
    const at = "2026-10-09T00:00:00.000Z";
    const start = Promise.withResolvers<{ runId: string }>();
    const startRun = vi.fn<AgentTransport["startRun"]>(() => start.promise);
    const queueMessage = vi.fn<NonNullable<AgentTransport["queueMessage"]>>(
      async ({ id, threadId, text }) => ({
        message: {
          id: id ?? "queued-behind-starting",
          threadId,
          text,
          createdAt: at,
        },
      }),
    );
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun, {
      capabilities: { messageQueue: true },
      queueMessage,
    });
    const ref = createRef<AssistantChatHandle>();
    const events: Array<{
      text: string;
      queued?: boolean;
      threadId?: string | null;
    }> = [];
    onTestFinished(
      subscribeAgentChatComposerSubmit((detail) => events.push(detail)),
    );

    let secondSend: Promise<AssistantChatSubmitResult> | undefined;
    try {
      await mount(baseProps({ showModelSelector: false }), ref);
      const composer = chatMocks.composerProps.composerRef.current;
      await act(async () => composer.setText("Show my calendar"));
      const send = container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="send-button"]',
      );
      expect(send).not.toBeNull();
      await act(async () => {
        send?.click();
        await vi.waitFor(() => expect(startRun).toHaveBeenCalledTimes(1));
      });

      await act(async () => {
        secondSend = ref.current?.sendMessage("And open my inbox");
      });

      expect(events).toEqual([
        expect.objectContaining({
          text: "Show my calendar",
          queued: false,
        }),
        expect.objectContaining({
          text: "And open my inbox",
          queued: true,
        }),
      ]);
    } finally {
      start.resolve({ runId: "run-1" });
      await act(async () => {
        await secondSend?.catch(() => undefined);
        await client.shutdown();
      });
    }
  });

  it("announces queued=true when an earlier pending submission precedes a send's own submissionId", async () => {
    const startRun = vi.fn<AgentTransport["startRun"]>(
      () => new Promise<{ runId: string }>(() => undefined),
    );
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun);
    const events: Array<{
      text: string;
      queued?: boolean;
      threadId?: string | null;
    }> = [];
    onTestFinished(
      subscribeAgentChatComposerSubmit((detail) => events.push(detail)),
    );

    const store = agentKitPendingSubmissions(client);
    const earlier = store.begin(chatMocks.threadId, { text: "First turn" });
    const own = store.begin(chatMocks.threadId, { text: "Second turn" });
    try {
      await mount(baseProps({ showModelSelector: false }));
      await act(async () => {
        void chatMocks.composerProps
          .onSubmit("Second turn", [], [], {
            intent: "immediate",
            submissionId: own.id,
          })
          .catch(() => undefined);
      });

      expect(events).toEqual([
        expect.objectContaining({
          text: "Second turn",
          threadId: chatMocks.threadId,
          queued: true,
        }),
      ]);
    } finally {
      own.end();
      earlier.end();
      await act(async () => {
        await client.shutdown();
      });
    }
  });

  it("queues a real composer submission while a run is active", async () => {
    const at = "2026-09-28T00:00:00.000Z";
    const activeRunFinished = Promise.withResolvers<void>();
    const startRun = vi.fn<AgentTransport["startRun"]>(async () => ({
      runId: "run-active",
    }));
    const queueMessage = vi.fn<NonNullable<AgentTransport["queueMessage"]>>(
      async ({ threadId, text }) => ({
        message: {
          id: "queued-1",
          threadId,
          text,
          createdAt: at,
        },
      }),
    );
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun, {
      capabilities: { messageQueue: true },
      queueMessage,
      async *subscribeToRun({ threadId, runId }) {
        await activeRunFinished.promise;
        yield {
          id: "event-run-completed",
          type: "run.completed",
          threadId,
          runId,
          sequence: 1,
          occurredAt: at,
        };
      },
    });

    try {
      await client.sendMessage({
        threadId: chatMocks.threadId,
        text: "Current turn",
      });
      expect(client.getThread(chatMocks.threadId).activeRunIds).toEqual([
        "run-active",
      ]);

      await mount(baseProps({ showModelSelector: false }));
      const composer = chatMocks.composerProps.composerRef.current;
      await act(async () => composer.setText("Next turn"));
      const send = container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="send-button"]',
      )!;
      expect(send.disabled).toBe(false);

      await act(async () => send.click());

      expect(queueMessage).toHaveBeenCalledOnce();
      expect(queueMessage.mock.calls[0]?.[0]).toMatchObject({
        threadId: chatMocks.threadId,
      });
      expect(queueMessage.mock.calls[0][0].text).toBe("Next turn");
      expect(startRun).toHaveBeenCalledOnce();
      expect(
        client
          .getThread(chatMocks.threadId)
          .queuedMessages.map(({ text }) => text),
      ).toEqual(["Next turn"]);
    } finally {
      activeRunFinished.resolve();
      await flush();
    }
  });

  it("shows queued text before deferred readiness and attachment upload finish", async () => {
    const at = "2026-10-09T00:00:00.000Z";
    const activeRunFinished = Promise.withResolvers<void>();
    const readiness = Promise.withResolvers<void>();
    const readinessStarted = Promise.withResolvers<void>();
    const upload = Promise.withResolvers<FilePart[]>();
    const uploadStarted = Promise.withResolvers<void>();
    const startRun = vi.fn<AgentTransport["startRun"]>(async () => ({
      runId: "run-active",
    }));
    const queueMessage = vi.fn<NonNullable<AgentTransport["queueMessage"]>>(
      async ({ id, threadId, text, attachments }) => ({
        message: {
          id: id ?? "queued-prepared",
          threadId,
          text,
          createdAt: at,
          attachments,
        },
      }),
    );
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun, {
      capabilities: {
        attachments: true,
        messageQueue: true,
        uploads: true,
      },
      queueMessage,
      async *subscribeToRun({ threadId, runId }) {
        await activeRunFinished.promise;
        yield {
          id: "event-run-completed",
          type: "run.completed",
          threadId,
          runId,
          sequence: 1,
          occurredAt: at,
        };
      },
    });

    vi.spyOn(client, "uploadFiles").mockImplementation(async () => {
      uploadStarted.resolve();
      return upload.promise;
    });

    try {
      await client.sendMessage({
        threadId: chatMocks.threadId,
        text: "Current turn",
      });
      await mount(baseProps({ showModelSelector: false }));
      vi.spyOn(client, "assertAiSetupReady").mockImplementation(async () => {
        readinessStarted.resolve();
        await readiness.promise;
      });

      let submission!: Promise<unknown>;
      await act(async () => {
        submission = chatMocks.composerProps.onSubmit(
          "Next turn",
          [new File(["notes"], "notes.txt", { type: "text/plain" })],
          [],
          { intent: "queued" },
        );
        await Promise.resolve();
      });

      await readinessStarted.promise;
      const staged = client.getThread(chatMocks.threadId).queuedMessages;
      expect(staged).toEqual([expect.objectContaining({ text: "Next turn" })]);
      expect(staged[0]).not.toHaveProperty("attachments");
      expect(queueMessage).not.toHaveBeenCalled();

      readiness.resolve();
      await uploadStarted.promise;
      expect(client.getThread(chatMocks.threadId).queuedMessages).toEqual([
        expect.objectContaining({ id: staged[0]?.id, text: "Next turn" }),
      ]);
      expect(queueMessage).not.toHaveBeenCalled();

      upload.resolve([
        {
          type: "file",
          name: "notes.txt",
          mediaType: "text/plain",
          url: "https://files.example.test/notes.txt",
        },
      ]);
      await act(async () => submission);

      expect(queueMessage).toHaveBeenCalledOnce();
      expect(queueMessage.mock.calls[0]?.[0]).toMatchObject({
        id: staged[0]?.id,
        attachments: [
          {
            type: "file",
            name: "notes.txt",
            url: "https://files.example.test/notes.txt",
          },
        ],
      });
      expect(queueMessage.mock.calls[0][0].text).toBe("Next turn");
    } finally {
      readiness.resolve();
      upload.resolve([]);
      activeRunFinished.resolve();
      await flush();
    }
  });

  it("uses Cmd-click to send into an active run without a second run-slot send", async () => {
    const at = "2026-09-28T00:00:00.000Z";
    const activeRunFinished = Promise.withResolvers<void>();
    const startRun = vi.fn<AgentTransport["startRun"]>(async () => ({
      runId: "run-active",
    }));
    const queueMessage = vi.fn<NonNullable<AgentTransport["queueMessage"]>>(
      async ({ threadId, text }) => ({
        message: {
          id: "queued-steer",
          threadId,
          text,
          createdAt: at,
        },
      }),
    );
    const steerQueuedMessage = vi.fn<
      NonNullable<AgentTransport["steerQueuedMessage"]>
    >(async () => undefined);
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun, {
      capabilities: { messageQueue: true },
      queueMessage,
      steerQueuedMessage,
      async *subscribeToRun({ threadId, runId }) {
        await activeRunFinished.promise;
        yield {
          id: "event-run-completed",
          type: "run.completed",
          threadId,
          runId,
          sequence: 1,
          occurredAt: at,
        };
      },
    });

    try {
      await client.sendMessage({
        threadId: chatMocks.threadId,
        text: "Current turn",
      });
      await mount(baseProps({ showModelSelector: false }));
      await act(async () =>
        chatMocks.composerProps.composerRef.current.setText("Steer this turn"),
      );
      const send = container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="send-button"]',
      )!;

      await act(async () => {
        send.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            metaKey: true,
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(queueMessage).toHaveBeenCalledOnce();
      // The queued payload never asks the server to stop the run.
      expect(queueMessage.mock.calls[0]?.[0]).not.toHaveProperty(
        "interruptActiveRun",
      );
      expect(steerQueuedMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: chatMocks.threadId,
          messageId: "queued-steer",
          deliverInActiveRun: true,
        }),
        expect.anything(),
      );
      expect(steerQueuedMessage.mock.calls[0]?.[0]).not.toHaveProperty(
        "interruptActiveRun",
      );
      expect(startRun).toHaveBeenCalledOnce();
      expect(client.getThread(chatMocks.threadId).queuedMessages).toEqual([]);
    } finally {
      activeRunFinished.resolve();
      await flush();
    }
  });

  it("delivers a row queued during a run into that run from Send now", async () => {
    const at = "2026-10-24T00:00:00.000Z";
    const activeRunFinished = Promise.withResolvers<void>();
    const startRun = vi.fn<AgentTransport["startRun"]>(async () => ({
      runId: "run-active",
    }));
    const queueMessage = vi.fn<NonNullable<AgentTransport["queueMessage"]>>(
      async ({ id, threadId, text }) => ({
        message: { id: id ?? "queued-lee", threadId, text, createdAt: at },
      }),
    );
    const steerQueuedMessage = vi.fn<
      NonNullable<AgentTransport["steerQueuedMessage"]>
    >(async () => undefined);
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun, {
      capabilities: { messageQueue: true },
      queueMessage,
      steerQueuedMessage,
      async *subscribeToRun({ threadId, runId }) {
        await activeRunFinished.promise;
        yield {
          id: "event-run-completed",
          type: "run.completed",
          threadId,
          runId,
          sequence: 1,
          occurredAt: at,
        };
      },
    });

    try {
      await mount(baseProps({ showModelSelector: false }));
      const composer = chatMocks.composerProps.composerRef.current;
      // The run starts from the composer, as it does for a person.
      await act(async () => composer.setText("Greet everyone"));
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-agent-composer-slot="send-button"]',
          )!
          .click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      await flush();
      await flush();
      expect(client.getThread(chatMocks.threadId).activeRunIds).toEqual([
        "run-active",
      ]);
      await act(async () => composer.setText("Also greet Lee."));
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            '[data-agent-composer-slot="send-button"]',
          )!
          .click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      await flush();
      expect(queueMessage).toHaveBeenCalledOnce();

      const sendNow = [
        ...container.querySelectorAll<HTMLButtonElement>(
          '[data-agent-message-queue-row="true"] button',
        ),
      ].find((button) => button.textContent === "agentChat.queue.sendNow");
      expect(sendNow?.disabled).toBe(false);
      await act(async () => {
        sendNow!.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      await flush();

      expect(steerQueuedMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: chatMocks.threadId,
          messageId: queueMessage.mock.calls[0]![0].id ?? "queued-lee",
          deliverInActiveRun: true,
        }),
        expect.anything(),
      );
      expect(startRun).toHaveBeenCalledOnce();
    } finally {
      activeRunFinished.resolve();
      await flush();
    }
  });

  it.each(["queues", "starts"])("%s a waiting draft", async (outcome) => {
    const at = "2026-10-24T00:00:00.000Z";
    const started = Promise.withResolvers<{ runId: string }>();
    const followup = Promise.withResolvers<{ runId: string }>();
    const startRun = vi.fn<AgentTransport["startRun"]>(() => followup.promise);
    startRun.mockImplementationOnce(() => started.promise);
    const activeRunFinished = Promise.withResolvers<void>();
    const queueMessage = vi.fn<NonNullable<AgentTransport["queueMessage"]>>(
      async ({ id, threadId, text }) => ({
        message: { id: id ?? "queued-lee", threadId, text, createdAt: at },
      }),
    );
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun, {
      capabilities: { messageQueue: true },
      queueMessage,
      async *subscribeToRun({ threadId, runId }) {
        await activeRunFinished.promise;
        yield {
          id: "event-run-completed",
          type: "run.completed",
          threadId,
          runId,
          sequence: 1,
          occurredAt: at,
        };
      },
    });
    const editor = () =>
      container.querySelector<HTMLElement>('[contenteditable="true"]')!;
    const pressEnter = () =>
      act(async () => {
        editor().dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Enter",
            bubbles: true,
            cancelable: true,
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    const queuedRows = () =>
      [
        ...container.querySelectorAll<HTMLElement>(
          '[data-agent-message-queue-row="true"]',
        ),
      ].map((row) => row.textContent ?? "");

    // The live host counts every dispatch as in flight until it returns.
    let inFlight = 0;
    chatMocks.history = {
      get isSubmissionInFlight() {
        return outcome === "queues" && inFlight > 0;
      },
      beginSubmission: vi.fn(async () => {
        inFlight += 1;
        let released = false;
        return () => {
          if (!released) inFlight -= 1;
          released = true;
        };
      }),
    };

    async function verifyImmediateFollowup(reservationId: string) {
      await act(async () => {
        started.reject(new Error("First run failed to start"));
        await vi.waitFor(() => expect(startRun).toHaveBeenCalledTimes(2));
      });
      await flush();

      const thread = client.getThread(chatMocks.threadId);
      expect(thread.activeRunIds).toEqual([]);
      expect(queuedRows()).toEqual([]);
      expect(queueMessage).not.toHaveBeenCalled();
      expect(thread.messages.at(-1)).toMatchObject({
        id: reservationId,
        parts: [{ type: "text", text: "Also greet Lee." }],
      });
      expect(
        Array.from(
          container.querySelectorAll(
            "[data-agentkit-current-activity] .agent-running-shimmer",
          ),
          (element) => element.textContent,
        ),
      ).toEqual(["agentChat.status.thinking"]);
      await act(async () => followup.resolve({ runId: "run-follow-up" }));
      expect(client.getThread(chatMocks.threadId).activeRunIds).toEqual([
        "run-follow-up",
      ]);
    }

    try {
      await mount(baseProps({ showModelSelector: false }));
      const composer = chatMocks.composerProps.composerRef.current;
      await act(async () => composer.setText("Greet everyone"));
      await pressEnter();
      expect(startRun).toHaveBeenCalledOnce();
      expect(inFlight).toBe(1);
      expect(
        container.querySelector('[data-agent-composer-slot="stop-button"]'),
      ).not.toBeNull();

      await act(async () => composer.setText("Also greet Lee."));
      await pressEnter();
      await flush();

      expect(editor().textContent).toBe("");
      expect(queuedRows()).toEqual([
        expect.stringContaining("Also greet Lee."),
      ]);
      expect(queuedRows()[0]).not.toContain("Connection status is unknown");
      expect(startRun).toHaveBeenCalledOnce();

      const reservation = client.getThread(chatMocks.threadId)
        .queuedMessages[0];
      if (outcome === "starts") {
        await verifyImmediateFollowup(reservation.id);
        return;
      }

      await act(async () => started.resolve({ runId: "run-active" }));
      await flush();
      await flush();

      expect(queueMessage).toHaveBeenCalledOnce();
      expect(queueMessage.mock.calls[0][0].text).toBe("Also greet Lee.");
      expect(startRun).toHaveBeenCalledOnce();
      expect(queuedRows()).toEqual([
        expect.stringContaining("Also greet Lee."),
      ]);
      expect(inFlight).toBe(0);
    } finally {
      started.resolve({ runId: "run-active" });
      followup.resolve({ runId: "run-follow-up" });
      activeRunFinished.resolve();
      await flush();
    }
  });

  it("queues a draft sent while the first send is still in its preflight", async () => {
    const at = "2026-10-24T00:00:00.000Z";
    const firstReadiness = Promise.withResolvers<void>();
    let firstReadinessStarted = false;
    let inFlight = 0;
    // The first dispatch waits in the host's own preflight, before any send.
    chatMocks.history = {
      get isSubmissionInFlight() {
        return inFlight > 0;
      },
      beginSubmission: vi.fn(async () => {
        const first = inFlight === 0 && !firstReadinessStarted;
        firstReadinessStarted = true;
        inFlight += 1;
        if (first) await firstReadiness.promise;
        let released = false;
        return () => {
          if (!released) inFlight -= 1;
          released = true;
        };
      }),
    };
    const startRun = vi.fn<AgentTransport["startRun"]>(async () => ({
      runId: "run-active",
    }));
    const activeRunFinished = Promise.withResolvers<void>();
    const queueMessage = vi.fn<NonNullable<AgentTransport["queueMessage"]>>(
      async ({ id, threadId, text }) => ({
        message: { id: id ?? "queued-lee", threadId, text, createdAt: at },
      }),
    );
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun, {
      capabilities: { messageQueue: true },
      queueMessage,
      async *subscribeToRun({ threadId, runId }) {
        await activeRunFinished.promise;
        yield {
          id: "event-run-completed",
          type: "run.completed",
          threadId,
          runId,
          sequence: 1,
          occurredAt: at,
        };
      },
    });
    const editor = () =>
      container.querySelector<HTMLElement>('[contenteditable="true"]')!;
    const pressEnter = () =>
      act(async () => {
        editor().dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Enter",
            bubbles: true,
            cancelable: true,
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

    try {
      await mount(baseProps({ showModelSelector: false }));
      const composer = chatMocks.composerProps.composerRef.current;
      await act(async () => composer.setText("Greet everyone"));
      await pressEnter();
      expect(startRun).not.toHaveBeenCalled();

      await act(async () => composer.setText("Also greet Lee."));
      await pressEnter();
      await flush();

      expect(editor().textContent).toBe("");
      expect(client.getThread(chatMocks.threadId).queuedMessages).toEqual([
        expect.objectContaining({ text: "Also greet Lee." }),
      ]);

      await act(async () => firstReadiness.resolve());
      await flush();
      await flush();

      expect(startRun).toHaveBeenCalledOnce();
      const parts = startRun.mock.calls[0][0].messages.at(-1)?.parts;
      expect(parts).toHaveLength(1);
      expect(parts?.[0]?.type).toBe("text");
      if (parts?.[0]?.type !== "text") throw new Error("Expected text part");
      expect(parts[0].text).toBe("Greet everyone");
      expect(queueMessage).toHaveBeenCalledOnce();
      expect(queueMessage.mock.calls[0][0].text).toBe("Also greet Lee.");
    } finally {
      firstReadiness.resolve();
      activeRunFinished.resolve();
      await flush();
    }
  });

  it("closes the real editor to typing while AI setup is missing", async () => {
    chatMocks.useRealChat = true;
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    await useRealComposer();
    await mount(baseProps({ showModelSelector: false }));

    expect(container.querySelector('[contenteditable="false"]')).not.toBeNull();
    expect(container.querySelector('[contenteditable="true"]')).toBeNull();
    expect(
      container
        .querySelector('[role="textbox"]')
        ?.getAttribute("aria-disabled"),
    ).toBe("true");
  });

  it("keeps the real editor editable while a submission is in flight", async () => {
    chatMocks.useRealChat = true;
    chatMocks.history = { isSubmissionInFlight: true };
    await useRealComposer();
    await mount(baseProps({ showModelSelector: false }));

    const editor = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    );
    expect(editor).not.toBeNull();
    expect(chatMocks.composerProps.submissionDisabled).toBe(true);

    await act(async () =>
      chatMocks.composerProps.composerRef.current.setText("Keep this draft"),
    );
    expect(editor?.textContent).toBe("Keep this draft");
    expect(
      container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="send-button"]',
      )?.disabled,
    ).toBe(true);
  });

  it.each(["default", "compact"] as const)(
    "clears the real %s composer before startRun resolves and preserves the next draft",
    async (composerLayoutVariant) => {
      const started = Promise.withResolvers<{ runId: string }>();
      const startRun = vi.fn(() => started.promise);
      chatMocks.useRealChat = true;
      const client = await useRealComposer(startRun);
      try {
        const props = baseProps({
          composerLayoutVariant,
          showModelSelector: false,
        });
        const openThread = vi.spyOn(client, "openThread");
        chatMocks.useRealRoot = true;
        await mount(props);
        container.style.width =
          composerLayoutVariant === "compact" ? "320px" : "960px";
        const composer = chatMocks.composerProps.composerRef.current;
        const editor = container.querySelector<HTMLElement>(
          '[contenteditable="true"]',
        )!;
        expect(editor).not.toBeNull();
        await act(async () => composer.setText("First prompt"));
        const send = container.querySelector<HTMLButtonElement>(
          '[data-agent-composer-slot="send-button"]',
        )!;
        expect(send.disabled).toBe(false);
        await act(async () => send.click());
        await flush();

        expect(startRun).toHaveBeenCalledOnce();
        expect(
          container.querySelector('.agentkit-message[data-role="user"]')
            ?.textContent,
        ).toContain("First prompt");
        expect(client.getThread(chatMocks.threadId).activeRunIds).toEqual([]);
        expect(editor.textContent).toBe("");

        await act(async () =>
          root.render(<AgentKitAssistantChat {...props} isNewThread={false} />),
        );
        await flush();

        expect(chatMocks.rootProps.load).toBe("manual");
        expect(openThread).not.toHaveBeenCalled();
        expect(
          container
            .querySelector<HTMLElement>("[contenteditable]")
            ?.getAttribute("contenteditable"),
        ).toBe("true");
        await act(async () => composer.setText("Next draft"));
        await act(async () => started.resolve({ runId: "run-latency" }));

        expect(editor.textContent).toBe("Next draft");
        expect(chatMocks.composerProps.initialText).toBe("Next draft");
        expect(startRun).toHaveBeenCalledOnce();
        expect(client.getThread(chatMocks.threadId).messages).toHaveLength(1);
      } finally {
        await act(async () => started.resolve({ runId: "run-latency" }));
      }
    },
  );

  it.each([undefined, "hidden"] as const)(
    "owns follow-up rendering with the real composer (placement: %s)",
    async (suggestionPlacement) => {
      const suggestion = seedFollowup();
      await useRealComposer();
      const props = baseProps({
        suggestionPlacement,
        showModelSelector: false,
      });
      chatMocks.omitSuggestionsSlot = true;
      await mount(props);
      const rows = () =>
        container.querySelectorAll(
          ".agentkit-host-suggestions, .agentkit-suggestions",
        );
      const chips = () =>
        [...container.querySelectorAll("button")].filter(
          (button) => button.textContent === suggestion.label,
        );
      const expected = suggestionPlacement === "hidden" ? 0 : 1;
      expect(rows()).toHaveLength(expected + 1);
      expect(chips()).toHaveLength(expected + 1);

      const hostSuggestions = container.querySelector(
        ".agentkit-host-suggestions",
      );
      if (suggestionPlacement === "hidden") {
        expect(
          container.querySelector("[data-agentkit-host-suggestions-slot]"),
        ).toBeNull();
      } else {
        const slot = hostSuggestions?.parentElement;
        expect(slot?.getAttribute("data-agentkit-host-suggestions-slot")).toBe(
          "true",
        );
        expect(
          slot?.parentElement?.classList.contains("agentkit-host-composer"),
        ).toBe(true);
        expect(
          slot?.nextElementSibling?.querySelector(
            '[data-agent-composer-slot="root"]',
          ),
        ).not.toBeNull();
        expect(
          hostSuggestions?.querySelector('[data-agent-suggestion-track="true"]')
            ?.className,
        ).toContain("flex-nowrap");
        // A visible caption names the chip group.
        const title = hostSuggestions?.querySelector(
          '[data-agent-suggestion-title="true"]',
        );
        expect(title?.textContent).toBe("agentChat.composer.suggestedActions");
        expect(
          hostSuggestions
            ?.closest("[aria-labelledby]")
            ?.getAttribute("aria-labelledby") ??
            hostSuggestions?.getAttribute("aria-labelledby"),
        ).toBe(title?.id);
      }

      chatMocks.omitSuggestionsSlot = false;
      await act(async () => root.render(<AgentKitAssistantChat {...props} />));

      expect(rows()).toHaveLength(expected);
      expect(chips()).toHaveLength(expected);
      expect(container.querySelector(".agentkit-suggestions")).toBeNull();
      expect(
        chatMocks.realComposerController!.getThread(chatMocks.threadId)
          .suggestions,
      ).toEqual([suggestion]);
    },
  );

  it("wraps host suggestions onto more lines when asked", async () => {
    seedFollowup();
    await useRealComposer();
    chatMocks.omitSuggestionsSlot = true;
    await mount(baseProps({ suggestionLayout: "wrap" }));

    const slot = container.querySelector(
      "[data-agentkit-host-suggestions-slot]",
    );
    expect(slot?.getAttribute("data-agentkit-host-suggestions-layout")).toBe(
      "wrap",
    );
    expect(
      slot?.querySelector('[data-agent-suggestion-track="true"]')?.className,
    ).toContain("flex-wrap");
  });

  describe("settling", () => {
    it("says it has settled once its first suggestions are in", async () => {
      chatMocks.dynamicSuggestionsLoading = true;
      const onSettledChange = vi.fn();
      const props = baseProps({
        suggestionPlacement: "context-chips",
        onSettledChange,
      });
      await mount(props);
      expect(onSettledChange).toHaveBeenLastCalledWith(false);

      chatMocks.dynamicSuggestionsLoading = false;
      await act(async () => root.render(<AgentKitAssistantChat {...props} />));
      expect(onSettledChange).toHaveBeenLastCalledWith(true);
    });

    it("waits for a restored thread", async () => {
      chatMocks.history = { isRestoring: true };
      const onSettledChange = vi.fn();
      await mount(baseProps({ onSettledChange }));

      expect(onSettledChange).toHaveBeenLastCalledWith(false);
    });

    it("waits to hear whether it can chat", async () => {
      chatMocks.readiness = {
        canChat: false,
        missing: false,
        state: "unknown",
      };
      const onSettledChange = vi.fn();
      await mount(baseProps({ onSettledChange }));

      expect(onSettledChange).toHaveBeenLastCalledWith(false);
    });

    it("does not wait for suggestions it shows only after the agent replies", async () => {
      chatMocks.dynamicSuggestionsLoading = true;
      const onSettledChange = vi.fn();
      await mount(
        baseProps({
          suggestionPlacement: "context-chips",
          suggestionVisibility: "after-agent-response",
          onSettledChange,
        }),
      );

      expect(onSettledChange).toHaveBeenLastCalledWith(true);
    });

    it("does not wait for suggestions it will not show", async () => {
      chatMocks.dynamicSuggestionsLoading = true;
      const onSettledChange = vi.fn();
      await mount(
        baseProps({ suggestionPlacement: "hidden", onSettledChange }),
      );

      expect(onSettledChange).toHaveBeenLastCalledWith(true);
    });

    it("leaves it to the chat in view", async () => {
      const onSettledChange = vi.fn();
      await mount(baseProps({ isActiveComposer: false, onSettledChange }));

      expect(onSettledChange).not.toHaveBeenCalled();
    });
  });

  it("disables host suggestions while async submission is pending", async () => {
    const suggestion = seedFollowup();
    await mount(baseProps());
    const chips = () =>
      [...container.querySelectorAll("button")].filter(
        (button) => button.textContent === suggestion.label,
      );
    expect(chips().length).toBeGreaterThan(0);
    expect(chips().some((button) => button.disabled)).toBe(false);

    await act(async () => {
      chatMocks.composerProps.onSubmissionPendingChange(true);
    });

    expect(chips().every((button) => button.disabled)).toBe(true);

    await act(async () => {
      chatMocks.composerProps.onSubmissionPendingChange(false);
    });
    expect(chips().every((button) => !button.disabled)).toBe(true);
  });

  it("reserves the follow-up row while suggestions are unavailable", async () => {
    seedFollowup();
    chatMocks.thread = { ...chatMocks.thread, suggestions: [] };
    await useRealComposer();
    const props = baseProps({ showModelSelector: false });
    await mount(props);

    const slot = container.querySelector(
      "[data-agentkit-host-suggestions-slot]",
    );
    expect(slot).not.toBeNull();
    expect(slot?.querySelector(".agentkit-host-suggestions")).toBeNull();
  });

  it.each([undefined, "context-chips", "after-composer", "hidden"] as const)(
    "preserves initial starters with the real composer (placement: %s)",
    async (suggestionPlacement) => {
      chatMocks.renderEmptyState = true;
      await useRealComposer();
      await mount(
        baseProps({
          centerComposerWhenEmpty: true,
          suggestionPlacement,
          suggestions: ["Static starter"],
          showModelSelector: false,
        }),
      );
      const chips = [...container.querySelectorAll("button")].filter(
        (button) => button.textContent === "Static starter",
      );
      expect(chips).toHaveLength(suggestionPlacement === "hidden" ? 0 : 1);
      expect(container.querySelector(".agentkit-suggestions")).toBeNull();
    },
  );

  it("drops a docked chat's suggestion row while the setup card shows, so the card meets the composer", async () => {
    chatMocks.renderEmptyState = true;
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    await useRealComposer();
    await mount(
      baseProps({
        suggestionPlacement: "context-chips",
        suggestions: ["Static starter"],
        showModelSelector: false,
      }),
    );

    expect(
      container.querySelector("[data-agentkit-host-suggestions-slot]"),
    ).toBeNull();
    const card = container.querySelector('[data-testid="builder-setup-card"]');
    expect(card).not.toBeNull();
    expect(
      card?.nextElementSibling?.querySelector(
        '[data-agent-composer-slot="root"]',
      ),
    ).not.toBeNull();
  });

  it("puts a docked chat's starters on one line in the row above the composer", async () => {
    chatMocks.renderEmptyState = true;
    await useRealComposer();
    await mount(
      baseProps({
        suggestionPlacement: "context-chips",
        suggestions: ["Static starter"],
        showModelSelector: false,
      }),
    );
    const chip = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Static starter",
    );
    const slot = chip?.closest("[data-agentkit-host-suggestions-slot]");
    expect(slot).not.toBeNull();
    expect(chip?.closest(".agentkit-transcript")).toBeNull();
    expect(
      slot?.nextElementSibling?.querySelector(
        '[data-agent-composer-slot="root"]',
      ),
    ).not.toBeNull();
    expect(
      slot?.querySelector('[data-agent-suggestion-track="true"]')?.className,
    ).toContain("flex-nowrap");
  });

  it.each([false, { getSuggestions: () => ["Heuristic fallback"] }])(
    "uses runtime follow-ups independently of initial dynamicSuggestions=%j",
    async (dynamicSuggestions) => {
      const suggestion = seedFollowup();
      await mount(
        baseProps({ suggestions: ["Static starter"], dynamicSuggestions }),
      );
      expect(chatMocks.suggestionBarProps.suggestions).toEqual([
        expect.objectContaining(suggestion),
      ]);
      expect(chatMocks.dynamicSuggestionOptions.enabled).toBe(false);
      expect(container.textContent).not.toContain("Static starter");
      expect(container.textContent).not.toContain("Heuristic fallback");
    },
  );

  it.each(["running", "awaiting_approval", "failed", "cancelled", "empty"])(
    "never falls back to static chips after a %s turn",
    async (status) => {
      seedFollowup();
      if (status === "empty") chatMocks.thread.suggestions = [];
      else chatMocks.thread.runs["run-1"].status = status;
      await mount(
        baseProps({
          suggestionPlacement: "context-chips",
          suggestions: ["Static starter"],
        }),
      );
      expect(
        container.querySelector('[data-testid="agentkit-suggestion-bar"]'),
      ).toBeNull();
      expect(chatMocks.dynamicSuggestionOptions.enabled).toBe(false);
    },
  );

  it("submits a chip's full prompt, local files, and fresh provider/integration context through the normal composer", async () => {
    const suggestion = seedFollowup();
    const items = [
      {
        key: "design-reference",
        title: "Reference",
        context: "Old design snapshot",
      },
      { key: "figma", title: "Figma", context: "Old invocation grant" },
    ];
    const prepared = [
      { ...items[0], context: "Fresh authorized design snapshot" },
      { ...items[1], context: "Fresh authorized Figma invocation" },
    ];
    const context: AssistantChatComposerContext = {
      menuItems: [],
      contextItems: items,
      onRemoveContextItem: vi.fn(),
      prepareSubmission: vi.fn(async () => prepared),
      submissionAccepted: vi.fn(),
    };
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) => children(context);
    const file = new File(["image"], "reference.png", { type: "image/png" });
    chatMocks.control.uploadFiles.mockResolvedValueOnce([
      {
        type: "file",
        name: file.name,
        mediaType: file.type,
        url: "https://files.example.test/reference.png",
      },
    ]);
    chatMocks.pendingFiles = [file];
    chatMocks.pendingReferences = [{ type: "file", path: "/reference.md" }];
    await mount(baseProps({ composerContextProvider: Provider }));
    const button = [...container.querySelectorAll("button")].find(
      (item) => item.textContent === suggestion.label,
    )!;
    await act(async () => button.click());
    await flush();
    expect(context.prepareSubmission).toHaveBeenCalledExactlyOnceWith(items);
    expect(chatMocks.control.uploadFiles).toHaveBeenCalledOnce();
    expect(chatMocks.control.sendMessage).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        text: expect.stringContaining(suggestion.prompt),
        metadata: expect.objectContaining({
          suggestion: expect.objectContaining(suggestion),
          references: [{ type: "file", path: "/reference.md" }],
        }),
      }),
    );
    const sent = chatMocks.control.sendMessage.mock.calls[0][0] as any;
    expect(sent.text).toContain("Fresh authorized design snapshot");
    expect(sent.text).toContain("Fresh authorized Figma invocation");
    expect(sent.text).not.toContain("Old design snapshot");
    expect(context.submissionAccepted).toHaveBeenCalledExactlyOnceWith(
      prepared,
    );
    expect(chatMocks.pendingFiles).toEqual([]);
    expect(chatMocks.threadId).toBe("thread-1");
  });

  it.each(["permission", "send", "thread", "disabled"])(
    "preserves chip draft context after %s blocks submission",
    async (failure) => {
      const suggestion = seedFollowup();
      const items = [
        {
          key: "figma",
          title: "Figma",
          context: "Selected provider reference",
        },
      ];
      const pending = Promise.withResolvers<typeof items>();
      const context: AssistantChatComposerContext = {
        menuItems: [],
        contextItems: items,
        onRemoveContextItem: vi.fn(),
        prepareSubmission: vi.fn(() => pending.promise),
        submissionAccepted: vi.fn(),
      };
      const Provider = ({
        children,
      }: AssistantChatComposerContextProviderProps) => children(context);
      const props = baseProps({ composerContextProvider: Provider });
      const file = new File(["image"], "keep.png", { type: "image/png" });
      chatMocks.pendingFiles = [file];
      if (failure === "send")
        chatMocks.control.sendMessage.mockRejectedValueOnce(
          new Error("Send failed"),
        );
      await mount(props);
      await act(async () =>
        chatMocks.composerProps.onTextChange("Keep this draft"),
      );
      const button = [...container.querySelectorAll("button")].find(
        (item) => item.textContent === suggestion.label,
      )!;
      await act(async () => button.click());
      expect(context.prepareSubmission).toHaveBeenCalledOnce();
      if (failure === "thread") {
        chatMocks.threadId = "thread-2";
        await act(async () =>
          root.render(<AgentKitAssistantChat {...props} threadId="thread-2" />),
        );
      }
      if (failure === "disabled")
        await act(async () =>
          root.render(<AgentKitAssistantChat {...props} composerDisabled />),
        );
      await act(async () => {
        if (failure === "permission")
          pending.reject(new Error("Grant revoked"));
        else pending.resolve(items);
      });
      await flush();
      expect(context.submissionAccepted).not.toHaveBeenCalled();
      expect(chatMocks.pendingFiles).toEqual([file]);
      expect(context.contextItems).toEqual(items);
      if (failure !== "send")
        expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
      if (failure !== "thread")
        expect(chatMocks.composerProps.initialText).toBe("Keep this draft");
    },
  );

  it("retains selected context and local files when the chip's thread changes during upload", async () => {
    const suggestion = seedFollowup();
    const items = [
      { key: "figma", title: "Figma", context: "Authorized reference" },
    ];
    const context: AssistantChatComposerContext = {
      menuItems: [],
      contextItems: items,
      onRemoveContextItem: vi.fn(),
      prepareSubmission: vi.fn(async () => items),
      submissionAccepted: vi.fn(),
    };
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) => children(context);
    const props = baseProps({ composerContextProvider: Provider });
    const file = new File(["image"], "keep.png", { type: "image/png" });
    chatMocks.pendingFiles = [file];
    const uploading = Promise.withResolvers<FilePart[]>();
    chatMocks.control.uploadFiles.mockReturnValueOnce(uploading.promise);
    await mount(props);
    await act(async () =>
      [...container.querySelectorAll("button")]
        .find((item) => item.textContent === suggestion.label)!
        .click(),
    );
    expect(context.prepareSubmission).toHaveBeenCalledOnce();
    expect(chatMocks.control.uploadFiles).toHaveBeenCalledOnce();
    chatMocks.threadId = "thread-2";
    await act(async () =>
      root.render(<AgentKitAssistantChat {...props} threadId="thread-2" />),
    );
    await act(async () =>
      uploading.resolve([
        {
          type: "file",
          name: "keep.png",
          mediaType: "image/png",
          url: "https://files.example.test/keep.png",
        },
      ]),
    );
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(context.submissionAccepted).not.toHaveBeenCalled();
    expect(chatMocks.pendingFiles).toEqual([file]);
  });

  it("locks the submission only while dispatching the message", async () => {
    const release = vi.fn();
    chatMocks.history = {
      isSubmissionInFlight: false,
      beginSubmission: vi.fn(async () => {
        chatMocks.history.isSubmissionInFlight = true;
        return release;
      }),
    };
    const props = baseProps();
    await mount(props);
    expect(chatMocks.history.beginSubmission).not.toHaveBeenCalled();
    await act(async () => root.render(<AgentKitAssistantChat {...props} />));
    expect(chatMocks.composerProps.disabled).toBe(false);
    expect(chatMocks.history.beginSubmission).not.toHaveBeenCalled();
    await act(async () =>
      chatMocks.composerProps.onSubmit("Send", [], [], { intent: "immediate" }),
    );
    expect(chatMocks.history.beginSubmission).toHaveBeenCalledOnce();
    expect(release).toHaveBeenCalledOnce();
  });

  it("revalidates captured app context separately from ambient context and acknowledges only accepted sends", async () => {
    const item = {
      key: "app-reference",
      title: "Reference",
      context: "Captured source",
    };
    const prepared = [{ ...item, context: "Fresh source" }];
    const context: AssistantChatComposerContext = {
      menuItems: [{ id: "reference", label: "Reference", onSelect: vi.fn() }],
      contextItems: [item],
      onRemoveContextItem: vi.fn(),
      onRetryContextItem: vi.fn(),
      onInspectContextItem: vi.fn(),
      dialogs: <div data-app-dialog="true" />,
      prepareSubmission: vi.fn(async () => prepared),
      submissionAccepted: vi.fn(),
    };
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) => children(context);
    const ref = createRef<AssistantChatHandle>();
    const props = baseProps({
      composerContextProvider: Provider,
      plusMenuMode: "full",
    });
    await mount(props, ref);
    const ambient = {
      key: "ambient",
      title: "Selection",
      context: "Core selection",
    };
    await act(async () => ref.current!.setComposerContextItem(ambient));
    expect(chatMocks.composerProps.contextItems).toEqual([
      { ...ambient, stagingId: expect.any(String) },
      item,
    ]);
    expect(chatMocks.composerProps.contextMenuItems).toBe(context.menuItems);
    expect(chatMocks.composerProps.onInspectContextItem).toBeUndefined();
    expect(chatMocks.composerProps.plusMenuMode).toBe("full");
    expect(container.querySelector("[data-app-dialog]")).not.toBeNull();
    await act(async () => chatMocks.composerProps.onRetryContextItem(item.key));
    expect(context.onRetryContextItem).toHaveBeenCalledWith(item.key);
    expect(context.onInspectContextItem).not.toHaveBeenCalled();
    const accepted = Promise.withResolvers<void>();
    chatMocks.control.sendMessage.mockImplementationOnce(
      () => accepted.promise,
    );
    let submit!: Promise<void>;
    await act(async () => {
      submit = chatMocks.composerProps.onSubmit("Use the source", [], [], {
        intent: "immediate",
        contextItems: chatMocks.composerProps.contextItems,
      });
      await Promise.resolve();
    });
    expect(context.prepareSubmission).toHaveBeenCalledWith([item]);
    expect(context.submissionAccepted).not.toHaveBeenCalled();
    const laterItem = {
      key: "later-reference",
      title: "Later",
      context: "Not submitted",
    };
    context.contextItems = [item, laterItem];
    await act(async () =>
      root.render(<AgentKitAssistantChat {...props} ref={ref} />),
    );
    await act(async () => {
      accepted.resolve();
      await submit;
    });
    expect(chatMocks.control.sendMessage.mock.calls[0]?.[0].text).toContain(
      "Core selection",
    );
    expect(chatMocks.control.sendMessage.mock.calls[0]?.[0].text).toContain(
      "Fresh source",
    );
    expect(chatMocks.control.sendMessage.mock.calls[0]?.[0].text).not.toContain(
      "Captured source",
    );
    expect(chatMocks.control.sendMessage.mock.calls[0]?.[0].text).not.toContain(
      "Not submitted",
    );
    expect(context.submissionAccepted).toHaveBeenCalledExactlyOnceWith(
      prepared,
    );
    expect(vi.mocked(context.submissionAccepted).mock.calls[0]?.[0]).toBe(
      prepared,
    );
    expect(chatMocks.composerProps.contextItems).toContain(laterItem);
    await act(async () =>
      chatMocks.composerProps.onRemoveContextItem(item.key),
    );
    expect(context.onRemoveContextItem).toHaveBeenCalledWith(item.key);
  });

  it("keeps staged prefill context in its target thread", async () => {
    const ref = createRef<AssistantChatHandle>();
    const props = baseProps();
    await mount(props, ref);

    await act(async () =>
      ref.current!.setComposerContextItem(
        {
          key: "agent-chat-prefill-context",
          title: "Active app context",
          context: "Selected rows: a, b",
        },
        { focus: false, threadScoped: true },
      ),
    );

    const staged = {
      key: "agent-chat-prefill-context:thread-1",
      title: "Active app context",
      context: "Selected rows: a, b",
      targetThreadId: "thread-1",
      stagingId: expect.any(String),
    };
    expect(
      (
        chatMocks.appState.get("agent-chat-context") as {
          items: unknown[];
        }
      ).items,
    ).toEqual([staged]);
    expect(chatMocks.contextItems).toEqual([staged]);
    expect(chatMocks.composerProps.contextItems).toEqual([staged]);

    await act(async () =>
      ref.current!.removeComposerContextItem("agent-chat-prefill-context", {
        threadScoped: true,
      }),
    );
    expect(
      (
        chatMocks.appState.get("agent-chat-context") as {
          items: unknown[];
        }
      ).items,
    ).toEqual([]);
    expect(chatMocks.composerProps.contextItems).toEqual([]);

    chatMocks.threadId = "thread-2";
    await act(async () =>
      root.render(
        <AgentKitAssistantChat {...baseProps({ threadId: "thread-2" })} />,
      ),
    );
    expect(chatMocks.composerProps.contextItems).toEqual([]);
  });

  it.each(["schedule", "automation", "skill"])(
    "preserves internal %s mode instructions while refreshing only provider context",
    async (mode) => {
      const item = {
        key: "app-reference",
        title: "Reference",
        context: "Stale source",
      };
      const prepared = [{ ...item, context: "Fresh source" }];
      const composerModeContext = `Internal ${mode} instructions`;
      const context: AssistantChatComposerContext = {
        menuItems: [],
        contextItems: [item],
        onRemoveContextItem: vi.fn(),
        prepareSubmission: vi.fn(async () => prepared),
        submissionAccepted: vi.fn(),
      };
      const Provider = ({
        children,
      }: AssistantChatComposerContextProviderProps) => children(context);
      await mount(baseProps({ composerContextProvider: Provider }));
      await act(async () => {
        await chatMocks.composerProps.onSubmit(`Create ${mode}`, [], [], {
          intent: "immediate",
          contextItems: [item],
          composerModeContext,
        });
      });
      expect(context.prepareSubmission).toHaveBeenCalledExactlyOnceWith([item]);
      const message = chatMocks.control.sendMessage.mock.calls[0]?.[0]?.text;
      expect(message).toContain(`Create ${mode}`);
      expect(message).toContain(composerModeContext);
      expect(message?.split(composerModeContext)).toHaveLength(2);
      expect(message).toContain("Fresh source");
      expect(message).not.toContain("Stale source");
      expect(context.submissionAccepted).toHaveBeenCalledExactlyOnceWith(
        prepared,
      );
    },
  );

  it.each(["prepare", "dispatch"])(
    "preserves provider context when %s rejects",
    async (failure) => {
      const release = vi.fn();
      chatMocks.history = { beginSubmission: vi.fn(async () => release) };
      const items = [
        { key: "app-reference", title: "Reference", context: "Source" },
      ];
      const context: AssistantChatComposerContext = {
        menuItems: [],
        contextItems: items,
        onRemoveContextItem: vi.fn(),
        prepareSubmission: vi.fn(async () => items),
        submissionAccepted: vi.fn(),
      };
      if (failure === "prepare")
        vi.mocked(context.prepareSubmission).mockRejectedValueOnce(
          new Error("Source unavailable"),
        );
      else
        chatMocks.control.sendMessage.mockRejectedValueOnce(
          new Error("Source unavailable"),
        );
      const Provider = ({
        children,
      }: AssistantChatComposerContextProviderProps) => children(context);
      await mount(baseProps({ composerContextProvider: Provider }));
      await act(async () => {
        chatMocks.composerProps.onTextChange("Use source");
      });
      await act(async () => {
        await expect(
          chatMocks.composerProps.onSubmit("Use source", [], [], {
            intent: "immediate",
            contextItems: items,
            composerModeContext: "Internal scheduling instructions",
          }),
        ).rejects.toThrow("Source unavailable");
      });
      expect(release).toHaveBeenCalledExactlyOnceWith();
      expect(context.submissionAccepted).not.toHaveBeenCalled();
      expect(chatMocks.composerProps.contextItems).toEqual(items);
      expect(chatMocks.composerProps.initialText).toBe("Use source");
      if (failure === "prepare")
        expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    },
  );

  it("does not acknowledge provider context when the submission lock refuses a send", async () => {
    chatMocks.history = { beginSubmission: vi.fn(async () => null) };
    const items = [
      { key: "app-reference", title: "Reference", context: "Source" },
    ];
    const context: AssistantChatComposerContext = {
      menuItems: [],
      contextItems: items,
      onRemoveContextItem: vi.fn(),
      prepareSubmission: vi.fn(async () => items),
      submissionAccepted: vi.fn(),
    };
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) => children(context);
    await mount(baseProps({ composerContextProvider: Provider }));
    await act(async () => {
      await expect(
        chatMocks.composerProps.onSubmit("Use source", [], [], {
          intent: "immediate",
          composerModeContext: "Internal scheduling instructions",
        }),
      ).rejects.toThrow();
    });
    expect(context.submissionAccepted).not.toHaveBeenCalled();
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it.each(["dropped", "additional", "duplicate"])(
    "rejects %s prepared context with a typed error",
    async (kind) => {
      const item = {
        key: "app-reference",
        title: "Reference",
        context: "Source",
      };
      const prepared =
        kind === "dropped"
          ? []
          : kind === "duplicate"
            ? [item, item]
            : [item, { ...item, key: "other" }];
      const context: AssistantChatComposerContext = {
        menuItems: [],
        contextItems: [item],
        onRemoveContextItem: vi.fn(),
        prepareSubmission: vi.fn(async () => prepared),
        submissionAccepted: vi.fn(),
      };
      const Provider = ({
        children,
      }: AssistantChatComposerContextProviderProps) => children(context);
      await mount(baseProps({ composerContextProvider: Provider }));
      await act(async () => {
        await expect(
          chatMocks.composerProps.onSubmit("Use source", [], [], {
            intent: "immediate",
          }),
        ).rejects.toMatchObject({ code: "composer_context_mismatch" });
      });
      expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
      expect(context.submissionAccepted).not.toHaveBeenCalled();
    },
  );

  it.each([
    "disabled",
    "inactive",
    "readiness",
    "account",
    "identity",
    "thread",
    "scope",
  ])("rejects stale provider preparation after a %s change", async (change) => {
    const release = vi.fn();
    chatMocks.history = { beginSubmission: vi.fn(async () => release) };
    const items = [
      { key: "app-reference", title: "Reference", context: "Source" },
    ];
    const prepared = Promise.withResolvers<typeof items>();
    const context: AssistantChatComposerContext = {
      menuItems: [],
      contextItems: items,
      onRemoveContextItem: vi.fn(),
      prepareSubmission: vi.fn(() => prepared.promise),
      submissionAccepted: vi.fn(),
    };
    const mounts = vi.fn();
    const providerProps = vi.fn();
    function Provider(props: AssistantChatComposerContextProviderProps) {
      React.useEffect(() => {
        mounts();
      }, []);
      providerProps(props);
      return props.children(context);
    }
    const props = baseProps({
      composerContextProvider: Provider,
    });
    await mount(props);
    let rejected!: Promise<unknown>;
    await act(async () => {
      chatMocks.composerProps.onTextChange("Use source");
    });
    await act(async () => {
      rejected = expect(
        chatMocks.composerProps.onSubmit("Use source", [], [], {
          intent: "immediate",
          composerModeContext: "Internal scheduling instructions",
        }),
      ).rejects.toThrow();
    });
    const next = { ...props };
    if (change === "disabled") next.composerDisabled = true;
    if (change === "inactive") next.isActiveComposer = false;
    if (change === "readiness")
      chatMocks.readiness = {
        canChat: false,
        missing: true,
        setupHint: true,
        state: "missing",
      };
    if (change === "account")
      chatMocks.session = {
        authUserId: "user-2",
        email: "second@example.test",
        orgId: "workspace-2",
      };
    if (change === "identity")
      chatMocks.session = { ...chatMocks.session, authUserId: "user-2" };
    if (change === "thread") {
      next.threadId = "thread-2";
      chatMocks.threadId = "thread-2";
    }
    if (change === "scope") next.contextScope = { type: "deck", id: "deck-2" };
    await act(async () => root.render(<AgentKitAssistantChat {...next} />));
    await act(async () => {
      prepared.resolve(items);
      await rejected;
    });
    expect(release).toHaveBeenCalledExactlyOnceWith();
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(context.submissionAccepted).not.toHaveBeenCalled();
    if (
      change === "disabled" ||
      change === "inactive" ||
      change === "readiness"
    ) {
      expect(chatMocks.composerProps.initialText).toBe("Use source");
      expect(chatMocks.composerProps.contextItems).toEqual(items);
    }
    if (change === "account" || change === "identity" || change === "thread")
      expect(mounts).toHaveBeenCalledTimes(2);
    if (change === "inactive")
      expect(providerProps.mock.lastCall?.[0].isActive).toBe(false);
  });

  it("keeps a prepared send when only the resource selection revision changes", async () => {
    const items = [
      { key: "app-reference", title: "Reference", context: "Source" },
    ];
    const prepared = Promise.withResolvers<typeof items>();
    const context: AssistantChatComposerContext = {
      menuItems: [],
      contextItems: items,
      onRemoveContextItem: vi.fn(),
      prepareSubmission: vi.fn(() => prepared.promise),
      submissionAccepted: vi.fn(),
    };
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) => children(context);
    const props = baseProps({
      contextScope: {
        type: "deck",
        id: "deck-1",
        label: "Deck",
      },
      composerContextProvider: Provider,
    });
    const revisedScope = {
      type: "deck",
      id: "deck-1",
      label: "Deck",
      contextVersion: "selection-revision-2",
    };
    await mount(props);
    let submitted!: Promise<void>;
    await act(async () => {
      submitted = chatMocks.composerProps.onSubmit("Use source", [], [], {
        intent: "immediate",
      });
    });
    await act(async () => {
      root.render(
        <AgentKitAssistantChat {...props} contextScope={revisedScope} />,
      );
    });
    await act(async () => {
      prepared.resolve(items);
      await submitted;
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(context.submissionAccepted).toHaveBeenCalledOnce();
  });

  it("continues a pending send when readiness becomes configured during preparation", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      state: "unknown",
    };
    const items = [
      { key: "app-reference", title: "Reference", context: "Source" },
    ];
    const prepared = Promise.withResolvers<typeof items>();
    const context: AssistantChatComposerContext = {
      menuItems: [],
      contextItems: items,
      onRemoveContextItem: vi.fn(),
      prepareSubmission: vi.fn(() => prepared.promise),
      submissionAccepted: vi.fn(),
    };
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) => children(context);
    await mount(baseProps({ composerContextProvider: Provider }));

    let submission!: Promise<void>;
    await act(async () => {
      submission = chatMocks.composerProps.onSubmit("Use source", [], [], {
        intent: "immediate",
        composerModeContext: "Internal scheduling instructions",
      });
      await Promise.resolve();
    });
    expect(context.prepareSubmission).toHaveBeenCalledOnce();

    chatMocks.readiness = {
      canChat: true,
      missing: false,
      state: "configured",
    };
    await act(async () =>
      root.render(
        <AgentKitAssistantChat
          {...baseProps({ composerContextProvider: Provider })}
        />,
      ),
    );
    await act(async () => {
      prepared.resolve(items);
      await submission;
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(context.submissionAccepted).toHaveBeenCalledExactlyOnceWith(items);
  });

  it("loads the model catalog only when the visible picker has no host catalog", async () => {
    await mount(baseProps());
    expect(chatMocks.composerProps.modelStatusChecksEnabled).toBe(true);

    await unmount();
    await mount(baseProps({ availableModels: [], modelListLoading: true }));
    expect(chatMocks.composerProps.modelStatusChecksEnabled).toBe(false);

    await unmount();
    await mount(baseProps({ showModelSelector: false }));
    expect(chatMocks.composerProps.modelStatusChecksEnabled).toBe(false);
  });

  it("shows missing-provider setup when the model catalog is unavailable", async () => {
    const onRetryModelList = vi.fn();
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    await mount(
      baseProps({
        modelListError: true,
        onRetryModelList,
      }),
    );

    expect(chatMocks.setupCardProps).toMatchObject({ attached: true });
    expect(chatMocks.providerGateProps).toBeNull();
    expect(container.textContent).not.toContain(
      "agentChat.setup.modelListUnavailable",
    );

    expect(onRetryModelList).not.toHaveBeenCalled();
  });

  it("leaves a failed readiness check to the composer's own notice", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      state: "unavailable",
    };
    await mount(baseProps());

    expect(chatMocks.providerGateProps).toBeNull();
  });

  it("shows a failed readiness check itself when a host runs the composer", async () => {
    const dispatch = vi.spyOn(window, "dispatchEvent");
    chatMocks.hostChat = "desktop";
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      state: "unavailable",
    };
    await mount(baseProps());

    expect(chatMocks.providerGateProps).toMatchObject({
      modelListUnavailable: false,
      providerStatus: "unavailable",
    });
    act(() => (chatMocks.providerGateProps?.onRetry as () => void)());
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-engine:configured-changed" }),
    );
    dispatch.mockRestore();
  });

  it("offers a model catalog retry when AI is configured", async () => {
    const onRetryModelList = vi.fn();
    chatMocks.readiness = {
      canChat: true,
      missing: false,
      state: "configured",
    };
    await mount(
      baseProps({
        modelListError: true,
        onRetryModelList,
      }),
    );

    expect(chatMocks.setupCardProps).toBeNull();
    expect(chatMocks.providerGateProps).toMatchObject({
      modelListUnavailable: true,
      providerStatus: "unavailable",
    });
    expect(container.textContent).toContain(
      "agentChat.setup.modelListUnavailable",
    );

    const dispatchEvent = vi.spyOn(window, "dispatchEvent");
    await act(async () => container.querySelector("button")?.click());
    expect(onRetryModelList).toHaveBeenCalledOnce();
    expect(dispatchEvent).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-engine:configured-changed" }),
    );
    dispatchEvent.mockRestore();
  });

  it("leaves an unknown provider editable without a checking-state banner", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      state: "unknown",
    };
    await mount(baseProps());

    expect(chatMocks.composerProps.disabled).toBe(false);
    expect(chatMocks.composerProps.submissionDisabled).toBe(false);
    expect(
      container.querySelector('[data-testid="provider-preflight-pending"]'),
    ).toBeNull();
    expect(chatMocks.composerProps.onBeforeSubmit).toBeUndefined();
  });

  it("keeps the composer editable and attaches one setup card after confirmed missing status", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    await mount(baseProps());

    expect(chatMocks.composerProps.disabled).toBe(false);
    expect(chatMocks.composerProps.submissionDisabled).toBe(false);
    expect(chatMocks.setupCardProps).toMatchObject({ attached: true });
    expect(
      container.querySelectorAll('[data-testid="builder-setup-card"]'),
    ).toHaveLength(1);
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("routes Send through the setup gate without starting a run while setup is missing", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    const blockedEvents: Event[] = [];
    const onBlocked = (event: Event) => blockedEvents.push(event);
    window.addEventListener("agent-chat:missing-api-key", onBlocked);
    try {
      await mount(baseProps());

      let result: unknown;
      await act(async () => {
        result = await chatMocks.composerProps
          .onSubmit("Draft while setup is missing", [], [], {
            intent: "immediate",
          })
          .catch((error: unknown) => error);
      });

      expect(result).toMatchObject({ code: "AGENT_CHAT_AI_SETUP_REQUIRED" });
      expect(blockedEvents).toHaveLength(1);
      expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("agent-chat:missing-api-key", onBlocked);
    }
  });

  it("keeps the composer editable when the host blocks submission", async () => {
    await mount(
      baseProps({
        composerSubmissionDisabled: true,
      }),
    );

    expect(chatMocks.composerProps.disabled).toBe(false);
    expect(chatMocks.composerProps.submissionDisabled).toBe(true);
    expect(chatMocks.composerProps.onBeforeSubmit).toBeUndefined();
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it.each([
    {
      centerComposerWhenEmpty: false,
      suggestionPlacement: "context-chips" as const,
    },
    {
      centerComposerWhenEmpty: true,
      suggestionPlacement: "context-chips" as const,
    },
    {
      centerComposerWhenEmpty: true,
      suggestionPlacement: "after-composer" as const,
    },
  ])(
    "hides suggestions without AI for $suggestionPlacement (centered=$centerComposerWhenEmpty)",
    async (placement) => {
      const props = baseProps({
        ...placement,
        suggestions: ["Explore my apps"],
      });
      await mount(props);
      for (const state of [
        "configured",
        "missing",
        "unknown",
        "unavailable",
        "configured",
      ]) {
        const ready = state === "configured";
        chatMocks.readiness = {
          canChat: ready,
          missing: state === "missing",
          state,
        };
        await act(async () =>
          root.render(<AgentKitAssistantChat {...props} />),
        );
        expect(
          Boolean(
            container.querySelector('[data-testid="agentkit-suggestion-bar"]'),
          ),
        ).toBe(ready);
        expect(chatMocks.dynamicSuggestionOptions.enabled).toBe(ready);
        expect(chatMocks.composerProps.disabled).toBe(false);
      }
      expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    },
  );

  it("places starter prompts between the composer and after-composer content", async () => {
    chatMocks.renderEmptyState = true;
    await mount(
      baseProps({
        centerComposerWhenEmpty: true,
        suggestionPlacement: "after-composer",
        emptyStateDisplay: "default",
        homeIntroSlot: <h1>What should we do?</h1>,
        afterComposerSlot: <div data-testid="home-app-grid" />,
        suggestions: ["Explore my apps"],
      }),
    );

    const composer = container.querySelector(".agentkit-host-composer");
    expect(
      composer?.querySelector(".agentkit-home-intro h1")?.textContent,
    ).toBe("What should we do?");
    expect(chatMocks.dynamicSuggestionOptions.staticSuggestions).toEqual([
      "Explore my apps",
    ]);
    expect(chatMocks.suggestionBarProps.className).toBe(
      "agentkit-home-suggestions",
    );
    expect(chatMocks.chatProps.emptyComposerPlacement).toBe("center");
    const composerElement = container.querySelector(
      '[data-testid="agentkit-composer"]',
    );
    const suggestionElement = container.querySelector(
      ".agentkit-home-suggestions",
    );
    const afterComposerElement = container.querySelector(
      ".agentkit-after-composer-slot",
    );
    expect(composerElement).not.toBeNull();
    expect(suggestionElement).not.toBeNull();
    expect(afterComposerElement).not.toBeNull();
    expect(
      composerElement!.compareDocumentPosition(suggestionElement!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      suggestionElement!.compareDocumentPosition(afterComposerElement!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      container.querySelectorAll('[data-testid="agentkit-suggestion-bar"]'),
    ).toHaveLength(1);
    expect(
      container
        .querySelector("button")
        ?.closest('[data-testid="agentkit-suggestion-bar"]'),
    ).toBe(suggestionElement);
    expect(container.querySelector(".agentkit-host-suggestions")).toBeNull();
    expect(
      composer?.querySelector(".agentkit-after-composer-slot"),
    ).not.toBeNull();
  });

  // A host that asks for filled after-composer cards
  // gets "filled" plus the stacked track; every other host keeps "pill".
  it("forwards a host's stacked layout and starter renderer to the empty-state bar", async () => {
    chatMocks.renderEmptyState = true;
    const renderEmptyStateSuggestion = vi.fn(() => null);
    await mount(
      baseProps({
        suggestions: ["Review schedule"],
        suggestionPlacement: "empty-state",
        emptyStateSuggestionsLayout: "stacked",
        renderEmptyStateSuggestion,
      }),
    );

    expect(chatMocks.suggestionBarProps.layout).toBe("stacked");
    expect(chatMocks.suggestionBarProps.renderSuggestion).toBe(
      renderEmptyStateSuggestion,
    );
  });

  it("forwards the filled variant to the after-composer suggestion bar", async () => {
    chatMocks.renderEmptyState = true;
    await mount(
      baseProps({
        centerComposerWhenEmpty: true,
        suggestionPlacement: "after-composer",
        emptyStateDisplay: "default",
        afterComposerSuggestionsVariant: "filled",
        suggestions: ["Explore my apps"],
      }),
    );

    expect(chatMocks.suggestionBarProps.variant).toBe("filled");
    expect(chatMocks.suggestionBarProps.layout).toBe("stacked");
  });

  it("keeps the pill variant on after-composer suggestions by default", async () => {
    chatMocks.renderEmptyState = true;
    await mount(
      baseProps({
        centerComposerWhenEmpty: true,
        suggestionPlacement: "after-composer",
        emptyStateDisplay: "default",
        suggestions: ["Explore my apps"],
      }),
    );

    expect(chatMocks.suggestionBarProps.variant).toBe("pill");
    expect(chatMocks.suggestionBarProps.layout).toBeUndefined();
  });

  it("shows the default greeting with starters in the shared suggestion bar", async () => {
    chatMocks.renderEmptyState = true;
    await mount(baseProps({ suggestions: ["Explore my apps"] }));

    const emptyState = container.querySelector("[data-agentkit-empty-state]");
    const greeting = emptyState?.querySelector(
      ".agentkit-empty-state-greeting",
    );
    expect(greeting?.textContent).toBe("agentChat.empty.prompt");
    expect(greeting?.querySelector("span")).toBeNull();
    expect(emptyState?.querySelector("svg")).toBeNull();
    const bar = emptyState?.querySelector(
      '[data-testid="agentkit-suggestion-bar"]',
    );
    expect(bar?.className).toContain("agentkit-empty-suggestions");
    expect(bar?.className).toContain(
      "[&_[data-agent-suggestion-track=true]]:max-w-full",
    );
    expect(bar?.textContent).toBe("Explore my apps");
  });

  it.each([
    [undefined, "compact"],
    ["comfortable", "comfortable"],
  ] as const)(
    "forwards empty-state suggestion size %s to the shared bar",
    async (emptyStateSuggestionSize, expectedSize) => {
      chatMocks.renderEmptyState = true;
      await mount(
        baseProps({
          suggestions: ["Explore my apps"],
          ...(emptyStateSuggestionSize ? { emptyStateSuggestionSize } : {}),
        }),
      );

      expect(chatMocks.suggestionBarProps.size).toBe(expectedSize);
    },
  );

  it("shows a host's empty-state text as muted body copy instead of the greeting", async () => {
    chatMocks.renderEmptyState = true;
    await mount(
      baseProps({
        emptyStateText: "Ask about revenue, signups, or churn for any range.",
        suggestions: ["Explore my apps"],
      }),
    );

    const emptyState = container.querySelector("[data-agentkit-empty-state]");
    expect(emptyState?.textContent).not.toContain("agentChat.empty.prompt");
    const hint = emptyState?.querySelector(
      ".agentkit-empty-state-greeting > span",
    );
    expect(hint?.textContent).toBe(
      "Ask about revenue, signups, or churn for any range.",
    );
    expect(hint?.className).toContain("text-sm");
    expect(hint?.className).toContain("text-fg-muted");
  });

  it("forwards transcript layout options to the shared chat component", async () => {
    const transcriptLayout = {
      topInset: 5,
      messageLaneWidth: 730,
      messageLaneOffsetInline: -33,
      messageGap: 12,
      messageLineHeight: 20,
      fontFamily: "IBM Plex Sans",
      userBubbleLineHeight: 18,
      userBubbleMaxWidth: 600,
      userBubbleOffsetInline: 10,
      userBubblePadding: { block: 8, inline: 13 },
    };
    await mount(baseProps({ transcriptLayout }));

    expect(chatMocks.chatProps.transcriptLayout).toBe(transcriptLayout);
  });

  it("anchors the composer at the bottom while restoring a persisted thread", async () => {
    await mount(
      baseProps({
        centerComposerWhenEmpty: true,
        isNewThread: false,
        isThreadStateLoading: true,
      }),
    );

    expect(chatMocks.chatProps.hasRenderedMessages).toBe(false);
    expect(chatMocks.chatProps.emptyComposerPlacement).toBe("bottom");
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it("uses custom conversation content in the empty-state layout", async () => {
    await mount(
      baseProps({
        centerComposerWhenEmpty: true,
        homeIntroSlot: <h1>What should we do?</h1>,
        threadContentSlot: <div>Existing conversation content</div>,
      }),
    );

    expect(chatMocks.chatProps.hasRenderedMessages).toBe(true);
    expect(container.textContent).toContain("Existing conversation content");
    expect(container.querySelector(".agentkit-home-intro")).toBeNull();
  });

  it("renders the shared context banner slot alongside the existing composer slot", async () => {
    await mount(
      baseProps({
        composerSlot: <div data-testid="legacy-composer-slot">Notice</div>,
        composerContextBannerSlot: (
          <div data-testid="composer-context-banner-slot">Add context</div>
        ),
      }),
    );

    const composer = container.querySelector(".agentkit-host-composer")!;
    expect(
      composer.querySelector('[data-testid="legacy-composer-slot"]'),
    ).not.toBeNull();
    expect(
      composer.querySelector('[data-testid="composer-context-banner-slot"]'),
    ).not.toBeNull();
  });

  it("hands the host's header row to the composer only when one is passed", async () => {
    const header = <div data-testid="host-composer-header">3 changes</div>;
    await mount(baseProps({ composerHeaderSlot: header }));
    expect(chatMocks.composerProps.headerSlot).toBe(header);

    await mount(baseProps());
    expect(chatMocks.composerProps.headerSlot).toBeUndefined();
  });

  it("puts the beginning revert before messages inside the scrollable transcript", async () => {
    chatMocks.thread.messages = [
      { id: "first-message", role: "user", parts: [] },
    ];
    await mount(baseProps());

    const revert = container.querySelector(
      '[data-testid="history-beginning-revert"]',
    );
    const firstMessage = container.querySelector(
      '[data-testid="first-transcript-message"]',
    );
    expect(chatMocks.chatProps.toolbar).toBeUndefined();
    expect(revert?.closest(".agentkit-transcript-content")).not.toBeNull();
    expect(
      revert!.compareDocumentPosition(firstMessage!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("provides the host-pinned thinking display to the direct AgentKit surface", async () => {
    await mount(baseProps({ thinkingDisplay: "hidden" }));

    expect(chatMocks.thinkingDisplay).toBe("hidden");
  });

  it("keeps its transport stable while runtime selector refs update", async () => {
    const initialScope = { type: "document", id: "doc-1" };
    await mount(
      baseProps({
        selectedModel: "model-1",
        selectedEngine: "engine-1",
        selectedEffort: "low",
        contextScope: initialScope,
        streamingUrl: "https://stream.example.test/agent-chat",
        historyLimits: { maxToolCalls: 8, maxBytes: 4096, maxValueBytes: 512 },
      }),
    );
    const transport = chatMocks.rootProps.transport;
    const runtimeOptions = chatMocks.runtimeOptions;
    expect(runtimeOptions.historyLimits).toEqual({
      maxToolCalls: 8,
      maxBytes: 4096,
      maxValueBytes: 512,
    });

    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({
            selectedModel: "model-2",
            selectedEngine: "engine-2",
            selectedEffort: "high",
            contextScope: { type: "document", id: "doc-2" },
            streamingUrl: "https://stream.example.test/agent-chat",
            historyLimits: {
              maxToolCalls: 8,
              maxBytes: 4096,
              maxValueBytes: 512,
            },
          })}
        />,
      );
    });

    expect(chatMocks.rootProps.transport).toBe(transport);
    expect(chatMocks.createRuntime).toHaveBeenCalledOnce();
    expect(runtimeOptions.historyLimits).toEqual({
      maxToolCalls: 8,
      maxBytes: 4096,
      maxValueBytes: 512,
    });
    expect(runtimeOptions.model).toBe("model-2");
    expect(runtimeOptions.engine).toBe("engine-2");
    expect(runtimeOptions.effort).toBe("high");
    // Plan is chosen per message, so the runtime carries no sticky mode.
    expect(runtimeOptions.mode).toBeUndefined();
    expect(runtimeOptions.scope).toEqual({ type: "document", id: "doc-2" });
    expect(runtimeOptions.streamingUrl).toBe(
      "https://stream.example.test/agent-chat",
    );
  });

  it("leaves history limits to Core defaults when the host passes none", async () => {
    await mount(baseProps());

    expect(chatMocks.runtimeOptions.historyLimits).toBeUndefined();
  });

  it("keeps the managed AgentKit transport alive across restore retries and thread changes", async () => {
    await mount(baseProps({ isNewThread: false }));
    const transport = chatMocks.rootProps.transport;
    expect(chatMocks.transportOptions.threadId).toBe("thread-1");
    expect(chatMocks.runtimeOptions.threadId).toBe("thread-1");
    expect(chatMocks.rootProps.clientOptions).toMatchObject({
      retainActiveRunsOnThreadRelease: true,
    });

    await act(async () => {
      chatMocks.rootProps.onLoadError(
        Object.assign(new Error("offline"), { status: 503 }),
      );
    });
    const retryButton = container.querySelector("button");
    expect(retryButton).not.toBeNull();
    vi.useFakeTimers();
    try {
      await act(async () => retryButton!.click());
      expect(chatMocks.rootProps.load).toBe("manual");
      await act(async () => vi.runOnlyPendingTimersAsync());
      expect(chatMocks.rootProps.load).toBe("auto");
    } finally {
      vi.useRealTimers();
    }
    expect(chatMocks.rootProps.transport).toBe(transport);

    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({ isNewThread: false, threadId: "thread-2" })}
        />,
      );
    });
    expect(chatMocks.rootProps.transport).toBe(transport);
    expect(chatMocks.transportOptions.threadId).toBe("thread-2");
    expect(chatMocks.runtimeOptions.threadId).toBe("thread-2");
  });

  it("keeps the composer text callback stable across host rerenders", async () => {
    await mount(baseProps({ selectedModel: "model-1" }));
    const onTextChange = chatMocks.composerProps.onTextChange;

    await act(async () => {
      root.render(
        <AgentKitAssistantChat {...baseProps({ selectedModel: "model-2" })} />,
      );
    });

    expect(chatMocks.composerProps.onTextChange).toBe(onTextChange);
  });

  it("blocks attachments until file storage is configured", async () => {
    chatMocks.fileUploadStatus = {
      data: { configured: false },
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    };

    await mount(baseProps());

    expect(chatMocks.fileStoragePopoverProps).toMatchObject({
      open: false,
      status: "missing",
    });
    expect(chatMocks.composerProps.attachmentsEnabled).toBe(false);
    expect(chatMocks.composerProps.onAttachmentRequest).toEqual(
      expect.any(Function),
    );
    expect(chatMocks.chatProps.composerProps.attachmentsEnabled).toBe(false);

    await act(async () => chatMocks.composerProps.onAttachmentRequest());
    expect(chatMocks.fileStoragePopoverProps.open).toBe(true);
    expect(
      chatMocks.fileStoragePopoverProps.anchorRef.current.classList.contains(
        "agentkit-host-composer",
      ),
    ).toBe(true);

    chatMocks.fileUploadStatus = {
      data: { configured: true },
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    };
    chatMocks.fileStoragePopoverProps = null;
    await act(async () => {
      root.render(<AgentKitAssistantChat {...baseProps()} />);
    });

    expect(chatMocks.fileStoragePopoverProps.open).toBe(false);
    expect(chatMocks.composerProps.attachmentsEnabled).toBe(true);
    expect(chatMocks.chatProps.composerProps.attachmentsEnabled).toBe(true);
  });

  it("does not show a storage setup prompt while its status is loading", async () => {
    chatMocks.fileUploadStatus = {
      data: undefined,
      isError: false,
      isLoading: true,
      refetch: vi.fn(),
    };

    await mount(baseProps());

    expect(chatMocks.fileStoragePopoverProps).toMatchObject({
      open: false,
      status: "unavailable",
    });
    expect(chatMocks.composerProps.attachmentsEnabled).toBe(false);
  });

  it("keeps upload-status retry inside the explicit storage dialog", async () => {
    const refetch = vi.fn();
    chatMocks.fileUploadStatus = {
      data: undefined,
      isError: true,
      isLoading: false,
      refetch,
    };

    await mount(baseProps());

    expect(chatMocks.fileStoragePopoverProps).toMatchObject({
      open: false,
      status: "unavailable",
      onRetry: expect.any(Function),
    });
    await act(async () => chatMocks.composerProps.onAttachmentRequest());
    expect(chatMocks.fileStoragePopoverProps.open).toBe(true);
    await act(async () => chatMocks.fileStoragePopoverProps.onRetry());
    expect(refetch).toHaveBeenCalledOnce();
  });

  it("rejects imperative uploads while file storage is unavailable", async () => {
    chatMocks.fileUploadStatus = {
      data: { configured: false },
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    };
    const ref = createRef<AssistantChatHandle>();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<AgentKitAssistantChat ref={ref} {...baseProps()} />);
    });

    await expect(
      ref.current?.sendMessage("Analyze this file", undefined, {
        attachments: [
          { type: "text/plain", name: "notes.txt", text: "private notes" },
        ],
      }),
    ).rejects.toThrow("onboarding.fileStorage.title");

    expect(chatMocks.control.uploadFiles).not.toHaveBeenCalled();
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("uploads data URL image parts to durable URLs before sending", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    const imageUrl = "data:image/png;base64,aGVsbG8=";
    chatMocks.control.uploadFiles.mockResolvedValueOnce([
      {
        type: "file",
        name: "image",
        mediaType: "image/png",
        url: "https://files.example.test/image.png",
      },
    ]);

    await act(async () => {
      await ref.current?.sendMessage("Use this image", [imageUrl]);
    });

    expect(chatMocks.control.uploadFiles).toHaveBeenCalledOnce();
    expect(chatMocks.control.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Use this image",
        attachments: [
          {
            type: "file",
            name: "image",
            mediaType: "image/png",
            url: "https://files.example.test/image.png",
          },
        ],
      }),
    );
  });

  it("uploads composer files once and keeps pasted text in the prompt", async () => {
    await mount(baseProps());
    const image = new File(["image bytes"], "slide-image.png", {
      type: "image/png",
    });
    chatMocks.control.uploadFiles.mockResolvedValueOnce([
      {
        type: "file",
        name: image.name,
        mediaType: image.type,
        url: "https://files.example.test/slide-image.png",
      },
    ]);

    await act(async () => {
      await chatMocks.composerProps.onSubmit(
        "Describe this slide",
        [image],
        [],
        {
          attachments: [
            { id: "image-1", type: "image", name: image.name, file: image },
          ],
        },
      );
    });

    expect(chatMocks.control.uploadFiles).toHaveBeenCalledOnce();
    expect(chatMocks.control.uploadFiles.mock.calls[0]?.[0]).toMatchObject([
      { name: image.name, mediaType: "image/png", size: image.size },
    ]);
    expect(chatMocks.control.sendMessage.mock.calls[0][0].text).toBe(
      "Describe this slide",
    );
    expect(chatMocks.control.sendMessage.mock.calls[0]?.[0]).toMatchObject({
      attachments: [
        {
          name: image.name,
          url: "https://files.example.test/slide-image.png",
        },
      ],
    });

    await act(async () => {
      await chatMocks.composerProps.onSubmit(
        "Summarize this pasted text:\n\nFull pasted document text",
        [],
        [],
        {
          attachments: [
            {
              id: "pasted-text-1",
              type: "file",
              name: "pasted-text-1.txt",
              file: new File(
                ["Full pasted document text"],
                "pasted-text-1.txt",
                {
                  type: "text/plain",
                },
              ),
            },
          ],
        },
      );
    });

    expect(chatMocks.control.uploadFiles).toHaveBeenCalledOnce();
    expect(chatMocks.control.sendMessage.mock.calls[1][0].text).toBe(
      "Summarize this pasted text:\n\nFull pasted document text",
    );
    expect(chatMocks.control.sendMessage.mock.calls[1]?.[0]).toMatchObject({
      attachments: [],
    });
  });

  it("validates a composer submission before uploading its files", async () => {
    const items = [
      { key: "figma", title: "Figma", context: "Authorized reference" },
    ];
    const prepare = Promise.withResolvers<typeof items>();
    const context: AssistantChatComposerContext = {
      menuItems: [],
      contextItems: items,
      onRemoveContextItem: vi.fn(),
      prepareSubmission: vi.fn(() => prepare.promise),
      submissionAccepted: vi.fn(),
    };
    const Provider = ({
      children,
    }: AssistantChatComposerContextProviderProps) => children(context);
    const firstScope = { type: "design", id: "first" };
    await mount(
      baseProps({
        contextScope: firstScope,
        composerContextProvider: Provider,
      }),
    );
    const file = new File(["image bytes"], "reference.png", {
      type: "image/png",
    });
    let submission!: Promise<void>;
    let rejection!: Promise<void>;

    await act(async () => {
      submission = chatMocks.composerProps.onSubmit(
        "Use this reference",
        [file],
        [],
        { intent: "immediate" },
      );
      await vi.waitFor(() =>
        expect(context.prepareSubmission).toHaveBeenCalledOnce(),
      );
    });
    rejection = expect(submission).rejects.toMatchObject({
      message: "agentChat.composer.submissionScopeChanged",
      code: "submission_scope_changed",
    });

    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({
            contextScope: { type: "design", id: "second" },
            composerContextProvider: Provider,
          })}
        />,
      );
      prepare.resolve(items);
    });

    await rejection;
    expect(chatMocks.control.uploadFiles).not.toHaveBeenCalled();
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("stores only a durable URL for the resized image used by retry", async () => {
    const bitmap = {
      width: 2560,
      height: 1440,
      close: vi.fn(),
    } as unknown as ImageBitmap;
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      save: vi.fn(),
      fillRect: vi.fn(),
      restore: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (callback, type) =>
        callback(new Blob(["resized pixels"], { type: type ?? "image/png" })),
    );
    const original = {
      type: "file" as const,
      name: "reference.png",
      mediaType: "image/png",
      url: "https://files.example.test/reference.png",
    };
    const resized = {
      type: "file" as const,
      name: "reference.png",
      mediaType: "image/png",
      url: "https://files.example.test/reference-resized.png",
    };
    chatMocks.control.uploadFiles
      .mockResolvedValueOnce([original])
      .mockResolvedValueOnce([resized]);
    await mount(baseProps());
    const file = new File([largePngBytes()], "reference.png", {
      type: "image/png",
    });

    await act(async () => {
      await chatMocks.composerProps.onSubmit("Use this reference", [file], [], {
        intent: "immediate",
      });
    });

    expect(bitmap.close).toHaveBeenCalledOnce();
    expect(chatMocks.control.uploadFiles).toHaveBeenCalledTimes(2);
    const sent = chatMocks.control.sendMessage.mock.calls[0]?.[0] as any;
    expect(sent.requestAttachments).toMatchObject([
      {
        type: "image",
        name: "reference.png",
        contentType: "image/png",
        url: resized.url,
        referenceUrl: original.url,
      },
    ]);
    expect(sent.requestAttachments[0].data).toMatch(/^data:image\/png;base64,/);
    expect(sent.metadata.custom.agentNativeRetryRequestAttachments).toEqual([
      {
        type: "image",
        name: "reference.png",
        contentType: "image/png",
        url: resized.url,
        referenceUrl: original.url,
      },
    ]);
    expect(JSON.stringify(sent.metadata.custom)).not.toContain("data:image");
  });

  it("sends multiple resized images by durable URL without exceeding the inline payload cap", async () => {
    const bitmap = {
      width: 2560,
      height: 1440,
      close: vi.fn(),
    } as unknown as ImageBitmap;
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      save: vi.fn(),
      fillRect: vi.fn(),
      restore: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (callback, type) =>
        callback(
          new Blob([new Uint8Array(2 * 1024 * 1024)], {
            type: type ?? "image/png",
          }),
        ),
    );
    const names = ["reference-1.png", "reference-2.png", "reference-3.png"];
    const originals = names.map((name, index) => ({
      type: "file" as const,
      name,
      mediaType: "image/png",
      url: `https://files.example.test/original-${index}.png`,
    }));
    const resized = names.map((name, index) => ({
      type: "file" as const,
      name,
      mediaType: "image/png",
      url: `https://files.example.test/resized-${index}.png`,
    }));
    for (const original of originals) {
      chatMocks.control.uploadFiles.mockResolvedValueOnce([original]);
    }
    chatMocks.control.uploadFiles.mockResolvedValueOnce(resized);
    await mount(baseProps());
    const files = names.map(
      (name) =>
        new File([largePngBytes()], name, {
          type: "image/png",
        }),
    );

    await act(async () => {
      await chatMocks.composerProps.onSubmit(
        "Use these references",
        files,
        [],
        { intent: "immediate" },
      );
    });

    const perImageDataUrlChars =
      4 * Math.ceil((2 * 1024 * 1024) / 3) + "data:image/png;base64,".length;
    expect(perImageDataUrlChars * files.length).toBeGreaterThan(6_000_000);
    const sent = chatMocks.control.sendMessage.mock.calls[0]?.[0] as any;
    expect(sent.requestAttachments).toEqual(
      resized.map((attachment, index) => ({
        type: "image",
        name: attachment.name,
        contentType: "image/png",
        url: attachment.url,
        referenceUrl: originals[index]!.url,
      })),
    );
    expect(
      sent.requestAttachments.every((attachment: any) => !attachment.data),
    ).toBe(true);
  });

  it.each(["immediate", "queued"] as const)(
    "sends resized vision bytes with a durable retry payload for %s when the original reference upload fails",
    async (intent) => {
      const bitmap = {
        width: 2560,
        height: 1440,
        close: vi.fn(),
      } as unknown as ImageBitmap;
      vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        save: vi.fn(),
        fillRect: vi.fn(),
        restore: vi.fn(),
      } as unknown as CanvasRenderingContext2D);
      vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
        (callback, type) =>
          callback(new Blob(["resized pixels"], { type: type ?? "image/png" })),
      );
      const resized = {
        type: "file" as const,
        name: "reference.png",
        mediaType: "image/png",
        url: "https://files.example.test/reference-resized.png",
      };
      chatMocks.control.uploadFiles
        .mockRejectedValueOnce(new Error("Raw storage provider failure"))
        .mockResolvedValueOnce([resized]);
      await mount(baseProps());
      const file = new File([largePngBytes()], "reference.png", {
        type: "image/png",
      });

      await act(async () => {
        await chatMocks.composerProps.onSubmit(
          "Use this reference",
          [file],
          [],
          {
            intent,
          },
        );
      });

      expect(bitmap.close).toHaveBeenCalledOnce();
      expect(chatMocks.control.uploadFiles).toHaveBeenCalledTimes(2);
      const sent = chatMocks.control.sendMessage.mock.calls[0]?.[0] as any;
      expect(sent.requestAttachments).toEqual([
        {
          type: "image",
          name: "reference.png",
          contentType: "image/png",
          data: "data:image/png;base64,cmVzaXplZCBwaXhlbHM=",
          url: resized.url,
        },
      ]);
      expect(sent.queuedWhileRunActive).toBe(intent === "queued");
      expect(sent.attachments).toEqual([]);
      expect(sent.metadata.custom.agentNativeRetryRequestAttachments).toEqual([
        {
          type: "image",
          name: "reference.png",
          contentType: "image/png",
          url: resized.url,
        },
      ]);
      expect(
        sent.metadata.custom.agentNativeRetryAttachmentsUnavailable,
      ).toBeUndefined();
      expect(JSON.stringify(sent)).not.toContain(
        "Raw storage provider failure",
      );
    },
  );

  it("surfaces missing storage before sending a downscaled image", async () => {
    const bitmap = {
      width: 2560,
      height: 1440,
      close: vi.fn(),
    } as unknown as ImageBitmap;
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      save: vi.fn(),
      fillRect: vi.fn(),
      restore: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (callback, type) =>
        callback(new Blob(["resized pixels"], { type: type ?? "image/png" })),
    );
    chatMocks.fileUploadStatus = {
      data: { configured: false },
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    };
    await mount(baseProps());
    const file = new File([largePngBytes()], "reference.png", {
      type: "image/png",
    });

    await expect(
      chatMocks.composerProps.onSubmit("Use this reference", [file], [], {
        intent: "immediate",
      }),
    ).rejects.toMatchObject({
      message: "onboarding.fileStorage.title",
      code: "upload_storage_unavailable",
      retryable: false,
    });

    expect(bitmap.close).toHaveBeenCalledOnce();
    expect(chatMocks.control.uploadFiles).not.toHaveBeenCalled();
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("surfaces failure when neither original nor resized image can be stored", async () => {
    const bitmap = {
      width: 2560,
      height: 1440,
      close: vi.fn(),
    } as unknown as ImageBitmap;
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      save: vi.fn(),
      fillRect: vi.fn(),
      restore: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (callback, type) =>
        callback(new Blob(["resized pixels"], { type: type ?? "image/png" })),
    );
    const uploadError = Object.assign(
      new Error("agentChat.composer.uploadUnavailable"),
      { code: "upload_unavailable", retryable: true },
    );
    chatMocks.control.uploadFiles
      .mockRejectedValueOnce(uploadError)
      .mockRejectedValueOnce(uploadError);
    await mount(baseProps());
    const file = new File([largePngBytes()], "reference.png", {
      type: "image/png",
    });

    await expect(
      chatMocks.composerProps.onSubmit("Use this reference", [file], [], {
        intent: "immediate",
      }),
    ).rejects.toMatchObject({
      message: "agentChat.composer.uploadUnavailable",
      code: "upload_unavailable",
      retryable: true,
    });

    expect(chatMocks.control.uploadFiles).toHaveBeenCalledTimes(2);
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("rejects oversized aggregate inline images before sending without storage", async () => {
    const bitmap = {
      width: 2560,
      height: 1440,
      close: vi.fn(),
    } as unknown as ImageBitmap;
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      save: vi.fn(),
      fillRect: vi.fn(),
      restore: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (callback, type) =>
        callback(
          new Blob([new Uint8Array(2 * 1024 * 1024)], {
            type: type ?? "image/png",
          }),
        ),
    );
    chatMocks.fileUploadStatus = {
      data: { configured: false },
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    };
    await mount(baseProps());
    const files = ["reference-1.png", "reference-2.png", "reference-3.png"].map(
      (name) => new File([largePngBytes()], name, { type: "image/png" }),
    );

    await expect(
      chatMocks.composerProps.onSubmit("Use these references", files, [], {
        intent: "immediate",
      }),
    ).rejects.toThrow("agentChat.composer.requestTooLarge");

    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("localizes unsupported upload errors instead of exposing the HTTP status", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        Response.json(
          { error: "Unsupported file type: application/pdf" },
          { status: 415 },
        ),
      );
    await mount(baseProps());

    try {
      await expect(
        chatMocks.rootProps.clientOptions.upload(
          await chatMocks.transportOptions.operations.createUpload({
            threadId: "test-thread",
            descriptor: {
              name: "reference.png",
              mediaType: "image/png",
              size: 4,
              purpose: "message",
            },
          }),
          {
            name: "reference.pdf",
            mediaType: "application/pdf",
            size: 4,
            body: new Blob(["data"], { type: "application/pdf" }),
          },
        ),
      ).rejects.toThrow("agentChat.composer.unsupportedFileType");
      expect(fetch).toHaveBeenCalledOnce();
    } finally {
      fetch.mockRestore();
    }
  });

  it("sends without waiting for pending-selection cleanup", async () => {
    chatMocks.appState.set("pending-selection-context", {
      text: "Selected text",
      capturedAt: Date.now(),
    });
    let resolveDelete!: () => void;
    vi.mocked(deleteClientAppState).mockImplementationOnce((key) => {
      return new Promise<void>((resolve) => {
        resolveDelete = () => {
          chatMocks.appState.delete(key);
          resolve();
        };
      });
    });
    await mount(baseProps());
    await flush();

    let submitPromise!: Promise<void>;
    await act(async () => {
      submitPromise = chatMocks.composerProps.onSubmit(
        "Send promptly",
        [],
        [],
        {},
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(resolveDelete).toBeDefined();
    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(chatMocks.control.sendMessage.mock.calls[0]?.[0]).toMatchObject({
      options: {
        metadata: { agentNativeSkipPendingSelectionContext: true },
      },
    });

    await act(async () => {
      resolveDelete();
      await submitPromise;
    });
    await flush();

    expect(chatMocks.appState.has("pending-selection-context")).toBe(false);
  });

  it.each(["immediate", "queued"])(
    "preserves pending selection when an %s send is rejected",
    async (intent) => {
      chatMocks.appState.set("pending-selection-context", {
        text: "Keep this selection",
        capturedAt: Date.now(),
      });
      const send = chatMocks.control.sendMessage;
      send.mockRejectedValueOnce(new Error("Send refused"));
      await mount(baseProps());
      await flush();
      await act(async () => {
        await expect(
          chatMocks.composerProps.onSubmit("Use selection", [], [], { intent }),
        ).rejects.toThrow("Send refused");
      });
      expect(deleteClientAppState).not.toHaveBeenCalledWith(
        "pending-selection-context",
        expect.anything(),
      );
      expect(chatMocks.appState.has("pending-selection-context")).toBe(true);
      await act(async () => {
        await chatMocks.composerProps.onSubmit("Retry", [], [], { intent });
      });
      expect(send.mock.calls[1]?.[0]?.text).toContain("Keep this selection");
      expect(chatMocks.appState.has("pending-selection-context")).toBe(false);
    },
  );

  it("keeps pending selection available when persisted cleanup fails", async () => {
    chatMocks.appState.set("pending-selection-context", {
      text: "retry selection",
      capturedAt: Date.now(),
    });
    vi.mocked(deleteClientAppState).mockRejectedValueOnce(
      new Error("network unavailable"),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      await mount(baseProps());
      await flush();

      await act(async () => {
        await chatMocks.composerProps.onSubmit("First attempt", [], [], {});
      });
      await flush();

      expect(chatMocks.appState.has("pending-selection-context")).toBe(true);
      expect(chatMocks.control.sendMessage.mock.calls[0]?.[0]?.text).toContain(
        "retry selection",
      );

      await act(async () => {
        await chatMocks.composerProps.onSubmit("Retry", [], [], {});
      });
      await flush();

      expect(chatMocks.control.sendMessage.mock.calls[1]?.[0]?.text).toContain(
        "retry selection",
      );
      expect(chatMocks.appState.has("pending-selection-context")).toBe(false);
    } finally {
      warn.mockRestore();
    }
  });

  it.each([
    [
      413,
      { error: "File too large (max 25 MB)" },
      "agentChat.composer.fileTooLarge",
      "upload_too_large",
    ],
    [
      401,
      { error: "Unauthorized" },
      "agentChat.composer.sessionExpired",
      "upload_session_expired",
    ],
    [
      403,
      { error: "Forbidden" },
      "agentChat.composer.sessionExpired",
      "upload_session_expired",
    ],
    [
      429,
      { error: "Too many uploads" },
      "agentChat.composer.uploadUnavailable",
      "upload_unavailable",
    ],
    [
      503,
      {
        error: "Storage provider is unavailable. Check File uploads settings.",
      },
      "agentChat.composer.uploadUnavailable",
      "upload_unavailable",
    ],
    [
      400,
      { error: "No file uploaded" },
      "agentChat.composer.uploadFailed",
      "upload_http_400",
    ],
  ] as const)(
    "preserves actionable upload failures for HTTP %s",
    async (status, payload, message, code) => {
      const fetch = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(Response.json(payload, { status }));
      await mount(baseProps());

      try {
        const error = await chatMocks.rootProps.clientOptions
          .upload(
            await chatMocks.transportOptions.operations.createUpload({
              threadId: "test-thread",
              descriptor: {
                name: "reference.png",
                mediaType: "image/png",
                size: 4,
                purpose: "message",
              },
            }),
            {
              name: "reference.png",
              mediaType: "image/png",
              size: 4,
              body: new Blob(["data"], { type: "image/png" }),
            },
          )
          .catch((cause: unknown) => cause as Error);
        expect(error).toMatchObject({
          message,
          code,
          status,
          retryable: status === 429 || status >= 500,
        });
        expect(error.message).not.toContain(payload.error);
      } finally {
        fetch.mockRestore();
      }
    },
  );

  it("shows the localized Builder reconnect error for a queued upload", async () => {
    const serverMessage = "Untrusted storage provider details";
    const originalFetch = globalThis.fetch;
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((input, init) =>
        String(input).startsWith("data:")
          ? originalFetch(input, init)
          : Promise.resolve(
              Response.json(
                {
                  errorCode: "builder_oauth_reauthorization_required",
                  error: serverMessage,
                },
                { status: 503 },
              ),
            ),
      );
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    const chat = ref.current;
    if (!chat) throw new Error("Chat did not mount");
    chatMocks.control.uploadFiles.mockImplementationOnce(async (files) => {
      await chatMocks.rootProps.clientOptions.upload(
        await chatMocks.transportOptions.operations.createUpload({
          threadId: "test-thread",
          descriptor: {
            name: files[0].name,
            mediaType: files[0].mediaType,
            size: files[0].size,
            purpose: "message",
          },
        }),
        files[0],
      );
      return [];
    });

    try {
      await act(async () => {
        await expect(
          chat.queueMessage("Describe this later", [
            "data:image/png;base64,SGVsbG8=",
          ]),
        ).rejects.toMatchObject({
          message: "agentChat.composer.uploadBuilderReconnect",
          code: "upload_builder_oauth_reauthorization_required",
          status: 503,
          retryable: false,
        });
      });
      expect(container.textContent).toContain(
        "agentChat.composer.uploadBuilderReconnect",
      );
      expect(container.textContent).not.toContain(serverMessage);
      expect(chatMocks.control.queueMessage).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  });

  it.each([
    [503, '{"errorCode":"unknown","error":"untrusted"}', true],
    [503, '{"errorCode":', true],
    [503, "untrusted non-JSON response", true],
    [400, '{"errorCode":"builder_oauth_reauthorization_required"}', false],
  ])(
    "preserves upload fallback for HTTP %s with body %s",
    async (status, body, retryable) => {
      const fetch = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(new Response(body, { status }));
      await mount(baseProps());
      try {
        await expect(
          chatMocks.rootProps.clientOptions.upload(
            await chatMocks.transportOptions.operations.createUpload({
              threadId: "test-thread",
              descriptor: {
                name: "reference.png",
                mediaType: "image/png",
                size: 4,
                purpose: "message",
              },
            }),
            {
              name: "reference.png",
              mediaType: "image/png",
              size: 4,
              body: new Blob(["data"], { type: "image/png" }),
            },
          ),
        ).rejects.toMatchObject({
          message:
            status === 503
              ? "agentChat.composer.uploadUnavailable"
              : "agentChat.composer.uploadFailed",
          code: status === 503 ? "upload_unavailable" : "upload_http_400",
          status,
          retryable,
        });
      } finally {
        fetch.mockRestore();
      }
    },
  );

  it("localizes an upload that never reached the server", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("Failed to fetch"));
    await mount(baseProps());

    try {
      await expect(
        chatMocks.rootProps.clientOptions.upload(
          await chatMocks.transportOptions.operations.createUpload({
            threadId: "test-thread",
            descriptor: {
              name: "reference.png",
              mediaType: "image/png",
              size: 4,
              purpose: "message",
            },
          }),
          {
            name: "reference.png",
            mediaType: "image/png",
            size: 4,
            body: new Blob(["data"], { type: "image/png" }),
          },
        ),
      ).rejects.toMatchObject({
        message: "agentChat.composer.uploadOffline",
        code: "upload_network_error",
        retryable: true,
      });
    } finally {
      fetch.mockRestore();
    }
  });

  it("names a file over the upload limit before uploading anything", async () => {
    await mount(baseProps());
    const notes = new File(["notes"], "notes.txt", { type: "text/plain" });
    const huge = new File(["video"], "huge.mov", { type: "video/quicktime" });
    Object.defineProperty(huge, "size", { value: 26 * 1024 * 1024 });

    await act(async () => {
      await expect(
        chatMocks.composerProps.onSubmit("Review these", [notes, huge], [], {
          intent: "immediate",
        }),
      ).rejects.toMatchObject({
        message: "huge.mov: agentChat.composer.fileTooLarge",
        code: "upload_failed",
      });
    });

    expect(chatMocks.control.uploadFiles).not.toHaveBeenCalled();
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("reuses the files that uploaded when a sibling failed", async () => {
    await mount(baseProps());
    const notes = new File(["notes"], "notes.txt", { type: "text/plain" });
    const sheet = new File(["sheet"], "sheet.csv", { type: "text/csv" });
    const notesPart = {
      type: "file" as const,
      name: "notes.txt",
      mediaType: "text/plain",
      url: "https://files.example.test/notes.txt",
    };
    const sheetPart = {
      type: "file" as const,
      name: "sheet.csv",
      mediaType: "text/csv",
      url: "https://files.example.test/sheet.csv",
    };
    chatMocks.control.uploadFiles
      .mockRejectedValueOnce(
        new AgentKitUploadError(
          [
            {
              index: 1,
              name: "sheet.csv",
              error: new Error("agentChat.composer.uploadUnavailable"),
            },
          ],
          [{ index: 0, part: notesPart }],
        ),
      )
      .mockResolvedValueOnce([sheetPart]);

    await act(async () => {
      await expect(
        chatMocks.composerProps.onSubmit("Compare", [notes, sheet], [], {
          intent: "immediate",
        }),
      ).rejects.toThrow("sheet.csv: agentChat.composer.uploadUnavailable");
    });
    await act(async () => {
      await chatMocks.composerProps.onSubmit("Compare", [notes, sheet], [], {
        intent: "immediate",
      });
    });

    expect(chatMocks.control.uploadFiles).toHaveBeenCalledTimes(2);
    expect(chatMocks.control.uploadFiles.mock.calls[1]?.[0]).toMatchObject([
      { name: "sheet.csv" },
    ]);
    expect(
      chatMocks.control.sendMessage.mock.calls[0]?.[0].attachments,
    ).toEqual([notesPart, sheetPart]);
  });

  it("keeps an upload when provider readiness flips while it runs", async () => {
    const props = baseProps();
    await mount(props);
    const file = new File(["image"], "keep.png", { type: "image/png" });
    const uploading = Promise.withResolvers<FilePart[]>();
    chatMocks.control.uploadFiles.mockReturnValueOnce(uploading.promise);
    let submission!: Promise<void>;
    await act(async () => {
      submission = chatMocks.composerProps.onSubmit("Use this", [file], [], {
        intent: "immediate",
      });
      await vi.waitFor(() =>
        expect(chatMocks.control.uploadFiles).toHaveBeenCalledOnce(),
      );
    });

    await act(async () =>
      root.render(
        <AgentKitAssistantChat {...props} composerSubmissionDisabled />,
      ),
    );
    await act(async () => {
      uploading.resolve([
        {
          type: "file",
          name: "keep.png",
          mediaType: "image/png",
          url: "https://files.example.test/keep.png",
        },
      ]);
      await submission;
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(
      chatMocks.control.sendMessage.mock.calls[0]?.[0].attachments,
    ).toEqual([
      {
        type: "file",
        name: "keep.png",
        mediaType: "image/png",
        url: "https://files.example.test/keep.png",
      },
    ]);
  });

  it("stores no inline image bytes in thread or queue snapshots", async () => {
    const dataUrl = "data:image/png;base64,aGVsbG8=";
    chatMocks.thread.messages = [
      {
        id: "user-image",
        role: "user",
        createdAt: "2026-10-09T00:00:00.000Z",
        parts: [
          { type: "text", text: "Use this image" },
          {
            type: "file",
            name: "inline.png",
            mediaType: "image/png",
            url: dataUrl,
          },
          {
            type: "file",
            name: "durable.png",
            mediaType: "image/png",
            url: "https://files.example.test/durable.png",
          },
          {
            type: "file",
            name: "opaque-id.png",
            mediaType: "image/png",
            url: "https://files.example.test/opaque-id.png?token=secret",
            fileId: "4b1f4cc034da4c8c8fe4a5d20fa87a32",
          },
          {
            type: "file",
            name: "raw.png",
            mediaType: "image/png",
            url: "AQID",
          },
          {
            type: "file",
            name: "signed.png",
            mediaType: "image/png",
            url: "https://files.example.test/signed.png?token=secret",
          },
        ],
      },
    ];
    chatMocks.thread.events = [
      {
        type: "message.created",
        message: chatMocks.thread.messages[0],
      },
    ];
    chatMocks.thread.queuedMessages = [
      {
        id: "queued-image",
        threadId: "thread-1",
        text: "And this one",
        createdAt: "2026-10-09T00:00:01.000Z",
        attachments: [
          {
            type: "file",
            name: "queued.png",
            mediaType: "image/png",
            url: dataUrl,
          },
          {
            type: "file",
            name: "queued-signed.png",
            mediaType: "image/png",
            url: "https://files.example.test/queued.png?token=secret",
          },
        ],
        requestAttachments: [
          { type: "image", name: "pending.png", data: dataUrl },
          {
            type: "image",
            name: "resized.png",
            data: dataUrl,
            url: "https://files.example.test/resized.png",
          },
          {
            type: "image",
            name: "signed.png",
            url: "https://files.example.test/signed.png?token=secret",
          },
        ],
      },
    ];
    const ref = createRef<AssistantChatHandle>();
    await mount(
      baseProps({ createTransport: () => chatMocks.transport as never }),
      ref,
    );

    const snapshot = ref.current?.exportThreadSnapshot();
    const threadData = snapshot?.threadData ?? "";
    const saved = JSON.parse(threadData);

    expect(threadData).not.toContain("base64,");
    expect(threadData).not.toContain("data:image");
    expect(threadData).not.toContain("AQID");
    expect(threadData).not.toContain("token=secret");
    expect(saved.agentKit.messages[0].parts).toEqual([
      { type: "text", text: "Use this image" },
      {
        type: "file",
        name: "inline.png",
        mediaType: "image/png",
        omitted: "inline-bytes",
      },
      {
        type: "file",
        name: "durable.png",
        mediaType: "image/png",
        url: "https://files.example.test/durable.png",
      },
      {
        type: "file",
        name: "opaque-id.png",
        mediaType: "image/png",
        fileId: "4b1f4cc034da4c8c8fe4a5d20fa87a32",
      },
      {
        type: "file",
        name: "raw.png",
        mediaType: "image/png",
        omitted: "unsafe-url",
      },
      {
        type: "file",
        name: "signed.png",
        mediaType: "image/png",
        omitted: "unsafe-url",
      },
    ]);
    expect(saved.queuedMessages[0].requestAttachments).toEqual([
      {
        type: "image",
        name: "resized.png",
        url: "https://files.example.test/resized.png",
      },
    ]);
    expect(
      chatMocks.thread.messages[0].parts.some(
        (part: { url?: string }) => part.url === dataUrl,
      ),
    ).toBe(true);
  });

  it.each([
    ["an app send", { submitMessageId: "submit-app-deferred" }, true],
    ["a typed send", undefined, false],
  ] as const)(
    "remembers whether a deferred submission was %s",
    async (_label, options, fromApp) => {
      chatMocks.history = { isRestoring: true };
      const ref = createRef<AssistantChatHandle>();
      await mount(baseProps(), ref);

      await act(async () => {
        await ref.current?.sendMessage("Queue this", undefined, options);
      });

      const stored = JSON.stringify([...chatMocks.appState.values()]);
      expect(stored).toContain("Queue this");
      expect(stored.includes('"deferredFromApp":true')).toBe(fromApp);
    },
  );

  it("uploads inline images before storing a deferred submission", async () => {
    chatMocks.history = { isRestoring: true };
    const submissionExpiresAt = Date.now() + 20_000;
    chatMocks.control.uploadFiles.mockResolvedValueOnce([
      {
        type: "file",
        name: "image",
        mediaType: "image/png",
        url: "https://files.example.test/image.png",
      },
    ]);
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);

    await act(async () => {
      await ref.current?.sendMessage(
        "Use this image",
        ["data:image/png;base64,aGVsbG8="],
        { submissionExpiresAt },
      );
    });

    const stored = JSON.stringify([...chatMocks.appState.values()]);
    expect(chatMocks.control.uploadFiles).toHaveBeenCalledOnce();
    expect(stored).toContain("https://files.example.test/image.png");
    expect(stored).toContain(String(submissionExpiresAt));
    expect(stored).not.toContain("base64,");
    expect(stored).not.toContain("data:image");
  });

  it("does not report a deferred retry as submitted if saving passes its deadline", async () => {
    chatMocks.history = { isRestoring: true };
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(
      threadId,
      (character) => character.codePointAt(0)?.toString(16) ?? "",
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000);
    const compareAndSet = vi.mocked(compareAndSetClientAppState);
    const originalCompareAndSet = compareAndSet.getMockImplementation();
    if (!originalCompareAndSet) {
      throw new Error("Expected the app-state compare-and-set mock.");
    }
    let advancedDeadline = false;
    compareAndSet.mockImplementation(async (...args) => {
      const saved = await originalCompareAndSet(...args);
      if (args[0] === stateKey && args[2] !== null && !advancedDeadline) {
        advancedDeadline = true;
        now.mockReturnValue(1_001);
      }
      return saved;
    });
    const results: CustomEvent[] = [];
    const listener = (event: Event) => results.push(event as CustomEvent);
    window.addEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
    const ref = createRef<AssistantChatHandle>();

    try {
      await mount(baseProps(), ref);
      await expect(
        ref.current?.sendMessage("Retry the same deck prompt", undefined, {
          submissionExpiresAt: 1_001,
          submitMessageId: "deadline-during-save",
        }),
      ).resolves.toEqual({
        status: "rejected",
        reason: "submission-expired",
      });
      expect(chatMocks.appState.has(stateKey)).toBe(false);
      expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
      expect(results.map((event) => event.detail)).toContainEqual({
        submitMessageId: "deadline-during-save",
        delivered: false,
        reason: "submission-expired",
      });
    } finally {
      window.removeEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
      compareAndSet.mockImplementation(originalCompareAndSet);
      now.mockRestore();
    }
  });

  it("removes an expired deferred submission without dispatching it", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.codePointAt(0)!.toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    chatMocks.appState.set(stateKey, {
      version: 1,
      threadId,
      submissions: [
        {
          id: "expired-deferred-submit",
          threadId,
          text: "Create a deck",
          submissionExpiresAt: Date.now() - 1,
          fileParts: [],
          references: [],
          composerOptions: {},
          options: {},
        },
      ],
    });
    const results: CustomEvent[] = [];
    const listener = (event: Event) => results.push(event as CustomEvent);
    window.addEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);

    await mount(baseProps());
    await flush();
    window.removeEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);

    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(chatMocks.appState.has(stateKey)).toBe(false);
    expect(results.map((event) => event.detail)).toContainEqual({
      submitMessageId: "expired-deferred-submit",
      delivered: false,
      reason: "submission-expired",
    });
  });

  it("rechecks only submission scope after upload and reports its reason", async () => {
    const uploading = Promise.withResolvers<FilePart[]>();
    chatMocks.control.uploadFiles.mockReturnValueOnce(uploading.promise);
    const ref = createRef<AssistantChatHandle>();
    const firstScope = { type: "design", id: "first" };
    await mount(baseProps({ contextScope: firstScope }), ref);
    chatMocks.fetchProviderState.mockClear();

    let submission!: Promise<void>;
    await act(async () => {
      submission = chatMocks.composerProps.onSubmit(
        "Analyze these notes",
        [
          new File(["Read the attached notes."], "notes.txt", {
            type: "text/plain",
          }),
        ],
        [],
        { intent: "immediate" },
      );
      await vi.waitFor(() =>
        expect(chatMocks.control.uploadFiles).toHaveBeenCalledOnce(),
      );
    });
    expect(chatMocks.fetchProviderState).toHaveBeenCalledOnce();

    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({ contextScope: { type: "design", id: "second" } })}
          ref={ref}
        />,
      );
    });
    await act(async () => {
      uploading.resolve([
        {
          type: "file",
          name: "notes.txt",
          mediaType: "text/plain",
          url: "https://files.example.test/notes.txt",
        },
      ]);
      await expect(submission).rejects.toMatchObject({
        code: "submission_scope_changed",
      });
    });

    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(chatMocks.fetchProviderState).toHaveBeenCalledOnce();
  });

  it("does not clear persisted selection when hydration fails", async () => {
    chatMocks.appState.set("pending-selection-context", {
      text: "selection to preserve",
      capturedAt: Date.now(),
    });
    vi.mocked(readClientAppState).mockImplementation(async (key) => {
      if (key === "pending-selection-context") {
        throw new Error("network unavailable");
      }
      return chatMocks.appState.get(key) ?? null;
    });

    await mount(baseProps());
    await flush();

    await act(async () => {
      await chatMocks.composerProps.onSubmit(
        "Send without selection",
        [],
        [],
        {},
      );
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(chatMocks.control.sendMessage.mock.calls[0][0].text).toBe(
      "Send without selection",
    );
    expect(
      chatMocks.control.sendMessage.mock.calls[0]?.[0]?.options?.metadata,
    ).not.toHaveProperty("agentNativeSkipPendingSelectionContext");
    expect(deleteClientAppState).not.toHaveBeenCalled();
    expect(chatMocks.appState.has("pending-selection-context")).toBe(true);
  });

  it("preserves a selection attached while composer files upload", async () => {
    let resolveUpload!: (
      parts: Awaited<ReturnType<typeof chatMocks.control.uploadFiles>>,
    ) => void;
    chatMocks.control.uploadFiles.mockImplementationOnce(
      () => new Promise((resolve) => (resolveUpload = resolve)),
    );
    await mount(baseProps());
    await flush();

    const image = new File(["image bytes"], "slide-image.png", {
      type: "image/png",
    });
    let submitPromise!: Promise<void>;
    await act(async () => {
      submitPromise = chatMocks.composerProps.onSubmit(
        "Describe this slide",
        [image],
        [],
        {
          attachments: [
            { id: "image-1", type: "image", name: image.name, file: image },
          ],
        },
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const capturedAt = Date.now();
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent("agent-panel:selection-attached", {
          detail: { text: "New selection" },
        }),
      );
      chatMocks.appState.set("pending-selection-context", {
        text: "New selection",
        capturedAt,
      });
      resolveUpload([
        {
          type: "file",
          name: image.name,
          mediaType: image.type,
          url: "https://files.example.test/slide-image.png",
        },
      ]);
      await submitPromise;
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(chatMocks.control.sendMessage.mock.calls[0][0].text).toBe(
      "Describe this slide",
    );
    expect(chatMocks.control.sendMessage.mock.calls[0]?.[0]).toMatchObject({
      options: {
        metadata: { agentNativeSkipPendingSelectionContext: true },
      },
    });
    expect(deleteClientAppState).not.toHaveBeenCalled();
    expect(chatMocks.appState.get("pending-selection-context")).toEqual({
      text: "New selection",
      capturedAt,
    });
  });

  it("hydrates pending selection before constructing the send", async () => {
    let resolveSelectionRead!: (value: unknown) => void;
    vi.mocked(readClientAppState).mockImplementation(async (key) => {
      if (key === "pending-selection-context") {
        return await new Promise((resolve) => {
          resolveSelectionRead = resolve;
        });
      }
      return chatMocks.appState.get(key) ?? null;
    });
    await mount(baseProps());

    let submitPromise!: Promise<void>;
    await act(async () => {
      submitPromise = chatMocks.composerProps.onSubmit(
        "Use the selected text",
        [],
        [],
        {},
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(deleteClientAppState).not.toHaveBeenCalled();

    await act(async () => {
      resolveSelectionRead({
        value: { text: "Hydrated selection", capturedAt: Date.now() },
      });
      await submitPromise;
    });

    expect(chatMocks.control.sendMessage.mock.calls[0]?.[0]).toMatchObject({
      text: expect.stringContaining("Hydrated selection"),
      options: {
        metadata: { agentNativeSkipPendingSelectionContext: true },
      },
    });
  });

  it("acknowledges an accepted app submission while the run remains pending and never retracts it", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    const pending = Promise.withResolvers<void>();
    chatMocks.control.sendMessage.mockImplementationOnce((input: any) => {
      input.onSubmissionAccepted();
      input.onSubmissionAccepted();
      return pending.promise;
    });
    const results: unknown[] = [];
    const listener = (event: Event) =>
      results.push((event as CustomEvent).detail);
    window.addEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
    let submission!: Promise<AssistantChatSubmitResult>;
    try {
      await act(async () => {
        submission = ref.current!.sendMessage("Summarize", undefined, {
          submitMessageId: "accepted-pending",
        });
        await flush();
      });
      expect(results).toEqual([
        {
          submitMessageId: "accepted-pending",
          delivered: true,
          reason: undefined,
        },
      ]);
      await act(async () => {
        pending.reject(new Error("Provider failed later"));
        await submission.catch(() => undefined);
      });
      expect(results).toHaveLength(1);
    } finally {
      window.removeEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
    }
  });

  it("does not acknowledge an optimistic queued message when its queue write fails", async () => {
    chatMocks.thread.activeRunIds = ["run-active"];
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    chatMocks.control.sendMessage.mockImplementationOnce(async (input: any) => {
      input.onLocalSubmit?.();
      throw new Error("Queue write failed");
    });
    const results: any[] = [];
    const listener = (event: Event) =>
      results.push((event as CustomEvent).detail);
    window.addEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
    try {
      await act(async () => {
        await ref
          .current!.sendMessage("Queue this", undefined, {
            submitMessageId: "queue-failed",
          })
          .catch(() => undefined);
      });
      expect(results).toHaveLength(1);
      expect(results[0]).toMatchObject({
        submitMessageId: "queue-failed",
        delivered: false,
      });
    } finally {
      window.removeEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
    }
  });

  it("reports rejection before local acceptance", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    chatMocks.control.sendMessage.mockRejectedValueOnce(
      new Error("Failed before acceptance"),
    );
    const results: any[] = [];
    const listener = (event: Event) =>
      results.push((event as CustomEvent).detail);
    window.addEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
    try {
      await act(async () => {
        await ref
          .current!.sendMessage("Summarize", undefined, {
            submitMessageId: "rejected-before",
          })
          .catch(() => undefined);
      });
      expect(results).toHaveLength(1);
      expect(results[0]).toMatchObject({
        submitMessageId: "rejected-before",
        delivered: false,
      });
    } finally {
      window.removeEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
    }
  });

  it("preserves the composer local-submit callback exactly once", async () => {
    await mount(baseProps());
    const onLocalSubmit = vi.fn();
    chatMocks.control.sendMessage.mockImplementationOnce(async (input: any) => {
      input.onLocalSubmit();
    });
    await act(async () => {
      await chatMocks.composerProps.onSubmit("Summarize", [], [], {
        onLocalSubmit,
      });
    });
    expect(onLocalSubmit).toHaveBeenCalledOnce();
  });

  it("rejects unresolved sends before uploading or queueing their attachments", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      state: "unknown",
    };
    const ref = createRef<AssistantChatHandle>();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    const props = baseProps({});
    await act(async () => {
      root.render(<AgentKitAssistantChat ref={ref} {...props} />);
    });
    const results: CustomEvent[] = [];
    const listener = (event: Event) => results.push(event as CustomEvent);
    window.addEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
    let sendResult!: AssistantChatSubmitResult;
    await act(async () => {
      ref.current?.prefillMessage("Visible composer draft");
      sendResult = await ref.current!.sendMessage(
        "Wait for the provider",
        undefined,
        {
          submitMessageId: "pending-provider-submit",
          attachments: [
            {
              type: "text/plain",
              name: "notes.txt",
              text: "private attachment body",
            },
          ],
        },
      );
    });
    expect(sendResult).toEqual({
      status: "rejected",
      reason: "submission-unavailable",
    });
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(results.map((event) => event.detail)).toEqual([
      {
        submitMessageId: "pending-provider-submit",
        delivered: false,
        reason: "submission-unavailable",
      },
    ]);
    expect(chatMocks.composerProps.initialText).toBe("Visible composer draft");
    expect(chatMocks.control.uploadFiles).not.toHaveBeenCalled();
    expect(
      [...chatMocks.appState.keys()].some((key) =>
        key.startsWith("agentkit-deferred-provider-submissions:"),
      ),
    ).toBe(false);
    window.removeEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
  });

  it("uploads data URL image references before persisting a deferred send", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.codePointAt(0)!.toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    const inlineImageUrl = "data:image/png;base64,aGVsbG8=";
    chatMocks.history = { isRestoring: true };
    chatMocks.control.uploadFiles.mockResolvedValueOnce([
      {
        type: "file",
        name: "reference.png",
        mediaType: "image/png",
        url: "https://files.example.test/reference.png",
      },
    ]);
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);

    await act(async () => {
      await ref.current!.sendMessage("Describe this image", undefined, {
        attachments: [
          {
            type: "image",
            name: "reference.png",
            contentType: "image/png",
            url: inlineImageUrl,
          },
        ],
      });
    });

    const persisted = chatMocks.appState.get(stateKey) as any;
    expect(chatMocks.control.uploadFiles).toHaveBeenCalledOnce();
    expect(persisted.submissions[0].fileParts).toEqual([
      expect.objectContaining({
        type: "file",
        url: "https://files.example.test/reference.png",
      }),
    ]);
    expect(JSON.stringify(persisted)).not.toContain("data:image/");
    expect(JSON.stringify(persisted)).not.toContain("aGVsbG8=");
  });

  it("rejects an inline URL in a deferred recovery file part before persistence", async () => {
    chatMocks.history = { isRestoring: true };
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);

    await act(async () => {
      await expect(
        ref.current!.sendRecoveryMessage(
          "Continue with this image",
          "continue",
          ["data:image/png;base64,INLINE_RECOVERY_BYTES"],
        ),
      ).rejects.toThrow("did not receive a durable reference");
    });

    expect(
      [...chatMocks.appState.keys()].some((key) =>
        key.startsWith("agentkit-deferred-provider-submissions:"),
      ),
    ).toBe(false);
    expect(JSON.stringify([...chatMocks.appState.values()])).not.toContain(
      "INLINE_RECOVERY_BYTES",
    );
  });

  it.each(["references", "composerOptions", "options"] as const)(
    "rejects nested inline image payloads in deferred %s before the app-state CAS",
    async (location) => {
      const threadId = `thread-deferred-${location}`;
      const encodedThreadId = Array.from(threadId, (character) =>
        character.codePointAt(0)!.toString(16),
      ).join("-");
      const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
      vi.mocked(compareAndSetClientAppState).mockClear();

      const inlineImageUrl = "data:image/png;base64,DEFERRED_SQL_IMAGE_BYTES";
      const rawImageBytesBase64 = "A".repeat(128);
      const submission: any = {
        id: `deferred-${location}`,
        threadId,
        text: "Use this reference",
        fileParts: [],
        references: [],
        composerOptions: {},
        options: {},
      };
      if (location === "references") {
        submission.references = [
          {
            type: "file",
            path: "/reference.png",
            name: "reference.png",
            source: "resource",
            metadata: { preview: inlineImageUrl },
          },
        ];
      } else if (location === "composerOptions") {
        submission.composerOptions = {
          contextItems: [
            {
              key: "reference",
              title: "Reference",
              context: "Selected reference",
              preview: inlineImageUrl,
            },
          ],
        };
      } else {
        submission.options = {
          image: { base64: rawImageBytesBase64 },
        };
      }

      await expect(
        updateDeferredProviderSubmissions(threadId, () => [submission]),
      ).rejects.toThrow(
        location === "options"
          ? "inline image bytes cannot be persisted"
          : "inline attachment data cannot be persisted",
      );

      expect(compareAndSetClientAppState).not.toHaveBeenCalled();
      expect(chatMocks.appState.has(stateKey)).toBe(false);
      expect(JSON.stringify([...chatMocks.appState.values()])).not.toContain(
        "DEFERRED_SQL_IMAGE_BYTES",
      );
      expect(JSON.stringify([...chatMocks.appState.values()])).not.toContain(
        rawImageBytesBase64,
      );
    },
  );

  it("allows pasted data URL examples in deferred message text", async () => {
    const threadId = `thread-deferred-text-example`;
    const text = `Example image URL: data:image/png;base64,${"A".repeat(128)}`;
    const submission = {
      id: "deferred-text-example",
      threadId,
      text,
      fileParts: [],
      references: [],
      composerOptions: {},
      options: {},
    };

    await expect(
      updateDeferredProviderSubmissions(threadId, () => [submission]),
    ).resolves.toEqual([submission]);
  });

  it.each(["dataURL", "body"] as const)(
    "rejects raw image bytes under a deferred %s field",
    async (fieldName) => {
      const threadId = `thread-deferred-${fieldName}`;
      const submission = {
        id: `deferred-${fieldName}`,
        threadId,
        text: "Describe this image",
        fileParts: [],
        references: [],
        composerOptions: {},
        options: { image: { [fieldName]: "A".repeat(128) } },
      };

      await expect(
        updateDeferredProviderSubmissions(threadId, () => [submission]),
      ).rejects.toThrow("inline image bytes cannot be persisted");
    },
  );

  it("cleans legacy deferred image bytes and surfaces a reattach action", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.codePointAt(0)!.toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    const inlineImageUrl = "data:image/png;base64,LEGACY_DEFERRED_IMAGE_BYTES";
    chatMocks.appState.set(stateKey, {
      version: 1,
      threadId,
      submissions: [
        {
          id: "legacy-deferred-image",
          threadId,
          text: "Describe this image",
          fileParts: [],
          requestAttachments: [
            {
              type: "image",
              name: "reference.png",
              contentType: "image/png",
              data: inlineImageUrl,
            },
          ],
          references: [],
          composerOptions: {},
          options: {
            deferredRequestAttachments: [
              {
                type: "image",
                name: "reference.png",
                contentType: "image/png",
                data: inlineImageUrl,
              },
            ],
          },
        },
      ],
    });

    await mount(baseProps());
    await flush();

    const persisted = chatMocks.appState.get(stateKey);
    expect(JSON.stringify(persisted)).not.toContain("data:image");
    expect(persisted).toMatchObject({
      submissions: [
        {
          failed: true,
          attachmentRestoreRequired: true,
          requestAttachments: [],
          options: { deferredRequestAttachments: [] },
        },
      ],
    });
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "agentChat.recovery.retryAttachmentUnavailable",
    );
    expect(
      [...container.querySelectorAll("button")].some(
        (button) => button.textContent === "agentChat.common.retry",
      ),
    ).toBe(false);
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("keeps deferred image options with a durable ref during legacy cleanup", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.codePointAt(0)!.toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    const inlineImageUrl = "data:image/png;base64,LEGACY_DEFERRED_IMAGE_BYTES";
    const referenceUrl = "https://files.example.test/reference.png";
    vi.mocked(compareAndSetClientAppState).mockClear();
    chatMocks.appState.set(stateKey, {
      version: 1,
      threadId,
      submissions: [
        {
          id: "legacy-deferred-image-with-durable-ref",
          threadId,
          text: "Describe this image",
          fileParts: [
            {
              type: "file",
              name: "reference.png",
              mediaType: "image/png",
              url: referenceUrl,
            },
          ],
          requestAttachments: [
            {
              type: "image",
              name: "reference.png",
              contentType: "image/png",
              url: referenceUrl,
            },
          ],
          references: [],
          composerOptions: {},
          options: {
            deferredFileParts: [
              {
                type: "file",
                name: "reference.png",
                mediaType: "image/png",
                url: referenceUrl,
                data: inlineImageUrl,
              },
            ],
            deferredRequestAttachments: [
              {
                type: "image",
                name: "reference.png",
                contentType: "image/png",
                referenceUrl,
                data: inlineImageUrl,
              },
            ],
          },
        },
      ],
    });

    await mount(baseProps());
    await flush();

    const stateWrites = vi
      .mocked(compareAndSetClientAppState)
      .mock.calls.filter(([key]) => key === stateKey);
    expect(stateWrites.length).toBeGreaterThan(0);
    expect(JSON.stringify(stateWrites.map(([, , next]) => next))).not.toContain(
      "data:image",
    );
    expect(chatMocks.appState.has(stateKey)).toBe(false);
    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(request.attachments).toContainEqual({
      type: "file",
      name: "reference.png",
      mediaType: "image/png",
      url: referenceUrl,
    });
    expect(request.requestAttachments).toContainEqual({
      type: "image",
      name: "reference.png",
      contentType: "image/png",
      url: referenceUrl,
    });
  });

  it("still marks inline bytes in unrelated deferred options as unrecoverable", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.codePointAt(0)!.toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    const inlineImageUrl = "data:image/png;base64,LEGACY_OPTION_IMAGE_BYTES";
    chatMocks.appState.set(stateKey, {
      version: 1,
      threadId,
      submissions: [
        {
          id: "legacy-deferred-unrelated-option-payload",
          threadId,
          text: "Describe this image",
          fileParts: [],
          references: [],
          composerOptions: {},
          options: {
            deferredRequestAttachments: [
              {
                type: "image",
                name: "reference.png",
                url: "https://files.example.test/reference.png",
                data: inlineImageUrl,
              },
            ],
            unrelatedPayload: { image: inlineImageUrl },
          },
        },
      ],
    });

    await mount(baseProps());
    await flush();

    expect(chatMocks.appState.get(stateKey)).toMatchObject({
      submissions: [{ failed: true, attachmentRestoreRequired: true }],
    });
    expect(JSON.stringify(chatMocks.appState.get(stateKey))).not.toContain(
      "data:image",
    );
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("marks a legacy inline reference lost when only an unrelated file remains", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.codePointAt(0)!.toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    const inlineImageUrl = "data:image/png;base64,LEGACY_REFERENCE_IMAGE_BYTES";
    chatMocks.appState.set(stateKey, {
      version: 1,
      threadId,
      submissions: [
        {
          id: "legacy-reference-with-unrelated-file",
          threadId,
          text: "Describe this reference",
          fileParts: [
            {
              type: "file",
              name: "notes.txt",
              mediaType: "text/plain",
              url: "https://files.example.test/notes.txt",
            },
          ],
          requestAttachments: [],
          references: [
            {
              type: "file",
              path: "/reference.png",
              name: "reference.png",
              source: "resource",
              metadata: { preview: inlineImageUrl },
            },
          ],
          composerOptions: {},
          options: {},
        },
      ],
    });

    await mount(baseProps());
    await flush();

    expect(chatMocks.appState.get(stateKey)).toMatchObject({
      submissions: [
        {
          failed: true,
          attachmentRestoreRequired: true,
          fileParts: [{ name: "notes.txt" }],
        },
      ],
    });
    expect(JSON.stringify(chatMocks.appState.get(stateKey))).not.toContain(
      "data:image",
    );
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("keeps a legacy inline reference when its matching durable image remains", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.codePointAt(0)!.toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    const inlineImageUrl = "data:image/png;base64,LEGACY_REFERENCE_IMAGE_BYTES";
    const referenceUrl = "https://files.example.test/reference.png";
    chatMocks.appState.set(stateKey, {
      version: 1,
      threadId,
      submissions: [
        {
          id: "legacy-reference-with-durable-image",
          threadId,
          text: "Describe this reference",
          fileParts: [
            {
              type: "file",
              name: "reference.png",
              mediaType: "image/png",
              url: referenceUrl,
            },
          ],
          requestAttachments: [],
          references: [
            {
              type: "file",
              path: "/reference.png",
              name: "reference.png",
              source: "resource",
              metadata: { preview: inlineImageUrl },
            },
          ],
          composerOptions: {},
          options: {},
        },
      ],
    });

    await mount(baseProps());
    await flush();

    expect(chatMocks.appState.has(stateKey)).toBe(false);
    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(
      chatMocks.control.sendMessage.mock.calls[0]?.[0].attachments,
    ).toContainEqual({
      type: "file",
      name: "reference.png",
      mediaType: "image/png",
      url: referenceUrl,
    });
  });

  it("shows the setup card when deferred replay is refused for missing setup", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.charCodeAt(0).toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    chatMocks.readiness = {
      canChat: true,
      missing: false,
      setupHint: false,
      answerRevision: 1,
      state: "configured",
    };
    chatMocks.appState.set(stateKey, {
      version: 1,
      threadId,
      submissions: [
        {
          id: "deferred-setup-refusal",
          threadId,
          text: "Send this after reconnecting",
          fileParts: [],
          references: [],
          composerOptions: {},
          options: {},
        },
      ],
    });
    let rejectDispatch: ((error: unknown) => void) | undefined;
    chatMocks.control.sendMessage.mockImplementationOnce(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectDispatch = reject;
        }),
    );
    const setupRequired = Object.assign(new Error("Setup required"), {
      code: "AGENT_CHAT_AI_SETUP_REQUIRED",
      state: "missing",
      status: 403,
    });
    const setupEvents: Event[] = [];
    const onSetupRequired = (event: Event) => setupEvents.push(event);
    window.addEventListener("agent-chat:missing-api-key", onSetupRequired);
    onTestFinished(() =>
      window.removeEventListener("agent-chat:missing-api-key", onSetupRequired),
    );

    await mount(baseProps());
    await vi.waitFor(() =>
      expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce(),
    );
    chatMocks.thread.messages = [
      {
        id: "optimistic",
        role: "user",
        parts: [{ type: "text", text: "Send this after reconnecting" }],
      },
    ];
    await act(async () =>
      root.render(<AgentKitAssistantChat {...baseProps()} />),
    );
    rejectDispatch?.(setupRequired);
    await flush();

    await vi.waitFor(() =>
      expect(
        container.querySelector('[data-testid="builder-setup-card"]'),
      ).not.toBeNull(),
    );
    expect(setupEvents).toHaveLength(1);
    expect(chatMocks.setupCardProps).toMatchObject({ attached: true });
    expect(chatMocks.providerGateProps).toBeNull();
  });

  it("shows a chat recovery card for a host-owned setup surface without a host hint", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.codePointAt(0)?.toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    chatMocks.readiness = {
      canChat: true,
      missing: false,
      setupHint: false,
      answerRevision: 1,
      state: "configured",
    };
    chatMocks.appState.set(stateKey, {
      version: 1,
      threadId,
      submissions: [
        {
          id: "host-deferred-setup-refusal",
          threadId,
          text: "Send this after reconnecting",
          fileParts: [],
          references: [],
          composerOptions: {},
          options: {},
        },
      ],
    });
    const props = baseProps({
      setupCardOwner: "host",
      showMissingApiKeySetup: false,
    });
    const missingSetupEvents: unknown[] = [];
    const recordMissingSetup = (event: Event) =>
      missingSetupEvents.push((event as CustomEvent<unknown>).detail);
    window.addEventListener("agent-chat:missing-api-key", recordMissingSetup);
    onTestFinished(() =>
      window.removeEventListener(
        "agent-chat:missing-api-key",
        recordMissingSetup,
      ),
    );
    chatMocks.control.sendMessage.mockImplementationOnce(async () => {
      chatMocks.thread.messages = [
        {
          id: "optimistic-user",
          role: "user",
          parts: [{ type: "text", text: "Send this after reconnecting" }],
        },
      ];
      await act(async () => root.render(<AgentKitAssistantChat {...props} />));
      throw Object.assign(new Error("Setup required"), {
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        state: "missing",
        status: 403,
      });
    });

    await mount(props);
    await flush();

    expect(
      container.querySelector('[data-testid="builder-setup-card"]'),
    ).not.toBeNull();
    expect(chatMocks.setupCardProps).toMatchObject({ attached: true });
    expect(chatMocks.providerGateProps).toBeNull();
    expect(missingSetupEvents).toContainEqual({
      tabId: props.tabId,
      threadId,
    });
    expect(chatMocks.rememberSetupRefusal).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ credentials: "include" }),
      expect.any(Number),
    );
  });

  it("keeps a failed deferred send visible until the user retries or dismisses it", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.codePointAt(0)!.toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    chatMocks.appState.set(stateKey, {
      version: 1,
      threadId,
      submissions: [
        {
          id: "deferred-failed-send",
          threadId,
          text: "Send this after reconnecting",
          fileParts: [],
          references: [],
          composerOptions: {},
          options: {},
        },
      ],
    });
    chatMocks.control.sendMessage.mockRejectedValueOnce(
      Object.assign(new Error("Bad request"), { status: 400 }),
    );

    await mount(baseProps());
    await flush();

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "agentChat.recovery.deferredSubmissionFailed",
    );

    chatMocks.control.sendMessage.mockResolvedValue(undefined);
    const retryButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "agentChat.common.retry",
    );
    expect(retryButton).toBeDefined();
    await act(async () => retryButton!.click());
    await flush();

    expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(2);
    expect(chatMocks.appState.has(stateKey)).toBe(false);
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("releases a deferred-send claim after an unmounted dispatch fails", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.codePointAt(0)!.toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    chatMocks.appState.set(stateKey, {
      version: 1,
      threadId,
      submissions: [
        {
          id: "deferred-unmount-send",
          threadId,
          text: "Send this after reconnecting",
          fileParts: [],
          references: [],
          composerOptions: {},
          options: {},
        },
      ],
    });
    let rejectDispatch!: (error: unknown) => void;
    chatMocks.control.sendMessage.mockImplementationOnce(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectDispatch = reject;
        }),
    );

    await mount(baseProps());
    await flush();
    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(
      (chatMocks.appState.get(stateKey) as any).submissions[0].claim.token,
    ).toBeTruthy();

    await unmount();
    root = undefined as unknown as Root;
    await act(async () => {
      rejectDispatch(
        Object.assign(new Error("Gateway unavailable"), { status: 503 }),
      );
    });
    await flush();

    expect(
      (chatMocks.appState.get(stateKey) as any).submissions[0],
    ).toMatchObject({
      attempts: 1,
    });
    expect(
      (chatMocks.appState.get(stateKey) as any).submissions[0].claim,
    ).toBeUndefined();

    await mount(baseProps());
    await flush();
    expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(2);
    expect(chatMocks.appState.has(stateKey)).toBe(false);
  });

  it("preserves another tab's live claim when retrying a stale deferred failure", async () => {
    const threadId = chatMocks.threadId;
    const encodedThreadId = Array.from(threadId, (character) =>
      character.codePointAt(0)!.toString(16),
    ).join("-");
    const stateKey = `agentkit-deferred-provider-submissions:${encodedThreadId}`;
    chatMocks.appState.set(stateKey, {
      version: 1,
      threadId,
      submissions: [
        {
          id: "deferred-other-tab-claim",
          threadId,
          text: "Send this after reconnecting",
          fileParts: [],
          references: [],
          composerOptions: {},
          options: {},
          failed: true,
        },
      ],
    });

    await mount(baseProps());
    await flush();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "agentChat.recovery.deferredSubmissionFailed",
    );

    const persisted = chatMocks.appState.get(stateKey) as any;
    const { failed: _failed, ...retryable } = persisted.submissions[0];
    chatMocks.appState.set(stateKey, {
      ...persisted,
      submissions: [
        {
          ...retryable,
          claim: { token: "other-tab", expiresAt: Date.now() + 60_000 },
        },
      ],
    });
    const retryButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "agentChat.common.retry",
    );
    expect(retryButton).toBeDefined();
    await act(async () => retryButton!.click());
    await flush();

    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(
      (chatMocks.appState.get(stateKey) as any).submissions[0].claim,
    ).toEqual({ token: "other-tab", expiresAt: expect.any(Number) });
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("does not loop when the dev checkpoint sees an empty thread", async () => {
    chatMocks.readThread = () => ({
      ...chatMocks.thread,
      messages: [...chatMocks.thread.messages],
      activeRunIds: [...chatMocks.thread.activeRunIds],
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await mount(baseProps());

    expect(
      consoleError.mock.calls.some(([message]) =>
        String(message).includes("Maximum update depth exceeded"),
      ),
    ).toBe(false);
    consoleError.mockRestore();
  });

  it("keeps an injected runtime stable until the host reload key changes", async () => {
    const customRuntime = { kind: "external-agent" } as never;
    const updatedRuntime = { kind: "external-agent", version: 2 } as never;
    await mount(
      baseProps({
        runtime: customRuntime,
        adapterReloadKey: "runtime-1",
        selectedModel: "model-1",
      }),
    );
    const transport = chatMocks.rootProps.transport;

    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({
            runtime: updatedRuntime,
            adapterReloadKey: "runtime-1",
            selectedModel: "model-2",
          })}
        />,
      );
    });

    expect(chatMocks.createTransport).toHaveBeenCalledOnce();
    expect(chatMocks.transportOptions.runtime).toBe(customRuntime);
    expect(chatMocks.createRuntime).not.toHaveBeenCalled();
    expect(chatMocks.rootProps.transport).toBe(transport);

    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({
            runtime: updatedRuntime,
            adapterReloadKey: "runtime-2",
            selectedModel: "model-2",
          })}
        />,
      );
    });

    expect(chatMocks.createTransport).toHaveBeenCalledTimes(2);
    expect(chatMocks.transportOptions.runtime).toBe(updatedRuntime);
  });

  it("keeps scoped history isolation current on the stable built-in transport", async () => {
    await mount(
      baseProps({
        contextScope: { type: "workspace-app", id: "app-one" },
        isolateHistoryByScope: true,
      }),
    );
    const transport = chatMocks.rootProps.transport;

    expect(chatMocks.createTransport).toHaveBeenCalledOnce();
    expect(chatMocks.transportOptions).toMatchObject({
      isolateHistoryByScope: true,
      scope: { type: "workspace-app", id: "app-one" },
    });

    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({
            contextScope: { type: "workspace-app", id: "app-two" },
            isolateHistoryByScope: false,
          })}
        />,
      );
    });

    expect(chatMocks.rootProps.transport).toBe(transport);
    expect(chatMocks.createTransport).toHaveBeenCalledOnce();
    expect(chatMocks.transportOptions.isolateHistoryByScope).toBe(false);
    expect(chatMocks.transportOptions.scope).toEqual({
      type: "workspace-app",
      id: "app-two",
    });
  });

  it("tells the turn which surface and sender it came from, and sends it once", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);

    await act(async () => {
      await chatMocks.composerProps.onSubmit("Typed by the user", [], [], {
        intent: "immediate",
      });
    });
    await act(async () => {
      await ref.current!.sendMessage("Sent by the app", undefined, {
        submitMessageId: "submit-app",
        surface: "deck-outline",
        references: [
          {
            type: "mention",
            path: "github",
            name: "GitHub",
            source: "workspace-integration",
            refType: "integration",
            refId: "github",
          },
        ],
      });
    });
    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps()}
          ref={ref}
          placeholder="Re-rendered"
        />,
      );
    });

    const metadata = chatMocks.control.sendMessage.mock.calls.map(
      ([input]) => (input as { metadata: Record<string, unknown> }).metadata,
    );
    expect(metadata).toHaveLength(2);
    expect(metadata[0]).not.toHaveProperty("submitMessageId");
    expect(metadata[0]).not.toHaveProperty("agentNativeSurface");
    expect(metadata[1]).toMatchObject({
      submitMessageId: "submit-app",
      agentNativeSurface: "deck-outline",
      references: [
        {
          type: "mention",
          path: "github",
          name: "GitHub",
          source: "workspace-integration",
          refType: "integration",
          refId: "github",
        },
      ],
    });
  });

  it("acknowledges accepted sends after transport acceptance", async () => {
    const ref = createRef<AssistantChatHandle>();
    let resolveSend!: () => void;
    chatMocks.control.sendMessage.mockImplementationOnce(
      () => new Promise<void>((resolve) => (resolveSend = resolve)),
    );
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<AgentKitAssistantChat ref={ref} {...baseProps()} />);
    });
    const results: CustomEvent[] = [];
    const listener = (event: Event) => results.push(event as CustomEvent);
    window.addEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
    let sendResult:
      | Awaited<ReturnType<AssistantChatHandle["sendMessage"]>>
      | undefined;
    let sendPromise: ReturnType<AssistantChatHandle["sendMessage"]> | undefined;

    await act(async () => {
      sendPromise = ref.current!.sendMessage("Create the draft", undefined, {
        submitMessageId: "submit-1",
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(results).toHaveLength(0);

    await act(async () => {
      resolveSend();
      sendResult = await sendPromise!;
    });

    expect(sendResult).toEqual({ status: "submitted" });
    expect(results.map((event) => event.detail)).toEqual([
      { submitMessageId: "submit-1", delivered: true },
    ]);
    window.removeEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
  });

  it("reports an attachment with nothing to upload as its own failed-send reason", async () => {
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    const results: CustomEvent[] = [];
    const listener = (event: Event) => results.push(event as CustomEvent);
    window.addEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);

    await act(async () => {
      await ref
        .current!.sendMessage("Use my notes", undefined, {
          submitMessageId: "submit-empty-attachment",
          attachments: [{ type: "file", name: "notes.txt" }],
        })
        .catch(() => undefined);
    });

    window.removeEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(results.map((event) => event.detail)).toEqual([
      {
        submitMessageId: "submit-empty-attachment",
        delivered: false,
        reason: "attachment-unreadable",
      },
    ]);
  });

  it("uploads imperative queued images before sending durable URL references", async () => {
    const ref = createRef<AssistantChatHandle>();
    const imageDataUrl = "data:image/png;base64,SGVsbG8=";
    const uploadedImage: FilePart = {
      type: "file",
      name: "image-1",
      mediaType: "image/png",
      url: "https://files.example.test/queued-image.png",
    };
    const steps: string[] = [];
    chatMocks.control.uploadFiles.mockImplementation(async () => {
      steps.push("upload");
      return [uploadedImage];
    });
    chatMocks.control.queueMessage.mockImplementation(async () => {
      steps.push("queue");
      return undefined;
    });
    await mount(baseProps(), ref);

    let result:
      | Awaited<ReturnType<AssistantChatHandle["queueMessage"]>>
      | undefined;
    await act(async () => {
      result = await ref.current!.queueMessage("Describe this later", [
        imageDataUrl,
      ]);
    });

    const queuedRequest = chatMocks.control.queueMessage.mock.calls[0]?.[0] as
      | Record<string, any>
      | undefined;
    expect(result).toEqual({ status: "submitted" });
    expect(steps).toEqual(["upload", "queue"]);
    expect(queuedRequest).toMatchObject({
      text: "Describe this later",
      attachments: [uploadedImage],
      requestAttachments: [
        {
          type: "image",
          name: "image-1",
          contentType: "image/png",
          url: uploadedImage.url,
        },
      ],
    });
    expect(queuedRequest?.requestAttachments?.[0]).not.toHaveProperty("data");
    expect(JSON.stringify(queuedRequest)).not.toContain(imageDataUrl);
  });

  it("uploads oversized queued inline images before applying request limits", async () => {
    const ref = createRef<AssistantChatHandle>();
    const imageDataUrl = `data:image/png;base64,${"A".repeat(
      MAX_AGENT_REQUEST_ATTACHMENT_DATA_CHARS + 4,
    )}`;
    const uploadedImage: FilePart = {
      type: "file",
      name: "image-1",
      mediaType: "image/png",
      url: "https://files.example.test/queued-image.png",
    };
    const steps: string[] = [];
    chatMocks.control.uploadFiles.mockImplementation(async () => {
      steps.push("upload");
      return [uploadedImage];
    });
    chatMocks.control.queueMessage.mockImplementation(async () => {
      steps.push("queue");
      return undefined;
    });
    await mount(baseProps(), ref);
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(new Blob(["image pixels"], { type: "image/png" })),
      );

    try {
      let result:
        | Awaited<ReturnType<AssistantChatHandle["queueMessage"]>>
        | undefined;
      await act(async () => {
        result = await ref.current!.queueMessage("Describe this later", [
          imageDataUrl,
        ]);
      });

      const queuedRequest = chatMocks.control.queueMessage.mock.calls[0]?.[0];
      expect(result).toEqual({ status: "submitted" });
      expect(steps).toEqual(["upload", "queue"]);
      expect(queuedRequest?.requestAttachments).toEqual([
        {
          type: "image",
          name: "image-1",
          contentType: "image/png",
          url: uploadedImage.url,
        },
      ]);
      expect(JSON.stringify(queuedRequest)).not.toContain(imageDataUrl);
    } finally {
      fetch.mockRestore();
    }
  });

  it("sends a small inline image immediately when file storage is unavailable", async () => {
    const ref = createRef<AssistantChatHandle>();
    const imageDataUrl = "data:image/png;base64,SGVsbG8=";
    chatMocks.fileUploadStatus = {
      data: { configured: false },
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    };
    await mount(baseProps(), ref);

    const result = await ref.current!.sendMessage("Describe this image", [
      imageDataUrl,
    ]);

    expect(result).toEqual({ status: "submitted" });
    expect(chatMocks.control.uploadFiles).not.toHaveBeenCalled();
    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(request.attachments).toEqual([]);
    expect(request.requestAttachments).toEqual([
      expect.objectContaining({
        type: "image",
        contentType: "image/png",
        data: imageDataUrl,
      }),
    ]);
    expect(request.metadata.custom).toEqual({
      agentNativeRetryAttachmentsUnavailable: true,
    });
    expect(JSON.stringify(request.metadata)).not.toContain(imageDataUrl);
  });

  it("rolls back and displays an error when imperative image storage fails", async () => {
    const ref = createRef<AssistantChatHandle>();
    chatMocks.control.uploadFiles.mockRejectedValueOnce(
      new Error("storage unavailable"),
    );
    await mount(baseProps(), ref);

    await act(async () => {
      await expect(
        ref.current!.queueMessage("Describe this later", [
          "data:image/png;base64,SGVsbG8=",
        ]),
      ).rejects.toThrow("storage unavailable");
    });

    expect(chatMocks.control.queueMessage).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "agentChat.error.failed",
    );
  });

  it.each([
    {
      code: "upload_too_large",
      message: "agentChat.composer.fileTooLarge",
    },
    {
      code: "upload_session_expired",
      message: "agentChat.composer.sessionExpired",
    },
  ])(
    "keeps typed upload failure visible and rolls back its reservation ($code)",
    async ({ code, message }) => {
      const ref = createRef<AssistantChatHandle>();
      const reserve = vi.fn(() => ({ id: "reserved-upload" }));
      const cancel = vi.fn();
      chatMocks.control.reserveQueuedMessage = reserve;
      chatMocks.control.cancelQueuedMessageReservation = cancel;
      chatMocks.control.uploadFiles.mockRejectedValueOnce(
        Object.assign(new Error(message), { code }),
      );
      await mount(baseProps(), ref);

      await act(async () => {
        await expect(
          ref.current!.queueMessage("Describe this later", [
            "data:image/png;base64,SGVsbG8=",
          ]),
        ).rejects.toThrow(message);
      });

      expect(reserve).toHaveBeenCalledOnce();
      expect(cancel).toHaveBeenCalledWith("reserved-upload");
      expect(chatMocks.control.queueMessage).not.toHaveBeenCalled();
      expect(container.querySelector('[role="alert"]')?.textContent).toBe(
        message,
      );
    },
  );

  it("checks setup before uploading an imperative queued image", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);

    let result:
      | Awaited<ReturnType<AssistantChatHandle["queueMessage"]>>
      | undefined;
    await act(async () => {
      result = await ref.current!.queueMessage("Describe this later", [
        "data:image/png;base64,SGVsbG8=",
      ]);
    });

    expect(result).toEqual({
      status: "rejected",
      reason: "engine-not-configured",
    });
    expect(chatMocks.control.uploadFiles).not.toHaveBeenCalled();
    expect(chatMocks.control.queueMessage).not.toHaveBeenCalled();
  });

  it("returns typed rejection results for imperative sends while the engine is unavailable", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    const ref = createRef<AssistantChatHandle>();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<AgentKitAssistantChat ref={ref} {...baseProps({})} />);
    });
    const results: CustomEvent[] = [];
    const listener = (event: Event) => results.push(event as CustomEvent);
    window.addEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);

    let sendResult:
      | Awaited<ReturnType<AssistantChatHandle["sendMessage"]>>
      | undefined;
    await act(async () => {
      sendResult = await ref.current?.sendMessage("Save the draft", undefined, {
        submitMessageId: "blocked-submit",
      });
    });
    let recoveryResult:
      | Awaited<ReturnType<AssistantChatHandle["sendRecoveryMessage"]>>
      | undefined;
    await act(async () => {
      recoveryResult = await ref.current?.sendRecoveryMessage(
        "Continue the task.",
        "continue",
      );
    });
    let queueResult:
      | Awaited<ReturnType<AssistantChatHandle["queueMessage"]>>
      | undefined;
    await act(async () => {
      queueResult = await ref.current?.queueMessage("Send this next");
    });

    expect(sendResult).toEqual({
      status: "rejected",
      reason: "engine-not-configured",
    });
    expect(recoveryResult).toEqual(sendResult);
    expect(queueResult).toEqual(sendResult);
    expect(results.map((event) => event.detail)).toEqual([
      {
        submitMessageId: "blocked-submit",
        delivered: false,
        reason: "engine-not-configured",
      },
    ]);
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(chatMocks.control.queueMessage).not.toHaveBeenCalled();

    chatMocks.readiness = {
      canChat: false,
      missing: false,
      state: "unavailable",
    };
    await act(async () => {
      root.render(<AgentKitAssistantChat ref={ref} {...baseProps({})} />);
    });
    await act(async () => {
      await expect(
        ref.current!.sendMessage("Try again", undefined, {
          submitMessageId: "unavailable-submit",
        }),
      ).resolves.toEqual({
        status: "rejected",
        reason: "submission-unavailable",
      });
    });
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(results.at(-1)?.detail).toEqual({
      submitMessageId: "unavailable-submit",
      delivered: false,
      reason: "submission-unavailable",
    });

    chatMocks.fetchProviderState.mockResolvedValue("configured");
    await act(async () => {
      root.render(<AgentKitAssistantChat ref={ref} {...baseProps({})} />);
      await expect(
        ref.current!.sendMessage("Try again after fresh check"),
      ).resolves.toEqual({ status: "submitted" });
    });
    expect(chatMocks.control.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Try again after fresh check" }),
    );
    window.removeEventListener(AGENT_CHAT_SUBMIT_RESULT_EVENT, listener);
  });

  it("queues imperative and guided sends while a run is active", async () => {
    chatMocks.thread.activeRunIds = ["run-1"];
    const ref = createRef<AssistantChatHandle>();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<AgentKitAssistantChat ref={ref} {...baseProps()} />);
    });

    await act(async () => {
      await ref.current?.sendMessage("Next imperative turn");
    });
    const guided = chatMocks.guidedOptions as {
      onSubmitMessage: (input: {
        message: string;
        context: string;
      }) => Promise<unknown>;
    };
    await act(async () => {
      await guided.onSubmitMessage({
        message: "Next guided turn",
        context: "",
      });
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(2);
    expect(chatMocks.control.sendMessage).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        text: "Next imperative turn",
        queuedWhileRunActive: true,
      }),
    );
    expect(chatMocks.control.sendMessage).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        text: "Next guided turn",
        queuedWhileRunActive: true,
      }),
    );
    expect(chatMocks.control.queueMessage).not.toHaveBeenCalled();
  });

  it("keeps a deadline-bound retry out of the queue and forwards its expiry", async () => {
    chatMocks.thread.activeRunIds = ["run-1"];
    const ref = createRef<AssistantChatHandle>();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<AgentKitAssistantChat ref={ref} {...baseProps()} />);
    });
    const submissionExpiresAt = Date.now() + 20_000;

    await act(async () => {
      await expect(
        ref.current?.sendMessage("Retry the same deck prompt", undefined, {
          submissionExpiresAt,
          submitMessageId: "slides-retry",
        }),
      ).resolves.toEqual({ status: "submitted" });
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(chatMocks.control.sendMessage.mock.calls[0]?.[0]).toMatchObject({
      text: "Retry the same deck prompt",
      queuedWhileRunActive: true,
      queueWhileRunning: false,
      metadata: {
        custom: {
          [AGENT_NATIVE_SUBMISSION_EXPIRES_AT_METADATA_KEY]:
            submissionExpiresAt,
        },
      },
    });
    expect(chatMocks.control.queueMessage).not.toHaveBeenCalled();
  });

  it("hides the shared guided-question card when the host owns that flow", async () => {
    chatMocks.guidedQuestions = [{ id: "question-1", question: "Title?" }];
    await mount(baseProps({ showGuidedQuestions: false }));

    expect(chatMocks.guidedOptions).toMatchObject({ enabled: false });
    expect(chatMocks.guidedFlowProps).toBeNull();
  });

  it("sends directly when a stale composer render outlives the queued run", async () => {
    chatMocks.thread.activeRunIds = ["run-queued-follow-up"];
    chatMocks.thread.runs = {
      "run-queued-follow-up": {
        id: "run-queued-follow-up",
        status: "running",
        lastSequence: 1,
      },
    };
    const ref = createRef<AssistantChatHandle>();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<AgentKitAssistantChat ref={ref} {...baseProps()} />);
    });

    await act(async () => {
      await ref.current?.sendMessage("Queue while the follow-up is active");
    });
    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(chatMocks.control.sendMessage.mock.calls[0]?.[0]).toMatchObject({
      text: "Queue while the follow-up is active",
      queuedWhileRunActive: true,
    });

    chatMocks.thread.runs["run-queued-follow-up"].status = "completed";
    await act(async () => {
      await ref.current?.sendMessage("Send directly after completion");
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Send directly after completion" }),
    );
    expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(2);
    expect(chatMocks.control.sendMessage.mock.calls[1]?.[0]).toMatchObject({
      text: "Send directly after completion",
      queuedWhileRunActive: false,
    });
  });

  it("queues an unresolved approval and sends directly after its resolution event", async () => {
    chatMocks.thread.activeRunIds = ["approval-run"];
    chatMocks.thread.runs = {
      "approval-run": {
        id: "approval-run",
        status: "awaiting_approval",
        lastSequence: 2,
      },
    };
    chatMocks.thread.events = [
      {
        id: "approval-requested",
        threadId: "thread-1",
        runId: "approval-run",
        sequence: 1,
        occurredAt: "2026-08-29T00:00:00.000Z",
        type: "approval.requested",
        request: { id: "approval-1", title: "Continue?" },
      },
    ];
    chatMocks.thread.approvalRunIds = {};
    const ref = createRef<AssistantChatHandle>();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<AgentKitAssistantChat ref={ref} {...baseProps()} />);
    });

    await act(async () => {
      await ref.current?.sendMessage("Queue during approval");
    });
    expect(chatMocks.control.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Queue during approval",
        queuedWhileRunActive: true,
      }),
    );

    chatMocks.thread.events.push({
      id: "approval-resolved",
      threadId: "thread-1",
      runId: "continuation-run",
      sequence: 1,
      occurredAt: "2026-08-29T00:00:01.000Z",
      type: "approval.resolved",
      approvalId: "approval-1",
      response: { decision: "approve" },
    });
    await act(async () => {
      await ref.current?.sendMessage("Send after approval");
      const guided = chatMocks.guidedOptions as {
        onSubmitMessage: (input: {
          message: string;
          context: string;
        }) => Promise<unknown>;
      };
      await guided.onSubmitMessage({
        message: "Guided send after approval",
        context: "",
      });
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Send after approval" }),
    );
    expect(chatMocks.control.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Guided send after approval" }),
    );
    expect(chatMocks.control.queueMessage).not.toHaveBeenCalled();
  });

  it("does not mark a chat stuck while a run awaits approval", async () => {
    chatMocks.thread.activeRunIds = ["approval-run"];
    chatMocks.thread.runs = {
      "approval-run": {
        id: "approval-run",
        status: "awaiting_approval",
        lastSequence: 2,
      },
    };
    chatMocks.thread.approvals = {
      "approval-1": { id: "approval-1", title: "Continue?" },
    };
    chatMocks.thread.approvalRunIds = { "approval-1": "approval-run" };
    chatMocks.thread.connectionRequests = {};
    chatMocks.thread.connectionRequestRunIds = {};

    await mount(baseProps());

    expect(chatMocks.stuckBannerProps.isAwaitingResponse()).toBe(false);
  });

  it("forwards slash commands, skills, and localized labels to AgentKit", async () => {
    const onSlashCommand = vi.fn();
    chatMocks.inBuilder = true;
    await mount(baseProps({ onSlashCommand }));

    expect(chatMocks.composerProps.includeDefaultSlashCommands).toBe(true);
    expect(chatMocks.composerProps.includeDefaultSlashSkills).toBe(true);
    expect(
      chatMocks.rootProps.registry.toolSource({
        id: "tool-1",
        name: "provider-api-request",
        input: { provider: "figma" },
        status: "running",
      })?.id,
    ).toBe("figma");
    expect(chatMocks.rootProps.registry.tools).toMatchObject({
      "connect-builder": chatMocks.rootProps.slots.tool,
      "connect-file-storage": chatMocks.rootProps.slots.tool,
    });
    expect(chatMocks.composerProps.onSlashCommand).toBe(onSlashCommand);
    expect(chatMocks.composerProps.interceptBuildRequestsForBuilder).toBe(true);
    expect(chatMocks.rootProps.labels).toMatchObject({
      editMessage: "agentChat.message.edit",
      editingMessage: "agentChat.message.editing",
      editingMessageHint: "agentChat.message.editingHint",
      cancelEditing: "agentChat.common.cancel",
      regenerateResponse: "agentChat.common.retry",
      suggestedActions: "agentChat.composer.suggestedActions",
      runDetails: "agentChat.message.runDetails",
      runCreditsUsed: "agentChat.message.creditsUsed",
      runCost: "agentChat.message.cost",
      runToolCalls: "agentChat.message.toolCalls",
      runModel: "agentChat.message.modelUsed",
      runDetailUnavailable: "agentChat.message.detailUnavailable",
      runDetailNotRecorded: "agentChat.message.notRecorded",
      runDetailIncomplete: "agentChat.message.incomplete",
      expandMessage: "agentChat.common.expand",
      collapseMessage: "agentChat.common.collapse",
      messageUnavailable: "agentChat.message.unavailable",
      navigationUnavailable: "agentChat.message.navigationUnavailable",
      queueSendNow: "agentChat.queue.sendNow",
      queueSendNowHint: "agentChat.queue.sendNowHint",
      queueSendNext: "agentChat.queue.sendNext",
      queueSendNextHint: "agentChat.queue.sendNextHint",
      previewAttachment: "Preview {{name}}",
      imagePreview: "agentChat.composer.imagePreview",
      closePreview: "agentChat.composer.closePreview",
      dropFilesToAttach: "agentChat.composer.dropToAttach",
      scrollToBottom: "agentChat.composer.scrollToBottom",
      approvalSubmit: "agentChat.approval.submit",
      approvalOther: "agentChat.approval.other",
      approvalOtherPlaceholder: "agentChat.approval.otherPlaceholder",
      connectionConnecting: "agentChat.connection.connecting",
      connectionNotNow: "agentChat.connection.notNow",
      connectionFailed: "agentChat.connection.failed",
      connectionAdminRequired: "agentChat.connection.adminRequired",
      agents: "agentChat.activity.agents",
      tasks: "agentChat.activity.tasks",
      renderError: "agentChat.error.render",
      agentStarted: "agentChat.agent.started",
      agentResumed: "agentChat.agent.resumed",
      agentMessaged: "agentChat.agent.messaged",
      agentDelegated: "agentChat.agent.delegated",
      agentPaused: "agentChat.agent.paused",
      agentCompleted: "agentChat.agent.completed",
      agentFailed: "agentChat.agent.failed",
      agentClosed: "agentChat.agent.closed",
    });
  });

  it("renders a failed delegated-agent row with one app name and a localized reason", async () => {
    const app = { id: "Brain", kind: "agent", label: "Brain" };
    const interactionEvent = (
      sequence: number,
      kind: string,
      metadata?: Record<string, unknown>,
    ) => ({
      id: `event-${sequence}`,
      threadId: "thread-delegated",
      runId: "run-delegated",
      sequence,
      occurredAt: "2026-10-06T00:00:00.000Z",
      type: "agent.interaction" as const,
      interaction: {
        id: `call-1:${kind}:${sequence}`,
        kind,
        agentId: "call-1",
        scope: "external" as const,
        source: app,
        ...(metadata ? { metadata } : {}),
      },
    });
    const events = [
      {
        id: "event-1",
        threadId: "thread-delegated",
        runId: "run-delegated",
        sequence: 1,
        occurredAt: "2026-10-06T00:00:00.000Z",
        type: "agent.registered" as const,
        agent: {
          id: "call-1",
          name: "Brain",
          kind: "delegated-agent",
          status: "failed" as const,
          origin: app,
        },
      },
      interactionEvent(2, "delegated"),
      interactionEvent(3, "failed", {
        durationMs: 900,
        failureReasonKey: "agentChat.agent.failureReason.setup",
      }),
    ];
    const client = new AgentKitClient({
      aiSetupReadiness: "not-applicable",
      transport: {
        capabilities: { multiAgentActivity: true },
        async startRun() {
          return { runId: "run-delegated" };
        },
        async *subscribeToRun() {
          for (const event of events) yield event;
          yield {
            id: "event-4",
            threadId: "thread-delegated",
            runId: "run-delegated",
            sequence: 4,
            occurredAt: "2026-10-06T00:00:00.000Z",
            type: "run.completed" as const,
          };
        },
        async cancelRun() {},
      },
    });
    await (
      await client.sendMessage({ threadId: "thread-delegated", text: "Ask" })
    ).completed;
    await mount(baseProps());

    const { formatAgentInteractionDetail, labels } = chatMocks.rootProps;
    const [started, failed] = client.getThread("thread-delegated")
      .agentInteractions as AgentInteraction[];
    const row = (value: AgentInteraction) =>
      renderToStaticMarkup(
        <AgentKitProvider
          controller={client}
          threadId="thread-delegated"
          labels={labels}
          formatAgentInteractionDetail={formatAgentInteractionDetail}
        >
          <AgentInteractionItem value={value} threadId="thread-delegated" />
        </AgentKitProvider>,
      );
    const step = renderToStaticMarkup(
      <AgentKitProvider
        controller={client}
        threadId="thread-delegated"
        labels={labels}
        formatAgentInteractionDetail={formatAgentInteractionDetail}
      >
        <AgentCollaborationFeed runId="run-delegated" />
      </AgentKitProvider>,
    );
    expect(step.match(/Brain/g)).toHaveLength(1);
    expect(step).toMatch(
      /class="agentkit-activity-error"[^>]*>agentChat\.agent\.failureReason\.setup</,
    );

    const failedRow = row(failed!);
    expect(failedRow.match(/Brain/g)).toHaveLength(1);
    expect(failedRow).toContain("agentChat.agent.failed");
    expect(failedRow).toContain("agentChat.agent.failureReason.setup");
    expect(failedRow).not.toContain("agentkit-object");
    const startedRow = row(started!);
    expect(startedRow.match(/Brain/g)).toHaveLength(1);
    expect(startedRow).toContain("agentChat.agent.delegated");
    expect(startedRow).not.toContain("failureReason");
  });

  describe("failed delegated-agent reason", () => {
    // The thread registers the call as a participant whose origin is the app,
    // as a real delegated run does, so the app is named by its chip alone.
    const renderFailedRow = async (overrides: Partial<AgentInteraction>) => {
      const app = { id: "Brain", kind: "agent", label: "Brain" };
      const base = {
        threadId: "thread-delegated",
        runId: "run-delegated",
        occurredAt: "2026-10-06T00:00:00.000Z",
      };
      const interaction: AgentInteraction = {
        id: "call-1:failed:2",
        kind: "failed",
        agentId: "call-1",
        scope: "external",
        source: app,
        ...overrides,
      };
      const client = new AgentKitClient({
        aiSetupReadiness: "not-applicable",
        transport: {
          capabilities: { multiAgentActivity: true },
          async startRun() {
            return { runId: "run-delegated" };
          },
          async *subscribeToRun() {
            yield {
              ...base,
              id: "event-1",
              sequence: 1,
              type: "agent.registered" as const,
              agent: {
                id: "call-1",
                name: "Brain",
                kind: "delegated-agent",
                status: "failed" as const,
                origin: app,
              },
            };
            yield {
              ...base,
              id: "event-2",
              sequence: 2,
              type: "agent.interaction" as const,
              interaction,
            };
            yield {
              ...base,
              id: "event-3",
              sequence: 3,
              type: "run.completed" as const,
            };
          },
          async cancelRun() {},
        },
      });
      await (
        await client.sendMessage({ threadId: "thread-delegated", text: "Ask" })
      ).completed;
      const { formatAgentInteractionDetail, labels } = chatMocks.rootProps;
      return renderToStaticMarkup(
        <AgentKitProvider
          controller={client}
          threadId="thread-delegated"
          labels={labels}
          formatAgentInteractionDetail={formatAgentInteractionDetail}
        >
          <AgentInteractionItem
            threadId="thread-delegated"
            value={
              client.getThread("thread-delegated")
                .agentInteractions[0] as AgentInteraction
            }
          />
        </AgentKitProvider>,
      );
    };

    it("uses the generic reason for a key this build does not know", async () => {
      await mount(baseProps());

      const html = await renderFailedRow({
        metadata: { failureReasonKey: "agentChat.agent.failureReason.later" },
      });

      expect(html).toContain("agentChat.agent.failureReason.failed");
      expect(html).not.toContain("failureReason.later");
    });

    it("leaves a failure without a usable reason key to the default row", async () => {
      await mount(baseProps());

      const detail = await renderFailedRow({
        detail: "Recorded failure detail",
      });
      expect(detail).toContain("Recorded failure detail");
      expect(detail).not.toContain("failureReason");

      const nonString = await renderFailedRow({
        detail: "Recorded failure detail",
        metadata: { failureReasonKey: 42 },
      });
      expect(nonString).toContain("Recorded failure detail");
      expect(nonString).not.toContain("failureReason");
    });

    it("shows the reason next to an object the row also names", async () => {
      await mount(baseProps());

      const html = await renderFailedRow({
        object: { id: "task-1", kind: "task", label: "Remote task" },
        metadata: { failureReasonKey: "agentChat.agent.failureReason.setup" },
      });

      expect(html).toContain("Remote task");
      expect(html).toContain("agentChat.agent.failureReason.setup");
    });
  });

  it("copies markdown replies to the clipboard as rich HTML", async () => {
    await mount(baseProps());

    await expect(
      chatMocks.rootProps.onCopyMessage({ text: "**Ready**", message: {} }),
    ).resolves.toBe(true);
    expect(chatMocks.renderMarkdownToClipboardHtml).toHaveBeenCalledWith(
      "**Ready**",
    );
    expect(chatMocks.writeClipboardText).toHaveBeenCalledWith("**Ready**", {
      html: "<p><strong>Ready</strong></p>",
    });
  });

  it("forwards a host's Plan opt-out to the composer, which has no mode picker", async () => {
    await mount(baseProps({ planModeDisabled: true }));

    expect(chatMocks.composerProps.planModeDisabled).toBe(true);
    expect(chatMocks.composerProps).not.toHaveProperty("mode");
    expect(chatMocks.composerProps).not.toHaveProperty("onModeChange");
  });

  it("offers to carry out a plan reply, sending it in act mode", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "1. Back up. 2. Migrate." }],
        metadata: { requestMode: "plan" },
      },
    ];
    await mount(baseProps());
    expect(chatMocks.planCalloutProps).not.toBeNull();

    await act(async () => {
      chatMocks.planCalloutProps.onImplementPlan();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const calls = chatMocks.control.sendMessage.mock.calls as unknown[][];
    const request = calls.at(-1)?.[0] as any;
    expect(request.text).toBe("Implement the plan.");
    expect(request.options.mode).toBe("act");
  });

  it("reports a rejected Implement Plan submission when sending is disabled", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "1. Back up. 2. Migrate." }],
        metadata: { requestMode: "plan" },
      },
    ];
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps({ composerSubmissionDisabled: true }), ref);

    await act(async () => {
      ref.current?.implementPlan();
    });
    await flush();

    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(
      container.querySelector('[data-notice="queue-failed"]')?.textContent,
    ).toContain("agentChat.error.failed");
    expect(chatMocks.planCalloutProps).not.toBeNull();
  });

  it("does not duplicate the setup card when implementing a plan requires setup", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "1. Back up. 2. Migrate." }],
        metadata: { requestMode: "plan" },
      },
    ];
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    chatMocks.control.sendMessage.mockRejectedValueOnce(
      Object.assign(new Error("Setup required"), {
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        state: "missing",
      }),
    );
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);

    await act(async () => {
      ref.current?.implementPlan();
    });
    await flush();

    expect(
      container.querySelector('[data-testid="builder-setup-card"]'),
    ).not.toBeNull();
    expect(container.querySelector('[data-notice="queue-failed"]')).toBeNull();
  });

  it("remembers a server-confirmed refusal from a composer submission", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: false,
      answerRevision: 1,
      state: "unavailable",
    };
    const startRun = vi.fn<AgentTransport["startRun"]>().mockRejectedValue(
      Object.assign(new Error("Setup required"), {
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        state: "missing",
        status: 403,
      }),
    );
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    await useRealComposer(startRun);
    await mount(baseProps());

    await act(async () => {
      await expect(
        chatMocks.composerProps.onSubmit("Send a message", [], [], {
          intent: "immediate",
        }),
      ).rejects.toMatchObject({
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        state: "missing",
      });
      await flush();
    });

    expect(
      container.querySelector('[data-testid="builder-setup-card"]'),
    ).not.toBeNull();
    expect(chatMocks.setupCardProps).toMatchObject({ attached: true });
    expect(chatMocks.providerGateProps).toBeNull();
  });

  describe("a setup refusal and the session it was sent in", () => {
    const UNREADABLE = {
      canChat: false,
      missing: false,
      setupHint: false,
      answerRevision: 1,
      state: "unavailable",
    };
    const NEWLY_CONFIGURED = {
      canChat: true,
      missing: false,
      setupHint: false,
      answerRevision: 2,
      state: "configured",
    };
    const OWN_CARD = {};
    const HOST_CARD = { setupCardOwner: "host", showMissingApiKeySetup: false };
    const composerSetupCards = () =>
      chatMocks.setupCardPropsHistory.filter(
        (card) => (card as { attached?: boolean }).attached,
      );

    async function sendAwaitingAnswer(overrides: object) {
      chatMocks.readiness = { ...UNREADABLE };
      const start = Promise.withResolvers<{ runId: string }>();
      const startRun = vi.fn<AgentTransport["startRun"]>(() => start.promise);
      chatMocks.useRealChat = true;
      chatMocks.useRealRoot = true;
      await useRealComposer(startRun);
      const props = baseProps(overrides);
      await mount(props);
      let sent: Promise<unknown> = Promise.resolve();
      await act(async () => {
        sent = Promise.allSettled([
          chatMocks.composerProps.onSubmit("Send a message", [], [], {
            intent: "immediate",
          }),
        ]);
      });
      await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
      return {
        rerender: () =>
          act(async () => root.render(<AgentKitAssistantChat {...props} />)),
        refuse: () =>
          act(async () => {
            start.reject(
              Object.assign(new Error("Setup required"), {
                code: "AGENT_CHAT_AI_SETUP_REQUIRED",
                state: "missing",
                status: 403,
              }),
            );
            await sent;
            await flush();
          }),
      };
    }

    it.each([
      ["its own card, status unreadable", OWN_CARD, UNREADABLE],
      ["a host card, status unreadable", HOST_CARD, UNREADABLE],
      ["its own card, AI newly connected", OWN_CARD, NEWLY_CONFIGURED],
      ["a host card, AI newly connected", HOST_CARD, NEWLY_CONFIGURED],
    ])(
      "ignores a refusal that arrives after the session ended: %s",
      async (_name, overrides, readiness) => {
        const send = await sendAwaitingAnswer(overrides);
        chatMocks.readinessSession += 1;
        chatMocks.readiness = { ...readiness };
        await send.rerender();
        await send.refuse();

        expect(composerSetupCards()).toEqual([]);
        expect(chatMocks.rememberSetupRefusal).not.toHaveBeenCalled();
      },
    );

    it.each([
      ["its own card", OWN_CARD],
      ["a host card", HOST_CARD],
    ])(
      "ignores a refusal of a message sent before AI was confirmed connected: %s",
      async (_name, overrides) => {
        const send = await sendAwaitingAnswer(overrides);
        chatMocks.readiness = { ...NEWLY_CONFIGURED };
        await send.rerender();
        await send.refuse();
        chatMocks.readiness = { ...UNREADABLE, answerRevision: 2 };
        await send.rerender();

        expect(composerSetupCards()).toEqual([]);
        expect(chatMocks.rememberSetupRefusal).toHaveBeenCalledWith(
          7,
          expect.anything(),
          1,
        );
      },
    );

    it("ignores a refusal that arrives before the chat renders the new session", async () => {
      const send = await sendAwaitingAnswer(HOST_CARD);
      chatMocks.readinessSession += 1;
      await send.refuse();

      expect(composerSetupCards()).toEqual([]);
      expect(chatMocks.rememberSetupRefusal).not.toHaveBeenCalled();
    });

    it.each([
      ["its own card", OWN_CARD],
      ["a host card", HOST_CARD],
    ])(
      "shows a refusal from the current session and drops it when the session ends: %s",
      async (_name, overrides) => {
        const send = await sendAwaitingAnswer(overrides);
        await send.refuse();
        expect(composerSetupCards()).not.toEqual([]);
        expect(chatMocks.rememberSetupRefusal).toHaveBeenCalledOnce();

        chatMocks.readinessSession += 1;
        chatMocks.setupCardPropsHistory = [];
        await send.rerender();

        expect(composerSetupCards()).toEqual([]);
      },
    );
  });

  it("uses a server-confirmed missing refusal to update an unavailable setup card", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: true,
      answerRevision: 1,
      state: "unavailable",
    };
    const start = Promise.withResolvers<{ runId: string }>();
    const startRun = vi.fn<AgentTransport["startRun"]>(() => start.promise);
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun);
    const onSetupRequired = vi.fn();
    window.addEventListener("agent-chat:missing-api-key", onSetupRequired);
    onTestFinished(() =>
      window.removeEventListener("agent-chat:missing-api-key", onSetupRequired),
    );
    const ref = createRef<AssistantChatHandle>();
    const props = baseProps();
    await mount(props, ref);

    await act(async () => {
      ref.current?.implementPlan();
      await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
    });
    await act(async () => {
      start.reject(
        Object.assign(new Error("Private setup refusal details"), {
          code: "AGENT_CHAT_AI_SETUP_REQUIRED",
          state: "missing",
          status: 403,
        }),
      );
      await flush();
    });
    await vi.waitFor(() =>
      expect(
        container.querySelector('[data-testid="builder-setup-card"]'),
      ).not.toBeNull(),
    );

    expect(client.getThread(chatMocks.threadId).messages.at(-1)?.status).toBe(
      "error",
    );
    expect(onSetupRequired).toHaveBeenCalledOnce();
    expect(chatMocks.setupCardProps).toMatchObject({ attached: true });
    expect(chatMocks.setupCardProps.statusUnavailable).toBeUndefined();
    expect(chatMocks.providerGateProps).toBeNull();
    expect(container.querySelector('[data-notice="queue-failed"]')).toBeNull();
    expect(container.textContent).not.toContain(
      "Private setup refusal details",
    );

    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      answerRevision: 2,
      state: "missing",
    };
    await act(async () =>
      root.render(<AgentKitAssistantChat {...props} ref={ref} />),
    );
    await flush();
    expect(chatMocks.setupCardProps.statusUnavailable).toBeUndefined();

    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: true,
      answerRevision: 3,
      state: "unavailable",
    };
    await act(async () =>
      root.render(<AgentKitAssistantChat {...props} ref={ref} />),
    );
    await flush();
    expect(chatMocks.setupCardProps.statusUnavailable).toBeUndefined();
  });

  it("clears a server-confirmed refusal after a newer configured answer", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    chatMocks.readiness = {
      canChat: true,
      missing: false,
      setupHint: false,
      answerRevision: 1,
      state: "configured",
    };
    const startRun = vi.fn<AgentTransport["startRun"]>().mockRejectedValue(
      Object.assign(new Error("Setup required"), {
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        state: "missing",
        status: 403,
      }),
    );
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    await useRealComposer(startRun);
    const props = baseProps();
    const ref = createRef<AssistantChatHandle>();
    await mount(props, ref);

    await act(async () => {
      ref.current?.implementPlan();
      await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
    });
    await flush();
    expect(chatMocks.setupCardProps).toMatchObject({ attached: true });

    chatMocks.readiness = {
      canChat: true,
      missing: false,
      setupHint: false,
      answerRevision: 2,
      state: "configured",
    };
    await act(async () =>
      root.render(<AgentKitAssistantChat {...props} ref={ref} />),
    );
    await flush();
    expect(chatMocks.composerProps.setupCardVisible).toBe(false);
  });

  it.each([
    ["the account changed and changed back", false, "account"],
    ["it lands after the account changed and changed back", true, "account"],
    ["the chat moved to another backend", false, "backend"],
  ] as const)(
    "forgets a server-confirmed refusal when %s",
    async (_name, late, change) => {
      chatMocks.thread.messages = [
        {
          id: "plan-reply",
          role: "assistant",
          createdAt: new Date().toISOString(),
          parts: [{ type: "text", text: "Plan" }],
          metadata: { requestMode: "plan" },
        },
      ];
      chatMocks.readiness = {
        canChat: true,
        missing: false,
        setupHint: false,
        answerRevision: 1,
        state: "configured",
      };
      const start = Promise.withResolvers<{ runId: string }>();
      const startRun = vi.fn<AgentTransport["startRun"]>(() => start.promise);
      chatMocks.useRealChat = true;
      chatMocks.useRealRoot = true;
      await useRealComposer(startRun);
      const props = baseProps();
      const ref = createRef<AssistantChatHandle>();
      await mount(props, ref);
      const rerender = (next = props) =>
        act(async () =>
          root.render(<AgentKitAssistantChat {...next} ref={ref} />),
        );
      const refuse = () =>
        act(async () => {
          start.reject(
            Object.assign(new Error("Setup required"), {
              code: "AGENT_CHAT_AI_SETUP_REQUIRED",
              state: "missing",
              status: 403,
            }),
          );
          await flush();
        });

      await act(async () => {
        ref.current?.implementPlan();
        await vi.waitFor(() => expect(startRun).toHaveBeenCalledOnce());
      });
      if (!late) await refuse();
      expect(chatMocks.composerProps.setupCardVisible).toBe(!late);

      const firstSession = chatMocks.session;
      chatMocks.readiness = {
        canChat: false,
        missing: false,
        setupHint: false,
        answerRevision: 2,
        state: "unavailable",
      };
      if (change === "account") {
        chatMocks.session = {
          authUserId: "user-2",
          email: "second@example.test",
          orgId: "workspace-2",
        };
        await rerender();
        chatMocks.session = firstSession;
        await rerender();
      } else {
        await rerender({ ...props, apiUrl: "https://other.example.test/chat" });
      }
      if (late) await refuse();
      await flush();
      expect(chatMocks.composerProps.setupCardVisible).toBe(false);
    },
  );

  it("does not repeat the unavailable notice beside its card after a blocked send", async () => {
    const unavailableNotice = () =>
      container.querySelector('[data-notice="provider-status-unavailable"]');
    chatMocks.fetchProviderState.mockResolvedValue("unavailable");
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const startRun = vi.fn<AgentTransport["startRun"]>();
    await useRealComposer(startRun);
    const props = baseProps();
    await mount(props);

    await act(async () => {
      expect(
        await chatMocks.composerProps.composerRef.current.submitWithText(
          "Send a message",
        ),
      ).toBe(false);
      await flush();
    });
    expect(startRun).not.toHaveBeenCalled();
    expect(unavailableNotice()).not.toBeNull();

    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: true,
      answerRevision: 1,
      state: "unavailable",
    };
    await act(async () => root.render(<AgentKitAssistantChat {...props} />));

    expect(chatMocks.setupCardProps).toMatchObject({
      attached: true,
      statusUnavailable: true,
    });
    expect(unavailableNotice()).toBeNull();
  });

  it("keeps the unavailable setup card without a duplicate plan failure notice", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: true,
      state: "unavailable",
    };
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    expect(chatMocks.setupCardProps).toMatchObject({
      statusUnavailable: true,
    });

    await act(async () => {
      ref.current?.implementPlan();
    });
    await flush();

    expect(
      container.querySelector('[data-testid="builder-setup-card"]'),
    ).not.toBeNull();
    expect(container.querySelector('[data-notice="queue-failed"]')).toBeNull();
  });

  it("still reports a generic submission failure beside the unavailable setup card on implement plan", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: true,
      state: "unavailable",
    };
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps({ composerSubmissionDisabled: true }), ref);
    expect(chatMocks.setupCardProps).toMatchObject({
      statusUnavailable: true,
    });

    await act(async () => {
      ref.current?.implementPlan();
    });
    await flush();

    expect(
      container.querySelector('[data-testid="builder-setup-card"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-notice="queue-failed"]'),
    ).not.toBeNull();
  });

  it("still reports an unavailable-status rejection when no card carries the status", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: false,
      state: "unavailable",
    };
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps({ showMissingApiKeySetup: false }), ref);
    await act(async () => {
      ref.current?.implementPlan();
    });
    await flush();

    expect(
      container.querySelector('[data-testid="builder-setup-card"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-notice="queue-failed"]'),
    ).not.toBeNull();
  });

  it("reports a setup rejection when no setup card is visible", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    chatMocks.control.sendMessage.mockRejectedValueOnce(
      Object.assign(new Error("Setup required"), {
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        state: "missing",
      }),
    );
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps({ showMissingApiKeySetup: false }), ref);
    await act(async () => {
      ref.current?.implementPlan();
    });
    await flush();
    expect(
      container.querySelector('[data-testid="builder-setup-card"]'),
    ).toBeNull();
    expect(
      container.querySelector('[data-notice="queue-failed"]')?.textContent,
    ).toContain("agentChat.error.failed");
  });

  it.each([
    ["failed", new Error("Plan send failed")],
    [
      "rejected",
      Object.assign(new Error("Plan send expired"), {
        code: "submission_expired",
      }),
    ],
  ])(
    "does not show a %s plan submission from a previous thread",
    async (_kind, error) => {
      chatMocks.thread.messages = [
        {
          id: "plan-reply",
          role: "assistant",
          createdAt: new Date().toISOString(),
          parts: [{ type: "text", text: "1. Back up. 2. Migrate." }],
          metadata: { requestMode: "plan" },
        },
      ];
      const pending = Promise.withResolvers<void>();
      chatMocks.control.sendMessage.mockReturnValueOnce(pending.promise);
      const props = baseProps();
      const ref = createRef<AssistantChatHandle>();
      await mount(props, ref);

      await act(async () => {
        ref.current?.implementPlan();
      });
      expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();

      chatMocks.threadId = "thread-2";
      chatMocks.thread.messages = [];
      await act(async () => {
        root.render(
          <AgentKitAssistantChat {...props} threadId="thread-2" ref={ref} />,
        );
      });
      await act(async () => {
        pending.reject(error);
      });
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).toBeNull();
    },
  );

  it.each(
    (
      [
        [
          "tab",
          { tabId: "tab-2", contextScope: { type: "document", id: "doc-1" } },
        ],
        [
          "context type",
          { tabId: "tab-1", contextScope: { type: "design", id: "doc-1" } },
        ],
        [
          "context id",
          { tabId: "tab-1", contextScope: { type: "document", id: "doc-2" } },
        ],
      ] as const
    ).flatMap(([label, changed]) => [
      [label, changed, new Error("Private failure")] as const,
      [
        label,
        changed,
        Object.assign(new Error("Expired"), { code: "submission_expired" }),
      ] as const,
    ]),
  )(
    "does not show an old plan submission failure after changing %s",
    async (_label, changed, error) => {
      chatMocks.thread.messages = [
        {
          id: "plan-reply",
          role: "assistant",
          createdAt: new Date().toISOString(),
          parts: [{ type: "text", text: "1. Back up. 2. Migrate." }],
          metadata: { requestMode: "plan" },
        },
      ];
      const pending = Promise.withResolvers<undefined>();
      chatMocks.control.sendMessage.mockReturnValueOnce(pending.promise);
      const props = baseProps({
        tabId: "tab-1",
        contextScope: { type: "document", id: "doc-1" },
      });
      const ref = createRef<AssistantChatHandle>();
      await mount(props, ref);
      await act(async () => {
        ref.current?.implementPlan();
      });
      expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
      await act(async () => {
        root.render(
          <AgentKitAssistantChat {...props} {...changed} ref={ref} />,
        );
      });
      await act(async () => {
        pending.reject(error);
      });
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).toBeNull();
    },
  );

  it.each([
    [
      "tab",
      { tabId: "tab-2", contextScope: { type: "document", id: "doc-1" } },
    ],
    [
      "context type",
      { tabId: "tab-1", contextScope: { type: "design", id: "doc-1" } },
    ],
    [
      "context id",
      { tabId: "tab-1", contextScope: { type: "document", id: "doc-2" } },
    ],
  ] as const)(
    "clears an existing plan failure when changing %s",
    async (_label, changed) => {
      chatMocks.thread.messages = [
        {
          id: "plan-reply",
          role: "assistant",
          createdAt: new Date().toISOString(),
          parts: [{ type: "text", text: "Plan" }],
          metadata: { requestMode: "plan" },
        },
      ];
      chatMocks.control.sendMessage.mockRejectedValueOnce(
        new Error("Private failure"),
      );
      const props = baseProps({
        tabId: "tab-1",
        contextScope: { type: "document", id: "doc-1" },
      });
      const ref = createRef<AssistantChatHandle>();
      await mount(props, ref);
      await act(async () => {
        ref.current?.implementPlan();
      });
      await vi.waitFor(() =>
        expect(
          container.querySelector('[data-notice="queue-failed"]'),
        ).not.toBeNull(),
      );

      await act(async () => {
        root.render(
          <AgentKitAssistantChat {...props} {...changed} ref={ref} />,
        );
      });
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).toBeNull();
    },
  );

  it.each(["composer", "imperative"] as const)(
    "clears an existing plan failure after a successful %s submission",
    async (kind) => {
      chatMocks.thread.messages = [
        {
          id: "plan-reply",
          role: "assistant",
          createdAt: new Date().toISOString(),
          parts: [{ type: "text", text: "Plan" }],
          metadata: { requestMode: "plan" },
        },
      ];
      chatMocks.control.sendMessage.mockRejectedValueOnce(
        new Error("Private failure"),
      );
      const ref = createRef<AssistantChatHandle>();
      await mount(baseProps(), ref);
      await act(async () => {
        ref.current?.implementPlan();
      });
      await vi.waitFor(() =>
        expect(
          container.querySelector('[data-notice="queue-failed"]'),
        ).not.toBeNull(),
      );

      let imperativeResult: unknown;
      await act(async () => {
        if (kind === "composer") {
          await chatMocks.composerProps.onSubmit("Continue", [], [], {
            intent: "immediate",
          });
        } else {
          imperativeResult = await ref.current?.sendMessage("Continue");
        }
      });
      expect(imperativeResult).toEqual(
        kind === "composer" ? undefined : { status: "submitted" },
      );
      expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(2);
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).toBeNull();
    },
  );

  it.each([
    new Error("Older failure"),
    Object.assign(new Error("Older expired submission"), {
      code: "submission_expired",
    }),
  ])(
    "ignores an older plan failure after a newer plan succeeds",
    async (error) => {
      chatMocks.thread.messages = [
        {
          id: "plan-reply",
          role: "assistant",
          createdAt: new Date().toISOString(),
          parts: [{ type: "text", text: "Plan" }],
          metadata: { requestMode: "plan" },
        },
      ];
      const pending = Promise.withResolvers<undefined>();
      chatMocks.control.sendMessage.mockReturnValueOnce(pending.promise);
      const ref = createRef<AssistantChatHandle>();
      await mount(baseProps(), ref);
      await act(async () => {
        ref.current?.implementPlan();
        await vi.waitFor(() =>
          expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce(),
        );
      });
      await act(async () => {
        ref.current?.implementPlan();
        await vi.waitFor(() =>
          expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(2),
        );
      });
      await act(async () => {
        pending.reject(error);
      });
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).toBeNull();
    },
  );

  it.each([
    [
      "tab",
      { tabId: "tab-2", contextScope: { type: "document", id: "doc-1" } },
    ],
    [
      "context",
      { tabId: "tab-1", contextScope: { type: "document", id: "doc-2" } },
    ],
  ] as const)(
    "does not show an old queued failure after changing %s",
    async (_label, changed) => {
      const pending = Promise.withResolvers<undefined>();
      chatMocks.control.queueMessage.mockReturnValueOnce(pending.promise);
      const props = baseProps({
        tabId: "tab-1",
        contextScope: { type: "document", id: "doc-1" },
      });
      const ref = createRef<AssistantChatHandle>();
      await mount(props, ref);
      let queued: Promise<unknown> | undefined;
      await act(async () => {
        queued = ref.current
          ?.queueMessage("Queue earlier work")
          .catch((error) => error);
        await vi.waitFor(() =>
          expect(chatMocks.control.queueMessage).toHaveBeenCalledOnce(),
        );
      });
      await act(async () => {
        root.render(
          <AgentKitAssistantChat {...props} {...changed} ref={ref} />,
        );
      });
      await act(async () => {
        pending.reject(new Error("Old queued failure"));
        await queued;
      });
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).toBeNull();
    },
  );

  it.each(["composer", "imperative"] as const)(
    "ignores an older plan failure after a newer %s submission succeeds",
    async (kind) => {
      chatMocks.thread.messages = [
        {
          id: "plan-reply",
          role: "assistant",
          createdAt: new Date().toISOString(),
          parts: [{ type: "text", text: "Plan" }],
          metadata: { requestMode: "plan" },
        },
      ];
      const pending = Promise.withResolvers<undefined>();
      chatMocks.control.sendMessage.mockReturnValueOnce(pending.promise);
      const ref = createRef<AssistantChatHandle>();
      await mount(baseProps(), ref);
      await act(async () => {
        ref.current?.implementPlan();
        await vi.waitFor(() =>
          expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce(),
        );
      });
      await act(async () => {
        if (kind === "composer")
          await chatMocks.composerProps.onSubmit("Continue", [], [], {
            intent: "immediate",
          });
        else await ref.current?.sendMessage("Continue");
      });
      await act(async () => {
        pending.reject(new Error("Older failure"));
      });
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).toBeNull();
    },
  );

  it.each(
    (["plan", "queue"] as const).flatMap((earlier) =>
      (
        [
          "disabled queue",
          "invalid queue",
          "unavailable composer",
          "unavailable send",
          "unavailable recovery",
          "expired send",
        ] as const
      ).map((later) => [earlier, later] as const),
    ),
  )(
    "reports an earlier %s failure after a later %s",
    async (earlier, later) => {
      chatMocks.thread.messages = [
        {
          id: "plan-reply",
          role: "assistant",
          createdAt: new Date().toISOString(),
          parts: [{ type: "text", text: "Plan" }],
          metadata: { requestMode: "plan" },
        },
      ];
      const beginSubmission = vi.fn(
        async (): Promise<(() => void) | null> => () => {},
      );
      chatMocks.history = { beginSubmission };
      const pending = Promise.withResolvers<undefined>();
      if (earlier === "plan") {
        chatMocks.control.sendMessage.mockReturnValueOnce(pending.promise);
      } else {
        chatMocks.control.queueMessage.mockReturnValueOnce(pending.promise);
      }
      const props = baseProps();
      const ref = createRef<AssistantChatHandle>();
      await mount(props, ref);
      let queued: Promise<unknown> | undefined;
      await act(async () => {
        if (earlier === "plan") {
          ref.current?.implementPlan();
        } else {
          queued = ref.current
            ?.queueMessage("Earlier work")
            .catch((error) => error);
        }
        await vi.waitFor(() =>
          expect(
            earlier === "plan"
              ? chatMocks.control.sendMessage
              : chatMocks.control.queueMessage,
          ).toHaveBeenCalledOnce(),
        );
      });
      await act(async () => {
        if (later === "disabled queue") {
          root.render(
            <AgentKitAssistantChat
              {...props}
              composerSubmissionDisabled
              ref={ref}
            />,
          );
        }
      });
      if (later.startsWith("unavailable"))
        beginSubmission.mockResolvedValueOnce(null);
      const rejectedResult = (reason: string) => ({
        status: "fulfilled",
        value: { status: "rejected", reason },
      });
      const threw = { status: "rejected", reason: expect.any(Error) };
      const laterAttempts = {
        "disabled queue": [
          () => ref.current?.queueMessage("Later work"),
          rejectedResult("submission-unavailable"),
        ],
        "invalid queue": [
          () => ref.current?.queueMessage("Later work", ["invalid-image"]),
          threw,
        ],
        "unavailable composer": [
          () =>
            chatMocks.composerProps.onSubmit("Later work", [], [], {
              intent: "immediate",
            }),
          threw,
        ],
        "unavailable send": [
          () => ref.current?.sendMessage("Later work"),
          rejectedResult("submission-unavailable"),
        ],
        "unavailable recovery": [
          () => ref.current?.sendRecoveryMessage("Later work", "continue"),
          rejectedResult("submission-unavailable"),
        ],
        "expired send": [
          () =>
            ref.current?.sendMessage("Later work", undefined, {
              submissionExpiresAt: 1,
            }),
          rejectedResult("submission-expired"),
        ],
      } satisfies Record<typeof later, [() => unknown, unknown]>;
      const [attempt, expected] = laterAttempts[later];
      let settled: PromiseSettledResult<unknown>[] = [];
      await act(async () => {
        settled = await Promise.allSettled([attempt()]);
      });
      expect(settled[0]).toEqual(expected);
      await act(async () => {
        pending.reject(new Error("Earlier failure"));
        await queued;
      });
      await vi.waitFor(() =>
        expect(
          container.querySelector('[data-notice="queue-failed"]'),
        ).not.toBeNull(),
      );
    },
  );

  it.each(["send", "recovery"] as const)(
    "supersedes an earlier queue failure when a deferred %s starts",
    async (kind) => {
      const pending = Promise.withResolvers<undefined>();
      chatMocks.control.queueMessage.mockReturnValueOnce(pending.promise);
      const props = baseProps();
      const ref = createRef<AssistantChatHandle>();
      await mount(props, ref);
      let queued: Promise<unknown> | undefined;
      await act(async () => {
        queued = ref.current
          ?.queueMessage("Earlier work")
          .catch((error) => error);
        await vi.waitFor(() =>
          expect(chatMocks.control.queueMessage).toHaveBeenCalledOnce(),
        );
      });
      chatMocks.history = { isRestoring: true };
      await act(async () => {
        root.render(<AgentKitAssistantChat {...props} ref={ref} />);
      });
      await act(async () => {
        const result =
          kind === "send"
            ? await ref.current?.sendMessage("Deferred work")
            : await ref.current?.sendRecoveryMessage(
                "Deferred work",
                "continue",
              );
        expect(result).toEqual({ status: "submitted" });
      });
      await act(async () => {
        pending.reject(new Error("Earlier queue failure"));
        await queued;
      });
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).toBeNull();
    },
  );

  it("keeps a later plan ticket when an earlier send acquires its lock afterwards", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    const lock = Promise.withResolvers<() => void>();
    const pendingPlan = Promise.withResolvers<undefined>();
    chatMocks.history = {
      beginSubmission: vi
        .fn()
        .mockReturnValueOnce(lock.promise)
        .mockResolvedValue(() => {}),
    };
    chatMocks.control.sendMessage.mockReturnValueOnce(pendingPlan.promise);
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    let olderSend: ReturnType<AssistantChatHandle["sendMessage"]> | undefined;
    await act(async () => {
      olderSend = ref.current?.sendMessage("Earlier work");
      ref.current?.implementPlan();
      await vi.waitFor(() =>
        expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce(),
      );
    });
    await act(async () => {
      lock.resolve(() => {});
      await olderSend;
    });
    await act(async () => {
      pendingPlan.reject(new Error("Later plan failure"));
    });
    await vi.waitFor(() =>
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).not.toBeNull(),
    );
  });

  it("ignores an older queued failure after a newer plan succeeds", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    const pending = Promise.withResolvers<undefined>();
    chatMocks.control.queueMessage.mockReturnValueOnce(pending.promise);
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    let queued: Promise<unknown> | undefined;
    await act(async () => {
      queued = ref.current
        ?.queueMessage("Queue earlier work")
        .catch((error) => error);
      await vi.waitFor(() =>
        expect(chatMocks.control.queueMessage).toHaveBeenCalledOnce(),
      );
    });
    await act(async () => {
      ref.current?.implementPlan();
      await vi.waitFor(() =>
        expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce(),
      );
    });
    await act(async () => {
      pending.reject(new Error("Older queue failure"));
      await queued;
    });
    expect(container.querySelector('[data-notice="queue-failed"]')).toBeNull();
  });

  it.each(["tab", "thread"] as const)(
    "reports a pending plan failure after returning to its %s",
    async (kind) => {
      chatMocks.thread.messages = [
        {
          id: "plan-reply",
          role: "assistant",
          createdAt: new Date().toISOString(),
          parts: [{ type: "text", text: "Plan" }],
          metadata: { requestMode: "plan" },
        },
      ];
      const pending = Promise.withResolvers<undefined>();
      chatMocks.control.sendMessage.mockReturnValueOnce(pending.promise);
      const props = baseProps({ tabId: "tab-1" });
      const ref = createRef<AssistantChatHandle>();
      await mount(props, ref);
      await act(async () => {
        ref.current?.implementPlan();
        await vi.waitFor(() =>
          expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce(),
        );
      });
      await act(async () => {
        if (kind === "thread") chatMocks.threadId = "thread-2";
        root.render(
          <AgentKitAssistantChat
            {...props}
            {...(kind === "tab"
              ? { tabId: "tab-2" }
              : { threadId: "thread-2" })}
            ref={ref}
          />,
        );
      });
      await act(async () => {
        ref.current?.implementPlan();
        await vi.waitFor(() =>
          expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(2),
        );
      });
      await act(async () => {
        if (kind === "thread") chatMocks.threadId = "thread-1";
        root.render(<AgentKitAssistantChat {...props} ref={ref} />);
      });
      await act(async () => {
        pending.reject(new Error("Earlier scope failure"));
      });
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).not.toBeNull();
    },
  );

  it("keeps a newer plan failure when an older submission succeeds in the same scope", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    const pending = Promise.withResolvers<undefined>();
    chatMocks.control.sendMessage
      .mockRejectedValueOnce(new Error("First failure"))
      .mockReturnValueOnce(pending.promise)
      .mockRejectedValueOnce(new Error("Newer failure"));
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    await act(async () => {
      ref.current?.implementPlan();
    });
    await vi.waitFor(() =>
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).not.toBeNull(),
    );

    let olderSubmission:
      | ReturnType<AssistantChatHandle["sendMessage"]>
      | undefined;
    await act(async () => {
      olderSubmission = ref.current?.sendMessage("Continue");
      await vi.waitFor(() =>
        expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(2),
      );
    });
    await act(async () => {
      ref.current?.implementPlan();
    });
    await vi.waitFor(() =>
      expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(3),
    );
    await vi.waitFor(() =>
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).not.toBeNull(),
    );
    await act(async () => {
      pending.resolve(undefined);
      await olderSubmission;
    });
    const notice = container.querySelector('[data-notice="queue-failed"]');
    expect(notice).not.toBeNull();
    expect(notice?.textContent).toContain("agentChat.error.failed");
  });

  it("keeps a newer plan failure when an older queued submission succeeds", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    const pending = Promise.withResolvers<undefined>();
    chatMocks.control.sendMessage
      .mockRejectedValueOnce(new Error("First failure"))
      .mockRejectedValueOnce(new Error("Newer failure"));
    chatMocks.control.queueMessage.mockReturnValueOnce(pending.promise);
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    await act(async () => {
      ref.current?.implementPlan();
    });
    await vi.waitFor(() =>
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).not.toBeNull(),
    );
    let olderQueue: ReturnType<AssistantChatHandle["queueMessage"]> | undefined;
    await act(async () => {
      olderQueue = ref.current?.queueMessage("Queue earlier work");
      await vi.waitFor(() =>
        expect(chatMocks.control.queueMessage).toHaveBeenCalledOnce(),
      );
    });
    await act(async () => {
      ref.current?.implementPlan();
    });
    await vi.waitFor(() =>
      expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(2),
    );
    await vi.waitFor(() =>
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).not.toBeNull(),
    );
    await act(async () => {
      pending.resolve(undefined);
      await olderQueue;
    });
    const notice = container.querySelector('[data-notice="queue-failed"]');
    expect(notice).not.toBeNull();
    expect(notice?.textContent).toContain("agentChat.error.failed");
  });

  it("keeps the new scope's failure when an older submission succeeds", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    const pending = Promise.withResolvers<undefined>();
    chatMocks.control.sendMessage
      .mockRejectedValueOnce(new Error("First failure"))
      .mockReturnValueOnce(pending.promise)
      .mockRejectedValueOnce(new Error("New scope failure"));
    const props = baseProps({
      tabId: "tab-1",
      contextScope: { type: "document", id: "doc-1" },
    });
    const ref = createRef<AssistantChatHandle>();
    await mount(props, ref);
    await act(async () => {
      ref.current?.implementPlan();
    });
    await vi.waitFor(() =>
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).not.toBeNull(),
    );
    let olderSubmission:
      | ReturnType<AssistantChatHandle["sendMessage"]>
      | undefined;
    await act(async () => {
      olderSubmission = ref.current?.sendMessage("Continue");
      await vi.waitFor(() =>
        expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(2),
      );
    });
    await act(async () => {
      root.render(<AgentKitAssistantChat {...props} tabId="tab-2" ref={ref} />);
    });
    await act(async () => {
      ref.current?.implementPlan();
    });
    await vi.waitFor(() =>
      expect(chatMocks.control.sendMessage).toHaveBeenCalledTimes(3),
    );
    await vi.waitFor(() =>
      expect(
        container.querySelector('[data-notice="queue-failed"]'),
      ).not.toBeNull(),
    );
    await act(async () => {
      pending.resolve(undefined);
      await olderSubmission;
    });
    expect(
      container.querySelector('[data-notice="queue-failed"]'),
    ).not.toBeNull();
  });

  it("shows a generic error for an otherwise silent plan failure without exposing its details", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan" }],
        metadata: { requestMode: "plan" },
      },
    ];
    chatMocks.control.sendMessage.mockRejectedValueOnce(
      new Error("private provider details"),
    );
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);
    await act(async () => {
      ref.current?.implementPlan();
    });
    await flush();
    expect(
      container.querySelector('[data-notice="queue-failed"]')?.textContent,
    ).toContain("agentChat.error.failed");
    expect(container.textContent).not.toContain("private provider details");
  });

  it("keeps a verification-failed prompt through reconnect and permits retry", async () => {
    const startRun = vi
      .fn<AgentTransport["startRun"]>()
      .mockRejectedValueOnce(
        Object.assign(
          new Error("Thread history cannot be verified. Retry shortly."),
          { status: 409, code: "thread_history_unavailable", retryable: true },
        ),
      )
      .mockResolvedValueOnce({ runId: "retried-run" });
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    const client = await useRealComposer(startRun);
    const loadThread = vi.spyOn(client, "loadThread");
    await mount(baseProps({ showModelSelector: false }));
    const composer = chatMocks.composerProps.composerRef.current;
    const prompt = "do I have any GitHub notifications from humans?";
    await act(async () => composer.setText(prompt));
    const send = () => {
      const button = container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="send-button"]',
      );
      if (!button) throw new Error("Send button not found");
      return button;
    };
    await act(async () => send().click());
    await flush();
    expect(startRun).toHaveBeenCalledOnce();
    expect(
      container.querySelector('[contenteditable="true"]')?.textContent,
    ).toBe(prompt);
    const reconnect = container.querySelector<HTMLButtonElement>(
      '[data-error-code="thread_history_unavailable"] button',
    );
    expect(reconnect).not.toBeNull();
    loadThread.mockClear();
    await act(async () => {
      reconnect?.click();
      await vi.waitFor(() => expect(loadThread).toHaveBeenCalled());
    });
    expect(
      container.querySelector('[contenteditable="true"]')?.textContent,
    ).toBe(prompt);
    await act(async () => send().click());
    await vi.waitFor(() => expect(startRun).toHaveBeenCalledTimes(2));
    expect(startRun.mock.calls[1]?.[0].messages.at(-1)?.parts).toEqual([
      { type: "text", text: prompt },
    ]);
    await client.shutdown();
  });

  it("handles a retryable Implement Plan start failure without an unhandled rejection", async () => {
    const unhandledRejections: unknown[] = [];
    const onUnhandledRejection = (error: unknown) => {
      unhandledRejections.push(error);
    };
    process.on("unhandledRejection", onUnhandledRejection);
    onTestFinished(() => {
      process.off("unhandledRejection", onUnhandledRejection);
    });
    chatMocks.thread.messages = [
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "1. Back up. 2. Migrate." }],
        metadata: { requestMode: "plan" },
      },
    ];
    const secondStart = Promise.withResolvers<{ runId: string }>();
    const startRun = vi
      .fn<AgentTransport["startRun"]>()
      .mockRejectedValueOnce(
        Object.assign(
          new Error("Thread history cannot be verified. Retry shortly."),
          { status: 409, code: "thread_history_unavailable", retryable: true },
        ),
      )
      .mockReturnValueOnce(secondStart.promise);
    chatMocks.useRealChat = true;
    chatMocks.useRealRoot = true;
    chatMocks.useRealPlanCallout = true;
    const client = await useRealComposer(startRun);
    const loadThread = vi.spyOn(client, "loadThread");
    await mount(baseProps());
    const implementButton = () =>
      container.querySelector<HTMLButtonElement>(
        ".agent-plan-mode-callout button",
      );
    expect(implementButton()?.textContent).toContain(
      "agentChat.plan.implement",
    );

    await act(async () => {
      implementButton()?.click();
    });
    await flush();

    expect(startRun).toHaveBeenCalledOnce();
    expect(container.textContent).toContain(
      "Thread history cannot be verified. Retry shortly.",
    );
    expect(implementButton()?.textContent).toContain(
      "agentChat.plan.implement",
    );
    expect(container.querySelector('[data-notice="queue-failed"]')).toBeNull();
    const reconnect = container.querySelector<HTMLButtonElement>(
      '[data-error-code="thread_history_unavailable"] button',
    );
    expect(reconnect?.textContent).toContain("agentChat.common.reconnect");
    loadThread.mockClear();
    await act(async () => {
      reconnect?.click();
      await vi.waitFor(() => expect(loadThread).toHaveBeenCalled());
    });
    expect(startRun).toHaveBeenCalledOnce();
    expect(implementButton()?.textContent).toContain(
      "agentChat.plan.implement",
    );
    await act(async () => {
      implementButton()?.click();
      await vi.waitFor(() => expect(startRun).toHaveBeenCalledTimes(2));
      secondStart.reject(
        Object.assign(new Error("Retry failed after reconnect."), {
          status: 409,
          code: "thread_history_unavailable",
          retryable: true,
        }),
      );
    });
    await vi.waitFor(() =>
      expect(container.textContent).toContain("Retry failed after reconnect."),
    );
    await flush();
    expect(container.querySelector('[data-notice="queue-failed"]')).toBeNull();
    expect(unhandledRejections).toEqual([]);
  });

  it("offers to carry out a reloaded plan reply that carries no mode of its own", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-request",
        role: "user",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan the migration" }],
        metadata: { requestMode: "plan" },
      },
      {
        id: "server-run-plan",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "1. Back up. 2. Migrate." }],
      },
    ];
    await mount(baseProps());
    expect(chatMocks.planCalloutProps).not.toBeNull();
  });

  it("shows no plan affordance for a reply to a message with no mode", async () => {
    chatMocks.thread.messages = [
      {
        id: "plan-request",
        role: "user",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Plan the migration" }],
        metadata: { requestMode: "plan" },
      },
      {
        id: "plan-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Which database?" }],
      },
      {
        id: "answer",
        role: "user",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Postgres" }],
      },
      {
        id: "answer-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Done." }],
      },
    ];
    await mount(baseProps());
    expect(chatMocks.planCalloutProps).toBeNull();
  });

  it("shows no plan affordance after an act reply", async () => {
    chatMocks.thread.messages = [
      {
        id: "act-reply",
        role: "assistant",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Done." }],
        metadata: { requestMode: "act" },
      },
    ];
    await mount(baseProps());
    expect(chatMocks.planCalloutProps).toBeNull();
  });

  it("sends a /plan message as one plan turn and the next one as act", async () => {
    await mount(baseProps());

    await act(async () => {
      await chatMocks.composerProps.onSubmit("Outline it", [], [], {
        intent: "immediate",
        requestMode: "plan",
      });
    });
    await act(async () => {
      await chatMocks.composerProps.onSubmit("Do it", [], [], {
        intent: "immediate",
      });
    });

    const [plan, acted] = (
      chatMocks.control.sendMessage.mock.calls as unknown[][]
    ).map(([request]) => request as any);
    expect(plan.options.mode).toBe("plan");
    expect(plan.metadata.requestMode).toBe("plan");
    expect(acted.options.mode).toBe("act");
    expect(acted.metadata.requestMode).toBe("act");
  });

  it("sends a /skill reference with the run so the server applies the skill", async () => {
    await mount(baseProps());
    const skill: Reference = {
      type: "skill",
      path: "skills/release-notes/SKILL.md",
      name: "release-notes",
      source: "resource",
    };

    await act(async () => {
      await chatMocks.composerProps.onSubmit(
        "/release-notes 1.2",
        [],
        [skill],
        { intent: "immediate" },
      );
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        references: [skill],
        metadata: expect.objectContaining({ references: [skill] }),
      }),
    );
  });

  it("forwards inline actions through the shared action surface", async () => {
    await mount(baseProps());
    const invokeAction = chatMocks.transportOptions.operations.invokeAction;
    const invocation = {
      id: "action-1",
      action: "slides.update",
      payload: { slideId: "slide-1", title: "Updated" },
    };

    await expect(invokeAction({ invocation })).resolves.toMatchObject({
      invocationId: "action-1",
      status: "completed",
      data: null,
    });
    expect(chatMocks.callAction).toHaveBeenCalledWith("slides.update", {
      slideId: "slide-1",
      title: "Updated",
    });
  });

  it("shows attachment errors beside the composer", async () => {
    await mount(baseProps());

    await act(async () => {
      chatMocks.composerProps.onAttachmentError("Upload was rejected.");
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Upload was rejected.",
    );
  });

  it("keeps hidden messages and internal context out of the transcript", async () => {
    await mount(baseProps());
    const Message = chatMocks.rootProps.slots.message;

    await act(async () => {
      root.render(
        <Message
          threadId={chatMocks.threadId}
          value={{
            id: "hidden",
            role: "user",
            createdAt: new Date().toISOString(),
            parts: [{ type: "text", text: "Internal recovery prompt" }],
            metadata: { hideUserMessage: true },
          }}
        />,
      );
    });
    expect(container.textContent).toBe("");

    const message = appendAgentChatContextToMessage(
      "Visible request",
      "Selected rows: a, b",
    );
    await act(async () => {
      root.render(
        <Message
          threadId={chatMocks.threadId}
          value={{
            id: "visible",
            role: "user",
            createdAt: new Date().toISOString(),
            parts: [{ type: "text", text: message }],
          }}
        />,
      );
    });
    expect(container.textContent).toContain("Visible request");
    expect(container.textContent).not.toContain("Selected rows: a, b");
  });

  it("restores saved integration prompts through the same queue path", async () => {
    chatMocks.thread.activeRunIds = ["run-1"];
    await mount(baseProps());

    const resume = chatMocks.resumeProps.onMessageResume({
      message: "Continue after connecting the integration.",
    });
    expect(resume).toBeInstanceOf(Promise);
    await act(async () => resume);
    expect(chatMocks.control.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Continue after connecting the integration.",
        queuedWhileRunActive: true,
      }),
    );

    await act(async () => {
      await chatMocks.resumeProps.onResume(
        { threadId: chatMocks.threadId, runId: "run-1", requestId: "req-1" },
        { message: "Restore the saved tool request." },
      );
    });
    expect(chatMocks.control.resolveConnectionRequest).toHaveBeenCalledWith(
      "run-1",
      "req-1",
      {
        status: "connected",
        message: "Restore the saved tool request.",
      },
    );
  });

  it("leaves a saved connection request from another chat to its owner", async () => {
    await mount(baseProps());

    const outcome = await chatMocks.resumeProps.onResume(
      { threadId: "other-thread", runId: "run-1", requestId: "req-1" },
      { message: "Restore the saved tool request." },
    );

    expect(outcome).toBe("not-owner");
    expect(chatMocks.control.resolveConnectionRequest).not.toHaveBeenCalled();
  });

  it("resumes a generic saved prompt once through the active submission queue", async () => {
    chatMocks.thread.activeRunIds = ["run-1"];
    await mount(baseProps());

    await act(async () => {
      await chatMocks.resumeProps.onMessageResume({
        message: "Continue after OAuth.",
      });
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(chatMocks.control.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Continue after OAuth.",
        queuedWhileRunActive: true,
      }),
    );
    expect(chatMocks.control.queueMessage).not.toHaveBeenCalled();
  });

  it("keeps failed integration prompt submissions resumable", async () => {
    chatMocks.thread.activeRunIds = ["run-1"];
    const submissionError = new Error("Temporary send failure");
    chatMocks.control.sendMessage.mockRejectedValueOnce(submissionError);
    await mount(baseProps());

    await expect(
      chatMocks.resumeProps.onMessageResume({
        message: "Continue after OAuth.",
      }),
    ).rejects.toBe(submissionError);
  });

  it("shows the missing-final-response transcript once even with recovered warning metadata", async () => {
    const warning =
      "The agent stopped after reading mail without sending a final message.";
    chatMocks.thread.messages = [
      {
        id: "assistant-warning",
        role: "assistant",
        status: "complete",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: warning }],
        metadata: {
          custom: {
            runWarning: {
              errorCode: "final_response_missing_after_tool",
              message: warning,
            },
          },
        },
      },
    ];
    await mount(baseProps());

    expect(container.textContent).not.toContain(
      "agentChat.message.missingFinal",
    );
  });

  it("shows the localized stopped state for a completed tool-loop stop", async () => {
    chatMocks.thread.messages = [
      {
        id: "assistant-loop-stop",
        role: "assistant",
        status: "complete",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "The deck is complete." }],
        metadata: {
          custom: {
            runWarning: {
              errorCode: "tool_loop_stopped",
              message: "Stopped after repeated layout checks.",
            },
          },
        },
      },
    ];
    await mount(baseProps());

    expect(container.querySelector('[role="status"]')?.textContent).toContain(
      "agentChat.error.stopped",
    );
    expect(
      container.querySelector('[role="status"]')?.textContent,
    ).not.toContain("Stopped after repeated layout checks.");
  });

  it("restores a thread with a loading state, a 404 state, and retry", async () => {
    const onThreadRestoreNotFound = vi.fn();
    await mount(baseProps({ isNewThread: false, onThreadRestoreNotFound }));
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();

    await act(async () => {
      chatMocks.rootProps.onLoadError({ status: 404 });
      await Promise.resolve();
    });
    expect(onThreadRestoreNotFound).toHaveBeenCalledOnce();
    expect(container.textContent).toContain("agentChat.message.threadNotFound");

    await act(async () => {
      chatMocks.rootProps.onLoadError({ status: 404 });
      await Promise.resolve();
    });
    expect(onThreadRestoreNotFound).toHaveBeenCalledOnce();

    const retryButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "agentChat.common.retry",
    );
    expect(retryButton).toBeDefined();
    await act(async () => retryButton?.click());
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it("never commits the previous thread's ready state for a newly selected thread", async () => {
    await mount(baseProps({ centerComposerWhenEmpty: true }));
    expect(chatMocks.chatProps.emptyComposerPlacement).toBe("center");

    chatMocks.chatPropsLog = [];
    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({
            threadId: "thread-2",
            isNewThread: false,
            centerComposerWhenEmpty: true,
          })}
        />,
      );
    });
    const placements = chatMocks.chatPropsLog.map(
      (props) => props.emptyComposerPlacement,
    );
    chatMocks.chatPropsLog = null;

    // A centered empty state for one frame is the hero flash on thread switch.
    expect(placements.length).toBeGreaterThan(0);
    expect(placements).not.toContain("center");
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it("routes the built-in transport 404 through AgentKitRoot to the not-found fallback", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 404 }));
    const onThreadRestoreNotFound = vi.fn();
    const runtime = {
      id: "restore-test",
      kind: "agent-native",
      label: "Restore test",
      capabilities: { messages: { streaming: false } },
      createSession: vi.fn(),
    } as any;
    chatMocks.createTransport.mockImplementation((options: any) =>
      createAgentNativeAgentKitTransport({ ...options, runtime, fetch }),
    );
    chatMocks.useRealRoot = true;

    await mount(
      baseProps({
        threadId: "missing-thread",
        isNewThread: false,
        onThreadRestoreNotFound,
      }),
    );
    await flush();
    expect(fetch).toHaveBeenCalledOnce();

    expect(onThreadRestoreNotFound).toHaveBeenCalledOnce();
    expect(container.textContent).toContain("agentChat.message.threadNotFound");
  });

  it("hands a recent snapshot across surfaces while thread persistence lags", async () => {
    const threadId = "surface-handoff-thread";
    const browserTabId = "surface-handoff-tab";
    const savedSnapshots = vi.fn();
    const message = {
      id: "handoff-user-message",
      role: "user",
      status: "complete",
      createdAt: "2026-09-26T12:00:00.000Z",
      parts: [{ type: "text", text: "Keep this transcript visible" }],
    };
    const assistantMessage = {
      id: "handoff-assistant-message",
      role: "assistant",
      status: "complete",
      createdAt: "2026-09-26T12:00:01.000Z",
      parts: [{ type: "text", text: "Assistant answer survives handoff" }],
    };
    const followupUserMessage = {
      id: "handoff-followup-user-message",
      role: "user",
      status: "complete",
      createdAt: "2026-09-26T12:00:02.000Z",
      parts: [{ type: "text", text: "Save after handoff" }],
    };
    chatMocks.threadId = threadId;
    chatMocks.thread = {
      thread: {
        id: threadId,
        title: "",
        createdAt: message.createdAt,
        updatedAt: message.createdAt,
      },
      messages: [message, assistantMessage],
      events: [],
      activeRunIds: [],
      runs: {},
      tools: {},
      activities: {},
      queuedMessages: [],
      tasks: {},
      taskGroups: {},
      approvals: {},
      approvalRunIds: {},
      connectionRequests: {},
      connectionRequestRunIds: {},
      widgets: {},
      widgetMessageIds: {},
      annotations: {},
      annotationMessageIds: {},
      agents: {},
      agentInteractions: [],
      artifacts: [],
      suggestions: [],
    };
    await mount(
      baseProps({
        threadId,
        browserTabId,
        isNewThread: false,
        onSaveThread: savedSnapshots,
      }),
    );

    await act(async () => root.render(null));
    expect(savedSnapshots).toHaveBeenCalledOnce();
    expect(savedSnapshots).toHaveBeenCalledWith(
      threadId,
      expect.objectContaining({
        title: "Keep this transcript visible",
        titleSource: "fallback",
      }),
      expect.objectContaining({ signal: expect.anything() }),
      "transport",
    );
    const fetch = vi.fn(async () => new Response(null, { status: 404 }));
    const runtime = {
      id: "handoff-test",
      kind: "agent-native",
      label: "Handoff test",
      capabilities: { messages: { streaming: false } },
      createSession: vi.fn(),
    } as any;
    chatMocks.thread = {
      thread: null,
      messages: [],
      events: [],
      activeRunIds: [],
      runs: {},
      tools: {},
      activities: {},
      queuedMessages: [],
      tasks: {},
      taskGroups: {},
      approvals: {},
      approvalRunIds: {},
      connectionRequests: {},
      connectionRequestRunIds: {},
      widgets: {},
      widgetMessageIds: {},
      annotations: {},
      annotationMessageIds: {},
      agents: {},
      agentInteractions: [],
      artifacts: [],
      suggestions: [],
    };
    chatMocks.createTransport.mockImplementation((options: any) =>
      createAgentNativeAgentKitTransport({ ...options, runtime, fetch }),
    );
    const restoredProps = baseProps({
      threadId,
      browserTabId,
      isNewThread: false,
      onSaveThread: savedSnapshots,
      centerComposerWhenEmpty: true,
      suggestionPlacement: "context-chips",
      homeIntroSlot: <h1>What should we do?</h1>,
      afterComposerSlot: <div data-testid="home-app-grid" />,
      suggestions: ["Explore my apps"],
    });
    const restoredRef = createRef<any>();
    await act(async () =>
      root.render(
        <AgentKitAssistantChat {...restoredProps} ref={restoredRef} />,
      ),
    );

    expect(container.textContent).toContain("Keep this transcript visible");
    expect(container.textContent).toContain(
      "Assistant answer survives handoff",
    );
    expect(container.querySelector(".agentkit-home-intro")).toBeNull();
    expect(container.querySelector(".agentkit-home-suggestions")).toBeNull();
    expect(container.querySelector(".agentkit-after-composer-slot")).toBeNull();
    expect(chatMocks.chatProps.hasRenderedMessages).toBe(true);
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();
    const handoff = await chatMocks.rootProps.transport.getThreadSnapshot({
      threadId,
    });
    expect(handoff).toMatchObject({
      title: "Keep this transcript visible",
      titleSource: "fallback",
    });
    expect(handoff.messages[0].parts).toContainEqual({
      type: "text",
      text: "Keep this transcript visible",
    });
    expect(handoff.messages[1].parts).toContainEqual({
      type: "text",
      text: "Assistant answer survives handoff",
    });
    expect(fetch).not.toHaveBeenCalled();

    chatMocks.thread = {
      ...chatMocks.thread,
      thread: handoff,
      messages: [...handoff.messages, followupUserMessage],
    };
    await act(async () =>
      root.render(
        <AgentKitAssistantChat {...restoredProps} ref={restoredRef} />,
      ),
    );
    const restoredSurfaceSnapshot = restoredRef.current?.exportThreadSnapshot();
    expect(restoredSurfaceSnapshot).toMatchObject({
      title: "Keep this transcript visible",
      titleSource: "fallback",
    });
  });

  it("keeps transient thread-restore errors retryable without clearing the tab", async () => {
    const onThreadRestoreNotFound = vi.fn();
    await mount(baseProps({ isNewThread: false, onThreadRestoreNotFound }));

    await act(async () => {
      chatMocks.rootProps.onLoadError({ status: 503 });
      await Promise.resolve();
    });

    expect(onThreadRestoreNotFound).not.toHaveBeenCalled();
    expect(container.textContent).toContain(
      "agentChat.message.threadLoadFailed",
    );
    expect(container.textContent).not.toContain(
      "agentChat.message.restoreRequestFailed",
    );
    expect(
      [...container.querySelectorAll("button")].some(
        (button) => button.textContent === "agentChat.common.retry",
      ),
    ).toBe(true);
  });

  it("focuses the composer only after an explicit prefill revision", async () => {
    const ref = createRef<AssistantChatHandle>();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<AgentKitAssistantChat ref={ref} {...baseProps()} />);
    });
    expect(chatMocks.requestComposerFocus).not.toHaveBeenCalled();

    await act(async () => ref.current?.prefillMessage("Draft this"));

    expect(chatMocks.requestComposerFocus).toHaveBeenCalledOnce();
    expect(chatMocks.requestComposerFocus).toHaveBeenCalledWith("thread-1");
  });

  it("keeps Continue hidden as a protocol continuation", async () => {
    const referenceUrl = "https://files.example.test/reference.png";
    chatMocks.thread.messages = [
      {
        id: "user-continue",
        role: "user",
        createdAt: new Date().toISOString(),
        parts: [
          { type: "text", text: "Design from this reference" },
          {
            type: "file",
            name: "reference.png",
            mediaType: "image/png",
            url: referenceUrl,
          },
        ],
        metadata: {
          custom: {
            agentNativeRetryRequestAttachments: [
              {
                type: "image",
                name: "reference.png",
                contentType: "image/png",
                url: referenceUrl,
                referenceUrl,
              },
            ],
          },
        },
      },
    ];
    await mount(baseProps());

    await act(async () => {
      chatMocks.failureProps.onContinue();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(request.text).toBe(
      "Continue from where you left off and finish my last request. Do not repeat completed work.",
    );
    expect(request.metadata).toMatchObject({
      hideUserMessage: true,
      agentNativeInternalContinuation: true,
      custom: { agentNativeRecoveryAction: "continue" },
    });
    expect(request.attachments).toContainEqual({
      type: "file",
      name: "reference.png",
      mediaType: "image/png",
      url: referenceUrl,
    });
    expect(request.requestAttachments).toContainEqual({
      type: "image",
      name: "reference.png",
      contentType: "image/png",
      url: referenceUrl,
      referenceUrl,
    });
  });

  it.each([
    {
      name: "a missing durable reference",
      filePart: {
        type: "file",
        name: "reference.png",
        mediaType: "image/png",
      },
    },
    {
      name: "an inline data URL",
      filePart: {
        type: "file",
        name: "reference.png",
        mediaType: "image/png",
        url: "data:image/png;base64,aW5saW5l",
      },
    },
  ])("does not continue with $name", async ({ filePart }) => {
    chatMocks.thread.messages = [
      {
        id: "user-continue-with-invalid-file",
        role: "user",
        parts: [
          { type: "text", text: "Continue using this reference" },
          filePart,
        ],
      },
    ];
    await mount(baseProps());

    expect(chatMocks.failureProps.retryHasUnavailableAttachment).toBe(true);
    await act(async () => {
      chatMocks.failureProps.onContinue();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(chatMocks.failureProps.continueError).toBe(
      "agentChat.recovery.continueUnavailable",
    );
  });

  it("shows an error when protocol Continue rejects", async () => {
    chatMocks.control.sendMessage.mockRejectedValueOnce(
      new Error("transport unavailable"),
    );
    await mount(baseProps());

    await act(async () => {
      chatMocks.failureProps.onContinue();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(chatMocks.failureProps.continueError).toBe(
      "agentChat.recovery.continueUnavailable",
    );
  });

  it("replays attachments and run identity when the stuck banner continues", async () => {
    const referenceUrl = "https://files.example.test/stuck-reference.png";
    chatMocks.thread.messages = [
      {
        id: "user-stuck-continue",
        role: "user",
        createdAt: new Date().toISOString(),
        parts: [
          { type: "text", text: "Design from this reference" },
          {
            type: "file",
            name: "stuck-reference.png",
            mediaType: "image/png",
            url: referenceUrl,
          },
        ],
        metadata: {
          custom: {
            agentNativeRetryRequestAttachments: [
              {
                type: "image",
                name: "stuck-reference.png",
                contentType: "image/png",
                url: referenceUrl,
                referenceUrl,
              },
            ],
          },
        },
      },
    ];
    await mount(baseProps());

    await act(async () => {
      chatMocks.stuckBannerProps.onRetry("stuck-run-1");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(request.attachments).toContainEqual({
      type: "file",
      name: "stuck-reference.png",
      mediaType: "image/png",
      url: referenceUrl,
    });
    expect(request.requestAttachments).toContainEqual({
      type: "image",
      name: "stuck-reference.png",
      contentType: "image/png",
      url: referenceUrl,
      referenceUrl,
    });
    expect(request.metadata.custom).toMatchObject({
      agentNativeRecoveryAction: "continue",
      agentNativeRecoveryOfRunId: "stuck-run-1",
    });
  });

  it("shows an error when the stuck-banner Continue rejects", async () => {
    chatMocks.control.sendMessage.mockRejectedValueOnce(
      new Error("transport unavailable"),
    );
    await mount(baseProps());

    await act(async () => {
      chatMocks.stuckBannerProps.onRetry("stuck-run-1");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "agentChat.recovery.continueUnavailable",
    );
  });

  it.each(["runtime_error", "provider_internal_error", "http_500"])(
    "uses a plain message for %s failures and retains diagnostics without retrying",
    async (code) => {
      const raw =
        'Error: 500 {"type":"error","error":{"message":"Internal failure"}}';
      chatMocks.failureError = { code, message: raw, retryable: false };

      await mount(baseProps());

      expect(chatMocks.failureProps.info).toMatchObject({
        message: "actionErrors.failed",
        details: raw,
        errorCode: code,
        recoverable: false,
      });
      expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
      expect(chatMocks.composerProps).toBeTruthy();
    },
  );

  it("preserves structured diagnostics when a generic run fails", async () => {
    chatMocks.failureError = {
      code: "runtime_error",
      message: "The upstream request failed.",
      details: { requestId: "request-123", status: 500 },
    };

    await mount(baseProps());

    expect(chatMocks.failureProps.info.message).toBe("actionErrors.failed");
    expect(chatMocks.failureProps.info.details).toContain("request-123");
  });

  it("shows an error when loop-limit Continue rejects", async () => {
    chatMocks.failureError = { code: "loop_limit", message: "Limit reached" };
    chatMocks.control.sendMessage.mockRejectedValueOnce(
      new Error("transport unavailable"),
    );
    await mount(baseProps());

    await act(async () => {
      chatMocks.loopLimitProps.onContinue();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(container.textContent).toContain(
      "agentChat.recovery.continueUnavailable",
    );
  });

  it("shows a visible error when retrying without an attachment fails", async () => {
    chatMocks.failureError = {
      code: "invalid_attachment",
      message: "The provider rejected this attachment.",
    };
    chatMocks.thread.messages = [
      {
        id: "user-invalid-attachment",
        role: "user",
        parts: [
          { type: "text", text: "Use this reference" },
          {
            type: "file",
            name: "reference.png",
            mediaType: "image/png",
            url: "https://files.example.test/reference.png",
          },
        ],
      },
    ];
    chatMocks.control.sendMessage.mockRejectedValueOnce(
      new Error("transport unavailable"),
    );
    await mount(baseProps());

    await act(async () => {
      chatMocks.failureProps.onRetryWithoutAttachment();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "agentChat.recovery.deferredSubmissionFailed",
    );
  });

  it("strips appended context from Retry and preserves request metadata", async () => {
    const requestText = appendAgentChatContextToMessage(
      "Retry the export",
      "Private selected rows",
    );
    const reference = { id: "reference-1", type: "document" };
    chatMocks.thread.messages = [
      {
        id: "user-retry",
        role: "user",
        createdAt: new Date().toISOString(),
        parts: [
          { type: "text", text: requestText },
          {
            type: "file",
            name: "source.csv",
            mediaType: "text/csv",
            url: "https://files.example.test/source.csv",
          },
        ],
        metadata: {
          model: "model-original",
          engine: "engine-original",
          effort: "high",
          requestMode: "plan",
          references: [reference],
        },
      },
    ];
    await mount(baseProps());

    await act(async () => {
      chatMocks.failureProps.onRetry();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(request.text).toBe("Retry the export");
    expect(request.text).not.toContain("Private selected rows");
    expect(request.attachments).toEqual([
      {
        type: "file",
        name: "source.csv",
        mediaType: "text/csv",
        url: "https://files.example.test/source.csv",
      },
    ]);
    expect(request.metadata).toMatchObject({
      hideUserMessage: true,
      model: "model-original",
      engine: "engine-original",
      effort: "high",
      requestMode: "plan",
      references: [reference],
      custom: { agentNativeRecoveryAction: "retry" },
    });
    expect(request).not.toHaveProperty("references");
    expect(request.options).toMatchObject({
      model: "model-original",
      mode: "plan",
      reasoningEffort: "high",
    });
  });

  it("retries a rejected attachment's request with its text and context only", async () => {
    const requestText = appendAgentChatContextToMessage(
      "Make a LinkedIn ad 1200x627",
      "Selected brand kit",
    );
    chatMocks.failureError = {
      code: "invalid_attachment",
      message: "The provider rejected this attachment.",
      retryable: false,
    };
    chatMocks.thread.messages = [
      {
        id: "user-attachment",
        role: "user",
        createdAt: new Date().toISOString(),
        parts: [
          { type: "text", text: requestText },
          {
            type: "file",
            name: "huge.tiff",
            mediaType: "image/tiff",
            url: "https://files.example.test/huge.tiff",
          },
        ],
        metadata: { model: "model-original", requestMode: "act" },
      },
    ];
    await mount(baseProps());

    expect(chatMocks.failureProps.info).toMatchObject({
      errorCode: "invalid_attachment",
    });
    await act(async () => {
      chatMocks.failureProps.onRetryWithoutAttachments();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(request.text).toBe(requestText);
    expect(request.attachments).toEqual([]);
    expect(request.requestAttachments).toBeUndefined();
    expect(request.metadata).toMatchObject({
      model: "model-original",
      custom: {
        agentNativeRecoveryAction: "retry",
        agentNativeRecoveryOfRunId: "run-1",
      },
    });
  });

  it("shows a visible error when retrying without attachments fails", async () => {
    chatMocks.failureError = {
      code: "invalid_attachment",
      message: "The provider rejected this attachment.",
      retryable: false,
    };
    chatMocks.thread.messages = [
      {
        id: "user-attachment",
        role: "user",
        parts: [
          { type: "text", text: "Use this reference" },
          {
            type: "file",
            name: "reference.png",
            mediaType: "image/png",
            url: "https://files.example.test/reference.png",
          },
        ],
      },
    ];
    chatMocks.control.sendMessage.mockRejectedValueOnce(
      new Error("transport unavailable"),
    );
    await mount(baseProps());

    await act(async () => {
      chatMocks.failureProps.onRetryWithoutAttachments();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "agentChat.recovery.deferredSubmissionFailed",
    );
  });

  it("offers no attachment-free retry when the failed request had no attachments", async () => {
    chatMocks.failureError = {
      code: "invalid_attachment",
      message: "The provider rejected this attachment.",
      retryable: false,
    };
    chatMocks.thread.messages = [
      {
        id: "user-text",
        role: "user",
        parts: [{ type: "text", text: "Just text" }],
      },
    ];
    await mount(baseProps());

    expect(chatMocks.failureProps.onRetryWithoutAttachments).toBeUndefined();
  });

  it("reuses file IDs when retrying a saved request", async () => {
    chatMocks.thread.messages = [
      {
        id: "user-retry",
        role: "user",
        parts: [
          { type: "text", text: "Retry the export" },
          {
            type: "file",
            name: "source.csv",
            mediaType: "text/csv",
            fileId: "file-1",
          },
        ],
      },
    ];
    await mount(baseProps());

    expect(chatMocks.failureProps.retryHasUnavailableAttachment).toBe(false);
    await act(async () => {
      chatMocks.failureProps.onRetry();
      await Promise.resolve();
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    expect(
      chatMocks.control.sendMessage.mock.calls[0]?.[0].attachments,
    ).toEqual([
      {
        type: "file",
        name: "source.csv",
        mediaType: "text/csv",
        fileId: "file-1",
      },
    ]);
    expect(chatMocks.control.uploadFiles).not.toHaveBeenCalled();
  });

  it.each(["linked", "missing"] as const)(
    "uses only the %s original prompt when retrying a failed successor",
    async (source) => {
      const original = {
        type: "file",
        name: "original.csv",
        mediaType: "text/csv",
        fileId: "original-file",
      };
      const sourceMessage = {
        id: "restored-prompt",
        role: "user",
        parts: [{ type: "text", text: "Retry the original export" }, original],
        metadata: {
          custom: { submittedRunId: "run-1", agentKitMessageId: "source" },
        },
      };
      chatMocks.failureRunIds = ["run-2"];
      chatMocks.failureError = {
        code: "runtime_error",
        message: "Run failed",
        retryable: true,
      };
      chatMocks.thread.runs = {
        "run-2": {
          id: "run-2",
          status: "failed",
          continuationPromptId: "source",
        },
      };
      chatMocks.thread.messages = [
        ...(source === "linked" ? [sourceMessage] : []),
        {
          id: "refused-prompt",
          role: "user",
          parts: [
            { type: "text", text: "A separate request" },
            { ...original, name: "other.csv", fileId: "other-file" },
          ],
          metadata: { custom: { agentNativeRunNotStarted: true } },
        },
      ];
      await mount(baseProps());

      await act(async () => {
        chatMocks.failureProps.onRetry?.();
        await Promise.resolve();
      });

      expect(
        chatMocks.control.sendMessage.mock.calls.map(([input]) => ({
          text: input.text,
          attachments: input.attachments,
        })),
      ).toEqual(
        source === "linked"
          ? [{ text: "Retry the original export", attachments: [original] }]
          : [],
      );
      expect(typeof chatMocks.failureProps.onRetry).toBe(
        source === "linked" ? "function" : "undefined",
      );
    },
  );

  it("resends the resized vision image from its durable URL when retrying", async () => {
    const originalUrl = "https://files.example.test/reference.png";
    const resizedAttachment = {
      type: "image" as const,
      name: "reference.png",
      contentType: "image/jpeg",
      url: "https://files.example.test/reference-resized.jpg",
      referenceUrl: originalUrl,
    };
    chatMocks.thread.messages = [
      {
        id: "user-retry-image",
        role: "user",
        parts: [
          { type: "text", text: "Use this reference" },
          {
            type: "file",
            name: "reference.png",
            mediaType: "image/png",
            url: originalUrl,
          },
        ],
        metadata: {
          custom: {
            agentNativeRetryRequestAttachments: [resizedAttachment],
          },
        },
      },
    ];
    await mount(baseProps());

    expect(chatMocks.failureProps.retryHasUnavailableAttachment).toBe(false);
    await act(async () => {
      chatMocks.failureProps.onRetry();
      await Promise.resolve();
    });

    const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(request.attachments).toEqual([
      {
        type: "file",
        name: "reference.png",
        mediaType: "image/png",
        url: originalUrl,
      },
    ]);
    expect(request.requestAttachments).toEqual([resizedAttachment]);
    expect(request.requestAttachments[0]?.data).toBeUndefined();
  });

  it("shows a named invalid-attachment error and retries the original request without files", async () => {
    const reference = { id: "reference-1", type: "document" };
    chatMocks.failureError = {
      code: "invalid_attachment",
      message: "The provider rejected this image.",
    };
    chatMocks.thread.messages = [
      {
        id: "user-invalid-attachment",
        role: "user",
        parts: [
          {
            type: "text",
            text: appendAgentChatContextToMessage(
              "Use this reference",
              "Private selected rows",
            ),
          },
          {
            type: "file",
            name: "reference.png",
            mediaType: "image/png",
            url: "https://files.example.test/reference.png",
          },
        ],
        metadata: {
          model: "model-original",
          engine: "engine-original",
          effort: "high",
          requestMode: "plan",
          references: [reference],
          custom: {
            agentNativeRetryRequestAttachments: [
              {
                type: "image",
                name: "reference.png",
                contentType: "image/jpeg",
                url: "https://files.example.test/reference-resized.jpg",
                referenceUrl: "https://files.example.test/reference.png",
              },
            ],
          },
        },
      },
    ];
    await mount(baseProps());

    expect(chatMocks.failureProps.info.message).toBe(
      "agentChat.errorMessages.invalidAttachmentNamed:reference.png",
    );
    expect(chatMocks.failureProps.onRetryWithoutAttachment).toEqual(
      expect.any(Function),
    );

    await act(async () => {
      chatMocks.failureProps.onRetryWithoutAttachment();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(request.text).toBe("Use this reference");
    expect(request.attachments).toEqual([]);
    expect(request.requestAttachments).toBeUndefined();
    expect(request.metadata).toMatchObject({
      hideUserMessage: true,
      model: "model-original",
      engine: "engine-original",
      effort: "high",
      requestMode: "plan",
      references: [reference],
      custom: {
        agentNativeRecoveryAction: "retry",
        agentNativeRecoveryOfRunId: "run-1",
      },
    });
    expect(request.options).toMatchObject({
      model: "model-original",
      mode: "plan",
      reasoningEffort: "high",
    });
  });

  it("does not offer attachment-free retry for errors without attachments", async () => {
    chatMocks.failureError = {
      code: "invalid_attachment",
      message: "The provider rejected an attachment.",
    };
    await mount(baseProps());

    expect(chatMocks.failureProps.onRetryWithoutAttachment).toBeUndefined();
  });

  it("disables retry when a resized image has no durable vision reference", async () => {
    chatMocks.thread.messages = [
      {
        id: "user-retry-image",
        role: "user",
        parts: [
          { type: "text", text: "Use this reference" },
          {
            type: "file",
            name: "reference.png",
            mediaType: "image/png",
            url: "https://files.example.test/reference.png",
          },
        ],
        metadata: {
          custom: { agentNativeRetryAttachmentsUnavailable: true },
        },
      },
    ];
    await mount(baseProps());

    expect(chatMocks.failureProps.retryHasUnavailableAttachment).toBe(true);
  });

  it("keeps saved file IDs when retrying while the provider is unavailable", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      state: "unavailable",
    };
    chatMocks.fileUploadStatus = {
      data: { configured: false },
      isError: false,
      isLoading: false,
      refetch: vi.fn(),
    };
    chatMocks.thread.messages = [
      {
        id: "user-retry",
        role: "user",
        parts: [
          { type: "text", text: "Retry the export" },
          {
            type: "file",
            name: "source.csv",
            mediaType: "text/csv",
            fileId: "file-1",
          },
        ],
      },
    ];
    await mount(baseProps({}));

    await act(async () => {
      chatMocks.failureProps.onRetry();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(chatMocks.thread.messages[0]?.parts).toContainEqual({
      type: "file",
      name: "source.csv",
      mediaType: "text/csv",
      fileId: "file-1",
    });
    expect(
      [...chatMocks.appState.keys()].some((key) =>
        key.startsWith("agentkit-deferred-provider-submissions:"),
      ),
    ).toBe(false);
    expect(chatMocks.control.uploadFiles).not.toHaveBeenCalled();
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("shows the optimistic queue entry while AI setup is pending and rolls it back on refusal", async () => {
    const setup = Promise.withResolvers<void>();
    chatMocks.control.queueMessage.mockImplementation(async (input: any) => {
      const optimistic = {
        id: "queued-pending-setup",
        threadId: chatMocks.threadId,
        text: input.text,
        createdAt: "2026-10-09T00:00:00.000Z",
      };
      chatMocks.thread = {
        ...chatMocks.thread,
        queuedMessages: [...chatMocks.thread.queuedMessages, optimistic],
      };
      try {
        await setup.promise;
        return optimistic;
      } catch (error) {
        chatMocks.thread = {
          ...chatMocks.thread,
          queuedMessages: chatMocks.thread.queuedMessages.filter(
            (message: any) => message.id !== optimistic.id,
          ),
        };
        throw error;
      }
    });
    const ref = createRef<AssistantChatHandle>();
    await mount(baseProps(), ref);

    let submission:
      | Promise<Awaited<ReturnType<AssistantChatHandle["queueMessage"]>>>
      | undefined;
    await act(async () => {
      submission = ref.current?.queueMessage("Send this after setup");
      await Promise.resolve();
    });
    expect(chatMocks.control.queueMessage).toHaveBeenCalledOnce();
    expect(chatMocks.thread.queuedMessages).toEqual([
      expect.objectContaining({
        text: "Send this after setup",
        id: "queued-pending-setup",
      }),
    ]);

    setup.reject(
      Object.assign(new Error("AI setup is required before sending."), {
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        state: "missing",
      }),
    );
    let result:
      | Awaited<ReturnType<AssistantChatHandle["queueMessage"]>>
      | undefined;
    await act(async () => {
      result = await submission;
    });

    expect(result).toEqual({
      status: "rejected",
      reason: "engine-not-configured",
    });
    expect(chatMocks.thread.queuedMessages).toEqual([]);
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("marks a saved file without a replay reference as unavailable", async () => {
    chatMocks.thread.messages = [
      {
        id: "user-retry",
        role: "user",
        parts: [
          { type: "text", text: "Retry the export" },
          { type: "file", name: "source.csv", mediaType: "text/csv" },
        ],
      },
    ];
    await mount(baseProps());

    expect(chatMocks.failureProps.retryHasUnavailableAttachment).toBe(true);
  });

  it("shows a localized Stop tooltip and bounces the blocked setup card", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    chatMocks.thread.activeRunIds = ["run-1"];
    const blockedEvents: CustomEvent[] = [];
    const onBlocked = (event: Event) =>
      blockedEvents.push(event as CustomEvent);
    window.addEventListener("agent-chat:missing-api-key", onBlocked);
    await mount(baseProps({}));

    expect(
      container
        .querySelector(".agentkit-host-composer")
        ?.classList.contains("agent-composer-area--attached-above"),
    ).toBe(true);
    expect(chatMocks.setupCardProps.onRetry).toBeUndefined();
    const stopButton = chatMocks.composerProps.stopButton as React.ReactElement;
    expect(stopButton.props).toMatchObject({
      "aria-label": "agentChat.composer.stopResponse",
    });
    expect(chatMocks.setupCardProps.bouncePulse).toBe(0);

    await act(async () => chatMocks.composerProps.onSetupCardClick());

    expect(chatMocks.setupCardProps.bouncePulse).toBeGreaterThan(0);
    expect(blockedEvents).toHaveLength(1);
    window.removeEventListener("agent-chat:missing-api-key", onBlocked);
  });

  it("masks a connection failure message without masking recovery controls", async () => {
    chatMocks.connectionError = {
      code: "runtime_error",
      message: "Example Person's example document is locked.",
      retryable: true,
    };
    await mount(baseProps());
    const message = Array.from(container.querySelectorAll("span")).find(
      (element) =>
        element.textContent === `Error: ${chatMocks.connectionError.message}`,
    );
    expect(message?.hasAttribute("data-an-mask")).toBe(true);
    expect(
      message?.closest('[role="alert"]')?.hasAttribute("data-an-mask"),
    ).toBe(false);
    expect(
      message
        ?.closest('[role="alert"]')
        ?.querySelector("button")
        ?.closest("[data-an-mask]"),
    ).toBeNull();
  });

  it("shows one standard inline setup card without raw provider error text", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    chatMocks.failureError = {
      code: "missing_credentials",
      message:
        "No LLM provider is connected. Open Settings > Agent > AI providers.",
    };

    await mount(baseProps({ showMissingApiKeySetup: false }));

    expect(
      container.querySelectorAll('[data-testid="builder-setup-card"]'),
    ).toHaveLength(1);
    expect(
      chatMocks.setupCardPropsHistory.some(
        (props: any) => props.attached !== true && props.layout === "default",
      ),
    ).toBe(true);
    expect(container.textContent).not.toContain("No LLM provider is connected");
    expect(container.textContent).not.toContain("Open Settings > Agent");
  });

  it("puts earlier timeouts in one disclosure with the latest recovery visible", async () => {
    const error = {
      code: "run_timeout",
      message:
        "The run reached its time limit before completion was confirmed.",
      retryable: true,
    };
    chatMocks.failureError = error;
    chatMocks.failureCopies = 2;
    chatMocks.failureRunIds = ["run-1", "run-2"];
    chatMocks.thread.runs = {
      "run-1": {
        id: "run-1",
        status: "failed",
        startedAt: "2026-10-01T00:00:00.000Z",
        error,
      },
      "run-2": {
        id: "run-2",
        status: "failed",
        startedAt: "2026-10-01T00:01:00.000Z",
        error,
      },
    };

    await mount(baseProps());

    expect(
      container.querySelectorAll('[data-testid="run-error-recovery-card"]'),
    ).toHaveLength(1);
    const history = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "agentChat.recovery.timeoutHistory",
    );
    expect(history?.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector('[data-run-id="run-1"]')).toBeNull();
    await act(async () => history?.click());
    expect(history?.getAttribute("aria-expanded")).toBe("true");
    expect(
      container.querySelectorAll('[data-testid="run-error-recovery-card"]'),
    ).toHaveLength(2);
    expect(
      container
        .querySelector('[data-run-id="run-1"]')
        ?.getAttribute("data-compact"),
    ).toBe("true");
    expect(
      container
        .querySelector('[data-run-id="run-2"]')
        ?.getAttribute("data-compact"),
    ).toBe("false");
  });

  it.each(["completed run", "new prompt"])(
    "keeps separate timeout notices across a %s",
    async (boundary) => {
      const error = {
        code: "run_timeout",
        message: "Timeout",
        retryable: true,
      };
      chatMocks.failureError = error;
      chatMocks.failureCopies = 2;
      chatMocks.failureRunIds = ["run-1", "run-2"];
      chatMocks.thread.runs = {
        "run-1": {
          id: "run-1",
          status: "failed",
          startedAt: "2026-10-01T00:00:00.000Z",
          error,
        },
        "run-2": {
          id: "run-2",
          status: "failed",
          startedAt: "2026-10-01T00:02:00.000Z",
          error,
        },
        ...(boundary === "completed run"
          ? {
              "run-middle": {
                id: "run-middle",
                status: "completed",
                startedAt: "2026-10-01T00:01:00.000Z",
              },
            }
          : {}),
      };
      if (boundary === "new prompt") {
        chatMocks.thread.messages = [
          {
            id: "prompt-1",
            role: "user",
            createdAt: "2026-10-01T00:00:00.000Z",
            parts: [{ type: "text", text: "First request" }],
          },
          {
            id: "prompt-2",
            role: "user",
            createdAt: "2026-10-01T00:01:00.000Z",
            parts: [{ type: "text", text: "A separate request" }],
          },
        ];
      }

      await mount(baseProps());

      expect(container.textContent).not.toContain(
        "agentChat.recovery.timeoutHistory",
      );
      expect(
        container
          .querySelector('[data-run-id="run-1"]')
          ?.getAttribute("data-compact"),
      ).toBe("true");
      expect(
        container
          .querySelector('[data-run-id="run-2"]')
          ?.getAttribute("data-compact"),
      ).toBe("false");
    },
  );

  it("shows one credit-limit recovery card for the latest failed run", async () => {
    chatMocks.failureError = {
      code: "credits-limit-daily",
      message: "You've reached your AI credits limit.",
    };
    chatMocks.failureCopies = 2;
    chatMocks.failureRunIds = ["run-1", "run-2"];
    chatMocks.thread.runs = {
      "run-1": {
        id: "run-1",
        status: "failed",
        startedAt: "2026-10-01T00:00:00.000Z",
        error: { code: "credits-limit-daily", message: "limit reached" },
      },
      "run-2": {
        id: "run-2",
        status: "failed",
        startedAt: "2026-10-01T00:01:00.000Z",
        error: { code: "credits-limit-daily", message: "limit reached" },
      },
    };

    await mount(baseProps());

    expect(
      container.querySelectorAll('[data-testid="run-error-recovery-card"]'),
    ).toHaveLength(1);
    expect(chatMocks.failureProps.info.errorCode).toBe("credits-limit-daily");
  });

  it("passes the unverified session email to run recovery", async () => {
    chatMocks.session = {
      ...chatMocks.session,
      email: "person@example.test",
      emailVerified: false,
    };
    chatMocks.failureError = {
      code: "email_verification_required",
      message: "Verify your email before continuing.",
    };

    await mount(baseProps());

    expect(chatMocks.failureProps.verificationEmail).toBe(
      "person@example.test",
    );
  });

  it("uses identity bootstrap as the verification callback when SSO is enabled", async () => {
    window.history.replaceState(
      null,
      "",
      "/design/thread?private=value#section",
    );
    chatMocks.session = {
      ...chatMocks.session,
      email: "person@example.test",
      emailVerified: false,
      identitySsoEnabled: true,
    };
    chatMocks.failureError = {
      code: "email_verification_required",
      message: "Verify your email before continuing.",
    };

    await mount(baseProps());

    expect(chatMocks.failureProps.verificationCallbackURL).toBe(
      "/_agent-native/identity/bootstrap?return=%2Fdesign%2Fthread",
    );
  });

  it("keeps the Dispatch chat thread as the verification callback", async () => {
    window.history.replaceState(null, "", "/dispatch/chat/thread-1");
    chatMocks.session = {
      ...chatMocks.session,
      email: "person@example.test",
      emailVerified: false,
    };
    chatMocks.failureError = {
      code: "email_verification_required",
      message: "Verify your email before continuing.",
    };

    await mount(baseProps());

    expect(chatMocks.failureProps.verificationCallbackURL).toBe(
      "/dispatch/chat/thread-1",
    );
  });

  it("preserves the Dispatch chat route through identity bootstrap", async () => {
    window.history.replaceState(null, "", "/dispatch/chat/thread-1");
    chatMocks.session = {
      ...chatMocks.session,
      email: "person@example.test",
      emailVerified: false,
      identitySsoEnabled: true,
    };
    chatMocks.failureError = {
      code: "email_verification_required",
      message: "Verify your email before continuing.",
    };

    await mount(baseProps());

    expect(chatMocks.failureProps.verificationCallbackURL).toBe(
      "/_agent-native/identity/bootstrap?return=%2Fdispatch%2Fchat%2Fthread-1",
    );
  });

  it("deduplicates credit-limit cards when failed runs share a timestamp", async () => {
    chatMocks.failureError = {
      code: "credits-limit-daily",
      message: "You've reached your AI credits limit.",
    };
    chatMocks.failureCopies = 2;
    chatMocks.failureRunIds = ["run-1", "run-2"];
    chatMocks.thread.runs = {
      "run-1": {
        id: "run-1",
        status: "failed",
        startedAt: "2026-10-01T00:00:00.000Z",
        error: { code: "credits-limit-daily", message: "limit reached" },
      },
      "run-2": {
        id: "run-2",
        status: "failed",
        startedAt: "2026-10-01T00:00:00.000Z",
        error: { code: "credits-limit-daily", message: "limit reached" },
      },
    };

    await mount(baseProps());

    expect(
      container.querySelectorAll('[data-testid="run-error-recovery-card"]'),
    ).toHaveLength(1);
  });

  it("answers a refused prompt in the thread when the host hides the composer setup card", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    chatMocks.failureError = {
      code: "AGENT_CHAT_AI_SETUP_REQUIRED",
      message: "Use Builder.io or a provider API key before chatting.",
    };

    await mount(
      baseProps({
        showMissingApiKeySetup: false,
      }),
    );

    expect(
      container.querySelectorAll('[data-testid="builder-setup-card"]'),
    ).toHaveLength(1);
    expect(chatMocks.setupCardProps.onRetry).toEqual(expect.any(Function));
  });

  it("sends a prompt refused for missing AI setup again, once, after setup becomes ready", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    chatMocks.failureError = {
      code: "missing_credentials",
      message: "No LLM provider is connected.",
    };
    chatMocks.thread.messages = [
      {
        id: "user-refused",
        role: "user",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Create a pitch deck" }],
      },
    ];
    chatMocks.thread.runs = {
      "run-1": {
        id: "run-1",
        status: "failed",
        startedAt: "2026-10-01T00:00:00.000Z",
      },
    };
    const props = baseProps({});
    await mount(props);
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();

    chatMocks.readiness = {
      canChat: true,
      missing: false,
      state: "configured",
    };
    await act(async () => root.render(<AgentKitAssistantChat {...props} />));
    await flush();
    await act(async () => root.render(<AgentKitAssistantChat {...props} />));
    await flush();

    expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
    expect(request.text).toBe("Create a pitch deck");
    expect(request.metadata).toMatchObject({
      hideUserMessage: true,
      custom: {
        agentNativeRecoveryAction: "retry",
        agentNativeRecoveryOfRunId: "run-1",
      },
    });
  });

  it("keeps a host-owned setup route open until the server confirms setup is missing", async () => {
    chatMocks.readiness = { canChat: false, missing: false, state: "unknown" };
    const props = baseProps({ setupCardOwner: "host" });
    await mount(props);
    await act(async () =>
      chatMocks.composerProps.onModelConnectionRequiredChange(true),
    );
    await flush();

    expect(chatMocks.composerProps.setupCardVisible).toBe(false);

    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    await act(async () => root.render(<AgentKitAssistantChat {...props} />));
    await flush();

    expect(chatMocks.composerProps.setupCardVisible).toBe(true);
  });

  it("keeps a labelled, retryable setup card when readiness is unreadable after a confirmed missing answer", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: true,
      state: "unavailable",
    };
    await mount(baseProps({}));

    expect(chatMocks.setupCardProps).toMatchObject({
      attached: true,
      statusUnavailable: true,
      onRetry: expect.any(Function),
    });
    expect(chatMocks.providerGateProps).toBeNull();
    expect(chatMocks.composerProps.setupCardVisible).toBe(true);

    const dispatchEvent = vi.spyOn(window, "dispatchEvent");
    await act(async () => chatMocks.setupCardProps.onRetry());
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-engine:configured-changed" }),
    );
    dispatchEvent.mockRestore();

    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: false,
      state: "unavailable",
    };
    await unmount();
    chatMocks.setupCardProps = null;
    chatMocks.hostChat = "desktop";
    await mount(baseProps({}));

    expect(chatMocks.setupCardProps).toBeNull();
    expect(chatMocks.composerProps.setupCardVisible).toBe(false);
    expect(chatMocks.providerGateProps).toMatchObject({
      providerStatus: "unavailable",
    });
  });

  it("labels the setup card unavailable when the composer already reported setup required", async () => {
    chatMocks.guidedQuestions = [{ id: "question-1", question: "Title?" }];
    chatMocks.readiness = { canChat: false, missing: false, state: "unknown" };
    const props = baseProps({});
    await mount(props);
    await act(async () =>
      chatMocks.composerProps.onModelConnectionRequiredChange(true),
    );
    await flush();
    expect(chatMocks.setupCardProps).toMatchObject({ attached: true });
    expect(chatMocks.setupCardProps.statusUnavailable).toBeUndefined();

    chatMocks.providerGateProps = null;
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: false,
      state: "unavailable",
    };
    await act(async () => root.render(<AgentKitAssistantChat {...props} />));
    await flush();

    expect(chatMocks.setupCardProps).toMatchObject({
      attached: true,
      statusUnavailable: true,
      onRetry: expect.any(Function),
    });
    expect(chatMocks.providerGateProps).toBeNull();
    expect(chatMocks.guidedFlowProps).toMatchObject({
      providerStatus: "unavailable",
    });

    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };
    await act(async () => root.render(<AgentKitAssistantChat {...props} />));
    await flush();
    expect(chatMocks.setupCardProps.statusUnavailable).toBeUndefined();
  });

  it("uses one setup card for unavailable readiness and retries both status sources", async () => {
    const onRetryModelList = vi.fn();
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: true,
      state: "unavailable",
    };
    await mount(baseProps({ modelListError: true, onRetryModelList }));

    expect(chatMocks.setupCardProps).toMatchObject({
      statusUnavailable: true,
      onRetry: expect.any(Function),
    });
    expect(chatMocks.providerGateProps).toBeNull();
    expect(
      container.querySelector('[data-testid="provider-status-gate"]'),
    ).toBeNull();

    const dispatchEvent = vi.spyOn(window, "dispatchEvent");
    await act(async () => chatMocks.setupCardProps.onRetry());
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent-engine:configured-changed" }),
    );
    expect(onRetryModelList).toHaveBeenCalledOnce();
    dispatchEvent.mockRestore();
  });

  it("still shows the provider unavailable gate in a host chat when the hint has no card to carry it", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: true,
      state: "unavailable",
    };
    chatMocks.hostChat = "desktop";
    await mount(baseProps({ showMissingApiKeySetup: false }));

    expect(chatMocks.setupCardProps).toBeNull();
    expect(chatMocks.composerProps.setupCardVisible).toBe(false);
    expect(chatMocks.providerGateProps).toMatchObject({
      providerStatus: "unavailable",
      onRetry: expect.any(Function),
    });
  });

  it("leaves the unavailable status to the host-owned card when the hint is set", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: true,
      state: "unavailable",
    };
    await mount(baseProps({ setupCardOwner: "host" }));

    expect(chatMocks.setupCardProps).toBeNull();
    expect(chatMocks.composerProps.setupCardVisible).toBe(true);
    expect(chatMocks.providerGateProps).toBeNull();
  });

  it("does not replay a refused prompt when only the model list guessed setup was missing", async () => {
    chatMocks.readiness = { canChat: false, missing: false, state: "unknown" };
    chatMocks.failureError = {
      code: "missing_credentials",
      message: "No LLM provider is connected.",
    };
    chatMocks.thread.messages = [
      {
        id: "user-refused",
        role: "user",
        parts: [{ type: "text", text: "Old prompt" }],
      },
    ];
    const props = baseProps({});
    await mount(props);
    await act(async () =>
      chatMocks.composerProps.onModelConnectionRequiredChange(true),
    );
    await flush();

    chatMocks.readiness = {
      canChat: true,
      missing: false,
      state: "configured",
    };
    await act(async () => root.render(<AgentKitAssistantChat {...props} />));
    await flush();

    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("keeps Connect AI on the refused-prompt card and sends each retry through the readiness gate", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: false,
      setupHint: false,
      state: "unavailable",
    };
    chatMocks.failureError = {
      code: "missing_credentials",
      message: "No LLM provider is connected.",
    };
    chatMocks.thread.messages = [
      {
        id: "user-refused",
        role: "user",
        parts: [{ type: "text", text: "Refused prompt" }],
      },
    ];
    await mount(baseProps({}));

    expect(chatMocks.setupCardProps).toMatchObject({
      onRetry: expect.any(Function),
      onConnected: expect.any(Function),
    });
    expect(chatMocks.setupCardProps.statusUnavailable).toBeUndefined();
    expect(chatMocks.setupCardProps.retryRepeatable).toBe(true);

    chatMocks.fetchProviderState.mockClear();
    await act(async () => chatMocks.setupCardProps.onRetry());
    await flush();
    expect(chatMocks.fetchProviderState).toHaveBeenCalledTimes(1);
    await act(async () => chatMocks.setupCardProps.onRetry());
    await flush();
    expect(chatMocks.fetchProviderState).toHaveBeenCalledTimes(2);
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it("does not replay a refused prompt when the thread reopens already connected", async () => {
    chatMocks.readiness = { canChat: false, missing: false, state: "unknown" };
    chatMocks.failureError = {
      code: "missing_credentials",
      message: "No LLM provider is connected.",
    };
    chatMocks.thread.messages = [
      {
        id: "user-refused",
        role: "user",
        parts: [{ type: "text", text: "Old prompt" }],
      },
    ];
    const props = baseProps({});
    await mount(props);

    chatMocks.readiness = {
      canChat: true,
      missing: false,
      state: "configured",
    };
    await act(async () => root.render(<AgentKitAssistantChat {...props} />));
    await flush();

    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    expect(chatMocks.setupCardProps.onRetry).toEqual(expect.any(Function));
  });

  const failedThenLaterRun = {
    "run-1": {
      id: "run-1",
      status: "failed",
      startedAt: "2026-10-01T00:00:00.000Z",
    },
    "run-2": {
      id: "run-2",
      status: "completed",
      startedAt: "2026-10-01T00:01:00.000Z",
    },
  };

  const leaseSource = {
    id: "lease-source",
    role: "user",
    parts: [{ type: "text", text: "Continue this turn" }],
    metadata: { custom: { submittedRunId: "run-1" } },
  };

  it.each(["live", "reloaded"])(
    "offers only a user-started successor for a %s lease loss",
    async (source) => {
      chatMocks.control.canContinueRun = true;
      chatMocks.failureError = {
        code: "aborted_execution_lease_lost",
        message:
          source === "live"
            ? "The server lost track of the run."
            : "Run interrupted.",
        retryable: false,
      };
      chatMocks.thread.runs = { "run-1": failedThenLaterRun["run-1"] };
      chatMocks.thread.messages = [leaseSource];
      await mount(baseProps());
      expect(chatMocks.failureProps.info).toMatchObject({
        message: "agentChat.recovery.leaseLost",
        recoverable: false,
      });
      expect(chatMocks.failureProps.onContinue).toBeUndefined();
      expect(chatMocks.control.continueRun).not.toHaveBeenCalled();
      await act(async () => {
        chatMocks.failureProps.onStartSuccessor();
      });
      expect(chatMocks.control.continueRun).toHaveBeenCalledTimes(1);
      expect(chatMocks.control.continueRun).toHaveBeenCalledWith("run-1");
      expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    },
  );

  it.each([
    "unsupported",
    "superseded",
    "running",
    "missing attachment",
    "metadata-only image",
    "unknown source",
    "tied earlier id",
    "tied later id",
  ])("does not offer a lease loss successor when %s", async (reason) => {
    chatMocks.control.canContinueRun = reason !== "unsupported";
    chatMocks.failureError = {
      code: "aborted_execution_lease_lost",
      message: "Run interrupted.",
      retryable: false,
    };
    chatMocks.thread.runs =
      reason === "superseded"
        ? failedThenLaterRun
        : {
            "run-1": {
              ...failedThenLaterRun["run-1"],
              status: reason === "running" ? "running" : "failed",
            },
          };
    if (reason.startsWith("tied")) {
      const id = reason === "tied earlier id" ? "run-0" : "run-2";
      chatMocks.thread.runs = {
        ...chatMocks.thread.runs,
        [id]: {
          ...failedThenLaterRun["run-2"],
          id,
          startedAt: failedThenLaterRun["run-1"].startedAt,
        },
      };
    }
    chatMocks.thread.messages =
      reason === "unknown source" ? [] : [leaseSource];
    if (reason === "metadata-only image")
      chatMocks.thread.messages = [
        {
          ...leaseSource,
          metadata: {
            custom: {
              submittedRunId: "run-1",
              agentNativeRetryRequestAttachments: [
                {
                  type: "image",
                  name: "reference.png",
                  url: "https://files.example.test/reference.png",
                },
              ],
            },
          },
        },
      ];
    if (reason === "missing attachment")
      chatMocks.thread.messages = [
        {
          id: "attachment",
          metadata: { custom: { submittedRunId: "run-1" } },
          role: "user",
          parts: [{ type: "file", name: "lost.png", mediaType: "image/png" }],
        },
      ];
    await mount(baseProps());
    expect(chatMocks.failureProps.leaseAttachmentUnavailable).toBe(
      reason === "missing attachment" || reason === "metadata-only image",
    );
    expect(chatMocks.failureProps.onStartSuccessor).toBeUndefined();
    expect(chatMocks.failureProps.onContinue).toBeUndefined();
    expect(chatMocks.control.continueRun).not.toHaveBeenCalled();
    expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    "uses only the lease-linked message for file guidance when its file is unavailable (%s)",
    async (missingOriginal) => {
      chatMocks.control.canContinueRun = true;
      chatMocks.failureError = {
        code: "aborted_execution_lease_lost",
        message: "Run interrupted.",
        retryable: false,
      };
      chatMocks.thread.runs = { "run-1": failedThenLaterRun["run-1"] };
      chatMocks.thread.messages = [
        {
          ...leaseSource,
          metadata: {
            custom: {
              submittedRunId: "run-1",
              agentNativeRetryAttachmentsUnavailable: missingOriginal,
            },
          },
        },
        {
          id: "later-refused",
          role: "user",
          metadata: {
            custom: {
              agentNativeRunNotStarted: true,
              agentNativeRetryAttachmentsUnavailable: !missingOriginal,
            },
          },
          parts: [{ type: "text", text: "Unrelated prompt" }],
        },
      ];

      await mount(baseProps());
      expect(chatMocks.failureProps.leaseAttachmentUnavailable).toBe(
        missingOriginal,
      );
      expect(typeof chatMocks.failureProps.onStartSuccessor).toBe(
        missingOriginal ? "undefined" : "function",
      );
      expect(chatMocks.control.continueRun).not.toHaveBeenCalled();
      expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
    },
  );

  it("keeps an ordinary failure with Retry when a different run is retried", async () => {
    chatMocks.failureError = { code: "test-error", message: "Run failed" };
    chatMocks.thread.runs = failedThenLaterRun;
    chatMocks.thread.messages = [
      {
        id: "user-retry",
        role: "user",
        parts: [{ type: "text", text: "Later prompt" }],
        metadata: { custom: { agentNativeRecoveryOfRunId: "run-2" } },
      },
    ];

    await mount(baseProps());

    expect(chatMocks.failureProps.onRetry).toEqual(expect.any(Function));
  });

  it("hides an ordinary failure once a persisted retry answers its run", async () => {
    chatMocks.failureError = { code: "test-error", message: "Run failed" };
    chatMocks.thread.runs = failedThenLaterRun;
    chatMocks.thread.messages = [
      {
        id: "user-retry",
        role: "user",
        parts: [{ type: "text", text: "Original prompt" }],
        metadata: { custom: { agentNativeRecoveryOfRunId: "run-1" } },
      },
    ];

    await mount(baseProps());

    expect(chatMocks.failureProps).toBeNull();
  });

  it("hides an AI-setup refusal once a later run supersedes it", async () => {
    chatMocks.failureError = {
      code: "missing_credentials",
      message: "No LLM provider is connected.",
    };
    chatMocks.thread.runs = failedThenLaterRun;

    await mount(baseProps());

    expect(
      container.querySelectorAll('[data-testid="builder-setup-card"]'),
    ).toHaveLength(0);
  });

  describe("prompt refused for missing AI setup", () => {
    const reference = { id: "reference-1", type: "document" };
    const refusedMessage = {
      id: "user-refused",
      role: "user",
      status: "error",
      createdAt: new Date().toISOString(),
      parts: [
        { type: "text", text: "Create a pitch deck" },
        {
          type: "file",
          name: "brief.pdf",
          mediaType: "application/pdf",
          url: "https://files.example.test/brief.pdf",
        },
      ],
      metadata: {
        model: "model-original",
        engine: "engine-original",
        effort: "high",
        requestMode: "plan",
        references: [reference],
      },
    };

    async function connectAi(props: AgentKitAssistantChatProps) {
      chatMocks.readiness = {
        canChat: true,
        missing: false,
        state: "configured",
      };
      await act(async () => root.render(<AgentKitAssistantChat {...props} />));
      await flush();
      await act(async () => root.render(<AgentKitAssistantChat {...props} />));
      await flush();
    }

    function refuse(error: { code: string; message: string }) {
      chatMocks.readiness = {
        canChat: false,
        missing: true,
        setupHint: true,
        state: "missing",
      };
      chatMocks.thread.messages = [refusedMessage];
      chatMocks.thread.runs = {
        "run-1": {
          id: "run-1",
          status: "failed",
          startedAt: "2026-10-01T00:00:00.000Z",
        },
      };
      return error;
    }

    it("sends once when two cards show the same refusal", async () => {
      chatMocks.failureError = refuse({
        code: "missing_credentials",
        message: "No LLM provider is connected.",
      });
      chatMocks.failureCopies = 2;
      const props = baseProps({});
      await mount(props);

      await connectAi(props);

      expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
    });

    it("does not send again when a persisted retry already answers the run", async () => {
      chatMocks.failureError = refuse({
        code: "missing_credentials",
        message: "No LLM provider is connected.",
      });
      chatMocks.thread.messages = [
        refusedMessage,
        {
          id: "user-retry",
          role: "user",
          parts: [{ type: "text", text: "Create a pitch deck" }],
          metadata: {
            hideUserMessage: true,
            custom: { agentNativeRecoveryOfRunId: "run-1" },
          },
        },
      ];
      const props = baseProps({});
      await mount(props);

      await connectAi(props);

      expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
      expect(
        container.querySelectorAll('[data-testid="builder-setup-card"]'),
      ).toHaveLength(0);
    });

    it("keeps references, model, effort and mode when the refusal arrives as a connection error", async () => {
      chatMocks.connectionError = refuse({
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        message: "Use Builder.io or a provider API key before chatting.",
      });
      chatMocks.failureCopies = 0;
      const props = baseProps({});
      await mount(props);

      await connectAi(props);

      expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
      const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
      expect(request.text).toBe("Create a pitch deck");
      expect(request.attachments).toEqual([
        {
          type: "file",
          name: "brief.pdf",
          mediaType: "application/pdf",
          url: "https://files.example.test/brief.pdf",
        },
      ]);
      expect(request.metadata).toMatchObject({
        hideUserMessage: true,
        model: "model-original",
        engine: "engine-original",
        effort: "high",
        requestMode: "plan",
        references: [reference],
        custom: {
          agentNativeRecoveryAction: "retry",
          agentNativeRecoveryOfRunId: "user-refused",
        },
      });
    });

    // What the server persists for a turn it refused, after a reload: no client
    // error status, but the refusal marker, the run id and the retry context.
    const reloadedRefusal = {
      ...refusedMessage,
      id: "server-user-turn-1",
      status: undefined,
      metadata: {
        ...refusedMessage.metadata,
        custom: {
          submittedRunId: "turn-1",
          submittedTurnId: "turn-1",
          agentNativeRunNotStarted: true,
        },
      },
    };

    it("finds the refused prompt after a reload and resends it with its context, once per run", async () => {
      chatMocks.connectionError = refuse({
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        message: "Use Builder.io or a provider API key before chatting.",
      });
      chatMocks.failureCopies = 0;
      chatMocks.thread.messages = [reloadedRefusal];
      const props = baseProps({});
      await mount(props);

      await connectAi(props);

      expect(chatMocks.control.sendMessage).toHaveBeenCalledOnce();
      const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
      expect(request.text).toBe("Create a pitch deck");
      expect(request.metadata).toMatchObject({
        model: "model-original",
        engine: "engine-original",
        effort: "high",
        requestMode: "plan",
        references: [reference],
        custom: {
          agentNativeRecoveryOfRunId: "turn-1",
          agentNativeResumeAfterSetup: true,
        },
      });
    });

    it("resends a refused run's own prompt, not the thread's last one, and tags it as the resume", async () => {
      chatMocks.failureError = refuse({
        code: "missing_credentials",
        message: "No LLM provider is connected.",
      });
      chatMocks.thread.messages = [
        {
          ...reloadedRefusal,
          custom: undefined,
          metadata: {
            ...reloadedRefusal.metadata,
            custom: {
              ...reloadedRefusal.metadata.custom,
              submittedRunId: "run-1",
            },
          },
        },
        {
          id: "user-later",
          role: "user",
          parts: [{ type: "text", text: "A later prompt" }],
        },
      ];
      chatMocks.thread.runs = {
        "run-1": {
          id: "run-1",
          status: "failed",
          startedAt: "2026-10-01T00:00:00.000Z",
        },
      };
      const props = baseProps({});
      await mount(props);

      await connectAi(props);

      const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
      expect(request.text).toBe("Create a pitch deck");
      expect(request.metadata.custom).toMatchObject({
        agentNativeRecoveryOfRunId: "run-1",
        agentNativeResumeAfterSetup: true,
      });
    });

    it("does not tag a manual Retry as the after-setup resume", async () => {
      chatMocks.failureError = { code: "test-error", message: "Run failed" };
      chatMocks.thread.messages = [refusedMessage];
      await mount(baseProps());

      await act(async () => {
        chatMocks.failureProps.onRetry();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      const request = chatMocks.control.sendMessage.mock.calls[0]?.[0];
      expect(request.metadata.custom).toMatchObject({
        agentNativeRecoveryAction: "retry",
      });
      expect(request.metadata.custom).not.toHaveProperty(
        "agentNativeResumeAfterSetup",
      );
    });

    it("does not resend an attachment that has nothing to upload", async () => {
      chatMocks.connectionError = refuse({
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        message: "Use Builder.io or a provider API key before chatting.",
      });
      chatMocks.failureCopies = 0;
      chatMocks.thread.messages = [
        {
          ...refusedMessage,
          parts: [
            { type: "text", text: "Create a pitch deck" },
            { type: "file", name: "brief.pdf", mediaType: "application/pdf" },
          ],
        },
      ];
      const props = baseProps({});
      await mount(props);

      await connectAi(props);

      expect(chatMocks.control.sendMessage).not.toHaveBeenCalled();
      expect(chatMocks.setupCardProps.onRetry).toBeUndefined();
    });
  });

  it("lets a host suppress its duplicate missing-provider setup card", async () => {
    chatMocks.readiness = {
      canChat: false,
      missing: true,
      setupHint: true,
      state: "missing",
    };

    await mount(
      baseProps({
        showMissingApiKeySetup: false,
      }),
    );

    expect(
      container.querySelectorAll('[data-testid="builder-setup-card"]'),
    ).toHaveLength(0);
  });

  it("dispatches custom-transport running changes to the chat host", async () => {
    const runningEvents: CustomEvent[] = [];
    const onRunning = (event: Event) =>
      runningEvents.push(event as CustomEvent);
    const createTransport = () => chatMocks.transport;
    window.addEventListener("agentNative.chatRunning", onRunning);
    await mount(baseProps({ createTransport, tabId: "custom-tab" }));
    chatMocks.thread.activeRunIds = ["custom-run"];

    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({ createTransport, tabId: "custom-tab" })}
        />,
      );
    });

    expect(
      runningEvents.some(
        (event) =>
          event.detail.isRunning === true &&
          event.detail.threadId === "thread-1" &&
          event.detail.tabId === "custom-tab" &&
          event.detail.runId === "custom-run",
      ),
    ).toBe(true);
    window.removeEventListener("agentNative.chatRunning", onRunning);
  });

  it("persists changed custom-transport snapshots through the protocol save", async () => {
    const createTransport = () => chatMocks.transport;
    const onSaveThread = vi.fn();
    const message = {
      id: "custom-user-message",
      role: "user",
      status: "complete",
      createdAt: "2026-10-07T12:00:00.000Z",
      parts: [{ type: "text", text: "Save this message" }],
    };
    await mount(baseProps({ createTransport, onSaveThread }));

    chatMocks.thread = {
      ...chatMocks.thread,
      thread: null,
      messages: [message],
    };
    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({ createTransport, onSaveThread })}
        />,
      );
    });
    await flush();

    expect(chatMocks.persistThreadSnapshot).toHaveBeenCalledWith("thread-1", [
      expect.objectContaining({ id: "custom-user-message" }),
    ]);
    expect(onSaveThread).toHaveBeenCalledOnce();
  });

  it("uses the app save when the transport does not support snapshots", async () => {
    const createTransport = () => chatMocks.transport;
    chatMocks.snapshotPersistenceUnavailable = true;
    const onSaveThread = vi.fn().mockResolvedValue(true);
    const onThreadSnapshotPersisted = vi.fn();
    await mount(
      baseProps({ createTransport, onSaveThread, onThreadSnapshotPersisted }),
    );

    chatMocks.thread = {
      ...chatMocks.thread,
      thread: null,
      messages: [
        {
          id: "host-saved-message",
          role: "user",
          status: "complete",
          createdAt: "2026-10-07T12:00:00.000Z",
          parts: [{ type: "text", text: "Save through the host" }],
        },
      ],
    };
    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({
            createTransport,
            onSaveThread,
            onThreadSnapshotPersisted,
          })}
        />,
      );
    });
    await flush();

    expect(onSaveThread).toHaveBeenCalledOnce();
    expect(onSaveThread).toHaveBeenCalledWith(
      "thread-1",
      expect.objectContaining({ threadData: expect.any(String) }),
      expect.anything(),
      "host-fallback",
    );
    expect(onThreadSnapshotPersisted).toHaveBeenCalledOnce();
  });

  it("does not fire onThreadSnapshotPersisted when a snapshot save resolves after unmount", async () => {
    const createTransport = () => chatMocks.transport;
    chatMocks.snapshotPersistenceUnavailable = true;
    let resolveSave: ((saved: boolean) => void) | undefined;
    const onSaveThread = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveSave = resolve;
        }),
    );
    const onThreadSnapshotPersisted = vi.fn();
    await mount(
      baseProps({ createTransport, onSaveThread, onThreadSnapshotPersisted }),
    );

    chatMocks.thread = {
      ...chatMocks.thread,
      thread: null,
      messages: [
        {
          id: "unmounted-save-message",
          role: "user",
          status: "complete",
          createdAt: "2026-10-07T12:00:00.000Z",
          parts: [{ type: "text", text: "show my apps" }],
        },
      ],
    };
    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({
            createTransport,
            onSaveThread,
            onThreadSnapshotPersisted,
          })}
        />,
      );
    });
    expect(onSaveThread).toHaveBeenCalledOnce();
    expect(resolveSave).toBeTypeOf("function");

    await act(async () => {
      root.unmount();
    });
    await act(async () => {
      resolveSave?.(true);
      await Promise.resolve();
    });
    await flush();

    expect(onThreadSnapshotPersisted).not.toHaveBeenCalled();
  });

  it("uses the host fallback after a legacy controller save resolves", async () => {
    const createTransport = () => chatMocks.transport;
    chatMocks.omitSnapshotPersistenceResult = true;
    chatMocks.snapshotPersistenceUnavailable = true;
    let resolveSave: (() => void) | undefined;
    chatMocks.persistThreadSnapshot.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        }),
    );
    const onSaveThread = vi.fn().mockResolvedValue(true);
    const onThreadSnapshotPersisted = vi.fn();
    await mount(
      baseProps({ createTransport, onSaveThread, onThreadSnapshotPersisted }),
    );

    chatMocks.thread = {
      ...chatMocks.thread,
      messages: [
        {
          id: "legacy-controller-message",
          role: "user",
          status: "complete",
          createdAt: "2026-10-07T12:00:00.000Z",
          parts: [{ type: "text", text: "Save through the old controller" }],
        },
      ],
    };
    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({
            createTransport,
            onSaveThread,
            onThreadSnapshotPersisted,
          })}
        />,
      );
      for (let i = 0; i < 8; i++) await Promise.resolve();
    });

    expect(chatMocks.persistThreadSnapshot).toHaveBeenCalledOnce();
    expect(onSaveThread).not.toHaveBeenCalled();
    expect(onThreadSnapshotPersisted).not.toHaveBeenCalled();

    await act(async () => {
      resolveSave?.();
      for (let i = 0; i < 8; i++) await Promise.resolve();
    });
    expect(onSaveThread).toHaveBeenCalledOnce();
    expect(onSaveThread).toHaveBeenCalledWith(
      "thread-1",
      expect.objectContaining({ threadData: expect.any(String) }),
      expect.anything(),
      "host-fallback",
    );
    expect(onThreadSnapshotPersisted).toHaveBeenCalledOnce();
  });

  it.each(["false", "throw"])(
    "retries a legacy save when the host fallback returns %s",
    async (failureMode) => {
      const createTransport = () => chatMocks.transport;
      chatMocks.omitSnapshotPersistenceResult = true;
      chatMocks.snapshotPersistenceUnavailable = true;
      // A legacy Promise<void> resolves the same way for a save and a deferral.
      chatMocks.persistThreadSnapshot.mockImplementation(async () => undefined);
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const onSaveThread = vi.fn();
      if (failureMode === "false") {
        onSaveThread.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
      } else {
        onSaveThread
          .mockRejectedValueOnce(new Error("Host fallback save failed."))
          .mockResolvedValueOnce(true);
      }
      const onThreadSnapshotPersisted = vi.fn();
      try {
        await mount(
          baseProps({
            createTransport,
            onSaveThread,
            onThreadSnapshotPersisted,
          }),
        );

        vi.useFakeTimers();
        chatMocks.thread = {
          ...chatMocks.thread,
          messages: [
            {
              id: "legacy-controller-deferred-message",
              role: "user",
              status: "complete",
              createdAt: "2026-10-07T12:00:00.000Z",
              parts: [{ type: "text", text: "Retry the deferred save" }],
            },
          ],
        };
        await act(async () => {
          root.render(
            <AgentKitAssistantChat
              {...baseProps({
                createTransport,
                onSaveThread,
                onThreadSnapshotPersisted,
              })}
            />,
          );
          for (let i = 0; i < 8; i++) await Promise.resolve();
        });

        expect(chatMocks.persistThreadSnapshot).toHaveBeenCalledOnce();
        expect(onSaveThread).toHaveBeenCalledOnce();
        expect(onThreadSnapshotPersisted).not.toHaveBeenCalled();

        await act(async () => {
          await vi.advanceTimersByTimeAsync(1_000);
        });

        expect(chatMocks.persistThreadSnapshot).toHaveBeenCalledTimes(2);
        expect(onSaveThread).toHaveBeenCalledTimes(2);
        expect(onSaveThread).toHaveBeenCalledWith(
          "thread-1",
          expect.objectContaining({ threadData: expect.any(String) }),
          expect.anything(),
          "host-fallback",
        );
        expect(onThreadSnapshotPersisted).toHaveBeenCalledOnce();
      } finally {
        await act(async () => root.render(null));
        vi.useRealTimers();
        consoleError.mockRestore();
      }
    },
  );

  it("does not confirm legacy controller snapshots when the save rejects", async () => {
    const createTransport = () => chatMocks.transport;
    chatMocks.omitSnapshotPersistenceResult = true;
    chatMocks.persistThreadSnapshot.mockRejectedValueOnce(
      new Error("The legacy controller did not save."),
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const onSaveThread = vi.fn().mockResolvedValue(true);
    const onThreadSnapshotPersisted = vi.fn();
    try {
      await mount(
        baseProps({ createTransport, onSaveThread, onThreadSnapshotPersisted }),
      );
      chatMocks.thread = {
        ...chatMocks.thread,
        messages: [
          {
            id: "legacy-controller-failed-message",
            role: "user",
            status: "complete",
            createdAt: "2026-10-07T12:00:00.000Z",
            parts: [{ type: "text", text: "This save should fail" }],
          },
        ],
      };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({
              createTransport,
              onSaveThread,
              onThreadSnapshotPersisted,
            })}
          />,
        );
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });

      expect(onSaveThread).not.toHaveBeenCalled();
      expect(onThreadSnapshotPersisted).not.toHaveBeenCalled();
    } finally {
      await act(async () => root.render(null));
      consoleError.mockRestore();
    }
  });

  it("does not report a transcript save when transport persistence fails", async () => {
    const createTransport = () => chatMocks.transport;
    const onSaveThread = vi.fn().mockResolvedValue(true);
    const onThreadSnapshotPersisted = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    chatMocks.persistThreadSnapshot
      .mockRejectedValueOnce(new Error("History storage is unavailable."))
      .mockResolvedValue(undefined);
    await mount(
      baseProps({ createTransport, onSaveThread, onThreadSnapshotPersisted }),
    );

    vi.useFakeTimers();
    try {
      const message = {
        id: "transport-failure-user-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:00:00.000Z",
        parts: [{ type: "text", text: "Retry the transcript" }],
      };
      chatMocks.thread = { ...chatMocks.thread, messages: [message] };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({
              createTransport,
              onSaveThread,
              onThreadSnapshotPersisted,
            })}
          />,
        );
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });

      expect(onSaveThread).not.toHaveBeenCalled();
      expect(onThreadSnapshotPersisted).not.toHaveBeenCalled();
      expect(chatMocks.persistThreadSnapshot).toHaveBeenCalledOnce();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_000);
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });

      expect(onSaveThread).toHaveBeenCalledOnce();
      expect(onThreadSnapshotPersisted).toHaveBeenCalledOnce();
      expect(chatMocks.persistThreadSnapshot).toHaveBeenCalledTimes(2);
    } finally {
      await act(async () => root.render(null));
      vi.useRealTimers();
      consoleError.mockRestore();
    }
  });

  it("retries an unchanged snapshot after the previous save fails", async () => {
    const createTransport = () => chatMocks.transport;
    const onSaveThread = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    await mount(baseProps({ createTransport, onSaveThread }));

    vi.useFakeTimers();
    try {
      const message = {
        id: "retry-user-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:00:00.000Z",
        parts: [{ type: "text", text: "Retry this save" }],
      };
      chatMocks.thread = {
        ...chatMocks.thread,
        activeRunIds: ["retry-run"],
        messages: [message],
      };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({ createTransport, onSaveThread })}
          />,
        );
        await Promise.resolve();
      });

      expect(onSaveThread).toHaveBeenCalledOnce();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect(onSaveThread).toHaveBeenCalledTimes(2);
      expect(onSaveThread.mock.calls[1]?.[1].threadData).toBe(
        onSaveThread.mock.calls[0]?.[1].threadData,
      );
    } finally {
      await act(async () => root.render(null));
      vi.useRealTimers();
    }
  });

  it("keeps older save callbacks that return response objects compatible", async () => {
    const createTransport = () => chatMocks.transport;
    const onSaveThread = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 500 }));
    await mount(baseProps({ createTransport, onSaveThread }));

    const message = {
      id: "legacy-save-user-message",
      role: "user",
      status: "complete",
      createdAt: "2026-10-07T12:00:00.000Z",
      parts: [{ type: "text", text: "Keep the existing callback contract" }],
    };
    chatMocks.thread = {
      ...chatMocks.thread,
      activeRunIds: ["legacy-save-run"],
      messages: [message],
    };
    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({ createTransport, onSaveThread })}
        />,
      );
      await Promise.resolve();
    });
    await flush();

    expect(onSaveThread).toHaveBeenCalledOnce();
  });

  it("serializes snapshot saves so an older completion cannot overwrite a newer one", async () => {
    const createTransport = () => chatMocks.transport;
    let resolveFirstSave: ((saved: boolean) => void) | undefined;
    const firstSave = new Promise<boolean>((resolve) => {
      resolveFirstSave = resolve;
    });
    const onSaveThread = vi
      .fn()
      .mockReturnValueOnce(firstSave)
      .mockResolvedValue(true);
    await mount(baseProps({ createTransport, onSaveThread }));

    const firstMessage = {
      id: "ordered-save-first-message",
      role: "user",
      status: "complete",
      createdAt: "2026-10-07T12:00:00.000Z",
      parts: [{ type: "text", text: "First snapshot" }],
    };
    chatMocks.thread = {
      ...chatMocks.thread,
      activeRunIds: ["ordered-save-run"],
      messages: [firstMessage],
    };
    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({ createTransport, onSaveThread })}
        />,
      );
      await Promise.resolve();
    });
    expect(onSaveThread).toHaveBeenCalledOnce();

    const secondMessage = {
      id: "ordered-save-second-message",
      role: "user",
      status: "complete",
      createdAt: "2026-10-07T12:01:00.000Z",
      parts: [{ type: "text", text: "Newer snapshot" }],
    };
    chatMocks.thread = {
      ...chatMocks.thread,
      messages: [firstMessage, secondMessage],
    };
    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({ createTransport, onSaveThread })}
        />,
      );
      await Promise.resolve();
    });
    expect(onSaveThread).toHaveBeenCalledOnce();

    await act(async () => {
      resolveFirstSave?.(true);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onSaveThread).toHaveBeenCalledTimes(2);
    expect(onSaveThread.mock.calls[1]?.[1].threadData).not.toBe(
      onSaveThread.mock.calls[0]?.[1].threadData,
    );
  });

  it("forwards snapshot cancellation through custom and core persistence", async () => {
    let customSignal: AbortSignal | undefined;
    let coreSignal: AbortSignal | undefined;
    const waitForAbort =
      (capture: (signal: AbortSignal) => void) =>
      (_input: unknown, context?: { signal?: AbortSignal }) =>
        new Promise<void>((_resolve, reject) => {
          const signal = context?.signal;
          if (!signal) throw new Error("Expected a persistence signal.");
          capture(signal);
          signal.addEventListener("abort", () => reject(signal.reason), {
            once: true,
          });
        });
    const customPersist = vi.fn(
      waitForAbort((signal) => {
        customSignal = signal;
      }),
    );
    const corePersist = vi.fn(
      waitForAbort((signal) => {
        coreSignal = signal;
      }),
    );
    chatMocks.transport.persistThreadSnapshot.mockImplementation(corePersist);
    const transport = {
      persistThreadSnapshot: customPersist,
    } as unknown as AgentTransport;
    const createTransport = () => transport;

    await mount(baseProps({ createTransport }));
    const abortController = new AbortController();
    const saving = chatMocks.rootProps.transport.persistThreadSnapshot(
      {
        threadId: "thread-1",
        snapshot: { messages: [] },
      },
      { signal: abortController.signal },
    );
    await vi.waitFor(() => {
      expect(customPersist).toHaveBeenCalledOnce();
      expect(corePersist).toHaveBeenCalledOnce();
    });

    abortController.abort();
    await expect(saving).rejects.toBeDefined();

    expect(customSignal?.aborted).toBe(true);
    expect(coreSignal?.aborted).toBe(true);
  });

  it("bounds queued transport snapshot writes per thread", async () => {
    let resolveFirstWrite: (() => void) | undefined;
    let writeCount = 0;
    chatMocks.transport.persistThreadSnapshot.mockImplementation(() => {
      writeCount += 1;
      if (writeCount === 1) {
        return new Promise<void>((resolve) => {
          resolveFirstWrite = resolve;
        });
      }
      return Promise.resolve();
    });
    await mount(baseProps({ createTransport: () => chatMocks.transport }));

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 404 }));
    const persistThreadSnapshot = chatMocks.rootProps.transport
      .persistThreadSnapshot as (input: unknown) => Promise<void>;
    const writes = Array.from({ length: 8 }, (_, index) =>
      persistThreadSnapshot({
        threadId: "bounded-snapshot-queue-thread",
        snapshot: {
          messages: [
            {
              id: `bounded-snapshot-message-${index}`,
              role: "user",
              status: "complete",
              parts: [],
            },
          ],
        },
      }),
    );

    try {
      await vi.waitFor(() =>
        expect(
          chatMocks.transport.persistThreadSnapshot,
        ).toHaveBeenCalledOnce(),
      );
      await expect(
        persistThreadSnapshot({
          threadId: "bounded-snapshot-queue-thread",
          snapshot: { messages: [] },
        }),
      ).rejects.toMatchObject({ name: "ThreadSnapshotQueueFullError" });

      resolveFirstWrite?.();
      await Promise.allSettled(writes);
      expect(chatMocks.transport.persistThreadSnapshot).toHaveBeenCalledTimes(
        8,
      );
    } finally {
      resolveFirstWrite?.();
      fetchSpy.mockRestore();
    }
  });

  it("keeps canceled queued transport writes within the per-thread limit", async () => {
    let resolveFirstWrite: (() => void) | undefined;
    let writeCount = 0;
    chatMocks.transport.persistThreadSnapshot.mockImplementation(() => {
      writeCount += 1;
      if (writeCount === 1) {
        return new Promise<void>((resolve) => {
          resolveFirstWrite = resolve;
        });
      }
      return Promise.resolve();
    });
    await mount(baseProps({ createTransport: () => chatMocks.transport }));

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 404 }));
    const persistThreadSnapshot = chatMocks.rootProps.transport
      .persistThreadSnapshot as (
      input: unknown,
      context?: { signal?: AbortSignal },
    ) => Promise<void>;
    const input = {
      threadId: "canceled-snapshot-queue-thread",
      snapshot: { messages: [] },
    };
    const first = persistThreadSnapshot(input);
    const abortControllers = Array.from(
      { length: 7 },
      () => new AbortController(),
    );
    const queuedWrites = abortControllers.map((abortController) =>
      persistThreadSnapshot(input, { signal: abortController.signal }),
    );

    try {
      await vi.waitFor(() =>
        expect(
          chatMocks.transport.persistThreadSnapshot,
        ).toHaveBeenCalledOnce(),
      );
      abortControllers.forEach((abortController) => abortController.abort());
      const canceledResults = await Promise.allSettled(queuedWrites);
      expect(
        canceledResults.every((result) => result.status === "rejected"),
      ).toBe(true);
      await expect(persistThreadSnapshot(input)).rejects.toMatchObject({
        name: "ThreadSnapshotQueueFullError",
      });
      expect(writeCount).toBe(1);

      await act(async () => {
        resolveFirstWrite?.();
        for (let i = 0; i < 64; i++) await Promise.resolve();
      });
      await expect(first).resolves.toBeUndefined();
      await expect(persistThreadSnapshot(input)).resolves.toBeUndefined();
      expect(writeCount).toBe(2);
    } finally {
      resolveFirstWrite?.();
      fetchSpy.mockRestore();
    }
  });

  it("times out transport snapshot writes while waiting behind a stalled write", async () => {
    let resolveFirstWrite: (() => void) | undefined;
    let writeCount = 0;
    chatMocks.transport.persistThreadSnapshot.mockImplementation(() => {
      writeCount += 1;
      if (writeCount === 1) {
        return new Promise<void>((resolve) => {
          resolveFirstWrite = resolve;
        });
      }
      return Promise.resolve();
    });
    await mount(baseProps({ createTransport: () => chatMocks.transport }));

    vi.useFakeTimers();
    try {
      const persistThreadSnapshot = chatMocks.rootProps.transport
        .persistThreadSnapshot as (input: unknown) => Promise<void>;
      const input = {
        threadId: "stalled-snapshot-queue-thread",
        snapshot: { messages: [] },
      };
      const first = persistThreadSnapshot(input);
      const firstResult = first.then(
        () => null,
        (error: unknown) => error,
      );
      await act(async () => {
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });

      const second = persistThreadSnapshot(input);
      const secondResult = second.then(
        () => null,
        (error: unknown) => error,
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
      });

      expect(await firstResult).toMatchObject({ name: "TimeoutError" });
      expect(await secondResult).toMatchObject({ name: "TimeoutError" });
      expect(writeCount).toBe(1);

      resolveFirstWrite?.();
      await act(async () => {
        for (let i = 0; i < 12; i++) await Promise.resolve();
      });
      expect(writeCount).toBe(1);
    } finally {
      resolveFirstWrite?.();
      await act(async () => root.render(null));
      vi.useRealTimers();
    }
  });

  it("gives transport snapshot writes a full timeout after queue wait", async () => {
    let resolveFirstWrite: (() => void) | undefined;
    let resolveSecondWrite: (() => void) | undefined;
    let secondSignal: AbortSignal | undefined;
    let writeCount = 0;
    chatMocks.transport.persistThreadSnapshot.mockImplementation(
      (_input: unknown, context?: { signal?: AbortSignal }) => {
        writeCount += 1;
        if (writeCount === 1) {
          return new Promise<void>((resolve) => {
            resolveFirstWrite = resolve;
          });
        }
        secondSignal = context?.signal;
        return new Promise<void>((resolve) => {
          resolveSecondWrite = resolve;
        });
      },
    );
    await mount(baseProps({ createTransport: () => chatMocks.transport }));

    vi.useFakeTimers();
    try {
      const persistThreadSnapshot = chatMocks.rootProps.transport
        .persistThreadSnapshot as (input: unknown) => Promise<void>;
      const input = {
        threadId: "snapshot-queue-timeout-thread",
        snapshot: { messages: [] },
      };
      const first = persistThreadSnapshot(input);
      const firstResult = first.then(
        () => null,
        (error: unknown) => error,
      );
      await act(async () => {
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });

      const second = persistThreadSnapshot(input);
      const secondResult = second.then(
        () => null,
        (error: unknown) => error,
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20_000);
        resolveFirstWrite?.();
        for (let i = 0; i < 16; i++) await Promise.resolve();
      });
      expect(writeCount).toBe(2);
      expect(secondSignal?.aborted).toBe(false);
      expect(await firstResult).toBeNull();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });
      expect(secondSignal?.aborted).toBe(false);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(20_000);
      });
      expect(secondSignal?.aborted).toBe(true);
      expect(await secondResult).toMatchObject({ name: "TimeoutError" });

      await act(async () => {
        resolveSecondWrite?.();
        for (let i = 0; i < 12; i++) await Promise.resolve();
      });
    } finally {
      resolveFirstWrite?.();
      resolveSecondWrite?.();
      await act(async () => root.render(null));
      vi.useRealTimers();
    }
  });

  it("fails fast while a timed-out transport write remains unsettled", async () => {
    let resolveFirstWrite: (() => void) | undefined;
    let writeCount = 0;
    chatMocks.transport.persistThreadSnapshot.mockImplementation(() => {
      writeCount += 1;
      if (writeCount === 1) {
        return new Promise<void>((resolve) => {
          resolveFirstWrite = resolve;
        });
      }
      return Promise.resolve();
    });
    await mount(baseProps({ createTransport: () => chatMocks.transport }));

    vi.useFakeTimers();
    try {
      const persistThreadSnapshot = chatMocks.rootProps.transport
        .persistThreadSnapshot as (input: unknown) => Promise<void>;
      const input = {
        threadId: "stalled-snapshot-queue-thread",
        snapshot: { messages: [] },
      };
      const first = persistThreadSnapshot(input);
      const firstResult = first.then(
        () => null,
        (error: unknown) => error,
      );
      await act(async () => {
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });
      expect(writeCount).toBe(1);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });
      expect(await firstResult).toMatchObject({ name: "TimeoutError" });

      const rejectedWrites = await Promise.allSettled(
        Array.from({ length: 16 }, () => persistThreadSnapshot(input)),
      );
      expect(
        rejectedWrites.every(
          (result) =>
            result.status === "rejected" &&
            (result.reason as Error).name === "ThreadSnapshotQueueStalledError",
        ),
      ).toBe(true);
      expect(writeCount).toBe(1);

      resolveFirstWrite?.();
      await act(async () => {
        for (let i = 0; i < 16; i++) await Promise.resolve();
      });
      await expect(persistThreadSnapshot(input)).resolves.toBeUndefined();
      expect(writeCount).toBe(2);
    } finally {
      resolveFirstWrite?.();
      await act(async () => root.render(null));
      vi.useRealTimers();
    }
  });

  it("checkpoints changed snapshots during default transport runs", async () => {
    const onSaveThread = vi.fn().mockResolvedValue(true);
    const onMessageCountChange = vi.fn();
    const props = baseProps({ onSaveThread, onMessageCountChange });
    await mount(props);
    const setIntervalSpy = vi.spyOn(window, "setInterval");

    try {
      const message = {
        id: "default-transport-checkpoint-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:00:00.000Z",
        parts: [{ type: "text", text: "Checkpoint this run" }],
      } as AgentMessage;
      chatMocks.thread = {
        ...chatMocks.thread,
        activeRunIds: ["default-transport-checkpoint-run"],
        runs: {
          "default-transport-checkpoint-run": {
            id: "default-transport-checkpoint-run",
            status: "running",
            lastSequence: 0,
          },
        },
        messages: [message],
      };
      await act(async () => {
        root.render(<AgentKitAssistantChat {...props} />);
        for (let i = 0; i < 16; i++) await Promise.resolve();
      });
      const intervalCallbacks = () =>
        setIntervalSpy.mock.calls
          .filter(([, delay]) => delay === 5_000)
          .map(([callback]) => callback);
      expect(intervalCallbacks().at(-1)).toEqual(expect.any(Function));
      await flush();
      const saveCount = chatMocks.persistThreadSnapshot.mock.calls.length;
      const metadataSaveCount = onSaveThread.mock.calls.length;
      expect(saveCount).toBeGreaterThan(0);

      await act(async () => {
        chatMocks.thread = {
          ...chatMocks.thread,
          messages: [
            ...chatMocks.thread.messages,
            {
              id: "default-transport-checkpoint-assistant",
              role: "assistant",
              status: "streaming",
              parts: [{ type: "text", text: "Still working" }],
            },
          ],
          runs: {
            "default-transport-checkpoint-run": {
              id: "default-transport-checkpoint-run",
              status: "running",
              lastSequence: 2,
            },
          },
        };
        root.render(
          <AgentKitAssistantChat {...props} isActiveComposer={false} />,
        );
        for (let i = 0; i < 32; i++) await Promise.resolve();
      });
      await act(async () => {
        const periodicSave = intervalCallbacks().at(-1);
        if (typeof periodicSave === "function") periodicSave();
        for (let i = 0; i < 32; i++) await Promise.resolve();
      });
      await flush();

      expect(chatMocks.persistThreadSnapshot.mock.calls.length).toBeGreaterThan(
        saveCount,
      );
      expect(chatMocks.persistThreadSnapshot).toHaveBeenCalledWith(
        chatMocks.threadId,
        expect.arrayContaining([
          expect.objectContaining({
            id: "default-transport-checkpoint-assistant",
            parts: [{ type: "text", text: "Still working" }],
            status: "streaming",
          }),
        ]),
      );
      expect(onSaveThread.mock.calls.length).toBeGreaterThan(metadataSaveCount);
      expect(onMessageCountChange).toHaveBeenCalledWith(2);
      expect(onSaveThread).toHaveBeenCalledWith(
        chatMocks.threadId,
        expect.objectContaining({
          threadData: expect.stringContaining('"lastSequence":2'),
        }),
        expect.anything(),
        "transport",
      );
    } finally {
      chatMocks.thread = { ...chatMocks.thread, messages: [] };
      await act(async () => {
        root.render(<AgentKitAssistantChat {...props} />);
        await Promise.resolve();
      });
      await act(async () => root.render(null));
      setIntervalSpy.mockRestore();
    }
  });

  it("serializes transport and metadata saves across remounts", async () => {
    let resolveFirstTransport: (() => void) | undefined;
    const firstTransportSave = new Promise<void>((resolve) => {
      resolveFirstTransport = resolve;
    });
    const saveOrder: string[] = [];
    const persistThreadSnapshot = vi.fn(
      async (input: { snapshot: { messages: AgentMessage[] } }) => {
        const lastMessageId = input.snapshot.messages.at(-1)?.id;
        saveOrder.push(`transport:${lastMessageId}`);
        if (lastMessageId === "remount-first-message") {
          await firstTransportSave;
        }
      },
    );
    const transport = {
      persistThreadSnapshot,
    } as unknown as AgentTransport;
    const createTransport = () => transport;
    const firstOnSaveThread = vi.fn(() => {
      saveOrder.push("thread:first");
      return true;
    });
    const secondOnSaveThread = vi.fn(() => {
      saveOrder.push("thread:second");
      return true;
    });
    chatMocks.routeControllerPersistenceThroughTransport = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === "GET") {
          return new Response(null, { status: 404 });
        }
        if (init?.method === "POST") {
          return Response.json({
            id: "thread-1",
            ownerEmail: "first@example.test",
            title: "",
            preview: "",
            threadData: JSON.stringify({ messages: [], agentKit: {} }),
            messageCount: 0,
            createdAt: "2026-10-07T12:00:00.000Z",
            updatedAt: "2026-10-07T12:00:00.000Z",
            scope: null,
          });
        }
        return Response.json([]);
      }),
    );

    const firstMessage = {
      id: "remount-first-message",
      role: "user",
      status: "complete",
      createdAt: "2026-10-07T12:00:00.000Z",
      parts: [{ type: "text", text: "First persisted snapshot" }],
    } as AgentMessage;
    chatMocks.thread = {
      ...chatMocks.thread,
      messages: [firstMessage],
    };

    try {
      await mount(
        baseProps({ createTransport, onSaveThread: firstOnSaveThread }),
      );
      await flush();
      expect(saveOrder).toEqual(["transport:remount-first-message"]);
      expect(firstOnSaveThread).not.toHaveBeenCalled();

      await unmount();
      const secondMessage = {
        id: "remount-second-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:01:00.000Z",
        parts: [{ type: "text", text: "Newer persisted snapshot" }],
      } as AgentMessage;
      chatMocks.thread = {
        ...chatMocks.thread,
        messages: [firstMessage, secondMessage],
      };
      await mount(
        baseProps({ createTransport, onSaveThread: secondOnSaveThread }),
      );
      await flush();

      expect(saveOrder).toEqual(["transport:remount-first-message"]);
      expect(secondOnSaveThread).not.toHaveBeenCalled();

      resolveFirstTransport?.();
      await flush();
      await flush();

      expect(saveOrder).toEqual([
        "transport:remount-first-message",
        "transport:remount-second-message",
        "thread:second",
      ]);
      expect(firstOnSaveThread).not.toHaveBeenCalled();
      expect(secondOnSaveThread).toHaveBeenCalledOnce();
    } finally {
      resolveFirstTransport?.();
      await unmount();
    }
  });

  it("retries the latest snapshot after a transport save times out", async () => {
    const onSaveOrder: string[] = [];
    const onSaveThread = vi.fn(
      (_threadId: string, data: { preview: string }) => {
        onSaveOrder.push(data.preview);
        return Promise.resolve(true);
      },
    );
    const transportSaveOrder: string[] = [];
    chatMocks.transport.persistThreadSnapshot.mockImplementation(
      (
        input: { snapshot: { messages: AgentMessage[] } },
        context?: { signal?: AbortSignal },
      ) => {
        transportSaveOrder.push(input.snapshot.messages.at(-1)?.id ?? "empty");
        return transportSaveOrder.length === 1
          ? new Promise<void>((_resolve, reject) => {
              context?.signal?.addEventListener(
                "abort",
                () => reject(context.signal?.reason),
                { once: true },
              );
            })
          : Promise.resolve();
      },
    );
    chatMocks.routeControllerPersistenceThroughTransport = true;
    const createTransport = () => chatMocks.transport;
    const onThreadSnapshotPersisted = vi.fn();
    await mount(
      baseProps({
        createTransport,
        onSaveThread,
        onThreadSnapshotPersisted,
      }),
    );

    vi.useFakeTimers();
    try {
      const firstMessage = {
        id: "timeout-first-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:00:00.000Z",
        parts: [{ type: "text", text: "Old snapshot" }],
      } as AgentMessage;
      chatMocks.thread = { ...chatMocks.thread, messages: [firstMessage] };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({
              createTransport,
              onSaveThread,
              onThreadSnapshotPersisted,
            })}
          />,
        );
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });

      const secondMessage = {
        id: "timeout-latest-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:01:00.000Z",
        parts: [{ type: "text", text: "Latest snapshot" }],
      } as AgentMessage;
      chatMocks.thread = {
        ...chatMocks.thread,
        messages: [firstMessage, secondMessage],
      };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({
              createTransport,
              onSaveThread,
              onThreadSnapshotPersisted,
            })}
          />,
        );
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });

      expect(transportSaveOrder).toEqual(["timeout-first-message"]);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(31_000);
        for (let i = 0; i < 12; i++) await Promise.resolve();
      });

      expect(onSaveOrder).toEqual(["Latest snapshot"]);
      expect(transportSaveOrder).toEqual([
        "timeout-first-message",
        "timeout-latest-message",
      ]);
      expect(onThreadSnapshotPersisted).toHaveBeenCalledWith("thread-1", 2);
    } finally {
      await act(async () => root.render(null));
      vi.useRealTimers();
    }
  });

  it("gives queued host snapshot saves a full timeout after queue wait", async () => {
    const createTransport = () => chatMocks.transport;
    let resolveFirstSave: ((saved: boolean) => void) | undefined;
    let resolveSecondSave: ((saved: boolean) => void) | undefined;
    let secondSignal: AbortSignal | undefined;
    const firstSave = new Promise<boolean>((resolve) => {
      resolveFirstSave = resolve;
    });
    const secondSave = new Promise<boolean>((resolve) => {
      resolveSecondSave = resolve;
    });
    const onSaveThread = vi.fn(
      (
        _threadId: string,
        data: { preview: string },
        context?: { signal?: AbortSignal },
      ) => {
        if (data.preview === "Older snapshot") return firstSave;
        secondSignal = context?.signal;
        return secondSave;
      },
    );
    chatMocks.persistThreadSnapshot.mockResolvedValue(undefined);
    await mount(baseProps({ createTransport, onSaveThread }));

    vi.useFakeTimers();
    try {
      const firstMessage = {
        id: "queue-timeout-first-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:00:00.000Z",
        parts: [{ type: "text", text: "Older snapshot" }],
      } as AgentMessage;
      chatMocks.thread = { ...chatMocks.thread, messages: [firstMessage] };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({ createTransport, onSaveThread })}
          />,
        );
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });

      const secondMessage = {
        id: "queue-timeout-second-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:01:00.000Z",
        parts: [{ type: "text", text: "Latest snapshot" }],
      } as AgentMessage;
      chatMocks.thread = {
        ...chatMocks.thread,
        messages: [firstMessage, secondMessage],
      };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({ createTransport, onSaveThread })}
          />,
        );
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });

      expect(onSaveThread).toHaveBeenCalledOnce();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20_000);
        resolveFirstSave?.(true);
        for (let i = 0; i < 16; i++) await Promise.resolve();
      });
      expect(onSaveThread).toHaveBeenCalledTimes(2);
      expect(secondSignal?.aborted).toBe(false);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });
      expect(secondSignal?.aborted).toBe(false);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(20_000);
      });
      expect(secondSignal?.aborted).toBe(true);

      await act(async () => {
        resolveSecondSave?.(true);
        for (let i = 0; i < 12; i++) await Promise.resolve();
      });
    } finally {
      resolveFirstSave?.(true);
      resolveSecondSave?.(true);
      await act(async () => root.render(null));
      vi.useRealTimers();
    }
  });

  it("keeps a timed-out legacy metadata write ahead of the latest snapshot", async () => {
    const createTransport = () => chatMocks.transport;
    const saveOrder: string[] = [];
    let resolveFirstSave: ((saved: boolean) => void) | undefined;
    const firstSave = new Promise<boolean>((resolve) => {
      resolveFirstSave = resolve;
    });
    const onSaveThread = vi.fn(
      (_threadId: string, data: { preview: string }) => {
        saveOrder.push(`thread:${data.preview}`);
        return data.preview === "Older snapshot"
          ? firstSave
          : Promise.resolve(true);
      },
    );
    chatMocks.persistThreadSnapshot.mockImplementation(
      async (_threadId: string, messages?: AgentMessage[]) => {
        saveOrder.push(`transport:${messages?.at(-1)?.id ?? "empty"}`);
      },
    );
    const onThreadSnapshotPersisted = vi.fn();
    await mount(
      baseProps({ createTransport, onSaveThread, onThreadSnapshotPersisted }),
    );

    vi.useFakeTimers();
    try {
      const firstMessage = {
        id: "legacy-timeout-first-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:00:00.000Z",
        parts: [{ type: "text", text: "Older snapshot" }],
      } as AgentMessage;
      chatMocks.thread = { ...chatMocks.thread, messages: [firstMessage] };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({
              createTransport,
              onSaveThread,
              onThreadSnapshotPersisted,
            })}
          />,
        );
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });

      const latestMessage = {
        id: "legacy-timeout-latest-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:01:00.000Z",
        parts: [{ type: "text", text: "Latest snapshot" }],
      } as AgentMessage;
      chatMocks.thread = {
        ...chatMocks.thread,
        messages: [firstMessage, latestMessage],
      };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({
              createTransport,
              onSaveThread,
              onThreadSnapshotPersisted,
            })}
          />,
        );
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });

      expect(saveOrder).toEqual([
        "transport:legacy-timeout-first-message",
        "thread:Older snapshot",
      ]);
      expect(onSaveThread).toHaveBeenCalledOnce();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
        for (let i = 0; i < 8; i++) await Promise.resolve();
      });
      expect(onSaveThread).toHaveBeenCalledOnce();
      expect(onThreadSnapshotPersisted).not.toHaveBeenCalled();

      await act(async () => {
        resolveFirstSave?.(true);
        for (let i = 0; i < 16; i++) await Promise.resolve();
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_000);
        for (let i = 0; i < 16; i++) await Promise.resolve();
      });
      expect(saveOrder).toEqual([
        "transport:legacy-timeout-first-message",
        "thread:Older snapshot",
        "transport:legacy-timeout-latest-message",
        "thread:Latest snapshot",
      ]);
      expect(onThreadSnapshotPersisted).toHaveBeenCalledWith("thread-1", 2);
    } finally {
      resolveFirstSave?.(true);
      await act(async () => root.render(null));
      vi.useRealTimers();
    }
  });

  it("bounds retries when a snapshot cannot be saved", async () => {
    const createTransport = () => chatMocks.transport;
    const onSaveThread = vi.fn().mockResolvedValue(false);
    const toastError = vi.spyOn(toast, "error").mockImplementation(() => "");
    await mount(baseProps({ createTransport, onSaveThread }));

    vi.useFakeTimers();
    try {
      const message = {
        id: "bounded-retry-user-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:00:00.000Z",
        parts: [{ type: "text", text: "Retry this save" }],
      };
      chatMocks.thread = {
        ...chatMocks.thread,
        activeRunIds: ["bounded-retry-run"],
        messages: [message],
      };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({ createTransport, onSaveThread })}
          />,
        );
        await Promise.resolve();
      });

      expect(onSaveThread).toHaveBeenCalledOnce();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_000);
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2_000);
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4_000);
      });
      expect(onSaveThread).toHaveBeenCalledTimes(4);
      expect(toastError).toHaveBeenCalledOnce();
      expect(toastError).toHaveBeenCalledWith("agentChat.common.saveFailed");

      await act(async () => {
        await vi.advanceTimersByTimeAsync(20_000);
      });
      expect(onSaveThread).toHaveBeenCalledTimes(4);
      await act(async () => root.render(null));
      expect(onSaveThread).toHaveBeenCalledTimes(5);
      expect(toastError).toHaveBeenCalledOnce();
    } finally {
      await act(async () => root.render(null));
      toastError.mockRestore();
      vi.useRealTimers();
    }
  });

  it("retries one extra bounded epoch when a completed snapshot exhausts", async () => {
    const createTransport = () => chatMocks.transport;
    const onSaveThread = vi.fn().mockResolvedValue(false);
    const toastError = vi.spyOn(toast, "error").mockImplementation(() => "");
    await mount(baseProps({ createTransport, onSaveThread }));

    vi.useFakeTimers();
    try {
      const userMessage = {
        id: "completed-retry-user-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:00:00.000Z",
        parts: [{ type: "text", text: "Retry this completed save" }],
      };
      const assistantMessage = {
        id: "completed-retry-assistant-message",
        role: "assistant",
        status: "complete",
        createdAt: "2026-10-07T12:00:01.000Z",
        parts: [{ type: "text", text: "The run is complete" }],
      };
      chatMocks.thread = {
        ...chatMocks.thread,
        activeRunIds: [],
        messages: [userMessage, assistantMessage],
      };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({ createTransport, onSaveThread })}
          />,
        );
        await Promise.resolve();
      });

      expect(onSaveThread).toHaveBeenCalledOnce();
      for (const delay of [1_000, 2_000, 4_000]) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(delay);
        });
      }
      expect(onSaveThread).toHaveBeenCalledTimes(5);
      expect(toastError).not.toHaveBeenCalled();
      const completedThreadData = onSaveThread.mock.calls[0]?.[1].threadData;
      expect(onSaveThread.mock.calls[4]?.[1].threadData).toBe(
        completedThreadData,
      );

      for (const delay of [1_000, 2_000, 4_000]) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(delay);
        });
      }
      expect(onSaveThread).toHaveBeenCalledTimes(8);
      expect(toastError).toHaveBeenCalledOnce();

      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({ createTransport, onSaveThread })}
          />,
        );
        await Promise.resolve();
      });
      expect(onSaveThread).toHaveBeenCalledTimes(8);
    } finally {
      await act(async () => root.render(null));
      toastError.mockRestore();
      vi.useRealTimers();
    }
  });

  it("does not retry an in-flight snapshot save after the chat unmounts", async () => {
    const createTransport = () => chatMocks.transport;
    let resolveFirstSave: ((saved: boolean) => void) | undefined;
    const firstSave = new Promise<boolean>((resolve) => {
      resolveFirstSave = resolve;
    });
    const onSaveThread = vi
      .fn()
      .mockReturnValueOnce(firstSave)
      .mockResolvedValue(true);
    await mount(baseProps({ createTransport, onSaveThread }));

    vi.useFakeTimers();
    try {
      const message = {
        id: "unmount-retry-user-message",
        role: "user",
        status: "complete",
        createdAt: "2026-10-07T12:00:00.000Z",
        parts: [{ type: "text", text: "Retry after unmount" }],
      };
      chatMocks.thread = {
        ...chatMocks.thread,
        activeRunIds: ["unmount-retry-run"],
        messages: [message],
      };
      await act(async () => {
        root.render(
          <AgentKitAssistantChat
            {...baseProps({ createTransport, onSaveThread })}
          />,
        );
        await Promise.resolve();
      });

      expect(onSaveThread).toHaveBeenCalledOnce();
      await act(async () => root.render(null));
      await act(async () => {
        resolveFirstSave?.(false);
        await Promise.resolve();
        await Promise.resolve();
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_000);
      });

      expect(onSaveThread).toHaveBeenCalledOnce();
    } finally {
      await act(async () => root.render(null));
      vi.useRealTimers();
    }
  });

  it("removes inline image bodies from every persisted thread snapshot path", async () => {
    const createTransport = () => chatMocks.transport;
    const onSaveThread = vi.fn();
    const inlineImageUrl = "data:image/png;base64,INLINE_SQL_IMAGE_BYTES";
    const pastedSseLine = 'data: {"message":"hello"}';
    const message = {
      id: "user-with-inline-image",
      role: "user",
      status: "complete",
      createdAt: "2026-10-07T12:00:00.000Z",
      parts: [
        { type: "text", text: "Describe this" },
        { type: "text", text: pastedSseLine },
        {
          type: "file",
          name: "reference.png",
          mediaType: "image/png",
          url: inlineImageUrl,
          data: inlineImageUrl,
        },
        {
          type: "image",
          name: "reference.png",
          data: inlineImageUrl,
        },
      ],
      metadata: {
        custom: {
          agentNativeRetryRequestAttachments: [
            {
              type: "image",
              name: "reference.png",
              data: inlineImageUrl,
              url: inlineImageUrl,
              referenceUrl: inlineImageUrl,
            },
          ],
        },
      },
    };
    const queuedMessage = {
      id: "queued-with-inline-image",
      threadId: "thread-1",
      text: "Describe this next",
      createdAt: "2026-10-07T12:01:00.000Z",
      attachments: [
        {
          type: "file",
          name: "reference.png",
          mediaType: "image/png",
          url: inlineImageUrl,
        },
      ],
      requestAttachments: [
        {
          type: "image",
          name: "reference.png",
          data: inlineImageUrl,
          url: inlineImageUrl,
          referenceUrl: inlineImageUrl,
        },
      ],
    };
    await mount(baseProps({ createTransport, onSaveThread }));

    chatMocks.thread = {
      ...chatMocks.thread,
      messages: [message],
      queuedMessages: [queuedMessage],
    };
    await act(async () => {
      root.render(
        <AgentKitAssistantChat
          {...baseProps({ createTransport, onSaveThread })}
        />,
      );
    });
    await flush();

    expect(onSaveThread).toHaveBeenCalledOnce();
    const snapshot = onSaveThread.mock.calls[0]?.[1];
    expect(JSON.stringify(snapshot)).not.toContain("data:image/");
    expect(JSON.stringify(snapshot)).not.toContain("INLINE_SQL_IMAGE_BYTES");
    const repository = JSON.parse(snapshot.threadData);
    expect(repository.agentKit.messages[0].parts).toContainEqual({
      type: "text",
      text: pastedSseLine,
    });
    expect(repository.queuedMessages[0].attachments[0]).not.toHaveProperty(
      "url",
    );
    expect(repository.queuedMessages[0].requestAttachments).toEqual([]);
    expect(chatMocks.persistThreadSnapshot).toHaveBeenCalledWith("thread-1", [
      expect.objectContaining({ id: "user-with-inline-image" }),
    ]);
    const persistedMessages = JSON.stringify(
      chatMocks.persistThreadSnapshot.mock.calls[0]?.[1],
    );
    expect(persistedMessages).not.toContain("data:image/");
    expect(persistedMessages).not.toContain("INLINE_SQL_IMAGE_BYTES");
  });

  it("shows an expired-session card and emits the session-expired event", async () => {
    chatMocks.failureError = { code: "unauthorized", message: "HTTP 401" };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ error: "unauthorized" }, { status: 401 }),
      ),
    );
    const authEvents: CustomEvent[] = [];
    const onAuthError = (event: Event) => authEvents.push(event as CustomEvent);
    window.addEventListener("agent-chat:auth-error", onAuthError);
    await mount(baseProps());

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent("agent-chat:auth-error", {
          detail: { reason: "session-expired", threadId: "thread-1" },
        }),
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      authEvents.some((event) => event.detail.reason === "session-expired"),
    ).toBe(true);
    expect(container.textContent).toContain("agentChat.auth.expiredTitle");
    expect(container.textContent).toContain("agentChat.auth.logOut");
    window.removeEventListener("agent-chat:auth-error", onAuthError);
  });

  it.each(["host", "controller"])(
    "shows cancellation errors from the %s and permits retry",
    async (source) => {
      chatMocks.thread.activeRunIds = ["run-stop"];
      chatMocks.thread.runs = {
        "run-stop": { id: "run-stop", status: "running" },
      };
      const onStop = vi.fn(async () => true);
      if (source === "host")
        onStop.mockRejectedValueOnce(new Error("Stop unavailable"));
      else
        chatMocks.control.cancel.mockRejectedValueOnce(
          new Error("Stop unavailable"),
        );
      await mount(baseProps({ onStop }));
      await act(async () => {
        chatMocks.composerProps.stopButton.props.onClick();
        await Promise.resolve();
      });
      const alert = container.querySelector('[role="alert"]');
      expect(alert?.textContent).toContain("Stop unavailable");
      const message = Array.from(alert?.querySelectorAll("span") ?? []).find(
        (element) => element.textContent === "Stop unavailable",
      );
      expect(message?.hasAttribute("data-an-mask")).toBe(true);
      expect(alert?.hasAttribute("data-an-mask")).toBe(false);
      expect(alert?.querySelector("button")?.closest("[data-an-mask]")).toBe(
        null,
      );
      await act(async () => {
        chatMocks.composerProps.stopButton.props.onClick();
        await Promise.resolve();
      });
      expect(container.querySelector('[role="alert"]')).toBeNull();
      expect(chatMocks.control.cancel).toHaveBeenLastCalledWith("run-stop");
    },
  );

  it("keeps the run going when the host vetoes Stop", async () => {
    chatMocks.thread.activeRunIds = ["run-stop"];
    chatMocks.thread.runs = {
      "run-stop": { id: "run-stop", status: "running" },
    };
    const onStop = vi.fn(async () => false);
    await mount(baseProps({ onStop }));
    chatMocks.control.cancel.mockClear();
    await act(async () => {
      chatMocks.composerProps.stopButton.props.onClick();
      await Promise.resolve();
    });
    expect(onStop).toHaveBeenCalledOnce();
    expect(chatMocks.control.cancel).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("routes first-class approval decisions through host policy hooks", async () => {
    chatMocks.approvalRequest = {
      id: "approval-1",
      title: "Allow publishing?",
      description: "publish-release",
      kind: "approval",
      metadata: { toolName: "publish-release" },
    };
    const onDeny = vi.fn();
    const onAlwaysAllow = vi.fn(async () => undefined);
    await mount(baseProps({ approvalActions: { onDeny, onAlwaysAllow } }));

    const denyButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "agentChat.approval.deny",
    );
    const alwaysAllowButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "agentChat.approval.alwaysAllowAction",
    );
    expect(denyButton).toBeDefined();
    expect(alwaysAllowButton).toBeDefined();

    await act(async () => {
      denyButton?.click();
      await Promise.resolve();
    });
    expect(chatMocks.control.resolveApproval).toHaveBeenCalledWith(
      "run-1",
      "approval-1",
      { decision: "deny", optionIds: ["deny"] },
    );
    expect(onDeny).toHaveBeenCalledWith("approval-1");

    await act(async () => {
      alwaysAllowButton?.click();
      await Promise.resolve();
    });
    expect(onAlwaysAllow).toHaveBeenCalledWith("approval-1", "publish-release");
    expect(chatMocks.control.resolveApproval).toHaveBeenLastCalledWith(
      "run-1",
      "approval-1",
      { decision: "approve", optionIds: ["approve"] },
    );
  });

  it.each(["approve", "deny"])(
    "shows a failed %s decision and clears it on retry",
    async (decision) => {
      chatMocks.approvalRequest = {
        id: "approval-failed",
        title: "Allow publishing?",
        metadata: { toolName: "publish-release" },
      };
      chatMocks.control.resolveApproval.mockRejectedValueOnce(
        new Error("Approval unavailable"),
      );
      await mount(baseProps());
      const action = decision === "approve" ? "onApprove" : "onDeny";
      await act(async () => {
        chatMocks.approvalCardProps[action]();
        await Promise.resolve();
      });
      expect(chatMocks.approvalCardProps.saveFailedLabel).toBe(
        "agentChat.common.saveFailed",
      );
      expect(chatMocks.approvalCardProps.isAlwaysAllowing).toBe(false);
      await act(async () => {
        chatMocks.approvalCardProps[action]();
        await Promise.resolve();
      });
      expect(chatMocks.approvalCardProps.saveFailedLabel).toBeUndefined();
    },
  );

  it("hands choice and input requests without options to the prompt", async () => {
    chatMocks.approvalRequest = {
      id: "choice-without-options",
      title: "What should the report cover?",
      kind: "choice",
      allowOther: true,
    };
    await mount(baseProps());
    expect(chatMocks.approvalCardProps).toBeNull();
  });

  it("labels host always-allow approval actions with their declared scope", async () => {
    chatMocks.approvalRequest = {
      id: "approval-exact-command",
      title: "Allow this command?",
      description: "run-command",
      kind: "approval",
      metadata: { toolName: "run-command" },
    };
    const onAlwaysAllow = vi.fn(async () => undefined);
    await mount(
      baseProps({
        approvalActions: {
          onAlwaysAllow,
          alwaysAllowScope: "exact-command",
        },
      }),
    );

    expect(chatMocks.approvalCardProps).toMatchObject({
      alwaysAllowLabel: "agentChat.approval.alwaysAllow",
      alwaysAllowHint: "agentChat.approval.alwaysAllowHint",
    });
  });

  it("persists the shared approval policy before approving by default", async () => {
    chatMocks.approvalRequest = {
      id: "approval-default-policy",
      title: "Allow publishing?",
      description: "publish-release",
      kind: "approval",
      metadata: {
        toolName: "publish-release",
        approvalAskId: "agent-tool-approval-1",
      },
    };
    await mount(baseProps());

    const alwaysAllowButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "agentChat.approval.alwaysAllowAction",
    );
    expect(alwaysAllowButton).toBeDefined();

    await act(async () => {
      alwaysAllowButton?.click();
      await Promise.resolve();
    });

    expect(chatMocks.callAction).toHaveBeenCalledWith(
      "set-tool-approval-policy",
      {
        toolName: "publish-release",
        enabled: true,
        approvalId: "agent-tool-approval-1",
      },
    );
    expect(chatMocks.control.resolveApproval).toHaveBeenCalledWith(
      "run-1",
      "approval-default-policy",
      { decision: "approve", optionIds: ["approve"] },
    );
  });

  it("saves a name-only policy when the approval has no server approval id", async () => {
    chatMocks.approvalRequest = {
      id: "provider-approval-7",
      title: "Allow this connector tool?",
      kind: "approval",
      metadata: { toolName: "connector-tool" },
    };
    await mount(baseProps());

    await act(async () => {
      await chatMocks.approvalCardProps.onAlwaysAllow();
    });

    expect(chatMocks.callAction).toHaveBeenCalledWith(
      "set-tool-approval-policy",
      { toolName: "connector-tool", enabled: true },
    );
    expect(chatMocks.control.resolveApproval).toHaveBeenCalledWith(
      "run-1",
      "provider-approval-7",
      { decision: "approve", optionIds: ["approve"] },
    );
  });

  it("offers no always-allow for an approval that cannot persist", async () => {
    chatMocks.approvalRequest = {
      id: "approval-managed",
      title: "Allow this managed agent tool?",
      kind: "approval",
      metadata: {
        toolName: "managed-agent-tool",
        allowPersistentApproval: false,
      },
    };
    await mount(baseProps());

    expect(chatMocks.approvalCardProps.onAlwaysAllow).toBeUndefined();
  });

  it("opens active reasoning and omits explicitly hidden reasoning", async () => {
    chatMocks.thread.events = [
      {
        id: "reasoning-event",
        type: "reasoning.delta",
        messageId: "assistant-reasoning",
        runId: "run-reasoning",
      },
    ];
    chatMocks.thread.runs = {
      "run-reasoning": {
        startedAt: "2026-01-01T00:00:00.000Z",
        completedAt: "2026-01-01T00:00:02.000Z",
      },
    };
    await mount(baseProps());
    const Reasoning = chatMocks.rootProps.slots.reasoning;

    await act(async () => {
      root.render(
        <Reasoning
          threadId="thread-1"
          resetKey="thread-1:assistant-reasoning:0"
          active
          value={{ type: "reasoning", text: "Checking the result." }}
        />,
      );
    });
    expect(chatMocks.reasoningProps).toMatchObject({
      defaultOpen: true,
      isStreaming: true,
      resetKey: "thread-1:assistant-reasoning:0",
    });
    expect(chatMocks.reasoningProps).not.toHaveProperty("durationMs");

    await act(async () => {
      root.render(
        <Reasoning
          threadId="thread-1"
          resetKey="thread-1:assistant-reasoning:0"
          active={false}
          value={{
            type: "reasoning",
            visibility: "hidden",
            text: "Private chain of thought.",
          }}
        />,
      );
    });
    expect(container.textContent).toBe("");
  });

  it("uses Core's friendly formatter for recognized run errors", async () => {
    chatMocks.failureError = {
      code: "context_length_exceeded",
      message: "The request exceeded the model context window.",
    };
    await mount(baseProps());

    expect(chatMocks.failureProps.info.message).toContain(
      "[agentChat.errorMessages.startNewChat](agent-native:new-chat)",
    );
  });

  it("activates the thread returned by run recovery fork", async () => {
    const onForkedThread = vi.fn();
    chatMocks.thread.messages = [
      {
        id: "user-1",
        role: "user",
        createdAt: new Date().toISOString(),
        parts: [{ type: "text", text: "Original request" }],
      },
    ];
    await mount(baseProps({ onForkedThread }));

    await act(async () => {
      await chatMocks.failureProps.onFork();
    });

    expect(chatMocks.control.fork).toHaveBeenCalledWith("user-1");
    expect(onForkedThread).toHaveBeenCalledWith("thread-forked");
  });
});
