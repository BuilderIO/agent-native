// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PromptComposer } from "./PromptComposer.js";
import {
  ComposerRuntimeAdaptersProvider,
  type ComposerAgentEngineState,
} from "./runtime-adapters.js";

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

function SetupCard({ bouncePulse }: { bouncePulse?: number }) {
  return <div data-testid="setup-card" data-bounce={bouncePulse ?? 0} />;
}

async function render({
  readiness,
  configured,
  otherProviderConfigured = false,
  catalogFailed = false,
  modelListUnavailable = false,
  onRetryModelList,
  onModelConnectionRequiredChange,
}: {
  readiness: ComposerAgentEngineState;
  configured: boolean;
  otherProviderConfigured?: boolean;
  catalogFailed?: boolean;
  modelListUnavailable?: boolean;
  onRetryModelList?: () => void;
  onModelConnectionRequiredChange?: (required: boolean) => void;
}) {
  await act(async () => {
    root.render(
      <ComposerRuntimeAdaptersProvider
        adapters={{
          models: {
            useAgentEngineConfigured: () => ({
              missing: readiness === "missing",
              state: readiness,
            }),
            BuilderSetupCard: SetupCard,
          },
        }}
      >
        <PromptComposer
          autoFocus={false}
          onSubmit={vi.fn()}
          requireAgentEngine
          modelStatusChecksEnabled={false}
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
          modelListUnavailable={modelListUnavailable}
          onRetryModelList={onRetryModelList}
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

  it("lets the setup card own recovery when readiness is unavailable", async () => {
    await render({ readiness: "unavailable", configured: false });
    expect(card()).not.toBeNull();
    expect(container.textContent).not.toContain(
      "agentChat.setup.providerStatusUnavailable",
    );
    expect(
      container.querySelector('[data-notice="provider-status-unavailable"]'),
    ).toBeNull();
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

  it("removes a setup card inferred from an unconfigured catalog when refresh fails", async () => {
    const retry = vi.fn();
    await render({ readiness: "unknown", configured: false });
    expect(card()).not.toBeNull();
    await render({
      readiness: "unknown",
      configured: false,
      modelListUnavailable: true,
      onRetryModelList: retry,
    });
    expect(card()).toBeNull();
    expect(editor()?.getAttribute("contenteditable")).toBe("true");
    const trigger = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="model-button"]',
    )!;
    await act(async () => trigger.click());
    const menu = document.querySelector<HTMLElement>('[role="menu"]')!;
    expect(menu.textContent).toContain("Couldn't load models.");
    expect(menu.textContent).not.toContain("Add your own keys");
  });

  it("offers retry when its model adapter cannot load the catalog", async () => {
    const retry = vi.fn();
    await act(async () => {
      root.render(
        <ComposerRuntimeAdaptersProvider
          adapters={{
            models: {
              useChatModels: () => ({
                selectedModel: "example-model",
                selectedEngine: "anthropic",
                selectedEffort: "auto",
                availableModels: [],
                isLoading: false,
                catalogUnavailable: true,
                refreshEngines: retry,
                onModelChange: vi.fn(),
                onEffortChange: vi.fn(),
              }),
            },
          }}
        >
          <PromptComposer
            autoFocus={false}
            onSubmit={vi.fn()}
            onConnectProvider={vi.fn()}
            includeDefaultMentionSearch={false}
            includeDefaultSlashSkills={false}
            voiceEnabled={false}
          />
        </ComposerRuntimeAdaptersProvider>,
      );
    });
    const trigger = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="model-button"]',
    )!;
    await act(async () => trigger.click());
    const menu = document.querySelector<HTMLElement>('[role="menu"]')!;
    expect(menu.textContent).toContain("Couldn't load models.");
    expect(menu.textContent).not.toContain("Add your own keys");
    const retryItem = Array.from(
      menu.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent?.includes("Retry"))!;
    await act(async () => retryItem.click());
    expect(retry).toHaveBeenCalledTimes(1);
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
}: {
  readiness: ComposerAgentEngineState;
  catalogError: boolean;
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
            BuilderSetupCard: SetupCard,
          },
        }}
      >
        <PromptComposer
          autoFocus={false}
          onSubmit={vi.fn()}
          requireAgentEngine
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
