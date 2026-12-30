// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../i18n";
import { AgentNativeDemoVideo } from "./AgentNativeDemoVideo";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function show() {
  const { container } = render(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale="en-US"
      initialPreference="en-US"
      persistPreference={false}
    >
      <AgentNativeDemoVideo />
    </AgentNativeI18nProvider>,
  );
  const video = container.querySelector("video");
  if (!video) throw new Error("The demo video is missing.");
  return { video, cover: () => video.nextElementSibling?.className };
}

it("lifts the loading cover when the video loads", () => {
  const { video, cover } = show();
  expect(cover()).toContain("opacity-100");
  fireEvent.loadedData(video);
  expect(cover()).toContain("opacity-0");
});

it("lifts the loading cover when the video loaded before the page was ready", () => {
  vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
  expect(show().cover()).toContain("opacity-0");
});

it("lifts the loading cover when a stalled video resumes, and keeps it off", () => {
  vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(1);
  const { video, cover } = show();
  expect(cover()).toContain("opacity-100");
  fireEvent.playing(video);
  expect(cover()).toContain("opacity-0");
  fireEvent.waiting(video);
  expect(cover()).toContain("opacity-0");
});
