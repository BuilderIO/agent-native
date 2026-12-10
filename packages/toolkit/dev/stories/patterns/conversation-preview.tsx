import { AgentKitClient } from "@agent-native/agentkit/client";
import {
  IconChevronDown,
  IconCircleCheck,
  IconClock,
  IconDots,
  IconFileText,
  IconSearch,
  IconWorld,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { ToolkitPreviewLocale } from "../../../src/app/__fixtures__/ToolkitPreviewLocale.js";
import {
  AgentKitChat,
  AgentKitEmptyState,
} from "../../../src/app/agentkit/react/components.js";
import {
  AgentKitProvider,
  type AgentKitSlots,
} from "../../../src/app/agentkit/react/context.js";
import {
  RunErrorRecoveryCard,
  RunTimeoutHistory,
} from "../../../src/app/chat/chat/run-recovery.js";
import { AgentSuggestionBar } from "../../../src/composer/AgentSuggestionBar.js";
import type { TiptapComposerHandle } from "../../../src/composer/TiptapComposer.js";
import { Button, IconButton } from "../../../src/ui/base-ui/button.js";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "../../../src/ui/base-ui/collapsible.js";
import {
  Conversation,
  ConversationActivity,
  ConversationActivityTarget,
  ConversationMessage,
  ConversationMessageBody,
} from "../../../src/ui/base-ui/conversation.js";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "../../../src/ui/base-ui/menu.js";
import {
  appendPreviewPrompts,
  conversationSnapshot,
  conversationThreadId,
  conversationTitle,
  launchPrompts,
  type ConversationScenario,
} from "./conversation-fixture.js";

import "../../../src/styles.css";

const modelGroups = [
  {
    engine: "builder",
    label: "Builder",
    models: ["claude-sonnet-4-6", "gpt-5.4"],
    configured: true,
  },
];

function Recovery({
  error,
  runId,
  onResolve,
}: React.ComponentProps<NonNullable<AgentKitSlots["runFailure"]>> & {
  onResolve: () => void;
}) {
  const [dismissed, setDismissed] = useState(false);
  const [historyDismissed, setHistoryDismissed] = useState(false);
  if (dismissed || runId !== "launch-retry") return null;
  const details = {
    message: error.message,
    errorCode: error.code,
    recoverable: error.retryable === true,
  };
  return (
    <>
      <RunErrorRecoveryCard
        info={{ ...details, runId }}
        onContinue={onResolve}
        onRetry={onResolve}
        onDismiss={() => setDismissed(true)}
      />
      {historyDismissed ? null : (
        <RunTimeoutHistory>
          <RunErrorRecoveryCard
            info={{ ...details, runId: "launch-checklist" }}
            compact
            onRetry={onResolve}
            onDismiss={() => setHistoryDismissed(true)}
          />
        </RunTimeoutHistory>
      )}
    </>
  );
}

function ConversationCanvas({
  scenario,
  prompts,
  onReset,
  onResolve,
  onSubmit,
}: {
  scenario: ConversationScenario;
  prompts: readonly string[];
  onReset: () => void;
  onResolve: () => void;
  onSubmit: (text: string) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const composer = useRef<TiptapComposerHandle>(null);
  const [model, setModel] = useState("claude-sonnet-4-6");
  const [showContext, setShowContext] = useState(scenario === "working");
  const [client] = useState(
    () =>
      new AgentKitClient({
        aiSetupReadiness: "not-applicable",
        transport: {
          capabilities: { approvals: true },
          async getThreadSnapshot() {
            return appendPreviewPrompts(
              conversationSnapshot(scenario),
              prompts,
            );
          },
          async startRun() {
            return { runId: "preview-run" };
          },
          async *subscribeToRun() {},
          async cancelRun() {
            onResolve();
          },
          async resolveApproval() {
            onResolve();
          },
        },
      }),
  );
  useEffect(() => {
    void client.loadThread(conversationThreadId);
    return () => {
      void client.dispose();
    };
  }, [client]);

  return (
    <div ref={element} className="h-dvh min-h-0">
      <AgentKitProvider
        controller={client}
        threadId={conversationThreadId}
        slots={{
          runFailure: (props) => <Recovery {...props} onResolve={onResolve} />,
          emptyState:
            scenario === "empty"
              ? () => (
                  <AgentKitEmptyState
                    className="w-full"
                    text="How can I help you?"
                  >
                    <AgentSuggestionBar
                      ariaLabel="Launch prompts"
                      suggestions={launchPrompts}
                      layout="wrap"
                      className="agentkit-empty-suggestions max-w-[30rem] px-0 [&_[data-agent-suggestion-track=true]]:max-w-full"
                      onSelect={(suggestion) => onSubmit(suggestion.label)}
                    />
                  </AgentKitEmptyState>
                )
              : undefined,
        }}
      >
        <AgentKitChat
          className="h-full"
          title={conversationTitle}
          toolbar={
            <>
              {scenario === "complete" && (
                <Button
                  variant="ghost"
                  color="gray"
                  size="sm"
                  onClick={() => composer.current?.focus()}
                >
                  Reply
                </Button>
              )}
              <Menu>
                <MenuTrigger
                  render={
                    <IconButton
                      aria-label="Conversation actions"
                      variant="ghost"
                      color="gray"
                    />
                  }
                >
                  <IconDots aria-hidden />
                </MenuTrigger>
                <MenuPopup align="end">
                  <MenuItem onClick={onReset}>Start new conversation</MenuItem>
                  <MenuItem
                    onClick={() => {
                      element.current
                        ?.querySelector(".agentkit-transcript")
                        ?.scrollTo({ top: 0 });
                    }}
                  >
                    Go to first message
                  </MenuItem>
                </MenuPopup>
              </Menu>
            </>
          }
          composerProps={{
            composerRef: composer,
            autoFocus: false,
            availableModels: modelGroups,
            selectedModel: model,
            selectedEngine: "builder",
            onModelChange: setModel,
            contextItems: showContext
              ? [
                  {
                    key: "qa-notes",
                    title: "QA notes",
                    context:
                      "QA reviewed checkout retry and refund escalations.",
                  },
                ]
              : undefined,
            onRemoveContextItem: () => setShowContext(false),
            includeDefaultMentionSearch: false,
            voiceEnabled: false,
            placeholder: "Ask about the launch",
            onSubmit,
          }}
        />
      </AgentKitProvider>
    </div>
  );
}

export function ConversationPreview({
  scenario,
}: {
  scenario: ConversationScenario;
}) {
  const [view, setView] = useState(scenario);
  const [prompts, setPrompts] = useState<readonly string[]>([]);
  return (
    <ToolkitPreviewLocale>
      <ConversationCanvas
        key={`${view}:${prompts.length}`}
        scenario={view}
        prompts={prompts}
        onReset={() => {
          setPrompts([]);
          setView("empty");
        }}
        onResolve={() => setView("complete")}
        onSubmit={(text) => setPrompts((current) => [...current, text])}
      />
    </ToolkitPreviewLocale>
  );
}

export function ConversationActivityPreview() {
  return (
    <Conversation
      aria-label="Launch readiness activity"
      className="mx-auto grid min-h-dvh w-full max-w-2xl content-start gap-4 p-4 sm:p-8"
    >
      <ConversationMessage author="user">
        <ConversationMessageBody>
          Check the launch report against the Safari regression notes.
        </ConversationMessageBody>
      </ConversationMessage>
      <ConversationMessage author="assistant">
        <ConversationMessageBody className="grid gap-2">
          <Collapsible>
            <CollapsibleTrigger className="flex min-w-0 max-w-full items-start gap-2 text-start">
              <ConversationActivity
                icon={<IconSearch />}
                label="Searched"
                target={
                  <ConversationActivityTarget>
                    Thursday launch checkout
                  </ConversationActivityTarget>
                }
                elapsed={<time dateTime="PT0.8S">0.8s</time>}
                status="completed"
                statusLabel="Complete"
              />
              <IconChevronDown className="collapsible-chevron" aria-hidden />
            </CollapsibleTrigger>
            <CollapsiblePanel className="ps-6">
              <p className="py-2 text-fg-muted">
                QA found one open Safari regression after a declined payment.
              </p>
            </CollapsiblePanel>
          </Collapsible>
          <ConversationActivity
            icon={<IconFileText />}
            label="Checking"
            target={
              <ConversationActivityTarget>
                Release handoff and checkout retry notes.pdf
              </ConversationActivityTarget>
            }
            elapsed={<time dateTime="PT3S">3s</time>}
            status="running"
            statusLabel="In progress"
          />
          <ConversationActivity
            icon={<IconClock />}
            label="Verify"
            target={
              <ConversationActivityTarget>
                Support handoff
              </ConversationActivityTarget>
            }
            status="pending"
            statusLabel="Waiting"
          />
          <ConversationActivity
            icon={<IconWorld />}
            label="Open"
            target={
              <ConversationActivityTarget>
                Release dashboard
              </ConversationActivityTarget>
            }
            status="failed"
            statusLabel="Timed out"
          />
          <ConversationActivity
            icon={<IconCircleCheck />}
            label="Publish"
            target={
              <ConversationActivityTarget>
                Launch readiness report
              </ConversationActivityTarget>
            }
            status="skipped"
            statusLabel="Not run"
          />
        </ConversationMessageBody>
      </ConversationMessage>
    </Conversation>
  );
}
