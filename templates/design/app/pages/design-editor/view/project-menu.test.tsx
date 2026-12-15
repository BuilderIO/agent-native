// @vitest-environment happy-dom

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderProjectMenu } from "./project-menu";

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: () => ({ data: undefined, isError: false }),
  useActionMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: "dark", setTheme: vi.fn() }),
}));
vi.mock("@/host/host-menu-items", () => ({
  getDesignHostMenuItems: () => [],
}));

Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", {
  configurable: true,
  value: true,
});

const noop = vi.fn();
interface Handlers {
  handleUndo?: () => void;
  setTitleEditing?: () => void;
}
function menuProps(handlers: Handlers = {}) {
  return {
    design: { title: "Signup screen", data: {} },
    widgetEmbed: false,
    editorCore: {
      t: (key: string) => key,
      id: "design-one",
      viewMode: "screen",
      shortcut: (binding: string) => binding,
      selectedElement: null,
      isSignedIn: true,
      queryClient: { invalidateQueries: noop },
    },
    editorHistory: {
      canUndo: true,
      canRedo: true,
      overviewSelectedScreenIds: [],
      selectedLayerIdsState: [],
      hasPendingVisualStyleEdits: false,
      clearPendingLiveEditState: noop,
    },
    editorGenerationAndAccess: {
      canEditDesign: true,
      canShareDesign: true,
      canCommentDesign: true,
      exportZipMutation: { isPending: false },
      duplicateDesignMutation: { isPending: false, mutateAsync: noop },
    },
    editorFilesAndSaving: {
      files: [],
      setTitleDraft: noop,
      setTitleEditing: handlers.setTitleEditing ?? noop,
    },
    editorActiveScreenAndGeometry: {
      activeFile: { id: "file-one" },
      handleZoomOut: noop,
      handleZoomIn: noop,
      handleOpenMakeReal: noop,
    },
    editorLiveEditsAndPresence: { setSaveTemplateOpen: noop },
    editorClipboard: {
      handleDuplicateSelection: noop,
      handleDeleteSelection: noop,
    },
    editorLayoutAndStructure: { setHistoryOpen: noop },
    editorEditCommands: { handleDeleteOverviewSelection: noop },
    editorModes: {
      projectMenuTriggerRef: { current: null },
      suppressProjectMenuReturnFocusRef: { current: false },
      handleUndo: handlers.handleUndo ?? noop,
      handleRedo: noop,
      handleViewModeToggle: noop,
      handlePinToolToggle: noop,
      handleShowKeyboardShortcutsFromMenu: noop,
      handleShowNudgeAmountFromMenu: noop,
    },
    editorExportAndHandoff: {
      handleDownloadZip: noop,
      handleCopyCodingHandoff: noop,
      codingHandoffLoading: false,
    },
    editorSourceAndSync: {
      openImportFilePicker: noop,
      skipPendingEditNavigationBlockRef: { current: false },
    },
  } as unknown as Parameters<typeof renderProjectMenu>[0];
}

let cleanup: (() => Promise<void>) | undefined;
afterEach(async () => {
  await cleanup?.();
  cleanup = undefined;
});

async function mount(handlers?: Handlers) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <TooltipProvider>
          {renderProjectMenu(menuProps(handlers))}
        </TooltipProvider>
      </MemoryRouter>,
    );
  });
  cleanup = () => act(async () => root.unmount()).then(() => host.remove());
  return host;
}

const labels = () =>
  Array.from(document.body.querySelectorAll('[role="menuitem"]'), (item) =>
    item.textContent.trim(),
  );

async function openSubmenu(label: string) {
  const trigger = Array.from(
    document.body.querySelectorAll('[role="menuitem"]'),
  ).find((item) => item.textContent.trim() === label);
  if (!trigger) throw new Error(`Missing submenu ${label}`);
  await act(async () => {
    (trigger as HTMLElement).click();
  });
}

// oracle-change(templates/design/app/pages/design-editor/view/visual-edit-apply-toolbar.test.ts): the on-canvas Apply edits toolbar was removed, so its review-prompt test no longer applies.
// oracle-change(templates/design/app/components/design/dropdown-menu-adapter.test.tsx): the Radix-style dropdown adapter was removed when menus moved to the base-ui Menu.
describe("App menu", () => {
  it("is the mark button, with no leading icons on its items", async () => {
    const host = await mount();
    const mark = host.querySelector("[data-design-app-menu-trigger]");
    if (!mark) throw new Error("Missing app menu trigger");
    expect(mark.getAttribute("aria-label")).toBe(
      "designEditor.appMenu.menuAndBack",
    );
    await act(async () => {
      (mark as HTMLElement).click();
    });
    expect(labels()).toEqual([
      "designEditor.appMenu.backToDashboard",
      "designEditor.appMenu.file",
      "designEditor.modes.edit",
      "designEditor.view",
      "designEditor.appMenu.preferences",
      "designEditor.appMenu.help",
    ]);
    for (const item of document.body.querySelectorAll('[role="menuitem"]')) {
      if (item.getAttribute("aria-haspopup")) continue;
      expect(item.querySelector("svg")).toBeNull();
    }
  });

  it("puts rename, duplicate, history and trash under File", async () => {
    const host = await mount();
    await act(async () => {
      (
        host.querySelector("[data-design-app-menu-trigger]") as HTMLElement
      ).click();
    });
    await openSubmenu("designEditor.appMenu.file");
    expect(labels()).toEqual(
      expect.arrayContaining([
        "designEditor.appMenu.newDesign",
        "designEditor.fileMenu.rename",
        "designEditor.fileMenu.duplicate",
        "designEditor.fileMenu.versionHistory",
        "designEditor.appMenu.saveLocalCopy",
        "designEditor.saveAsTemplate",
        "designEditor.fileMenu.import",
        "designEditor.export",
        "designEditor.appMenu.moveToTrash",
      ]),
    );
    expect(
      Array.from(document.body.querySelectorAll('[role="menuitem"]'))
        .find(
          (item) =>
            item.textContent.trim() === "designEditor.appMenu.moveToTrash",
        )
        ?.getAttribute("data-color"),
    ).toBe("danger");
  });

  // oracle-change(templates/design/app/pages/design-editor/view/project-menu.test.tsx): Make an app and Publish app are not offered yet, so both items are disabled with a Coming soon chip.
  it("shows Make an app and Publish app as disabled with a Coming soon chip", async () => {
    const host = await mount();
    await act(async () => {
      (
        host.querySelector("[data-design-app-menu-trigger]") as HTMLElement
      ).click();
    });
    await openSubmenu("designEditor.appMenu.file");
    const items = Array.from(
      document.body.querySelectorAll('[role="menuitem"]'),
    );
    for (const label of [
      "designEditor.appMenu.makeAnApp",
      "designEditor.appMenu.publishApp",
    ]) {
      const item = items.find((candidate) =>
        candidate.textContent.includes(label),
      );
      expect(item?.hasAttribute("data-disabled")).toBe(true);
      expect(item?.textContent).toContain("designEditor.appMenu.comingSoon");
    }
  });

  it("runs Undo from Edit and lists Theme with the current one checked", async () => {
    const handleUndo = vi.fn();
    const host = await mount({ handleUndo });
    await act(async () => {
      (
        host.querySelector("[data-design-app-menu-trigger]") as HTMLElement
      ).click();
    });
    await openSubmenu("designEditor.modes.edit");
    const undo = Array.from(
      document.body.querySelectorAll('[role="menuitem"]'),
    ).find((item) => item.textContent.includes("designEditor.undo"));
    if (!undo) throw new Error("Missing Undo");
    await act(async () => {
      (undo as HTMLElement).click();
    });
    expect(handleUndo).toHaveBeenCalledTimes(1);

    await act(async () => {
      (
        host.querySelector("[data-design-app-menu-trigger]") as HTMLElement
      ).click();
    });
    await openSubmenu("designEditor.appMenu.preferences");
    await openSubmenu("designEditor.appMenu.theme");
    const checked = Array.from(
      document.body.querySelectorAll('[role="menuitemradio"]'),
    ).filter((item) => item.getAttribute("aria-checked") === "true");
    expect(checked.map((item) => item.textContent.trim())).toEqual([
      "designEditor.appMenu.themeDark",
    ]);
  });
});
