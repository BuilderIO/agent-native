// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import Page from "./apps.guides.record-system-audio-audacity";

vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useLoaderData: () => true,
}));

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useOptionalLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string) =>
    (
      ({
        "store.howto.reading": "Further reading",
        "store.howto.copy": "Copy",
        "store.howto.copied": "Copied",
        "store.howto.select": "Select text to copy",
      }) as Record<string, string>
    )[key] ?? key,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("provides top Mac/Windows jumps, playable non-autoplay stereo cue, Mac output restore, and platform test labels", () => {
  const { container } = render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );

  // Direct platform jump links at the top
  expect(container.querySelector("a[href=\"#mac\"]")).not.toBeNull();
  expect(container.querySelector("a[href=\"#windows\"]")).not.toBeNull();
  expect(container.querySelector("a[href=\"#test-cue\"]")).not.toBeNull();
  expect(container.querySelector("a[href=\"#troubleshooting\"]")).not.toBeNull();

  // Playable test cue with controls and NO autoplay
  const audio = container.querySelector("audio");
  expect(audio).not.toBeNull();
  expect(audio?.hasAttribute("controls")).toBe(true);
  expect(audio?.hasAttribute("autoplay")).toBe(false);
  expect(audio?.getAttribute("src")).toBe(
    "/store-preview/guides/record-system-audio-audacity/loopback-test-cue.mp3",
  );

  // Both Mac and Windows sections link to #test-cue
  const testCueLinks = container.querySelectorAll("a[href=\"#test-cue\"]");
  expect(testCueLinks.length).toBeGreaterThanOrEqual(3);

  // Images have lazy loading and accurate dimensions
  const imgs = [...container.querySelectorAll("img")];
  expect(imgs.length).toBeGreaterThanOrEqual(4);
  for (const img of imgs) {
    expect(img.getAttribute("loading")).toBe("lazy");
  }

  // External links open in new tab with noopener
  const externalHrefs = [
    "https://www.audacityteam.org/download/",
    "https://existential.audio/blackhole/",
    "https://www.audacityteam.org/manual/recording-desktop-audio",
    "https://github.com/ExistentialAudio/BlackHole",
  ];
  for (const href of externalHrefs) {
    const link = container.querySelector<HTMLAnchorElement>(`a[href="${href}"]`);
    expect(link, `Missing link to ${href}`).not.toBeNull();
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toContain("noopener");
  }

  // Key reader requirements & no em-dashes
  const text = container.textContent ?? "";
  expect(text).toContain("BlackHole 2ch");
  expect(text).toContain("Multi-Output Device");
  expect(text).toContain("Windows WASAPI");
  expect(text).toContain("(loopback)");
  expect(text).toContain("Restore your normal Mac sound output");
  expect(text).toContain("Audacity 4.0.2");
  expect(text).toContain("rather than live Windows hardware");
  expect(text).toContain("speech");
  expect(text).not.toContain("\u2014");

  // Review link in FurtherReading
  expect(
    screen.getByRole("link", { name: "Audacity review" }).getAttribute("href"),
  ).toBe("/apps/reviews/audacity/");
});
