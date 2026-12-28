import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const schema = {
    designs: {
      id: "designs.id",
      data: "designs.data",
      updatedAt: "designs.updatedAt",
    },
    designShares: "designShares",
    designFiles: {
      id: "designFiles.id",
      designId: "designFiles.designId",
      filename: "designFiles.filename",
      content: "designFiles.content",
      fileType: "designFiles.fileType",
      createdAt: "designFiles.createdAt",
      updatedAt: "designFiles.updatedAt",
    },
  };

  const designSelectChain = {
    from: vi.fn(),
    where: vi.fn(),
  };
  designSelectChain.from.mockReturnValue(designSelectChain);

  const filesSelectChain = {
    from: vi.fn(),
    where: vi.fn(),
  };
  filesSelectChain.from.mockReturnValue(filesSelectChain);

  const txSelectChain = {
    from: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(),
  };
  txSelectChain.from.mockReturnValue(txSelectChain);
  txSelectChain.where.mockReturnValue(txSelectChain);

  const insertChain = { values: vi.fn() };
  const updateChain = {
    set: vi.fn(),
    where: vi.fn(),
  };
  updateChain.set.mockReturnValue(updateChain);

  const deleteChain = { where: vi.fn() };

  const txUpdateChain = {
    set: vi.fn(),
    where: vi.fn(),
  };
  txUpdateChain.set.mockReturnValue(txUpdateChain);

  const tx = {
    select: vi.fn(() => filesSelectChain),
    insert: vi.fn(() => insertChain),
    delete: vi.fn(() => deleteChain),
    update: vi.fn(() => txUpdateChain),
    execute: vi.fn().mockResolvedValue({ rows: [] }),
  };

  const db = {
    select: vi.fn(() => ({
      from: (table: unknown) =>
        table === schema.designs ? designSelectChain : filesSelectChain,
    })),
    insert: vi.fn(() => insertChain),
    update: vi.fn(() => updateChain),
    delete: vi.fn(() => deleteChain),
    transaction: vi.fn(async (callback) => callback(tx)),
  };

  return {
    schema,
    db,
    tx,
    designSelectChain,
    filesSelectChain,
    txSelectChain,
    insertChain,
    updateChain,
    deleteChain,
    txUpdateChain,
    writeAppState: vi.fn(),
    writeAppStateForCurrentTab: vi.fn(),
    deleteAppState: vi.fn(),
    assertAccess: vi.fn(),
    accessFilter: vi.fn(() => ({ access: true })),
    seedFromText: vi.fn(),
    hasCollabState: vi.fn(),
    applyText: vi.fn(),
    eq: vi.fn((left, right) => ({ left, right })),
    and: vi.fn((...conditions) => ({ conditions })),
    inArray: vi.fn((column, values) => ({ column, values })),
    nanoid: vi.fn(),
    designData: {} as Record<string, unknown>,
    mutateDesignData: vi.fn(),
  };
});

vi.mock("@agent-native/core/application-state", () => ({
  writeAppState: mocks.writeAppState,
  writeAppStateForCurrentTab: mocks.writeAppStateForCurrentTab,
  deleteAppState: mocks.deleteAppState,
}));

vi.mock("@agent-native/core/collab", () => ({
  applyText: mocks.applyText,
  hasCollabState: mocks.hasCollabState,
  seedFromText: mocks.seedFromText,
}));

vi.mock("@agent-native/core/sharing", () => ({
  accessFilter: mocks.accessFilter,
  assertAccess: mocks.assertAccess,
  registerShareableResource: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  buildDeepLink: (args: {
    app: string;
    view: string;
    params?: Record<string, string>;
    to?: string;
  }) =>
    `/_agent-native/open?app=${args.app}&view=${args.view}&designId=${args.params?.designId ?? ""}&to=${encodeURIComponent(args.to ?? "")}`,
}));

vi.mock("drizzle-orm", () => ({
  and: mocks.and,
  eq: mocks.eq,
  inArray: mocks.inArray,
  sql: vi.fn((strings, ...values) => ({ strings, values })),
}));

const track = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/tracking", () => ({ track }));

vi.mock("nanoid", () => ({
  nanoid: mocks.nanoid,
}));

vi.mock("../server/db/index.js", () => ({
  getDb: () => mocks.db,
  schema: mocks.schema,
}));

vi.mock("../server/lib/design-data-mutation.js", () => ({
  mutateDesignData: mocks.mutateDesignData,
}));

import {
  executeAgentToolCall,
  type ActionEntry,
} from "../../../packages/core/src/agent/production-agent.js";
import { variantPickFromGuidedSubmit } from "../app/lib/design-funnel-tracking.js";
import { DESIGN_HTML_INTEGRITY_ERROR_CODE } from "../shared/html-integrity.js";
import {
  MAX_SANE_FRAME_ASPECT_RATIO,
  MAX_SANE_FRAME_DIMENSION_PX,
} from "../shared/responsive-frame-layout.js";
import action from "./present-design-variants.js";

function guidedQuestionsPayload<T>(): T {
  const call = mocks.writeAppStateForCurrentTab.mock.calls.find(
    ([key]: [string]) => key === "guided-questions",
  );
  if (!call) throw new Error("guided-questions was never written");
  return call[1] as T;
}

describe("present-design-variants", () => {
  it("rejects multiple exact canvas sizes before writing variants", async () => {
    await expect(
      action.run({
        designId: "design_123",
        prompt: "Create a 300x250 ad and a 728x90 leaderboard",
        variants: [
          {
            id: "ad",
            label: "Ad",
            content: "<!doctype html><html><body>Ad</body></html>",
          },
          {
            id: "leaderboard",
            label: "Leaderboard",
            content: "<!doctype html><html><body>Leaderboard</body></html>",
          },
        ],
      }),
    ).rejects.toThrow("Use one exact canvas size per Design action call");

    expect(mocks.db.insert).not.toHaveBeenCalled();
    expect(mocks.mutateDesignData).not.toHaveBeenCalled();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.designData = {};
    mocks.mutateDesignData.mockImplementation(
      async (options: {
        mutate: (
          current: Record<string, unknown>,
          context: { updatedAt: string },
        ) => Record<string, unknown>;
        isApplied: (current: Record<string, unknown>) => boolean;
      }) => {
        const updatedAt = "2026-07-09T00:00:00.000Z";
        mocks.designData = options.mutate(mocks.designData, { updatedAt });
        expect(options.isApplied(mocks.designData)).toBe(true);
        return { data: mocks.designData, updatedAt };
      },
    );
    mocks.filesSelectChain.where.mockResolvedValue([]);
    mocks.designSelectChain.where.mockImplementation(() =>
      Promise.resolve([{ data: JSON.stringify(mocks.designData) }]),
    );
    mocks.deleteChain.where.mockResolvedValue(undefined);
    mocks.insertChain.values.mockResolvedValue(undefined);
    mocks.updateChain.where.mockResolvedValue(undefined);
    mocks.txUpdateChain.where.mockResolvedValue(undefined);
    mocks.hasCollabState.mockResolvedValue(false);
    mocks.seedFromText.mockResolvedValue(undefined);
    mocks.deleteAppState.mockResolvedValue(true);
    mocks.nanoid.mockReset();
    mocks.nanoid
      .mockReturnValueOnce("variant-set-1")
      .mockReturnValueOnce("file-a")
      .mockReturnValueOnce("file-b")
      .mockReturnValueOnce("file-c");
  });

  it("rejects different exact canvas sizes before writing variants", async () => {
    await expect(
      action.run({
        designId: "design_123",
        prompt: "Create a 300x250 ad and a 728x90 leaderboard",
        variants: [
          { id: "one", label: "One" },
          { id: "two", label: "Two" },
        ],
      }),
    ).rejects.toThrow("Use one exact canvas size per Design action call");

    expect(mocks.insertChain.values).not.toHaveBeenCalled();
    expect(mocks.mutateDesignData).not.toHaveBeenCalled();
  });

  it("rejects unsupported exact dimensions before writing variants", async () => {
    await expect(
      action.run({
        designId: "design_123",
        prompt: `Create a poster at exactly 100000x${Math.ceil(100000 / (MAX_SANE_FRAME_ASPECT_RATIO + 1))} pixels`,
        variants: [
          { id: "one", label: "One" },
          { id: "two", label: "Two" },
        ],
      }),
    ).rejects.toThrow(`limit of ${MAX_SANE_FRAME_ASPECT_RATIO}:1`);

    expect(mocks.insertChain.values).not.toHaveBeenCalled();
    expect(mocks.mutateDesignData).not.toHaveBeenCalled();
  });

  it("keeps fallback direction screens fluid on narrow viewports", async () => {
    await action.run({
      designId: "design_123",
      prompt: "Explore a mobile task manager direction",
      variants: [
        { id: "mobile", label: "Mobile direction" },
        { id: "mobile-alt", label: "Mobile direction alt" },
      ],
    });

    const inserted = mocks.insertChain.values.mock.calls[0]![0] as {
      content: string;
    };
    expect(inserted.content).toContain(
      "@media (max-width: 900px) { body { width: 100%; max-width: 390px; overflow-x: hidden; overflow-y: auto; } .shell { grid-template-columns: 1fr;",
    );
    expect(inserted.content).toContain(
      ".shell { box-sizing: border-box; width: 100%; max-width: 390px;",
    );
    expect(inserted.content).toContain(
      ".board { grid-template-columns: 1fr; }",
    );
  });

  it("writes variants as overview screens and asks the user with chat buttons", async () => {
    const result = await action.run({
      designId: "design_123",
      prompt: "Pick a calmer mobile direction",
      variants: [
        {
          id: "pure-white",
          label: "Pure White",
          content:
            "<!doctype html><style>.app{max-width:390px;min-height:844px}</style><div class='app'>One</div>",
        },
        {
          id: "soft-cards",
          label: "Soft Cards",
          width: 390,
          height: 844,
          content: "<!doctype html><html><body>Two</body></html>",
        },
        {
          id: "ink-line",
          label: "Ink & Line",
          content: "<!doctype html><html><body>Three</body></html>",
        },
      ],
    });

    expect(mocks.assertAccess).toHaveBeenCalledWith(
      "design",
      "design_123",
      "editor",
    );
    expect(mocks.accessFilter).toHaveBeenCalledWith(
      mocks.schema.designs,
      mocks.schema.designShares,
    );
    expect(mocks.insertChain.values).toHaveBeenCalledTimes(3);
    expect(mocks.insertChain.values).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        id: "file-a",
        filename: "variant-pure-white.html",
        content: expect.stringContaining("One"),
      }),
    );
    expect(mocks.seedFromText).toHaveBeenCalledWith(
      "file-a",
      expect.stringContaining("One"),
    );

    expect(mocks.writeAppStateForCurrentTab).toHaveBeenCalledWith("navigate", {
      view: "editor",
      designId: "design_123",
      editorView: "overview",
      path: "/design/design_123?editorView=overview",
    });
    expect(mocks.writeAppStateForCurrentTab).toHaveBeenCalledWith(
      "guided-questions",
      expect.objectContaining({
        title: "Pick a calmer mobile direction",
        submitMessage: expect.stringContaining("selected screen"),
        questions: [
          expect.objectContaining({
            id: "variant",
            submitOnSelect: false,
            allowOther: false,
            options: [
              expect.objectContaining({ label: "Pure White" }),
              expect.objectContaining({ label: "Soft Cards" }),
              expect.objectContaining({ label: "Ink & Line" }),
            ],
          }),
        ],
      }),
    );
    const skipPayload = guidedQuestionsPayload<{
      submitContext?: string;
      skipMessage?: string;
    }>();
    expect(skipPayload.submitContext).toContain(
      "Pick a calmer mobile direction",
    );
    expect(skipPayload.submitContext).not.toContain(
      "Expand the kept direction",
    );
    expect(skipPayload.skipMessage).toBe("None of these directions are right.");
    const guidedQuestions = guidedQuestionsPayload<{
      submitMessage: string;
      questions: Array<{
        options: Array<{ label: string; value: string }>;
      }>;
    }>();
    expect(guidedQuestions.questions[0]?.options[0]?.value).toContain(
      "Expand the kept direction into that, not into a generic version of it.",
    );
    expect(guidedQuestions.submitMessage).not.toContain(
      "Expand the kept direction",
    );
    expect(guidedQuestions.submitMessage).toContain("selected screen");
    expect(guidedQuestions.submitMessage).toContain("same screen");
    expect(guidedQuestions.submitMessage).toContain(
      "clean up each other variant screen at most once",
    );
    expect(guidedQuestions.submitMessage).toContain(
      "exact file ids and tool instructions in the selected answer",
    );
    expect(guidedQuestions.submitMessage).toContain("requested app/product UI");
    expect(guidedQuestions.submitMessage).toContain("complete but compact");
    expect(guidedQuestions.submitMessage).toContain("primary workflow");
    expect(guidedQuestions.submitMessage).toContain(
      "must not be a direction board",
    );
    expect(guidedQuestions.submitMessage).toContain(
      "Do not repeat cleanup/read cycles",
    );
    expect(guidedQuestions.submitMessage).not.toContain("delete-file");
    expect(guidedQuestions.submitMessage).toContain(
      "stop after the first successful screen update",
    );
    const firstOption = guidedQuestions.questions[0]?.options[0];
    expect(firstOption?.value).toContain("get-design-snapshot");
    expect(firstOption?.value).toContain(
      "Delete each other variant screen at most once",
    );
    expect(firstOption?.value).toContain("get-design-snapshot exactly once");
    expect(firstOption?.value).toContain("fileId file-a");
    expect(firstOption?.value).toContain("edit-design with fileId file-a");
    expect(firstOption?.value).toContain('mode "replace-file"');
    expect(firstOption?.value).toContain(
      "replace the representative direction screen",
    );
    expect(firstOption?.value).toContain("complete but compact");
    expect(firstOption?.value).toContain("primary workflow");
    expect(firstOption?.value).toContain("actual usable UI requested");
    expect(firstOption?.value).toContain("not a direction board");
    expect(firstOption?.value).toContain("bounded single-file pass");
    expect(firstOption?.value).toContain(
      "do not repeat delete/snapshot cycles",
    );
    expect(firstOption?.value).toContain(
      "Do not call generate-design after this variant pick",
    );
    expect(firstOption?.value).toContain(
      "Stop after the first successful edit-design save",
    );
    expect(mocks.deleteAppState).toHaveBeenCalledWith("design-variants");

    const data = mocks.designData;
    expect(data.canvasFrames).toMatchObject({
      "file-a": { x: 0, y: 0, width: 390, height: 844 },
      "file-b": { x: 486, y: 0, width: 390, height: 844 },
      "file-c": { x: 972, y: 0, width: 1440, height: 900 },
    });
    expect(data.breakpointSet).toMatchObject({
      breakpoints: [expect.objectContaining({ label: "Mobile", widthPx: 390 })],
    });
    expect(
      (data.breakpointSet as { breakpoints: unknown[] }).breakpoints,
    ).toHaveLength(1);
    expect(data.screenMetadata["file-a"]).toMatchObject({
      title: "Pure White",
      width: 390,
      height: 844,
      variantSetId: "variant-set-1",
    });
    expect(data.designVariantSets["variant-set-1"].screens).toHaveLength(3);

    expect(result).toMatchObject({
      designId: "design_123",
      variantSetId: "variant-set-1",
      count: 3,
      path: "/design/design_123?editorView=overview",
      screens: expect.arrayContaining([
        expect.objectContaining({
          id: "file-a",
          label: "Pure White",
          width: 390,
          height: 844,
        }),
      ]),
    });
    for (const instructions of [
      result.nextRequiredAction,
      result.fallbackInstructions,
    ]) {
      expect(instructions).toContain("Use the inline picker if it is visible");
      expect(instructions).toContain(
        "share the overview link and screen names in your reply and ask the user to choose one by name",
      );
      expect(instructions).toContain(
        "End this turn without editing or deleting any screens. Only after an explicit choice, delete",
      );
    }
    expect(result.nextRequiredAction).toContain("get-design-snapshot");
    expect(result.nextRequiredAction).toContain(
      "delete each unchosen variant screen with delete-file at most once",
    );
    expect(result.nextRequiredAction).toContain(
      "call get-design-snapshot exactly once",
    );
    expect(result.nextRequiredAction).toContain("fileId");
    expect(result.nextRequiredAction).toContain("edit-design");
    expect(result.nextRequiredAction).toContain('mode "replace-file"');
    expect(result.nextRequiredAction).toContain("complete but compact");
    expect(result.nextRequiredAction).toContain("primary workflow");
    expect(result.nextRequiredAction).toContain(
      "Do not leave a direction board",
    );
    expect(result.nextRequiredAction).toContain(
      "Do not repeat delete/snapshot cycles",
    );
    expect(result.nextRequiredAction).toContain(
      "Do not call generate-design after a variant pick",
    );
    expect(result.nextRequiredAction).toContain("bounded pass");
    for (const instruction of [
      firstOption.value,
      result.nextRequiredAction,
      result.fallbackInstructions,
    ]) {
      expect(instruction).toContain(
        "Only if edit-design explicitly rejects the first batch and confirms no edits were saved",
      );
      expect(instruction).toContain(
        "get-design-snapshot once more for the same kept fileId",
      );
      expect(instruction).toContain(
        "retry the entire rejected batch once with unique context",
      );
      expect(instruction).toContain(
        "Never repeat cleanup or retry an uncertain write",
      );
    }
  });

  it("preserves exact prompt dimensions and suppresses generated breakpoints", async () => {
    mocks.designData = {
      breakpointSet: {
        id: "existing",
        breakpoints: [{ id: "mobile", label: "Mobile", widthPx: 390 }],
      },
    };

    const result = await action.run({
      designId: "design_123",
      prompt: "Create a poster with exact dimensions 2400x3200 pixels",
      variants: [
        {
          id: "a",
          label: "Warm",
          width: MAX_SANE_FRAME_DIMENSION_PX + 1,
          height: MAX_SANE_FRAME_DIMENSION_PX + 1,
          content: "<!doctype html><html><body>Warm</body></html>",
        },
        {
          id: "b",
          label: "Cool",
          content: "<!doctype html><html><body>Cool</body></html>",
        },
      ],
    });

    expect(result.screens).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "file-a", width: 2400, height: 3200 }),
        expect.objectContaining({ id: "file-b", width: 2400, height: 3200 }),
      ]),
    );
    expect(mocks.designData.canvasFrames).toMatchObject({
      "file-a": { width: 2400, height: 3200 },
      "file-b": { width: 2400, height: 3200 },
    });
    const metadata = mocks.designData.screenMetadata as Record<
      string,
      Record<string, unknown>
    >;
    expect(metadata["file-a"]).toMatchObject({
      width: 2400,
      height: 3200,
      breakpointWidths: [],
      heightPinned: true,
      heightMode: "fixed",
    });
    expect(mocks.designData.breakpointSet).toMatchObject({ id: "existing" });
  });

  it("bounds variant-supplied dimensions to supported frame geometry", async () => {
    const result = await action.run({
      designId: "design_123",
      variants: [
        {
          id: "a",
          label: "Wide",
          width: MAX_SANE_FRAME_DIMENSION_PX + 1,
          height: 1,
          content: "<!doctype html><html><body>Wide</body></html>",
        },
        {
          id: "b",
          label: "Tall",
          width: MAX_SANE_FRAME_DIMENSION_PX + 1,
          height: MAX_SANE_FRAME_DIMENSION_PX + 1,
          content: "<!doctype html><html><body>Tall</body></html>",
        },
      ],
    });

    expect(result.screens).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          width: MAX_SANE_FRAME_DIMENSION_PX,
          height: MAX_SANE_FRAME_DIMENSION_PX / MAX_SANE_FRAME_ASPECT_RATIO,
        }),
      ]),
    );
    expect(mocks.designData.canvasFrames).toMatchObject({
      "file-a": {
        width: MAX_SANE_FRAME_DIMENSION_PX,
        height: MAX_SANE_FRAME_DIMENSION_PX / MAX_SANE_FRAME_ASPECT_RATIO,
      },
      "file-b": {
        width: MAX_SANE_FRAME_DIMENSION_PX,
        height: MAX_SANE_FRAME_DIMENSION_PX,
      },
    });
  });

  it("requires complete variant content for an exact-size prompt", async () => {
    await expect(
      action.run({
        designId: "design_123",
        prompt: "Create an email header at 1200x400",
        variants: [
          { id: "a", label: "Warm" },
          { id: "b", label: "Cool" },
        ],
      }),
    ).rejects.toThrow("requires complete self-contained HTML");
  });

  it("requires variant HTML when the turn has a model-visible image attachment", async () => {
    await expect(
      action.run(
        {
          designId: "design_123",
          prompt: "Pick a direction",
          variants: [
            { id: "a", label: "Warm" },
            { id: "b", label: "Cool" },
          ],
        },
        {
          caller: "tool",
          attachments: [
            {
              type: "image",
              name: "inspiration.png",
              contentType: "image/png",
            },
          ],
        },
      ),
    ).rejects.toThrow(
      "Every variant must include complete HTML when an image attachment is present",
    );

    expect(mocks.insertChain.values).not.toHaveBeenCalled();
  });

  it("keeps the brief's exact artwork size when the caption is generic", async () => {
    const result = await action.run({
      designId: "design_123",
      prompt: "Pick a direction",
      brief: "Create a LinkedIn ad for our launch",
      fixedCanvas: false,
      variants: [
        {
          id: "a",
          label: "Editorial",
          width: 1440,
          height: 900,
          content: "<!doctype html><html><body>Editorial ad</body></html>",
        },
        {
          id: "b",
          label: "Bold",
          width: 1440,
          height: 900,
          content: "<!doctype html><html><body>Bold ad</body></html>",
        },
      ],
    });

    expect(
      result.screens.map(({ width, height }) => ({ width, height })),
    ).toEqual([
      { width: 1200, height: 627 },
      { width: 1200, height: 627 },
    ]);
    expect(mocks.designData.breakpointSet).toBeUndefined();
    expect(mocks.designData.screenMetadata).toMatchObject({
      "file-a": { width: 1200, height: 627, breakpointWidths: [] },
      "file-b": { width: 1200, height: 627, breakpointWidths: [] },
    });
    expect(mocks.designData.designVariantSets).toMatchObject({
      "variant-set-1": {
        prompt: "Pick a direction",
        brief: "Create a LinkedIn ad for our launch",
      },
    });
  });

  it("pins variant artwork height when the fixed brief has no size", async () => {
    const result = await action.run({
      designId: "design_123",
      prompt: "Pick a direction",
      brief: "Create an ad for our launch",
      fixedCanvas: false,
      variants: [
        {
          id: "a",
          label: "Editorial",
          width: 728,
          height: 90,
          content: "<!doctype html><html><body>Editorial</body></html>",
        },
        {
          id: "b",
          label: "Bold",
          width: 728,
          height: 90,
          content: "<!doctype html><html><body>Bold</body></html>",
        },
      ],
    });

    expect(
      result.screens.map(({ width, height }) => ({ width, height })),
    ).toEqual([
      { width: 728, height: 90 },
      { width: 728, height: 90 },
    ]);
    expect(mocks.designData.screenMetadata).toMatchObject({
      "file-a": {
        width: 728,
        height: 90,
        breakpointWidths: [],
        heightPinned: true,
        heightMode: "fixed",
      },
      "file-b": {
        width: 728,
        height: 90,
        breakpointWidths: [],
        heightPinned: true,
        heightMode: "fixed",
      },
    });
  });

  it("does not infer fixed canvas intent from variant labels or feature bullets", async () => {
    const result = await action.run({
      designId: "design_123",
      prompt: "Pick a direction",
      brief: "Create a poster for the conference",
      fixedCanvas: false,
      variants: [
        {
          id: "a",
          label: "Mobile app avatar header",
          features: ["Mobile dashboard", "responsive navigation"],
          content: "<!doctype html><html><body>Option A</body></html>",
        },
        {
          id: "b",
          label: "Desktop overview",
          content: "<!doctype html><html><body>Option B</body></html>",
        },
      ],
    });

    expect(
      result.screens.map(({ width, height }) => ({ width, height })),
    ).toEqual([
      { width: 1440, height: 900 },
      { width: 1440, height: 900 },
    ]);
    expect(mocks.designData.breakpointSet).toBeUndefined();
    expect(mocks.designData.screenMetadata).toMatchObject({
      "file-a": { width: 1440, height: 900, breakpointWidths: [] },
      "file-b": { width: 1440, height: 900, breakpointWidths: [] },
    });
  });

  it("does not reserve responsive space for JSX support files", async () => {
    mocks.filesSelectChain.where.mockResolvedValue([
      {
        id: "support",
        designId: "design_123",
        filename: "support.jsx",
        fileType: "jsx",
        content: "export default function Support() {}",
      },
    ]);
    mocks.designData = {
      breakpointSet: {
        id: "responsive",
        breakpoints: [{ id: "mobile", label: "Mobile", widthPx: 390 }],
      },
      canvasFrames: {
        support: { x: 0, y: 0, width: 1440, height: 100 },
      },
    };

    await action.run({
      designId: "design_123",
      prompt: "Pick a direction",
      variants: [
        { id: "a", label: "A", content: "<!doctype html><div>A</div>" },
        { id: "b", label: "B", content: "<!doctype html><div>B</div>" },
      ],
    });

    const frames = mocks.designData.canvasFrames as Record<
      string,
      { y: number }
    >;
    expect(frames["file-a"]?.y).toBe(100 + 96);
  });
  // oracle-change: Design Systems removed from Design; its assertions no longer apply

  it("keeps an existing screen intact when a generated filename collides", async () => {
    mocks.filesSelectChain.where.mockResolvedValue([
      {
        id: "existing-screen",
        designId: "design_123",
        filename: "variant-pure-white.html",
        content: "<!doctype html><html><body>Keep me</body></html>",
        fileType: "html",
      },
    ]);

    await action.run({
      designId: "design_123",
      variants: [
        {
          id: "pure-white",
          label: "Pure White",
          content: "<!doctype html><html><body>New one</body></html>",
        },
        {
          id: "soft-cards",
          label: "Soft Cards",
          content: "<!doctype html><html><body>Two</body></html>",
        },
      ],
    });

    expect(mocks.insertChain.values).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        id: "file-a",
        filename: "variant-pure-white-2.html",
        content: expect.stringContaining("New one"),
      }),
    );
    expect(mocks.insertChain.values).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        id: "file-b",
        filename: "variant-soft-cards.html",
        content: expect.stringContaining("Two"),
      }),
    );
    expect(mocks.updateChain.set).not.toHaveBeenCalled();
    expect(mocks.seedFromText).toHaveBeenCalledWith(
      "file-a",
      expect.stringContaining("New one"),
    );
  });

  it("accepts 2-5 variants for the board choice flow", () => {
    const variant = (n: number) => ({
      id: `v${n}`,
      label: `V${n}`,
      content: `<html>${n}</html>`,
    });
    const withVariants = (count: number) => ({
      designId: "design_123",
      variants: Array.from({ length: count }, (_, i) => variant(i + 1)),
    });

    expect(action.schema.safeParse(withVariants(2)).success).toBe(true);
    expect(action.schema.safeParse(withVariants(3)).success).toBe(true);
    expect(action.schema.safeParse(withVariants(5)).success).toBe(true);
    expect(action.schema.safeParse(withVariants(1)).success).toBe(false);
    expect(action.schema.safeParse(withVariants(6)).success).toBe(false);
  });

  it("can render compact variants from direction summaries without inline HTML", async () => {
    await action.run({
      designId: "design_123",
      prompt: "Dark todo app with board, list, calendar, and keyboard flow",
      variants: [
        {
          id: "glass",
          label: "Glass Command Center",
          description: "Frosted panels, cyan accents, and airy kanban density.",
          accentColor: "#06b6d4",
          features: ["Board view", "Priority chips", "Keyboard hints"],
        },
        {
          id: "terminal",
          label: "Terminal Focus",
          description:
            "Dense monospace workflow with high-contrast focus cues.",
          accentColor: "#22c55e",
        },
      ],
    });

    expect(mocks.insertChain.values).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        filename: "variant-glass-command-center.html",
        content: expect.stringContaining("Glass Command Center"),
      }),
    );
    expect(mocks.insertChain.values).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        filename: "variant-terminal-focus.html",
        content: expect.stringContaining("Terminal Focus"),
      }),
    );
    expect(mocks.seedFromText).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringContaining("Keyboard hints"),
    );
  });

  it("requires complete HTML when a prompt specifies a product surface and layout", async () => {
    await expect(
      action.run({
        designId: "design_123",
        prompt:
          "S1MOS Overview dashboard with the supplied reference and a 12-col grid spec",
        variants: [
          {
            id: "calm",
            label: "Calm Operator",
            description: "A quiet operations dashboard.",
          },
          {
            id: "signal",
            label: "Signal Console",
            description: "A denser operations dashboard.",
          },
        ],
      }),
    ).rejects.toThrow("requires complete self-contained HTML");

    expect(mocks.db.delete).not.toHaveBeenCalled();
    expect(mocks.insertChain.values).not.toHaveBeenCalled();
    expect(mocks.mutateDesignData).not.toHaveBeenCalled();
  });

  it("spaces desktop directions by their whole painted row, not just the primary frame", async () => {
    await action.run({
      designId: "design_123",
      prompt: "Landing page for a Super Mario game",
      variants: [
        { id: "retro", label: "Classic 8-Bit Retro" },
        { id: "modern", label: "Modern 3D" },
        { id: "comic", label: "Comic Poster" },
      ],
    });

    const data = mocks.designData;
    expect(Object.values(data.canvasFrames).map((frame) => frame.x)).toEqual([
      0, 1950, 3900,
    ]);
    expect(
      Object.values(data.canvasFrames).map((frame) => frame.width),
    ).toEqual([1440, 1440, 1440]);
  });

  // GPT-6 Luna pads every boolean it isn't using with `false`.
  it("keeps app directions responsive when fixedCanvas is false", async () => {
    await action.run({
      designId: "design_123",
      prompt: "Landing page for a Super Mario game",
      fixedCanvas: false,
      variants: [
        { id: "retro", label: "Classic 8-Bit Retro" },
        { id: "modern", label: "Modern 3D" },
      ],
    });

    expect(mocks.designData.breakpointSet).toMatchObject({
      id: "generated-responsive",
    });
    expect(mocks.designData.screenMetadata["file-a"]).not.toHaveProperty(
      "breakpointWidths",
    );
  });

  it("makes every direction one fixed canvas when fixedCanvas is true", async () => {
    await action.run({
      designId: "design_123",
      prompt: "Landing page for a Super Mario game",
      fixedCanvas: true,
      variants: [
        { id: "retro", label: "Classic 8-Bit Retro" },
        { id: "modern", label: "Modern 3D" },
      ],
    });

    expect(mocks.designData.breakpointSet).toBeUndefined();
    expect(mocks.designData.screenMetadata).toMatchObject({
      "file-a": { breakpointWidths: [] },
      "file-b": { breakpointWidths: [] },
    });
  });

  it("runs a call padded with null and empty lists as sent", async () => {
    const unused = {
      description: null,
      accentColor: null,
      features: [],
      content: null,
      width: null,
      height: null,
    };
    const result = await executeAgentToolCall({
      actions: {
        "present-design-variants": action as unknown as ActionEntry,
      },
      name: "present-design-variants",
      callId: "padded-by-model",
      input: {
        designId: "design_123",
        prompt: "Landing page for a Super Mario game",
        brief: null,
        fixedCanvas: false,
        deleteSupersededSetIds: [],
        variants: [
          { id: "retro", label: "Classic 8-Bit Retro", ...unused },
          { id: "modern", label: "Modern 3D", ...unused },
        ],
      },
    });

    expect(result.status).toBe("completed");
    expect(Object.keys(mocks.designData.screenMetadata)).toHaveLength(2);
    expect(mocks.designData.breakpointSet).toMatchObject({
      id: "generated-responsive",
    });
    expect(mocks.tx.delete).not.toHaveBeenCalled();
  });

  it("reserves every breakpoint the design already has", async () => {
    mocks.designData.breakpointSet = {
      id: "existing",
      breakpoints: [
        { id: "m", label: "Mobile", widthPx: 390 },
        { id: "t", label: "Tablet", widthPx: 768 },
        { id: "d", label: "Desktop", widthPx: 1440 },
      ],
    };

    await action.run({
      designId: "design_123",
      prompt: "Landing page for a Super Mario game",
      variants: [
        { id: "retro", label: "Classic 8-Bit Retro" },
        { id: "modern", label: "Modern 3D" },
      ],
    });

    expect(
      Object.values(mocks.designData.canvasFrames).map((f) => f.x),
    ).toEqual([0, 2742]);
  });

  it("reserves the full responsive height before starting a new row", async () => {
    mocks.designData.breakpointSet = {
      id: "existing",
      breakpoints: [
        { id: "mobile", widthPx: 390 },
        { id: "tablet", widthPx: 768 },
        { id: "desktop", widthPx: 1440 },
      ],
    };
    mocks.nanoid.mockReset();
    mocks.nanoid
      .mockReturnValueOnce("responsive-set")
      .mockReturnValueOnce("responsive-a")
      .mockReturnValueOnce("responsive-b")
      .mockReturnValueOnce("responsive-c")
      .mockReturnValueOnce("responsive-d")
      .mockReturnValueOnce("responsive-e");

    await action.run({
      designId: "design_123",
      variants: Array.from({ length: 5 }, (_, index) => ({
        id: `responsive-${index}`,
        label: `Responsive ${index}`,
        width: 390,
        height: 844,
        content: "<!doctype html><html><body>Variant</body></html>",
      })),
    });

    const frames = mocks.designData.canvasFrames as Record<
      string,
      { x: number; y: number; width: number; height: number }
    >;
    expect(frames["responsive-a"]!.y).toBe(0);
    expect(frames["responsive-c"]!.y).toBe(0);
    expect(frames["responsive-d"]!.y).toBeCloseTo(96 + (1440 * 844) / 390);
    expect(frames["responsive-e"]!.y).toBe(frames["responsive-d"]!.y);
  });

  it("renders compact fallback variants from non-todo mobile direction data", async () => {
    await action.run({
      designId: "design_123",
      prompt:
        "Mobile recipe planner with pantry scanning, meal prep, shopping lists, and nutrition summaries",
      variants: [
        {
          id: "pantry",
          label: "Pantry Scanner",
          description:
            "A handheld-first recipe flow centered on scanning ingredients.",
          width: 390,
          height: 844,
          features: ["Pantry scanning", "Meal prep", "Shopping lists"],
        },
        {
          id: "nutrition",
          label: "Nutrition Coach",
          description: "A coaching direction for macros and weekly planning.",
          width: 390,
          height: 844,
          features: ["Macro summary", "Weekly plan", "Grocery sync"],
        },
      ],
    });

    const firstContent = (
      mocks.insertChain.values.mock.calls[0]?.[0] as {
        content: string;
      }
    ).content;
    expect(firstContent).toContain("Pantry Scanner");
    expect(firstContent).toContain("Pantry scanning");
    expect(firstContent).toContain("Mobile recipe planner");
    expect(firstContent).toContain("width: 390px");
    expect(firstContent).not.toContain("Finalize launch checklist");

    const data = mocks.designData;
    expect(Object.values(data.canvasFrames)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ width: 390, height: 844 }),
        expect.objectContaining({ width: 390, height: 844 }),
      ]),
    );
  });

  it("does not let prompt text resize provided desktop HTML variants", async () => {
    const result = await action.run({
      designId: "design_123",
      prompt:
        "Mobile analytics companion with a compact summary view and push alerts",
      variants: [
        {
          id: "desktop-command",
          label: "Desktop Command Center",
          content:
            "<!doctype html><style>.app{width:1280px;min-height:900px}</style><div class='app'>Desktop analytics</div>",
        },
        {
          id: "mobile-summary",
          label: "Mobile Summary",
          description: "Phone-first glanceable KPI cards.",
          features: ["KPI cards", "Push alerts"],
        },
      ],
    });

    expect(
      result.screens.find(
        (screen) => screen.label === "Desktop Command Center",
      ),
    ).toMatchObject({ width: 1280, height: 900 });
    expect(
      result.screens.find((screen) => screen.label === "Mobile Summary"),
    ).toMatchObject({ width: 390, height: 844 });
  });

  it("deep-links external hosts into overview mode", () => {
    expect(
      action.link?.({
        args: {},
        result: { designId: "design_123" },
      }),
    ).toEqual({
      url: "/_agent-native/open?app=design&view=editor&designId=design_123&to=%2Fdesign%2Fdesign_123%3FeditorView%3Doverview",
      label: "Open screen overview",
      view: "editor",
    });
  });

  it("stamps missing data-agent-native-node-id attributes on every persisted variant", async () => {
    await action.run({
      designId: "design_123",
      prompt: "Explore two directions",
      variants: [
        {
          id: "provided-html",
          label: "Provided HTML",
          content: "<main><button>Buy</button></main>",
        },
        {
          id: "generated-fallback",
          label: "Generated Fallback",
          description: "A fallback representative screen.",
        },
      ],
    });

    expect(mocks.insertChain.values).toHaveBeenCalledTimes(2);
    const providedInsert = mocks.insertChain.values.mock.calls[0]![0] as {
      content: string;
    };
    const fallbackInsert = mocks.insertChain.values.mock.calls[1]![0] as {
      content: string;
    };

    expect(providedInsert.content).toContain("data-agent-native-node-id");
    expect(providedInsert.content).toContain("<button");
    expect(providedInsert.content).toContain(">Buy<");

    expect(fallbackInsert.content).toContain("data-agent-native-node-id");
  });

  it("surfaces an unexpected duplicate insert from the locked transaction", async () => {
    mocks.nanoid.mockReset();
    mocks.nanoid
      .mockReturnValueOnce("variant-set-1")
      .mockReturnValueOnce("file-a");

    mocks.insertChain.values
      .mockImplementationOnce(() => {
        throw Object.assign(
          new Error(
            'duplicate key value violates unique constraint "design_files_design_filename_unique_idx"',
          ),
          { code: "23505" },
        );
      })
      .mockResolvedValue(undefined);

    await expect(
      action.run({
        designId: "design_123",
        variants: [
          {
            id: "pure-white",
            label: "Pure White",
            content: "<!doctype html><html><body>One</body></html>",
          },
          {
            id: "soft-cards",
            label: "Soft Cards",
            content: "<!doctype html><html><body>Two</body></html>",
          },
        ],
      }),
    ).rejects.toThrow("duplicate key value");

    expect(mocks.insertChain.values).toHaveBeenCalledTimes(1);
    expect(mocks.seedFromText).not.toHaveBeenCalled();
  });

  it("propagates a non-conflict insert error immediately without retrying", async () => {
    mocks.insertChain.values.mockImplementationOnce(() => {
      throw new Error("connection terminated unexpectedly");
    });

    await expect(
      action.run({
        designId: "design_123",
        variants: [
          { id: "a", label: "A", content: "<html>A</html>" },
          { id: "b", label: "B", content: "<html>B</html>" },
        ],
      }),
    ).rejects.toThrow("connection terminated unexpectedly");

    expect(mocks.insertChain.values).toHaveBeenCalledTimes(1);
  });

  it("never deletes a possibly-picked previous variant set by default; it only marks it superseded", async () => {
    mocks.designData = {
      canvasFrames: {
        "old-file-a": { x: 0, y: 0, width: 390, height: 844, z: 0 },
        "old-file-b": { x: 500, y: 0, width: 390, height: 844, z: 1 },
        "kept-screen": { x: 0, y: 900, width: 1280, height: 900, z: 0 },
      },
      screenMetadata: {
        "old-file-a": { title: "Old A", variantSetId: "old-set" },
        "old-file-b": { title: "Old B", variantSetId: "old-set" },
        "kept-screen": { title: "Unrelated kept screen" },
      },
      designVariantSets: {
        "old-set": {
          id: "old-set",
          prompt: "Old prompt",
          createdAt: "2026-07-01T00:00:00.000Z",
          screenCount: 2,
          screens: [
            { id: "old-file-a", variantId: "a", label: "Old A" },
            { id: "old-file-b", variantId: "b", label: "Old B" },
          ],
        },
      },
    };

    const result = await action.run({
      designId: "design_123",
      prompt: "Try again",
      variants: [
        {
          id: "pure-white",
          label: "Pure White",
          content: "<!doctype html><html><body>New one</body></html>",
        },
        {
          id: "soft-cards",
          label: "Soft Cards",
          content: "<!doctype html><html><body>Two</body></html>",
        },
      ],
    });

    expect(mocks.db.delete).not.toHaveBeenCalled();
    expect(mocks.designData.canvasFrames["old-file-a"]).toBeDefined();
    expect(mocks.designData.canvasFrames["old-file-b"]).toBeDefined();
    expect(mocks.designData.screenMetadata["old-file-a"]).toMatchObject({
      title: "Old A",
    });
    expect(mocks.designData.screenMetadata["old-file-b"]).toMatchObject({
      title: "Old B",
    });

    expect(mocks.designData.designVariantSets["old-set"]).toMatchObject({
      superseded: true,
      screenCount: 2,
    });
    expect(mocks.designData.designVariantSets["old-set"].screens).toHaveLength(
      2,
    );

    expect(mocks.designData.designVariantSets["variant-set-1"]).toBeDefined();
    expect(
      mocks.designData.designVariantSets["variant-set-1"].screens,
    ).toHaveLength(2);

    expect(result.cleanedUpPreviousVariantScreens).toBe(0);
    expect(result.deletedSupersededSetIds).toEqual([]);
  });

  it("rejects malformed variant HTML before deleting anything", async () => {
    mocks.designData = {
      screenMetadata: {
        "old-file-a": { title: "Old A", variantSetId: "old-set" },
        "old-file-b": { title: "Old B", variantSetId: "old-set" },
      },
      designVariantSets: {
        "old-set": {
          id: "old-set",
          prompt: "Old prompt",
          createdAt: "2026-07-01T00:00:00.000Z",
          screenCount: 2,
          screens: [
            { id: "old-file-a", variantId: "a", label: "Old A" },
            { id: "old-file-b", variantId: "b", label: "Old B" },
          ],
        },
      },
    };

    await expect(
      action.run({
        designId: "design_123",
        prompt: "Try again",
        deleteSupersededSetIds: ["old-set"],
        variants: [
          { id: "a", label: "A", content: '<div class="p-6">fine</div>' },
          { id: "b", label: "B", content: '<div class="p-6>never closed' },
        ],
      }),
    ).rejects.toThrow(DESIGN_HTML_INTEGRITY_ERROR_CODE);

    expect(mocks.deleteChain.where).not.toHaveBeenCalled();
    expect(mocks.insertChain.values).not.toHaveBeenCalled();
    expect(mocks.updateChain.set).not.toHaveBeenCalled();
  });

  it("deletes a superseded set's screens only when the agent explicitly opts in via deleteSupersededSetIds", async () => {
    mocks.designData = {
      canvasFrames: {
        "old-file-a": { x: 0, y: 0, width: 390, height: 844, z: 0 },
        "old-file-b": { x: 500, y: 0, width: 390, height: 844, z: 1 },
        "kept-screen": { x: 0, y: 900, width: 1280, height: 900, z: 0 },
      },
      screenMetadata: {
        "old-file-a": { title: "Old A", variantSetId: "old-set" },
        "old-file-b": { title: "Old B", variantSetId: "old-set" },
        "kept-screen": { title: "Unrelated kept screen" },
      },
      designVariantSets: {
        "old-set": {
          id: "old-set",
          prompt: "Old prompt",
          createdAt: "2026-07-01T00:00:00.000Z",
          screenCount: 2,
          screens: [
            { id: "old-file-a", variantId: "a", label: "Old A" },
            { id: "old-file-b", variantId: "b", label: "Old B" },
          ],
        },
      },
    };

    const result = await action.run({
      designId: "design_123",
      prompt: "Try again",
      deleteSupersededSetIds: ["old-set"],
      variants: [
        {
          id: "pure-white",
          label: "Pure White",
          content: "<!doctype html><html><body>New one</body></html>",
        },
        {
          id: "soft-cards",
          label: "Soft Cards",
          content: "<!doctype html><html><body>Two</body></html>",
        },
      ],
    });

    expect(mocks.tx.delete).toHaveBeenCalledWith(mocks.schema.designFiles);
    expect(mocks.inArray).toHaveBeenCalledWith(
      mocks.schema.designFiles.id,
      expect.arrayContaining(["old-file-a", "old-file-b"]),
    );
    const deletedIds = mocks.inArray.mock.calls.find(
      (call) => call[0] === mocks.schema.designFiles.id,
    )?.[1] as string[];
    expect(deletedIds).toHaveLength(2);

    expect(mocks.designData.canvasFrames["old-file-a"]).toBeUndefined();
    expect(mocks.designData.canvasFrames["old-file-b"]).toBeUndefined();
    expect(mocks.designData.screenMetadata["old-file-a"]).toBeUndefined();
    expect(mocks.designData.screenMetadata["old-file-b"]).toBeUndefined();
    expect(mocks.designData.designVariantSets["old-set"]).toBeUndefined();

    expect(mocks.designData.canvasFrames["kept-screen"]).toMatchObject({
      x: 0,
      y: 900,
    });
    expect(mocks.designData.screenMetadata["kept-screen"]).toMatchObject({
      title: "Unrelated kept screen",
    });

    expect(mocks.designData.designVariantSets["variant-set-1"]).toBeDefined();
    expect(
      mocks.designData.designVariantSets["variant-set-1"].screens,
    ).toHaveLength(2);

    expect(result.cleanedUpPreviousVariantScreens).toBe(2);
    expect(result.deletedSupersededSetIds).toEqual(["old-set"]);
  });

  it("never deletes a partially-picked set even when explicitly requested (screenCount no longer matches)", async () => {
    mocks.designData = {
      canvasFrames: {
        "old-file-a": { x: 0, y: 0, width: 390, height: 844, z: 0 },
      },
      screenMetadata: {
        "old-file-a": { title: "Old A", variantSetId: "old-set" },
      },
      designVariantSets: {
        "old-set": {
          id: "old-set",
          prompt: "Old prompt",
          createdAt: "2026-07-01T00:00:00.000Z",
          screenCount: 3,
          screens: [{ id: "old-file-a", variantId: "a", label: "Old A" }],
        },
      },
    };

    await action.run({
      designId: "design_123",
      deleteSupersededSetIds: ["old-set"],
      variants: [
        { id: "a", label: "A", content: "<html>A</html>" },
        { id: "b", label: "B", content: "<html>B</html>" },
      ],
    });

    expect(mocks.db.delete).not.toHaveBeenCalled();
    expect(mocks.designData.designVariantSets["old-set"]).toBeDefined();
    expect(
      mocks.designData.designVariantSets["old-set"].superseded,
    ).toBeUndefined();
    expect(mocks.designData.canvasFrames["old-file-a"]).toBeDefined();
  });

  it("never deletes a previous variant set lacking the screenCount field (legacy data), even when requested", async () => {
    mocks.designData = {
      canvasFrames: {
        "old-file-a": { x: 0, y: 0, width: 390, height: 844, z: 0 },
        "old-file-b": { x: 500, y: 0, width: 390, height: 844, z: 1 },
      },
      screenMetadata: {
        "old-file-a": { title: "Old A" },
        "old-file-b": { title: "Old B" },
      },
      designVariantSets: {
        "old-set": {
          id: "old-set",
          prompt: "Old prompt",
          createdAt: "2026-07-01T00:00:00.000Z",
          screens: [
            { id: "old-file-a", variantId: "a", label: "Old A" },
            { id: "old-file-b", variantId: "b", label: "Old B" },
          ],
        },
      },
    };

    await action.run({
      designId: "design_123",
      deleteSupersededSetIds: ["old-set"],
      variants: [
        { id: "a", label: "A", content: "<html>A</html>" },
        { id: "b", label: "B", content: "<html>B</html>" },
      ],
    });

    expect(mocks.db.delete).not.toHaveBeenCalled();
    expect(mocks.designData.designVariantSets["old-set"]).toBeDefined();
    expect(
      mocks.designData.designVariantSets["old-set"].superseded,
    ).toBeUndefined();
    expect(mocks.designData.canvasFrames["old-file-a"]).toBeDefined();
    expect(mocks.designData.canvasFrames["old-file-b"]).toBeDefined();
  });

  describe("generation attempt tracking", () => {
    const variants = [
      {
        id: "one",
        label: "One",
        content: "<!doctype html><html><body>One</body></html>",
      },
      {
        id: "two",
        label: "Two",
        content: "<!doctype html><html><body>Two</body></html>",
      },
    ];

    function events(name: string) {
      return track.mock.calls
        .filter(([event]) => event === name)
        .map(([, properties]) => properties as Record<string, unknown>);
    }

    function generationEvents() {
      return track.mock.calls
        .map(([event]) => event as string)
        .filter((event) => event.startsWith("generation_"));
    }

    beforeEach(() => {
      track.mockReset();
      mocks.assertAccess.mockResolvedValue(undefined);
    });

    it("records generation start without a tool-level completion event", async () => {
      const result = await action.run({
        designId: "design_123",
        prompt: "Pick a direction",
        brief: "A calm finance dashboard",
        variants,
      });

      expect(generationEvents()).toEqual(["generation_started"]);
      const [started] = events("generation_started");
      expect(started).toMatchObject({
        output_id: "design_123",
        output_type: "design",
        generation_path: "variants",
        prompt_type: "ui",
        prompt_length_bucket: "1-50",
        variant_count: 2,
      });
      expect(events("generation_completed")).toEqual([]);
      expect(events("variants_generated")[0]).toMatchObject({
        variant_set_id: result.variantSetId,
      });
      expect(events("variants_generated")).toEqual([
        expect.objectContaining({
          output_id: "design_123",
          variant_count: 2,
          generation_attempt_id: started.generation_attempt_id,
          variant_set_id: result.variantSetId,
          app_name: "design",
        }),
      ]);
      expect(JSON.stringify(track.mock.calls)).not.toContain("finance");
    });

    it("writes pick options the client's variant-pick parser joins back to this set", async () => {
      const result = await action.run({
        designId: "design_123",
        prompt: "Pick a direction",
        variants,
      });
      const payload = guidedQuestionsPayload<{
        questions: { id: string; options: { value: string }[] }[];
      }>();
      const question = payload.questions.find((item) => item.id === "variant");
      const picked = question?.options[1]?.value;

      expect(
        variantPickFromGuidedSubmit({
          questions: payload.questions,
          answers: { variant: picked },
        }),
      ).toEqual({
        variantCount: question?.options.length,
        pickedIndex: 1,
        variantSetId: result.variantSetId,
        designId: "design_123",
      });
    });

    it("records nothing when the caller cannot edit the design", async () => {
      const denied = Object.assign(new Error("Forbidden"), {
        statusCode: 403,
      });
      mocks.assertAccess.mockRejectedValueOnce(denied);

      await expect(
        action.run({ designId: "design_123", prompt: "Pick", variants }),
      ).rejects.toBe(denied);
      expect(track).not.toHaveBeenCalled();
    });

    it("records one failure with the saved count and rethrows the original error", async () => {
      const boom = new Error("canvas write failed");
      mocks.mutateDesignData.mockRejectedValueOnce(boom);

      await expect(
        action.run({ designId: "design_123", prompt: "Pick", variants }),
      ).rejects.toBe(boom);
      expect(generationEvents()).toEqual([
        "generation_started",
        "generation_failed",
      ]);
      expect(events("generation_failed")[0]).toMatchObject({
        generation_path: "variants",
        error_type: "error",
        files_saved: 2,
      });
      expect(events("variants_generated")).toEqual([]);
    });

    it("records a failure with nothing saved when validation rejects the set", async () => {
      await expect(
        action.run({
          designId: "design_123",
          prompt: "Create a 300x250 ad and a 728x90 leaderboard",
          variants,
        }),
      ).rejects.toThrow("Use one exact canvas size per Design action call");
      expect(generationEvents()).toEqual([
        "generation_started",
        "generation_failed",
      ]);
      expect(events("generation_failed")[0]).toMatchObject({
        files_saved: 0,
      });
    });

    it("still returns the set when the tracking provider throws", async () => {
      track.mockImplementation(() => {
        throw new Error("analytics down");
      });

      const result = await action.run({
        designId: "design_123",
        prompt: "Pick",
        variants,
      });
      expect(result.count).toBe(2);
    });
  });
});
