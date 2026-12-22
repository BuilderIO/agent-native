import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolveAccess: vi.fn(),
  readDesignFiles: vi.fn(),
  trySaveExportFile: vi.fn().mockResolvedValue({}),
}));

vi.mock("@agent-native/core/sharing", () => ({
  registerShareableResource: vi.fn(),
  resolveAccess: mocks.resolveAccess,
}));

vi.mock("../server/db/index.js", () => ({
  getDb: vi.fn(() => ({})),
}));

vi.mock("../server/lib/design-file-order.js", () => ({
  readDesignFilesInEditorOrder: mocks.readDesignFiles,
}));

vi.mock("../server/lib/design-export.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../server/lib/design-export.js")>();
  return {
    ...actual,
    trySaveExportFile: mocks.trySaveExportFile,
  };
});

import exportZipAction from "./export-zip.js";

describe("design ZIP export archive paths", () => {
  beforeEach(() => {
    mocks.resolveAccess.mockReset();
    mocks.readDesignFiles.mockReset();
    mocks.resolveAccess.mockResolvedValue({
      role: "owner",
      resource: {
        id: "design_123",
        title: "Collision",
        description: "",
        projectType: "prototype",
        data: null,
      },
    });
  });

  it("refuses two files that map to the same archive entry instead of overwriting one", async () => {
    mocks.readDesignFiles.mockResolvedValue([
      { id: "f1", filename: "index.html", fileType: "html", content: "<a>" },
      { id: "f2", filename: "./index.html", fileType: "html", content: "<b>" },
    ]);

    await expect(exportZipAction.run({ id: "design_123" })).rejects.toThrow(
      /same archive path "index\.html"/,
    );
  });
});
