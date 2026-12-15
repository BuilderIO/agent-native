// @vitest-environment jsdom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MuteWhileDictatingRow } from "./MuteWhileDictatingRow";

function renderOn(platform: string) {
  vi.spyOn(navigator, "platform", "get").mockReturnValue(platform);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => {
    root.render(
      <MuteWhileDictatingRow checked={true} onCheckedChange={vi.fn()} />,
    );
  });
  const text = host.textContent;
  const toggle = host.querySelector(
    "[aria-label='Mute sound while dictating']",
  );
  act(() => root.unmount());
  host.remove();
  return { text, toggle };
}

describe("MuteWhileDictatingRow", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("offers the setting on a Mac", () => {
    const { text, toggle } = renderOn("MacIntel");
    expect(text).toContain("Mute sound while dictating");
    expect(toggle).not.toBeNull();
  });

  it.each(["Win32", "Linux x86_64"])(
    "hides the setting on %s, where it does nothing",
    (platform) => {
      const { text, toggle } = renderOn(platform);
      expect(text).toBe("");
      expect(toggle).toBeNull();
    },
  );
});
