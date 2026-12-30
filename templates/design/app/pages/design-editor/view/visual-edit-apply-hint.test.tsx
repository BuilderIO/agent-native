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

function editors(overrides: {
  showClear?: boolean;
  shellMode?: boolean;
  applyingViaHost?: boolean;
  handoffBusy?: boolean;
}) {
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
        applyingViaHost: overrides.applyingViaHost ?? false,
        applyHintDismissed: false,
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
        pendingAgentHandoffBusy: overrides.handoffBusy ?? false,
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

  it("offers Clear edits as a ghost button only when there is something local to clear", async () => {
    const without = await mount(editors({}).props);
    expect(without.textContent).not.toContain(
      "designEditor.pendingVisualStyles.clearEdits",
    );
    const { props, clear } = editors({ showClear: true });
    const host = await mount(props);
    const button = Array.from(host.querySelectorAll("button")).find(
      (candidate) =>
        candidate.textContent === "designEditor.pendingVisualStyles.clearEdits",
    );
    await act(async () => button?.click());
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

  it.each([
    ["applying via the host", { applyingViaHost: true }],
    ["a handoff awaiting delivery", { handoffBusy: true }],
  ])(
    "shows Apply as loading and disables Discard while %s",
    async (_name, state) => {
      const { props, apply, clear } = editors({ showClear: true, ...state });
      const host = await mount(props);
      const buttons = Array.from(host.querySelectorAll("button"));
      const applyButton = buttons.find(
        (button) =>
          button.textContent ===
          "designEditor.pendingVisualStyles.applyDesignUpdates",
      );
      const discard = buttons.find(
        (button) =>
          button.textContent === "designEditor.pendingVisualStyles.clearEdits",
      );
      expect(applyButton?.getAttribute("aria-busy")).toBe("true");
      expect(applyButton?.disabled).toBe(true);
      expect(discard?.disabled).toBe(true);
      await act(async () => {
        applyButton?.click();
        discard?.click();
      });
      expect(apply).not.toHaveBeenCalled();
      expect(clear).not.toHaveBeenCalled();
    },
  );

  it("is hidden once the submitted batch's turn has completed", () => {
    const dismissed = editors({}).props as unknown as {
      editorHistory: { applyHintDismissed: boolean };
    };
    dismissed.editorHistory.applyHintDismissed = true;
    expect(shouldShowVisualEditApplyHint(dismissed as never)).toBe(false);
  });
});
