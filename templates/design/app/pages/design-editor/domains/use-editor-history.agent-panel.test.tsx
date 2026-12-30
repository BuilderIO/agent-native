// @vitest-environment happy-dom

import { act, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EditorCore } from "./use-editor-core";
import { useEditorHistory } from "./use-editor-history";

describe("Design agent panel requests", () => {
  let editor: ReturnType<typeof useEditorHistory>;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers({ toFake: ["requestAnimationFrame"] });
    root = createRoot(document.createElement("div"));
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function mount(overrides: Partial<EditorCore> = {}) {
    const editorCore = {
      mode: "edit",
      selectedElement: null,
      minimalUiByDefault: false,
      minimalUiLocked: false,
      hostChat: false,
      hostOwnsChrome: false,
      viewModeRef: { current: "overview" },
      ...overrides,
    } as EditorCore;
    function Editor() {
      const history = useEditorHistory({ editorCore });
      useLayoutEffect(() => {
        editor = history;
      });
      return null;
    }
    act(() => root.render(<Editor />));
  }

  function request(name: "open" | "toggle") {
    act(() => {
      window.dispatchEvent(new CustomEvent("agent-panel:" + name));
    });
  }

  it.each(["open", "toggle"] as const)(
    "reveals Agent on %s after Collapse sidebar",
    (name) => {
      mount();
      act(() => editor.setActiveLeftPanel("agent"));
      expect(editor.activeLeftPanel).toBe("agent");
      act(() => editor.collapseLeftPanel());
      expect(editor.minimalUi).toBe(true);

      request(name);
      expect(editor.minimalUi).toBe(false);
      expect(editor.activeLeftPanel).toBe("agent");
      request("toggle");
      expect(editor.activeLeftPanel).toBe("file");
      request("open");
      expect(editor.activeLeftPanel).toBe("agent");
    },
  );

  it("opens Agent from a hidden File tab without disturbing a neighboring draft", () => {
    mount();
    act(() => editor.setUiHidden(true));
    expect(editor.activeLeftPanel).toBe("file");
    expect(editor.uiHidden).toBe(true);
    const draft = document.createElement("textarea");
    draft.value = "Amber 42";
    document.body.append(draft);
    try {
      draft.focus();
      request("open");
      vi.advanceTimersToNextFrame();
      expect(editor.uiHidden).toBe(false);
      expect(editor.activeLeftPanel).toBe("agent");
      expect(document.activeElement).toBe(draft);
      expect(draft.value).toBe("Amber 42");
    } finally {
      draft.remove();
    }
  });

  it("leaves host chat in charge", () => {
    mount({ hostChat: true, minimalUiByDefault: true });
    request("toggle");
    request("open");
    expect(editor.minimalUi).toBe(true);
    expect(editor.activeLeftPanel).toBe("file");
  });
});
