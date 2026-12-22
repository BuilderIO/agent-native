// @vitest-environment happy-dom

import { ATTACHMENT_ONLY_MESSAGE } from "@agent-native/core/shared";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const clientMocks = vi.hoisted(() => ({
  send: vi.fn(),
  prompt: "Create a usage dashboard",
  files: [] as File[],
  sendAndConfirm: vi.fn(),
  hostChat: null as string | null,
  submission: null as Promise<void> | void | null,
}));

vi.mock("@agent-native/core/client/host-chat", () => ({
  useHostChat: () => clientMocks.hostChat,
}));

vi.mock("@agent-native/core/client/agent-chat", () => ({
  sendToAgentChatAndConfirm: clientMocks.sendAndConfirm,
}));

vi.mock("@agent-native/toolkit/app/chat/composer/index", () => ({
  PromptComposer: ({
    onSubmit,
    layoutVariant,
    inlineTextAttachments,
  }: {
    onSubmit: (
      value: string,
      files: File[],
      references: [],
      options: object,
    ) => Promise<void> | void;
    layoutVariant?: string;
    inlineTextAttachments?: boolean;
  }) => (
    <div
      data-layout-variant={layoutVariant}
      data-inline-text-attachments={String(inlineTextAttachments)}
    >
      <button
        type="button"
        data-testid="prompt-submit"
        onClick={() => {
          clientMocks.submission = onSubmit(
            clientMocks.prompt,
            clientMocks.files,
            [],
            {},
          );
        }}
      >
        submit
      </button>
    </div>
  ),
}));

vi.mock("@agent-native/toolkit/app/chat", async () => ({
  ...(await import("../../../../../packages/toolkit/src/app/chat/prepare-prompt-composer-agent-handoff")),
  useSendToAgentChat: () => ({
    send: clientMocks.send,
    isGenerating: false,
  }),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@tabler/icons-react", () => ({
  IconPlus: () => <span aria-hidden="true" />,
  IconChartBar: () => <span aria-hidden="true" />,
}));

vi.mock("@/components/ui/popover", () => ({
  Popover: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  PopoverContent: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  PopoverTrigger: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
}));

import { NewDashboardDialog } from "./NewDashboardDialog";

describe("NewDashboardDialog", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.clearAllMocks();
    clientMocks.prompt = "Create a usage dashboard";
    clientMocks.files = [];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    clientMocks.hostChat = null;
    clientMocks.submission = null;
    act(() => root.unmount());
    container.remove();
  });

  it("starts dashboard creation in an isolated chat tab", async () => {
    await act(async () => {
      root.render(<NewDashboardDialog />);
    });

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid=prompt-submit]")
        ?.click();
    });

    expect(clientMocks.send).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Create a usage dashboard",
        submit: true,
        newTab: true,
        reuseEmptyTab: true,
      }),
    );
  });

  it("sends an attachment-only text prompt through the shared handoff", async () => {
    clientMocks.prompt = ATTACHMENT_ONLY_MESSAGE;
    clientMocks.files = [
      new File(["Create a usage dashboard"], "prompt.txt", {
        type: "text/plain",
      }),
    ];
    await act(async () => {
      root.render(<NewDashboardDialog />);
    });

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid=prompt-submit]")
        ?.click();
      await vi.waitFor(() => expect(clientMocks.send).toHaveBeenCalledOnce());
    });

    expect(
      container
        .querySelector("[data-testid=prompt-submit]")
        ?.closest("[data-inline-text-attachments]")
        ?.getAttribute("data-inline-text-attachments"),
    ).toBe("false");
    expect(clientMocks.send).toHaveBeenCalledWith(
      expect.objectContaining({
        message: ATTACHMENT_ONLY_MESSAGE,
        attachments: [
          {
            type: "file",
            name: "prompt.txt",
            contentType: "text/plain",
            data: "data:text/plain;base64,Q3JlYXRlIGEgdXNhZ2UgZGFzaGJvYXJk",
          },
        ],
        submit: true,
      }),
    );
  });

  it("uses the compact composer frame inside the popover", async () => {
    await act(async () => {
      root.render(<NewDashboardDialog />);
    });

    expect(
      container
        .querySelector("[data-layout-variant]")
        ?.getAttribute("data-layout-variant"),
    ).toBe("compact");
  });

  it("hands the prompt to the Desktop main chat once and opens it", async () => {
    clientMocks.hostChat = "desktop";
    clientMocks.sendAndConfirm.mockResolvedValue({
      tabId: "t",
      delivered: true,
    });
    await act(async () => {
      root.render(<NewDashboardDialog />);
    });

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid=prompt-submit]")
        ?.click();
      await clientMocks.submission;
    });

    expect(clientMocks.send).not.toHaveBeenCalled();
    expect(clientMocks.sendAndConfirm).toHaveBeenCalledTimes(1);
    expect(clientMocks.sendAndConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Create a usage dashboard",
        context: expect.stringMatching(
          /^The user wants to create a new analytics dashboard\. /,
        ),
        submit: true,
        openSidebar: true,
      }),
    );
  });

  it("keeps the typed prompt when Desktop does not take it", async () => {
    clientMocks.hostChat = "desktop";
    clientMocks.sendAndConfirm.mockResolvedValue({
      tabId: "t",
      delivered: false,
      reason: "host-unavailable",
    });
    await act(async () => {
      root.render(<NewDashboardDialog />);
    });

    let failure: unknown;
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid=prompt-submit]")
        ?.click();
      failure = await Promise.resolve(clientMocks.submission).catch(
        (error: unknown) => error,
      );
    });

    expect(failure).toBeInstanceOf(Error);
    expect(clientMocks.send).not.toHaveBeenCalled();
  });

  it("keeps the MCP app on the existing send path", async () => {
    clientMocks.hostChat = "mcp-app";
    await act(async () => {
      root.render(<NewDashboardDialog />);
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid=prompt-submit]")
        ?.click();
    });
    expect(clientMocks.sendAndConfirm).not.toHaveBeenCalled();
    expect(clientMocks.send).toHaveBeenCalledTimes(1);
  });
});
