// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as HostChatModule from "./host-chat.js";
import type { HostChatError } from "./host-chat.js";

const STORAGE_KEY = "agent-native:host-chat";

async function load(): Promise<typeof HostChatModule> {
  vi.resetModules();
  return import("./host-chat.js");
}

describe("desktop host chat", () => {
  const errors: HostChatError[] = [];
  const onError = (event: Event) =>
    errors.push((event as CustomEvent<HostChatError>).detail);
  let posted: Array<{ type?: string; data?: Record<string, unknown> }> = [];

  beforeEach(() => {
    vi.useFakeTimers();
    posted = [];
    errors.length = 0;
    window.sessionStorage.clear();
    document.documentElement.removeAttribute("data-agent-native-host-chat");
    vi.spyOn(window, "postMessage").mockImplementation((data: unknown) => {
      posted.push(data as (typeof posted)[number]);
    });
    window.addEventListener("agentNative.hostChatError", onError);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.removeEventListener("agentNative.hostChatError", onError);
    vi.useRealTimers();
  });

  function answer(detail: Record<string, unknown>) {
    const sent = posted.find((data) => data.type === "agentNative.submitChat");
    window.dispatchEvent(
      new CustomEvent("agentNative.chatSubmitResult", {
        detail: { submitMessageId: sent?.data?.submitMessageId, ...detail },
      }),
    );
  }

  it("keeps the desktop host across a reload through session storage", async () => {
    window.sessionStorage.setItem(STORAGE_KEY, "desktop");
    const hostChat = await load();
    expect(hostChat.getHostChat()).toBe("desktop");
    expect(hostChat.isEmbeddedInHostChat()).toBe(true);
    expect(
      document.documentElement.getAttribute(hostChat.HOST_CHAT_ATTRIBUTE),
    ).toBe("desktop");
  });

  it("latches the bridge's marker into session storage and tells subscribers", async () => {
    const hostChat = await load();
    expect(hostChat.getHostChat()).toBeNull();
    document.documentElement.setAttribute(
      hostChat.HOST_CHAT_ATTRIBUTE,
      "desktop",
    );
    window.dispatchEvent(new Event(hostChat.HOST_CHAT_CHANGE_EVENT));
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBe("desktop");
    expect(hostChat.getHostChat()).toBe("desktop");
  });

  it("ignores a stored or marked desktop host inside a nested frame", async () => {
    window.sessionStorage.setItem(STORAGE_KEY, "desktop");
    vi.spyOn(window, "top", "get").mockReturnValue({} as Window);
    const hostChat = await load();
    expect(hostChat.getHostChat()).toBeNull();
  });

  it("treats a cross-origin top as a nested frame", async () => {
    window.sessionStorage.setItem(STORAGE_KEY, "desktop");
    vi.spyOn(window, "top", "get").mockImplementation(() => {
      throw new Error("cross-origin");
    });
    const hostChat = await load();
    expect(hostChat.getHostChat()).toBeNull();
  });

  it("reports a host error and sends nothing without a host", async () => {
    const hostChat = await load();
    const result = await hostChat.submitToHostChat({ message: "Hi" });
    expect(result).toEqual({ delivered: false, reason: "host-unavailable" });
    expect(errors).toEqual([{ reason: "host-unavailable", partial: false }]);
    expect(posted).toEqual([]);
  });

  it("drops an empty prompt without an error", async () => {
    window.sessionStorage.setItem(STORAGE_KEY, "desktop");
    const hostChat = await load();
    const result = await hostChat.submitToHostChat({ message: "   " });
    expect(result).toEqual({ delivered: false, reason: "empty" });
    expect(errors).toEqual([]);
    expect(posted).toEqual([]);
  });

  it("posts the full desktop payload and reports the desktop's refusal", async () => {
    window.sessionStorage.setItem(STORAGE_KEY, "desktop");
    const hostChat = await load();
    const pending = hostChat.submitToHostChat({
      message: "Draft a reply",
      context: "thread 3",
      contextLabel: "Thread",
      submit: false,
      background: true,
      openSidebar: false,
      tabId: "tab-4",
      submitMessageId: "submit-fixed",
    });
    expect(posted).toEqual([
      {
        type: "agentNative.submitChat",
        data: {
          message: "Draft a reply",
          context: "thread 3",
          contextLabel: "Thread",
          submit: false,
          background: true,
          openSidebar: false,
          tabId: "tab-4",
          submitMessageId: "submit-fixed",
        },
      },
    ]);
    window.dispatchEvent(
      new CustomEvent("agentNative.chatSubmitResult", {
        detail: { submitMessageId: "other", delivered: true },
      }),
    );
    answer({ delivered: false, reason: "composer-unavailable" });
    await expect(pending).resolves.toEqual({
      delivered: false,
      reason: "composer-unavailable",
    });
    expect(errors).toEqual([
      { reason: "composer-unavailable", partial: false },
    ]);
  });

  it("names a refusal without a reason as rejected", async () => {
    window.sessionStorage.setItem(STORAGE_KEY, "desktop");
    const hostChat = await load();
    const pending = hostChat.submitToHostChat({ message: "Hi" });
    expect(posted[0]?.data).toMatchObject({ submit: true });
    expect(posted[0]?.data).not.toHaveProperty("context");
    expect(posted[0]?.data).not.toHaveProperty("openSidebar");
    answer({ delivered: false });
    await expect(pending).resolves.toEqual({
      delivered: false,
      reason: "host-rejected",
    });
  });

  it("sends the text and says the desktop dropped the attachments", async () => {
    window.sessionStorage.setItem(STORAGE_KEY, "desktop");
    const hostChat = await load();
    const pending = hostChat.submitToHostChat({
      message: "Describe this",
      images: ["data:image/png;base64,iVBORw0KGgo="],
    });
    answer({ delivered: true });
    await expect(pending).resolves.toEqual({ delivered: true });
    expect(errors).toEqual([
      { reason: "attachments-unsupported", partial: true },
    ]);
  });

  it("does not warn about attachments that are only shown, not sent", async () => {
    window.sessionStorage.setItem(STORAGE_KEY, "desktop");
    const hostChat = await load();
    const pending = hostChat.submitToHostChat({
      message: "Describe this",
      attachments: [{ type: "file", name: "a.pdf", displayOnly: true }],
    });
    answer({ delivered: true });
    await expect(pending).resolves.toEqual({ delivered: true });
    expect(errors).toEqual([]);
  });
});
