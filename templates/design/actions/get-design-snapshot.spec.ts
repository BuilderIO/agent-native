import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolveAccess: vi.fn(),
  buildDesignSnapshot: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  buildDeepLink: (args: {
    app: string;
    view: string;
    params?: Record<string, string>;
  }) =>
    `/_agent-native/open?app=${args.app}&view=${args.view}&designId=${args.params?.designId ?? ""}`,
}));

vi.mock("@agent-native/core/sharing", () => ({
  resolveAccess: mocks.resolveAccess,
  registerShareableResource: vi.fn(),
}));

vi.mock("../server/db/index.js", () => ({
  schema: { designs: {} },
}));

vi.mock("../server/lib/design-snapshot.js", () => ({
  buildDesignSnapshot: mocks.buildDesignSnapshot,
}));

import action from "./get-design-snapshot.js";

describe("get-design-snapshot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resolveAccess.mockResolvedValue({
      resource: {
        id: "design_123",
        title: "Todo app",
        description: null,
        projectType: "web",
        updatedAt: "2026-07-01T00:00:00.000Z",
        data: "{}",
      },
    });
    mocks.buildDesignSnapshot.mockResolvedValue({
      designId: "design_123",
      files: [
        {
          id: "file-a",
          filename: "variant-a.html",
          fileType: "html",
          content: "<html>A</html>",
          source: "stored",
        },
        {
          id: "file-b",
          filename: "variant-b.html",
          fileType: "html",
          content: "<html>B</html>",
          source: "collab",
        },
      ],
      tweaks: [],
      appliedTweaks: {},
      resolvedCssVars: {},
    });
  });

  it("returns only the requested file id for bounded variant follow-ups", async () => {
    const result = await action.run({
      designId: "design_123",
      fileId: "file-b",
    });

    expect(result.fileCount).toBe(1);
    expect(result.totalFileCount).toBe(2);
    expect(result.files).toEqual([
      {
        id: "file-b",
        filename: "variant-b.html",
        fileType: "html",
        frameType: null,
        content: "<html>B</html>",
        source: "collab",
      },
    ]);
    expect(result.editTarget).toEqual({
      designId: "design_123",
      fileId: "file-b",
      filename: "variant-b.html",
    });
    expect(result.nextRequiredAction).toContain("call edit-design");
    expect(result.nextRequiredAction).toContain("fileId file-b");
    expect(result.nextRequiredAction).toContain("none of its edits were saved");
    expect(result.nextRequiredAction).toContain("re-read the current file");
    expect(result.nextRequiredAction).toContain(
      "one pass or smaller sequential batches when appropriate",
    );
    expect(result.nextRequiredAction).toContain(
      "retry all intended edits in the rejected batch",
    );
    expect(result.nextRequiredAction).toContain(
      "Do not call delete-file unless",
    );
  });

  it("can filter by filename when the file id is unavailable", async () => {
    const result = await action.run({
      designId: "design_123",
      filename: "variant-a.html",
    });

    expect(result.fileCount).toBe(1);
    expect(result.files[0]).toMatchObject({
      id: "file-a",
      filename: "variant-a.html",
    });
  });

  it("prefers fileId over filename when both are provided", async () => {
    const result = await action.run({
      designId: "design_123",
      fileId: "file-b",
      filename: "stale-name.html",
    });

    expect(result.fileCount).toBe(1);
    expect(result.files[0]).toMatchObject({
      id: "file-b",
      filename: "variant-b.html",
    });
  });

  it("fails loudly when filename fallback matches multiple files", async () => {
    mocks.buildDesignSnapshot.mockResolvedValue({
      designId: "design_123",
      files: [
        {
          id: "file-a",
          filename: "duplicate.html",
          fileType: "html",
          content: "<html>A</html>",
          source: "stored",
        },
        {
          id: "file-b",
          filename: "duplicate.html",
          fileType: "html",
          content: "<html>B</html>",
          source: "stored",
        },
      ],
      tweaks: [],
      appliedTweaks: {},
      resolvedCssVars: {},
    });

    await expect(
      action.run({
        designId: "design_123",
        filename: "duplicate.html",
      }),
    ).rejects.toMatchObject({
      message: "Multiple design files match filename; pass fileId instead",
      statusCode: 409,
    });
  });

  it("returns every screen whole when the design fits the result limit", async () => {
    const result = await action.run({ designId: "design_123" });

    expect(result.fileCount).toBe(2);
    expect(result.totalFileCount).toBe(2);
    expect(result.files.map((file) => file.content)).toEqual([
      "<html>A</html>",
      "<html>B</html>",
    ]);
    expect(result).not.toHaveProperty("omittedFiles");
    expect(result).not.toHaveProperty("omittedFilesNote");
  });

  describe("large designs", () => {
    const screen = (id: string, chars: number) => ({
      id,
      filename: `${id}.html`,
      fileType: "html",
      content: "x".repeat(chars),
      source: "stored",
    });
    const snapshotWith = (files: ReturnType<typeof screen>[]) => ({
      designId: "design_123",
      files,
      tweaks: [],
      appliedTweaks: {},
      resolvedCssVars: {},
    });

    it("returns whole screens in order up to the result limit and lists the rest", async () => {
      mocks.buildDesignSnapshot.mockResolvedValue(
        snapshotWith([
          screen("home", 20_000),
          screen("pricing", 20_000),
          screen("about", 20_000),
          screen("blog", 300),
        ]),
      );

      const result = await action.run(
        { designId: "design_123" },
        { maxResultChars: 50_000 },
      );

      expect(JSON.stringify(result, null, 2).length).toBeLessThanOrEqual(
        50_000,
      );
      expect(result.files.map((file) => file.id)).toEqual(["home", "pricing"]);
      expect(result.files[0]?.content).toHaveLength(20_000);
      expect(result.fileCount).toBe(2);
      expect(result.totalFileCount).toBe(4);
      expect(result.omittedFiles).toEqual([
        {
          id: "about",
          filename: "about.html",
          fileType: "html",
          frameType: null,
          contentChars: 20_000,
        },
        {
          id: "blog",
          filename: "blog.html",
          fileType: "html",
          frameType: null,
          contentChars: 300,
        },
      ]);
      expect(result.omittedFilesNote).toContain("first 2 of 4 screens");
      expect(result.omittedFilesNote).toContain(
        "Call get-design-snapshot with designId design_123 and a fileId from omittedFiles",
      );
    });

    it("uses the default result limit outside the agent loop", async () => {
      mocks.buildDesignSnapshot.mockResolvedValue(
        snapshotWith([screen("home", 30_000), screen("pricing", 30_000)]),
      );

      const result = await action.run({ designId: "design_123" });

      expect(result.files.map((file) => file.id)).toEqual(["home"]);
      expect(result.omittedFiles?.map((file) => file.id)).toEqual(["pricing"]);
      expect(result.omittedFilesNote).toContain("within 50000 characters");
    });

    it("keeps the first screen whole when it alone passes the limit", async () => {
      mocks.buildDesignSnapshot.mockResolvedValue(
        snapshotWith([screen("home", 60_000), screen("pricing", 300)]),
      );

      const result = await action.run(
        { designId: "design_123" },
        { maxResultChars: 50_000 },
      );

      expect(result.files.map((file) => file.id)).toEqual(["home"]);
      expect(result.files[0]?.content).toHaveLength(60_000);
      expect(result.omittedFiles?.map((file) => file.id)).toEqual(["pricing"]);
    });

    it("returns a requested screen whole even when it passes the limit", async () => {
      mocks.buildDesignSnapshot.mockResolvedValue(
        snapshotWith([screen("home", 300), screen("pricing", 60_000)]),
      );

      const result = await action.run(
        { designId: "design_123", fileId: "pricing" },
        { maxResultChars: 50_000 },
      );

      expect(result.files.map((file) => file.id)).toEqual(["pricing"]);
      expect(result.files[0]?.content).toHaveLength(60_000);
      expect(result.totalFileCount).toBe(2);
      expect(result).not.toHaveProperty("omittedFiles");
    });
  });

  it("fails loudly when a requested file is missing", async () => {
    await expect(
      action.run({
        designId: "design_123",
        fileId: "missing-file",
      }),
    ).rejects.toMatchObject({
      message: "Design file not found",
      statusCode: 404,
    });
  });
});
