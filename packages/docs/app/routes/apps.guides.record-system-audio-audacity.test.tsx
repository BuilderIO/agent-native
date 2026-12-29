// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

it("provides platform jumps, looping non-autoplay stereo cue, Mac/Windows specifics, save/export, and speech-scoped customization", () => {
  const { container } = render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );

  // Direct platform jump links at the top
  expect(container.querySelector('a[href="#mac"]')).not.toBeNull();
  expect(container.querySelector('a[href="#windows"]')).not.toBeNull();
  expect(container.querySelector('a[href="#test-cue"]')).not.toBeNull();
  expect(container.querySelector('a[href="#save-export"]')).not.toBeNull();
  expect(container.querySelector('a[href="#troubleshooting"]')).not.toBeNull();

  // Playable test cue loops by default with Repeat toggle and NO autoplay
  const audio = container.querySelector<HTMLAudioElement>("audio");
  expect(audio).not.toBeNull();
  expect(audio?.hasAttribute("controls")).toBe(true);
  expect(audio?.hasAttribute("autoplay")).toBe(false);
  expect(audio?.loop).toBe(true);
  expect(audio?.getAttribute("src")).toBe(
    "/store-preview/guides/record-system-audio-audacity/loopback-test-cue.mp3",
  );

  const repeatCheckbox = screen.getByRole<HTMLInputElement>("checkbox", {
    name: "Repeat",
  });
  expect(repeatCheckbox.checked).toBe(true);
  fireEvent.click(repeatCheckbox);
  expect(repeatCheckbox.checked).toBe(false);
  expect(audio?.loop).toBe(false);
  fireEvent.click(repeatCheckbox);
  expect(audio?.loop).toBe(true);

  // Both Mac and Windows sections link to #test-cue
  const testCueLinks = container.querySelectorAll('a[href="#test-cue"]');
  expect(testCueLinks.length).toBeGreaterThanOrEqual(3);

  // Images have lazy loading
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
    const link = container.querySelector<HTMLAnchorElement>(
      `a[href="${href}"]`,
    );
    expect(link, `Missing link to ${href}`).not.toBeNull();
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toContain("noopener");
  }

  // Customize section uses "your own agent", no named agents, no repeated installer link
  const customizeSection = container.querySelector("#customize");
  expect(customizeSection?.textContent).toContain("your own agent");
  expect(customizeSection?.textContent).not.toContain("Claude Code");
  expect(customizeSection?.textContent).not.toContain("Codex");
  expect(
    customizeSection?.querySelector(
      'a[href="https://www.audacityteam.org/download/"]',
    ),
  ).toBeNull();

  // Key reader requirements, order without timestamps, and no em-dashes
  const text = container.textContent;
  expect(text).toContain("not your own microphone");
  expect(text).toContain("Restart your Mac afterward");
  expect(text).toContain("Primary Device");
  expect(text).toContain("AirPods");
  expect(text).toContain("Playback device");
  expect(text).toContain("back to your microphone");
  expect(text).toContain("click back in Audacity");
  expect(text).toContain("pause the browser player");
  expect(text).toContain("Top lane first");
  expect(text).toContain("Bottom lane next");
  expect(text).toContain("Both lanes last");
  expect(text).not.toContain("0:00 to 0:01");
  expect(text).toContain("Save to computer");
  expect(text).toContain("File → Export audio");
  expect(text).toContain("Audacity 4.0.2");
  expect(text).toContain("rather than live Windows hardware");
  expect(text).not.toContain("\u2014");

  // Review link in FurtherReading
  expect(
    screen.getByRole("link", { name: "Audacity review" }).getAttribute("href"),
  ).toBe("/apps/reviews/audacity/");
});
