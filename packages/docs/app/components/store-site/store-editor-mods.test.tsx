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
      .getByRole("group", { name: "Show mods by editor" })
      .querySelectorAll("button");
    // oracle-change: The checked guide compares VS Code (OSS) and Zed.
    expect(controls.length).toBe(2);
    for (const control of controls) {
      fireEvent.click(control);
      expect(control.getAttribute("aria-pressed")).toBe("true");
      expect(
        view
          .getAllByRole("heading", { name: /^Mods for / })
          .map((el) => el.textContent),
      ).toEqual(["Mods for " + control.textContent]);
    }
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
    for (const name of ["Univer Sheets", "GridCraft"]) {
      const link = view.getByRole("link", {
        name: "Customize with mods · " + name,
      });
      expect(link.getAttribute("href")).toBe("#editor-mods");
      fireEvent.click(link);
      expect(view.getByRole("heading", { name: "Mods for " + name }).id).toBe(
        "editor-mods",
      );
      // oracle-change: Making a mod starts with Agent-Native instead of the docs.
      expect(
        view
          .getByRole("link", { name: "Make your own mod" })
          .getAttribute("href"),
      ).toMatch(/^\/download\//);
    }
  } finally {
    view.unmount();
  }
});
