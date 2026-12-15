// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { messagesByLocale } from "@/i18n-data";
import type {
  DesktopContentFilesApi,
  DesktopContentFilesFolder,
} from "@/lib/desktop-content-files";

import {
  WorkingCopyFilesTree,
  WorkingCopySwitcher,
} from "./WorkingCopySidebar";

const MAIN: DesktopContentFilesFolder = {
  id: "main-folder",
  name: "agent-native",
  kind: "persistent",
  repository: { localId: "repo-1", branch: "main" },
};
const FIX_ID = "working-copy-1";
const FIX: DesktopContentFilesFolder = {
  id: FIX_ID,
  name: "Fix Content sync",
  kind: "temporary",
  repository: { localId: "repo-1", branch: "codex/content-local-sync" },
  createdAt: new Date().toISOString(),
};
const EXPLORE: DesktopContentFilesFolder = {
  id: "working-copy-2",
  name: "Explore editor fidelity",
  kind: "temporary",
  repository: { localId: "repo-1", commit: "65dfa6219fe2", detached: true },
  createdAt: new Date(Date.now() - 18 * 60_000).toISOString(),
};

async function render(node: ReactNode) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  onTestFinished(() => {
    act(() => root.unmount());
    container.remove();
  });
  await act(async () => {
    root.render(
      <AgentNativeI18nProvider
        initialLocale="en-US"
        persistPreference={false}
        catalog={{
          sourceLocale: "en-US",
          messages: messagesByLocale["en-US"],
        }}
      >
        <MemoryRouter>{node}</MemoryRouter>
      </AgentNativeI18nProvider>,
    );
  });
  return container;
}

afterEach(() => {
  delete (window as { agentNativeDesktop?: unknown }).agentNativeDesktop;
});

describe("working-copy sidebar", () => {
  it("lists each working copy with its Git branch or commit and when it was added", async () => {
    const onSelect = vi.fn();
    const container = await render(
      <WorkingCopySwitcher
        main={MAIN}
        workingCopies={[FIX, EXPLORE]}
        selected={undefined}
        onSelect={onSelect}
      />,
    );
    const trigger = container.querySelector<HTMLButtonElement>(
      "[data-working-copy-switcher]",
    );
    expect(trigger?.textContent).toContain("Main folder");

    await act(async () => {
      trigger?.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          pointerType: "mouse",
        }),
      );
      await Promise.resolve();
    });

    const menu = document.querySelector<HTMLElement>("[role=menu]");
    expect(
      [...(menu?.querySelectorAll("[role=menuitem]") ?? [])].map(
        (item) => item.textContent,
      ),
    ).toEqual([
      "Main folder",
      "Fix Content synccodex/content-local-sync·Added now",
      "Explore editor fidelity65dfa621·Added 18m ago",
    ]);
    expect(menu?.textContent).toContain("Local working copies");
    expect(trigger?.hasAttribute("data-an-block")).toBe(true);
    expect(menu?.hasAttribute("data-an-block")).toBe(true);
    for (const id of [FIX.id, EXPLORE.id]) {
      const option = menu?.querySelector(`[data-working-copy-option="${id}"]`);
      expect(
        option?.querySelector("[data-working-copy-git-icon]"),
      ).toBeTruthy();
    }
    expect(
      [...(menu?.querySelectorAll(".font-mono") ?? [])].map(
        (revision) => revision.textContent,
      ),
    ).toEqual(["codex/content-local-sync", "65dfa621"]);

    await act(async () => {
      menu
        ?.querySelector<HTMLElement>(`[data-working-copy-option="${FIX.id}"]`)
        ?.click();
    });
    expect(onSelect).toHaveBeenCalledWith(FIX);
  });

  it("draws only the selected working copy's files", async () => {
    const readFiles = vi.fn(async (request?: { folderId?: string }) =>
      request?.folderId === FIX.id
        ? {
            ok: true as const,
            folder: FIX,
            sources: {
              "drafts/roundtrip.md": "---\ntitle: Roundtrip\n---\nCopy\n",
              "only-in-copy.md": "Copy\n",
            },
            revisions: {},
          }
        : {
            ok: true as const,
            folder: MAIN,
            sources: { "only-in-main.md": "Main\n" },
            revisions: {},
          },
    );
    (
      window as { agentNativeDesktop?: { contentFiles: unknown } }
    ).agentNativeDesktop = {
      contentFiles: {
        getFolder: vi.fn(async () => ({
          ok: true,
          folder: MAIN,
          folders: [MAIN, FIX],
        })),
        readFiles,
        subscribeChanges: vi.fn(async () => ({ ok: true, folder: FIX })),
        onChange: vi.fn(() => () => {}),
      } as unknown as DesktopContentFilesApi,
    };

    const container = await render(
      <WorkingCopyFilesTree
        folderId={FIX_ID}
        activePath="drafts/roundtrip.md"
        navigationLabel="Fix Content sync Files"
      />,
    );
    await act(() =>
      vi.waitFor(() =>
        expect(
          container.querySelector("[data-working-copy-files]")?.textContent,
        ).toBe("draftsRoundtripOnly In Copy"),
      ),
    );

    const tree = container.querySelector("[data-working-copy-files]");
    expect(tree?.textContent).toBe("draftsRoundtripOnly In Copy");
    const links = [...(tree?.querySelectorAll("a") ?? [])];
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/working-copy",
      "/working-copy",
    ]);
    expect(tree?.querySelector('[aria-current="page"]')?.textContent).toBe(
      "Roundtrip",
    );
    expect(readFiles).toHaveBeenCalledWith({ folderId: FIX.id });
    expect(readFiles).not.toHaveBeenCalledWith({ folderId: MAIN.id });

    const { useWorkingCopies } = await import("@/lib/working-copies");
    let selection: ReturnType<typeof useWorkingCopies> | undefined;
    function Selection() {
      selection = useWorkingCopies();
      return null;
    }
    await render(<Selection />);
    const onlyInCopy = links.find(
      (link) => link.textContent === "Only In Copy",
    );
    expect(onlyInCopy).toBeDefined();
    await act(async () =>
      onlyInCopy?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      ),
    );
    expect(selection).toMatchObject({
      selectedId: FIX_ID,
      activePath: "only-in-copy.md",
    });
    expect(tree?.hasAttribute("data-an-block")).toBe(true);
  });

  it("opens a page in place on a modified or middle click, since Desktop sends new windows to the system browser", async () => {
    (
      window as { agentNativeDesktop?: { contentFiles: unknown } }
    ).agentNativeDesktop = {
      contentFiles: {
        getFolder: vi.fn(async () => ({
          ok: true,
          folder: MAIN,
          folders: [MAIN, FIX],
        })),
        readFiles: vi.fn(async () => ({
          ok: true as const,
          folder: FIX,
          sources: {
            "drafts/roundtrip.md": "---\ntitle: Roundtrip\n---\nCopy\n",
          },
          revisions: {},
        })),
        subscribeChanges: vi.fn(async () => ({ ok: true, folder: FIX })),
        onChange: vi.fn(() => () => {}),
      } as unknown as DesktopContentFilesApi,
    };
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    onTestFinished(() => open.mockRestore());
    const { openWorkingCopyPage, useWorkingCopies } =
      await import("@/lib/working-copies");
    openWorkingCopyPage(FIX_ID, null);
    let selection: ReturnType<typeof useWorkingCopies> | undefined;
    let pathname = "";
    function Selection() {
      selection = useWorkingCopies();
      pathname = useLocation().pathname;
      return null;
    }
    const container = await render(
      <>
        <Selection />
        <WorkingCopyFilesTree
          folderId={FIX_ID}
          activePath={null}
          navigationLabel="Fix Content sync Files"
        />
      </>,
    );
    const roundtrip = () =>
      [
        ...container.querySelectorAll<HTMLAnchorElement>(
          "[data-working-copy-files] a",
        ),
      ].find((link) => link.textContent === "Roundtrip");
    const drafts = () =>
      container.querySelector<HTMLButtonElement>(
        "[data-working-copy-files] button[aria-expanded=false]",
      );
    await act(() => vi.waitFor(() => expect(drafts()).not.toBeNull()));
    await act(async () => drafts()?.click());
    expect(roundtrip()).toBeDefined();

    const modified = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      button: 0,
      ctrlKey: true,
    });
    await act(async () => roundtrip()?.dispatchEvent(modified));
    expect(modified.defaultPrevented).toBe(true);
    expect(pathname).toBe("/working-copy");
    expect(selection).toMatchObject({
      selectedId: FIX_ID,
      activePath: "drafts/roundtrip.md",
    });

    const { openWorkingCopyPage: reopen } =
      await import("@/lib/working-copies");
    act(() => reopen(FIX_ID, null));
    const middle = new MouseEvent("auxclick", {
      bubbles: true,
      cancelable: true,
      button: 1,
    });
    await act(async () => roundtrip()?.dispatchEvent(middle));
    expect(middle.defaultPrevented).toBe(true);
    expect(selection).toMatchObject({
      selectedId: FIX_ID,
      activePath: "drafts/roundtrip.md",
    });
    expect(open).not.toHaveBeenCalled();
  });
});
