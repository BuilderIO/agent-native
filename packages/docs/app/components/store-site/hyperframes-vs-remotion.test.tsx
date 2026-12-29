// @vitest-environment happy-dom
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { versusReport } from "../../lib/store-versus.server";
import { hyperframesVsRemotion } from "./guides/versus/hyperframes-vs-remotion";
import {
  HyperFramesRemotionLicensingAndCode,
  HyperFramesRemotionMaintenance,
} from "./hyperframes-remotion-sections";
import { StoreVersus } from "./store-versus";

afterEach(cleanup);

it("grades HyperFrames and Remotion with live development, feedback and ungraded timings", () => {
  const report = versusReport(hyperframesVsRemotion);
  expect(report.apps).toHaveLength(2);
  const hf = report.apps.at(0);
  const remotion = report.apps.at(1);
  if (!hf || !remotion) throw new Error("Expected HyperFrames and Remotion");
  expect(hf.review).toBe("/apps/reviews/hyperframes/");
  expect(hf.score.performance).toBeNull();
  expect(remotion.score.performance).toBeNull();
  expect(remotion.score.feedback).toBeGreaterThan(0);
  expect(remotion.score.reports).toBe(23);
  expect(report.trials).toHaveLength(1);
});

it("ships every clip, studio capture, poster, maintenance still and icon on disk", () => {
  const pub = resolve(import.meta.dirname, "../../../public");
  const files = [
    "/store-preview/icons/hyperframes.svg",
    "/store-preview/icons/remotion.svg",
    "/store-preview/guides/hyperframes-vs-remotion/hf-card.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/hf-card.webp",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-card.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-card.webp",
    "/store-preview/guides/hyperframes-vs-remotion/hf-studio.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/hf-studio.webp",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-studio.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-studio.webp",
    "/store-preview/guides/hyperframes-vs-remotion/hf-timing-8s.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/hf-timing-8s.webp",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-timing-8s.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-timing-8s.webp",
    "/store-preview/guides/hyperframes-vs-remotion/hf-vertical.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/hf-vertical.webp",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-vertical.mp4",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-vertical.webp",
    "/store-preview/guides/hyperframes-vs-remotion/hf-copy-update.webp",
    "/store-preview/guides/hyperframes-vs-remotion/remotion-copy-update.webp",
    "/store-preview/guides/hyperframes-vs-remotion/hf-card-frame-26.webp",
    "/store-preview/guides/hyperframes-vs-remotion/hf-timing-8s-frame-26.webp",
  ];
  expect(files.filter((file) => !existsSync(pub + file))).toEqual([]);
  expect(
    hyperframesVsRemotion.related.every((item) => existsSync(pub + item.icon)),
  ).toBe(true);
});

it("renders licensing table, code tabs and all three everyday maintenance edits", () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  );
  render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreVersus
          {...versusReport(hyperframesVsRemotion)}
          afterFeatures={<HyperFramesRemotionLicensingAndCode />}
          afterPerformance={<HyperFramesRemotionMaintenance />}
        />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "HyperFrames vs Remotion",
  );
  expect(
    screen.getByRole("heading", {
      name: "What does each tool cost at team scale?",
    }),
  ).toBeTruthy();
  expect(
    screen.getByRole("heading", {
      name: "What changes when you maintain the video?",
    }),
  ).toBeTruthy();
  expect(
    screen.getAllByText(/\$0\.01\/render \(\$100\/mo min\)/).length,
  ).toBeGreaterThanOrEqual(2);

  fireEvent.click(screen.getByRole("tab", { name: "Remotion (React + TSX)" }));
  expect(screen.getByText(/ReleaseCardSchema/)).toBeTruthy();
});
