// @vitest-environment happy-dom
import { act, type Ref } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { useTableRowEngagement } from "./row-engagement";

type Watcher = {
  observer: IntersectionObserver;
  callback: IntersectionObserverCallback;
  root: Element | Document | null;
  targets: Set<Element>;
};

const watchers: Watcher[] = [];

beforeAll(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      private readonly watcher: Watcher;
      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        this.watcher = {
          observer: this as unknown as IntersectionObserver,
          callback,
          root: options?.root ?? null,
          targets: new Set(),
        };
        watchers.push(this.watcher);
      }
      observe(target: Element) {
        this.watcher.targets.add(target);
      }
      unobserve(target: Element) {
        this.watcher.targets.delete(target);
      }
      disconnect() {
        this.watcher.targets.clear();
      }
      takeRecords() {
        return [];
      }
    },
  );
});

function Row({ onEdit }: { onEdit: () => void }) {
  const {
    engaged,
    rowProps: { ref, ...handlers },
  } = useTableRowEngagement();
  return (
    <div {...handlers} ref={ref as Ref<HTMLDivElement>} data-row="">
      <a href="#page">Page</a>
      {engaged ? (
        <button type="button" onClick={onEdit}>
          Edit
        </button>
      ) : (
        <button type="button" data-database-light-control="">
          Edit
        </button>
      )}
    </div>
  );
}

let root: Root | undefined;
let host: HTMLElement | undefined;

afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
});

async function renderRow(container?: HTMLElement) {
  const onEdit = vi.fn();
  host = document.createElement("div");
  (container ?? document.body).append(host);
  root = createRoot(host);
  await act(async () => root?.render(<Row onEdit={onEdit} />));
  const row = host.querySelector<HTMLElement>("[data-row]");
  if (!row) throw new Error("The row didn't render.");
  const edit = () => {
    const button = [...row.querySelectorAll("button")].find(
      (candidate) => candidate.textContent === "Edit",
    );
    if (!button) throw new Error("The row has no Edit button.");
    return button;
  };
  return { row, edit, onEdit };
}

const isLight = (button: HTMLElement) =>
  button.hasAttribute("data-database-light-control");

describe("table row engagement", () => {
  it("draws light parts until a click, then replays the click on the full control and focuses it", async () => {
    const { edit, onEdit } = await renderRow();
    expect(isLight(edit())).toBe(true);

    await act(async () => edit().click());

    expect(isLight(edit())).toBe(false);
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(edit());
  });

  it("keeps the pressed light button in place until its click", async () => {
    const { edit, onEdit } = await renderRow();
    const pressed = edit();

    await act(async () => {
      pressed.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      pressed.focus();
    });
    expect(edit()).toBe(pressed);
    expect(isLight(pressed)).toBe(true);

    await act(async () => {
      pressed.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      pressed.click();
    });

    expect(isLight(edit())).toBe(false);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("moves keyboard focus from a light control to the matching full one", async () => {
    const { edit, onEdit } = await renderRow();

    await act(async () => edit().focus());

    expect(isLight(edit())).toBe(false);
    expect(document.activeElement).toBe(edit());
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("switches to the full parts when the row nears view", async () => {
    const { row, edit } = await renderRow();
    const watcher = watchers.find((candidate) => candidate.targets.has(row));
    if (!watcher) throw new Error("Nothing watches the row.");

    await act(async () =>
      watcher.callback(
        [
          {
            target: row,
            isIntersecting: true,
          } as unknown as IntersectionObserverEntry,
        ],
        watcher.observer,
      ),
    );

    expect(isLight(edit())).toBe(false);
    expect(watcher.targets.has(row)).toBe(false);
  });

  it("watches the table's scroll container only when it scrolls vertically", async () => {
    const scroller = document.createElement("div");
    scroller.setAttribute("data-data-grid-scroll-container", "");
    document.body.append(scroller);
    try {
      Object.defineProperty(scroller, "clientHeight", { value: 600 });
      Object.defineProperty(scroller, "scrollHeight", {
        value: 600,
        configurable: true,
      });
      const grown = await renderRow(scroller);
      expect(
        watchers.find((candidate) => candidate.targets.has(grown.row))?.root,
      ).toBeNull();
      await act(async () => root?.unmount());
      host?.remove();

      Object.defineProperty(scroller, "scrollHeight", { value: 4000 });
      const capped = await renderRow(scroller);
      expect(
        watchers.find((candidate) => candidate.targets.has(capped.row))?.root,
      ).toBe(scroller);
    } finally {
      scroller.remove();
    }
  });
});
