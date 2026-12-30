// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import {
  AUDACITY_NOISE_VARIANTS,
  AUDACITY_RAW_WAV_HREF,
} from "../components/store-site/audacity-noise-player";
import Page from "./apps.guides.remove-background-noise-audacity";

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
        "store.howto.free": "Free and open source",
        "store.howto.optional": "Optional",
        "store.howto.play": "Play",
        "store.howto.pause": "Pause",
        "store.howto.replay": "Replay",
        "store.howto.customization.agent":
          "With Agent-Native, you can use your own agent to customize Audacity any way you want.",
        "store.howto.customization.ask": "Try asking: {{prompt}}",
        "store.howto.customization.mods":
          "Browse @community such as @first and @second.",
        "store.howto.customization.community": "community mods",
        "store.howto.customization.get": "Get Audacity",
        "store.howto.customization.description":
          "Add features with your own coding agent.",
      }) as Record<string, string>
    )[key] ?? key,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("switches Raw, Cleaned, and Overprocessed in one audio element at the same position without autoplay", () => {
  const { container } = render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );

  const audios = [...container.querySelectorAll("audio")];
  expect(audios.length).toBe(1);
  const audio = audios.at(0);
  if (!audio) throw new Error("Expected single audio element");

  const raw = AUDACITY_NOISE_VARIANTS.at(0);
  const cleaned = AUDACITY_NOISE_VARIANTS.at(1);
  const overprocessed = AUDACITY_NOISE_VARIANTS.at(2);
  if (!raw || !cleaned || !overprocessed) {
    throw new Error("Expected Raw, Cleaned, and Overprocessed variants");
  }

  expect(audio.hasAttribute("autoplay")).toBe(false);
  expect(audio.getAttribute("src")).toBe(raw.src);

  let mockPaused = true;
  let mockTime = 0;
  const playSpy = vi.fn(() => {
    mockPaused = false;
    return Promise.resolve();
  });
  const pauseSpy = vi.fn(() => {
    mockPaused = true;
  });
  const loadSpy = vi.fn();

  Object.defineProperty(audio, "paused", {
    configurable: true,
    get: () => mockPaused,
  });
  Object.defineProperty(audio, "ended", {
    configurable: true,
    get: () => false,
  });
  Object.defineProperty(audio, "duration", {
    configurable: true,
    get: () => 13.06,
  });
  Object.defineProperty(audio, "readyState", {
    configurable: true,
    get: () => 1,
  });
  Object.defineProperty(audio, "currentTime", {
    configurable: true,
    get: () => mockTime,
    set: (value: number) => {
      mockTime = value;
    },
  });
  audio.play = playSpy;
  audio.pause = pauseSpy;
  audio.load = loadSpy;

  // Switching while paused preserves position and does NOT autoplay.
  mockTime = 3.2;
  const cleanedTab = screen.getByRole("tab", { name: "Cleaned" });
  fireEvent.click(cleanedTab);
  expect(cleanedTab.getAttribute("aria-selected")).toBe("true");
  expect(audio.getAttribute("src")).toBe(cleaned.src);
  expect(mockTime).toBe(3.2);
  expect(playSpy).not.toHaveBeenCalled();

  // Play, then switch via ArrowRight to Overprocessed: stays playing at exact position.
  fireEvent.click(screen.getByRole("button", { name: "Play Cleaned audio" }));
  expect(playSpy).toHaveBeenCalledTimes(1);
  mockTime = 5.4;
  fireEvent.keyDown(cleanedTab, { key: "ArrowRight" });
  const overTab = screen.getByRole("tab", { name: "Overprocessed" });
  expect(overTab.getAttribute("aria-selected")).toBe("true");
  expect(audio.getAttribute("src")).toBe(overprocessed.src);
  expect(mockTime).toBe(5.4);
  expect(playSpy).toHaveBeenCalledTimes(2);
});

it("tucks voice attribution and raw WAV behind a closed Credits disclosure with no lab logs or timestamps", () => {
  const { container } = render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );

  const text = container.textContent;
  expect(text).toContain("Detect plosives");
  expect(text).toContain("Tame sibilance");
  expect(text).toContain("Notch filter");
  expect(text).toContain("Noise only");
  expect(text).not.toContain("LUFS");
  expect(text).not.toContain("dBTP");
  expect(text).not.toContain("0:00");
  expect(text).not.toContain("Claude Code or Codex");
  expect(text).not.toContain("\u2014");

  const disclosures = [...container.querySelectorAll("details")];
  expect(disclosures.length).toBe(1);
  const credits = disclosures.at(0);
  if (!credits) throw new Error("Expected Credits disclosure");
  expect(credits.open).toBe(false);

  const summary = credits.querySelector("summary");
  expect(summary?.textContent.trim()).toBe("Credits");
  expect(summary?.querySelector("svg")).not.toBeNull();

  // Attribution and raw WAV download live strictly inside the Credits disclosure.
  expect(credits.textContent).toContain("By Way of Cape Horn");
  expect(credits.textContent).toContain("Public Domain");
  const wavLink = credits.querySelector<HTMLAnchorElement>(
    `a[href="${AUDACITY_RAW_WAV_HREF}"]`,
  );
  expect(wavLink).not.toBeNull();
  expect(wavLink?.hasAttribute("download")).toBe(true);

  const plosivesLink = container.querySelector<HTMLAnchorElement>(
    'a[href="/apps/mods/audacity-detect-plosives/"]',
  );
  const sibilanceLink = container.querySelector<HTMLAnchorElement>(
    'a[href="/apps/mods/audacity-tame-sibilance/"]',
  );
  expect(plosivesLink).not.toBeNull();
  expect(sibilanceLink).not.toBeNull();
});
