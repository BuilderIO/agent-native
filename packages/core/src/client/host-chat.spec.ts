// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sendToAgentChat } from "./agent-chat.js";
import {
  getHostChat,
  HOST_CHAT_ATTRIBUTE,
  HOST_CHAT_CHANGE_EVENT,
  HOST_CHAT_ERROR_EVENT,
  type HostChatError,
} from "./host-chat.js";

function markDesktop() {
  document.documentElement.setAttribute(HOST_CHAT_ATTRIBUTE, "desktop");
  window.dispatchEvent(new Event(HOST_CHAT_CHANGE_EVENT));
}

describe("host chat", () => {
  let posted: Array<{ type?: string; data?: Record<string, unknown> }> = [];
  const errors: HostChatError[] = [];
  const panelOpens = vi.fn();
  const onError = (event: Event) =>
    errors.push((event as CustomEvent<HostChatError>).detail);

  beforeEach(() => {
    vi.useFakeTimers();
    posted = [];
    errors.length = 0;
    vi.spyOn(window, "postMessage").mockImplementation((data: unknown) => {
      posted.push(data as (typeof posted)[number]);
    });
    window.addEventListener(HOST_CHAT_ERROR_EVENT, onError);
    window.addEventListener("agent-panel:open", panelOpens);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.removeEventListener(HOST_CHAT_ERROR_EVENT, onError);
    window.removeEventListener("agent-panel:open", panelOpens);
    vi.useRealTimers();
  });

  it("keeps the in-app chat while no host marks the page", () => {
    expect(getHostChat()).toBeNull();
  });

  it("sends prompts to the desktop chat and reports when nothing answers", async () => {
    markDesktop();
    expect(getHostChat()).toBe("desktop");

    sendToAgentChat({
      message: "Summarize this note",
      context: "note 42",
      submit: true,
      model: "local-only-model",
    });
    await vi.advanceTimersByTimeAsync(0);
    const submit = posted.find(
      (data) => data?.type === "agentNative.submitChat",
    );
    expect(submit?.data).toMatchObject({
      message: "Summarize this note",
      context: "note 42",
      submit: true,
    });
    expect(submit?.data).not.toHaveProperty("model");
    expect(panelOpens).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(5000);
    expect(errors).toEqual([{ reason: "host-unavailable", partial: false }]);
  });

  it("does not report an error when the desktop takes the prompt", async () => {
    markDesktop();
    sendToAgentChat({ message: "Write a follow-up", submit: true });
    await vi.advanceTimersByTimeAsync(0);
    const id = posted.find((data) => data?.type === "agentNative.submitChat")
      ?.data?.submitMessageId;
    window.dispatchEvent(
      new CustomEvent("agentNative.chatSubmitResult", {
        detail: { submitMessageId: id, delivered: true },
      }),
    );
    await vi.advanceTimersByTimeAsync(6000);
    expect(errors).toEqual([]);
  });
});
