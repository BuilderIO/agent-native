// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const agentState = vi.hoisted(() => ({ state: "unknown" }));
const sendToAgentChat = vi.hoisted(() => vi.fn());
const setupCard = vi.hoisted(() => vi.fn(() => "shared setup"));

vi.mock("@agent-native/core/client/agent-chat", () => ({
  sendToAgentChat,
  useAgentEngineConfigured: () => ({
    missing: agentState.state === "missing",
    state: agentState.state,
  }),
}));

vi.mock("@agent-native/toolkit/app/chat/chat/run-recovery", () => ({
  BuilderSetupCard: setupCard,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/components/ui/popover", () => ({
  Popover: ({ children }: { children: React.ReactNode }) => children,
  PopoverContent: ({ children }: { children: React.ReactNode }) => children,
  PopoverTrigger: ({ children }: { children: React.ReactNode }) => children,
}));

import {
  contentBlockRegistry,
  createContentBlockRenderContext,
  workingCopyBlockRegistry,
} from "./contentBlockRegistry";

function renderBlockAction() {
  const context = createContentBlockRenderContext({ documentId: "document-1" });
  return context.renderEditSurface?.({
    title: "Checklist",
    trigger: <button type="button">Edit</button>,
    children: <div>Block contents</div>,
    open: true,
    onOpenChange: vi.fn(),
    variant: "menu",
    blockId: "block-1",
    blockType: "checklist",
    blockData: { items: [] },
  });
}

describe("Content structured-block AI prompt readiness gate", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    agentState.state = "unknown";
    sendToAgentChat.mockReset();
    setupCard.mockClear();
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function render() {
    act(() => root.render(renderBlockAction()));
    return container.querySelector("textarea")!;
  }

  it("keeps the field locked and offers shared setup only after a confirmed missing result", () => {
    agentState.state = "missing";

    const textarea = render();
    const action = textarea.parentElement?.parentElement;

    expect(textarea.disabled).toBe(true);
    expect(setupCard).toHaveBeenCalledWith(
      expect.objectContaining({
        fullWidth: true,
        layout: "sidebar",
      }),
      undefined,
    );
    expect(action?.firstChild?.textContent).toBe("shared setup");
    expect(sendToAgentChat).not.toHaveBeenCalled();
  });

  it("keeps drafts editable while readiness is checked without allowing submission", () => {
    const textarea = render();
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!.set!;
    act(() => {
      setValue.call(textarea, "  Add a clear title  ");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
    void act(() =>
      textarea.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      ),
    );

    expect(textarea.disabled).toBe(false);
    expect(textarea.value).toBe("  Add a clear title  ");
    expect(container.textContent).not.toContain("setup.checkingProvider");
    expect(sendToAgentChat).not.toHaveBeenCalled();
    expect(setupCard).not.toHaveBeenCalled();
  });

  it("locks drafts when readiness cannot be checked", () => {
    agentState.state = "unavailable";

    const textarea = render();

    expect(textarea.disabled).toBe(true);
    expect(container.textContent).toContain("setup.providerStatusUnavailable");
    expect(setupCard).not.toHaveBeenCalled();
  });

  it("submits the unchanged focused-block prompt once an LLM provider is ready", () => {
    agentState.state = "configured";

    const textarea = render();
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!.set!;
    act(() => {
      setValue.call(textarea, "  Add a clear title  ");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
    void act(() =>
      textarea.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      ),
    );

    expect(textarea.disabled).toBe(false);
    expect(sendToAgentChat).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "content",
        submit: true,
        openSidebar: true,
        message: "Add a clear title",
        context: expect.stringContaining("Document block id: block-1"),
      }),
    );
  });
});

describe("Content blocks in a working copy", () => {
  it("draws only blocks that make no request to Content, and offers no upload", () => {
    for (const type of ["checklist", "code", "table-block", "callout"]) {
      expect(workingCopyBlockRegistry.get(type)).toBe(
        contentBlockRegistry.get(type),
      );
    }
    for (const type of ["custom-html", "link-card", "analytics-chart"]) {
      const spec = workingCopyBlockRegistry.get(type);
      expect(spec).toBeDefined();
      expect(spec?.Read).not.toBe(contentBlockRegistry.get(type)?.Read);
    }

    const ctx = createContentBlockRenderContext({
      canEdit: true,
      workingCopy: true,
    });
    expect(ctx.uploadFile).toBeUndefined();
    const container = document.createElement("div");
    const root = createRoot(container);
    act(() =>
      root.render(
        ctx.renderBlock?.({
          block: {
            type: "custom-html",
            id: "nested-1",
            data: { html: '<img src="./local.png">' },
          },
        }),
      ),
    );
    expect(
      container.querySelector("[data-working-copy-block-hidden]")?.textContent,
    ).toBe("localFiles.workingCopyBlockHidden");
    expect(container.querySelector("img, iframe")).toBeNull();
    act(() => root.unmount());
  });
});
