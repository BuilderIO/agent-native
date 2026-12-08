// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignLibraryPage } from "./DesignLibraryPage";

const mocks = vi.hoisted(() => ({
  designs: [] as Array<{ id: string; title: string }>,
  params: [] as unknown[],
  archive: vi.fn(),
  restore: vi.fn(),
  navigate: vi.fn(),
  rememberRouteChunkRecoveryNavigation: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
  useLocale: () => ({ locale: "en-US" }),
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (_name: string, params: unknown) => {
    mocks.params.push(params);
    return {
      data: { designs: mocks.designs, totalPages: 1 },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    };
  },
  useActionMutation: () => ({ mutate: vi.fn() }),
}));
vi.mock("@agent-native/toolkit/app-shell", () => ({
  useSetPageTitle: () => undefined,
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    setQueryData: vi.fn(),
    invalidateQueries: vi.fn(),
  }),
}));
vi.mock("@/hooks/use-design-archive", () => ({
  useDesignArchive: () => ({ archive: mocks.archive, restore: mocks.restore }),
}));
vi.mock("@/components/design/DesignThumbnail", () => ({
  DesignThumbnail: () => <div />,
}));
vi.mock("react-router", () => ({
  useNavigate: () => mocks.navigate,
}));
vi.mock("@/lib/design-open-prefetch", () => ({
  warmDesignOpen: vi.fn(),
  navigateToDesignEditor: (
    navigate: (path: string, options?: unknown) => unknown,
    path: string,
    options?: unknown,
  ) => {
    mocks.rememberRouteChunkRecoveryNavigation(path);
    if (options) void navigate(path, options);
    else void navigate(path);
  },
}));

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.designs = [{ id: "d-1", title: "Landing" }];
  mocks.params = [];
  mocks.archive.mockClear();
  mocks.restore.mockClear();
  mocks.navigate.mockClear();
  mocks.rememberRouteChunkRecoveryNavigation.mockClear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const render = (archived: boolean) =>
  act(async () => root.render(<DesignLibraryPage archived={archived} />));

const card = () => {
  const el = host.querySelector<HTMLElement>('[role="option"]');
  if (!el) throw new Error("no design card rendered");
  return el;
};

async function openMenu() {
  await act(async () => {
    card().dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        clientX: 10,
        clientY: 10,
      }),
    );
  });
  return [...document.body.querySelectorAll('[role="menuitem"]')];
}

describe("DesignLibraryPage", () => {
  it("lists live designs on Files with Archive and Delete in the context menu", async () => {
    await render(false);
    expect(mocks.params[0]).toMatchObject({ archived: false });
    const items = await openMenu();
    expect(items.map((item) => item.textContent)).toEqual([
      "home.open↩",
      "home.copyLinkCtrl+C",
      "home.archiveDesign",
      "home.delete…⌦",
    ]);
    await act(async () => (items[2] as HTMLElement).click());
    expect(mocks.archive).toHaveBeenCalledWith("d-1");
  });

  it("lists archived designs with Restore and Delete", async () => {
    await render(true);
    expect(mocks.params[0]).toMatchObject({ archived: true });
    const items = await openMenu();
    expect(items.map((item) => item.textContent)).toEqual([
      "home.open↩",
      "home.copyLinkCtrl+C",
      "home.restoreDesign",
      "home.delete…⌦",
    ]);
    await act(async () => (items[2] as HTMLElement).click());
    expect(mocks.restore).toHaveBeenCalledWith("d-1");
  });

  it("asks before deleting selected files and leaves them intact on cancel", async () => {
    mocks.designs.push({ id: "d-2", title: "Details" });
    await render(false);
    const press = async (key: string, ctrlKey = false) => {
      await act(async () => {
        card().dispatchEvent(
          new KeyboardEvent("keydown", {
            key,
            ctrlKey,
            bubbles: true,
            cancelable: true,
          }),
        );
      });
    };
    await press("a", true);
    expect(host.querySelectorAll('[aria-selected="true"]')).toHaveLength(2);
    vi.useFakeTimers();
    try {
      await press("Delete");
      await act(async () => {
        vi.advanceTimersByTime(0);
      });
    } finally {
      vi.useRealTimers();
    }
    const dialog = document.querySelector('[role="alertdialog"]');
    expect(dialog?.textContent).toContain("home.deleteDesignsTitle");
    await act(async () => {
      const cancel = Array.from(dialog?.querySelectorAll("button") ?? []).find(
        (el) => el.textContent === "home.cancel",
      );
      if (!cancel) throw new Error("Missing cancel button");
      cancel.click();
    });
    expect(host.querySelectorAll('[role="option"]')).toHaveLength(2);
    expect(mocks.archive).not.toHaveBeenCalled();
  });

  it("selects on click, opens on double click and Enter", async () => {
    await render(false);
    await act(async () => card().click());
    expect(card().getAttribute("aria-selected")).toBe("true");
    expect(mocks.navigate).not.toHaveBeenCalled();
    await act(async () => {
      card().dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    });
    expect(mocks.rememberRouteChunkRecoveryNavigation).toHaveBeenCalledWith(
      "/design/d-1",
    );
    expect(mocks.navigate).toHaveBeenCalledWith("/design/d-1");
    expect(
      mocks.rememberRouteChunkRecoveryNavigation.mock.invocationCallOrder[0],
    ).toBeLessThan(mocks.navigate.mock.invocationCallOrder[0]);
    mocks.navigate.mockClear();
    mocks.rememberRouteChunkRecoveryNavigation.mockClear();
    await act(async () => {
      card().dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    expect(mocks.rememberRouteChunkRecoveryNavigation).toHaveBeenCalledWith(
      "/design/d-1",
    );
    expect(mocks.navigate).toHaveBeenCalledWith("/design/d-1");
  });

  it("shows the edit time with no checkbox or actions button", async () => {
    mocks.designs = [
      { id: "d-1", title: "Landing", updatedAt: new Date().toISOString() },
    ] as never;
    await render(false);
    expect(host.textContent).toContain("home.edited");
    expect(
      host.querySelector(
        '[role="option"] [role="checkbox"], [role="option"] button',
      ),
    ).toBeNull();
  });

  it("shows each page's own empty state", async () => {
    mocks.designs = [];
    await render(false);
    expect(host.textContent).toContain("home.filesEmpty");
    await render(true);
    expect(host.textContent).toContain("home.archiveEmpty");
  });
});
