import { describe, expect, it, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  writeAppState: vi.fn(),
  writeAppStateForCurrentTab: vi.fn(),
  assertAccess: vi.fn(),
  existingDesignFiles: [] as Array<{ filename: string }>,
  existingDesignRows: [] as Array<{ data: string | null }>,
}));

vi.mock("@agent-native/core/application-state", () => ({
  writeAppState: mocks.writeAppState,
  writeAppStateForCurrentTab: mocks.writeAppStateForCurrentTab,
}));

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
  registerShareableResource: vi.fn(),
}));

vi.mock("drizzle-orm", () => ({
  eq: (left: unknown, right: unknown) => ({ left, right }),
  sql: (strings: unknown, ...values: unknown[]) => ({ strings, values }),
}));

vi.mock("../server/db/index.js", () => {
  const schema = {
    designFiles: {
      id: "designFiles.id",
      designId: "designFiles.designId",
      filename: "designFiles.filename",
    },
    designs: { id: "designs.id", data: "designs.data" },
  };
  return {
    getDb: () => ({
      select: () => ({
        from: (table: unknown) => ({
          where: () =>
            Promise.resolve(
              table === schema.designs
                ? mocks.existingDesignRows
                : mocks.existingDesignFiles,
            ),
        }),
      }),
    }),
    schema,
  };
});

vi.mock("@agent-native/core/server", () => ({
  buildDeepLink: (args: {
    app: string;
    view: string;
    params?: Record<string, string>;
    to?: string;
  }) =>
    `/_agent-native/open?app=${args.app}&view=${args.view}&designId=${args.params?.designId ?? ""}&to=${encodeURIComponent(args.to ?? "")}`,
}));

const track = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/tracking", () => ({ track }));

import action from "./generate-screens.js";

describe("generate-screens", () => {
  beforeEach(() => {
    mocks.writeAppState.mockReset();
    mocks.writeAppStateForCurrentTab.mockReset();
    mocks.assertAccess.mockReset();
    mocks.existingDesignFiles = [];
    mocks.existingDesignRows = [];
  });

  it("offsets a new batch clear of screens already on the board", async () => {
    mocks.existingDesignRows = [
      {
        data: JSON.stringify({
          canvasFrames: { f1: { x: 0, y: 0, width: 1440, height: 900 } },
        }),
      },
    ];

    const result = await action.run({
      designId: "design_123",
      prompt: "Add a settings screen",
      screens: [{ title: "Settings" }],
    });

    expect(result.targets[0]!.canvasFrame!.x).toBeGreaterThanOrEqual(1440);
  });

  it("creates an overview generation session and returns placed targets", async () => {
    const result = await action.run({
      designId: "design_123",
      prompt: "Add onboarding and empty states",
      screens: [
        { title: "Onboarding", filename: "onboarding.html" },
        { title: "Empty State" },
      ],
    });

    expect(mocks.assertAccess).toHaveBeenCalledWith(
      "design",
      "design_123",
      "editor",
    );
    expect(mocks.writeAppState).toHaveBeenNthCalledWith(
      1,
      "design-generation-session:design_123",
      expect.objectContaining({
        designId: "design_123",
        prompt: "Add onboarding and empty states",
        frames: expect.arrayContaining([
          expect.objectContaining({ status: "queued" }),
        ]),
      }),
    );
    expect(mocks.writeAppStateForCurrentTab).toHaveBeenCalledWith("navigate", {
      view: "editor",
      designId: "design_123",
      editorView: "overview",
      path: "/design/design_123?editorView=overview",
    });
    expect(result).toMatchObject({
      designId: "design_123",
      path: "/design/design_123?editorView=overview",
      targets: [
        {
          title: "Onboarding",
          filename: "onboarding.html",
          canvasFrame: expect.objectContaining({
            filename: "onboarding.html",
            x: 0,
            y: 0,
          }),
        },
        {
          title: "Empty State",
          filename: "empty-state.html",
          canvasFrame: expect.objectContaining({
            filename: "empty-state.html",
          }),
        },
      ],
    });
  });

  it("tells the fan-out to snapshot each saved file before screenshot-driven repairs", async () => {
    const result = await action.run({
      designId: "design_123",
      prompt: "Add onboarding and empty states",
      screens: [{ title: "Onboarding" }, { title: "Empty State" }],
    });

    for (const text of [result.nextRequiredAction, action.tool.description]) {
      const snapshot = text.indexOf("as `fileId` to `get-design-snapshot`");
      const repair = text.indexOf("`edit-design` searches");

      expect(text).toContain("After each `generate-design` succeeds");
      expect(text).toContain("`savedFiles[].id`");
      expect(snapshot).toBeGreaterThan(-1);
      expect(repair).toBeGreaterThan(snapshot);
      expect(text).toContain("saved snapshot");
    }
    expect(result.nextRequiredAction).toContain(
      "Generate each target with generate-design",
    );
  });

  it("plans screens without recording a generation attempt", async () => {
    track.mockReset();
    await action.run({
      designId: "design_123",
      prompt: "Add onboarding",
      screens: [{ title: "Onboarding" }, { title: "Empty State" }],
    });

    // The generate-design calls that fill these targets are the attempts; a
    // terminal event here would count every plan as a zero-file failure.
    expect(track).not.toHaveBeenCalled();
  });

  it("deep-links external hosts into overview mode", () => {
    expect(
      action.link?.({
        args: {},
        result: { designId: "design_123" },
      }),
    ).toEqual({
      url: "/_agent-native/open?app=design&view=editor&designId=design_123&to=%2Fdesign%2Fdesign_123%3FeditorView%3Doverview",
      label: "Open generation session",
      view: "editor",
    });
  });

  it("rejects variant screens without a base screen", () => {
    expect(
      action.schema.safeParse({
        designId: "design_123",
        prompt: "Explore checkout variations",
        screens: [{ title: "Variant A", role: "variant" }],
      }).success,
    ).toBe(false);

    expect(
      action.schema.safeParse({
        designId: "design_123",
        prompt: "Explore checkout variations",
        screens: [
          { title: "Checkout", role: "screen" },
          { title: "Variant A", role: "variant", variantOf: "Checkout" },
        ],
      }).success,
    ).toBe(true);
  });

  it("dedupes colliding target filenames", async () => {
    const result = await action.run({
      designId: "design_123",
      prompt: "Generate two variations of the same screen",
      screens: [
        { title: "Landing", filename: "landing.html" },
        { title: "Landing alt", filename: "landing.html" },
      ],
    });

    expect(result.targets.map((target) => target.filename)).toEqual([
      "landing.html",
      "landing-2.html",
    ]);
  });

  it("avoids target filenames that already exist in the design", async () => {
    mocks.existingDesignFiles = [{ filename: "onboarding.html" }];

    const result = await action.run({
      designId: "design_123",
      prompt: "Add another onboarding screen",
      screens: [{ title: "Onboarding" }],
    });

    expect(result.targets[0]!.filename).toBe("onboarding-2.html");
  });

  it("avoids an explicit filename that collides with an existing file", async () => {
    mocks.existingDesignFiles = [{ filename: "index.html" }];

    const result = await action.run({
      designId: "design_123",
      prompt: "Add a home screen",
      screens: [{ title: "Home", filename: "index.html" }],
    });

    expect(result.targets[0]!.filename).toBe("index-2.html");
  });

  it("rejects two screens sharing the same explicit frameId", () => {
    expect(
      action.schema.safeParse({
        designId: "design_123",
        prompt: "Build two screens",
        screens: [
          { frameId: "frame-a", title: "Landing" },
          { frameId: "frame-a", title: "Details" },
        ],
      }).success,
    ).toBe(false);
  });

  it("rejects variants anchored to another variant in the same request", () => {
    expect(
      action.schema.safeParse({
        designId: "design_123",
        prompt: "Explore checkout variations",
        screens: [
          { title: "Checkout", role: "screen" },
          { title: "Variant A", role: "variant", variantOf: "Checkout" },
          { title: "Variant B", role: "variant", variantOf: "Variant A" },
        ],
      }).success,
    ).toBe(false);
  });

  describe("device-aware canvas region sizing (B5-10)", () => {
    it("defaults an untyped screen to a desktop-sized region", async () => {
      const result = await action.run({
        designId: "design_123",
        prompt: "Build a dashboard",
        screens: [{ title: "Dashboard" }],
      });

      expect(result.targets[0]!.canvasFrame).toMatchObject({
        width: 1440,
        height: 900,
      });
    });

    it("sizes a deviceType: 'mobile' screen to a phone-width region", async () => {
      const result = await action.run({
        designId: "design_123",
        prompt: "Build a mobile onboarding flow",
        screens: [{ title: "Onboarding", deviceType: "mobile" }],
      });

      expect(result.targets[0]!.canvasFrame).toMatchObject({
        width: 390,
        height: 844,
      });
    });

    it("sizes a deviceType: 'tablet' screen to a tablet-width region", async () => {
      const result = await action.run({
        designId: "design_123",
        prompt: "Build a tablet layout",
        screens: [{ title: "Tablet view", deviceType: "tablet" }],
      });

      expect(result.targets[0]!.canvasFrame).toMatchObject({
        width: 768,
        height: 1024,
      });
    });

    it("honors explicit width/height over deviceType", async () => {
      const result = await action.run({
        designId: "design_123",
        prompt: "Build a custom-width screen",
        screens: [
          { title: "Custom", deviceType: "mobile", width: 500, height: 900 },
        ],
      });

      expect(result.targets[0]!.canvasFrame).toMatchObject({
        width: 500,
        height: 900,
      });
    });

    it("sizes each screen in a mixed batch independently, not uniformly", async () => {
      const result = await action.run({
        designId: "design_123",
        prompt: "Build a responsive flow",
        screens: [
          { title: "Phone home", deviceType: "mobile" },
          { title: "Desktop dashboard", deviceType: "desktop" },
          { title: "Tablet detail", deviceType: "tablet" },
        ],
      });

      expect(result.targets[0]!.canvasFrame).toMatchObject({ width: 390 });
      expect(result.targets[1]!.canvasFrame).toMatchObject({ width: 1440 });
      expect(result.targets[2]!.canvasFrame).toMatchObject({ width: 768 });

      const positions = result.targets.map((target) => ({
        x: target.canvasFrame!.x,
        y: target.canvasFrame!.y,
      }));
      const unique = new Set(positions.map((p) => `${p.x},${p.y}`));
      expect(unique.size).toBe(3);
    });
  });
});
