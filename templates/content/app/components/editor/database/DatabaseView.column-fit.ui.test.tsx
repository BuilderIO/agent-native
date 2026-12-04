// @vitest-environment happy-dom

import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { byLabel, renderUi } from "@/test-utils/render-ui";

import { ColumnResizeHandle } from "./DatabaseView";
import { databaseColumnContentWidths } from "./table-column-widths";

afterEach(() => {
  vi.restoreAllMocks();
});

async function clickWithPressCount(element: Element, detail: number) {
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true, detail }),
    );
  });
}

describe("column fit handle", () => {
  function renderHandle() {
    const onFit = vi.fn();
    renderUi(
      <ColumnResizeHandle
        label="Resize Priority"
        onPointerDown={() => {}}
        onFit={onFit}
      />,
    );
    return { onFit, handle: byLabel("Resize Priority") };
  }

  it("fits the column on a double-click, not on the clicks before it", async () => {
    const { onFit, handle } = renderHandle();

    await clickWithPressCount(handle, 1);
    await clickWithPressCount(handle, 2);
    expect(onFit).not.toHaveBeenCalled();

    await act(async () => {
      handle.dispatchEvent(
        new MouseEvent("dblclick", { bubbles: true, cancelable: true }),
      );
    });
    expect(onFit).toHaveBeenCalledTimes(1);
  });

  it("fits the column when the focused handle is pressed from the keyboard", async () => {
    const { onFit, handle } = renderHandle();

    await clickWithPressCount(handle, 0);
    expect(onFit).toHaveBeenCalledTimes(1);
  });
});

describe("column content widths", () => {
  it("measures each loaded cell on one line and leaves the cells as they were", () => {
    const { container } = renderUi(
      <div>
        <div data-database-row-id="a">
          <div data-table-column="next">
            <span className="whitespace-normal">Write the brief</span>
          </div>
        </div>
        <div data-database-row-id="b">
          <div data-table-column="next">
            <span>Ship it</span>
          </div>
        </div>
        <div data-table-column="next">Header</div>
      </div>,
    );
    const singleLine: string[] = [];
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        const nowrap = Array.from(
          this.querySelectorAll<HTMLElement>("*"),
        ).every((element) => element.style.whiteSpace === "nowrap");
        if (this.style.width === "max-content" && nowrap) {
          singleLine.push(this.textContent);
        }
        return { width: this.textContent.length * 7 } as DOMRect;
      },
    );
    const before = container.innerHTML;

    expect(databaseColumnContentWidths(container, "next")).toEqual([
      "Write the brief".length * 7 + 1,
      "Ship it".length * 7 + 1,
    ]);
    expect(singleLine).toEqual(["Write the brief", "Ship it"]);
    expect(container.innerHTML).toBe(before);
  });
});
