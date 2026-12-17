// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { loader } from "../../routes/apps.store.$slug";
import { AppDetail, StoreApps } from "./store-apps";
import { modName } from "./store-mods-copy";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string, options?: { defaultValue?: string }) =>
    options?.defaultValue ?? key,
}));
afterEach(cleanup);

function openStore(query: string) {
  return render(
    <MemoryRouter initialEntries={["/apps/?" + query]}>
      <StoreApps />
    </MemoryRouter>,
  );
}

function desktopLink(name: string) {
  return screen.getByRole("link", { name }).getAttribute("href");
}

it.each(["docs", "merge"])(
  "opens shared %s from Desktop without returning it in search",
  (slug) => {
    const result = loader({
      params: { slug },
      request: new Request(
        "https://www.agent-native.com/apps/store/" + slug + "/",
      ),
    });
    if (!("app" in result)) throw new Error("Shared app returned a 404");
    const app = result.app;

    const detail = render(
      <MemoryRouter>
        <AppDetail app={app} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      app.name,
    );
    expect(desktopLink("store.openInAgentNative")).toBe(
      "agentnative-app://store/app/" + slug,
    );
    expect(screen.queryByRole("link", { name: "store.source" })).toBeNull();
    detail.unmount();
    const { container } = openStore(
      "tab=apps&q=" + encodeURIComponent(app.name),
    );
    expect(
      container.querySelector('[href*="/store/' + slug + '/"]'),
    ).toBeNull();
  },
);

it("shows shared and meeting mods without promoting single-app workspace links", () => {
  const { container } = openStore("tab=mods");
  const hrefs = Array.from(
    container.querySelectorAll<HTMLAnchorElement>("a"),
    (link) => link.href,
  );
  expect(
    hrefs.some((href) => href.includes("mod=local-assistant-mentions")),
  ).toBe(true);
  expect(hrefs.some((href) => href.includes("mod=meetings-to-tasks"))).toBe(
    true,
  );
  expect(
    hrefs.some(
      (href) =>
        href.includes("mod=merge-review-draft-tray") ||
        href.includes("mod=content-promise-checklist"),
    ),
  ).toBe(false);
});
it.each(["merge-review-draft-tray", "content-promise-checklist"])(
  "preserves direct links to %s without returning it in search",
  (id) => {
    const query = openStore("tab=mods&q=" + encodeURIComponent(modName(id)));
    expect(
      query.container.querySelector('[href*="mod=' + id + '"]'),
    ).toBeNull();
    query.unmount();
    openStore("tab=mods&mod=" + id);
    expect(desktopLink("store.openInApp")).toBe(
      "agentnative-app://store/mod/" + id,
    );
    expect(screen.getByRole("article").textContent).toContain(modName(id));
    expect(screen.queryByRole("status")).toBeNull();
  },
);
