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

  it("seats the title in the same heading cell empty and populated", async () => {
    const empty = await mount(
      <PanelSection title="Stroke" onEmptyTitleClick={() => {}}>
        {null}
      </PanelSection>,
    );
    const populated = await mount(
      <PanelSection title="Stroke" onEmptyTitleClick={() => {}}>
        <div>row</div>
      </PanelSection>,
    );
    const emptyHeading = empty.querySelector(
      ".inspector-section-header > h3",
    ) as HTMLElement;
    const populatedHeading = populated.querySelector(
      ".inspector-section-header > h3",
    ) as HTMLElement;
    expect(emptyHeading.parentElement?.firstElementChild).toBe(emptyHeading);
    expect(populatedHeading.parentElement?.firstElementChild).toBe(
      populatedHeading,
    );
    expect(emptyHeading.querySelector(":scope > .button")).not.toBeNull();
    expect(populatedHeading.querySelector("button")).toBeNull();
    expect(populatedHeading.textContent).toBe(emptyHeading.textContent);
  });
});
