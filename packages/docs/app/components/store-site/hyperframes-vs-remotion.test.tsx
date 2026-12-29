// @vitest-environment happy-dom
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { versusReport } from "../../lib/store-versus.server";
import { hyperframesVsRemotion } from "./guides/versus/hyperframes-vs-remotion";
import { HyperFramesRemotionEditing } from "./hyperframes-remotion-sections";
import { StoreVersus } from "./store-versus";

afterEach(cleanup);

it("grades HyperFrames and Remotion without inherited .aep Compatibility or graded speed", () => {
  const report = versusReport(hyperframesVsRemotion);
  expect(report.apps).toHaveLength(2);
  const hf = report.apps.at(0);
  const remotion = report.apps.at(1);
  if (!hf || !remotion) throw new Error("Expected HyperFrames and Remotion");
  expect(hf.review).toBe("/apps/reviews/hyperframes/");
  expect(hf.score.slug).toBe(hyperframesVsRemotion.slug);
  expect(remotion.score.slug).toBe(hyperframesVsRemotion.slug);
  expect(hf.score.performance).toBeNull();
  expect(remotion.score.performance).toBeNull();
  expect(remotion.score.feedback).toBeGreaterThan(0);
  expect(remotion.score.reports).toBe(23);
  expect(report.trials).toHaveLength(1);
});

it("uses six distinct Studio UI clips and ships every referenced asset on disk", () => {
  const pub = resolve(import.meta.dirname, "../../../public");
  const uiClips = hyperframesVsRemotion.apps.flatMap((app) => [
    app.opening.src,
    app.interfaceClip?.src ?? "",
    app.text.clip?.src ?? "",
  ]);
  expect(new Set(uiClips).size).toBe(6);

  const files = [
    "/store-preview/icons/hyperframes.svg",
    "/store-preview/icons/remotion.svg",
    "/store-preview/guides/hyperframes-vs-remotion/hf-hero-ui.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/hf-hero-ui.webp",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-hero-ui.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-hero-ui.webp",
    "/store-preview/guides/hyperframes-vs-remotion/hf-studio-edit.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/hf-studio-edit.webp",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-studio-edit.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-studio-edit.webp",
    "/store-preview/guides/hyperframes-vs-remotion/hf-app-timeline.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/hf-app-timeline.webp",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-app-compositions.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-app-compositions.webp",
    "/store-preview/guides/hyperframes-vs-remotion/hf-solstice-vertical.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/hf-solstice-vertical.webp",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-solstice-vertical.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-solstice-vertical.webp",
    "/store-preview/guides/hyperframes-vs-remotion/solstice-timing-before.webp",
    "/store-preview/guides/hyperframes-vs-remotion/solstice-timing-after.webp",
  ];
  expect(files.filter((file) => !existsSync(pub + file))).toEqual([]);
  expect(
    hyperframesVsRemotion.related.every((item) => existsSync(pub + item.icon)),
  ).toBe(true);
});

it("renders Editing comparison without early cost/code sections or code walls", () => {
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
        <StoreVersus
          {...versusReport(hyperframesVsRemotion)}
          afterPerformance={<HyperFramesRemotionEditing />}
        />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "HyperFrames vs Remotion",
  );
  expect(
    screen.getByRole("heading", { name: "Editing comparison" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("heading", {
      name: "What does each tool cost at team scale?",
    }),
  ).toBeNull();
  expect(
    screen.queryByRole("heading", {
      name: "Same animation, written both ways",
    }),
  ).toBeNull();
  const editing = container.querySelector("#editing-comparison");
  expect(editing?.querySelectorAll("pre")).toHaveLength(0);
  const hfRow = container.querySelector("#score-hyperframes");
  expect(hfRow?.textContent).not.toContain("After Effects");
  expect(hfRow?.textContent).toContain("Not tested");
});
