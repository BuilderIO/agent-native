import { vi } from "vitest";

export const TREE_VIEWPORT_HEIGHT_PX = 400;

export function mockTreeLayout(viewportHeight = TREE_VIEWPORT_HEIGHT_PX): void {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(
    viewportHeight,
  );
}

export function treeitem(host: HTMLElement, id: string): HTMLElement {
  const row = host.querySelector<HTMLElement>(
    `[role="treeitem"][data-layer-node-id="${id}"]`,
  );
  if (!row) throw new Error(`no row for layer ${id}`);
  return row;
}

export function treeitemOrNull(
  host: HTMLElement,
  id: string,
): HTMLElement | null {
  return host.querySelector<HTMLElement>(
    `[role="treeitem"][data-layer-node-id="${id}"]`,
  );
}

export async function openCollapseAllItem(
  host: HTMLElement,
): Promise<HTMLElement | null> {
  const { act } = await import("react");
  const trigger = host.querySelector<HTMLElement>(
    '[data-layers-panel-action="filter"]',
  );
  await act(async () => {
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) {
      trigger?.dispatchEvent(
        new MouseEvent(type, { bubbles: true, button: 0 }),
      );
    }
    trigger?.click();
  });
  return (
    Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((item) => item.textContent === "layersPanel.collapseAll") ?? null
  );
}
