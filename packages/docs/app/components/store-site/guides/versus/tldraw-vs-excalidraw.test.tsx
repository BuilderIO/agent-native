// @vitest-environment happy-dom
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../../../i18n";
import { versusReport } from "../../../../lib/store-versus.server";
import { modsForApp } from "../../store-mods-data";
import { StoreVersus } from "../../store-versus";
import { tldrawVsExcalidraw } from "./tldraw-vs-excalidraw";

afterEach(cleanup);

it("grades tldraw and Excalidraw fairly without inherited Miro compatibility", () => {
  const report = versusReport(tldrawVsExcalidraw);
  expect(report.apps).toHaveLength(2);
  const tldraw = report.apps.at(0);
  const excalidraw = report.apps.at(1);
  if (!tldraw || !excalidraw) throw new Error("Expected tldraw and Excalidraw");
  expect(tldraw.review).toBeUndefined();
  expect(excalidraw.review).toBe("/apps/reviews/excalidraw/");
  expect(tldraw.score.slug).toBe(tldrawVsExcalidraw.slug);
  expect(excalidraw.score.slug).toBe(tldrawVsExcalidraw.slug);
  expect(tldraw.score.features).toBeGreaterThan(0);
  expect(excalidraw.score.features).toBeGreaterThan(0);
  expect(tldraw.score.feedback).toBeGreaterThan(0);
  expect(tldraw.score.reports).toBe(42);
  expect(excalidraw.score.feedback).toBeGreaterThan(0);
});

it("ships six distinct MP4 clips, matching WebP posters and all icons on disk", () => {
  const pub = resolve(import.meta.dirname, "../../../../../public");
  const clips = tldrawVsExcalidraw.apps.flatMap((app) => [
    app.opening.src,
    app.interfaceClip?.src ?? "",
    app.text.clip?.src ?? "",
  ]);
  expect(new Set(clips).size).toBe(6);

  const files = [
    "/store-preview/icons/tldraw.png",
    "/store-preview/icons/excalidraw.svg",
    ...tldrawVsExcalidraw.apps.flatMap((app) => [
      app.opening.src,
      app.opening.poster,
      app.interfaceClip?.src ?? "",
      app.interfaceClip?.poster ?? "",
      app.text.clip?.src ?? "",
      app.text.clip?.poster ?? "",
    ]),
    ...tldrawVsExcalidraw.related.map((item) => item.icon),
  ];
  expect(files.filter((file) => !existsSync(pub + file))).toEqual([]);
});

it("renders StoreVersus with the shared Excalidraw mod grid from the catalog", () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  );
  const { container } = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreVersus {...versusReport(tldrawVsExcalidraw)} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "tldraw vs Excalidraw",
  );
  const workflows = container.querySelector<HTMLElement>("#workflows");
  if (!workflows) throw new Error("Expected #workflows section");
  expect(
    within(workflows)
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent),
  ).toEqual(["tldraw", "Excalidraw"]);
  expect(container.querySelector("#option-tldraw")).not.toBeNull();
  expect(container.querySelector("#option-excalidraw")).not.toBeNull();
  expect(container.querySelector("#prices")).not.toBeNull();
  expect(container.querySelector("#development")).not.toBeNull();

  const modSection = container
    .querySelector("#editor-mods")
    ?.closest("section");
  expect(modSection?.querySelector("h2")?.textContent).toBe(
    "Customize Excalidraw further",
  );
  const expectedModIds = modsForApp("excalidraw").map((mod) => `mod-${mod.id}`);
  const renderedModIds = [
    ...(modSection?.querySelectorAll<HTMLElement>('[id^="mod-excalidraw-"]') ??
      []),
  ].map((el) => el.id);
  expect([...renderedModIds].sort()).toEqual([...expectedModIds].sort());
  expect(container.querySelector("#mod-excalidraw-dark")).toBeNull();
  expect(container.textContent).not.toContain("Fixed dark mode");
  expect(container.textContent).not.toContain("`");
});
