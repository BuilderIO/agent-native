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
  useT: () => (key: string, params?: Record<string, string>) => {
    const map: Record<string, string> = {
      "store.howto.reading": "Further reading",
      "store.howto.optional": "Optional",
      "store.howto.play": "Play",
      "store.howto.pause": "Pause",
      "store.howto.replay": "Replay",
      "store.howto.customization.agent":
        "With Agent-Native, you can use your agent to customize {{app}} any way you want.",
      "store.howto.customization.ask": "Try “{{prompt}}”",
      "store.howto.customization.mods":
        "Or try @community such as @first or @second.",
      "store.howto.customization.community": "community mods",
      "store.howto.customization.get": "Get {{app}} with Agent-Native",
      "store.howto.customization.description":
        "Add features with your own coding agent.",
    };
    const template = map[key] ?? key;
    if (!params) return template;
    return template.replace(
      /\{\{(\w+)\}\}/g,
      (_, name: string) => params[name] ?? "",
    );
  },
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("keeps lead short with Mac/Windows jumps, GUI BlackHole installer, looping cue, limits, no test logs, and shared customization", () => {
  const { container } = render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );

  // Hero hooks on demo cleanly with ONLY Mac and Windows jump links, no download/version/caveats
  const header = container.querySelector("header");
  expect(header).not.toBeNull();
  const headerText = header?.textContent ?? "";
  expect(headerText).toContain("product demo");
  expect(headerText).not.toContain("BlackHole");
  expect(headerText).not.toContain("WASAPI");
  expect(headerText).not.toContain("audacityteam.org");
  expect(headerText).not.toContain("not your own microphone");
  expect(headerText).not.toContain("4.0.2");

  const jumpLinks = [...(header?.querySelectorAll("nav a") ?? [])].map((a) =>
    a.getAttribute("href"),
  );
  expect(jumpLinks).toEqual(["#mac", "#windows"]);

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
  expect(testCueLinks.length).toBeGreaterThanOrEqual(2);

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

  // Shared TaskCustomization renders video, Agent-Native link, and Audacity speech mods
  const video = container.querySelector("video");
  expect(video).not.toBeNull();
  expect(video?.getAttribute("poster")).toBe(
    "/store-preview/mods/audacity-detect-plosives-result.webp?v=103c28e905",
  );
  expect(
    container.querySelector('a[href="/apps/mods/audacity-detect-plosives/"]'),
  ).not.toBeNull();
  expect(
    container.querySelector('a[href="/apps/mods/audacity-tame-sibilance/"]'),
  ).not.toBeNull();

  // Key reader requirements: beginner GUI installer (no brew), limits, export, no test logs, no em-dashes
  const text = container.textContent;
  expect(text).toContain("BlackHole 2ch installer");
  expect(text).not.toContain("brew install");
  expect(text).not.toContain("brew uninstall");
  expect(text).toContain("restart your Mac");
  expect(text).toContain("Primary Device");
  expect(text).toContain("AirPods");
  expect(text).toContain("Playback device");
  expect(text).toContain("back to your microphone");
  expect(text).toContain("not your own microphone");
  expect(text).toContain("Save to computer");
  expect(text).toContain("File → Export audio");
  expect(text).toContain("Top lane first");
  expect(text).toContain("Bottom lane next");
  expect(text).toContain("Both lanes last");
  expect(text).not.toContain("Audacity 4.0.2");
  expect(text).not.toContain("macOS 27.0.1");
  expect(text).not.toContain("rather than live Windows hardware");
  expect(text).not.toContain("verified live");
  expect(text).not.toContain("\u2014");

  // Review link in FurtherReading
  expect(
    screen.getByRole("link", { name: "Audacity review" }).getAttribute("href"),
  ).toBe("/apps/reviews/audacity/");
});
