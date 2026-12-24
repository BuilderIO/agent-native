// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { PromptComposer } from "./PromptComposer.js";
import { ComposerRuntimeAdaptersProvider } from "./runtime-adapters.js";

it("links an unavailable provider check to Model settings without submitting the draft", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("", { status: 200 })),
  );
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const onSubmit = vi.fn();
  try {
    await act(async () => {
      root.render(
        <ComposerRuntimeAdaptersProvider
          adapters={{
            models: {
              useAgentEngineConfigured: () => ({
                state: "unavailable",
                missing: false,
              }),
              fetchAgentEngineConfiguredState: async () =>
                "unavailable" as const,
              ProviderSettingsLink: () => <a href="/settings/model">Model</a>,
            },
          }}
        >
          <PromptComposer
            onSubmit={onSubmit}
            initialText="Keep my draft"
            initialTextKey="gate"
            showModelSelector={false}
            requireAgentEngine
            includeDefaultSlashSkills={false}
          />
        </ComposerRuntimeAdaptersProvider>,
      );
    });
    const send = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="send-button"]',
    );
    if (!send) throw new Error("Missing send button");
    await act(async () => {
      send.click();
    });
    const links = container.querySelectorAll(
      '[data-notice="provider-status-unavailable"] a[href="/settings/model"]',
    );
    expect(links).toHaveLength(1);
    expect(links[0]?.textContent).toBe("Model");
    expect(
      container.querySelector('[contenteditable="true"]')?.textContent,
    ).toBe("Keep my draft");
    expect(onSubmit).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
