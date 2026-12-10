// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

describe("measureDatabaseLabel", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
  });

  async function measureWithPage(readyState: DocumentReadyState) {
    const measureText = vi.fn((text: string) => ({ width: text.length * 6 }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      font: "",
      measureText,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(document, "readyState", "get").mockReturnValue(readyState);
    const computedStyle = vi.spyOn(window, "getComputedStyle");
    const { measureDatabaseLabel } = await import("./table-column-widths");
    const widths = ["Name", "Status", "Priority"].map(measureDatabaseLabel);
    return { computedStyle, widths };
  }

  it("reads the page font once after the page has loaded", async () => {
    const { computedStyle, widths } = await measureWithPage("complete");
    expect(widths).toEqual([24, 36, 48]);
    expect(computedStyle).toHaveBeenCalledTimes(1);
  });

  it("keeps reading it while the page's styles may still be arriving", async () => {
    const { computedStyle } = await measureWithPage("interactive");
    expect(computedStyle).toHaveBeenCalledTimes(3);
  });
});
