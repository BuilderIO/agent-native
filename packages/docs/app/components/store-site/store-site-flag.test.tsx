// @vitest-environment jsdom

import { cleanup, render, renderHook, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
}));

async function renderAt(documentSearch: string, routerPath: string) {
  vi.resetModules();
  window.history.replaceState(null, "", "/" + documentSearch);
  const { useKeepStorePreview } = await import("./store-site-flag");
  function Where() {
    useKeepStorePreview();
    const { pathname, search, hash } = useLocation();
    return (
      <>
        <p data-testid="where">{pathname + search + hash}</p>
        <Link to="/apps?tab=mods#top">Mods</Link>
      </>
    );
  }
  render(
    <MemoryRouter initialEntries={[routerPath]}>
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
  return () => screen.getByTestId("where").textContent;
}

afterEach(() => {
  vi.unstubAllEnvs();
  cleanup();
  window.history.replaceState(null, "", "/");
});

it("serves the Store and its guides on a clean production visit", async () => {
  vi.stubEnv("MODE", "production");
  vi.stubEnv("VITE_STORE_SITE", undefined);
  vi.resetModules();
  const { STORE_SITE_ENABLED, storePageLoader } =
    await import("./store-site-flag");
  expect(STORE_SITE_ENABLED).toBe(true);
  for (const path of ["/framework/", "/docs/desktop/", "/docs/mods/"]) {
    expect(
      storePageLoader({
        request: new Request("https://www.agent-native.com" + path),
      }),
    ).toBe(true);
  }
  expect((await renderAt("?preview=store", "/apps/?tab=mods#top"))()).toBe(
    "/apps/?tab=mods#top",
  );
});

describe("useKeepStorePreview during an explicit rollback", () => {
  beforeEach(() => vi.stubEnv("VITE_STORE_SITE", "false"));
  it("adds preview=store to an in-site URL of a preview document", async () => {
    const where = await renderAt("?preview=store", "/apps/");
    expect(where()).toBe("/apps/?preview=store");
  });

  it("keeps other params and the hash", async () => {
    const where = await renderAt("?preview=store", "/apps/?tab=mods#top");
    expect(where()).toBe("/apps/?tab=mods&preview=store#top");
  });

  it("does not touch a document opened without the preview", async () => {
    const where = await renderAt("", "/apps/");
    expect(where()).toBe("/apps/");
  });
});

it("preserves the review section IDs in guide reading links", async () => {
  vi.resetModules();
  const { useStorePath } = await import("./store-site-flag");
  const { result } = renderHook(useStorePath, { wrapper: MemoryRouter });
  for (const href of [
    "/apps/reviews/photocraft/#template-test",
    "/apps/reviews/pdfcraft/#forms",
    "/apps/reviews/t3/#copies",
  ]) {
    expect(result.current(href)).toBe(href);
  }
});
