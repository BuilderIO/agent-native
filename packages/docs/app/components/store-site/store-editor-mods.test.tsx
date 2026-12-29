// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { loader } from "../../routes/apps.alternatives.$slug";
import { StoreAlternatives } from "./store-alternatives";

it("filters only the smaller mods below both featured editors", async () => {
  const page = await loader({
    params: { slug: "vs-code" },
    request: new Request(
      "https://www.agent-native.com/apps/alternatives/vs-code/",
    ),
  });
  if (!("items" in page)) throw Error("Missing VS Code guide");
  const view = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  try {
    const controls = view
      .getByRole("group", { name: "Filter mods by app" })
      .querySelectorAll("button");
    // oracle-change: Comparisons start with All and mix both editors before filtering.
    expect(controls.length).toBe(3);
    const buttons = Array.from(controls);
    const all = buttons.at(0);
    if (!all) throw Error("Missing All filter");
    const editors = buttons.slice(1);
    expect(all.textContent).toBe("All");
    expect(all.getAttribute("aria-pressed")).toBe("true");
    const shelf = all.closest("section");
    if (!shelf) throw Error("Missing Customize section");
    const ids = () =>
      [...shelf.querySelectorAll('[id^="mod-"]')].map((el) => el.id);
    const mixed = ids();
    expect([...mixed].sort()).toEqual(
      page.tasks.map(({ mod }) => "mod-" + mod.id).sort(),
    );
    const examples = shelf.querySelectorAll("article");
    expect(examples.length).toBe(2);
    const rows = all.closest('[data-mods="rows"]');
    expect(rows).toBeTruthy();
    expect(rows?.querySelector("h3")?.textContent).toBe("More mods");
    for (const card of examples) {
      expect(
        card.compareDocumentPosition(all) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    for (const control of editors) {
      expect(
        [...examples].some((el) =>
          el.textContent.includes(control.textContent),
        ),
      ).toBe(true);
      fireEvent.click(control);
      expect(control.getAttribute("aria-pressed")).toBe("true");
      expect(all.getAttribute("aria-pressed")).toBe("false");
      // oracle-change: Featured cards and the section title stay fixed while the compact list changes.
      expect(shelf.querySelector("h2")?.textContent).toBe(
        "Customize these apps",
      );
      expect([...shelf.querySelectorAll("article")]).toEqual([...examples]);
      expect(ids().sort()).toEqual(
        page.tasks
          .filter(
            ({ host, mod }) =>
              host === control.textContent ||
              [...examples].some((el) => el.id === "mod-" + mod.id),
          )
          .map(({ mod }) => "mod-" + mod.id)
          .sort(),
      );
    }
    fireEvent.click(all);
    expect(ids()).toEqual(mixed);
  } finally {
    view.unmount();
  }
});

it("opens each spreadsheet’s own mods from Customization and links to the creation guide", async () => {
  const page = await loader({
    params: { slug: "excel" },
    request: new Request(
      "https://www.agent-native.com/apps/alternatives/excel/",
    ),
  });
  if (!("items" in page)) throw Error("Missing Excel guide");
  const view = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  try {
    expect(
      view.getByText(/embed Univer’s open-source spreadsheet editor/),
    ).toBeTruthy();
    const makeMod = () =>
      view
        .getByRole("link", { name: "Make your own mod" })
        .getAttribute("href");
    expect(makeMod()).toBe("/download/");
    for (const [name, id] of [
      ["Univer Sheets", "univer"],
      ["GridCraft", "gridcraft"],
    ] as const) {
      const link = view.getByRole("link", {
        name: "Customize with mods · " + name,
      });
      expect(link.getAttribute("href")).toBe("#editor-mods");
      fireEvent.click(link);
      // oracle-change: Jumping selects the compact grid without retargeting the section's Make action.
      expect(view.getByRole("button", { name, pressed: true })).toBeTruthy();
      const compact = view.container.querySelectorAll(
        '[data-mods="rows"] [id^="mod-"]',
      );
      expect(compact.length).toBeGreaterThan(0);
      for (const mod of compact)
        expect(mod.id.startsWith("mod-" + id + "-")).toBe(true);
      expect(makeMod()).toBe("/download/");
    }
  } finally {
    view.unmount();
  }
});
