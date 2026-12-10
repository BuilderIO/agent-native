// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  composerProps: null as Record<string, unknown> | null,
  rootProps: null as Record<string, unknown> | null,
  navigateWithTransition: vi.fn(),
  navigate: vi.fn(),
  markHomeHandoff: vi.fn(),
  uploadFiles: vi.fn(),
  startVoice: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT:
    () =>
    (key: string, params?: Record<string, string>): string =>
      params ? `${key}|${Object.values(params).join("|")}|${key}:end` : key,
}));
vi.mock("@agent-native/core/client/agent-chat", () => ({
  markAgentChatHomeHandoff: state.markHomeHandoff,
  markClientDraftThread: vi.fn(),
  navigateWithAgentChatViewTransition: state.navigateWithTransition,
}));
vi.mock("@agent-native/core/client/agentkit-chat/transport", () => ({
  createAgentNativeAgentKitTransport: () => ({ id: "home-transport" }),
}));
vi.mock("@agent-native/toolkit/app/agentkit/react/components", () => ({
  AgentKitComposer: (props: Record<string, unknown>) => {
    state.composerProps = props;
    return null;
  },
}));
vi.mock("@agent-native/toolkit/app/agentkit/react/context", () => ({
  useAgentKitControl: () => ({ uploadFiles: state.uploadFiles }),
}));
vi.mock("@agent-native/toolkit/app/chat", () => ({
  ConnectToYourAgentPill: () => null,
}));
vi.mock("@agent-native/toolkit/app/chat/agentkit-chat/composer", () => ({
  CoreComposerRuntimeProvider: ({
    children,
  }: {
    children: React.ReactNode;
  }) => <>{children}</>,
}));
vi.mock("@agent-native/toolkit/app/chat/composer", () => ({
  useRealtimeVoiceModeOptional: () => ({ start: state.startVoice }),
}));
vi.mock("@agent-native/toolkit/app/chat/agentkit-chat/index", () => ({
  CoreAgentKitRoot: (props: Record<string, unknown>) => {
    state.rootProps = props;
    return <>{props.children as React.ReactNode}</>;
  },
}));
vi.mock("@agent-native/toolkit/app/shared", () => ({
  WaveBackground: () => null,
}));
vi.mock("@agent-native/toolkit/app/shared/AgentNativeIcon", () => ({
  AgentNativeIcon: () => <svg />,
}));
vi.mock("@/components/ui/button", () => ({
  Button: ({
    asChild,
    children,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean }) =>
    asChild ? <>{children}</> : <button {...props}>{children}</button>,
}));
vi.mock("@/lib/tab-id", () => ({ TAB_ID: "home-tab" }));
vi.mock("react-router", () => ({ useNavigate: () => state.navigate }));

import HomePage from "./HomePage";

describe("HomePage", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    state.composerProps = null;
    state.rootProps = null;
    state.navigateWithTransition.mockReset();
    state.markHomeHandoff.mockReset();
    state.uploadFiles.mockReset();
    state.uploadFiles.mockResolvedValue([]);
    state.startVoice.mockReset();
    state.startVoice.mockResolvedValue(undefined);
    window.sessionStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("embeds the chat page composer gated on a connected model", () => {
    act(() => root.render(<HomePage />));

    expect(container.querySelector("h1")?.textContent).toBe("home.title");
    expect(state.composerProps).toMatchObject({
      requireAgentEngine: true,
      placeholder: "chat.composerPlaceholder",
    });
    expect(state.rootProps?.threadId).toEqual(expect.stringMatching(/^chat-/));
    expect(state.composerProps?.threadId).toBe(state.rootProps?.threadId);
  });

  it("hands the full supported composer payload to the full chat page", async () => {
    act(() => root.render(<HomePage />));
    const threadId = state.rootProps?.threadId as string;

    const onLocalSubmit = vi.fn();
    const uploadedAttachment = {
      type: "file",
      name: "notes.txt",
      mediaType: "text/plain",
      url: "https://uploads.example/notes.txt",
    };
    state.uploadFiles.mockResolvedValue([uploadedAttachment]);
    const references = [
      {
        type: "file",
        path: "actions/hello.ts",
        name: "hello.ts",
        source: "workspace",
      },
    ];
    const contextItems = [
      { key: "project", title: "Project", context: "Use project defaults." },
    ];
    expect(state.composerProps).not.toHaveProperty("onModeChange");
    const onSubmit = state.composerProps?.onSubmit as (
      text: string,
      files: File[],
      references: unknown[],
      options: {
        engine: string;
        model: string;
        effort: string;
        intent: "queued";
        steer: true;
        contextItems: typeof contextItems;
        composerModeContext: string;
        requestMode: "plan";
        submissionId: string;
        onLocalSubmit: () => void;
      },
    ) => Promise<void>;
    const file = new File(["notes"], "notes.txt", { type: "text/plain" });
    await act(async () =>
      onSubmit("Call the hello action for Sam", [file], references, {
        engine: "anthropic",
        model: "claude-example",
        effort: "high",
        intent: "queued",
        steer: true,
        contextItems,
        composerModeContext: "Use the selected action.",
        requestMode: "plan",
        submissionId: "client-request-home",
        onLocalSubmit,
      }),
    );

    expect(state.uploadFiles).toHaveBeenCalledWith([
      {
        name: "notes.txt",
        mediaType: "text/plain",
        size: file.size,
        body: file,
      },
    ]);
    expect(state.navigateWithTransition).toHaveBeenCalledWith(
      state.navigate,
      `/chat/${threadId}`,
      {
        state: {
          initialMessage: "Call the hello action for Sam",
          initialComposerOptions: {
            intent: "queued",
            steer: true,
            engine: "anthropic",
            model: "claude-example",
            effort: "high",
            contextItems,
            composerModeContext: "Use the selected action.",
            mode: "plan",
            references,
            uploadedAttachments: [uploadedAttachment],
          },
        },
      },
    );
    expect(state.markHomeHandoff).toHaveBeenCalledWith("chat");
    expect(state.markHomeHandoff.mock.invocationCallOrder[0]).toBeLessThan(
      state.navigateWithTransition.mock.invocationCallOrder[0] ??
        Number.NEGATIVE_INFINITY,
    );
    expect(onLocalSubmit).toHaveBeenCalledOnce();
  });

  it("starts voice chat on the home thread and opens that thread", () => {
    act(() => root.render(<HomePage />));
    const threadId = state.rootProps?.threadId as string;

    act(() => (state.composerProps?.onVoiceChatStart as () => void)());

    expect(state.startVoice).toHaveBeenCalledWith({ threadId });
    expect(state.markHomeHandoff).toHaveBeenCalledWith("chat");
    expect(state.navigateWithTransition).toHaveBeenCalledWith(
      state.navigate,
      `/chat/${threadId}`,
    );
    expect(state.startVoice.mock.invocationCallOrder[0]).toBeLessThan(
      state.navigateWithTransition.mock.invocationCallOrder[0] ??
        Number.NEGATIVE_INFINITY,
    );
  });

  it("shows only the heading above the composer, with no developer walkthrough", () => {
    act(() => root.render(<HomePage />));

    const hero = container.querySelector("h1")?.parentElement;
    expect(hero?.querySelectorAll("p")).toHaveLength(0);
    expect(container.querySelectorAll("code")).toHaveLength(0);
  });

  it("links to the docs and community", () => {
    act(() => root.render(<HomePage />));

    const hrefs = Array.from(container.querySelectorAll("a")).map((link) =>
      link.getAttribute("href"),
    );
    expect(hrefs).toEqual([
      "https://www.agent-native.com/docs/getting-started",
      "https://www.agent-native.com/docs/getting-started-actions",
      "https://www.agent-native.com/docs/getting-started-pages",
      "https://www.agent-native.com/docs/key-concepts",
      "https://github.com/BuilderIO/agent-native",
      "https://discord.gg/qm82StQ2NC",
    ]);
  });
});
