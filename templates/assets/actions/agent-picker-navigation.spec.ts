import { beforeEach, describe, expect, it, vi } from "vitest";

const writeAppStateMock = vi.hoisted(() => vi.fn());
const getRequestRunContextMock = vi.hoisted(() => vi.fn());

// The store boundary runs the core navigation guard on every navigate write.
// Run the real guard here so the specs below see what an agent call sees,
// instead of mocking the guard away.
vi.mock("@agent-native/core/application-state", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@agent-native/core/application-state")
    >();
  writeAppStateMock.mockImplementation(
    async (_key: string, value: Record<string, unknown>) => {
      actual.assertAgentNavigationAllowed(value);
    },
  );
  return { ...actual, writeAppState: writeAppStateMock };
});

vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestRunContext: getRequestRunContextMock,
}));

vi.mock("@agent-native/creative-context/server", () => ({
  recordGenerationCreativeContext: vi.fn(async () => undefined),
  resolveGenerationCreativeContext: vi.fn(async () => ({
    contextMode: "off",
    contextPackId: null,
    reuseLabels: [],
    results: [],
  })),
}));

vi.mock("nanoid", () => ({
  nanoid: vi.fn(() => "context-request-1"),
}));

import generateAsset from "./generate-asset.js";
import openAssetPicker from "./open-asset-picker.js";

describe("agent calls that open the Assets picker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getRequestRunContextMock.mockReturnValue({ browserTabId: "assets-tab" });
  });

  it("open-asset-picker is not refused as a read-only action when the agent calls it", async () => {
    await expect(
      openAssetPicker.run({ mediaType: "image" }, { caller: "tool" } as any),
    ).resolves.toMatchObject({ view: "picker" });

    expect(writeAppStateMock).toHaveBeenCalledWith(
      "navigate:assets-tab",
      expect.objectContaining({ view: "picker", mediaType: "image" }),
    );
  });

  it("generate-asset opens the image picker for the agent through its nested picker call", async () => {
    await expect(
      generateAsset.run({ prompt: "A polished landing page hero image" }, {
        caller: "tool",
      } as any),
    ).resolves.toMatchObject({ view: "picker", mediaType: "image" });

    expect(writeAppStateMock).toHaveBeenCalledWith(
      "navigate:assets-tab",
      expect.objectContaining({ view: "picker", mediaType: "image" }),
    );
  });

  it("generate-asset opens the video picker for the agent", async () => {
    await expect(
      generateAsset.run(
        { prompt: "A short product teaser", mediaType: "video" },
        { caller: "tool" } as any,
      ),
    ).resolves.toMatchObject({ view: "picker", mediaType: "video" });

    expect(writeAppStateMock).toHaveBeenCalledWith(
      "navigate:assets-tab",
      expect.objectContaining({ view: "picker", mediaType: "video" }),
    );
  });
});
