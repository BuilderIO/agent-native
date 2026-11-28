// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const useLabMock = vi.hoisted(() => vi.fn(() => false));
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

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => {
    const flatKey = key.startsWith("agentChat.")
      ? key.slice("agentChat.".length)
      : key;
    return (enUS as Record<string, string>)[flatKey] ?? key;
  },
}));

vi.mock("@agent-native/core/client/labs/use-lab", async () => {
  const { useQueryClient } = await import("@tanstack/react-query");
  return {
    useLab: (...args: unknown[]) => useLabMock(...args),
    useHasQueryClient: () => {
      try {
        useQueryClient();
        return true;
      } catch {
        return false;
      }
    },
  };
});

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

vi.mock("@agent-native/toolkit/ui/dropdown-menu", () => ({
  DropdownMenuItem: ({
    children,
    onSelect,
    ...rest
  }: {
    children: ReactNode;
    onSelect?: () => void;
    [key: string]: unknown;
  }) => (
    <button type="button" role="menuitem" onClick={onSelect} {...rest}>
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
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    queryClient = new QueryClient();
    useLabMock.mockReturnValue(false);
    useExternalAgentHostMock.mockReturnValue(null);
    writeClipboardTextMock.mockReset().mockResolvedValue(true);
    toastSuccessMock.mockReset();
    toastErrorMock.mockReset();
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const renderWithQuery = (node: ReactNode) =>
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>{node}</QueryClientProvider>,
      );
    });

  it("stays hidden by default when the lab and feature flag are off", () => {
    renderWithQuery(<ConnectToYourAgentPill variant="hero" />);
    expect(container.querySelector("button")).toBeNull();
  });

  it("stays hidden without crashing when no QueryClientProvider is present", () => {
    useLabMock.mockReturnValue(true);
    act(() => {
      root.render(<ConnectToYourAgentPill variant="hero" />);
    });
    expect(container.querySelector("button")).toBeNull();
  });

  it("stays hidden when already running inside an external agent host", () => {
    useLabMock.mockReturnValue(true);
    useExternalAgentHostMock.mockReturnValue({ id: "claude", label: "Claude" });
    renderWithQuery(<ConnectToYourAgentPill variant="hero" />);
    expect(container.querySelector("button")).toBeNull();
  });

  it("renders the pill when enabled and copies the llms.txt connect prompt on click", async () => {
    useLabMock.mockReturnValue(true);
    renderWithQuery(<ConnectToYourAgentPill variant="hero" />);

    const button = container.querySelector("button");
    expect(button).not.toBeNull();
    expect(button?.textContent).toContain("Connect to your agent");
    expect(button?.getAttribute("data-copy-status")).toBe("idle");

    await act(async () => {
      button?.click();
      await Promise.resolve();
    });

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

  it("renders the chat menu item when enabled and copies with toast feedback", async () => {
    useLabMock.mockReturnValue(true);
    renderWithQuery(<ConnectToYourAgentMenuItem />);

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
