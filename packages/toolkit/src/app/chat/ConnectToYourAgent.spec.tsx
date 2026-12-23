// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const appBasePathMock = vi.hoisted(() => vi.fn(() => ""));
const useExternalAgentHostMock = vi.hoisted(() =>
  vi.fn((): { id: string; label: string } | null => null),
);
const useMcpConnectIdentityMock = vi.hoisted(() =>
  vi.fn(() => ({
    status: "ready" as const,
    identity: {
      appName: "Community",
      appUrl: "https://community.agent-native.com",
      mcpUrl: "https://community.agent-native.com/mcp",
      serverName: "agent-native-community",
      environment: "production" as const,
      connect: true,
    },
    retry: () => {},
  })),
);
const writeClipboardTextMock = vi.hoisted(() => vi.fn(async () => true));
const toastSuccessMock = vi.hoisted(() => vi.fn());
const toastErrorMock = vi.hoisted(() => vi.fn());

import enUS from "../i18n/catalogs/en-US.js";

vi.mock("@agent-native/core/client/api-path", () => ({
  appBasePath: () => appBasePathMock(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => {
    const flatKey = key.startsWith("agentChat.")
      ? key.slice("agentChat.".length)
      : key;
    return (enUS as Record<string, string>)[flatKey] ?? key;
  },
}));

vi.mock("@agent-native/core/client/mcp-connect-identity", () => ({
  useMcpConnectIdentity: () => useMcpConnectIdentityMock(),
}));

vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: (text: string) => writeClipboardTextMock(text),
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: (...args: unknown[]) => toastErrorMock(...args),
  },
}));

vi.mock("./external-agent-host.js", () => ({
  useExternalAgentHost: () => useExternalAgentHostMock(),
}));

vi.mock("@agent-native/toolkit/ui/base-ui/menu", () => ({
  MenuItem: ({
    children,
    onClick,
    ...rest
  }: {
    children: ReactNode;
    onClick?: () => void;
    [key: string]: unknown;
  }) => (
    <button type="button" role="menuitem" onClick={onClick} {...rest}>
      {children}
    </button>
  ),
}));

import {
  ConnectToYourAgentMenuItem,
  ConnectToYourAgentPill,
} from "./ConnectToYourAgent.js";

describe("ConnectToYourAgent", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    useExternalAgentHostMock.mockReturnValue(null);
    appBasePathMock.mockReturnValue("");
    writeClipboardTextMock.mockReset().mockResolvedValue(true);
    toastSuccessMock.mockReset();
    toastErrorMock.mockReset();
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    window.history.replaceState(null, "", "/");
    vi.unstubAllGlobals();
  });

  const render = (node: ReactNode) => act(() => root.render(node));

  it("stays hidden when already running inside an external agent host", () => {
    useExternalAgentHostMock.mockReturnValue({ id: "claude", label: "Claude" });
    render(<ConnectToYourAgentPill variant="hero" />);
    expect(container.querySelector("button")).toBeNull();
  });

  // oracle-change: Removing the lab gate makes the pill visible by default without a query provider.
  it("renders the pill by default and copies the llms.txt connect prompt on click", async () => {
    render(<ConnectToYourAgentPill variant="hero" />);

    const button = container.querySelector("button");
    expect(button).not.toBeNull();
    // oracle-change: the pill now reads "Connect all your agents"; the menu item keeps its own label
    expect(button?.textContent).toContain("Connect all your agents");
    expect(button?.getAttribute("data-copy-status")).toBe("idle");
    const status = container.querySelector('[role="status"]');
    expect(status?.textContent).toBe("");

    await act(async () => {
      button?.click();
      await Promise.resolve();
    });

    expect(status?.textContent).toBe("Copied prompt");
    expect(button?.textContent).toContain("Connect all your agents");
    expect(writeClipboardTextMock).toHaveBeenCalledTimes(1);
    const copiedPrompt = writeClipboardTextMock.mock.calls[0]?.[0];
    expect(copiedPrompt).toContain("Community");
    expect(copiedPrompt).toContain("https://community.agent-native.com");
    expect(copiedPrompt).toContain(
      "https://community.agent-native.com/mcp/connect/llms.txt",
    );
    expect(button?.getAttribute("data-copy-status")).toBe("copied");
    expect(button?.textContent).toContain("Copied prompt");
  });

  it("copies the app-relative view from a Labs URL", async () => {
    appBasePathMock.mockReturnValue("/community-2");
    window.history.replaceState(null, "", "/community-2/feed?sort=recent");
    render(<ConnectToYourAgentPill variant="sidebar-empty" />);

    await act(async () => container.querySelector("button")?.click());

    expect(writeClipboardTextMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "(https://community.agent-native.com/feed?sort=recent)",
      ),
    );
  });

  it("renders the chat menu item by default and copies with toast feedback", async () => {
    render(<ConnectToYourAgentMenuItem />);

    const item = container.querySelector('[role="menuitem"]') as HTMLElement;
    expect(item).not.toBeNull();
    expect(item.textContent).toContain("Connect to your agent");

    await act(async () => {
      item.click();
      await Promise.resolve();
    });

    expect(writeClipboardTextMock).toHaveBeenCalledTimes(1);
    expect(toastSuccessMock).toHaveBeenCalledTimes(1);
  });
});
