// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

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
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("useKeepStorePreview", () => {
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
