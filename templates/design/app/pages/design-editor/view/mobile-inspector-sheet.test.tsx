// @vitest-environment happy-dom
// oracle-change: Motion timeline removed from Design; its specs and assertions are deleted with the feature

import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import type { EditorContentAndComponents } from "../domains/use-editor-content-and-components";
import type { EditorCore } from "../domains/use-editor-core";
import type { EditorHistory } from "../domains/use-editor-history";
import type { EditorLiveEditsAndPresence } from "../domains/use-editor-live-edits-and-presence";
import { renderMobileInspectorSheet } from "./mobile-inspector-sheet";

vi.mock("@/components/design/EditPanel", () => ({
  EditPanel: () => <div data-slot="edit-panel" />,
}));

type SheetArgs = Parameters<typeof renderMobileInspectorSheet>[0];

function sheetArgs({
  minimalUi,
  isMobileViewport = true,
}: {
  minimalUi: boolean;
  isMobileViewport?: boolean;
}): SheetArgs {
  return {
    editorCore: {
      t: (key: string) => key,
      mode: "edit",
      hostOwnsChrome: false,
    } as unknown as EditorCore,
    editorHistory: {
      minimalUi,
      isMobileViewport,
    } as unknown as EditorHistory,
    editorLiveEditsAndPresence: {
      initialGenerationChromeLimited: false,
    } as unknown as EditorLiveEditsAndPresence,
    editorContentAndComponents: {
      uiHidden: false,
    } as unknown as EditorContentAndComponents,
    editPanelProps: {} as SheetArgs["editPanelProps"],
  };
}

async function mount(args: SheetArgs) {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const render = (next: SheetArgs) =>
    act(async () => root.render(<>{renderMobileInspectorSheet(next)}</>));
  await render(args);
  return {
    render,
    unmount: () => act(async () => root.unmount()).then(() => host.remove()),
  };
}

describe("mobile inspector sheet", () => {
  it("never slides over a narrow minimal-UI canvas: the floating inspector panel carries the selection", async () => {
    const { unmount } = await mount(sheetArgs({ minimalUi: true }));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.querySelector('[data-slot="edit-panel"]')).toBeNull();
    await unmount();
  });

  it("opens from the docked mobile layout and dismisses on desktop", async () => {
    const { render, unmount } = await mount(sheetArgs({ minimalUi: false }));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    const trigger = document.querySelector(
      'button[aria-label="editPanel.properties"]',
    );
    expect(trigger).not.toBeNull();
    await act(async () => {
      trigger?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    expect(dialog?.className).toContain("w-[min(92vw,360px)]");
    await render(sheetArgs({ minimalUi: false, isMobileViewport: false }));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await unmount();
  });
});
