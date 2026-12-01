import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolveSourceWorkspace: vi.fn(),
  findSourceWorkspaceFile: vi.fn(),
  loadSelectedSourceWorkspaceFile: vi.fn(),
  readLiveSourceFile: vi.fn(),
}));

vi.mock("../server/source-workspace.js", () => ({
  resolveSourceWorkspace: mocks.resolveSourceWorkspace,
  findSourceWorkspaceFile: mocks.findSourceWorkspaceFile,
  loadSelectedSourceWorkspaceFile: mocks.loadSelectedSourceWorkspaceFile,
  readLiveSourceFile: mocks.readLiveSourceFile,
}));

import action from "./read-source-file.js";

describe("read-source-file", () => {
  beforeEach(() => {
    mocks.resolveSourceWorkspace.mockReset();
    mocks.findSourceWorkspaceFile.mockReset();
    mocks.loadSelectedSourceWorkspaceFile.mockReset();
    mocks.readLiveSourceFile.mockReset();
  });

  it("exposes a signed-out-capable surface, matching get-design.ts", () => {
    expect(action.requiresAuth).toBe(false);
    expect(action).not.toHaveProperty("capabilityScopes");
  });

  it("returns a public design's file content for an anonymous viewer", async () => {
    mocks.resolveSourceWorkspace.mockResolvedValue({
      designId: "design-1",
      sourceType: "inline",
      canEdit: false,
      files: [{ id: "file-1", filename: "index.html", updatedAt: null }],
      boardFileId: null,
    });
    mocks.findSourceWorkspaceFile.mockReturnValue({
      id: "file-1",
      filename: "index.html",
      updatedAt: null,
    });
    const selected = {
      id: "file-1",
      filename: "index.html",
      content: "<main>Hello</main>",
      updatedAt: "2026-11-29T00:00:00Z",
    };
    mocks.loadSelectedSourceWorkspaceFile.mockResolvedValue(selected);
    mocks.readLiveSourceFile.mockResolvedValue({
      content: "<main>Hello</main>",
      versionHash: "hash-1",
      language: "html",
      source: "stored",
    });

    const result = await action.run({
      designId: "design-1",
      path: "index.html",
    });

    expect(mocks.resolveSourceWorkspace).toHaveBeenCalledWith("design-1");
    expect(mocks.loadSelectedSourceWorkspaceFile).toHaveBeenCalledWith({
      id: "file-1",
      filename: "index.html",
      updatedAt: null,
    });
    expect(mocks.readLiveSourceFile).toHaveBeenCalledWith(selected);
    expect(result).toMatchObject({
      designId: "design-1",
      content: "<main>Hello</main>",
      readonly: true,
      updatedAt: selected.updatedAt,
    });
  });

  it("returns 404 when the selected file is deleted before its body read", async () => {
    const file = { id: "file-1", filename: "index.html" };
    mocks.resolveSourceWorkspace.mockResolvedValue({
      files: [file],
      boardFileId: null,
    });
    mocks.findSourceWorkspaceFile.mockReturnValue(file);
    mocks.loadSelectedSourceWorkspaceFile.mockResolvedValue(null);

    await expect(
      action.run({ designId: "design-1", fileId: file.id }),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.readLiveSourceFile).not.toHaveBeenCalled();
  });

  it("fails loudly (404) for a private design instead of the run() ever reading a file", async () => {
    const notFound = Object.assign(new Error("Design not found"), {
      statusCode: 404,
    });
    mocks.resolveSourceWorkspace.mockRejectedValue(notFound);

    await expect(
      action.run({ designId: "private-design", path: "index.html" }),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.findSourceWorkspaceFile).not.toHaveBeenCalled();
    expect(mocks.loadSelectedSourceWorkspaceFile).not.toHaveBeenCalled();
  });
});
