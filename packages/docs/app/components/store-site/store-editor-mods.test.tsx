// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { loader } from "../../routes/apps.alternatives.$slug";
import { StoreAlternatives } from "./store-alternatives";

it("switches one mod shelf between the two editors", async () => {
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
    for (const control of editors) {
      expect(
        [...examples].some((el) =>
          el.textContent.includes(control.textContent),
        ),
      ).toBe(true);
      fireEvent.click(control);
      expect(control.getAttribute("aria-pressed")).toBe("true");
      expect(all.getAttribute("aria-pressed")).toBe("false");
      expect(shelf.querySelector("h2")?.textContent).toBe(
        "Customize " + control.textContent + " further",
      );
      expect(ids().sort()).toEqual(
        page.tasks
          .filter((task) => task.host === control.textContent)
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
      // oracle-change: Jumping to an app selects its named Customize section.
      expect(
        view.getByRole("heading", { name: "Customize " + name + " further" })
          .id,
      ).toBe("editor-mods");
      // oracle-change: The app filter also targets the Make a mod handoff.
      expect(makeMod()).toBe("/download/#store=app/" + id);
    }
  } finally {
    view.unmount();
  }
});
