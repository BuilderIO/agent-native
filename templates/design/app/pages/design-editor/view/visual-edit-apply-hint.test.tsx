// @vitest-environment happy-dom

import { act, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  shouldShowVisualEditApplyHint,
  VisualEditApplyHint,
} from "./visual-edit-apply-hint";

const roots: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const unmount of roots.splice(0).reverse()) await unmount();
});

function editors(overrides: { showClear?: boolean; shellMode?: boolean }) {
  const apply = vi.fn();
  const copy = vi.fn();
  const clear = vi.fn();
  return {
    apply,
    copy,
    clear,
    props: {
      editorCore: {
        isVisualEditSurface: false,
        hostEmbeddedEditor: false,
        pendingStructureVerificationStatus: "idle",
        shellMode: overrides.shellMode ?? false,
        pendingVisualEditRecoveryVisible: false,
        t: (key: string) => key,
      },
      editorHistory: {
        applyingViaHost: false,
        pendingVisualStyleEdits: overrides.showClear ? [{}] : [],
        pendingLiveNonStyleEdits: [],
      },
      editorFilesAndSaving: {
        remoteVisualEditPending: false,
        remoteVisualEditSuggestion: null,
        visualEditPendingQuery: { data: undefined },
        pendingTweakChanges: [],
      },
      editorModes: { handleClearPendingVisualEdits: clear },
      editorExportAndHandoff: {
        pendingAgentHandoffBusy: false,
        showPendingVisualStyleApply: true,
        handleApplyPendingVisualStylesWithAgent: apply,
        handleCopyPendingVisualStylePrompt: copy,
      },
      canApplyPendingVisualEditsWithAgent: true,
    } as unknown as ComponentProps<typeof VisualEditApplyHint>,
  };
}

async function mount(props: ComponentProps<typeof VisualEditApplyHint>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(<VisualEditApplyHint {...props} />));
  roots.push(async () => {
    await act(async () => root.unmount());
    host.remove();
  });
  return host;
}

describe("VisualEditApplyHint", () => {
  it("is the tool-hint status bar, with Apply as its one primary action", async () => {
    const { props, apply } = editors({});
    const host = await mount(props);
    const bar = host.querySelector(
      "[data-design-pending-visual-style-toolbar]",
    );
    expect(bar?.getAttribute("role")).toBe("status");
    const apply_ = Array.from(host.querySelectorAll("button")).find(
      (button) =>
        button.textContent ===
        "designEditor.pendingVisualStyles.applyDesignUpdates",
    );
    await act(async () => apply_?.click());
    expect(apply).toHaveBeenCalledOnce();
  });

  it("keeps Clear edits and the prompt copies in the chevron menu, not in the bar", async () => {
    const { props, clear } = editors({ showClear: true });
    const host = await mount(props);
    expect(host.textContent).not.toContain(
      "designEditor.pendingVisualStyles.clearEdits",
    );
    const chevron = host.querySelector<HTMLElement>(
      '[aria-label="designEditor.tools.options"]',
    );
    await act(async () => chevron?.click());
    const item = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find(
      (candidate) =>
        candidate.textContent === "designEditor.pendingVisualStyles.clearEdits",
    );
    await act(async () => item?.click());
    expect(clear).toHaveBeenCalledOnce();
  });

  it("is shown for a pending style batch and hidden with nothing pending", () => {
    const shown = editors({}).props as never;
    expect(shouldShowVisualEditApplyHint(shown)).toBe(true);
    const hidden = editors({}).props as unknown as {
      editorExportAndHandoff: { showPendingVisualStyleApply: boolean };
    };
    hidden.editorExportAndHandoff.showPendingVisualStyleApply = false;
    expect(shouldShowVisualEditApplyHint(hidden as never)).toBe(false);
  });
});
