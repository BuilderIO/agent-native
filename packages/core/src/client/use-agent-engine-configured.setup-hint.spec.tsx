// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AgentChatAiSetupRequiredError,
  ensureAgentEngineReadiness,
  getAgentEngineReadiness,
  requireAgentEngineConfiguredForDispatch,
  resetAgentEngineReadinessForTests,
} from "./agent-engine-readiness.js";
import { invalidateClientStatusRequests } from "./client-status-requests.js";
import { useAgentEngineConfigured } from "./use-agent-engine-configured.js";

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" },
  });
}

async function flushAfterPaint() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("agent setup hint", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    resetAgentEngineReadinessForTests();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    resetAgentEngineReadinessForTests();
    invalidateClientStatusRequests();
    vi.unstubAllGlobals();
  });

  it("reports unavailable but keeps the setup hint when a refresh after missing cannot be answered", async () => {
    let statusChecks = 0;
    let answer: () => Response = () =>
      jsonResponse({ configured: false, chatEligible: false });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        statusChecks += 1;
        return answer();
      }),
    );
    const dispatchResults: unknown[] = [];

    function SetupHost() {
      const status = useAgentEngineConfigured();
      return (
        <div>
          <output
            data-state={status.state}
            data-missing={String(status.missing)}
            data-can-chat={String(status.canChat)}
            data-setup-hint={String(status.setupHint)}
          />
          {!status.canChat && status.setupHint ? (
            <button
              type="button"
              data-connect
              onClick={() =>
                window.dispatchEvent(
                  new Event("agent-engine:configured-changed"),
                )
              }
            >
              Connect
            </button>
          ) : null}
        </div>
      );
    }
    const readState = () => {
      const output = container.querySelector("output");
      return {
        state: output?.dataset.state,
        missing: output?.dataset.missing,
        canChat: output?.dataset.canChat,
        setupHint: output?.dataset.setupHint,
      };
    };

    await act(async () => {
      root.render(<SetupHost />);
    });
    await flushAfterPaint();
    expect(readState()).toEqual({
      state: "missing",
      missing: "true",
      canChat: "false",
      setupHint: "true",
    });
    expect(container.querySelector("[data-connect]")).not.toBeNull();

    answer = () => new Response("Unavailable", { status: 503 });
    const checksBeforeRefresh = statusChecks;
    await act(async () => {
      window.dispatchEvent(new Event("agent-engine:configured-changed"));
      await Promise.resolve();
      await Promise.resolve();
      dispatchResults.push(await ensureAgentEngineReadiness());
    });

    expect(statusChecks).toBeGreaterThan(checksBeforeRefresh);
    expect(dispatchResults).toEqual(["unavailable"]);
    await expect(
      requireAgentEngineConfiguredForDispatch(),
    ).rejects.toMatchObject({
      name: AgentChatAiSetupRequiredError.name,
      state: "unavailable",
    });
    expect(getAgentEngineReadiness()).toBe("unavailable");
    expect(readState()).toEqual({
      state: "unavailable",
      missing: "false",
      canChat: "false",
      setupHint: "true",
    });
    expect(container.querySelector("[data-connect]")).not.toBeNull();

    answer = () => jsonResponse({ configured: true, chatEligible: true });
    await act(async () => {
      container.querySelector<HTMLButtonElement>("[data-connect]")?.click();
      await vi.waitFor(() =>
        expect(getAgentEngineReadiness()).toBe("configured"),
      );
    });
    expect(readState()).toEqual({
      state: "configured",
      missing: "false",
      canChat: "true",
      setupHint: "false",
    });
    expect(container.querySelector("[data-connect]")).toBeNull();
  });

  it("does not show a setup hint when the first readiness answer is unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Unavailable", { status: 503 })),
    );
    function HintProbe() {
      const status = useAgentEngineConfigured();
      return (
        <output
          data-state={status.state}
          data-setup-hint={String(status.setupHint)}
        />
      );
    }

    await act(async () => {
      root.render(<HintProbe />);
    });
    await act(async () => {
      await expect(ensureAgentEngineReadiness()).resolves.toBe("unavailable");
    });

    const output = container.querySelector("output");
    expect(output?.dataset.state).toBe("unavailable");
    expect(output?.dataset.setupHint).toBe("false");
  });
});
