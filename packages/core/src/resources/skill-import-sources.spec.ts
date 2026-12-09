import JSZip from "jszip";
import { describe, expect, it, vi } from "vitest";

import { AgentConnectionRequiredError } from "../action.js";
import {
  fetchGitHubSkillFiles,
  githubSkillFolder,
  parseGitHubSkillLink,
  readSkillZip,
  SkillImportSourceError,
} from "./skill-import-sources.js";
import { SkillImportLimitError } from "./skill-import.js";

const decoder = new TextDecoder();

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined)
    throw new Error("Expected a value");
  return value;
}

async function zipOf(files: Record<string, string>): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  return zip.generateAsync({ type: "uint8array" });
}

function paths(files: Array<{ path: string }>): string[] {
  return files.map((file) => file.path).sort();
}

describe("parseGitHubSkillLink", () => {
  it("reads a repository link, with or without the scheme or .git", () => {
    expect(parseGitHubSkillLink("https://github.com/acme/skills")).toEqual({
      owner: "acme",
      repo: "skills",
      ref: null,
      path: "",
      isFile: false,
    });
    expect(parseGitHubSkillLink("github.com/acme/skills.git")).toMatchObject({
      owner: "acme",
      repo: "skills",
    });
  });

  it("reads a folder link and a SKILL.md link", () => {
    expect(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/tree/main/skills/pdf",
      ),
    ).toEqual({
      owner: "acme",
      repo: "skills",
      ref: "main",
      path: "skills/pdf",
      isFile: false,
    });
    const blob = parseGitHubSkillLink(
      "https://github.com/acme/skills/blob/v2/skills/pdf/SKILL.md",
    );
    expect(blob).toMatchObject({
      ref: "v2",
      path: "skills/pdf/SKILL.md",
      isFile: true,
    });
    expect(githubSkillFolder(must(blob))).toBe("skills/pdf");
  });

  it("reads a raw file link", () => {
    expect(
      parseGitHubSkillLink(
        "https://raw.githubusercontent.com/acme/skills/main/notes/review.md",
      ),
    ).toEqual({
      owner: "acme",
      repo: "skills",
      ref: "main",
      path: "notes/review.md",
      isFile: true,
    });
  });

  it("refuses links it can't import", () => {
    expect(parseGitHubSkillLink("https://gitlab.com/acme/skills")).toBeNull();
    expect(parseGitHubSkillLink("https://github.com/acme")).toBeNull();
    expect(
      parseGitHubSkillLink("https://github.com/acme/skills/issues/3"),
    ).toBeNull();
    expect(parseGitHubSkillLink("Write release notes for me")).toBeNull();
  });
});

describe("readSkillZip", () => {
  it("lists every file in the archive", async () => {
    const files = await readSkillZip(
      await zipOf({ "pdf/SKILL.md": "# pdf", "pdf/ref/a.md": "a" }),
    );
    expect(paths(files)).toEqual(["pdf/SKILL.md", "pdf/ref/a.md"]);
    expect(
      decoder.decode(must(files.find((f) => f.path === "pdf/ref/a.md")).bytes),
    ).toBe("a");
  });

  it("says when a file isn't a ZIP", async () => {
    await expect(
      readSkillZip(new TextEncoder().encode("plain text")),
    ).rejects.toBeInstanceOf(SkillImportSourceError);
  });

  it("stops at the file and size limits", async () => {
    const archive = await zipOf({ "a.md": "a", "b.md": "b", "c.md": "c" });
    await expect(
      readSkillZip(archive, { limits: { maxFiles: 2 } }),
    ).rejects.toMatchObject({
      limit: "maxFiles",
    });
    await expect(
      readSkillZip(await zipOf({ "big.md": "x".repeat(5_000) }), {
        limits: { maxFileBytes: 1_000 },
      }),
    ).rejects.toBeInstanceOf(SkillImportLimitError);
  });
});

function fakeRuntime(files: Record<string, string>) {
  return {
    listGitHubRepositoryFiles: vi.fn(async (args: { path?: string }) => {
      const prefix = args.path ? `${args.path}/` : "";
      const entries = Object.entries(files)
        .filter(([path]) => !prefix || path.startsWith(prefix))
        .map(([path, content]) => ({
          name: path.split("/").pop() ?? path,
          path,
          type: "file" as const,
          sha: "sha",
          size: content.length,
          url: null,
          htmlUrl: null,
          downloadUrl: null,
        }));
      return {
        repository: { owner: "acme", repo: "skills" },
        ref: "main",
        path: args.path ?? "",
        recursive: true,
        entries,
        totalCount: entries.length,
        truncated: false,
        providerTruncated: false,
        response: { status: 200 },
      } as never;
    }),
    readGitHubRepositoryFile: vi.fn(
      async (args: { path: string }) =>
        ({
          content: files[args.path],
          contentBase64: Buffer.from(files[args.path] ?? "").toString("base64"),
        }) as never,
    ),
  };
}

describe("fetchGitHubSkillFiles", () => {
  it("reads a folder through the person's GitHub connection, keeping the folder name", async () => {
    const runtime = fakeRuntime({
      "README.md": "repo",
      "skills/pdf/SKILL.md": "# pdf",
      "skills/pdf/ref/a.md": "a",
      "skills/other/SKILL.md": "# other",
    });
    const link = must(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/tree/main/skills/pdf",
      ),
    );
    const result = await fetchGitHubSkillFiles(link, { runtime });
    expect(result.via).toBe("connection");
    expect(result.fallbackName).toBe("pdf");
    expect(paths(result.files)).toEqual(["pdf/SKILL.md", "pdf/ref/a.md"]);
    expect(runtime.listGitHubRepositoryFiles).toHaveBeenCalledWith(
      expect.objectContaining({
        path: "skills/pdf",
        ref: "main",
        recursive: true,
      }),
    );
  });

  it("reads one linked file without listing the repository", async () => {
    const runtime = fakeRuntime({ "notes/review.md": "Review it." });
    const link = must(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/blob/main/notes/review.md",
      ),
    );
    const result = await fetchGitHubSkillFiles(link, { runtime });
    expect(paths(result.files)).toEqual(["review.md"]);
    expect(runtime.listGitHubRepositoryFiles).not.toHaveBeenCalled();
  });

  it("falls back to the public archive when there's no GitHub connection", async () => {
    const runtime = {
      listGitHubRepositoryFiles: vi.fn(async () => {
        throw new AgentConnectionRequiredError("connect GitHub", {
          provider: "github",
          reason: "connect",
          appId: "test",
        } as never);
      }),
      readGitHubRepositoryFile: vi.fn(),
    };
    const archive = await zipOf({
      "skills-main/README.md": "repo",
      "skills-main/skills/pdf/SKILL.md": "# pdf",
      "skills-main/skills/pdf/ref/a.md": "a",
    });
    const fetchImpl = vi.fn(async () => new Response(archive, { status: 200 }));
    const link = must(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/tree/main/skills/pdf",
      ),
    );
    const result = await fetchGitHubSkillFiles(link, {
      runtime: runtime as never,
      fetchImpl: fetchImpl as never,
    });
    expect(result.via).toBe("public");
    expect(paths(result.files)).toEqual(["pdf/SKILL.md", "pdf/ref/a.md"]);
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://codeload.github.com/acme/skills/zip/main",
      { redirect: "follow" },
    );
  });

  it("says to connect GitHub when a repository isn't public", async () => {
    const fetchImpl = vi.fn(
      async () => new Response("Not Found", { status: 404 }),
    );
    const link = must(
      parseGitHubSkillLink("https://github.com/acme/private-skills"),
    );
    await expect(
      fetchGitHubSkillFiles(link, {
        runtime: null,
        fetchImpl: fetchImpl as never,
      }),
    ).rejects.toThrow(/If it's private, connect GitHub/);
  });

  it("marks a missing repository as needing a GitHub connection when there's none", async () => {
    const runtime = {
      listGitHubRepositoryFiles: vi.fn(async () => {
        throw new AgentConnectionRequiredError("connect GitHub", {
          provider: "github",
          reason: "connect",
          appId: "test",
        } as never);
      }),
      readGitHubRepositoryFile: vi.fn(),
    };
    const fetchImpl = vi.fn(
      async () => new Response("Not Found", { status: 404 }),
    );
    const link = must(
      parseGitHubSkillLink("https://github.com/acme/private-skills"),
    );
    await expect(
      fetchGitHubSkillFiles(link, {
        runtime: runtime as never,
        fetchImpl: fetchImpl as never,
      }),
    ).rejects.toMatchObject({
      reason: "not-found",
      githubConnection: "connect",
    });
  });

  it("doesn't ask for a connection when the path is missing from a public repository", async () => {
    const runtime = {
      listGitHubRepositoryFiles: vi.fn(async () => {
        throw new AgentConnectionRequiredError("connect GitHub", {
          provider: "github",
          reason: "connect",
          appId: "test",
        } as never);
      }),
      readGitHubRepositoryFile: vi.fn(),
    };
    const archive = await zipOf({ "skills-main/README.md": "repo" });
    const fetchImpl = vi.fn(async () => new Response(archive, { status: 200 }));
    const link = must(
      parseGitHubSkillLink("https://github.com/acme/skills/tree/main/missing"),
    );
    await expect(
      fetchGitHubSkillFiles(link, {
        runtime: runtime as never,
        fetchImpl: fetchImpl as never,
      }),
    ).rejects.toMatchObject({
      reason: "empty-path",
      githubConnection: undefined,
    });
  });

  it("stops reading an archive past the size cap", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(new Uint8Array(2_000), {
          status: 200,
          headers: { "content-length": "2000" },
        }),
    );
    const link = must(parseGitHubSkillLink("https://github.com/acme/huge"));
    await expect(
      fetchGitHubSkillFiles(link, {
        runtime: null,
        fetchImpl: fetchImpl as never,
        limits: { maxTotalBytes: 100 },
      }),
    ).rejects.toMatchObject({ limit: "maxTotalBytes" });
  });
});
