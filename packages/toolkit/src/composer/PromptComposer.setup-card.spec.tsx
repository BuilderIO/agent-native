// @vitest-environment happy-dom

import { act, createRef, type Ref } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PromptComposer } from "./PromptComposer.js";
import {
  ComposerRuntimeAdaptersProvider,
  type ComposerAgentEngineState,
} from "./runtime-adapters.js";
import type { TiptapComposerHandle } from "./TiptapComposer.js";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function SetupCard({
  bouncePulse,
  statusUnavailable,
  onRetry,
}: {
  bouncePulse?: number;
  statusUnavailable?: boolean;
  onRetry?: () => void;
}) {
  return (
    <div
      data-testid="setup-card"
      data-bounce={bouncePulse ?? 0}
      data-status-unavailable={String(statusUnavailable ?? false)}
    >
      {onRetry ? (
        <button type="button" aria-label="Retry" onClick={onRetry} />
      ) : null}
    </div>
  );
}

async function render({
  readiness,
  configured,
  otherProviderConfigured = false,
  catalogFailed = false,
  setupHint = false,
  showMissingApiKeySetup,
  hideProviderStatusNotice,
  modelStatusChecksEnabled,
  setupCardVisible,
  composerRef,
  fetchAgentEngineConfiguredState,
  onModelConnectionRequiredChange,
}: {
  readiness: ComposerAgentEngineState;
  configured: boolean;
  otherProviderConfigured?: boolean;
  catalogFailed?: boolean;
  setupHint?: boolean;
  showMissingApiKeySetup?: boolean;
  hideProviderStatusNotice?: boolean;
  modelStatusChecksEnabled?: boolean;
  setupCardVisible?: boolean;
  composerRef?: Ref<TiptapComposerHandle>;
  fetchAgentEngineConfiguredState?: () => Promise<"unavailable">;
  onModelConnectionRequiredChange?: (required: boolean) => void;
}) {
  await act(async () => {
    root.render(
      <ComposerRuntimeAdaptersProvider
        adapters={{
          models: {
            useAgentEngineConfigured: () => ({
              missing: readiness === "missing",
              setupHint,
              state: readiness,
            }),
            ...(fetchAgentEngineConfiguredState
              ? { fetchAgentEngineConfiguredState }
              : {}),
            BuilderSetupCard: SetupCard,
          },
        }}
      >
        <PromptComposer
          autoFocus={false}
          onSubmit={vi.fn()}
          requireAgentEngine
          modelStatusChecksEnabled={modelStatusChecksEnabled ?? false}
          availableModels={
            catalogFailed
              ? []
              : [
                  {
                    engine: "anthropic",
                    label: "Anthropic",
                    models: ["example-model"],
                    configured,
                  },
                  ...(otherProviderConfigured
                    ? [
                        {
                          engine: "openai",
                          label: "OpenAI",
                          models: ["other-model"],
                          configured: true,
                        },
                      ]
                    : []),
                ]
          }
          selectedModel="example-model"
          selectedEngine="anthropic"
          onModelChange={vi.fn()}
          onConnectProvider={vi.fn()}
          modelListLoading={catalogFailed ? false : undefined}
          showMissingApiKeySetup={showMissingApiKeySetup}
          hideProviderStatusNotice={hideProviderStatusNotice}
          setupCardVisible={setupCardVisible}
          composerRef={composerRef}
          onModelConnectionRequiredChange={onModelConnectionRequiredChange}
          includeDefaultMentionSearch={false}
          includeDefaultSlashSkills={false}
          voiceEnabled={false}
        />
      </ComposerRuntimeAdaptersProvider>,
    );
  });
}

const card = () =>
  container.querySelector<HTMLElement>('[data-testid="setup-card"]');
const editor = () => container.querySelector<HTMLElement>(".ProseMirror");

describe("PromptComposer with no AI connected", () => {
  it("shows the setup card and closes the prompt before readiness answers", async () => {
    const onRequired = vi.fn();
    await render({
      readiness: "unknown",
      configured: false,
      onModelConnectionRequiredChange: onRequired,
    });

    expect(card()).not.toBeNull();
    expect(editor()?.getAttribute("contenteditable")).toBe("false");
    expect(onRequired).toHaveBeenLastCalledWith(true);
  });

  it("keeps its setup card and retry available after a missing answer becomes unavailable", async () => {
    await render({
      readiness: "missing",
      configured: false,
      setupHint: true,
    });
    expect(card()?.dataset.statusUnavailable).toBe("false");

    await render({
      readiness: "unavailable",
      configured: false,
      setupHint: true,
    });
    expect(card()?.dataset.statusUnavailable).toBe("true");
    expect(
      container.querySelector<HTMLButtonElement>('button[aria-label="Retry"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-notice="provider-status-unavailable"]'),
    ).toBeNull();
  });

  it("hides only its own unavailable notice when the host labels the status", async () => {
    const notice = () =>
      container.querySelector('[data-notice="provider-status-unavailable"]');

    await render({
      readiness: "unavailable",
      configured: false,
      showMissingApiKeySetup: false,
    });
    expect(notice()).not.toBeNull();
    expect(editor()?.getAttribute("contenteditable")).toBe("true");

    await render({
      readiness: "unavailable",
      configured: false,
      showMissingApiKeySetup: false,
      hideProviderStatusNotice: true,
    });
    expect(notice()).toBeNull();
    expect(editor()?.getAttribute("contenteditable")).toBe("true");
  });

  it("does not repeat an unavailable readiness notice after a blocked send", async () => {
    const composerRef = createRef<TiptapComposerHandle>();
    const fetchReadiness = vi.fn(async () => "unavailable" as const);
    await render({
      readiness: "unavailable",
      configured: true,
      showMissingApiKeySetup: false,
      setupCardVisible: true,
      hideProviderStatusNotice: true,
      modelStatusChecksEnabled: true,
      composerRef,
      fetchAgentEngineConfiguredState: fetchReadiness,
    });
    expect(editor()?.getAttribute("contenteditable")).toBe("true");
    expect(composerRef.current).not.toBeNull();

    await act(async () => {
      expect(await composerRef.current?.submitWithText("Retry later")).toBe(
        false,
      );
    });

    expect(fetchReadiness).toHaveBeenCalledOnce();
    expect(
      container.querySelector('[data-notice="provider-status-unavailable"]'),
    ).toBeNull();
  });

  it("keeps readiness copy when a blocked send coincides with a failed model list", async () => {
    const composerRef = createRef<TiptapComposerHandle>();
    const fetchReadiness = vi.fn(async () => "unavailable" as const);
    await renderOwnCatalog({
      readiness: "unavailable",
      catalogError: true,
      modelStatusChecksEnabled: true,
      composerRef,
      fetchAgentEngineConfiguredState: fetchReadiness,
    });

    await act(async () => {
      expect(await composerRef.current!.submitWithText("Try again")).toBe(
        false,
      );
    });

    expect(fetchReadiness).toHaveBeenCalledOnce();
    const readinessNotice = container.querySelector<HTMLElement>(
      '[data-notice="provider-status-unavailable"]',
    );
    expect(readinessNotice).not.toBeNull();
    expect(readinessNotice?.textContent).toContain(
      "agentChat.setup.providerStatusUnavailable",
    );
    expect(modelListNotice()).toBeNull();
  });

  it("keeps the prompt editable before connecting when the host owns the card", async () => {
    await render({
      readiness: "missing",
      configured: false,
      showMissingApiKeySetup: false,
      hideProviderStatusNotice: true,
    });

    expect(card()).toBeNull();
    expect(editor()?.getAttribute("contenteditable")).toBe("true");
  });

  it("points a click on the closed prompt at the setup card", async () => {
    await render({ readiness: "unknown", configured: false });

    await act(async () => {
      editor()!.click();
    });

    expect(card()?.dataset.bounce).toBe("1");
  });

  it("points repeated clicks on the field at the setup card", async () => {
    await render({ readiness: "missing", configured: false });
    const frame = container.querySelector<HTMLElement>(
      '[data-agent-composer-slot="area"]',
    )!;
    await act(async () => {
      frame.click();
    });
    expect(card()?.dataset.bounce).toBe("1");

    await act(async () => {
      frame.click();
    });
    expect(card()?.dataset.bounce).toBe("2");
  });

  it("keeps the prompt open once readiness says AI is configured", async () => {
    await render({ readiness: "configured", configured: false });

    expect(card()).toBeNull();
    expect(editor()?.getAttribute("contenteditable")).toBe("true");
  });

  it("keeps the prompt open when only the selected model's provider is unconnected", async () => {
    const onRequired = vi.fn();
    await render({
      readiness: "unknown",
      configured: false,
      otherProviderConfigured: true,
      onModelConnectionRequiredChange: onRequired,
    });

    expect(card()).toBeNull();
    expect(editor()?.getAttribute("contenteditable")).toBe("true");
    expect(onRequired).not.toHaveBeenCalledWith(true);
  });

  it("keeps the prompt open when the model catalog failed to load", async () => {
    const onRequired = vi.fn();
    await render({
      readiness: "unavailable",
      configured: false,
      catalogFailed: true,
      onModelConnectionRequiredChange: onRequired,
    });

    expect(card()).toBeNull();
    expect(editor()?.getAttribute("contenteditable")).toBe("true");
    expect(onRequired).not.toHaveBeenCalledWith(true);
  });

  it("keeps the prompt open while the model list has a connected provider", async () => {
    await render({ readiness: "unknown", configured: true });

    expect(card()).toBeNull();
    expect(editor()?.getAttribute("contenteditable")).toBe("true");
  });
});

async function renderOwnCatalog({
  readiness,
  catalogError,
  hideProviderStatusNotice,
  modelStatusChecksEnabled,
  composerRef,
  fetchAgentEngineConfiguredState,
}: {
  readiness: ComposerAgentEngineState;
  catalogError: boolean;
  hideProviderStatusNotice?: boolean;
  modelStatusChecksEnabled?: boolean;
  composerRef?: Ref<TiptapComposerHandle>;
  fetchAgentEngineConfiguredState?: () => Promise<"unavailable">;
}) {
  await act(async () => {
    root.render(
      <ComposerRuntimeAdaptersProvider
        adapters={{
          models: {
            useChatModels: () => ({
              selectedModel: "example-model",
              selectedEngine: "anthropic",
              selectedEffort: "high",
              availableModels: [],
              isLoading: false,
              isError: catalogError,
              onModelChange: vi.fn(),
              onEffortChange: vi.fn(),
            }),
            useAgentEngineConfigured: () => ({
              missing: readiness === "missing",
              state: readiness,
            }),
            ...(fetchAgentEngineConfiguredState
              ? { fetchAgentEngineConfiguredState }
              : {}),
            BuilderSetupCard: SetupCard,
          },
        }}
      >
        <PromptComposer
          hideProviderStatusNotice={hideProviderStatusNotice}
          autoFocus={false}
          onSubmit={vi.fn()}
          requireAgentEngine
          modelStatusChecksEnabled={modelStatusChecksEnabled ?? false}
          composerRef={composerRef}
          onConnectProvider={vi.fn()}
          includeDefaultMentionSearch={false}
          includeDefaultSlashSkills={false}
          voiceEnabled={false}
        />
      </ComposerRuntimeAdaptersProvider>,
    );
  });
}

const modelListNotice = () =>
  container.querySelector<HTMLElement>(
    '[data-notice="model-list-unavailable"]',
  );
const modelButton = () =>
  container.querySelector<HTMLElement>(
    '[data-agent-composer-slot="model-button"]',
  );

describe("PromptComposer with its own model catalog", () => {
  it("reports an unreadable catalog with a retry instead of asking to connect", async () => {
    await renderOwnCatalog({ readiness: "configured", catalogError: true });

    expect(card()).toBeNull();
    expect(modelListNotice()?.textContent).toContain(
      "agentChat.setup.modelListUnavailable",
    );
    expect(modelButton()?.textContent).not.toContain("Connect agent");

    const refresh = vi.fn();
    window.addEventListener("agent-engine:configured-changed", refresh);
    try {
      await act(async () => {
        modelListNotice()?.querySelector<HTMLButtonElement>("button")?.click();
      });
    } finally {
      window.removeEventListener("agent-engine:configured-changed", refresh);
    }
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("still reports an unreadable catalog when the host labels the provider status", async () => {
    await renderOwnCatalog({
      readiness: "unavailable",
      catalogError: true,
      hideProviderStatusNotice: true,
    });

    expect(modelListNotice()?.textContent).toContain(
      "agentChat.setup.modelListUnavailable",
    );
    expect(modelListNotice()?.querySelector("button")).not.toBeNull();
  });

  it("reads an empty catalog that loaded as nothing connected", async () => {
    await renderOwnCatalog({ readiness: "configured", catalogError: false });

    expect(modelListNotice()).toBeNull();
    expect(modelButton()?.textContent).toContain("Connect agent");
  });

  it("keeps the setup card when readiness confirms nothing is connected", async () => {
    await renderOwnCatalog({ readiness: "missing", catalogError: true });

    expect(card()).not.toBeNull();
    expect(modelListNotice()).toBeNull();
    expect(modelButton()).toBeNull();
  });
});
