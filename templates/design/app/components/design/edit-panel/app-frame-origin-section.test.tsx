// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import {
  AppFrameOriginSection,
  type AppFrameOrigin,
} from "./app-frame-origin-section";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
  useFormatters: () => ({ formatDate: (value: string) => value }),
}));

async function render(origin: AppFrameOrigin) {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  const root = createRoot(host);
  await act(async () => root.render(<AppFrameOriginSection origin={origin} />));
  return host;
}

const button = (host: HTMLElement, label: string) =>
  [...host.querySelectorAll("button")].find(
    (el) =>
      el.textContent.includes(label) || el.getAttribute("aria-label") === label,
  );

describe("AppFrameOriginSection", () => {
  it("shows where the frame came from and runs each action", async () => {
    const origin = {
      page: "/orders · empty",
      width: 1280,
      differs: [{ name: "Save", count: 2 }],
      onAskAgent: vi.fn(),
      onOpenInInteract: vi.fn(),
      onDelete: vi.fn(),
    };
    const host = await render(origin);
    expect(host.textContent).toContain("Save · 2");
    button(host, "designEditor.interactCapture.askAgent")?.click();
    button(host, "designEditor.interactCapture.openInInteract")?.click();
    button(host, "designEditor.interactCapture.deleteFrame")?.click();
    expect(origin.onAskAgent).toHaveBeenCalledOnce();
    expect(origin.onOpenInInteract).toHaveBeenCalledOnce();
    expect(origin.onDelete).toHaveBeenCalledOnce();
  });

  it("offers a copy instead of edits on the live frame", async () => {
    const origin = { page: "/orders", live: true, onMakeCopy: vi.fn() };
    const host = await render(origin);
    button(host, "designEditor.liveFrame.makeCopy")?.click();
    expect(origin.onMakeCopy).toHaveBeenCalledOnce();
    expect(
      button(host, "designEditor.interactCapture.askAgent"),
    ).toBeUndefined();
  });

  it("offers no Delete without edit access", async () => {
    const host = await render({ page: "/orders", onAskAgent: vi.fn() });
    expect(
      button(host, "designEditor.interactCapture.deleteFrame"),
    ).toBeUndefined();
  });
});
