// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ensureAgentEngineReadiness,
  getAgentEngineReadinessAnswerRevision,
  getAgentEngineSetupHint,
  rememberAgentEngineSetupRefusal,
  resetAgentEngineReadinessForTests,
} from "./agent-engine-readiness.js";
import { invalidateClientStatusRequests } from "./client-status-requests.js";
import { useAgentEngineConfigured } from "./use-agent-engine-configured.js";

describe("server setup refusal", () => {
  let container: HTMLDivElement;
  let root: Root;
  let answer: () => Response;
  const chatSource = { credentials: "include" as const };

  function HostPage() {
    const status = useAgentEngineConfigured();
    return (
      <output
        data-state={status.state}
        data-setup-hint={String(status.setupHint)}
      />
    );
  }
  const hostPage = () => {
    const output = container.querySelector("output");
    return {
      state: output?.dataset.state,
      setupHint: output?.dataset.setupHint,
    };
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => answer()),
    );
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

  it("raises the host page's setup hint when the recheck after a refusal is unanswered", async () => {
    answer = () => Response.json({ configured: true, chatEligible: true });
    await act(async () => {
      root.render(<HostPage />);
      await ensureAgentEngineReadiness();
    });
    expect(hostPage()).toEqual({ state: "configured", setupHint: "false" });

    answer = () => new Response("Unavailable", { status: 503 });
    const revision = getAgentEngineReadinessAnswerRevision(chatSource);
    await act(async () => {
      rememberAgentEngineSetupRefusal(chatSource);
      window.dispatchEvent(new CustomEvent("agent-chat:missing-api-key"));
      await Promise.resolve();
      await ensureAgentEngineReadiness();
    });

    expect(hostPage()).toEqual({ state: "unavailable", setupHint: "true" });
    expect(getAgentEngineReadinessAnswerRevision(chatSource)).toBe(revision);
  });

  it("updates a host page that was already waiting on an unreadable status", async () => {
    answer = () => new Response("Unavailable", { status: 503 });
    await act(async () => {
      root.render(<HostPage />);
      await ensureAgentEngineReadiness();
    });
    expect(hostPage()).toEqual({ state: "unavailable", setupHint: "false" });

    await act(async () => rememberAgentEngineSetupRefusal(chatSource));

    expect(hostPage()).toEqual({ state: "unavailable", setupHint: "true" });
  });

  it("drops the refusal once the status confirms AI is connected", async () => {
    answer = () => new Response("Unavailable", { status: 503 });
    await ensureAgentEngineReadiness();
    rememberAgentEngineSetupRefusal(chatSource);
    expect(getAgentEngineSetupHint()).toBe(true);

    answer = () => Response.json({ configured: true, chatEligible: true });
    await ensureAgentEngineReadiness({ fresh: true });
    answer = () => new Response("Unavailable", { status: 503 });
    await ensureAgentEngineReadiness({ fresh: true });

    expect(getAgentEngineSetupHint()).toBe(false);
  });
});
