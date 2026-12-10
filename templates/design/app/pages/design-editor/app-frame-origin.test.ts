import { describe, expect, it, vi } from "vitest";

import { appFrameOriginFor, type CapturedAppFrame } from "./app-frame-origin";

vi.mock("@/lib/agent-chat", () => ({ sendToDesignAgentChat: vi.fn() }));

const frame: CapturedAppFrame = {
  id: "f1",
  name: "Orders",
  page: "/orders",
  route: "/orders",
  width: 1280,
  capturedAt: "2026-12-01T00:00:00.000Z",
};

const build = (overrides: Partial<Parameters<typeof appFrameOriginFor>[0]>) =>
  appFrameOriginFor({
    designId: "d1",
    selectedScreenId: "f1",
    capturedFrames: [frame],
    appScreenId: "app",
    canEditDesign: true,
    openInInteract: vi.fn(),
    deleteFrame: vi.fn(),
    ...overrides,
  });

describe("appFrameOriginFor", () => {
  it("offers every action to an editor when the app screen exists", () => {
    const origin = build({});
    expect(origin?.onDelete).toBeDefined();
    expect(origin?.onOpenInInteract).toBeDefined();
    expect(origin?.capturedAt).toBe(frame.capturedAt);
  });

  it("drops Delete without edit access and Open in Interact without the app screen", () => {
    const origin = build({ canEditDesign: false, appScreenId: null });
    expect(origin?.onDelete).toBeUndefined();
    expect(origin?.onOpenInInteract).toBeUndefined();
    expect(origin?.onAskAgent).toBeDefined();
  });

  it("shows nothing for a frame that wasn't captured from the app", () => {
    expect(build({ selectedScreenId: "other" })).toBeUndefined();
  });

  it("leaves out a capture time that isn't a date", () => {
    const origin = build({
      capturedFrames: [{ ...frame, capturedAt: "not a date" }],
    });
    expect(origin && "capturedAt" in origin).toBe(false);
  });
});
