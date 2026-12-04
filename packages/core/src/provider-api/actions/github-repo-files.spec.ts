import { describe, expect, it, vi } from "vitest";

import { createGitHubRepoFilesAction } from "./github-repo-files.js";

describe("createGitHubRepoFilesAction", () => {
  it("is not served to outside agents over MCP", () => {
    const action = createGitHubRepoFilesAction({
      listGitHubRepositoryFiles: vi.fn(),
      searchGitHubRepositoryFiles: vi.fn(),
      readGitHubRepositoryFile: vi.fn(),
      writeGitHubRepositoryFile: vi.fn(),
      deleteGitHubRepositoryFile: vi.fn(),
    });

    expect(action.mcpTool).toBe(false);
  });
});
