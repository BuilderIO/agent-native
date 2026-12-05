// @vitest-environment happy-dom

import {
  AssistantRuntimeProvider,
  useLocalRuntime,
  type ChatModelAdapter,
  type AttachmentAdapter,
} from "@assistant-ui/react";
import { Editor } from "@tiptap/core";
import { EditorView } from "@tiptap/pm/view";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({
  toast: { success: vi.fn() },
}));

import { AssistantUiStaleIndexErrorBoundary } from "../app/chat/composer/assistant-ui-recovery.js";
import { TooltipProvider } from "../ui/tooltip.js";
import { getComposerDraftKey } from "./draft-key.js";
import { PromptComposer } from "./PromptComposer.js";
import { ComposerRuntimeAdaptersProvider } from "./runtime-adapters.js";
import {
  canSubmitComposerContent,
  canRemoveVoicePreview,
  isVoicePreviewRangeValid,
  compactComposerModelName,
  createTiptapComposerExtensions,
  focusComposerEditorWhenVisible,
  displayableComposerModeMessage,
  getComposerSendTooltipKey,
  getComposerSubmitIntentForEnterKey,
  getComposerPopoverPosition,
  getComposerPopoverAnchorPosition,
  getComposerReasoningEffortOptions,
  getOversizedDocumentAttachmentError,
  handleComposerFileDrop,
  insertComposerHardBreakAndScrollIntoView,
  isOpenAiModelProviderGroup,
  isComposerEditorUsable,
  formatVoiceTranscriptForComposer,
  hasConfiguredCloudProvider,
  MODEL_SELECTOR_POPOVER_STYLE,
  mentionItemMatchesQuery,
  mentionItemsForQuery,
  modelProviderGroupLabel,
  resolveContextChipBackspaceAction,
  shouldRenderModelSelector,
  shouldShowOnlyConnectPath,
  TiptapComposer,
  type TiptapComposerHandle,
  type TiptapComposerProps,
} from "./TiptapComposer.js";

const emptyChatModelAdapter: ChatModelAdapter = {
  async *run() {},
};

let container: HTMLDivElement;
let root: Root;

/**
 * A draft written by this tab session: the composer stores it in localStorage
 * and marks the browser-tab session, which is what lets a reload restore it.
 * Seeding only localStorage models a draft left behind by an earlier session.
 */
function seedDraftForThisSession(scope: string | undefined, html: string) {
  const key = getComposerDraftKey(scope);
  localStorage.setItem(key, html);
  sessionStorage.setItem(`an-composer-draft-session:${key}`, "1");
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("createTiptapComposerExtensions", () => {
  it("ignores a resize queued after the hidden-shell editor is destroyed", () => {
    let resizeObserverCallback: ResizeObserverCallback | undefined;
    const observer = {
      disconnect: vi.fn(),
      observe: vi.fn(),
      unobserve: vi.fn(),
    };
    class MockResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        resizeObserverCallback = callback;
      }
      observe = observer.observe;
      unobserve = observer.unobserve;
      disconnect = observer.disconnect;
    }
    vi.stubGlobal("ResizeObserver", MockResizeObserver);

    const shell = document.createElement("div");
    shell.style.display = "none";
    document.body.appendChild(shell);
    const element = document.createElement("div");
    shell.appendChild(element);
    const editor = new Editor({
      element,
      extensions: createTiptapComposerExtensions(() => "Message agent..."),
    });

    try {
      focusComposerEditorWhenVisible(editor);
      expect(observer.observe).toHaveBeenCalledWith(editor.view.dom);
      expect(resizeObserverCallback).toBeTypeOf("function");

      editor.destroy();
      shell.style.display = "block";

      expect(observer.disconnect).toHaveBeenCalled();
      expect(() =>
        resizeObserverCallback?.([], observer as ResizeObserver),
      ).not.toThrow();
    } finally {
      if (!editor.isDestroyed) editor.destroy();
      shell.remove();
    }
  });

  it("keeps consecutive prefills in the editor through the chat recovery boundary", async () => {
    let prefill: (text: string) => void;
    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      const [text, setText] = React.useState("");
      const [revision, setRevision] = React.useState(0);
      prefill = (next) => {
        setText(next);
        setRevision((value) => value + 1);
      };
      return React.createElement(
        ComposerRuntimeAdaptersProvider,
        {
          adapters: {
            agentChat: {
              StaleIndexBoundary: AssistantUiStaleIndexErrorBoundary,
            },
          },
        },
        React.createElement(
          AssistantRuntimeProvider,
          { runtime },
          React.createElement(PromptComposer, {
            initialText: text,
            initialTextKey: revision,
            onTextChange: setText,
            draftScope: "consecutive-prefills",
            includeDefaultSlashSkills: false,
            voiceEnabled: false,
          }),
        ),
      );
    }
    await act(async () => {
      root.render(React.createElement(Harness));
    });
    await act(async () => {
      prefill!("Earlier navigation prefill");
    });
    expect(
      container.querySelector(".agent-composer-prosemirror")?.textContent,
    ).toBe("Earlier navigation prefill");
    await act(async () => {
      prefill!("Later queued draft");
    });
    expect(
      container.querySelector(".agent-composer-prosemirror")?.textContent,
    ).toBe("Later queued draft");
  });
  it("refreshes the rendered placeholder after a locale change", () => {
    let placeholder = "Ask the agent...";
    const element = document.createElement("div");
    const editor = new Editor({
      element,
      extensions: createTiptapComposerExtensions(() => placeholder),
    });

    expect(
      element
        .querySelector(".is-editor-empty")
        ?.getAttribute("data-placeholder"),
    ).toBe("Ask the agent...");

    placeholder = "Frag den Agenten...";
    editor.view.dispatch(editor.state.tr.setSelection(editor.state.selection));

    expect(
      element
        .querySelector(".is-editor-empty")
        ?.getAttribute("data-placeholder"),
    ).toBe("Frag den Agenten...");
    editor.destroy();
  });

  it("rejects a truthy editor after BFCache/remount destruction", () => {
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: createTiptapComposerExtensions(() => "Message agent..."),
    });

    expect(isComposerEditorUsable(editor)).toBe(true);
    editor.destroy();
    expect(editor).toBeTruthy();
    expect(editor.isDestroyed).toBe(true);
    expect(isComposerEditorUsable(editor)).toBe(false);
    expect(() => {
      if (isComposerEditorUsable(editor)) editor.commands.clearContent();
    }).not.toThrow();
  });

  it("offers explicit effort levels without legacy Auto", () => {
    expect(getComposerReasoningEffortOptions("auto")).toEqual([
      "low",
      "medium",
      "high",
      "xhigh",
      "max",
    ]);
    expect(getComposerReasoningEffortOptions("claude-sonnet-5")).not.toContain(
      "auto",
    );
  });

  it("uses model tiers in the composer preview", () => {
    expect(compactComposerModelName("gpt-5.6-sol")).toBe("Sol");
    expect(compactComposerModelName("gpt-5-6-terra")).toBe("Terra");
    expect(compactComposerModelName("openai/gpt-5.6-luna")).toBe("Luna");
    expect(compactComposerModelName("gpt-6-sol")).toBe("Sol");
    expect(compactComposerModelName("openai/gpt-6-luna")).toBe("Luna");
    expect(compactComposerModelName("openai/gpt-6-astra")).toBe("Astra");
    expect(compactComposerModelName("openai/gpt-6-astra-pro")).toBe(
      "Astra Pro",
    );
    expect(compactComposerModelName("google/gemini-3.8-flash")).toBe("Flash");
    expect(compactComposerModelName("qwen/qwen3.8-max-0902")).toBe("Max");
    expect(compactComposerModelName("qwen3-coder")).toBe("Coder");
    expect(compactComposerModelName("constructor")).toBe("constructor");
    expect(compactComposerModelName("claude-sonnet-5")).toBe("Sonnet");
    expect(compactComposerModelName("claude-sonnet-5-5")).toBe("Sonnet");
    expect(compactComposerModelName("anthropic/claude-opus-5.5")).toBe("Opus");
    expect(compactComposerModelName("gemini-3-5-flash-lite")).toBe(
      "Flash-Lite",
    );
    expect(compactComposerModelName("grok-code-fast")).toBe("Code Fast");
    expect(compactComposerModelName("x-ai/grok-build-0.1")).toBe("Build");
    expect(compactComposerModelName("deepseek-v3-1")).toBe("DeepSeek v3.1");
    expect(compactComposerModelName("deepseek-v4-1-flash")).toBe(
      "DeepSeek V4.1 Flash",
    );
    expect(compactComposerModelName("z-ai-glm-5-3-flash")).toBe(
      "GLM 5.3 Flash",
    );
    expect(compactComposerModelName("codex-cli")).toBe("Codex");

    const translate = (key: string, options?: Record<string, unknown>) =>
      key === "agentChat.composer.defaultModel"
        ? "Standardmodell"
        : String(options?.defaultValue ?? key);
    expect(compactComposerModelName("auto", translate)).toBe("Standardmodell");
  });

  it("limits Codex to OpenAI model providers", () => {
    expect(
      isOpenAiModelProviderGroup({
        engine: "builder",
        label: "OpenAI",
        models: ["gpt-5.6-luna"],
      }),
    ).toBe(true);
    expect(
      isOpenAiModelProviderGroup({
        engine: "ai-sdk:google",
        label: "Gemini",
        models: ["gemini-3.5-flash"],
      }),
    ).toBe(false);
    expect(
      isOpenAiModelProviderGroup({
        engine: "custom-gateway",
        label: "Custom",
        models: ["gpt-5.6-luna"],
      }),
    ).toBe(true);
    expect(
      isOpenAiModelProviderGroup({
        engine: "ai-sdk:openrouter",
        label: "OpenRouter",
        models: ["openai/gpt-5.6-luna"],
      }),
    ).toBe(true);
    expect(
      isOpenAiModelProviderGroup({
        engine: "codex-cli",
        label: "OpenAI",
        models: ["gpt-5.6-luna"],
      }),
    ).toBe(true);
    expect(
      isOpenAiModelProviderGroup({
        engine: "codex-cli",
        label: "OpenAI",
        models: ["codex-cli"],
      }),
    ).toBe(false);
  });

  it("keeps the prompt composer schema minimal and restores legacy draft HTML", () => {
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: createTiptapComposerExtensions(() => "Message agent..."),
    });

    expect(Object.keys(editor.schema.marks)).toEqual([]);
    expect(Object.keys(editor.schema.nodes).sort()).toEqual([
      "doc",
      "fileReference",
      "hardBreak",
      "mentionReference",
      "paragraph",
      "skillReference",
      "text",
    ]);

    expect(() => {
      editor.commands.setContent(`
        <h1>Legacy heading</h1>
        <ul><li>Legacy list item</li></ul>
        <p><a href="https://example.com">Legacy link</a></p>
        <p><span data-type="file-reference" path="/tmp/example.ts"></span></p>
      `);
    }).not.toThrow();

    expect(editor.getText()).toContain("Legacy heading");
    expect(editor.getText()).toContain("Legacy list item");
    expect(editor.getText()).toContain("Legacy link");
    expect(editor.getHTML()).toContain('data-type="file-reference"');

    editor.destroy();
  });

  it("restores a scoped draft before a seeded prompt without crossing scopes", async () => {
    const scope = "draft-recovery:test";
    const draftEditor = new Editor({
      element: document.createElement("div"),
      extensions: createTiptapComposerExtensions(() => "Message agent..."),
    });
    draftEditor.commands.setContent("<p>Saved prompt</p>");
    seedDraftForThisSession(scope, draftEditor.getHTML());
    draftEditor.destroy();
    expect(localStorage.getItem(getComposerDraftKey(scope))).toContain(
      "Saved prompt",
    );

    const focusRef = React.createRef<TiptapComposerHandle>();
    const onTextChange = vi.fn();
    let harnessRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness({
      currentScope,
      plusMenuMode = "hidden",
    }: {
      currentScope?: string;
      plusMenuMode?: "full" | "hidden";
    }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      harnessRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: currentScope,
            initialText: "Seed prompt",
            initialTextKey: "seed",
            includeDefaultSlashSkills: false,
            onTextChange,
            plusMenuMode,
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      seedDraftForThisSession(undefined, "<p>Legacy prompt</p>");
      root.render(React.createElement(Harness, { currentScope: undefined }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(
      container.querySelector(".agent-composer-prosemirror")?.textContent,
    ).toBe("Seed prompt");
    expect(localStorage.getItem(getComposerDraftKey())).toContain(
      "Legacy prompt",
    );

    await act(async () => {
      root.render(React.createElement(Harness, { currentScope: scope }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(
      container.querySelector(".agent-composer-prosemirror")?.textContent,
    ).toBe("Saved prompt");
    expect(onTextChange).toHaveBeenCalledWith("Saved prompt");

    act(() => focusRef.current?.setText("Typed prompt"));
    expect(localStorage.getItem(getComposerDraftKey(scope))).toContain(
      "Typed prompt",
    );

    act(() =>
      focusRef.current?.insertReference({
        label: "Pending reference",
        refType: "file",
        refPath: "/tmp/pending.txt",
      }),
    );
    act(() => window.dispatchEvent(new Event("pagehide")));
    expect(localStorage.getItem(getComposerDraftKey(scope))).toContain(
      "Pending reference",
    );

    await act(async () => {
      await harnessRuntime?.thread.composer.addAttachment({
        id: "scope-a-attachment",
        type: "document",
        name: "scope-a.txt",
        content: [],
      });
    });
    expect(harnessRuntime?.thread.composer.getState().attachments).toHaveLength(
      1,
    );

    await act(async () => {
      root.render(
        React.createElement(Harness, {
          currentScope: scope,
          plusMenuMode: "full",
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Add context"]')
        ?.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "ArrowDown",
            bubbles: true,
            cancelable: true,
          }),
        );
    });
    act(() => {
      Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
        .find((button) => button.textContent?.trim() === "Commands")
        ?.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "ArrowRight",
            bubbles: true,
            cancelable: true,
          }),
        );
    });
    act(() => {
      Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
        .find((button) => button.textContent?.trim() === "Schedule Task")
        ?.click();
    });
    expect(
      container.querySelector('[data-agent-composer-slot="mode-row"]'),
    ).not.toBeNull();

    await act(async () => {
      root.render(
        React.createElement(Harness, {
          currentScope: "draft-recovery:other",
          plusMenuMode: "full",
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(
      container.querySelector(".agent-composer-prosemirror")?.textContent,
    ).toBe("Seed prompt");
    expect(harnessRuntime?.thread.composer.getState().attachments).toHaveLength(
      0,
    );
    expect(
      container.querySelector('[data-agent-composer-slot="mode-row"]'),
    ).toBeNull();
  });

  it("lets a first-paint handoff override a saved prompt when requested", async () => {
    const scope = "draft-recovery:first-paint";
    seedDraftForThisSession(scope, "<p>Saved prompt</p>");
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: scope,
            initialText: "Typed before hydration",
            initialTextKey: "first-paint",
            initialTextOverridesSavedDraft: true,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(
      container.querySelector(".agent-composer-prosemirror")?.textContent,
    ).toBe("Typed before hydration");
  });

  it("can suppress only initial text notifications for the first-paint shell", async () => {
    const onTextChange = vi.fn();
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: "first-paint-notification",
            initialTextOverridesSavedDraft: true,
            suppressInitialTextChange: true,
            includeDefaultSlashSkills: false,
            onTextChange,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onTextChange).not.toHaveBeenCalled();

    act(() => focusRef.current?.setText("Typed while loading"));
    expect(onTextChange).toHaveBeenCalledWith("Typed while loading");
  });

  it("does not restore a stale draft after the composer is cleared", async () => {
    const scope = "draft-recovery:clear";
    seedDraftForThisSession(scope, "<p>d</p>");
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness({ initialText }: { initialText: string }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: scope,
            initialText,
            initialTextKey: "same-draft",
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness, { initialText: "Seed prompt" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(
      container.querySelector(".agent-composer-prosemirror")?.textContent,
    ).toBe("d");

    act(() => focusRef.current?.setText(""));
    expect(
      container.querySelector(".agent-composer-prosemirror")?.textContent,
    ).toBe("");

    // Model the debounced draft write still holding the final character.
    seedDraftForThisSession(scope, "<p>d</p>");
    await act(async () => {
      root.render(React.createElement(Harness, { initialText: "" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(
      container.querySelector(".agent-composer-prosemirror")?.textContent,
    ).toBe("");
  });

  it("focuses, fills, and selects without scrolling when the caller prevents it", async () => {
    const focusRef = React.createRef<TiptapComposerHandle>();
    const dispatch = vi.spyOn(EditorView.prototype, "dispatch");
    const scrollRequests = () =>
      dispatch.mock.calls.filter(
        ([transaction]) => transaction.scrolledIntoView,
      ).length;
    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: "focus-without-scroll",
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }
    const nextFrame = () =>
      act(
        async () =>
          new Promise<void>((resolve) =>
            window.requestAnimationFrame(() => resolve()),
          ),
      );
    const editable = () =>
      container.querySelector<HTMLElement>(".agent-composer-prosemirror");
    const blur = () => act(() => editable()?.blur());

    try {
      act(() => root.render(React.createElement(Harness)));
      await vi.waitFor(() => expect(editable()).not.toBeNull());
      await nextFrame();
      dispatch.mockClear();

      act(() => focusRef.current?.focus({ preventScroll: true }));
      await nextFrame();
      expect(document.activeElement).toBe(editable());
      blur();
      act(() =>
        focusRef.current?.setText("Reply text", undefined, {
          preventScroll: true,
        }),
      );
      await nextFrame();
      blur();
      act(() =>
        focusRef.current?.setSelection(1, 3, "forward", {
          preventScroll: true,
        }),
      );
      await nextFrame();
      expect(document.activeElement).toBe(editable());
      expect(scrollRequests()).toBe(0);

      blur();
      act(() => focusRef.current?.focus());
      await nextFrame();
      expect(scrollRequests()).toBeGreaterThan(0);
    } finally {
      dispatch.mockRestore();
    }
  });

  it("does not hand a draft from another session to a fresh composer", async () => {
    // a previous run's draft appeared in the agent composer on
    // first open, in a new tab of the same signed-in profile. A draft belongs to
    // the browser-tab session that wrote it: restore within that session (a
    // reload), never into a new one.
    const scope = "draft-recovery:another-session";
    const key = getComposerDraftKey(scope);
    localStorage.setItem(key, "<p>QA-m5-624 probe draft - not sent</p>");
    // No session marker: this text was written by a tab that no longer exists.
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: scope,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(
      container.querySelector(".agent-composer-prosemirror")?.textContent,
    ).toBe("");

    // Typing here marks this tab session, so a reload of this tab can restore it
    // (the scoped-draft test above covers the restore itself).
    act(() => focusRef.current?.setText("Typed in this tab"));
    expect(localStorage.getItem(key)).toContain("Typed in this tab");
    expect(sessionStorage.getItem(`an-composer-draft-session:${key}`)).toBe(
      "1",
    );
  });

  it("applies handle calls a host makes from its mount effects", async () => {
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      React.useLayoutEffect(() => {
        focusRef.current?.setText("Prefilled from the host");
      }, []);
      React.useEffect(() => {
        focusRef.current?.focus();
        focusRef.current?.insertReference({
          label: "Handoff file",
          refType: "file",
          refPath: "/tmp/handoff.txt",
        });
      }, []);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const prosemirror = container.querySelector<HTMLElement>(
      ".agent-composer-prosemirror[contenteditable]",
    );
    expect(prosemirror?.textContent).toContain("Prefilled from the host");
    expect(prosemirror?.textContent).toContain("Handoff file");
    expect(prosemirror?.contains(document.activeElement)).toBe(true);
  });

  it("keeps a call made as the editor arrives behind the queued calls", async () => {
    let referenceInserted = false;
    let latestHandle: TiptapComposerHandle | null = null;
    // A callback ref runs as the usable handle is published, before the
    // queued calls replay.
    const focusRef = (handle: TiptapComposerHandle | null) => {
      latestHandle = handle;
      if (!handle || referenceInserted || handle.getSelection() === null) {
        return;
      }
      referenceInserted = true;
      handle.insertReference({
        label: "Arriving file",
        refType: "file",
        refPath: "/tmp/arriving.txt",
      });
    };

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      React.useLayoutEffect(() => {
        latestHandle?.setText("Queued prompt");
      }, []);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(referenceInserted).toBe(true);
    const prosemirror = container.querySelector<HTMLElement>(
      ".agent-composer-prosemirror[contenteditable]",
    );
    expect(prosemirror?.textContent).toContain("Queued prompt");
    expect(prosemirror?.textContent).toContain("Arriving file");
  });

  it("drops queued handle calls when the composer unmounts first", async () => {
    const focusRef = React.createRef<TiptapComposerHandle>();
    const onTextChange = vi.fn();
    const localContainer = document.createElement("div");
    document.body.appendChild(localContainer);
    const localRoot = createRoot(localContainer);

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      React.useLayoutEffect(() => {
        focusRef.current?.setText("Queued before unmount");
      }, []);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onTextChange,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => localRoot.render(React.createElement(Harness)));
    act(() => localRoot.unmount());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    localContainer.remove();

    expect(onTextChange).not.toHaveBeenCalledWith("Queued before unmount");
  });

  it("moves focus outside Home when its hidden context picker closes", async () => {
    const contextMenuItems = [
      {
        id: "source",
        label: "Source",
        picker: {
          presentation: {
            type: "dialog" as const,
            mode: "multiple" as const,
            onAttach: vi.fn(),
          },
          searchPlaceholder: "Search sources",
          scopeKey: "account",
          load: async () => ({ items: [], hasMore: false }),
        },
      },
    ];

    function Harness({ disabled }: { disabled: boolean }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement("button", { id: "visible-page-target" }, "Next"),
          React.createElement(
            "div",
            { hidden: disabled },
            React.createElement(TiptapComposer, {
              disabled,
              contextMenuItems,
              includeDefaultMentionSearch: false,
              includeDefaultSlashSkills: false,
              plusMenuMode: "hidden",
              toolbarSlot: React.createElement(
                "button",
                { type: "button" },
                "Model selector",
              ),
              voiceEnabled: false,
            }),
          ),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness, { disabled: false }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const addContext = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Add context"]',
    );
    expect(addContext).not.toBeNull();
    await act(async () => {
      addContext!.focus();
      addContext!.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          cancelable: true,
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const clickMenuItem = async (label: string) => {
      const item = Array.from(
        document.querySelectorAll<HTMLElement>('[role^="menuitem"]'),
      ).find((element) => element.textContent?.trim() === label);
      expect(item, label).toBeDefined();
      await act(async () => {
        item!.click();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };
    await clickMenuItem("Source");
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();

    await act(async () => {
      root.render(React.createElement(Harness, { disabled: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(
      async () =>
        new Promise<void>((resolve) =>
          window.requestAnimationFrame(() => resolve()),
        ),
    );

    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(
      container.querySelector("#visible-page-target"),
    );
  });

  it("syncs identical text after switching draft scopes", async () => {
    const runs: Array<ReadonlyArray<{ content?: unknown }>> = [];
    const recordingAdapter: ChatModelAdapter = {
      async *run({ messages }) {
        runs.push(messages);
      },
    };
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness({ currentScope }: { currentScope: string }) {
      const runtime = useLocalRuntime(recordingAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: currentScope,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    const submit = async () => {
      const editor = container.querySelector(
        ".agent-composer-prosemirror",
      ) as HTMLElement;
      await act(async () => {
        editor.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key: "Enter",
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };

    await act(async () => {
      root.render(React.createElement(Harness, { currentScope: "scope-a" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("hello"));
    await submit();

    await act(async () => {
      root.render(React.createElement(Harness, { currentScope: "scope-b" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("hello"));
    await submit();

    expect(runs).toHaveLength(2);
    expect(runs[1]?.at(-1)?.content).toEqual([{ type: "text", text: "hello" }]);
  });

  it("clears the submitted draft after a scope switch without clearing the new draft", async () => {
    let resolveSubmit: (() => void) | undefined;
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSubmit = resolve;
        }),
    );
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness({ scope }: { scope: string }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: scope,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness, { scope: "submitted-thread" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("submitted prompt"));
    await act(async () => {
      container
        .querySelector<HTMLElement>(".agent-composer-prosemirror")!
        .dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key: "Enter",
          }),
        );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(
      localStorage.getItem(getComposerDraftKey("submitted-thread")),
    ).toContain("submitted prompt");

    await act(async () => {
      root.render(React.createElement(Harness, { scope: "new-thread" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("new prompt"));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
    await act(async () => {
      resolveSubmit?.();
      await Promise.resolve();
    });

    expect(
      localStorage.getItem(getComposerDraftKey("submitted-thread")),
    ).toBeNull();
    expect(localStorage.getItem(getComposerDraftKey("new-thread"))).toContain(
      "new prompt",
    );
  });

  it("clears the persisted draft even when the host unmounts the composer before onSubmit resolves", async () => {
    const scope = "unmount-before-resolve";
    let resolveSubmit: (() => void) | undefined;
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSubmit = resolve;
        }),
    );
    const focusRef = React.createRef<TiptapComposerHandle>();

    const localContainer = document.createElement("div");
    document.body.appendChild(localContainer);
    const localRoot = createRoot(localContainer);

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: scope,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      localRoot.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("abandoned prompt"));

    const editorEl = localContainer.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    await act(async () => {
      editorEl.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(getComposerDraftKey(scope))).toContain(
      "abandoned prompt",
    );

    act(() => localRoot.unmount());
    localContainer.remove();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });

    await act(async () => {
      resolveSubmit?.();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(localStorage.getItem(getComposerDraftKey(scope))).toBeNull();
  });

  it("does not clear a newer draft when a stale submit from an unmounted, same-scope composer instance finally resolves", async () => {
    const scope = "reused-scope-after-unmount";
    let resolveFirstSubmit: (() => void) | undefined;
    const firstSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveFirstSubmit = resolve;
        }),
    );
    const firstFocusRef = React.createRef<TiptapComposerHandle>();

    const firstContainer = document.createElement("div");
    document.body.appendChild(firstContainer);
    const firstRoot = createRoot(firstContainer);

    function FirstHarness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef: firstFocusRef,
            draftScope: scope,
            onSubmit: firstSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      firstRoot.render(React.createElement(FirstHarness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => firstFocusRef.current?.setText("stale prompt"));

    const firstEditorEl = firstContainer.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    await act(async () => {
      firstEditorEl.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(firstSubmit).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(getComposerDraftKey(scope))).toContain(
      "stale prompt",
    );

    act(() => firstRoot.unmount());
    firstContainer.remove();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });

    const secondFocusRef = React.createRef<TiptapComposerHandle>();
    const secondContainer = document.createElement("div");
    document.body.appendChild(secondContainer);
    const secondRoot = createRoot(secondContainer);

    function SecondHarness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef: secondFocusRef,
            draftScope: scope,
            onSubmit: vi.fn(() => new Promise<void>(() => {})),
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      secondRoot.render(React.createElement(SecondHarness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => secondFocusRef.current?.setText("fresh prompt"));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
    expect(localStorage.getItem(getComposerDraftKey(scope))).toContain(
      "fresh prompt",
    );

    await act(async () => {
      resolveFirstSubmit?.();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(localStorage.getItem(getComposerDraftKey(scope))).toContain(
      "fresh prompt",
    );

    act(() => secondRoot.unmount());
    secondContainer.remove();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
  });

  it("waits for old attachment cleanup before accepting a new-scope upload", async () => {
    let releaseCleanup!: () => void;
    const cleanupDone = new Promise<void>((resolve) => {
      releaseCleanup = resolve;
    });
    const removeAttachment = vi.fn(() => cleanupDone);
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => ({
        id: file.name,
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: removeAttachment,
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    let harnessRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness({ currentScope }: { currentScope: string }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      harnessRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: currentScope,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness, { currentScope: "scope-a" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      await harnessRuntime?.thread.composer.addAttachment(
        new File(["old"], "same.txt", { type: "text/plain" }),
      );
    });

    await act(async () => {
      root.render(React.createElement(Harness, { currentScope: "scope-b" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(harnessRuntime?.thread.composer.getState().attachments).toHaveLength(
      0,
    );

    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]');
    expect(input).not.toBeNull();
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [new File(["new"], "same.txt", { type: "text/plain" })],
    });
    await act(async () => {
      input?.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(removeAttachment).toHaveBeenCalledTimes(1);
    expect(harnessRuntime?.thread.composer.getState().attachments).toHaveLength(
      0,
    );

    await act(async () => {
      releaseCleanup();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(harnessRuntime?.thread.composer.getState().attachments).toHaveLength(
      1,
    );
  });

  it("serializes scope cleanup behind submitted attachment removal", async () => {
    let releaseRemoval!: () => void;
    let notifyRemovalStarted!: () => void;
    const removalGate = new Promise<void>((resolve) => {
      releaseRemoval = resolve;
    });
    const removalStarted = new Promise<void>((resolve) => {
      notifyRemovalStarted = resolve;
    });
    const removeAttachment = vi.fn(async () => {
      notifyRemovalStarted();
      await removalGate;
    });
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => ({
        id: file.name,
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: removeAttachment,
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn();
    let localRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness({ draftScope }: { draftScope: string }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      localRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness, { draftScope: "scope-a" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("finish submitted cleanup"));
    await act(async () => {
      await focusRef.current!.addAttachment(
        new File(["submitted"], "submitted.txt", { type: "text/plain" }),
      );
    });

    let submitting!: Promise<boolean>;
    act(() => {
      submitting = focusRef.current!.submit!();
    });
    await act(async () => {
      await removalStarted;
    });

    await act(async () => {
      root.render(React.createElement(Harness, { draftScope: "scope-b" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(removeAttachment).toHaveBeenCalledOnce();

    await act(async () => {
      releaseRemoval();
      await submitting;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(removeAttachment).toHaveBeenCalledOnce();
    expect(localRuntime!.thread.composer.getState().attachments).toEqual([]);
  });

  it("waits for submitted attachment removal before accepting a same-file follow-up", async () => {
    let resolveSubmit!: () => void;
    const submission = new Promise<void>((resolve) => {
      resolveSubmit = resolve;
    });
    let resolveRemoval!: () => void;
    const removal = new Promise<void>((resolve) => {
      resolveRemoval = resolve;
    });
    let resolveSubmissionSettled!: () => void;
    const submissionSettled = new Promise<void>((resolve) => {
      resolveSubmissionSettled = resolve;
    });
    let submissionStarted = false;
    let nextAttachmentId = 0;
    const removeAttachment = vi.fn(() => removal);
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => ({
        id: `${file.name}-${++nextAttachmentId}`,
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: removeAttachment,
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn<NonNullable<TiptapComposerProps["onSubmit"]>>(
      (_text, _references, _attachments, options) => {
        submissionStarted = true;
        options?.onLocalSubmit?.();
        return submission;
      },
    );
    let localRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      localRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSubmit,
            onSubmissionPendingChange: (pending) => {
              if (!pending && submissionStarted) resolveSubmissionSettled();
            },
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("send this once"));
    const fileInput =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const selectFile = async () => {
      const file = new File(["same file"], "same.pdf", {
        type: "application/pdf",
      });
      Object.defineProperty(fileInput, "files", {
        configurable: true,
        value: [file],
      });
      await act(async () => {
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      return file;
    };
    await selectFile();

    try {
      const editor = container.querySelector(
        ".agent-composer-prosemirror",
      ) as HTMLElement;
      await act(async () => {
        editor.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key: "Enter",
          }),
        );
        await vi.waitFor(() => {
          expect(onSubmit).toHaveBeenCalledOnce();
          expect(removeAttachment).toHaveBeenCalledOnce();
        });
      });

      resolveSubmit();
      await act(async () => {
        await submission;
        await submissionSettled;
      });
      const followUpFile = await selectFile();
      expect(localRuntime!.thread.composer.getState().attachments).toHaveLength(
        2,
      );
      resolveRemoval();
      await act(async () => {
        await vi.waitFor(() =>
          expect(
            localRuntime!.thread.composer.getState().attachments,
          ).toHaveLength(1),
        );
      });

      expect(localRuntime!.thread.composer.getState().attachments[0].file).toBe(
        followUpFile,
      );
    } finally {
      resolveSubmit();
      resolveRemoval();
    }
  });

  it("removes an attachment whose upload settles after its draft scope changes", async () => {
    let releaseOldAdd!: () => void;
    let notifyOldAddStarted!: () => void;
    const oldAddStarted = new Promise<void>((resolve) => {
      notifyOldAddStarted = resolve;
    });
    const oldAddGate = new Promise<void>((resolve) => {
      releaseOldAdd = resolve;
    });
    let nextAttachmentId = 0;
    const addedFiles: string[] = [];
    let removeAttempts = 0;
    const removedAttachments = vi.fn(async () => {
      if (++removeAttempts === 1) {
        throw new Error("temporary cleanup failure");
      }
    });
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => {
        addedFiles.push(file.name);
        if (file.name === "old.txt") {
          notifyOldAddStarted();
          await oldAddGate;
        }
        return {
          id: String(++nextAttachmentId),
          type: "document",
          name: file.name,
          contentType: file.type,
          file,
          status: { type: "requires-action", reason: "composer-send" },
        };
      },
      remove: async () => removedAttachments(),
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    let harnessRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness({ draftScope }: { draftScope: string }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      harnessRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness, { draftScope: "scope-a" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    let oldAdd: Promise<void> | undefined;
    await act(async () => {
      oldAdd = focusRef.current!.addAttachment(
        new File(["old contents"], "old.txt", { type: "text/plain" }),
      );
      await oldAddStarted;
    });

    await act(async () => {
      root.render(React.createElement(Harness, { draftScope: "scope-b" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    let newAdd: Promise<void> | undefined;
    await act(async () => {
      newAdd = focusRef.current!.addAttachment(
        new File(["new contents"], "new.txt", { type: "text/plain" }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(addedFiles).toEqual(["old.txt"]);

    await act(async () => {
      releaseOldAdd();
      await expect(oldAdd).rejects.toThrow("temporary cleanup failure");
      await newAdd;
    });

    expect(removedAttachments).toHaveBeenCalledTimes(2);
    expect(addedFiles).toEqual(["old.txt", "new.txt"]);
    expect(
      harnessRuntime?.thread.composer
        .getState()
        .attachments.map(({ name }) => name),
    ).toEqual(["new.txt"]);
  });

  it("does not submit a stale attachment when stale cleanup keeps failing", async () => {
    let releaseOldAdd!: () => void;
    let notifyOldAddStarted!: () => void;
    const oldAddStarted = new Promise<void>((resolve) => {
      notifyOldAddStarted = resolve;
    });
    const oldAddGate = new Promise<void>((resolve) => {
      releaseOldAdd = resolve;
    });
    const onSubmit = vi.fn();
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => {
        if (file.name === "old.txt") {
          notifyOldAddStarted();
          await oldAddGate;
        }
        return {
          id: file.name,
          type: "document",
          name: file.name,
          contentType: file.type,
          file,
          status: { type: "requires-action", reason: "composer-send" },
        };
      },
      remove: async () => {
        throw new Error("stale removal failed");
      },
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    let harnessRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness({ draftScope }: { draftScope: string }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      harnessRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness, { draftScope: "scope-a" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    let oldAdd: Promise<void> | undefined;
    await act(async () => {
      oldAdd = focusRef.current!.addAttachment(
        new File(["old contents"], "old.txt", { type: "text/plain" }),
      );
      await oldAddStarted;
    });

    await act(async () => {
      root.render(React.createElement(Harness, { draftScope: "scope-b" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      releaseOldAdd();
      await expect(oldAdd).rejects.toThrow("stale removal failed");
    });

    expect(
      harnessRuntime?.thread.composer
        .getState()
        .attachments.map(({ name }) => name),
    ).toEqual(["old.txt"]);
    act(() => focusRef.current?.setText("new draft"));
    let submitted: boolean | undefined;
    await act(async () => {
      submitted = await focusRef.current!.submit!();
    });

    expect(submitted).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("does not submit old-scope attachments after cleanup fails", async () => {
    let failRemoval = true;
    const removeAttachment = vi.fn(async () => {
      if (failRemoval) throw new Error("scope cleanup failed");
    });
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => ({
        id: file.name,
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: removeAttachment,
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn();
    let localRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness({ draftScope }: { draftScope: string }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      localRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness, { draftScope: "scope-a" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      await focusRef.current!.addAttachment(
        new File(["old scope"], "old-scope.txt", { type: "text/plain" }),
      );
    });
    await act(async () => {
      root.render(React.createElement(Harness, { draftScope: "scope-b" }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("new scope draft"));

    await act(async () => {
      await expect(focusRef.current!.submit!()).resolves.toBe(true);
    });
    expect(removeAttachment).toHaveBeenCalled();
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0]?.[2]).toEqual([]);
    expect(localRuntime!.thread.composer.getState().attachments).toEqual([]);
  });

  it("waits for active-scope attachment uploads before submitting", async () => {
    let releaseAdd!: () => void;
    let notifyAddStarted!: () => void;
    const addStarted = new Promise<void>((resolve) => {
      notifyAddStarted = resolve;
    });
    const addGate = new Promise<void>((resolve) => {
      releaseAdd = resolve;
    });
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => {
        notifyAddStarted();
        await addGate;
        return {
          id: file.name,
          type: "document",
          name: file.name,
          contentType: file.type,
          file,
          status: { type: "requires-action", reason: "composer-send" },
        };
      },
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const onSubmit = vi.fn();
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("send with upload"));

    let adding!: Promise<unknown>;
    let submitting!: Promise<boolean>;
    await act(async () => {
      adding = focusRef.current!.addAttachment(
        new File(["contents"], "upload.txt", { type: "text/plain" }),
      );
      submitting = focusRef.current!.submit!();
      await addStarted;
    });

    expect(onSubmit).not.toHaveBeenCalled();
    releaseAdd();
    await act(async () => {
      await Promise.all([adding, submitting]);
    });

    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0]?.[2]).toEqual([
      expect.objectContaining({ name: "upload.txt" }),
    ]);
  });

  it("includes additions started while the initial submission barrier drains", async () => {
    let releaseFirstAdd!: () => void;
    let releaseSecondAdd!: () => void;
    let notifyFirstAddStarted!: () => void;
    let notifySecondAddStarted!: () => void;
    const firstAddGate = new Promise<void>((resolve) => {
      releaseFirstAdd = resolve;
    });
    const secondAddGate = new Promise<void>((resolve) => {
      releaseSecondAdd = resolve;
    });
    const firstAddStarted = new Promise<void>((resolve) => {
      notifyFirstAddStarted = resolve;
    });
    const secondAddStarted = new Promise<void>((resolve) => {
      notifySecondAddStarted = resolve;
    });
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => {
        if (file.name === "first.txt") {
          notifyFirstAddStarted();
          await firstAddGate;
        } else {
          notifySecondAddStarted();
          await secondAddGate;
        }
        return {
          id: file.name,
          type: "document",
          name: file.name,
          contentType: file.type,
          file,
          status: { type: "requires-action", reason: "composer-send" },
        };
      },
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("send both uploads"));

    let firstAdd!: Promise<void>;
    let secondAdd!: Promise<void>;
    let submitting!: Promise<boolean>;
    await act(async () => {
      firstAdd = focusRef.current!.addAttachment(
        new File(["first"], "first.txt", { type: "text/plain" }),
      );
      await firstAddStarted;
    });
    act(() => {
      submitting = focusRef.current!.submit!();
      secondAdd = focusRef.current!.addAttachment(
        new File(["second"], "second.txt", { type: "text/plain" }),
      );
    });

    await act(async () => {
      releaseFirstAdd();
      await firstAdd;
      await secondAddStarted;
    });
    expect(onSubmit).not.toHaveBeenCalled();

    await act(async () => {
      releaseSecondAdd();
      await Promise.all([secondAdd, submitting]);
    });
    expect(onSubmit.mock.calls[0]?.[2].map(({ name }) => name)).toEqual([
      "first.txt",
      "second.txt",
    ]);
  });

  it("deduplicates repeated content without collapsing distinct file types", async () => {
    let nextAttachmentId = 0;
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => ({
        id: String(++nextAttachmentId),
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    let harnessRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      harnessRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await act(async () => {
      await Promise.all([
        focusRef.current!.addAttachment(
          new File(["same bytes"], "same.png", { type: "image/png" }),
        ),
        focusRef.current!.addAttachment(
          new File(["same bytes"], "same.png", { type: "image/png" }),
        ),
      ]);
    });
    expect(harnessRuntime?.thread.composer.getState().attachments).toHaveLength(
      1,
    );

    await act(async () => {
      await Promise.all([
        focusRef.current!.addAttachment(
          new File(["same bytes"], "same.png", { type: "image/jpeg" }),
        ),
        focusRef.current!.addAttachment(
          new File(["same bytes"], "renamed.png", { type: "image/png" }),
        ),
        focusRef.current!.addAttachment(
          new File(["same bytes"], "renamed.jpg", { type: "image/png" }),
        ),
      ]);
    });
    expect(harnessRuntime?.thread.composer.getState().attachments).toHaveLength(
      3,
    );

    await act(async () => {
      await Promise.all([
        focusRef.current!.addAttachment(
          new File(["first report"], "report.txt", { type: "text/plain" }),
        ),
        focusRef.current!.addAttachment(
          new File(["second report"], "report.txt", { type: "text/plain" }),
        ),
      ]);
    });
    const attachments =
      harnessRuntime?.thread.composer.getState().attachments ?? [];
    expect(attachments).toHaveLength(5);
    expect(attachments.map((attachment) => attachment.name)).toEqual([
      "same.png",
      "same.png",
      "renamed.jpg",
      "report.txt",
      "report.txt",
    ]);
  });

  it("caps candidate checks when attachment metadata differs", async () => {
    let nextAttachmentId = 0;
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => ({
        id: String(++nextAttachmentId),
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    let harnessRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      harnessRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      await Promise.all(
        Array.from({ length: 128 }, (_, index) =>
          focusRef.current!.addAttachment(
            new File([`other-${index}`], `other-${index}.type${index}`, {
              type: `application/x-type-${index}`,
            }),
          ),
        ),
      );
      await focusRef.current!.addAttachment(
        new File(["target"], "target.txt", { type: "text/plain" }),
      );
      await focusRef.current!.addAttachment(
        new File(["target"], "target.txt", { type: "text/plain" }),
      );
    });

    expect(harnessRuntime?.thread.composer.getState().attachments).toHaveLength(
      130,
    );
  });

  it("normalizes an empty MIME type to the document adapter fallback", async () => {
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => ({
        id: file.name,
        type: "document",
        name: file.name,
        contentType: file.type || "application/octet-stream",
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    let harnessRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      harnessRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await act(async () => {
      await Promise.all([
        focusRef.current!.addAttachment(new File(["same"], "unknown.bin")),
        focusRef.current!.addAttachment(new File(["same"], "unknown.bin")),
      ]);
    });

    expect(harnessRuntime?.thread.composer.getState().attachments).toHaveLength(
      1,
    );
  });

  it("bounds aggregate byte reads while comparing attachment contents", async () => {
    const comparisonFileSize = 4 * 1024 * 1024;
    const maxComparisonBytes = 16 * 1024 * 1024;
    let comparisonBytesRead = 0;
    const makeFile = (lastByte: number) => {
      const file = new File(["seed"], "same.bin", {
        type: "application/octet-stream",
      });
      Object.defineProperty(file, "size", {
        configurable: true,
        value: comparisonFileSize,
      });
      const slice = vi.fn((start: number, end: number) => ({
        arrayBuffer: async () => {
          comparisonBytesRead += end - start;
          const bytes = new Uint8Array(end - start);
          if (end === comparisonFileSize) bytes[bytes.length - 1] = lastByte;
          return bytes.buffer;
        },
      }));
      Object.defineProperty(file, "slice", {
        configurable: true,
        value: slice,
      });
      return { file, slice };
    };
    const files = [makeFile(1), makeFile(2), makeFile(3)];
    let nextAttachmentId = 0;
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => ({
        id: String(++nextAttachmentId),
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    let harnessRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      harnessRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      for (const { file } of files) {
        await focusRef.current!.addAttachment(file);
      }
    });

    comparisonBytesRead = 0;
    const previousSliceCalls = files.map(
      ({ slice }) => slice.mock.calls.length,
    );
    await act(async () => {
      await focusRef.current!.addAttachment(makeFile(4).file);
    });

    expect(comparisonBytesRead).toBe(maxComparisonBytes);
    expect(files[2].slice).toHaveBeenCalledTimes(previousSliceCalls[2]);
    expect(harnessRuntime?.thread.composer.getState().attachments).toHaveLength(
      4,
    );
  });

  it("charges only bytes read before an early attachment mismatch", async () => {
    const comparisonFileSize = 4 * 1024 * 1024;
    const maxComparisonBytes = 16 * 1024 * 1024;
    let comparisonBytesRead = 0;
    const makeFile = (firstByte: number) => {
      const file = new File(["seed"], "same.bin", {
        type: "application/octet-stream",
      });
      Object.defineProperty(file, "size", {
        configurable: true,
        value: comparisonFileSize,
      });
      Object.defineProperty(file, "slice", {
        configurable: true,
        value: vi.fn((start: number, end: number) => ({
          arrayBuffer: async () => {
            comparisonBytesRead += end - start;
            const bytes = new Uint8Array(end - start);
            if (start === 0) bytes[0] = firstByte;
            return bytes.buffer;
          },
        })),
      });
      return file;
    };
    let nextAttachmentId = 0;
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => ({
        id: String(++nextAttachmentId),
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    let harnessRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      harnessRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      await focusRef.current!.addAttachment(makeFile(1));
      await focusRef.current!.addAttachment(makeFile(2));
      await focusRef.current!.addAttachment(makeFile(3));
    });

    comparisonBytesRead = 0;
    await act(async () => {
      await focusRef.current!.addAttachment(makeFile(3));
    });

    expect(comparisonBytesRead).toBeLessThan(maxComparisonBytes);
    expect(harnessRuntime?.thread.composer.getState().attachments).toHaveLength(
      3,
    );
  });

  it.each([
    [
      "text",
      {
        type: "text",
        text: "PK",
        backgroundColor: "#4f46e5",
      },
    ],
    [
      "image",
      {
        type: "image",
        src: "/agents/property.png",
        fit: "cover",
        backgroundColor: "#ffffff",
      },
    ],
    ["none", { type: "none" }],
  ] as const)(
    "preserves %s mention media through HTML drafts",
    (_type, media) => {
      const first = new Editor({
        element: document.createElement("div"),
        extensions: createTiptapComposerExtensions(() => "Message agent..."),
        content: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "mentionReference",
                  attrs: {
                    label: "Property agent",
                    media,
                  },
                },
              ],
            },
          ],
        },
      });
      const html = first.getHTML();
      first.destroy();

      expect(html).toContain("data-media=");
      expect(html).not.toContain("[object Object]");

      const restored = new Editor({
        element: document.createElement("div"),
        extensions: createTiptapComposerExtensions(() => "Message agent..."),
        content: html,
      });
      const mentionNode = restored.getJSON().content?.[0]?.content?.[0] as
        | { attrs?: Record<string, unknown> }
        | undefined;
      restored.destroy();

      expect(mentionNode?.attrs?.media).toEqual(media);
    },
  );

  it("allows sending an attachment-only prompt", () => {
    expect(
      canSubmitComposerContent({
        hasEditorContent: false,
        attachmentCount: 1,
      }),
    ).toBe(true);
    expect(
      canSubmitComposerContent({
        hasEditorContent: false,
        attachmentCount: 1,
        disabled: true,
      }),
    ).toBe(false);
  });

  it("shows one primary control: Stop while empty, Send once a draft exists", async () => {
    const stop = vi.fn();
    const focusRef: React.MutableRefObject<TiptapComposerHandle | null> = {
      current: null,
    };
    function Harness({ running }: { running: boolean }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
            willQueue: running,
            stopButton: running
              ? React.createElement(
                  "button",
                  {
                    type: "button",
                    "data-agent-composer-slot": "stop-button",
                    onClick: stop,
                  },
                  "Stop",
                )
              : undefined,
          }),
        ),
      );
    }
    const send = () =>
      container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="send-button"]',
      );
    const stopButton = () =>
      container.querySelector<HTMLButtonElement>(
        '[data-agent-composer-slot="stop-slot"] [data-agent-composer-slot="stop-button"]',
      );
    const pressEscape = () =>
      act(async () => {
        container
          .querySelector<HTMLElement>(".agent-composer-prosemirror")!
          .dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "Escape",
              bubbles: true,
              cancelable: true,
            }),
          );
      });

    act(() => root.render(React.createElement(Harness, { running: true })));
    expect(stopButton()).not.toBeNull();
    expect(send()).toBeNull();

    // oracle-change: a draft now swaps Stop for Send, so there is no Stop-before-Send order to check.
    act(() => focusRef.current?.setText("Follow-up while it runs"));
    expect(
      container.querySelector<HTMLElement>(
        '[data-agent-composer-slot="stop-slot"]',
      )?.hidden,
    ).toBe(true);
    expect(send()?.disabled).toBe(false);
    expect(send()?.getAttribute("aria-label")).toBe("Queue message");

    await pressEscape();
    expect(stop).toHaveBeenCalledOnce();
    expect(
      container.querySelector(".agent-composer-prosemirror")?.textContent,
    ).toBe("Follow-up while it runs");

    act(() => root.render(React.createElement(Harness, { running: false })));
    expect(
      container.querySelector('[data-agent-composer-slot="stop-slot"]'),
    ).toBeNull();
    expect(send()?.getAttribute("aria-label")).toBe("Send message");
    await pressEscape();
    expect(stop).toHaveBeenCalledOnce();
  });

  it("uses the queue tooltip when the submit will wait", () => {
    expect(getComposerSendTooltipKey(true)).toBe("composer.queueMessage");
    expect(getComposerSendTooltipKey(false)).toBe("composer.sendMessage");
  });

  it("selects and removes context chips one Backspace at a time", () => {
    let contextItemKeys = ["dashboard", "panel"];
    let selectedKey: string | null = null;

    const selectPanel = resolveContextChipBackspaceAction({
      contextItemKeys,
      selectedKey,
      cursorAtStart: true,
    });
    expect(selectPanel).toEqual({ type: "select", key: "panel" });
    selectedKey = selectPanel?.key ?? null;

    const removePanel = resolveContextChipBackspaceAction({
      contextItemKeys,
      selectedKey,
      cursorAtStart: true,
    });
    expect(removePanel).toEqual({ type: "remove", key: "panel" });
    contextItemKeys = contextItemKeys.filter((key) => key !== removePanel?.key);
    selectedKey = null;

    const selectDashboard = resolveContextChipBackspaceAction({
      contextItemKeys,
      selectedKey,
      cursorAtStart: true,
    });
    expect(selectDashboard).toEqual({ type: "select", key: "dashboard" });
    selectedKey = selectDashboard?.key ?? null;

    expect(
      resolveContextChipBackspaceAction({
        contextItemKeys,
        selectedKey,
        cursorAtStart: true,
      }),
    ).toEqual({ type: "remove", key: "dashboard" });
  });

  it("leaves context chips alone when the caret is not at the start", () => {
    expect(
      resolveContextChipBackspaceAction({
        contextItemKeys: ["dashboard"],
        selectedKey: null,
        cursorAtStart: false,
      }),
    ).toBeNull();
  });

  it("uses a visible fallback for attachment-only composer mode prompts", () => {
    expect(
      displayableComposerModeMessage({
        messagePrefix: "Create an extension: ",
        trimmedText: "",
        attachmentCount: 1,
      }),
    ).toBe("Create an extension: Use the attached context.");
    expect(
      displayableComposerModeMessage({
        messagePrefix: "Erstelle eine Erweiterung: ",
        trimmedText: "",
        attachmentCount: 1,
        attachedContextFallback: "Verwende den angehängten Kontext.",
      }),
    ).toBe("Erstelle eine Erweiterung: Verwende den angehängten Kontext.");
  });

  it("detects oversized PDF attachments before submit", () => {
    const file = new File([new Uint8Array(4 * 1024 * 1024 + 1)], "large.pdf", {
      type: "application/pdf",
    });

    expect(
      getOversizedDocumentAttachmentError([
        {
          type: "document",
          name: "large.pdf",
          contentType: "application/pdf",
          file,
        },
      ]),
    ).toContain('"large.pdf" is 4.0 MB. PDFs are capped at 4 MB');
    expect(
      getOversizedDocumentAttachmentError([
        {
          type: "image",
          name: "large.png",
          contentType: "image/png",
          file,
        },
      ]),
    ).toBeNull();
  });

  it("formats fractional document attachment limits", () => {
    const file = new File([new Uint8Array(2.6 * 1024 * 1024)], "large.pdf", {
      type: "application/pdf",
    });

    expect(
      getOversizedDocumentAttachmentError(
        [{ type: "document", name: file.name, contentType: file.type, file }],
        { maxBytes: 2.5 * 1024 * 1024 },
      ),
    ).toContain("PDFs are capped at 2.5 MB");
  });

  it("allows hosts to use a larger multipart document cap", () => {
    const file = new File(
      [new Uint8Array(4 * 1024 * 1024 + 1)],
      "reference.pdf",
      { type: "application/pdf" },
    );

    expect(
      getOversizedDocumentAttachmentError(
        [
          {
            type: "document",
            name: "reference.pdf",
            contentType: "application/pdf",
            file,
          },
        ],
        {
          maxBytes: 50 * 1024 * 1024,
          label: "Slides reference files",
        },
      ),
    ).toBeNull();
  });

  it("localizes a custom multipart document cap", () => {
    const file = new File(
      [new Uint8Array(4 * 1024 * 1024 + 1)],
      "reference.pdf",
      { type: "application/pdf" },
    );
    let translatedOptions: Record<string, unknown> | undefined;

    const error = getOversizedDocumentAttachmentError(
      [
        {
          type: "document",
          name: "reference.pdf",
          contentType: "application/pdf",
          file,
        },
      ],
      {
        maxBytes: 4 * 1024 * 1024,
        label: "Präsentationsdateien",
        translate: (key, options) => {
          expect(key).toBe("agentChat.composer.documentTooLarge");
          translatedOptions = options;
          return `„${String(options?.name)}“ ist ${String(options?.size)} MB groß. ${String(options?.label)} sind auf ${String(options?.maxSize)} MB begrenzt.`;
        },
      },
    );

    expect(error).toBe(
      "„reference.pdf“ ist 4.0 MB groß. Präsentationsdateien sind auf 4 MB begrenzt.",
    );
    expect(translatedOptions).toEqual(
      expect.objectContaining({
        name: "reference.pdf",
        size: "4.0",
        label: "Präsentationsdateien",
        maxSize: "4",
      }),
    );
  });

  it("maps modified Enter to an immediate steer intent", () => {
    const enter = {
      key: "Enter",
      shiftKey: false,
      metaKey: false,
      ctrlKey: false,
    };

    expect(getComposerSubmitIntentForEnterKey(enter, true)).toBe("immediate");
    expect(getComposerSubmitIntentForEnterKey(enter, false)).toBe("immediate");
    expect(
      getComposerSubmitIntentForEnterKey({ ...enter, metaKey: true }, true),
    ).toBe("immediate");
    expect(
      getComposerSubmitIntentForEnterKey({ ...enter, ctrlKey: true }, false),
    ).toBe("immediate");
    expect(
      getComposerSubmitIntentForEnterKey(
        { ...enter, shiftKey: true, metaKey: true },
        true,
      ),
    ).toBeNull();
    expect(
      getComposerSubmitIntentForEnterKey({ ...enter, ctrlKey: true }, true),
    ).toBeNull();
    expect(
      getComposerSubmitIntentForEnterKey({ ...enter, metaKey: true }, false),
    ).toBeNull();
  });

  it("sends only on Mod+Enter when plain Enter is set to a new line", () => {
    const enter = {
      key: "Enter",
      shiftKey: false,
      metaKey: false,
      ctrlKey: false,
    };

    expect(
      getComposerSubmitIntentForEnterKey(enter, true, "newline"),
    ).toBeNull();
    expect(
      getComposerSubmitIntentForEnterKey(
        { ...enter, metaKey: true },
        true,
        "newline",
      ),
    ).toBe("immediate");
    expect(
      getComposerSubmitIntentForEnterKey(
        { ...enter, ctrlKey: true },
        false,
        "newline",
      ),
    ).toBe("immediate");
  });

  it("scrolls the composer caret into view for Shift+Enter line breaks", () => {
    const editor = new Editor({
      element: document.createElement("div"),
      extensions: createTiptapComposerExtensions(() => "Message agent..."),
      content: "<p>Hello</p>",
    });
    editor.commands.setTextSelection(editor.state.doc.content.size);

    const view = editor.view;
    const scrolledTransactions: boolean[] = [];
    const dispatch = view.dispatch.bind(view);
    view.dispatch = (transaction) => {
      scrolledTransactions.push(transaction.scrolledIntoView);
      dispatch(transaction);
    };

    expect(insertComposerHardBreakAndScrollIntoView(view)).toBe(true);
    expect(scrolledTransactions).toEqual([true]);
    expect(editor.getText()).toBe("Hello\n");

    editor.destroy();
  });

  it("guards popover positioning when the editor cannot resolve coordinates", () => {
    expect(
      getComposerPopoverPosition(
        {
          coordsAtPos: () => ({ top: 12, bottom: 20, left: 34, right: 34 }),
        },
        1,
      ),
    ).toEqual({ top: 12, left: 34 });
    expect(
      getComposerPopoverPosition(
        {
          coordsAtPos: () => {
            throw new TypeError("node.getBoundingClientRect is not a function");
          },
        },
        1,
      ),
    ).toBeNull();
    expect(
      getComposerPopoverPosition(
        {
          coordsAtPos: () => ({
            top: Number.NaN,
            bottom: 20,
            left: 34,
            right: 34,
          }),
        },
        1,
      ),
    ).toBeNull();
  });

  it("anchors the composer popover to the composer root", () => {
    const root = document.createElement("div");
    root.setAttribute("data-agent-composer-slot", "root");
    const editor = document.createElement("div");
    root.appendChild(editor);
    document.body.appendChild(root);
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue({
      top: 180,
      left: 24,
      width: 640,
      right: 664,
      bottom: 260,
      height: 80,
      x: 24,
      y: 180,
      toJSON: () => {},
    });

    expect(
      getComposerPopoverAnchorPosition(
        {
          coordsAtPos: () => ({
            top: 224,
            bottom: 244,
            left: 96,
            right: 96,
          }),
          dom: editor,
        },
        1,
      ),
    ).toEqual({ top: 180, bottom: 260, left: 24, width: 640, caretLeft: 96 });

    root.remove();
  });

  it("consumes composer file drops so parent drop targets do not attach duplicates", () => {
    const file = new File(["fake"], "image.png", { type: "image/png" });
    const added: File[] = [];
    let prevented = false;
    let stopped = false;
    const handled = handleComposerFileDrop({
      event: {
        dataTransfer: { files: [file] },
        preventDefault: () => {
          prevented = true;
        },
        stopPropagation: () => {
          stopped = true;
        },
      } as unknown as DragEvent,
      addAttachment: async (attachment) => {
        added.push(attachment);
      },
    });

    expect(handled).toBe(true);
    expect(prevented).toBe(true);
    expect(stopped).toBe(true);
    expect(added).toHaveLength(1);
    expect(added[0]?.name).toMatch(/^\d+-[a-z0-9]+-image\.png$/);
  });

  it("consumes but does not attach file drops while uploads are disabled", () => {
    const file = new File(["fake"], "image.png", { type: "image/png" });
    const added = vi.fn();
    let prevented = false;
    let stopped = false;
    const handled = handleComposerFileDrop({
      event: {
        dataTransfer: { files: [file] },
        preventDefault: () => {
          prevented = true;
        },
        stopPropagation: () => {
          stopped = true;
        },
      } as unknown as DragEvent,
      addAttachment: added,
      attachmentsEnabled: false,
    });

    expect(handled).toBe(true);
    expect(prevented).toBe(true);
    expect(stopped).toBe(true);
    expect(added).not.toHaveBeenCalled();
  });

  it("reports the filename of a rejected dropped attachment", async () => {
    const file = new File(["fake"], "unsupported.xlsm", {
      type: "application/vnd.ms-excel.sheet.macroEnabled.12",
    });
    const onError = vi.fn();
    handleComposerFileDrop({
      event: {
        dataTransfer: { files: [file] },
        preventDefault: () => {},
        stopPropagation: () => {},
      } as unknown as DragEvent,
      addAttachment: async () => {
        throw new Error("File type .xlsm is not accepted.");
      },
      onError,
    });

    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "File type .xlsm is not accepted.",
        }),
        "unsupported.xlsm",
      );
    });
  });

  it("names a rejected image drop by the file the user dropped", async () => {
    const file = new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" });
    const added: File[] = [];
    const onError = vi.fn();
    handleComposerFileDrop({
      event: {
        dataTransfer: { files: [file] },
        preventDefault: () => {},
        stopPropagation: () => {},
      } as unknown as DragEvent,
      addAttachment: async (attachment) => {
        added.push(attachment);
        throw new Error("File type image/svg+xml is not accepted.");
      },
      onError,
    });

    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(expect.any(Error), "logo.svg");
    });
    expect(added[0]?.name).toMatch(/^\d+-[a-z0-9]+-logo\.svg$/);
  });

  it("caps the model picker height without forcing empty vertical space", () => {
    expect(MODEL_SELECTOR_POPOVER_STYLE).toMatchObject({
      maxHeight:
        "min(500px, var(--radix-dropdown-menu-content-available-height, 500px))",
    });
    expect(MODEL_SELECTOR_POPOVER_STYLE).not.toHaveProperty("height");
  });

  it("replaces the model list with connect CTAs only when nothing is configured", () => {
    const unconfigured = [{ configured: false }, { configured: false }];
    expect(shouldShowOnlyConnectPath(true, unconfigured)).toBe(true);
    expect(
      shouldShowOnlyConnectPath(true, [
        { configured: true },
        { configured: false },
      ]),
    ).toBe(false);
    expect(shouldShowOnlyConnectPath(false, unconfigured)).toBe(false);
  });

  it("keeps cloud setup readiness separate from local runtime readiness", () => {
    expect(
      hasConfiguredCloudProvider([
        { engine: "pi-cli", configured: true },
        { engine: "opencode-cli", configured: true },
      ]),
    ).toBe(false);
    expect(
      hasConfiguredCloudProvider([
        { engine: "pi-cli", configured: true },
        { engine: "builder", configured: true },
      ]),
    ).toBe(true);
    expect(
      hasConfiguredCloudProvider([{ engine: "builder", configured: false }]),
    ).toBe(false);
  });

  it("still renders the picker when nothing is configured, even though that leaves selectedModel empty", () => {
    const unconfigured = [
      {
        engine: "openai",
        label: "OpenAI",
        models: ["gpt-5"],
        configured: false,
      },
    ];
    expect(shouldRenderModelSelector(unconfigured, () => {})).toBe(true);
    expect(shouldRenderModelSelector([], () => {})).toBe(true);
    expect(shouldRenderModelSelector(unconfigured, undefined)).toBe(false);
    expect(shouldRenderModelSelector(undefined, () => {})).toBe(false);
  });

  it("can drop the chevron when the host's trigger carries no glyph", () => {
    // A host can render the control as a bare "Auto" (aria-label "Chosen model:
    // Auto", zero svg children). The default stays a chevron so other hosts are
    // untouched.
    function Harness({ chevron }: { chevron?: boolean }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            availableModels: [
              {
                engine: "openai",
                label: "OpenAI",
                models: ["gpt-5.6-luna"],
                configured: true,
              },
            ],
            modelSelectorChevron: chevron,
            selectedModel: "auto",
            onModelChange: vi.fn(),
            agentOnly: false,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            providerConnectStatusEnabled: false,
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness, { chevron: false })));
    const bare = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="model-button"]',
    );
    expect(bare?.textContent).toContain("Auto");
    expect(bare?.querySelectorAll("svg").length).toBe(0);

    act(() => root.render(React.createElement(Harness, { chevron: true })));
    const withChevron = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="model-button"]',
    );
    expect(withChevron?.querySelectorAll("svg").length).toBe(1);
  });

  it("shows friendly selected names and full versioned model names", () => {
    function Harness({ configured }: { configured: boolean }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            availableModels: [
              {
                engine: "openai",
                label: "OpenAI",
                models: ["gpt-5.6-luna"],
                configured,
              },
            ],
            selectedModel: "gpt-5.6-luna",
            selectedEngine: "openai",
            onModelChange: vi.fn(),
            agentOnly: false,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            providerConnectStatusEnabled: false,
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness, { configured: false })));
    const modelButton = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="model-button"]',
    );
    expect(modelButton?.textContent).toContain("Connect agent");
    expect(modelButton?.textContent).not.toContain("GPT-5.6 Luna");
    expect(modelButton?.getAttribute("aria-label")).toContain("Connect agent");
    expect(modelButton?.getAttribute("aria-label")).not.toContain(
      "GPT-5.6 Luna",
    );

    act(() => modelButton?.click());
    // With nothing connected the menu lists the connect choices directly.
    const connectMenu = document.querySelector('[role="menu"]');
    expect(connectMenu?.textContent).toContain("Add your own keys");
    expect(
      connectMenu?.querySelector("[data-agent-composer-model-section]"),
    ).toBeNull();
    act(() => modelButton?.click());

    act(() => root.render(React.createElement(Harness, { configured: true })));
    expect(
      container.querySelector('[data-agent-composer-slot="model-button"]')
        ?.textContent,
    ).toContain("GPT-5.6 Luna");
    expect(
      container
        .querySelector('[data-agent-composer-slot="model-button"]')
        ?.getAttribute("aria-label"),
    ).toContain("GPT-5.6 Luna");

    act(() =>
      container
        .querySelector<HTMLButtonElement>(
          '[data-agent-composer-slot="model-button"]',
        )
        ?.click(),
    );
    const picker = document.querySelector(
      '[data-agent-native-composer-popover="true"]',
    );
    const row = picker?.querySelector(
      '[data-agent-composer-model-row="gpt-5.6-luna"]',
    );
    expect(row?.getAttribute("role")).toBe("menuitemradio");
    expect(row?.getAttribute("aria-checked")).toBe("true");
    expect(row?.textContent).toContain("GPT-5.6 Luna");
    expect(
      picker?.querySelector('[data-agent-composer-model-section="more"]'),
    ).toBe(null);
  });

  it("has no Agent/Plan mode picker", async () => {
    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            planCommand: true,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }
    act(() => root.render(React.createElement(Harness)));
    expect(
      container.querySelector('[data-agent-composer-slot="mode-button"]'),
    ).toBeNull();
  });

  it("closes More models, then the picker, one Escape at a time", async () => {
    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            availableModels: [
              {
                engine: "openai",
                label: "OpenAI",
                models: [
                  "gpt-5.6-luna",
                  "gpt-6-luna",
                  "gpt-5.5",
                  "gpt-5.4",
                  "gpt-5.4-mini",
                ],
                configured: true,
              },
            ],
            selectedModel: "gpt-5.6-luna",
            selectedEngine: "openai",
            onModelChange: vi.fn(),
            agentOnly: false,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            providerConnectStatusEnabled: false,
            voiceEnabled: false,
          }),
        ),
      );
    }
    const pressEscape = () =>
      act(async () => {
        document.activeElement?.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            cancelable: true,
          }),
        );
      });
    const popovers = () =>
      document.querySelectorAll('[data-agent-native-composer-popover="true"]');

    act(() => root.render(React.createElement(Harness)));
    const trigger = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="model-button"]',
    )!;
    await act(async () => trigger.click());
    const moreSection = document.querySelector<HTMLElement>(
      '[data-agent-composer-model-section="more"]',
    )!;
    await act(async () => moreSection.click());
    expect(popovers()).toHaveLength(2);

    await pressEscape();
    expect(popovers()).toHaveLength(1);
    await pressEscape();
    expect(popovers()).toHaveLength(0);
  });

  it("lists every connected model across the short list and More models", () => {
    const models = [
      "gpt-6-sol",
      "gpt-6-luna",
      "gpt-5-5",
      "gpt-5-4-mini",
      "gpt-5-1-codex-mini",
      "claude-opus-5-5",
      "gemini-3-8-flash",
      "gemini-3-1-flash-lite",
    ];
    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            availableModels: [
              {
                engine: "builder",
                label: "OpenAI · Builder.io",
                models,
                configured: true,
              },
              {
                engine: "claude",
                label: "Claude · Builder.io",
                models: ["claude-haiku-4-5"],
                configured: true,
              },
            ],
            selectedModel: "gpt-6-luna",
            selectedEngine: "builder",
            onModelChange: vi.fn(),
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            providerConnectStatusEnabled: false,
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));

    const modelButton = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="model-button"]',
    );
    expect(modelButton?.textContent).toContain("GPT-6 Luna");
    expect(modelButton?.textContent).not.toContain("OpenAI");
    expect(modelButton?.getAttribute("aria-label")).toContain("GPT-6 Luna");
    expect(modelButton?.getAttribute("aria-label")).not.toContain("OpenAI");

    act(() => modelButton?.click());
    act(() =>
      document
        .querySelector<HTMLElement>(
          '[data-agent-composer-model-section="more"]',
        )
        ?.click(),
    );
    const listed = Array.from(
      document.querySelectorAll("[data-agent-composer-model-row]"),
    ).map((row) => row.getAttribute("data-agent-composer-model-row"));
    expect(listed.sort()).toEqual([...models, "claude-haiku-4-5"].sort());
    const menuText = Array.from(document.querySelectorAll('[role="menu"]'))
      .map((menu) => menu.textContent)
      .join(" ");
    expect(menuText).not.toContain("Builder.io");
    expect(document.querySelector('[role="menu"] [role="group"] > div')).toBe(
      null,
    );
  });

  it("lists older versions beside current ones", () => {
    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            availableModels: [
              {
                engine: "openai",
                label: "OpenAI",
                models: ["gpt-5.6-luna", "gpt-6-luna"],
                configured: true,
              },
            ],
            selectedModel: "gpt-5.6-luna",
            selectedEngine: "openai",
            onModelChange: vi.fn(),
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            providerConnectStatusEnabled: false,
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    const modelButton = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="model-button"]',
    );
    act(() => modelButton?.click());
    const picker = document.querySelector('[role="menu"]');
    expect(picker?.textContent).toContain("GPT-5.6 Luna");
    expect(picker?.textContent).toContain("GPT-6 Luna");
    expect(
      picker?.querySelector('[data-agent-composer-model-section="more"]'),
    ).toBe(null);
  });

  it("disambiguates the selected model when providers expose the same model", () => {
    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            availableModels: [
              {
                engine: "builder",
                label: "Builder · Builder.io",
                models: ["deepseek-v4-pro"],
                configured: true,
              },
              {
                engine: "ai-sdk:openrouter",
                label: "OpenRouter",
                models: ["deepseek/deepseek-v4-pro"],
                configured: true,
              },
            ],
            selectedModel: "deepseek-v4-pro",
            selectedEngine: "builder",
            onModelChange: vi.fn(),
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            providerConnectStatusEnabled: false,
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    const modelButton = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="model-button"]',
    );
    expect(modelButton?.textContent).toContain("DeepSeek V4 Pro");
    expect(modelButton?.textContent).not.toContain("Builder");
    expect(modelButton?.getAttribute("aria-label")).toContain(
      "DeepSeek V4 Pro",
    );
    expect(modelButton?.getAttribute("aria-label")).not.toContain("Builder");
  });

  it("resets a hidden model when switching to Claude Code", async () => {
    const onModelChange = vi.fn();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            availableModels: [
              {
                engine: "openai",
                label: "OpenAI",
                models: ["gpt-5.6-sol"],
                configured: true,
              },
              {
                engine: "claude-cli",
                label: "Claude Code",
                models: ["claude-sonnet-5"],
                configured: true,
              },
            ],
            selectedModel: "gpt-5.6-sol",
            selectedEngine: "openai",
            selectedAgent: "claude-code",
            onModelChange,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));

    await act(async () => {});

    expect(onModelChange).toHaveBeenCalledWith("claude-sonnet-5", "claude-cli");
  });
});

describe("TiptapComposer storage gate", () => {
  it("opens storage setup from Files and images without exposing a file picker", async () => {
    const onAttachmentRequest = vi.fn();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            attachmentsEnabled: false,
            onAttachmentRequest,
            plusMenuMode: "upload-only",
            includeDefaultSlashSkills: false,
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(container.querySelector('input[type="file"]')).toBeNull();
    const plusButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Add context"]',
    );
    expect(plusButton).not.toBeNull();
    await act(async () => {
      plusButton?.dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
      );
      plusButton?.dispatchEvent(
        new MouseEvent("pointerup", { bubbles: true, button: 0 }),
      );
      plusButton?.click();
    });

    const uploadItem = Array.from(
      document.querySelectorAll<HTMLElement>("[role=menuitem]"),
    ).at(0);
    expect(uploadItem?.textContent).toBe("Files and images");
    await act(async () => uploadItem?.click());
    await act(async () =>
      vi.waitFor(() => expect(onAttachmentRequest).toHaveBeenCalledOnce()),
    );
    expect(container.querySelector('input[type="file"]')).toBeNull();
  });
});

describe("TiptapComposer paste handling", () => {
  it.each([
    [true, ""],
    [false, "Pasted words"],
  ])(
    "lets the app claim a paste as context (claimed: %s)",
    async (claimed, expectedText) => {
      const onPasteContext = vi.fn(() => claimed);

      function Harness() {
        const runtime = useLocalRuntime(emptyChatModelAdapter);
        return React.createElement(
          AssistantRuntimeProvider,
          { runtime },
          React.createElement(
            TooltipProvider,
            null,
            React.createElement(TiptapComposer, {
              attachmentsEnabled: false,
              includeDefaultSlashSkills: false,
              plusMenuMode: "hidden",
              providerConnectStatusEnabled: false,
              voiceEnabled: false,
              onPasteContext,
            }),
          ),
        );
      }

      await act(async () => {
        root.render(React.createElement(Harness));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      const editor = container.querySelector<HTMLElement>(
        ".agent-composer-prosemirror",
      );
      const clipboardData = {
        files: [],
        getData: (type: string) =>
          type === "text/plain" ? "Pasted words" : "",
      };
      const pasteEvent = new Event("paste", {
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(pasteEvent, "clipboardData", {
        value: clipboardData,
      });

      await act(async () => {
        editor?.dispatchEvent(pasteEvent);
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(onPasteContext).toHaveBeenCalledWith(clipboardData);
      expect(editor?.textContent).toBe(expectedText);
    },
  );

  it("keeps text from a mixed text and image paste when uploads are disabled", async () => {
    const pastedText = "Keep this text";

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            attachmentsEnabled: false,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            providerConnectStatusEnabled: false,
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const editor = container.querySelector<HTMLElement>(
      ".agent-composer-prosemirror",
    );
    expect(editor).not.toBeNull();
    const clipboardData = {
      files: [new File(["image"], "image.png", { type: "image/png" })],
      getData: (type: string) => (type === "text/plain" ? pastedText : ""),
    };
    const pasteEvent = new Event("paste", {
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: clipboardData,
    });

    await act(async () => {
      editor?.dispatchEvent(pasteEvent);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(editor?.textContent).toBe(pastedText);
    expect(pasteEvent.defaultPrevented).toBe(true);
  });

  it("keeps large plain-text pastes in the composer when uploads are disabled", async () => {
    const pastedText = "A".repeat(3200);

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            attachmentsEnabled: false,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            providerConnectStatusEnabled: false,
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const editor = container.querySelector<HTMLElement>(
      ".agent-composer-prosemirror",
    );
    expect(editor).not.toBeNull();
    const clipboardData = {
      files: [],
      getData: (type: string) => (type === "text/plain" ? pastedText : ""),
    };
    const pasteEvent = new Event("paste", {
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: clipboardData,
    });

    await act(async () => {
      editor?.dispatchEvent(pasteEvent);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(editor?.textContent).toBe(pastedText);
  });
});

describe("TiptapComposer references", () => {
  it("revokes reference readiness when disabled and on listener cleanup", async () => {
    const ready = vi.fn();
    const unavailable = vi.fn();
    window.addEventListener("agentNative:composer-reference-ready", ready);
    window.addEventListener(
      "agentNative:composer-reference-unavailable",
      unavailable,
    );
    function Harness({ disabled }: { disabled: boolean }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            disabled,
            isReferenceTarget: true,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }
    try {
      await act(async () =>
        root.render(React.createElement(Harness, { disabled: false })),
      );
      expect(ready).toHaveBeenCalled();
      const element = ready.mock.calls.at(-1)![0].detail;
      unavailable.mockClear();
      await act(async () =>
        root.render(React.createElement(Harness, { disabled: true })),
      );
      expect(unavailable).toHaveBeenCalled();
      expect(unavailable.mock.calls.at(-1)![0].detail).toBe(element);
      ready.mockClear();
      await act(async () =>
        root.render(React.createElement(Harness, { disabled: false })),
      );
      expect(ready.mock.calls.at(-1)![0].detail).toBe(element);
      unavailable.mockClear();
      act(() => root.render(null));
      expect(unavailable.mock.calls.at(-1)![0].detail).toBe(element);
    } finally {
      window.removeEventListener("agentNative:composer-reference-ready", ready);
      window.removeEventListener(
        "agentNative:composer-reference-unavailable",
        unavailable,
      );
    }
  });

  it("replays a reference rejected while disabled without consuming its ID", async () => {
    const onReferencesChange = vi.fn();
    function Harness({ disabled }: { disabled: boolean }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            disabled,
            onReferencesChange,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }
    const insert = () =>
      window.dispatchEvent(
        new CustomEvent("agentNative:insert-composer-reference", {
          detail: {
            label: "Document",
            refType: "file",
            refId: "queued-reference",
            slotKey: "document",
            insertMessageId: "disabled-reference",
          },
        }),
      );
    await act(async () => {
      root.render(React.createElement(Harness, { disabled: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(insert);
    expect(container.textContent).not.toContain("Document");
    await act(async () =>
      root.render(React.createElement(Harness, { disabled: false })),
    );
    onReferencesChange.mockClear();
    act(insert);
    expect(onReferencesChange).toHaveBeenLastCalledWith([
      expect.objectContaining({ refId: "queued-reference" }),
    ]);
    const count = onReferencesChange.mock.calls.length;
    act(insert);
    expect(onReferencesChange).toHaveBeenCalledTimes(count);
  });

  it("reports slot reference insertions and removals to the host", async () => {
    const onReferencesChange = vi.fn();
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onReferencesChange,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    onReferencesChange.mockClear();

    await act(async () => {
      focusRef.current?.insertReference({
        label: "Document",
        refType: "file",
        refId: "document-reference",
        slotKey: "document",
      });
    });

    expect(onReferencesChange).toHaveBeenLastCalledWith([
      expect.objectContaining({
        type: "file",
        name: "Document",
        refId: "document-reference",
        slotKey: "document",
      }),
    ]);

    const removeButton = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="context-row"] button',
    );
    expect(removeButton).not.toBeNull();
    await act(async () => removeButton!.click());

    expect(onReferencesChange).toHaveBeenLastCalledWith([]);
  });
});

describe("TiptapComposer slash commands", () => {
  it("submits literal paths when the slash menu has no match", async () => {
    const onSubmit = vi.fn();
    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }
    act(() => root.render(React.createElement(Harness)));
    const dom = container.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    const tiptap = (dom as HTMLElement & { editor: Editor }).editor;
    const prompt =
      "Please open /analytics/project/prj_example/latest and describe it.";
    dom.focus();
    for (const key of prompt) {
      act(() => {
        dom.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key,
          }),
        );
        tiptap.commands.insertContent(key);
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }
    await act(async () => {
      dom.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toBe(prompt);
  });

  it("locks submission without blurring the editable surface", () => {
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness({ submitting }: { submitting: boolean }) {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            submitting,
            onSubmit: vi.fn(),
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness, { submitting: false })));
    act(() => focusRef.current?.setText("Queue the next instruction"));
    const editor = container.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    editor.focus();

    act(() => root.render(React.createElement(Harness, { submitting: true })));

    expect(editor.getAttribute("contenteditable")).toBe("true");
    expect(document.activeElement).toBe(editor);
    const sendButton = container.querySelector<HTMLButtonElement>(
      '[data-agent-composer-slot="send-button"]',
    );
    expect(sendButton?.disabled).toBe(true);
    expect(sendButton?.getAttribute("aria-label")).not.toMatch(/loading/i);
    expect(sendButton?.getAttribute("aria-label")).not.toMatch(/checking/i);
    expect(sendButton?.getAttribute("aria-busy")).toBeNull();
    expect(sendButton?.querySelector(".animate-spin")).toBeNull();
    expect(sendButton?.querySelector(".tabler-icon-arrow-up")).not.toBeNull();
  });

  it("shows the placeholder while the composer is disabled", () => {
    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            disabled: true,
            placeholder: "Connect AI to start chatting...",
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    const editor = container.querySelector<HTMLElement>(
      ".agent-composer-prosemirror",
    )!;
    expect(editor.getAttribute("contenteditable")).toBe("false");
    expect(
      editor
        .querySelector("p.is-editor-empty")
        ?.getAttribute("data-placeholder"),
    ).toBe("Connect AI to start chatting...");
  });

  it("keeps the editor focused after a successful submission", async () => {
    const onSubmit = vi.fn(async () => undefined);
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSubmit,
            placeholder: "Ask the agent...",
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    act(() => focusRef.current?.setText("Continue the review"));

    const editor = container.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    await act(async () => {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
    });

    expect(onSubmit).toHaveBeenCalled();
    expect(editor.textContent).toBe("");
    expect(document.activeElement).toBe(editor);
    const emptyParagraph = editor.querySelector(
      "p.is-empty:first-child:last-child",
    );
    expect(emptyParagraph?.getAttribute("data-placeholder")).toBe(
      "Ask the agent...",
    );
    // The placeholder is drawn by the editor's own classes, not a <style>
    // element injected on every render.
    expect(editor.className).toContain(
      "[&>p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]",
    );
    expect(container.querySelector("style")).toBeNull();
  });

  it("submits a slash-prefixed prompt when no command handler is provided", async () => {
    const onSubmit = vi.fn();
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            ariaLabel: "Message release agent",
            onSubmit,
            clearOnSubmit: false,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    act(() => focusRef.current?.setText("/act"));

    const editor = container.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    expect(editor.getAttribute("role")).toBe("textbox");
    expect(editor.getAttribute("aria-label")).toBe("Message release agent");
    expect(editor.getAttribute("aria-multiline")).toBe("true");
    await act(async () => {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
    });

    expect(onSubmit).toHaveBeenCalledWith(
      "/act",
      [],
      [],
      expect.objectContaining({ intent: "immediate" }),
    );
    expect(editor.textContent).toBe("/act");
  });

  it("ignores duplicate submits while a host submission is pending", async () => {
    let resolveSubmit!: () => void;
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSubmit = resolve;
        }),
    );
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSubmit,
            clearOnSubmit: false,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    act(() => focusRef.current?.setText("send this once"));

    const editor = container.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    await act(async () => {
      const event = new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "Enter",
      });
      editor.dispatchEvent(event);
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
      await Promise.resolve();
    });

    expect(onSubmit).toHaveBeenCalledOnce();
    resolveSubmit();
    await act(async () => {});
  });

  it("clears before async preflight and submits the captured prompt", async () => {
    let resolvePreflight!: (ready: boolean) => void;
    const preflight = new Promise<boolean>((resolve) => {
      resolvePreflight = resolve;
    });
    let resolveSubmit!: () => void;
    const submission = new Promise<void>((resolve) => {
      resolveSubmit = resolve;
    });
    const onBeforeSubmit = vi.fn(() => preflight);
    const onSubmissionPendingChange = vi.fn();
    const onSubmit = vi.fn<NonNullable<TiptapComposerProps["onSubmit"]>>(
      async (_text, _references, _attachments, options) => {
        await submission;
        options?.onLocalSubmit?.();
      },
    );
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onBeforeSubmit,
            onSubmissionPendingChange,
            onSubmit,
            clearOnSubmitImmediately: true,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    act(() => focusRef.current?.setText("submitted prompt"));

    const editor = container.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    await act(async () => {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
      await Promise.resolve();
    });

    expect(editor.textContent).toBe("");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSubmissionPendingChange).not.toHaveBeenCalled();
    act(() => focusRef.current?.setText("follow-up prompt"));

    await act(async () => {
      resolvePreflight(true);
      await preflight;
      await Promise.resolve();
    });

    expect(onSubmit).toHaveBeenCalledWith(
      "submitted prompt",
      expect.any(Array),
      expect.any(Array),
      expect.objectContaining({ intent: "immediate" }),
    );
    expect(editor.textContent).toBe("follow-up prompt");
    expect(onSubmissionPendingChange).toHaveBeenLastCalledWith(true);
    await act(async () => resolveSubmit());
    expect(editor.textContent).toBe("follow-up prompt");
    expect(onSubmissionPendingChange).toHaveBeenLastCalledWith(false);
  });

  it("waits for adds started during preflight before taking the submission snapshot", async () => {
    let resolvePreflight!: (ready: boolean) => void;
    const preflight = new Promise<boolean>((resolve) => {
      resolvePreflight = resolve;
    });
    let releaseAttachmentAdd!: () => void;
    const attachmentAddGate = new Promise<void>((resolve) => {
      releaseAttachmentAdd = resolve;
    });
    let notifyAttachmentAddStarted!: () => void;
    const attachmentAddStarted = new Promise<void>((resolve) => {
      notifyAttachmentAddStarted = resolve;
    });
    let resolveSubmission!: () => void;
    const submission = new Promise<void>((resolve) => {
      resolveSubmission = resolve;
    });
    let nextAttachmentId = 0;
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => {
        if (file.name === "during-preflight.txt") {
          notifyAttachmentAddStarted();
          await attachmentAddGate;
        }
        return {
          id: String(++nextAttachmentId),
          type: "document",
          name: file.name,
          contentType: file.type,
          file,
          status: { type: "requires-action", reason: "composer-send" },
        };
      },
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    const onBeforeSubmit = vi.fn(() => preflight);
    const onSubmit = vi.fn<NonNullable<TiptapComposerProps["onSubmit"]>>(
      async (_text, _references, _attachments, options) => {
        options?.onLocalSubmit?.();
        await submission;
      },
    );
    let localRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      localRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onBeforeSubmit,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("submit after checking"));
    let submitting!: Promise<boolean>;
    act(() => {
      submitting = focusRef.current!.submit!();
    });
    await vi.waitFor(() => expect(onBeforeSubmit).toHaveBeenCalledOnce());

    let duringPreflightAdd!: Promise<void>;
    await act(async () => {
      duringPreflightAdd = focusRef.current!.addAttachment(
        new File(["during"], "during-preflight.txt", {
          type: "text/plain",
        }),
      );
      await attachmentAddStarted;
    });
    resolvePreflight(true);
    await act(async () => {
      await preflight;
      await Promise.resolve();
    });
    expect(onSubmit).not.toHaveBeenCalled();

    releaseAttachmentAdd();
    await act(async () => {
      await duringPreflightAdd;
      await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    });
    expect(onSubmit.mock.calls[0]?.[2].map(({ name }) => name)).toEqual([
      "during-preflight.txt",
    ]);

    const followUpFile = new File(["follow-up"], "after-barrier.txt", {
      type: "text/plain",
    });
    await act(async () => {
      await focusRef.current!.addAttachment(followUpFile);
    });
    resolveSubmission();
    await act(async () => {
      await submission;
      await submitting;
    });
    expect(
      localRuntime!.thread.composer
        .getState()
        .attachments.map(({ name }) => name),
    ).toEqual(["after-barrier.txt"]);
  });

  it("does not make failed-send reconciliation wait for additions blocked by its gate", async () => {
    let rejectSubmission!: (error: Error) => void;
    const submission = new Promise<void>((_resolve, reject) => {
      rejectSubmission = reject;
    });
    let resolveComparison!: (buffer: ArrayBuffer) => void;
    let notifyComparisonStarted!: () => void;
    let notifyLateAddStarted!: () => void;
    const comparison = new Promise<ArrayBuffer>((resolve) => {
      resolveComparison = resolve;
    });
    const comparisonStarted = new Promise<void>((resolve) => {
      notifyComparisonStarted = resolve;
    });
    const lateAddStarted = new Promise<void>((resolve) => {
      notifyLateAddStarted = resolve;
    });
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => {
        if (file.name === "late.txt") notifyLateAddStarted();
        return {
          id: file.name,
          type: "document",
          name: file.name,
          contentType: file.type,
          file,
          status: { type: "requires-action", reason: "composer-send" },
        };
      },
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn(() => submission);

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("retry after failure"));

    let submitting!: Promise<boolean>;
    await act(async () => {
      submitting = focusRef.current!.submit!();
      await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    });
    await act(async () => {
      await focusRef.current!.addAttachment(
        new File(["aaaaa"], "baseline.txt", { type: "text/plain" }),
      );
    });

    const comparisonFile = new File(["bbbbb"], "comparison.txt", {
      type: "text/plain",
    });
    Object.defineProperty(comparisonFile, "slice", {
      configurable: true,
      value: () => {
        notifyComparisonStarted();
        return { arrayBuffer: () => comparison } as Blob;
      },
    });
    let comparisonAdd!: Promise<void>;
    await act(async () => {
      comparisonAdd = focusRef.current!.addAttachment(comparisonFile);
      await comparisonStarted;
    });

    rejectSubmission(new Error("network unavailable"));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    let lateAdd!: Promise<void>;
    act(() => {
      lateAdd = focusRef.current!.addAttachment(
        new File(["late"], "late.txt", { type: "text/plain" }),
      );
    });

    await act(async () => {
      resolveComparison(new TextEncoder().encode("bbbbb").buffer);
      await comparisonAdd;
      await submitting;
      await lateAddStarted;
      await lateAdd;
    });
    await expect(submitting).resolves.toBe(false);
  });

  it("keeps a reattached file when its failed submitted counterpart was removed", async () => {
    let rejectSubmission!: (error: Error) => void;
    const submission = new Promise<void>((_resolve, reject) => {
      rejectSubmission = reject;
    });
    let nextAttachmentId = 0;
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => ({
        id: String(++nextAttachmentId),
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi.fn(() => submission);
    let localRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      localRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("submit this file"));
    await act(async () => {
      await focusRef.current!.addAttachment(
        new File(["same contents"], "same.txt", { type: "text/plain" }),
      );
    });

    let submitting!: Promise<boolean>;
    act(() => {
      submitting = focusRef.current!.submit!();
    });
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    await act(async () => {
      await localRuntime!.thread.composer.getAttachmentByIndex(0).remove();
    });
    const reattachedFile = new File(["same contents"], "same.txt", {
      type: "text/plain",
    });
    await act(async () => {
      await focusRef.current!.addAttachment(reattachedFile);
    });

    rejectSubmission(new Error("network unavailable"));
    await act(async () => {
      await expect(submitting).resolves.toBe(false);
    });
    const attachments = localRuntime!.thread.composer.getState().attachments;
    expect(attachments).toHaveLength(1);
    expect(attachments[0].file).toBe(reattachedFile);
  });

  it("blocks retries when failed-send duplicate cleanup cannot remove the duplicate", async () => {
    let rejectSubmission!: (error: Error) => void;
    const submission = new Promise<void>((_resolve, reject) => {
      rejectSubmission = reject;
    });
    let failDuplicateRemoval = true;
    let nextAttachmentId = 0;
    const removeAttachment = vi.fn(async (attachment: { id: string }) => {
      if (attachment.id === "attachment-2" && failDuplicateRemoval) {
        throw new Error("duplicate removal failed");
      }
    });
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async ({ file }) => ({
        id: `attachment-${++nextAttachmentId}`,
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: removeAttachment,
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    const focusRef = React.createRef<TiptapComposerHandle>();
    const onSubmit = vi
      .fn<NonNullable<TiptapComposerProps["onSubmit"]>>()
      .mockImplementationOnce(() => submission)
      .mockResolvedValue(undefined);
    let localRuntime: ReturnType<typeof useLocalRuntime> | undefined;

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      localRuntime = runtime;
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("send once"));
    const originalFile = new File(["same content"], "same.txt", {
      type: "text/plain",
    });
    await act(async () => {
      await focusRef.current!.addAttachment(originalFile);
    });

    let submitting!: Promise<boolean>;
    await act(async () => {
      submitting = focusRef.current!.submit!();
      await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    });
    await act(async () => {
      await focusRef.current!.addAttachment(
        new File(["same content"], "same.txt", { type: "text/plain" }),
      );
    });
    rejectSubmission(new Error("network unavailable"));
    await act(async () => {
      await expect(submitting).resolves.toBe(false);
    });

    expect(removeAttachment).toHaveBeenCalledWith(
      expect.objectContaining({ id: "attachment-2" }),
    );
    expect(localRuntime!.thread.composer.getState().attachments).toHaveLength(
      2,
    );
    await expect(focusRef.current!.submit!()).resolves.toBe(false);
    expect(onSubmit).toHaveBeenCalledOnce();

    failDuplicateRemoval = false;
    await act(async () => {
      await localRuntime!.thread.composer.getAttachmentByIndex(1).remove();
    });
    await act(async () => {
      await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    });
    await act(async () => {
      await expect(focusRef.current!.submit!()).resolves.toBe(true);
    });
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it("restores a prompt when async preflight declines it", async () => {
    const onBeforeSubmit = vi.fn(async () => false);
    const onSubmissionPendingChange = vi.fn();
    const onSubmit = vi.fn();
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onBeforeSubmit,
            onSubmissionPendingChange,
            onSubmit,
            clearOnSubmitImmediately: true,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    act(() => focusRef.current?.setText("keep this prompt"));

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Send message"]')!
        .click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSubmissionPendingChange).not.toHaveBeenCalled();
    expect(
      container.querySelector('[contenteditable="true"]')?.textContent,
    ).toBe("keep this prompt");
  });

  it("preserves a follow-up when async preflight declines the submitted prompt", async () => {
    let resolvePreflight!: (ready: boolean) => void;
    const preflight = new Promise<boolean>((resolve) => {
      resolvePreflight = resolve;
    });
    const onBeforeSubmit = vi.fn(() => preflight);
    const onSubmit = vi.fn();
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onBeforeSubmit,
            onSubmit,
            clearOnSubmitImmediately: true,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    act(() => focusRef.current?.setText("submitted prompt"));
    const editor = container.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Send message"]')!
        .click();
      await Promise.resolve();
    });
    expect(editor.textContent).toBe("");
    act(() => focusRef.current?.setText("follow-up prompt"));

    await act(async () => {
      resolvePreflight(false);
      await preflight;
      await Promise.resolve();
    });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      [...editor.querySelectorAll("p")].map(
        (paragraph) => paragraph.textContent,
      ),
    ).toEqual(["submitted prompt", "follow-up prompt"]);
    expect(localStorage.getItem(getComposerDraftKey())).toContain(
      "submitted prompt",
    );
    expect(localStorage.getItem(getComposerDraftKey())).toContain(
      "follow-up prompt",
    );
  });

  it("clears immediately while submitting and restores the draft on failure", async () => {
    let rejectSubmit!: (error: Error) => void;
    const onSubmit = vi.fn<NonNullable<TiptapComposerProps["onSubmit"]>>(
      (_text, _references, _attachments, options) =>
        new Promise<void>((_resolve, reject) => {
          rejectSubmit = reject;
          options?.onLocalSubmit?.();
        }),
    );
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSubmit,
            clearOnSubmitImmediately: true,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    act(() => focusRef.current?.setText("send this once"));

    const editor = container.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    await act(async () => {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
      await Promise.resolve();
    });

    expect(onSubmit).toHaveBeenCalledOnce();
    expect(editor.textContent).toBe("");
    act(() => focusRef.current?.setText("follow-up prompt"));

    await act(async () => {
      rejectSubmit(new Error("network unavailable"));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      [...editor.querySelectorAll("p")].map(
        (paragraph) => paragraph.textContent,
      ),
    ).toEqual(["send this once", "follow-up prompt"]);
    expect(localStorage.getItem(getComposerDraftKey())).toContain(
      "send this once",
    );
    expect(localStorage.getItem(getComposerDraftKey())).toContain(
      "follow-up prompt",
    );
  });

  it("restores the persisted draft when an immediate submit fails after unmount", async () => {
    const scope = "restore-after-unmount";
    let rejectSubmit!: (error: Error) => void;
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectSubmit = reject;
        }),
    );
    const focusRef = React.createRef<TiptapComposerHandle>();
    const localContainer = document.createElement("div");
    document.body.appendChild(localContainer);
    const localRoot = createRoot(localContainer);

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: scope,
            onSubmit,
            clearOnSubmitImmediately: true,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      localRoot.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("restore after a failed send"));

    const editor = localContainer.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    await act(async () => {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
      await Promise.resolve();
    });

    expect(localStorage.getItem(getComposerDraftKey(scope))).toBeNull();
    await act(async () => {
      localRoot.unmount();
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    localContainer.remove();

    await act(async () => {
      rejectSubmit(new Error("network unavailable"));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(localStorage.getItem(getComposerDraftKey(scope))).toContain(
      "restore after a failed send",
    );
  });

  it("restores slot-only references when an immediate submit fails after unmount", async () => {
    const scope = "restore-slot-only-after-unmount";
    let rejectSubmit!: (error: Error) => void;
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectSubmit = reject;
        }),
    );
    const focusRef = React.createRef<TiptapComposerHandle>();
    const localContainer = document.createElement("div");
    document.body.appendChild(localContainer);
    const localRoot = createRoot(localContainer);

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: scope,
            onSubmit,
            clearOnSubmitImmediately: true,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      localRoot.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      focusRef.current?.insertReference({
        label: "Selected document",
        refType: "file",
        refId: "document-1",
        slotKey: "document",
      });
    });

    const editor = localContainer.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    await act(async () => {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
      await Promise.resolve();
    });

    await act(async () => {
      localRoot.unmount();
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    localContainer.remove();

    await act(async () => {
      rejectSubmit(new Error("network unavailable"));
      await Promise.resolve();
      await Promise.resolve();
    });

    const saved = localStorage.getItem(getComposerDraftKey(scope));
    expect(saved).not.toBeNull();
    expect(JSON.parse(saved!).slotReferences).toEqual([
      expect.objectContaining({
        label: "Selected document",
        refId: "document-1",
        slotKey: "document",
      }),
    ]);

    const restoredContainer = document.createElement("div");
    document.body.appendChild(restoredContainer);
    const restoredRoot = createRoot(restoredContainer);
    await act(async () => {
      restoredRoot.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(restoredContainer.textContent).toContain("Selected document");
    await act(async () => {
      restoredRoot.unmount();
      await Promise.resolve();
    });
    restoredContainer.remove();
  });

  it("keeps a newer persisted draft when an immediate submit fails after unmount", async () => {
    const scope = "keep-newer-after-unmount";
    let rejectSubmit!: (error: Error) => void;
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectSubmit = reject;
        }),
    );
    const focusRef = React.createRef<TiptapComposerHandle>();
    const localContainer = document.createElement("div");
    document.body.appendChild(localContainer);
    const localRoot = createRoot(localContainer);

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            draftScope: scope,
            onSubmit,
            clearOnSubmitImmediately: true,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      localRoot.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("submitted prompt"));

    const editor = localContainer.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    await act(async () => {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
      await Promise.resolve();
    });
    await act(async () => {
      localRoot.unmount();
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    localContainer.remove();

    const draftKey = getComposerDraftKey(scope);
    localStorage.setItem(draftKey, "<p>newer prompt</p>");
    await act(async () => {
      rejectSubmit(new Error("network unavailable"));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(localStorage.getItem(draftKey)).toBe("<p>newer prompt</p>");
  });

  it("keeps submission locked until status-updated attachments are removed", async () => {
    let resolveStatusUpdate!: () => void;
    const statusUpdate = new Promise<void>((resolve) => {
      resolveStatusUpdate = resolve;
    });
    let finishUpload!: () => void;
    const uploadFinished = new Promise<void>((resolve) => {
      finishUpload = resolve;
    });
    let resolveRemoval!: () => void;
    const removal = new Promise<void>((resolve) => {
      resolveRemoval = resolve;
    });
    const removeAttachment = vi.fn(() => removal);
    const attachmentAdapter: AttachmentAdapter = {
      accept: "*",
      add: async function* ({ file }) {
        const attachment = {
          id: file.name,
          type: "document",
          name: file.name,
          contentType: file.type,
          file,
          status: {
            type: "running" as const,
            reason: "uploading" as const,
            progress: 0,
          },
        };
        yield attachment;
        await statusUpdate;
        yield {
          ...attachment,
          status: { type: "requires-action", reason: "composer-send" },
        };
        finishUpload();
      },
      remove: removeAttachment,
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [],
      }),
    };
    let resolveSubmit!: () => void;
    const submission = new Promise<void>((resolve) => {
      resolveSubmit = resolve;
    });
    const onSubmit = vi.fn<NonNullable<TiptapComposerProps["onSubmit"]>>(
      () => submission,
    );
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter, {
        adapters: { attachments: attachmentAdapter },
      });
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSubmit,
            includeDefaultSlashSkills: false,
            plusMenuMode: "upload-only",
            voiceEnabled: false,
          }),
        ),
      );
    }

    await act(async () => {
      root.render(React.createElement(Harness));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    act(() => focusRef.current?.setText("send this once"));
    const fileInput =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(fileInput, "files", {
      configurable: true,
      value: [new File(["once"], "once.txt", { type: "text/plain" })],
    });
    await act(async () => {
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const editor = container.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    const submit = () =>
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
    await act(async () => {
      submit();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(removeAttachment).not.toHaveBeenCalled();

    resolveStatusUpdate();
    await act(async () => {
      await uploadFinished;
      await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    });
    expect(removeAttachment).not.toHaveBeenCalled();

    await act(async () => {
      resolveSubmit();
      await submission;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(removeAttachment).toHaveBeenCalledOnce();
    expect(removeAttachment).toHaveBeenCalledWith(
      expect.objectContaining({
        status: { type: "requires-action", reason: "composer-send" },
      }),
    );

    await act(async () => {
      submit();
      await Promise.resolve();
    });
    expect(onSubmit).toHaveBeenCalledOnce();

    await act(async () => {
      resolveRemoval();
      await removal;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(editor.textContent).toBe("");

    act(() => focusRef.current?.setText("next message"));
    await act(async () => {
      submit();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(onSubmit.mock.calls[1][0]).toBe("next message");
    expect(onSubmit.mock.calls[1][2]).toEqual([]);
  });

  it.each([
    ["after the handler returns", false],
    ["after a local acknowledgement", true],
  ] as const)(
    "reports attachment cleanup failure after a successful submit %s",
    async (_acknowledgement, acknowledgeLocally) => {
      let failRemoval = true;
      const removeAttachment = vi.fn(async () => {
        if (failRemoval) throw new Error("storage unavailable");
      });
      const attachmentAdapter: AttachmentAdapter = {
        accept: "*",
        add: async ({ file }) => ({
          id: file.name,
          type: "document",
          name: file.name,
          contentType: file.type,
          file,
          status: { type: "requires-action", reason: "composer-send" },
        }),
        remove: removeAttachment,
        send: async (attachment) => ({
          ...attachment,
          status: { type: "complete" },
          content: [],
        }),
      };
      const onSubmit = vi.fn<NonNullable<TiptapComposerProps["onSubmit"]>>(
        (_text, _references, _attachments, options) => {
          if (acknowledgeLocally) options?.onLocalSubmit?.();
        },
      );
      const focusRef = React.createRef<TiptapComposerHandle>();
      let localRuntime: ReturnType<typeof useLocalRuntime> | undefined;

      function Harness() {
        const runtime = useLocalRuntime(emptyChatModelAdapter, {
          adapters: { attachments: attachmentAdapter },
        });
        localRuntime = runtime;
        return React.createElement(
          AssistantRuntimeProvider,
          { runtime },
          React.createElement(
            TooltipProvider,
            null,
            React.createElement(TiptapComposer, {
              focusRef,
              onSubmit,
              includeDefaultSlashSkills: false,
              plusMenuMode: "upload-only",
              voiceEnabled: false,
            }),
          ),
        );
      }

      await act(async () => {
        root.render(React.createElement(Harness));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      act(() => focusRef.current?.setText("send this once"));
      const fileInput =
        container.querySelector<HTMLInputElement>('input[type="file"]')!;
      Object.defineProperty(fileInput, "files", {
        configurable: true,
        value: [new File(["once"], "once.txt", { type: "text/plain" })],
      });
      await act(async () => {
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      const editor = container.querySelector(
        ".agent-composer-prosemirror",
      ) as HTMLElement;
      await act(async () => {
        editor.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key: "Enter",
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(onSubmit).toHaveBeenCalledOnce();
      expect(removeAttachment).toHaveBeenCalledOnce();
      expect(container.querySelector('[role="alert"]')?.textContent).toBe(
        "The message was sent, but some attachments remain. Remove them before sending again.",
      );
      expect(editor.textContent).toBe("");
      expect(localRuntime!.thread.composer.getState().attachments).toHaveLength(
        1,
      );

      const sendButton = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Send message"]',
      )!;
      expect(sendButton.disabled).toBe(true);
      act(() => focusRef.current?.setText("retry after cleanup failure"));
      await act(async () => {
        editor.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key: "Enter",
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(onSubmit).toHaveBeenCalledOnce();
      expect(container.querySelector('[role="alert"]')?.textContent).toBe(
        "The message was sent, but some attachments remain. Remove them before sending again.",
      );

      failRemoval = false;
      await act(async () => {
        await localRuntime!.thread.composer.getAttachmentByIndex(0).remove();
      });
      expect(localRuntime!.thread.composer.getState().attachments).toHaveLength(
        0,
      );
      expect(sendButton.disabled).toBe(false);
      expect(container.querySelector('[role="alert"]')).toBeNull();

      await act(async () => {
        editor.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key: "Enter",
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(onSubmit).toHaveBeenCalledTimes(2);
      expect(onSubmit.mock.calls[1][0]).toBe("retry after cleanup failure");
      expect(onSubmit.mock.calls[1][2]).toEqual([]);
    },
  );

  it("acknowledges an executed slash command", async () => {
    const onSlashCommand = vi.fn();
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSlashCommand,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    act(() => focusRef.current?.setText("/help"));

    const editor = container.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    await act(async () => {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "Enter",
        }),
      );
    });

    expect(onSlashCommand).toHaveBeenCalledWith("help");
    expect(toast.success).toHaveBeenCalledWith(
      "/help",
      expect.objectContaining({
        description: "Show available commands",
        duration: 1800,
      }),
    );
  });

  describe("/plan", () => {
    const focusRef = React.createRef<TiptapComposerHandle>();
    function Harness(props: Record<string, unknown>) {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            includeDefaultSlashSkills: false,
            plusMenuMode: "hidden",
            voiceEnabled: false,
            ...props,
          }),
        ),
      );
    }
    const editor = () =>
      container.querySelector(".agent-composer-prosemirror") as HTMLElement;
    const pressEnter = () =>
      act(async () => {
        editor().dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            key: "Enter",
          }),
        );
      });
    const type = async (text: string) => {
      act(() => focusRef.current?.setText(text));
      await pressEnter();
    };
    const chip = () =>
      container.querySelector<HTMLElement>(
        '[data-agent-composer-slot="plan-chip"]',
      );

    it("plans only the next message, then the composer acts again", async () => {
      const onSubmit = vi.fn();
      const onSlashCommand = vi.fn();
      act(() =>
        root.render(
          React.createElement(Harness, {
            planCommand: true,
            onSubmit,
            onSlashCommand,
          }),
        ),
      );

      await type("/plan");
      expect(onSubmit).not.toHaveBeenCalled();
      expect(onSlashCommand).not.toHaveBeenCalled();
      expect(chip()?.textContent).toBe("Plan");
      expect(chip()?.className).toContain("h-6");

      await type("Outline the migration");
      expect(onSubmit).toHaveBeenLastCalledWith(
        "Outline the migration",
        [],
        [],
        expect.objectContaining({ requestMode: "plan" }),
      );
      expect(chip()).toBeNull();

      await type("Now run it");
      expect(onSubmit).toHaveBeenCalledTimes(2);
      expect(onSubmit.mock.calls[1]![3]).not.toHaveProperty("requestMode");
    });

    it("removes the whole typed token when /plan is picked from the menu", async () => {
      act(() =>
        root.render(
          React.createElement(Harness, {
            planCommand: true,
            onSubmit: vi.fn(),
          }),
        ),
      );
      const dom = editor();
      const tiptap = (dom as HTMLElement & { editor: Editor }).editor;
      dom.focus();
      // Fast typing lands every key before the menu's deferred open.
      act(() => {
        for (const key of ["/", "p", "l"]) {
          dom.dispatchEvent(
            new KeyboardEvent("keydown", {
              bubbles: true,
              cancelable: true,
              key,
            }),
          );
          tiptap.commands.insertContent(key);
        }
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(
        document.body.querySelector('[data-mention-index="0"]')?.textContent,
      ).toContain("/plan");

      await pressEnter();

      expect(tiptap.getText()).toBe("");
      expect(chip()?.textContent).toBe("Plan");
    });

    it("removes the whole typed token when a skill is picked from the menu", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            skills: [
              {
                name: "design-systems",
                description: "Create design systems",
                path: ".agents/skills/design-systems/SKILL.md",
                source: "codebase",
              },
            ],
          }),
        }),
      );
      act(() =>
        root.render(
          React.createElement(Harness, {
            onSubmit: vi.fn(),
            includeDefaultSlashSkills: true,
          }),
        ),
      );
      const dom = editor();
      const tiptap = (dom as HTMLElement & { editor: Editor }).editor;
      dom.focus();
      act(() => {
        for (const key of ["/", "d", "e"]) {
          dom.dispatchEvent(
            new KeyboardEvent("keydown", {
              bubbles: true,
              cancelable: true,
              key,
            }),
          );
          tiptap.commands.insertContent(key);
        }
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      const skill = Array.from(
        document.body.querySelectorAll<HTMLButtonElement>(
          "[data-mention-index]",
        ),
      ).find((row) => row.textContent?.includes("design-systems"));
      expect(skill).toBeDefined();

      act(() => skill?.click());

      expect(tiptap.getText().trim()).toBe("");
      expect(tiptap.getJSON().content?.[0]?.content?.[0]).toMatchObject({
        type: "skillReference",
        attrs: { name: "design-systems" },
      });
    });

    it("removes the whole typed token when an @ mention is picked", async () => {
      act(() =>
        root.render(
          React.createElement(Harness, {
            onSubmit: vi.fn(),
            includeDefaultMentionSearch: false,
            mentionItems: [
              {
                id: "person:alice",
                label: "Alice",
                source: "people",
                refType: "person",
              },
            ],
          }),
        ),
      );
      const dom = editor();
      const tiptap = (dom as HTMLElement & { editor: Editor }).editor;
      dom.focus();
      act(() => {
        for (const key of ["@", "a", "l"]) {
          dom.dispatchEvent(
            new KeyboardEvent("keydown", {
              bubbles: true,
              cancelable: true,
              key,
            }),
          );
          tiptap.commands.insertContent(key);
        }
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      const row = Array.from(
        document.body.querySelectorAll<HTMLButtonElement>(
          "[data-mention-index]",
        ),
      ).find((candidate) => candidate.textContent?.includes("Alice"));
      expect(row).toBeDefined();

      act(() => row?.click());

      const [first, ...rest] = tiptap.getJSON().content?.[0]?.content ?? [];
      expect(first).toMatchObject({ type: "mentionReference" });
      expect(rest).toEqual([{ type: "text", text: " " }]);
    });

    it("drops the chip from its remove button", async () => {
      const onSubmit = vi.fn();
      act(() =>
        root.render(
          React.createElement(Harness, { planCommand: true, onSubmit }),
        ),
      );
      await type("/plan");
      const remove = chip()?.querySelector<HTMLButtonElement>(
        'button[aria-label="Remove plan"]',
      );
      act(() => remove?.click());
      expect(chip()).toBeNull();

      await type("Ship it");
      expect(onSubmit.mock.calls[0]![3]).not.toHaveProperty("requestMode");
    });

    it("is not a command unless the host opts in", async () => {
      const onSubmit = vi.fn();
      act(() =>
        root.render(
          React.createElement(Harness, {
            onSubmit,
            onSlashCommand: vi.fn(),
            clearOnSubmit: false,
          }),
        ),
      );
      await type("/plan");
      expect(chip()).toBeNull();
      expect(onSubmit).toHaveBeenCalledWith(
        "/plan",
        [],
        [],
        expect.not.objectContaining({ requestMode: "plan" }),
      );
    });
  });

  it("loads and attaches a runtime skill from the slash menu by default", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        skills: [
          {
            name: "design-systems",
            description: "Create design systems",
            path: ".agents/skills/design-systems/SKILL.md",
            source: "codebase",
          },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const onReferencesChange = vi.fn();
    const focusRef = React.createRef<TiptapComposerHandle>();

    function Harness() {
      const runtime = useLocalRuntime(emptyChatModelAdapter);
      return React.createElement(
        AssistantRuntimeProvider,
        { runtime },
        React.createElement(
          TooltipProvider,
          null,
          React.createElement(TiptapComposer, {
            focusRef,
            onSubmit: vi.fn(),
            onReferencesChange,
            plusMenuMode: "hidden",
            voiceEnabled: false,
          }),
        ),
      );
    }

    act(() => root.render(React.createElement(Harness)));
    const editor = container.querySelector(
      ".agent-composer-prosemirror",
    ) as HTMLElement;
    editor.focus();
    await act(async () => {
      editor.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key: "/",
        }),
      );
      // happy-dom has no default key action, so the "/" is inserted here.
      (
        editor as HTMLElement & { editor: Editor }
      ).editor.commands.insertContent("/");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(fetchMock).toHaveBeenCalledWith("/_agent-native/agent-chat/skills", {
      signal: expect.any(AbortSignal),
    });
    const skill = document.body.querySelector<HTMLButtonElement>(
      '[data-mention-index="0"]',
    );
    expect(skill?.textContent).toContain("design-systems");
    act(() => skill?.click());

    expect(onReferencesChange).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          type: "skill",
          name: "design-systems",
          path: ".agents/skills/design-systems/SKILL.md",
        }),
      ]),
    );
  });
});

describe("mentionItemMatchesQuery", () => {
  const sonnet = {
    id: "ai:anthropic:claude-sonnet-5",
    label: "Claude Sonnet 5",
    description: "Anthropic",
    aliases: ["Sonnet"],
    source: "content",
    refType: "content-comment-ai-recipient",
  };

  it("matches every host item while the query is empty", () => {
    expect(mentionItemMatchesQuery(sonnet, "")).toBe(true);
    expect(mentionItemMatchesQuery(sonnet, "  ")).toBe(true);
  });

  it("matches label, alias, and description text case-insensitively", () => {
    expect(mentionItemMatchesQuery(sonnet, "sonn")).toBe(true);
    expect(mentionItemMatchesQuery(sonnet, "Claude S")).toBe(true);
    expect(mentionItemMatchesQuery(sonnet, "anthropic")).toBe(true);
    expect(mentionItemMatchesQuery(sonnet, "opus")).toBe(false);
  });
});

describe("mentionItemsForQuery", () => {
  const person = {
    id: "member:sam@gmail.example",
    label: "Sam Lee",
    description: "sam@gmail.example",
    source: "content",
    refType: "content-comment-member",
  };
  const agent = {
    id: "ai:anthropic:claude-sonnet-5",
    label: "Claude Sonnet 5",
    description: "Anthropic",
    aliases: ["Sonnet", "AI"],
    source: "content",
    refType: "content-comment-ai-recipient",
  };

  it("keeps the given order when nothing is named exactly", () => {
    expect(mentionItemsForQuery([person, agent], "")).toEqual([person, agent]);
    expect(mentionItemsForQuery([person, agent], "s")).toEqual([person, agent]);
  });

  it("puts the item a whole name or alias names ahead of partial matches", () => {
    expect(mentionItemsForQuery([person, agent], "ai")).toEqual([
      agent,
      person,
    ]);
    expect(mentionItemsForQuery([person, agent], "Sam Lee")).toEqual([person]);
  });
});

describe("modelProviderGroupLabel", () => {
  it("drops the Builder.io suffix when the family name is unique", () => {
    const builder = { engine: "builder", label: "OpenAI · Builder.io" };
    const claude = { engine: "builder", label: "Claude · Builder.io" };
    expect(modelProviderGroupLabel(builder, [builder, claude])).toBe("OpenAI");
  });

  it("keeps the suffix when a direct-key group shares the family name", () => {
    const builder = { engine: "builder", label: "OpenAI · Builder.io" };
    const direct = { engine: "ai-sdk:openai", label: "OpenAI" };
    const groups = [builder, direct];
    expect(modelProviderGroupLabel(builder, groups)).toBe(
      "OpenAI · Builder.io",
    );
    expect(modelProviderGroupLabel(direct, groups)).toBe("OpenAI");
  });
});

describe("voice composer insertion", () => {
  it("adds sentence punctuation and a trailing separator to dictated text", () => {
    expect(formatVoiceTranscriptForComposer("  First sentence  ")).toBe(
      "First sentence. ",
    );
    expect(formatVoiceTranscriptForComposer("Already done? ")).toBe(
      "Already done? ",
    );
    expect(formatVoiceTranscriptForComposer("   ")).toBe("");
  });

  it("only removes a live preview when its range still contains the preview", () => {
    expect(
      canRemoveVoicePreview({
        documentSize: 20,
        anchor: 4,
        previewText: "draft",
        currentText: "draft",
      }),
    ).toBe(true);
    expect(
      canRemoveVoicePreview({
        documentSize: 6,
        anchor: 4,
        previewText: "draft",
        currentText: "",
      }),
    ).toBe(false);
    expect(
      canRemoveVoicePreview({
        documentSize: 20,
        anchor: 4,
        previewText: "draft",
        currentText: "sent",
      }),
    ).toBe(false);
  });

  it("treats a live preview range past the document end as stale", () => {
    const base = { anchor: 582, previewText: "hello", currentText: "" };
    expect(isVoicePreviewRangeValid({ ...base, documentSize: 5 })).toBe(false);
    expect(
      isVoicePreviewRangeValid({
        ...base,
        anchor: 1,
        documentSize: 8,
        currentText: "hello",
      }),
    ).toBe(true);
    expect(
      isVoicePreviewRangeValid({
        ...base,
        anchor: 1,
        previewText: "",
        documentSize: 2,
        currentText: "",
      }),
    ).toBe(true);
  });
});

describe("TiptapComposer editor updates", () => {
  it.each(["draft scope switch", "insertText"])(
    "reports an identical inline reference after a silent clear via %s",
    async (clearMethod) => {
      const onReferencesChange = vi.fn();
      const onTextChange = vi.fn();
      const focusRef = React.createRef<TiptapComposerHandle>();
      const reference = {
        label: "Document",
        refType: "file",
        refId: "one",
      };

      function Harness({ scope }: { scope: string }) {
        const runtime = useLocalRuntime(emptyChatModelAdapter);
        return React.createElement(
          AssistantRuntimeProvider,
          { runtime },
          React.createElement(
            TooltipProvider,
            null,
            React.createElement(TiptapComposer, {
              focusRef,
              draftScope: scope,
              onReferencesChange,
              onTextChange,
              includeDefaultSlashSkills: false,
              plusMenuMode: "hidden",
              voiceEnabled: false,
            }),
          ),
        );
      }

      await act(async () => {
        root.render(React.createElement(Harness, { scope: "scope-a" }));
      });
      await act(async () => focusRef.current?.insertReference(reference));
      expect(onReferencesChange).toHaveBeenLastCalledWith([
        expect.objectContaining({ name: "Document", refId: "one" }),
      ]);
      onReferencesChange.mockClear();
      onTextChange.mockClear();

      if (clearMethod === "draft scope switch") {
        await act(async () => {
          root.render(React.createElement(Harness, { scope: "scope-b" }));
        });
        expect(onTextChange).toHaveBeenLastCalledWith("");
      } else {
        const execCommand = Object.getOwnPropertyDescriptor(
          document,
          "execCommand",
        );
        Object.defineProperty(document, "execCommand", {
          configurable: true,
          value: vi.fn(() => false),
        });
        try {
          await act(async () => focusRef.current?.insertText("Replacement"));
        } finally {
          if (execCommand)
            Object.defineProperty(document, "execCommand", execCommand);
          else Reflect.deleteProperty(document, "execCommand");
        }
        expect(onTextChange).toHaveBeenLastCalledWith("Replacement");
      }
      expect(focusRef.current?.getDraftSnapshot?.().referenceKeys).toEqual([]);
      const afterClear = [...onReferencesChange.mock.calls];
      await act(async () => focusRef.current?.insertReference(reference));

      expect(afterClear).toEqual([[[]]]);
      expect(onReferencesChange).toHaveBeenLastCalledWith([
        expect.objectContaining({ name: "Document", refId: "one" }),
      ]);
      expect(onReferencesChange).toHaveBeenCalledTimes(2);
      await act(async () => focusRef.current?.setSelection(1));
      expect(onReferencesChange).toHaveBeenCalledTimes(2);
    },
  );
});
