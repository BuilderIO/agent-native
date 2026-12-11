// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mcp = vi.hoisted(() => ({
  embedded: true,
  send: vi.fn<(chat: unknown) => Promise<boolean | null> | false>(),
}));

vi.mock("./mcp-app-host.js", () => ({
  isMcpAppWidgetEmbed: () => mcp.embedded,
  useIsMcpAppWidgetEmbed: () => mcp.embedded,
  isOpenAiMcpAppHost: () => false,
  sendMcpAppHostMessage: mcp.send,
}));

import { sendToAgentChatAndConfirm } from "./agent-chat.js";
import {
  getHostChat,
  HOST_CHAT_ERROR_EVENT,
  submitToHostChat,
  type HostChatError,
} from "./host-chat.js";

const PNG = "iVBORw0KGgo=";

describe("host chat in an MCP App", () => {
  const errors: HostChatError[] = [];
  const running: unknown[] = [];
  const onError = (event: Event) =>
    errors.push((event as CustomEvent<HostChatError>).detail);
  const onRunning = (event: Event) =>
    running.push((event as CustomEvent).detail);

  beforeEach(() => {
    mcp.embedded = true;
    mcp.send.mockReset();
    errors.length = 0;
    running.length = 0;
    window.addEventListener(HOST_CHAT_ERROR_EVENT, onError);
    window.addEventListener("agentNative.chatRunning", onRunning);
  });

  afterEach(() => {
    window.removeEventListener(HOST_CHAT_ERROR_EVENT, onError);
    window.removeEventListener("agentNative.chatRunning", onRunning);
  });

  it("reports the MCP App as the host", () => {
    expect(getHostChat()).toBe("mcp-app");
  });

  it("sends the message, context, images and text attachments to the host", async () => {
    mcp.send.mockResolvedValue(true);
    const result = await submitToHostChat({
      message: "Plan the launch",
      context: "deal 7",
      mode: "plan",
      images: [`data:image/jpg;base64,${PNG}`],
      attachments: [
        { type: "text", name: "notes.txt", text: "ship friday" },
        { type: "image", name: "a.png", data: PNG, contentType: "image/png" },
        { type: "file", name: "hidden.pdf", displayOnly: true },
      ],
      tabId: "tab-1",
    });

    expect(result).toEqual({ delivered: true });
    expect(mcp.send).toHaveBeenCalledWith({
      message: "Plan the launch",
      context: "deal 7",
      mode: "plan",
      requestMode: "plan",
      content: [
        { type: "text", text: "Plan the launch" },
        { type: "image", data: PNG, mimeType: "image/jpeg" },
        { type: "text", text: "Attachment: notes.txt\nship friday" },
        { type: "image", data: PNG, mimeType: "image/png" },
      ],
    });
    expect(errors).toEqual([]);
    expect(running).toEqual([{ isRunning: false, tabId: "tab-1" }]);
  });

  it("leaves context and mode out when the prompt has none", async () => {
    mcp.send.mockResolvedValue(true);
    await submitToHostChat({ message: "Hi" });
    expect(mcp.send).toHaveBeenCalledWith({
      message: "Hi",
      content: [{ type: "text", text: "Hi" }],
    });
  });

  it.each([
    [null, "host-unconfirmed"],
    [false, "host-unavailable"],
  ] as const)(
    "reports a host that answers %s as %s",
    async (answer, reason) => {
      mcp.send.mockResolvedValue(answer);
      const result = await submitToHostChat({ message: "Hi" });
      expect(result).toEqual({ delivered: false, reason });
      expect(errors).toEqual([{ reason, partial: false }]);
    },
  );

  it("reports a host with no message bridge as unavailable", async () => {
    mcp.send.mockReturnValue(false);
    const result = await submitToHostChat({ message: "Hi" });
    expect(result).toEqual({ delivered: false, reason: "host-unavailable" });
    expect(errors).toEqual([{ reason: "host-unavailable", partial: false }]);
  });

  it("refuses a draft, which MCP Apps cannot hold, without sending", async () => {
    const result = await submitToHostChat({ message: "Hi", submit: false });
    expect(result).toEqual({ delivered: false, reason: "draft-unsupported" });
    expect(errors).toEqual([{ reason: "draft-unsupported", partial: false }]);
    expect(mcp.send).not.toHaveBeenCalled();
  });

  it.each([
    ["a file attachment", { attachments: [{ type: "file", name: "a.pdf" }] }],
    [
      "an unsupported image type",
      {
        attachments: [
          {
            type: "image",
            name: "a.svg",
            data: "data:image/svg+xml;base64,PHN2Zz4=",
          },
        ],
      },
    ],
    ["a non-data image", { images: ["https://example.test/a.png"] }],
  ])("refuses %s without sending", async (_label, extra) => {
    const result = await submitToHostChat({ message: "Hi", ...extra });
    expect(result).toEqual({
      delivered: false,
      reason: "attachments-unsupported",
    });
    expect(errors).toEqual([
      { reason: "attachments-unsupported", partial: false },
    ]);
    expect(mcp.send).not.toHaveBeenCalled();
  });

  it("confirms a send from sendToAgentChatAndConfirm through the host", async () => {
    mcp.send.mockResolvedValue(true);
    const result = await sendToAgentChatAndConfirm({
      message: "Which deals close this month?",
      submit: true,
      chatTarget: "local",
      requestMode: "act",
      tabId: "tab-9",
    });
    expect(result).toEqual({ tabId: "tab-9", delivered: true });
    expect(mcp.send).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Which deals close this month?",
        mode: "act",
      }),
    );
  });

  it("returns the host's refusal from sendToAgentChatAndConfirm", async () => {
    mcp.send.mockResolvedValue(false);
    const result = await sendToAgentChatAndConfirm({
      message: "Hi",
      tabId: "tab-2",
    });
    expect(result).toEqual({
      tabId: "tab-2",
      delivered: false,
      reason: "host-unavailable",
    });
  });
});
