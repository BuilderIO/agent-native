// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";

import { PanelSection } from "./panel-primitives";

async function mount(node: React.ReactNode): Promise<HTMLElement> {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(node));
  return container;
}

describe("PanelSection", () => {
  it("offers no disclosure control when there is nothing to disclose", async () => {
    const container = await mount(
      <PanelSection title="Stroke" actions={<button type="button">Add</button>}>
        {null}
      </PanelSection>,
    );
    expect(container.textContent).toContain("Stroke");
    expect(container.querySelector("[aria-expanded]")).toBeNull();
    expect(container.textContent).toContain("Add");
  });

  it("keeps populated section headings static", async () => {
    const container = await mount(
      <PanelSection title="Fill">
        <div>FFFFFF</div>
      </PanelSection>,
    );
    expect(container.textContent).toContain("Fill");
    expect(container.textContent).toContain("FFFFFF");
    expect(container.querySelector("[aria-expanded]")).toBeNull();
  });

  it("treats an all-empty children array as nothing to disclose", async () => {
    const container = await mount(
      <PanelSection title="Effects">{[false, null, undefined]}</PanelSection>,
    );
    expect(container.querySelector("[aria-expanded]")).toBeNull();
  });

  // oracle-change: empty section titles are no longer add buttons, so there is no button cell to compare
  // oracle-change(templates/design/app/components/design/edit-panel/typography-properties.font-upload.test.tsx): font upload was removed from the Typography section
  it("keeps empty section headings static", async () => {
    const container = await mount(
      <PanelSection title="Stroke">{null}</PanelSection>,
    );
    expect(container.querySelector("h3 button")).toBeNull();
  });
});
