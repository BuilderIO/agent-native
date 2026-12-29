import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const parentPostMessageSpy = vi.fn();
const selfPostMessageSpy = vi.fn();
const windowListeners = new Map<
  string,
  Set<EventListenerOrEventListenerObject>
>();
const addEventListenerSpy = vi.fn(
  (type: string, listener: EventListenerOrEventListenerObject) => {
    const listeners = windowListeners.get(type) ?? new Set();
    listeners.add(listener);
    windowListeners.set(type, listeners);
  },
);
const removeEventListenerSpy = vi.fn(
  (type: string, listener: EventListenerOrEventListenerObject) => {
    windowListeners.get(type)?.delete(listener);
  },
);
const dispatchEventSpy = vi.fn((event: Event) => {
  for (const listener of windowListeners.get(event.type) ?? []) {
    if (typeof listener === "function") listener(event);
    else listener.handleEvent(event);
  }
  return true;
});
const fetchSpy = vi.fn((_url?: unknown, _init?: RequestInit) =>
  Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve("") }),
);
const frameState = vi.hoisted(() => ({ inBuilderFrame: false }));
const parentFrameState = vi.hoisted(() => ({ inFrame: false }));
const sendToBuilderChatMock = vi.hoisted(() => vi.fn());
const sendMcpAppHostMessageMock = vi.hoisted(() => vi.fn(() => false));
const isOpenAiMcpAppHostMock = vi.hoisted(() => vi.fn(() => false));

vi.mock("./builder-frame.js", () => ({
  isInBuilderFrame: () => frameState.inBuilderFrame,
  isTrustedBuilderMessage: () => false,
  sendToBuilderChat: sendToBuilderChatMock,
}));

vi.mock("./frame.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./frame.js")>()),
  isInFrame: () => parentFrameState.inFrame,
}));

vi.mock("./mcp-app-host.js", () => ({
  isOpenAiMcpAppHost: isOpenAiMcpAppHostMock,
  isMcpAppWidgetEmbed: () => false,
  useIsMcpAppWidgetEmbed: () => false,
  sendMcpAppHostMessage: sendMcpAppHostMessageMock,
}));

const trackEventMock = vi.hoisted(() => vi.fn());
vi.mock("./analytics.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./analytics.js")>()),
  trackEvent: trackEventMock,
}));

const windowStub = {
  parent: { postMessage: parentPostMessageSpy },
  addEventListener: addEventListenerSpy,
  removeEventListener: removeEventListenerSpy,
  dispatchEvent: dispatchEventSpy,
  postMessage: selfPostMessageSpy,
  setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args),
  clearTimeout: (timer: ReturnType<typeof setTimeout>) => clearTimeout(timer),
  location: {
    origin: "http://localhost:3000",
    hostname: "localhost",
    pathname: "/",
    search: "",
  },
};
vi.stubGlobal("window", windowStub);
vi.stubGlobal("fetch", fetchSpy);

const {
  _resetAgentChatContextForTests,
  _resetAgentChatSubmitBufferForTests,
  addContextToAgentChat,
  claimAgentChatSubmit,
  clearAgentChatContext,
  drainBufferedAgentChatSubmits,
  filterAgentChatContextItems,
  formatAgentChatContextItemsForPrompt,
  generateTabId,
  getAgentChatContextState,
  getAgentChatSubmitTarget,
  insertAgentComposerReference,
  listAgentChatContext,
  normalizeAgentComposerReference,
  nextAgentChatStagingId,
  parseSubmitChatMessage,
  publishAgentChatContextItems,
  refreshAgentChatContext,
  removeAgentChatContextItem,
  removeAgentChatContextItemAndPersist,
  reportAgentChatSubmitResult,
  reportAgentChatSubmitTarget,
  sendToAgentChat,
  sendToAgentChatAndConfirm,
  setAgentChatContextItem,
  setAgentChatContextItemAndPersist,
  setContextToAgentChat,
  subscribeAgentChatContext,
} = await import("./agent-chat.js");
const { _resetEmbedAuthForTests } = await import("./embed-auth.js");

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

function createMemoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: vi.fn(() => values.clear()),
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    key: vi.fn((index: number) => Array.from(values.keys())[index] ?? null),
    removeItem: vi.fn((key: string) => {
      values.delete(key);
    }),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
  };
}

describe("sendToAgentChat", () => {
  beforeEach(() => {
    windowListeners.clear();
    frameState.inBuilderFrame = false;
    parentFrameState.inFrame = false;
    (window as unknown as { parent: unknown }).parent = {
      postMessage: parentPostMessageSpy,
    };
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: createMemoryStorage(),
    });
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      value: createMemoryStorage(),
    });
    parentPostMessageSpy.mockClear();
    selfPostMessageSpy.mockClear();
    dispatchEventSpy.mockClear();
    sendToBuilderChatMock.mockClear();
    sendMcpAppHostMessageMock.mockClear();
    sendMcpAppHostMessageMock.mockReturnValue(false);
    isOpenAiMcpAppHostMock.mockReturnValue(false);
    fetchSpy.mockClear();
    window.location.search = "";
    window.localStorage?.clear();
    window.sessionStorage?.clear();
    _resetEmbedAuthForTests();
    _resetAgentChatContextForTests();
    _resetAgentChatSubmitBufferForTests();
  });

  afterEach(async () => {
    vi.useRealTimers();
    // Sends the save a synchronous context change queued, so a later test's
    // persisted write, which waits behind it, isn't handed its response.
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flushMicrotasks();
  });

  it("returns a non-empty tabId string", () => {
    const tabId = sendToAgentChat({ message: "hello" });
    expect(typeof tabId).toBe("string");
    expect(tabId.length).toBeGreaterThan(0);
  });

  it("includes tabId in the postMessage payload", () => {
    const tabId = sendToAgentChat({ message: "hello" });
    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    const payload = parentPostMessageSpy.mock.calls[0][0];
    expect(payload.type).toBe("agentNative.submitChat");
    expect(payload.data.tabId).toBe(tabId);
    expect(payload.data.message).toBe("hello");
  });

  it("preserves integration handoff references and rejects malformed references", () => {
    const reference = {
      type: "mention" as const,
      path: "github",
      name: "GitHub",
      source: "workspace-integration",
      refType: "integration",
      refId: "github",
    };
    sendToAgentChat({ message: "Use GitHub", references: [reference] });
    const payload = parentPostMessageSpy.mock.calls[0][0];
    expect(
      parseSubmitChatMessage({
        data: payload,
        origin: window.location.origin,
      } as MessageEvent)?.references,
    ).toEqual([reference]);
    expect(() =>
      parseSubmitChatMessage({
        data: {
          ...payload,
          data: {
            ...payload.data,
            references: [{ ...reference, type: "unsupported" }],
          },
        },
      } as MessageEvent),
    ).toThrow();
  });

  it("carries usageLabel through the postMessage payload and back out", () => {
    sendToAgentChat({
      message: "enrich this record",
      usageLabel: "crm:enrich",
    });
    const payload = parentPostMessageSpy.mock.calls[0][0];
    expect(payload.data.usageLabel).toBe("crm:enrich");

    const parsed = parseSubmitChatMessage({
      data: payload,
    } as MessageEvent);
    expect(parsed?.usageLabel).toBe("crm:enrich");
  });

  it("carries an explicit existing chat target through the bridge", () => {
    sendToAgentChat({
      message: "Continue the original run",
      targetTabId: "generation-tab",
    });
    const payload = parentPostMessageSpy.mock.calls[0][0];
    const parsed = parseSubmitChatMessage({
      data: payload,
      origin: window.location.origin,
    } as MessageEvent);

    expect(payload.data.targetTabId).toBe("generation-tab");
    expect(parsed?.targetTabId).toBe("generation-tab");
  });

  it("carries a queued submission expiry through the bridge", () => {
    const submissionExpiresAt = Date.now() + 20_000;
    sendToAgentChat({ message: "Create a deck", submissionExpiresAt });
    const payload = parentPostMessageSpy.mock.calls[0][0];
    const parsed = parseSubmitChatMessage({
      data: payload,
      origin: window.location.origin,
    } as MessageEvent);

    expect(payload.data.submissionExpiresAt).toBe(submissionExpiresAt);
    expect(parsed?.submissionExpiresAt).toBe(submissionExpiresAt);
  });

  it("carries a bounded action scope through the postMessage payload", () => {
    sendToAgentChat({
      message: "Draft a reply",
      actionScope: { kind: "content-comment-ai", requestId: "request-1" },
    });
    const payload = parentPostMessageSpy.mock.calls[0][0];
    const parsed = parseSubmitChatMessage({
      data: payload,
      origin: window.location.origin,
    } as MessageEvent);

    expect(parsed?.actionScope).toEqual({
      kind: "content-comment-ai",
      requestId: "request-1",
    });
  });

  it("carries a prefill context chip label through the postMessage payload", () => {
    sendToAgentChat({
      message: "Tell me more",
      context: '{"movieId":969681}',
      contextLabel: "Spider-Man: Brand New Day",
      submit: false,
    });
    const payload = parentPostMessageSpy.mock.calls[0][0];
    const parsed = parseSubmitChatMessage({
      data: payload,
      origin: window.location.origin,
    } as MessageEvent);

    expect(parsed?.contextLabel).toBe("Spider-Man: Brand New Day");
    expect(parsed?.context).toBe('{"movieId":969681}');
  });

  it("restaging stamps a fresh staging identity over one the caller carried", () => {
    setAgentChatContextItem({
      key: "restage",
      title: "Restage",
      context: "first",
      stagingId: "carried",
    });

    const [item] = listAgentChatContext();
    expect(item.stagingId).toEqual(expect.any(String));
    expect(item.stagingId).not.toBe("carried");
  });

  it("gives every staging its own identity, even within one millisecond", () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000);
    try {
      const first = nextAgentChatStagingId();
      const second = nextAgentChatStagingId();
      expect(first).toEqual(expect.any(String));
      expect(second).not.toBe(first);
    } finally {
      now.mockRestore();
    }
  });

  it("gives the same clock reading in two page realms different staging identities", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000);
    try {
      const first = nextAgentChatStagingId();
      vi.resetModules();
      const otherRealm = await import("./agent-chat.js");
      expect(otherRealm.nextAgentChatStagingId()).not.toBe(first);
    } finally {
      now.mockRestore();
    }
  });

  it("rejects malformed and oversized action scopes", () => {
    expect(() =>
      sendToAgentChat({
        message: "Draft a reply",
        actionScope: { value: Number.NaN },
      }),
    ).toThrow("actionScope must contain only JSON values");
    expect(() =>
      sendToAgentChat({
        message: "Draft a reply",
        actionScope: { value: "x".repeat(9_000) },
      }),
    ).toThrow("actionScope must be at most 8192 bytes");
    expect(
      parseSubmitChatMessage({
        data: {
          type: "agentNative.submitChat",
          data: { message: "Draft a reply", actionScope: [] },
        },
      } as MessageEvent),
    ).toBeNull();
    expect(
      parseSubmitChatMessage({
        data: {
          type: "agentNative.submitChat",
          data: { message: "Create a deck", submissionExpiresAt: "soon" },
        },
      } as MessageEvent),
    ).toBeNull();
  });

  it("keeps approval keys only from this app's own documents", () => {
    const data = {
      type: "agentNative.submitChat",
      data: { message: "Approved.", approvedToolCalls: ["publish:{}"] },
    };
    expect(
      parseSubmitChatMessage({
        data,
        origin: window.location.origin,
      } as MessageEvent)?.approvedToolCalls,
    ).toEqual(["publish:{}"]);
    const fromParent = parseSubmitChatMessage({
      data,
      origin: "https://builder.io",
    } as MessageEvent);
    expect(fromParent?.message).toBe("Approved.");
    expect(fromParent?.approvedToolCalls).toBeUndefined();
  });

  it("drops a blank usageLabel instead of forwarding an empty label", () => {
    const parsed = parseSubmitChatMessage({
      data: {
        type: "agentNative.submitChat",
        data: { message: "hi", usageLabel: "   " },
      },
    } as MessageEvent);
    expect(parsed?.usageLabel).toBeUndefined();
  });

  it("carries approvedToolCalls through the postMessage payload and back out", () => {
    sendToAgentChat({
      message: "Approved.",
      approvedToolCalls: ["publish-release:{}"],
    });
    const payload = parentPostMessageSpy.mock.calls[0][0];
    expect(payload.data.approvedToolCalls).toEqual(["publish-release:{}"]);

    const parsed = parseSubmitChatMessage({
      data: payload,
      origin: window.location.origin,
    } as MessageEvent);
    expect(parsed?.approvedToolCalls).toEqual(["publish-release:{}"]);
  });

  it("keeps only non-empty string approval keys, capped, and verbatim", () => {
    const parse = (approvedToolCalls: unknown) =>
      parseSubmitChatMessage({
        data: {
          type: "agentNative.submitChat",
          data: { message: "Approved.", approvedToolCalls },
        },
        origin: window.location.origin,
      } as MessageEvent)?.approvedToolCalls;

    expect(parse(["a:{}", "", "   ", 7, null, { key: "b" }, " c:{} "])).toEqual(
      ["a:{}", " c:{} "],
    );
    expect(
      parse(Array.from({ length: 250 }, (_, index) => `k${index}`)),
    ).toHaveLength(200);
    expect(parse([])).toBeUndefined();
    expect(parse(["", 1])).toBeUndefined();
    expect(parse("a:{}")).toBeUndefined();
    expect(parse(undefined)).toBeUndefined();
  });

  it("includes submitted image data in the postMessage payload", () => {
    sendToAgentChat({
      message: "describe this image",
      images: ["data:image/png;base64,abc"],
      submit: true,
    });

    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    const payload = parentPostMessageSpy.mock.calls[0][0];
    expect(payload.data.images).toEqual(["data:image/png;base64,abc"]);
  });

  it("rehydrates hosted reference images into the submitted image sources", () => {
    const parsed = parseSubmitChatMessage({
      data: {
        type: "agentNative.submitChat",
        data: {
          message: "use these references",
          images: ["https://cdn.example.test/first.png"],
          referenceImagePaths: [
            "https://cdn.example.test/first.png",
            "https://cdn.example.test/second.png",
          ],
          uploadedReferenceImages: ["data:image/png;base64,abc"],
        },
      },
    } as MessageEvent);

    expect(parsed?.images).toEqual([
      "https://cdn.example.test/first.png",
      "https://cdn.example.test/second.png",
      "data:image/png;base64,abc",
    ]);
  });

  it("preserves the new-deck inline image and hosted reference payload", () => {
    const inlineImage = "data:image/png;base64,abc";
    const hostedImage = "https://cdn.example.test/source.png";
    const parsed = parseSubmitChatMessage({
      data: {
        type: "agentNative.submitChat",
        data: {
          message: "use this image as reference",
          images: [inlineImage],
          referenceImagePaths: [hostedImage],
        },
      },
    } as MessageEvent);

    expect(parsed?.images).toEqual([inlineImage, hostedImage]);
  });

  it("preserves lightweight attachment descriptors across the chat bridge", () => {
    const parsed = parseSubmitChatMessage({
      data: {
        type: "agentNative.submitChat",
        data: {
          message: "make a deck from this reference",
          attachments: [
            {
              type: "file",
              name: "reference.pdf",
              contentType: "application/pdf",
              displayOnly: true,
            },
            {
              type: "file",
              name: "pasted-text-1.txt",
              contentType: "text/plain",
              displayOnly: true,
              text: "outline",
            },
            {
              type: "file",
              name: "pasted-text-2.txt",
            },
          ],
        },
      },
    } as MessageEvent);

    expect(parsed?.attachments).toEqual([
      {
        type: "file",
        name: "reference.pdf",
        contentType: "application/pdf",
        displayOnly: true,
      },
      {
        type: "file",
        name: "pasted-text-1.txt",
        contentType: "text/plain",
        displayOnly: true,
        text: "outline",
      },
      {
        type: "file",
        name: "pasted-text-2.txt",
        displayOnly: true,
      },
    ]);
  });

  it("preserves display-only markers serialized under attachment metadata", () => {
    const parsed = parseSubmitChatMessage({
      data: {
        type: "agentNative.submitChat",
        data: {
          message: "make a deck from this reference",
          attachments: [
            {
              type: "file",
              name: "reference.pdf",
              contentType: "application/pdf",
              content: [],
              metadata: { displayOnly: true },
            },
          ],
        },
      },
    } as MessageEvent);

    expect(parsed?.attachments).toEqual([
      {
        type: "file",
        name: "reference.pdf",
        contentType: "application/pdf",
        displayOnly: true,
      },
    ]);
  });

  // oracle-change: the Agent/Plan picker is gone, so a stored exec mode no longer sets the request mode.
  it("ignores an exec mode stored by the retired Agent/Plan picker", () => {
    window.localStorage.setItem("agent-native-exec-mode", "plan");
    window.localStorage.setItem("agent-native-exec-mode:workspace-app", "plan");

    sendToAgentChat({
      message: "build this dashboard",
      submit: true,
    });

    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    const payload = parentPostMessageSpy.mock.calls[0][0];
    expect(payload.data.mode).toBeUndefined();
    expect(payload.data.requestMode).toBeUndefined();
  });

  it("sends an explicit submitted mode", () => {
    sendToAgentChat({
      message: "plan this dashboard",
      mode: "plan",
      submit: true,
    });

    const payload = parentPostMessageSpy.mock.calls[0][0];
    expect(payload.data.mode).toBe("plan");
    expect(payload.data.requestMode).toBe("plan");
  });

  it("opens the local sidebar before posting to a top-level chat listener", () => {
    vi.useFakeTimers();
    (window as unknown as { parent: unknown }).parent = window;

    const tabId = sendToAgentChat({
      message: "fix the layout overflow",
      submit: true,
    });

    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
    expect(dispatchEventSpy.mock.calls.map(([event]) => event.type)).toEqual([
      "agent-panel:set-mode",
      "agent-panel:open",
    ]);

    vi.runOnlyPendingTimers();

    expect(selfPostMessageSpy).toHaveBeenCalledOnce();
    const payload = selfPostMessageSpy.mock.calls[0][0];
    expect(payload.type).toBe("agentNative.submitChat");
    expect(payload.data.tabId).toBe(tabId);
    expect(payload.data.message).toBe("fix the layout overflow");
  });

  it("reuses the provided tabId instead of generating a new one", () => {
    const tabId = sendToAgentChat({ message: "hi", tabId: "my-custom-id" });
    expect(tabId).toBe("my-custom-id");
    const payload = parentPostMessageSpy.mock.calls[0][0];
    expect(payload.data.tabId).toBe("my-custom-id");
  });

  it("keeps content prompts inside the embedded app when mounted in Builder", () => {
    vi.useFakeTimers();
    frameState.inBuilderFrame = true;

    const tabId = sendToAgentChat({
      message: "create a dashboard",
      submit: true,
    });

    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(sendToBuilderChatMock).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();

    vi.runOnlyPendingTimers();

    expect(selfPostMessageSpy).toHaveBeenCalledOnce();
    const [payload, targetOrigin] = selfPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("http://localhost:3000");
    expect(payload.type).toBe("agentNative.submitChat");
    expect(payload.data.tabId).toBe(tabId);
    expect(payload.data.message).toBe("create a dashboard");
  });

  it("routes Builder-frame code prompts to Builder chat", () => {
    frameState.inBuilderFrame = true;

    sendToAgentChat({
      message: "change this app",
      context: "code context",
      submit: true,
      type: "code",
      mode: "plan",
    });

    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
    expect(sendToBuilderChatMock).toHaveBeenCalledWith({
      message: "change this app",
      context: "code context",
      submit: true,
      mode: "plan",
      requestMode: "plan",
    });
  });

  it("keeps a Builder-frame code approval continuation in the embedded app", () => {
    vi.useFakeTimers();
    frameState.inBuilderFrame = true;

    const tabId = sendToAgentChat({
      message: "Approved.",
      submit: true,
      type: "code",
      approvedToolCalls: ["publish-release:{}"],
    });

    expect(sendToBuilderChatMock).not.toHaveBeenCalled();
    expect(parentPostMessageSpy).not.toHaveBeenCalled();

    vi.runOnlyPendingTimers();

    expect(selfPostMessageSpy).toHaveBeenCalledOnce();
    const [payload, targetOrigin] = selfPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("http://localhost:3000");
    expect(payload.type).toBe("agentNative.submitChat");
    expect(payload.data.tabId).toBe(tabId);
    expect(payload.data.approvedToolCalls).toEqual(["publish-release:{}"]);
    expect(
      parseSubmitChatMessage({
        data: payload,
        origin: window.location.origin,
      } as MessageEvent)?.approvedToolCalls,
    ).toEqual(["publish-release:{}"]);
  });

  it("keeps code approval continuations on the code frame outside Builder", () => {
    sendToAgentChat({
      message: "Approved.",
      submit: true,
      type: "code",
      approvedToolCalls: ["publish-release:{}"],
    });

    expect(sendToBuilderChatMock).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    const [payload] = parentPostMessageSpy.mock.calls[0];
    expect(payload.data.approvedToolCalls).toEqual(["publish-release:{}"]);
  });

  it("prepares the local sidebar for silent background sends without opening it", () => {
    sendToAgentChat({
      message: "refresh quietly",
      submit: true,
      openSidebar: false,
    });

    const eventTypes = dispatchEventSpy.mock.calls.map(([event]) => event.type);
    expect(eventTypes).toContain("agent-panel:prepare");
    expect(eventTypes).not.toContain("agent-panel:open");
  });

  it("prepares the local sidebar for background tabs without opening it", () => {
    sendToAgentChat({
      message: "run in the background",
      submit: true,
      background: true,
    });

    const eventTypes = dispatchEventSpy.mock.calls.map(([event]) => event.type);
    expect(eventTypes).toContain("agent-panel:prepare");
    expect(eventTypes).not.toContain("agent-panel:open");
  });

  it("falls back to the MCP App wrapper relay when direct host messaging is unavailable", () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";

    const tabId = sendToAgentChat({
      message: "continue with this selection",
      context: "Selected item ids: a, b",
      submit: true,
    });

    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    expect(sendMcpAppHostMessageMock).toHaveBeenCalledWith({
      message: "continue with this selection",
      context: "Selected item ids: a, b",
    });
    const [payload, targetOrigin] = parentPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("*");
    expect(payload.type).toBe("agentNative.submitChat");
    expect(payload.data.tabId).toBe(tabId);
    expect(payload.data.message).toBe("continue with this selection");
    expect(payload.data.context).toBe("Selected item ids: a, b");
    expect(dispatchEventSpy).not.toHaveBeenCalled();
  });

  it("routes MCP App attachments to the local app chat", () => {
    vi.useFakeTimers();
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    const attachments = [
      {
        type: "file",
        name: "reference.pdf",
        contentType: "application/pdf",
        displayOnly: true,
      },
    ];

    const tabId = sendToAgentChat({
      message: "create from this reference",
      submit: true,
      attachments,
    });

    expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    vi.runOnlyPendingTimers();
    expect(selfPostMessageSpy).toHaveBeenCalledOnce();
    const [payload, targetOrigin] = selfPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("http://localhost:3000");
    expect(payload.type).toBe("agentNative.submitChat");
    expect(payload.data.tabId).toBe(tabId);
    expect(payload.data.attachments).toEqual(attachments);
  });

  it.each([
    ["type", { type: "code" as const }],
    ["requiresCode", { requiresCode: true }],
  ])("keeps rich MCP App %s requests in the local app chat", (_kind, code) => {
    vi.useFakeTimers();
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    const attachments = [
      {
        type: "file",
        name: "reference.pdf",
        contentType: "application/pdf",
        displayOnly: true,
      },
    ];
    const images = ["data:image/png;base64,abc"];
    const referenceImagePaths = ["https://cdn.example.test/reference.png"];
    const uploadedReferenceImages = ["https://cdn.example.test/uploaded.png"];
    const actionScope = { kind: "record-enrichment", recordId: "record-1" };

    const tabId = sendToAgentChat({
      message: "update this record from the references",
      submit: true,
      ...code,
      attachments,
      images,
      referenceImagePaths,
      uploadedReferenceImages,
      usageLabel: "crm:enrich-record",
      actionScope,
    });

    expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(sendToBuilderChatMock).not.toHaveBeenCalled();
    vi.runOnlyPendingTimers();
    expect(selfPostMessageSpy).toHaveBeenCalledOnce();
    const [payload] = selfPostMessageSpy.mock.calls[0];
    expect(payload.data.tabId).toBe(tabId);
    expect(payload.data.attachments).toEqual(attachments);
    expect(payload.data.images).toEqual(images);
    expect(payload.data.referenceImagePaths).toEqual(referenceImagePaths);
    expect(payload.data.uploadedReferenceImages).toEqual(
      uploadedReferenceImages,
    );
    expect(payload.data.usageLabel).toBe("crm:enrich-record");
    expect(payload.data.actionScope).toEqual(actionScope);
  });

  it("does not duplicate MCP App prompts through both the direct bridge and wrapper relay", () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(true));

    sendToAgentChat({
      message: "rewrite this",
      context: "Hidden draft context",
      submit: true,
      mode: "plan",
    });

    expect(sendMcpAppHostMessageMock).toHaveBeenCalledWith({
      message: "rewrite this",
      context: "Hidden draft context",
      mode: "plan",
      requestMode: "plan",
    });
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
  });

  it("lets direct MCP App frames handle auto-submitted prompts via JSON-RPC", async () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(true));

    const tabId = sendToAgentChat({
      message: "continue with this selection",
      context: "Selected item ids: a, b",
      submit: true,
    });

    expect(sendMcpAppHostMessageMock).toHaveBeenCalledWith({
      message: "continue with this selection",
      context: "Selected item ids: a, b",
    });
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(dispatchEventSpy).not.toHaveBeenCalled();

    await flushMicrotasks();

    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(dispatchEventSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agentNative.chatRunning",
        detail: expect.objectContaining({
          isRunning: false,
          tabId,
          browserTabId: expect.any(String),
        }),
      }),
    );
  });

  it("does not relay a direct MCP App chat when host delivery is unknown", async () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(null));

    const tabId = sendToAgentChat({
      message: "continue with this selection",
      submit: true,
    });

    await flushMicrotasks();

    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(dispatchEventSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agentNative.chatRunning",
        detail: expect.objectContaining({
          isRunning: false,
          tabId,
          browserTabId: expect.any(String),
        }),
      }),
    );
  });

  it("routes MCP App usage labels and action scopes to the local app chat", () => {
    vi.useFakeTimers();
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";

    const actionScope = { kind: "record-enrichment", recordId: "record-1" };
    const tabId = sendToAgentChat({
      message: "enrich this record",
      submit: true,
      usageLabel: "crm:enrich-record",
      actionScope,
    });

    expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    vi.runOnlyPendingTimers();
    expect(selfPostMessageSpy).toHaveBeenCalledOnce();
    const [payload, targetOrigin] = selfPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("http://localhost:3000");
    expect(payload.data.tabId).toBe(tabId);
    expect(payload.data.usageLabel).toBe("crm:enrich-record");
    expect(payload.data.actionScope).toEqual(actionScope);
  });

  it.each([
    ["a chat", undefined],
    ["a code", "code" as const],
  ])(
    "keeps %s approval continuation in the app chat inside an MCP App embed",
    (_label, type) => {
      vi.useFakeTimers();
      window.location.search =
        "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";

      const tabId = sendToAgentChat({
        message: "Approved.",
        submit: true,
        type,
        approvedToolCalls: ["publish-release:{}"],
      });

      expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
      expect(parentPostMessageSpy).not.toHaveBeenCalled();
      expect(sendToBuilderChatMock).not.toHaveBeenCalled();

      vi.runOnlyPendingTimers();

      expect(selfPostMessageSpy).toHaveBeenCalledOnce();
      const [payload, targetOrigin] = selfPostMessageSpy.mock.calls[0];
      expect(targetOrigin).toBe("http://localhost:3000");
      expect(payload.type).toBe("agentNative.submitChat");
      expect(payload.data.tabId).toBe(tabId);
      expect(
        parseSubmitChatMessage({
          data: payload,
          origin: window.location.origin,
        } as MessageEvent)?.approvedToolCalls,
      ).toEqual(["publish-release:{}"]);
    },
  );

  it("still relays an MCP App send without approval keys to the host", () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";

    sendToAgentChat({ message: "summarize this", submit: true });

    expect(sendMcpAppHostMessageMock).toHaveBeenCalledOnce();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("can force MCP App embeds to use the local app chat", () => {
    vi.useFakeTimers();
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";

    const tabId = sendToAgentChat({
      message: "apply plan feedback",
      context: "Open comments: 2",
      submit: true,
      chatTarget: "local",
    });

    expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
    expect(dispatchEventSpy.mock.calls.map(([event]) => event.type)).toEqual([
      "agent-panel:set-mode",
      "agent-panel:open",
    ]);

    vi.runOnlyPendingTimers();

    expect(selfPostMessageSpy).toHaveBeenCalledOnce();
    const [payload, targetOrigin] = selfPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("http://localhost:3000");
    expect(payload.type).toBe("agentNative.submitChat");
    expect(payload.data.tabId).toBe(tabId);
    expect(payload.data.message).toBe("apply plan feedback");
    expect(payload.data.context).toBe("Open comments: 2");
    expect(payload.data.chatTarget).toBe("local");
  });

  it("routes an explicit local prompt to ChatGPT when its MCP App bridge is active", () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(true));

    sendToAgentChat({
      message: "Apply these visual changes",
      context: "Selected frame: hero",
      submit: true,
      chatTarget: "local",
    });

    expect(sendMcpAppHostMessageMock).toHaveBeenCalledWith({
      message: "Apply these visual changes",
      context: "Selected frame: hero",
    });
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("routes text-only branch prompts to the active ChatGPT chat", () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(true));

    sendToAgentChat({
      message: "Try a different hero direction",
      submit: true,
      chatTarget: "local",
      newTab: true,
    });

    expect(sendMcpAppHostMessageMock).toHaveBeenCalledWith({
      message: "Try a different hero direction",
    });
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("keeps ChatGPT prompts that reuse an empty app tab in the embedded app", () => {
    vi.useFakeTimers();
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);

    sendToAgentChat({
      message: "Try a different hero direction",
      submit: true,
      chatTarget: "local",
      newTab: true,
      reuseEmptyTab: true,
    });
    vi.runOnlyPendingTimers();

    expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
    expect(selfPostMessageSpy.mock.calls.at(-1)?.[0]?.data).toMatchObject({
      message: "Try a different hero direction",
      newTab: true,
      reuseEmptyTab: true,
    });
  });

  it("keeps code-targeted requests out of the ChatGPT follow-up route", () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);

    sendToAgentChat({
      message: "Update the repository implementation",
      submit: true,
      chatTarget: "local",
      type: "code",
      newTab: true,
    });

    expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
    expect(parentPostMessageSpy.mock.calls[0]?.[0]?.data).toMatchObject({
      message: "Update the repository implementation",
      type: "code",
      newTab: true,
    });
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("keeps new-branch prompts in the app for other MCP hosts", () => {
    vi.useFakeTimers();
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";

    sendToAgentChat({
      message: "Try a different hero direction",
      submit: true,
      chatTarget: "local",
      newTab: true,
    });
    vi.runOnlyPendingTimers();

    expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
    expect(selfPostMessageSpy.mock.calls.at(-1)?.[0]?.data).toMatchObject({
      message: "Try a different hero direction",
      newTab: true,
    });
  });

  it("sends inline images with local ChatGPT handoffs", () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(true));

    sendToAgentChat({
      message: "Review this screenshot",
      submit: true,
      chatTarget: "local",
      images: ["data:IMAGE/PNG;charset=binary;base64,AQID"],
    });

    expect(sendMcpAppHostMessageMock).toHaveBeenCalledWith({
      message: "Review this screenshot",
      content: [
        { type: "text", text: "Review this screenshot" },
        { type: "image", data: "AQID", mimeType: "image/png" },
      ],
    });
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("omits display-only attachments from ChatGPT handoff content", () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(true));

    sendToAgentChat({
      message: "Review the attached references",
      submit: true,
      chatTarget: "local",
      attachments: [
        {
          type: "text",
          name: "preview.txt",
          text: "Visible in the app only",
          displayOnly: true,
        },
        {
          type: "text",
          name: "requirements.txt",
          text: "Keep the header compact",
        },
        {
          type: "file",
          name: "reference.pdf",
          displayOnly: true,
        },
      ],
    });

    expect(sendMcpAppHostMessageMock).toHaveBeenCalledWith({
      message: "Review the attached references",
      content: [
        {
          type: "text",
          text: "Review the attached references",
        },
        {
          type: "text",
          text: "Attachment: requirements.txt\nKeep the header compact",
        },
      ],
    });
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("routes ChatGPT handoffs with only display-only attachments without content", () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(true));

    sendToAgentChat({
      message: "Summarize the selected page",
      submit: true,
      chatTarget: "local",
      attachments: [
        {
          type: "file",
          name: "page-preview.pdf",
          displayOnly: true,
        },
      ],
    });

    expect(sendMcpAppHostMessageMock).toHaveBeenCalledWith({
      message: "Summarize the selected page",
    });
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("keeps image attachments without inline data in the app chat", () => {
    vi.useFakeTimers();
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);

    sendToAgentChat({
      message: "Review the attached screenshot",
      submit: true,
      chatTarget: "local",
      attachments: [
        {
          type: "image",
          name: "screen.png",
          url: "https://cdn.builder.io/screen.png",
          contentType: "image/png",
        },
      ],
    });

    expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
    vi.runOnlyPendingTimers();
    expect(selfPostMessageSpy).toHaveBeenCalledOnce();
  });

  it("confirms an explicit local ChatGPT handoff through the MCP App bridge", async () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(true));

    const result = await sendToAgentChatAndConfirm({
      message: "Review these comments",
      context: "Two unresolved comments",
      submit: true,
      chatTarget: "local",
    });

    expect(result).toMatchObject({ delivered: true });
    expect(sendMcpAppHostMessageMock).toHaveBeenCalledWith({
      message: "Review these comments",
      context: "Two unresolved comments",
    });
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("falls back to a confirmed wrapper relay when ChatGPT rejects the handoff", async () => {
    vi.useFakeTimers();
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(false));

    const resultPromise = sendToAgentChatAndConfirm({
      message: "Apply these review comments",
      context: "Two unresolved comments",
      submit: true,
      chatTarget: "local",
    });
    await flushMicrotasks();
    const [payload, targetOrigin] =
      parentPostMessageSpy.mock.calls.at(-1) ?? [];
    const submitMessageId = payload?.data?.submitMessageId as string;
    reportAgentChatSubmitResult(submitMessageId, true);

    await expect(resultPromise).resolves.toMatchObject({ delivered: true });
    expect(sendMcpAppHostMessageMock).toHaveBeenCalledOnce();
    expect(targetOrigin).toBe("*");
    expect(payload?.data).toMatchObject({
      message: "Apply these review comments",
      context: "Two unresolved comments",
    });
    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("confirms a new-branch prompt in ChatGPT without requiring local correlation", async () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(true));

    const result = await sendToAgentChatAndConfirm(
      {
        message: "Try the alternate layout",
        submit: true,
        chatTarget: "local",
        newTab: true,
      },
      { submitMessageId: "local-correlation-id" },
    );

    expect(result).toMatchObject({ delivered: true });
    expect(sendMcpAppHostMessageMock).toHaveBeenCalledWith({
      message: "Try the alternate layout",
    });
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("keeps background ChatGPT work in the embedded app", () => {
    vi.useFakeTimers();
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);

    sendToAgentChat({
      message: "Generate a title",
      submit: true,
      background: true,
      chatTarget: "local",
    });

    expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
    vi.runOnlyPendingTimers();
    expect(selfPostMessageSpy).toHaveBeenCalledOnce();
  });

  it("keeps ChatGPT local submits with app-scoped routing metadata in the app", () => {
    vi.useFakeTimers();
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);

    sendToAgentChat({
      message: "Continue the app workflow",
      submit: true,
      chatTarget: "local",
      projectSlug: "prototype-project",
      tabId: "clips-workflow:recording-1:request-1",
      submitMessageId: "workflow-submit-1",
    });
    vi.runOnlyPendingTimers();

    expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
    expect(selfPostMessageSpy.mock.calls.at(-1)?.[0]?.data).toMatchObject({
      projectSlug: "prototype-project",
      tabId: "clips-workflow:recording-1:request-1",
      submitMessageId: "workflow-submit-1",
    });
  });

  it("routes ChatGPT confirmation submits with an explicit correlation id to the host", async () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    isOpenAiMcpAppHostMock.mockReturnValue(true);
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(true));

    const result = await sendToAgentChatAndConfirm(
      {
        message: "Generate the current deck",
        submit: true,
        chatTarget: "local",
      },
      { submitMessageId: "slides-submit-1" },
    );

    expect(result).toMatchObject({ delivered: true });
    expect(sendMcpAppHostMessageMock).toHaveBeenCalledWith({
      message: "Generate the current deck",
    });
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("falls back to the wrapper relay if direct MCP App host messaging rejects the send", async () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(false));

    const tabId = sendToAgentChat({
      message: "continue with this selection",
      context: "Selected item ids: a, b",
      submit: true,
    });

    expect(parentPostMessageSpy).not.toHaveBeenCalled();

    await flushMicrotasks();

    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    const [payload, targetOrigin] = parentPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("*");
    expect(payload.type).toBe("agentNative.submitChat");
    expect(payload.data.tabId).toBe(tabId);
    expect(payload.data.message).toBe("continue with this selection");
    expect(payload.data.context).toBe("Selected item ids: a, b");
    expect(dispatchEventSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agentNative.chatRunning",
        detail: expect.objectContaining({
          isRunning: false,
          tabId,
          browserTabId: expect.any(String),
        }),
      }),
    );
  });

  it("keeps direct MCP App embed sessions on the local app chat path", () => {
    vi.useFakeTimers();
    window.location.search = "?embedded=1&__an_embed_token=signed-token";

    const tabId = sendToAgentChat({
      message: "summarize this dashboard",
      context: "Dashboard: traffic",
      submit: true,
    });

    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
    expect(dispatchEventSpy.mock.calls.map(([event]) => event.type)).toEqual([
      "agent-panel:set-mode",
      "agent-panel:open",
    ]);

    vi.runOnlyPendingTimers();

    expect(selfPostMessageSpy).toHaveBeenCalledOnce();
    const [payload, targetOrigin] = selfPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("http://localhost:3000");
    expect(payload.type).toBe("agentNative.submitChat");
    expect(payload.data.tabId).toBe(tabId);
    expect(payload.data.message).toBe("summarize this dashboard");
    expect(payload.data.context).toBe("Dashboard: traffic");
  });

  it("keeps a direct MCP App embed code approval continuation in the app chat", () => {
    vi.useFakeTimers();
    window.location.search = "?embedded=1&__an_embed_token=signed-token";

    const tabId = sendToAgentChat({
      message: "Approved.",
      submit: true,
      type: "code",
      approvedToolCalls: ["publish-release:{}"],
    });

    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(sendMcpAppHostMessageMock).not.toHaveBeenCalled();
    expect(sendToBuilderChatMock).not.toHaveBeenCalled();

    vi.runOnlyPendingTimers();

    expect(selfPostMessageSpy).toHaveBeenCalledOnce();
    const [payload, targetOrigin] = selfPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("http://localhost:3000");
    expect(payload.data.tabId).toBe(tabId);
    expect(
      parseSubmitChatMessage({
        data: payload,
        origin: window.location.origin,
      } as MessageEvent)?.approvedToolCalls,
    ).toEqual(["publish-release:{}"]);
  });

  it("keeps MCP App prefill-only messages on the existing local path", () => {
    window.location.search =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";

    sendToAgentChat({
      message: "prefill this for review",
      submit: false,
    });

    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    const [payload, targetOrigin] = parentPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("http://localhost:3000");
    expect(payload.type).toBe("agentNative.submitChat");
    expect(dispatchEventSpy.mock.calls.map(([event]) => event.type)).toEqual([
      "agent-panel:set-mode",
      "agent-panel:open",
    ]);
  });

  it("generates distinct tabIds across calls", () => {
    const id1 = sendToAgentChat({ message: "a" });
    const id2 = sendToAgentChat({ message: "b" });
    expect(id1).not.toBe(id2);
  });

  it.each([true, false])(
    "confirms local drafts only after the composer reports delivery (%s)",
    async (delivered) => {
      vi.useFakeTimers();
      const result = sendToAgentChatAndConfirm({
        message: "Review me",
        chatTarget: "local",
        submit: false,
        newTab: true,
      });
      vi.advanceTimersByTime(0);
      const payload = selfPostMessageSpy.mock.calls.at(-1)?.[0];
      expect(payload?.data).toMatchObject({
        submit: false,
        newTab: true,
        submitMessageId: expect.any(String),
      });
      expect(parentPostMessageSpy).not.toHaveBeenCalled();
      reportAgentChatSubmitResult(
        payload.data.submitMessageId,
        delivered,
        delivered ? undefined : "composer-disabled",
      );
      await expect(result).resolves.toMatchObject({ delivered });
    },
  );

  it("does not relay a draft confirmation to a parent frame", async () => {
    parentFrameState.inFrame = true;
    await expect(
      sendToAgentChatAndConfirm(
        { message: "Review me", submit: false },
        { confirmParentFrame: true },
      ),
    ).resolves.toMatchObject({
      delivered: false,
      reason: "unsupported-target",
    });
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
  });

  it("confirms a local submit after the receiving chat accepts it", async () => {
    vi.useFakeTimers();
    const resultPromise = sendToAgentChatAndConfirm({
      message: "apply these annotations",
      submit: true,
      chatTarget: "local",
    });

    vi.advanceTimersByTime(0);
    const payload = selfPostMessageSpy.mock.calls.at(-1)?.[0];
    expect(payload?.data?.submitMessageId).toEqual(expect.any(String));
    expect(payload?.data?.confirmParentFrame).toBeUndefined();
    reportAgentChatSubmitResult(payload.data.submitMessageId, true);

    await expect(resultPromise).resolves.toMatchObject({ delivered: true });
  });

  it("requires explicit opt-in to confirm a parent-frame submit", async () => {
    parentFrameState.inFrame = true;
    const omitted = await sendToAgentChatAndConfirm({
      message: "Review this thread",
      submit: true,
      chatTarget: "auto",
    });
    expect(omitted).toMatchObject({
      delivered: false,
      reason: "unsupported-target",
    });
    expect(parentPostMessageSpy).not.toHaveBeenCalled();

    const confirmed = sendToAgentChatAndConfirm(
      { message: "Review this thread", submit: true, chatTarget: "auto" },
      { confirmParentFrame: true, submitMessageId: "parent-review" },
    );
    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    expect(parentPostMessageSpy.mock.calls[0]?.[0]?.data).toMatchObject({
      confirmParentFrame: true,
      submitMessageId: "parent-review",
    });
    reportAgentChatSubmitResult("parent-review", true);
    await expect(confirmed).resolves.toMatchObject({ delivered: true });
  });

  it("confirms a local submit with a caller-provided correlation id", async () => {
    vi.useFakeTimers();
    const resultPromise = sendToAgentChatAndConfirm(
      {
        message: "continue the existing run",
        submit: true,
        chatTarget: "local",
      },
      { submitMessageId: "continuation-submit" },
    );

    vi.advanceTimersByTime(0);
    expect(
      selfPostMessageSpy.mock.calls.at(-1)?.[0]?.data?.submitMessageId,
    ).toBe("continuation-submit");
    reportAgentChatSubmitResult("continuation-submit", true);

    await expect(resultPromise).resolves.toMatchObject({ delivered: true });
  });

  it("preserves an explicit local rejection reason", async () => {
    vi.useFakeTimers();
    const resultPromise = sendToAgentChatAndConfirm({
      message: "apply these annotations",
      submit: true,
      chatTarget: "local",
    });
    vi.advanceTimersByTime(0);
    const submitMessageId = selfPostMessageSpy.mock.calls.at(-1)?.[0]?.data
      ?.submitMessageId as string;
    reportAgentChatSubmitResult(submitMessageId, false, "missing-engine");

    await expect(resultPromise).resolves.toMatchObject({
      delivered: false,
      reason: "missing-engine",
    });
  });

  it("confirms a Builder-frame code approval continuation kept in the app chat", async () => {
    vi.useFakeTimers();
    frameState.inBuilderFrame = true;
    const resultPromise = sendToAgentChatAndConfirm({
      message: "Approved.",
      submit: true,
      chatTarget: "local",
      type: "code",
      approvedToolCalls: ["publish-release:{}"],
    });

    vi.advanceTimersByTime(0);
    expect(sendToBuilderChatMock).not.toHaveBeenCalled();
    const payload = selfPostMessageSpy.mock.calls.at(-1)?.[0];
    expect(payload?.data?.approvedToolCalls).toEqual(["publish-release:{}"]);
    reportAgentChatSubmitResult(payload.data.submitMessageId, true);

    await expect(resultPromise).resolves.toMatchObject({ delivered: true });
  });

  it("still rejects confirmation for a code request bound for Builder", async () => {
    frameState.inBuilderFrame = true;
    const result = await sendToAgentChatAndConfirm({
      message: "change this app",
      submit: true,
      chatTarget: "local",
      type: "code",
    });

    expect(result).toMatchObject({
      delivered: false,
      reason: "unsupported-target",
    });
    expect(sendToBuilderChatMock).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("rejects non-local confirmation targets without sending", async () => {
    const result = await sendToAgentChatAndConfirm({
      message: "route to a parent chat",
      submit: true,
    });

    expect(result).toMatchObject({
      delivered: false,
      reason: "unsupported-target",
    });
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("short-circuits safely without window", async () => {
    vi.stubGlobal("window", undefined);
    const result = await sendToAgentChatAndConfirm({
      message: "server render",
      submit: true,
      chatTarget: "local",
    });
    vi.stubGlobal("window", windowStub);

    expect(result).toMatchObject({
      delivered: false,
      reason: "no-window",
    });
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    expect(selfPostMessageSpy).not.toHaveBeenCalled();
  });

  it("tombstones a timed-out submit so a late receiver cannot claim it", async () => {
    vi.useFakeTimers();
    const resultPromise = sendToAgentChatAndConfirm(
      {
        message: "do not arrive late",
        submit: true,
        chatTarget: "local",
      },
      { timeoutMs: 5 },
    );
    vi.advanceTimersByTime(0);
    const submitMessageId = selfPostMessageSpy.mock.calls.at(-1)?.[0]?.data
      ?.submitMessageId as string;

    vi.advanceTimersByTime(5);
    await expect(resultPromise).resolves.toMatchObject({
      delivered: false,
      reason: "timeout",
    });
    expect(drainBufferedAgentChatSubmits()).toEqual([]);
    expect(claimAgentChatSubmit(submitMessageId)).toBe(false);
  });

  it("keeps the default confirmation alive beyond the replay buffer TTL", async () => {
    vi.useFakeTimers();
    let settled = false;
    const resultPromise = sendToAgentChatAndConfirm({
      message: "wait for the lazy panel",
      submit: true,
      chatTarget: "local",
    }).then((result) => {
      settled = true;
      return result;
    });
    vi.advanceTimersByTime(8001);
    await flushMicrotasks();
    expect(settled).toBe(false);

    const submitMessageId = selfPostMessageSpy.mock.calls.at(-1)?.[0]?.data
      ?.submitMessageId as string;
    reportAgentChatSubmitResult(submitMessageId, true);
    await expect(resultPromise).resolves.toMatchObject({ delivered: true });
  });

  it("keeps legacy context helper names as aliases", () => {
    expect(setContextToAgentChat).toBe(setAgentChatContextItem);
    expect(addContextToAgentChat).toBe(setAgentChatContextItem);
  });

  it("normalizes composer references", () => {
    expect(
      normalizeAgentComposerReference({
        label: " Product shots ",
        icon: "folder",
        media: {
          type: "text",
          text: " 📷 ",
          backgroundColor: " #0f766e ",
        },
        source: "assets",
        refType: " brand-kit ",
        refId: " lib_123 ",
        refPath: " /library/lib_123 ",
        slotKey: " brand-kit ",
        slotLabel: " Brand kit ",
        metadata: { libraryId: "lib_123" },
        clearsSlots: [" preset ", "", 123],
        relatedReferences: [
          {
            label: " Library preset ",
            refType: " preset ",
            refId: " preset_123 ",
            slotKey: " preset ",
          },
        ],
      }),
    ).toEqual({
      label: "Product shots",
      icon: "folder",
      media: {
        type: "text",
        text: "📷",
        backgroundColor: "#0f766e",
      },
      source: "assets",
      refType: "brand-kit",
      refId: "lib_123",
      refPath: "/library/lib_123",
      slotKey: "brand-kit",
      slotLabel: "Brand kit",
      metadata: { libraryId: "lib_123" },
      clearsSlots: ["preset"],
      relatedReferences: [
        {
          label: "Library preset",
          refType: "preset",
          refId: "preset_123",
          refPath: null,
          slotKey: "preset",
        },
      ],
    });
    expect(
      normalizeAgentComposerReference({ label: "", refType: "preset" }),
    ).toBeNull();
    expect(
      normalizeAgentComposerReference({
        label: "No icon",
        refType: "agent",
        media: { type: "none" },
      }),
    ).toMatchObject({ media: { type: "none" } });
    expect(
      normalizeAgentComposerReference({
        label: "Invalid media",
        refType: "agent",
        media: { type: "text", text: "" },
      }),
    ).not.toHaveProperty("media");
    expect(
      normalizeAgentComposerReference({
        label: "Logo",
        refType: "agent",
        media: {
          type: "image",
          src: " /agents/logo.png ",
          fit: "cover",
        },
      }),
    ).toMatchObject({
      media: { type: "image", src: "/agents/logo.png", fit: "cover" },
    });
  });

  it("posts composer references without submitting", () => {
    insertAgentComposerReference({
      label: "Product shots",
      icon: "folder",
      source: "assets",
      refType: "brand-kit",
      refId: "lib_123",
      refPath: "/library/lib_123",
    });

    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    const [payload, targetOrigin] = parentPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("http://localhost:3000");
    expect(payload.type).toBe("agentNative.insertComposerReference");
    expect(payload.data).toEqual(
      expect.objectContaining({
        label: "Product shots",
        icon: "folder",
        source: "assets",
        refType: "brand-kit",
        refId: "lib_123",
        refPath: "/library/lib_123",
      }),
    );
    expect(payload.data.insertMessageId).toMatch(/^reference-/);
    expect(dispatchEventSpy.mock.calls.map(([event]) => event.type)).toEqual([
      "agent-panel:prepare",
      "agentNative:insert-composer-reference",
    ]);
  });

  it("posts keyed context to the active chat without submitting", () => {
    setAgentChatContextItem({
      key: ".thing#hello",
      title: "Selected Element",
      context: "<div>Hello</div>",
    });

    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    const [payload, targetOrigin] = parentPostMessageSpy.mock.calls[0];
    expect(targetOrigin).toBe("http://localhost:3000");
    expect(payload).toEqual({
      type: "agentNative.setChatContext",
      data: {
        key: ".thing#hello",
        title: "Selected Element",
        context: "<div>Hello</div>",
        stagingId: expect.any(String),
      },
    });
    expect(listAgentChatContext()).toEqual([
      {
        key: ".thing#hello",
        title: "Selected Element",
        context: "<div>Hello</div>",
        stagingId: expect.any(String),
      },
    ]);
    expect(dispatchEventSpy.mock.calls.map(([event]) => event.type)).toEqual([
      "agentNative.chatContextChanged",
      "agent-panel:set-mode",
      "agent-panel:open",
    ]);
  });

  it("stages keyed context without opening the sidebar", () => {
    setAgentChatContextItem({
      key: "cart",
      title: "Cart",
      context: "Line item A",
      openSidebar: false,
    });

    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    expect(parentPostMessageSpy.mock.calls[0][0]).toEqual({
      type: "agentNative.setChatContext",
      data: {
        key: "cart",
        title: "Cart",
        context: "Line item A",
        openSidebar: false,
        stagingId: expect.any(String),
      },
    });
    expect(dispatchEventSpy.mock.calls.map(([event]) => event.type)).toEqual([
      "agentNative.chatContextChanged",
      "agent-panel:prepare",
    ]);
  });

  function contextRead(state: unknown) {
    return saved(
      JSON.stringify({
        values: state === null ? {} : { "agent-chat-context": state },
        missing: state === null ? ["agent-chat-context"] : [],
      }),
    );
  }

  it("notifies for newer timestamps without accepting a stale refresh", async () => {
    const items = [{ key: "selection", title: "Selection", context: "A" }];
    const first = publishAgentChatContextItems(items, {
      updatedAt: 10,
      persist: false,
    });
    await flushMicrotasks();
    dispatchEventSpy.mockClear();
    const listener = vi.fn();
    const unsubscribe = subscribeAgentChatContext(listener);

    fetchSpy
      .mockResolvedValueOnce(contextRead(first))
      .mockResolvedValueOnce(saved(JSON.stringify({ changed: true })));
    const newer = publishAgentChatContextItems(
      [{ key: " selection ", title: "Selection", context: "A " }],
      { updatedAt: 30 },
    );
    await flushMicrotasks();
    expect(newer.updatedAt).toBe(30);
    expect(newer.items).toBe(first.items);
    expect(getAgentChatContextState()).toEqual({ items, updatedAt: 30 });
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    expect(fetchSpy.mock.calls[0]?.[1]?.method).toBe("GET");
    expect(fetchSpy.mock.calls[1]?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(fetchSpy.mock.calls[1]?.[1]?.body))).toEqual({
      expected: first,
      next: { items, updatedAt: 30 },
    });
    expect(listener).toHaveBeenCalledOnce();
    expect(dispatchEventSpy).toHaveBeenCalledOnce();

    fetchSpy.mockImplementationOnce(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        text: () =>
          Promise.resolve(
            JSON.stringify({
              values: {
                "agent-chat-context": {
                  items: [{ ...items[0], context: "stale" }],
                  updatedAt: 20,
                },
              },
              missing: [],
            }),
          ),
      }),
    );
    await expect(refreshAgentChatContext()).resolves.toEqual({
      items,
      updatedAt: 30,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(fetchSpy.mock.calls[2]?.[0]).toContain(
      "/_agent-native/application-state?keys=agent-chat-context",
    );
    expect(fetchSpy.mock.calls[2]?.[1]?.method).toBe("GET");
    await flushMicrotasks();
    expect(listener).toHaveBeenCalledOnce();
    expect(dispatchEventSpy).toHaveBeenCalledOnce();

    const refreshedItems = [{ ...items[0], context: "fresh" }];
    fetchSpy.mockImplementationOnce(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        text: () =>
          Promise.resolve(
            JSON.stringify({
              values: {
                "agent-chat-context": { items: refreshedItems, updatedAt: 35 },
              },
              missing: [],
            }),
          ),
      }),
    );
    await expect(refreshAgentChatContext()).resolves.toEqual({
      items: refreshedItems,
      updatedAt: 35,
    });
    await flushMicrotasks();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(dispatchEventSpy).toHaveBeenCalledTimes(2);

    const changed = [{ ...items[0], context: "B" }];
    const result = publishAgentChatContextItems(changed, {
      updatedAt: 40,
      persist: false,
    });
    await flushMicrotasks();
    expect(result).toEqual({ items: changed, updatedAt: 40 });
    expect(result.items).not.toBe(first.items);
    expect(listener).toHaveBeenCalledTimes(3);
    expect(dispatchEventSpy).toHaveBeenCalledTimes(3);
    unsubscribe();
  });

  it("persists identical context by default without notifying subscribers", async () => {
    const items = [{ key: "selection", title: "Selection", context: "A" }];
    const initial = publishAgentChatContextItems(items, {
      updatedAt: 10,
      persist: false,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    await flushMicrotasks();
    dispatchEventSpy.mockClear();
    const listener = vi.fn();
    const unsubscribe = subscribeAgentChatContext(listener);

    fetchSpy
      .mockResolvedValueOnce(contextRead(null))
      .mockResolvedValueOnce(saved(JSON.stringify({ changed: true })));
    expect(publishAgentChatContextItems(items)).toBe(initial);
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    expect(fetchSpy.mock.calls[0]?.[1]?.method).toBe("GET");
    expect(fetchSpy.mock.calls[1]?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(fetchSpy.mock.calls[1]?.[1]?.body))).toEqual({
      expected: null,
      next: initial,
    });

    vi.useFakeTimers();
    expect(publishAgentChatContextItems(items, { persist: false })).toBe(
      initial,
    );
    expect(
      publishAgentChatContextItems(items, { updatedAt: 10, persist: false }),
    ).toBe(initial);
    expect(
      publishAgentChatContextItems(items, { updatedAt: 9, persist: true }),
    ).toBe(initial);
    await vi.runAllTimersAsync();
    vi.useRealTimers();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    fetchSpy.mockResolvedValueOnce(contextRead(initial));
    expect(publishAgentChatContextItems(items, { updatedAt: 10 })).toBe(
      initial,
    );
    expect(publishAgentChatContextItems(items, { persist: true })).toBe(
      initial,
    );
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(3));
    expect(fetchSpy.mock.lastCall?.[1]?.method).toBe("GET");
    expect(listener).not.toHaveBeenCalled();
    expect(dispatchEventSpy).not.toHaveBeenCalled();
    unsubscribe();
  });

  it.each([10, 20])(
    "does not overwrite a peer snapshot at %i on a default republish",
    async (updatedAt) => {
      const items = [{ key: "selection", title: "Selection", context: "A" }];
      const local = publishAgentChatContextItems(items, {
        persist: false,
        updatedAt: 10,
      });
      const peer = {
        items: [{ key: "other", title: "Other", context: "B" }],
        updatedAt,
      };
      fetchSpy.mockResolvedValueOnce(contextRead(peer));
      expect(publishAgentChatContextItems(items)).toBe(local);
      await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
      expect(fetchSpy.mock.calls[0]?.[1]?.method).toBe("GET");
      expect(getAgentChatContextState()).toBe(local);
    },
  );

  it("does not retry a failed compare after an intervening peer edit", async () => {
    const items = [{ key: "selection", title: "Selection", context: "A" }];
    const local = publishAgentChatContextItems(items, {
      persist: false,
      updatedAt: 10,
    });
    const older = { updatedAt: 4, items: [] };
    const peer = {
      items: [{ key: "other", title: "Other", context: "B" }],
      updatedAt: 20,
    };
    fetchSpy
      .mockResolvedValueOnce(contextRead(older))
      .mockResolvedValueOnce(saved(JSON.stringify({ changed: false })))
      .mockResolvedValueOnce(contextRead(peer));
    expect(publishAgentChatContextItems(items)).toBe(local);
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    expect(JSON.parse(String(fetchSpy.mock.calls[1]?.[1]?.body))).toEqual({
      expected: older,
      next: local,
    });
    await expect(refreshAgentChatContext()).resolves.toEqual(peer);
    expect(fetchSpy.mock.calls.map(([, init]) => init?.method)).toEqual([
      "GET",
      "PATCH",
      "GET",
    ]);
  });

  it("drops a delayed no-op save if the local selection changed during the read", async () => {
    const items = [{ key: "selection", title: "Selection", context: "A" }];
    const initial = publishAgentChatContextItems(items, {
      persist: false,
      updatedAt: 10,
    });
    const read = Promise.withResolvers<ReturnType<typeof saved>>();
    fetchSpy.mockReturnValueOnce(read.promise);
    expect(publishAgentChatContextItems(items)).toBe(initial);
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    const replacement = publishAgentChatContextItems([], {
      persist: false,
      updatedAt: 12,
    });
    vi.useFakeTimers();
    read.resolve(contextRead(null));
    await vi.runAllTimersAsync();
    vi.useRealTimers();
    expect(getAgentChatContextState()).toBe(replacement);
    expect(fetchSpy.mock.calls.map(([, init]) => init?.method)).toEqual([
      "GET",
    ]);
  });

  it("persists composer context before publishing it", async () => {
    const write = Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    fetchSpy.mockImplementationOnce(() => write.promise);
    const persistence = setAgentChatContextItemAndPersist({
      key: "prefill:thread-1",
      title: "Active app context",
      context: "Selected rows: a, b",
      targetThreadId: "thread-1",
    });

    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    expect(listAgentChatContext()).toEqual([]);
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
    const requestState = JSON.parse(
      fetchSpy.mock.calls[0]?.[1]?.body as string,
    );
    write.resolve({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(requestState),
    });

    await expect(persistence).resolves.toEqual(
      expect.objectContaining({
        key: "prefill:thread-1",
        stagingId: expect.any(String),
      }),
    );
    expect(listAgentChatContext()).toEqual(requestState.items);
    expect(dispatchEventSpy.mock.calls.map(([event]) => event.type)).toContain(
      "agentNative.chatContextChanged",
    );
  });

  it("rebases concurrent persisted context updates on the latest state", async () => {
    const firstWrite =
      Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    const secondWrite =
      Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    fetchSpy
      .mockImplementationOnce(() => firstWrite.promise)
      .mockImplementationOnce(() => secondWrite.promise);

    const first = setAgentChatContextItemAndPersist({
      key: "prefill:thread-1",
      title: "First context",
      context: "First selection",
      targetThreadId: "thread-1",
    });
    const second = setAgentChatContextItemAndPersist({
      key: "prefill:thread-2",
      title: "Second context",
      context: "Second selection",
      targetThreadId: "thread-2",
    });

    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    const firstState = JSON.parse(fetchSpy.mock.calls[0]?.[1]?.body as string);
    firstWrite.resolve({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(firstState),
    });
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    const secondState = JSON.parse(fetchSpy.mock.calls[1]?.[1]?.body as string);
    expect(secondState.items.map(({ key }: { key: string }) => key)).toEqual([
      "prefill:thread-1",
      "prefill:thread-2",
    ]);
    secondWrite.resolve({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(secondState),
    });

    await Promise.all([first, second]);
    expect(listAgentChatContext().map(({ key }) => key)).toEqual([
      "prefill:thread-1",
      "prefill:thread-2",
    ]);
  });

  // The app-state route answers a write with the state it saved.
  const saved = (body: unknown) => ({
    ok: true,
    status: 200,
    text: async () => (typeof body === "string" ? body : ""),
  });
  const echo = (_url: unknown, init?: RequestInit) =>
    Promise.resolve(saved(init?.body));
  const keysIn = (body: unknown) =>
    (JSON.parse(body as string).items as { key: string }[]).map(
      ({ key }) => key,
    );
  const listedKeys = () => listAgentChatContext().map(({ key }) => key);

  it("keeps a persisted item when a synchronous set lands during its write", async () => {
    const write = Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    const addedBack =
      Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    fetchSpy
      .mockImplementationOnce(() => write.promise)
      .mockImplementationOnce(echo)
      .mockImplementationOnce(() => addedBack.promise);
    const persistence = setAgentChatContextItemAndPersist({
      key: "prefill:thread-1",
      title: "Text",
      context: "The block",
      targetThreadId: "thread-1",
    });
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    const requestState = fetchSpy.mock.calls[0]?.[1]?.body;

    // A chat mounting while the write is in flight publishes its own resource.
    setAgentChatContextItem({
      key: "resource",
      title: "Document",
      context: "The open document",
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    // Its save waits behind the write in flight, so it can't land last.
    expect(fetchSpy).toHaveBeenCalledOnce();
    write.resolve(saved(requestState));

    // Then that save goes, and the item is added back in a save after it.
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(3));
    expect(keysIn(fetchSpy.mock.calls[1]?.[1]?.body)).toEqual(["resource"]);
    const addedBackState = fetchSpy.mock.calls[2]?.[1]?.body;
    expect(keysIn(addedBackState)).toEqual(["resource", "prefill:thread-1"]);
    // Shown only once that's saved.
    expect(listedKeys()).toEqual(["resource"]);
    addedBack.resolve(saved(addedBackState));
    await persistence;

    expect(listedKeys()).toEqual(["resource", "prefill:thread-1"]);
    expect(keysIn(fetchSpy.mock.lastCall?.[1]?.body)).toEqual([
      "resource",
      "prefill:thread-1",
    ]);
  });

  it("doesn't show an item it adds back when that save fails", async () => {
    const write = Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    fetchSpy
      .mockImplementationOnce(() => write.promise)
      .mockImplementationOnce(echo)
      .mockImplementationOnce(() =>
        Promise.resolve({ ok: false, status: 500, text: async () => "" }),
      );
    const persistence = setAgentChatContextItemAndPersist({
      key: "prefill:thread-1",
      title: "Text",
      context: "The block",
      targetThreadId: "thread-1",
    });
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    const requestState = fetchSpy.mock.calls[0]?.[1]?.body;

    setAgentChatContextItem({
      key: "resource",
      title: "Document",
      context: "The open document",
    });
    write.resolve(saved(requestState));

    await expect(persistence).rejects.toThrow();
    expect(listedKeys()).toEqual(["resource"]);
  });

  it("keeps a persisted write apart from a synchronous save made while it waits", async () => {
    const inFlight =
      Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    fetchSpy
      .mockImplementationOnce(() => inFlight.promise)
      .mockImplementationOnce(echo)
      .mockImplementationOnce(echo)
      .mockImplementationOnce(echo);
    setAgentChatContextItem({
      key: "resource",
      title: "Document",
      context: "The open document",
    });
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());

    // Staged while that save is on the wire, so it waits behind it, and a
    // synchronous change lands while it waits.
    const persistence = setAgentChatContextItemAndPersist({
      key: "prefill:thread-1",
      title: "Text",
      context: "The block",
      targetThreadId: "thread-1",
    });
    await flushMicrotasks();
    setAgentChatContextItem({
      key: "selection",
      title: "Selection",
      context: "The selected text",
    });
    inFlight.resolve(saved(fetchSpy.mock.calls[0]?.[1]?.body));
    await persistence;

    expect(fetchSpy.mock.calls.map(([, init]) => keysIn(init?.body))).toEqual([
      ["resource"],
      ["resource", "prefill:thread-1"],
      ["resource", "selection"],
      ["resource", "selection", "prefill:thread-1"],
    ]);
    expect(listedKeys()).toEqual(["resource", "selection", "prefill:thread-1"]);
  });

  it("leaves a key that a synchronous set replaced during the write", async () => {
    const write = Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    fetchSpy.mockImplementationOnce(() => write.promise);
    const persistence = setAgentChatContextItemAndPersist({
      key: "prefill:thread-1",
      title: "Older",
      context: "Older block",
      targetThreadId: "thread-1",
    });
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    const requestState = fetchSpy.mock.calls[0]?.[1]?.body;

    setAgentChatContextItem({
      key: "prefill:thread-1",
      title: "Newer",
      context: "Newer block",
      targetThreadId: "thread-1",
    });
    write.resolve(saved(requestState));
    await persistence;

    expect(listAgentChatContext().map(({ title }) => title)).toEqual(["Newer"]);
    // The newer item's own save follows the write.
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    expect(
      JSON.parse(fetchSpy.mock.lastCall?.[1]?.body as string).items[0].title,
    ).toBe("Newer");
  });

  it.each([
    ["removed", () => removeAgentChatContextItem("prefill:thread-1")],
    ["cleared", () => clearAgentChatContext()],
  ])(
    "leaves out an item %s while its write was in flight",
    async (_label, remove) => {
      const write =
        Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
      fetchSpy.mockImplementationOnce(() => write.promise);
      const persistence = setAgentChatContextItemAndPersist({
        key: "prefill:thread-1",
        title: "Text",
        context: "The block",
        targetThreadId: "thread-1",
      });
      await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
      const requestState = fetchSpy.mock.calls[0]?.[1]?.body;

      remove();
      fetchSpy.mockResolvedValueOnce(saved(JSON.stringify({ changed: true })));
      write.resolve(saved(requestState));
      await persistence;

      expect(listAgentChatContext()).toEqual([]);
      await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
      expect(fetchSpy.mock.lastCall?.[1]?.method).toBe("PATCH");
      const repair = JSON.parse(String(fetchSpy.mock.lastCall?.[1]?.body));
      expect(repair.expected).toEqual(JSON.parse(String(requestState)));
      expect(repair.next.items).toEqual([]);
      expect(repair.next.updatedAt).toBeGreaterThan(repair.expected.updatedAt);
      expect(getAgentChatContextState()).toEqual(repair.next);
    },
  );

  it("leaves an intervening peer edit intact if a removal loses the compare", async () => {
    const write = Promise.withResolvers<ReturnType<typeof saved>>();
    fetchSpy
      .mockReturnValueOnce(write.promise)
      .mockResolvedValueOnce(saved(JSON.stringify({ changed: false })));
    const initial = getAgentChatContextState();
    const persistence = setAgentChatContextItemAndPersist({
      key: "draft",
      title: "Text",
      context: "The block",
    });
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    const original = fetchSpy.mock.calls[0]?.[1]?.body;
    removeAgentChatContextItem("draft");
    write.resolve(saved(original));
    await persistence;
    expect(fetchSpy.mock.calls.map(([, init]) => init?.method)).toEqual([
      "PUT",
      "PATCH",
    ]);
    expect(
      JSON.parse(String(fetchSpy.mock.lastCall?.[1]?.body)).expected,
    ).toEqual(JSON.parse(String(original)));
    expect(getAgentChatContextState()).toBe(initial);
  });

  it("saves an item it adds back before a later queued write starts", async () => {
    const firstWrite =
      Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    const addedBack =
      Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    const secondWrite =
      Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    fetchSpy
      .mockImplementationOnce(() => firstWrite.promise)
      .mockImplementationOnce(echo)
      .mockImplementationOnce(() => addedBack.promise)
      .mockImplementationOnce(() => secondWrite.promise);
    const first = setAgentChatContextItemAndPersist({
      key: "prefill:thread-1",
      title: "First",
      context: "First block",
      targetThreadId: "thread-1",
    });
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    const firstState = fetchSpy.mock.calls[0]?.[1]?.body;
    setAgentChatContextItem({
      key: "resource",
      title: "Document",
      context: "The open document",
    });
    const second = setAgentChatContextItemAndPersist({
      key: "prefill:thread-2",
      title: "Second",
      context: "Second block",
      targetThreadId: "thread-2",
    });

    firstWrite.resolve(saved(firstState));
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(3));
    await new Promise((resolve) => setTimeout(resolve, 0));
    // The second write waits for the first's save, so the server can't get
    // them out of order.
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    addedBack.resolve(saved(fetchSpy.mock.calls[2]?.[1]?.body));
    await first;
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(4));
    expect(
      fetchSpy.mock.calls.slice(2).map(([, init]) => keysIn(init?.body)),
    ).toEqual([
      ["resource", "prefill:thread-1"],
      ["resource", "prefill:thread-1", "prefill:thread-2"],
    ]);
    secondWrite.resolve(saved(fetchSpy.mock.calls[3]?.[1]?.body));
    await second;

    expect(listedKeys()).toEqual([
      "resource",
      "prefill:thread-1",
      "prefill:thread-2",
    ]);
  });

  it("removes a persisted item when a synchronous set lands during the removal", async () => {
    publishAgentChatContextItems(
      [
        {
          key: "prefill:thread-1",
          title: "Text",
          context: "The block",
          targetThreadId: "thread-1",
        },
      ],
      { persist: false },
    );
    const write = Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    const repair =
      Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    fetchSpy
      .mockImplementationOnce(() => write.promise)
      .mockImplementationOnce(echo)
      .mockImplementationOnce(() => repair.promise);
    const removal = removeAgentChatContextItemAndPersist("prefill:thread-1");
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    const requestState = fetchSpy.mock.calls[0]?.[1]?.body;

    setAgentChatContextItem({
      key: "resource",
      title: "Document",
      context: "The open document",
    });
    write.resolve(saved(requestState));
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(3));
    const repairState = fetchSpy.mock.calls[2]?.[1]?.body;
    expect(keysIn(repairState)).toEqual(["resource"]);
    repair.resolve(saved(repairState));
    await removal;

    expect(listedKeys()).toEqual(["resource"]);
  });

  it("persists removal of a staged composer context item", async () => {
    const write = Promise.withResolvers<Awaited<ReturnType<typeof fetchSpy>>>();
    fetchSpy.mockImplementationOnce(() => write.promise);
    publishAgentChatContextItems(
      [
        {
          key: "prefill:thread-1",
          title: "Active app context",
          context: "Selected rows: a, b",
          targetThreadId: "thread-1",
        },
      ],
      { persist: false },
    );
    const removal = removeAgentChatContextItemAndPersist("prefill:thread-1");

    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce());
    const requestState = JSON.parse(
      fetchSpy.mock.calls[0]?.[1]?.body as string,
    );
    expect(requestState.items).toEqual([]);
    write.resolve({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(requestState),
    });

    await expect(removal).resolves.toBeUndefined();
    expect(listAgentChatContext()).toEqual([]);
  });

  it("does not publish composer context when persistence fails", async () => {
    fetchSpy.mockRejectedValueOnce(new Error("offline"));

    await expect(
      setAgentChatContextItemAndPersist({
        key: "prefill:thread-1",
        title: "Active app context",
        context: "Selected rows: a, b",
        targetThreadId: "thread-1",
      }),
    ).rejects.toThrow("offline");

    expect(listAgentChatContext()).toEqual([]);
    expect(parentPostMessageSpy).not.toHaveBeenCalled();
  });

  it("removes a staged context item by key", () => {
    setAgentChatContextItem({
      key: "cart",
      title: "Cart",
      context: "Line item A",
      openSidebar: false,
    });
    parentPostMessageSpy.mockClear();
    dispatchEventSpy.mockClear();

    removeAgentChatContextItem("cart");

    expect(listAgentChatContext()).toEqual([]);
    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    expect(parentPostMessageSpy.mock.calls[0][0]).toEqual({
      type: "agentNative.removeChatContext",
      data: { key: "cart" },
    });
    expect(dispatchEventSpy.mock.calls.map(([event]) => event.type)).toEqual([
      "agentNative.chatContextChanged",
      "agent-panel:prepare",
    ]);
  });

  it("clears all staged context items", () => {
    setAgentChatContextItem({
      key: "cart",
      title: "Cart",
      context: "Line item A",
      openSidebar: false,
    });
    parentPostMessageSpy.mockClear();
    dispatchEventSpy.mockClear();

    clearAgentChatContext();

    expect(listAgentChatContext()).toEqual([]);
    expect(parentPostMessageSpy).toHaveBeenCalledOnce();
    expect(parentPostMessageSpy.mock.calls[0][0]).toEqual({
      type: "agentNative.clearChatContext",
      data: {},
    });
    expect(dispatchEventSpy.mock.calls.map(([event]) => event.type)).toEqual([
      "agentNative.chatContextChanged",
      "agent-panel:prepare",
    ]);
  });

  describe("agent_turn_submitted for a send that starts no local turn", () => {
    const MCP_BRIDGE_SEARCH =
      "?embedded=1&__an_embed_token=signed-token&__an_mcp_chat_bridge=1";
    const submitted = () =>
      trackEventMock.mock.calls
        .filter(([name]) => name === "agent_turn_submitted")
        .map(([, properties]) => properties);

    beforeEach(() => {
      trackEventMock.mockReset();
    });

    it("reports a Builder code prompt once, as routed to Builder", async () => {
      frameState.inBuilderFrame = true;

      sendToAgentChat({
        message: "change this app",
        submit: true,
        type: "code",
        preset: "app-editor",
        submitMessageId: "submit-builder",
      });
      await flushMicrotasks();

      expect(sendToBuilderChatMock).toHaveBeenCalledOnce();
      expect(submitted()).toEqual([
        expect.objectContaining({
          routed_to: "builder",
          surface: "app-editor",
          initiator: "app",
          submit_message_id: "submit-builder",
          prompt_category: "edit",
          prompt_length_bucket: "1-50",
        }),
      ]);
    });

    it("does not report a blank prompt, the same as app.first_action", async () => {
      frameState.inBuilderFrame = true;

      sendToAgentChat({ message: "   ", submit: true, type: "code" });

      expect(sendToBuilderChatMock).toHaveBeenCalledOnce();
      expect(submitted()).toEqual([]);
    });

    it("reports an MCP host prompt once, as routed to the host", async () => {
      window.location.search = MCP_BRIDGE_SEARCH;
      sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(false));

      sendToAgentChat({ message: "rewrite this", submit: true });
      await flushMicrotasks();

      // Undelivered, it falls back to the wrapper relay: still one send.
      expect(parentPostMessageSpy).toHaveBeenCalledOnce();
      const [event] = submitted();
      expect(submitted()).toHaveLength(1);
      expect(event).toMatchObject({
        routed_to: "mcp_host",
        surface: "chat",
        initiator: "app",
        submit_message_id:
          parentPostMessageSpy.mock.calls[0][0].data.submitMessageId,
        prompt_category: "edit",
        prompt_length_bucket: "1-50",
      });
      expect(event).not.toHaveProperty("turn_id");
    });

    it.each([true, false])(
      "reports a confirmed ChatGPT handoff once (host delivered: %s)",
      async (delivered) => {
        vi.useFakeTimers();
        window.location.search = MCP_BRIDGE_SEARCH;
        isOpenAiMcpAppHostMock.mockReturnValue(true);
        sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(delivered));

        const result = sendToAgentChatAndConfirm(
          {
            message: "Apply these comments",
            submit: true,
            chatTarget: "local",
          },
          { submitMessageId: "submit-chatgpt" },
        );
        await flushMicrotasks();
        if (!delivered) reportAgentChatSubmitResult("submit-chatgpt", true);
        await result;

        expect(submitted()).toEqual([
          expect.objectContaining({
            routed_to: "mcp_host",
            submit_message_id: "submit-chatgpt",
          }),
        ]);
      },
    );

    it("keeps a confirmed ChatGPT handoff delivered when a JS caller sends no message", async () => {
      vi.useFakeTimers();
      window.location.search = MCP_BRIDGE_SEARCH;
      isOpenAiMcpAppHostMock.mockReturnValue(true);
      sendMcpAppHostMessageMock.mockReturnValue(Promise.resolve(true));

      const result = await sendToAgentChatAndConfirm(
        { submit: true, chatTarget: "local" } as never,
        { submitMessageId: "submit-no-message" },
      );

      expect(result).toMatchObject({ delivered: true });
      expect(submitted()).toEqual([]);
    });

    it("reports nothing for a prefill or a local send", () => {
      vi.useFakeTimers();
      frameState.inBuilderFrame = true;
      sendToAgentChat({ message: "draft", submit: false, type: "code" });
      frameState.inBuilderFrame = false;
      window.location.search = MCP_BRIDGE_SEARCH;
      sendToAgentChat({ message: "draft", submit: false });
      window.location.search = "";
      sendToAgentChat({ message: "local", submit: true, chatTarget: "local" });

      // The local turn is reported by the chat runtime when it starts.
      expect(submitted()).toEqual([]);
      expect(trackEventMock).toHaveBeenCalledWith(
        "app.first_action",
        expect.objectContaining({ action: "chat_submit" }),
      );
    });

    it("still routes the prompt when analytics throws", () => {
      frameState.inBuilderFrame = true;
      trackEventMock.mockImplementation((name: string) => {
        if (name === "agent_turn_submitted") throw new Error("analytics down");
      });

      sendToAgentChat({
        message: "change this app",
        submit: true,
        type: "code",
      });

      expect(sendToBuilderChatMock).toHaveBeenCalledOnce();
    });
  });

  it("carries the sender's preset through to the parsed submit as its surface", () => {
    sendToAgentChat({ message: "outline", preset: "deck-outline" });
    const parsed = parseSubmitChatMessage({
      data: parentPostMessageSpy.mock.calls[0][0],
    } as MessageEvent);
    expect(parsed?.surface).toBe("deck-outline");
  });
});

describe("getAgentChatSubmitTarget", () => {
  it("keeps each submission's route for listeners that subscribe after the event", () => {
    reportAgentChatSubmitTarget("submit-first", "tab-shared", {
      threadId: "thread-first",
    });
    reportAgentChatSubmitTarget("submit-second", "tab-shared", {
      threadId: "thread-second",
    });
    reportAgentChatSubmitTarget("submit-no-thread", "tab-other");

    expect(getAgentChatSubmitTarget("submit-first")).toEqual({
      tabId: "tab-shared",
      threadId: "thread-first",
    });
    expect(getAgentChatSubmitTarget("submit-second")).toEqual({
      tabId: "tab-shared",
      threadId: "thread-second",
    });
    expect(getAgentChatSubmitTarget("submit-no-thread")).toEqual({
      tabId: "tab-other",
      threadId: null,
    });
    expect(getAgentChatSubmitTarget("submit-never-routed")).toBeNull();
  });

  it("forgets the oldest submissions once the history is full", () => {
    reportAgentChatSubmitTarget("submit-oldest", "tab-oldest");
    for (let index = 0; index < 100; index += 1) {
      reportAgentChatSubmitTarget(`submit-filler-${index}`, "tab-filler");
    }

    expect(getAgentChatSubmitTarget("submit-oldest")).toBeNull();
    expect(getAgentChatSubmitTarget("submit-filler-99")?.tabId).toBe(
      "tab-filler",
    );
  });
});

describe("generateTabId", () => {
  it("returns a string starting with 'chat-'", () => {
    const id = generateTabId();
    expect(id).toMatch(/^chat-/);
  });

  it("generates unique ids", () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateTabId()));
    expect(ids.size).toBe(100);
  });
});

describe("formatAgentChatContextItemsForPrompt", () => {
  it("formats multiple context nuggets as titled hidden prompt sections", () => {
    expect(
      formatAgentChatContextItemsForPrompt([
        {
          key: "a",
          title: "Selected Element",
          context: "<button>Buy</button>",
        },
        { key: "b", title: "Cart", context: "2 items" },
      ]),
    ).toBe("## Selected Element\n<button>Buy</button>\n\n## Cart\n2 items");
  });

  it("leads with the picked objects when the user used Select", () => {
    const prompt = formatAgentChatContextItemsForPrompt([
      { key: "page", title: "Dashboard", context: "Revenue dashboard" },
      {
        key: "agent-select:panel:p1",
        title: "Signups",
        context: "Panel id: p1",
      },
    ]);
    expect(prompt.startsWith("## Selected objects\n")).toBe(true);
    expect(prompt).toContain('- panel "Signups" (id: "p1")');
    expect(prompt).toContain(
      "## Dashboard\nRevenue dashboard\n\n## Signups\nPanel id: p1",
    );
  });
});

describe("filterAgentChatContextItems", () => {
  it("keeps unscoped context and only the active surface namespace", () => {
    const items = [
      { key: "selection", title: "Selection", context: "A row" },
      {
        key: "desktop-app:mail",
        title: "Mail",
        context: "Mail context",
        contextNamespace: "desktop-app:mail",
      },
      {
        key: "desktop-app:calendar",
        title: "Calendar",
        context: "Calendar context",
        contextNamespace: "desktop-app:calendar",
      },
    ];

    expect(filterAgentChatContextItems(items, "desktop-app:calendar")).toEqual([
      items[0],
      items[2],
    ]);
  });

  it("keeps another scope's context out of a chat without a scope", () => {
    const items = [
      { key: "selection", title: "Selection", context: "A row" },
      {
        key: "prefill",
        title: "Prefill",
        context: "Staged in this chat",
        targetThreadId: "thread-1",
      },
      {
        key: "other-app",
        title: "Dashboard",
        context: "Another app's page",
        contextNamespace: "other-app",
      },
    ];

    for (const namespace of [undefined, null, " "])
      expect(filterAgentChatContextItems(items, namespace, "thread-1")).toEqual(
        [items[0], items[1]],
      );
  });

  it("keeps thread-targeted context in its chat thread", () => {
    const items = [
      { key: "shared", title: "Shared", context: "Available everywhere" },
      {
        key: "prefill:thread-1",
        title: "Prefill",
        context: "First thread only",
        targetThreadId: "thread-1",
      },
      {
        key: "prefill:thread-2",
        title: "Prefill",
        context: "Second thread only",
        targetThreadId: "thread-2",
      },
    ];

    expect(filterAgentChatContextItems(items, undefined, "thread-1")).toEqual([
      items[0],
      items[1],
    ]);
    expect(filterAgentChatContextItems(items, undefined, "thread-2")).toEqual([
      items[0],
      items[2],
    ]);
    expect(filterAgentChatContextItems(items)).toEqual([items[0]]);
  });
});
