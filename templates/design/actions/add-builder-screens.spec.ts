import { describe, expect, it, vi } from "vitest";

const PREVIEW = "https://container-abc.example.dev";

vi.mock("@agent-native/core/action", () => ({
  defineAction: (config: unknown) => config,
  fail: (message: string) => {
    throw new Error(message);
  },
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: async () => ({ resource: { data: {} } }),
}));
vi.mock("../server/db/index.js", () => ({ schema: {} }));
vi.mock("../server/lib/design-versions.js", () => ({
  snapshotDesignBeforeAgentEdit: async () => undefined,
}));
vi.mock("../server/lib/full-app-lab.js", () => ({
  isFullAppBuildingEnabled: async () => true,
}));
vi.mock("../shared/full-app.js", () => ({
  readFusionApp: () => ({ previewUrl: PREVIEW }),
}));
vi.mock("../shared/generation-output-receipt.js", () => ({
  designOutputWriteReceipt: () => "receipt",
}));
vi.mock("../server/lib/fusion-screens.js", () => ({
  DEFAULT_FUSION_SCREEN_WIDTH: 1280,
  DEFAULT_FUSION_SCREEN_HEIGHT: 900,
  upsertFusionScreens: async () => ({
    screens: [
      {
        fileId: "f1",
        path: "/",
        url: `${PREVIEW}/`,
        title: "Home",
        width: 1280,
        height: 900,
      },
    ],
  }),
}));

describe("add-builder-screens", () => {
  it("does not return the container preview URL to the model", async () => {
    const { default: action } = await import("./add-builder-screens.js");
    const result = await action.run(
      { designId: "d1", paths: ["/"] },
      {} as never,
    );
    expect(JSON.stringify(result)).not.toContain(PREVIEW);
  });
});
