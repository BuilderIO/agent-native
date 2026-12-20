// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

import { BulkActionToolbar } from "./bulk-action-toolbar";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/components/ui/dropdown-menu", () => {
  const Passthrough = ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  );
  return {
    DropdownMenu: Passthrough,
    DropdownMenuContent: Passthrough,
    DropdownMenuItem: ({
      children,
      disabled,
      onSelect,
    }: {
      children?: React.ReactNode;
      disabled?: boolean;
      onSelect?: () => void;
    }) => (
      <button
        type="button"
        role="menuitem"
        disabled={disabled}
        onClick={() => onSelect?.()}
      >
        {children}
      </button>
    ),
    DropdownMenuLabel: Passthrough,
    DropdownMenuSeparator: () => null,
    DropdownMenuSub: Passthrough,
    DropdownMenuSubContent: Passthrough,
    DropdownMenuSubTrigger: Passthrough,
    DropdownMenuTrigger: Passthrough,
  };
});

vi.mock("./add-to-space-menu", () => ({ AddToSpaceMenu: () => null }));
vi.mock("./folder-move-items", () => ({ FolderMoveItems: () => null }));

function renderToolbar(props: Parameters<typeof BulkActionToolbar>[0]) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<BulkActionToolbar {...props} />));
  return container;
}

function visibilityItems(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
  ).filter((item) => item.textContent?.includes("shareUi.visibility."));
}

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

it("offers each visibility and reports the one chosen", () => {
  const onSetVisibility = vi.fn();
  const container = renderToolbar({ count: 3, onSetVisibility });

  const items = visibilityItems(container);
  expect(items.map((item) => item.textContent)).toEqual([
    "shareUi.visibility.private.labelshareUi.visibility.private.description",
    "shareUi.visibility.org.labelshareUi.visibility.org.description",
    "shareUi.visibility.public.labelshareUi.visibility.public.description",
  ]);

  vi.useFakeTimers();
  act(() => items[0]?.click());
  vi.runAllTimers();
  expect(onSetVisibility).toHaveBeenCalledExactlyOnceWith("private");
});

it("disables the visibility choices while a batch is running", () => {
  const container = renderToolbar({
    count: 3,
    onSetVisibility: vi.fn(),
    isPending: true,
  });

  expect(visibilityItems(container).every((item) => item.disabled)).toBe(true);
});

it("leaves visibility out when the view cannot change it", () => {
  const container = renderToolbar({ count: 3 });

  expect(visibilityItems(container)).toEqual([]);
});
