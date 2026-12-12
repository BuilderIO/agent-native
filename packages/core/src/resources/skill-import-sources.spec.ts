import JSZip from "jszip";
import { describe, expect, it, vi } from "vitest";

import { AgentConnectionRequiredError } from "../action.js";
import {
  fetchGitHubSkillFiles,
  githubLinkedSkillRoot,
  githubRefCandidates,
  githubSkillFolder,
  parseGitHubSkillLink,
  readSkillZip,
  SkillImportSourceError,
} from "./skill-import-sources.js";
import { SkillImportLimitError } from "./skill-import.js";

const zipReader = vi.hoisted(() => ({ missing: false }));

vi.mock("../shared/optional-peer.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../shared/optional-peer.js")>();
  return {
    ...actual,
    loadOptionalPeer: <T>(name: string, load: () => Promise<T>) =>
      zipReader.missing && name === "jszip"
        ? Promise.reject(new actual.OptionalPeerDependencyError(name))
        : actual.loadOptionalPeer(name, load),
  };
});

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

  it("reads a raw link that spells out refs/heads", () => {
    expect(
      parseGitHubSkillLink(
        "https://raw.githubusercontent.com/acme/skills/refs/heads/main/skills/pdf/SKILL.md",
      ),
    ).toMatchObject({ ref: "main", path: "skills/pdf/SKILL.md", isFile: true });
  });

  it("refuses a link with a broken escape", () => {
    expect(
      parseGitHubSkillLink("https://github.com/acme/skills/tree/main/%E0%A4%A"),
    ).toBeNull();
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

describe("githubRefCandidates", () => {
  it("tries moving folders into a branch name that has slashes", () => {
    const link = must(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/tree/feature/x/skills/pdf",
      ),
    );
    expect(
      githubRefCandidates(link).map(({ ref, path }) => [ref, path]),
    ).toEqual([
      ["feature", "x/skills/pdf"],
      ["feature/x", "skills/pdf"],
      ["feature/x/skills", "pdf"],
      ["feature/x/skills/pdf", ""],
    ]);
  });

  it("keeps the file name in a file link's path", () => {
    const link = must(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/blob/feature/x/SKILL.md",
      ),
    );
    expect(
      githubRefCandidates(link).map(({ ref, path }) => [ref, path]),
    ).toEqual([
      ["feature", "x/SKILL.md"],
      ["feature/x", "SKILL.md"],
    ]);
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

  it("counts only the files it keeps", async () => {
    const archive = await zipOf({
      "__MACOSX/._a.md": "x",
      ".DS_Store": "x",
      "a.md": "a",
      "other/b.md": "b",
    });
    const files = await readSkillZip(archive, {
      limits: { maxFiles: 1 },
      include: (path) => !path.startsWith("other/"),
    });
    expect(paths(files)).toEqual(["a.md"]);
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

function skillFiles(count: number): Record<string, string> {
  const files: Record<string, string> = {};
  for (let i = 0; i < count; i += 1) files[`skills/s${i}/SKILL.md`] = `# s${i}`;
  return files;
}

function walkingRuntime(files: Record<string, string>) {
  const base = fakeRuntime(files);
  return {
    ...base,
    listGitHubRepositoryFiles: vi.fn(
      async (args: { path?: string; recursive?: boolean }) => {
        const folder = args.path ?? "";
        if (args.recursive !== false) {
          return {
            path: folder,
            entries: [],
            totalCount: 0,
            truncated: true,
          } as never;
        }
        const prefix = folder ? `${folder}/` : "";
        const children = new Map<string, number | null>();
        for (const [path, content] of Object.entries(files)) {
          if (!path.startsWith(prefix)) continue;
          const [head, ...rest] = path.slice(prefix.length).split("/");
          children.set(
            `${prefix}${head}`,
            rest.length > 0 ? null : content.length,
          );
        }
        const entries = [...children].map(([path, size]) => ({
          path,
          type: size === null ? "dir" : "file",
          size,
        }));
        return {
          path: folder,
          entries,
          totalCount: entries.length,
          truncated: false,
        } as never;
      },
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
      expect.objectContaining({ redirect: "follow" }),
    );
  });

  it("falls back to the public archive when the connection can't see the repository", async () => {
    const runtime = {
      listGitHubRepositoryFiles: vi.fn(async () => {
        throw new Error("GitHub list repository files failed with HTTP 403");
      }),
      readGitHubRepositoryFile: vi.fn(),
    };
    const archive = await zipOf({
      "skills-main/skills/pdf/SKILL.md": "# pdf",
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
    expect(paths(result.files)).toEqual(["pdf/SKILL.md"]);
  });

  it("finds a branch whose name has a slash", async () => {
    const base = fakeRuntime({ "skills/pdf/SKILL.md": "# pdf" });
    const runtime = {
      ...base,
      listGitHubRepositoryFiles: vi.fn(
        async (args: { path?: string; ref?: string }) => {
          if (args.ref !== "feature/x") {
            throw new Error(
              "GitHub list repository files failed with HTTP 404",
            );
          }
          return base.listGitHubRepositoryFiles(args);
        },
      ),
    };
    const fetchImpl = vi.fn(
      async () => new Response("Not Found", { status: 404 }),
    );
    const link = must(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/tree/feature/x/skills/pdf",
      ),
    );
    const result = await fetchGitHubSkillFiles(link, {
      runtime,
      fetchImpl: fetchImpl as never,
    });
    expect(result.link).toMatchObject({ ref: "feature/x", path: "skills/pdf" });
    expect(paths(result.files)).toEqual(["pdf/SKILL.md"]);
  });

  it("says when a linked SKILL.md isn't there", async () => {
    const runtime = fakeRuntime({ "skills/pdf/README.md": "readme" });
    const fetchImpl = vi.fn(
      async () => new Response("Not Found", { status: 404 }),
    );
    const link = must(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/blob/main/skills/pdf/SKILL.md",
      ),
    );
    await expect(
      fetchGitHubSkillFiles(link, {
        runtime,
        fetchImpl: fetchImpl as never,
      }),
    ).rejects.toMatchObject({ reason: "empty-path" });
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

  it("says a repository is too big to download whole, past the archive cap", async () => {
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
    ).rejects.toMatchObject({
      reason: "too-large",
      message: expect.stringContaining("acme/huge is too big to download"),
    });
  });

  it("skips ignored folders before counting a listing's files", async () => {
    const runtime = fakeRuntime({
      "skills/pdf/SKILL.md": "# pdf",
      "skills/pdf/node_modules/a/index.js": "a",
      "skills/pdf/node_modules/b/index.js": "b",
      "skills/pdf/node_modules/c/index.js": "c",
    });
    const link = must(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/tree/main/skills/pdf",
      ),
    );
    const result = await fetchGitHubSkillFiles(link, {
      runtime,
      limits: { maxFiles: 2 },
    });
    expect(paths(result.files)).toEqual(["pdf/SKILL.md"]);
    expect(runtime.readGitHubRepositoryFile).toHaveBeenCalledTimes(1);
  });

  it("walks a folder one level at a time when the whole listing comes back cut off", async () => {
    const runtime = walkingRuntime({
      "skills/pdf/SKILL.md": "# pdf",
      "skills/pdf/ref/a.md": "a",
      "skills/pdf/node_modules/x/index.js": "x",
    });
    const link = must(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/tree/main/skills/pdf",
      ),
    );
    const result = await fetchGitHubSkillFiles(link, { runtime });
    expect(result.via).toBe("connection");
    expect(paths(result.files)).toEqual(["pdf/SKILL.md", "pdf/ref/a.md"]);
    const listed = runtime.listGitHubRepositoryFiles.mock.calls.map(
      ([args]) => args.path,
    );
    expect(listed).toEqual(["skills/pdf", "skills/pdf", "skills/pdf/ref"]);
  });

  it("reads a whole repository from the archive when the connection's listing comes back cut off", async () => {
    const runtime = walkingRuntime({ "skills/pdf/SKILL.md": "# pdf" });
    const archive = await zipOf({ "skills-main/skills/pdf/SKILL.md": "# pdf" });
    const fetchImpl = vi.fn(async () => new Response(archive, { status: 200 }));
    const link = must(parseGitHubSkillLink("https://github.com/acme/skills"));
    const result = await fetchGitHubSkillFiles(link, {
      runtime,
      fetchImpl: fetchImpl as never,
    });
    expect(result.via).toBe("public");
    expect(paths(result.files)).toEqual(["skills/pdf/SKILL.md"]);
  });

  it("asks for a folder link when a repository is too big to read whole", async () => {
    const runtime = walkingRuntime({ "skills/pdf/SKILL.md": "# pdf" });
    const fetchImpl = vi.fn(
      async () =>
        new Response(new Uint8Array(2_000), {
          status: 200,
          headers: { "content-length": "2000" },
        }),
    );
    const link = must(parseGitHubSkillLink("https://github.com/acme/skills"));
    await expect(
      fetchGitHubSkillFiles(link, {
        runtime,
        fetchImpl: fetchImpl as never,
        limits: { maxTotalBytes: 100 },
      }),
    ).rejects.toMatchObject({
      reason: "too-large",
      githubConnection: undefined,
      message: expect.stringContaining("Link to the skill's folder"),
    });
  });

  it("reads a big repository as one archive instead of file by file through the connection", async () => {
    const files = skillFiles(81);
    const runtime = fakeRuntime(files);
    const archive = await zipOf(
      Object.fromEntries(
        Object.entries(files).map(([path, content]) => [
          `skills-main/${path}`,
          content,
        ]),
      ),
    );
    const fetchImpl = vi.fn(async () => new Response(archive, { status: 200 }));
    const link = must(parseGitHubSkillLink("https://github.com/acme/skills"));
    const result = await fetchGitHubSkillFiles(link, {
      runtime,
      fetchImpl: fetchImpl as never,
    });
    expect(result.via).toBe("public");
    expect(result.files).toHaveLength(81);
    expect(runtime.readGitHubRepositoryFile).not.toHaveBeenCalled();
  });

  it("reads 80 files through the connection without trying the archive", async () => {
    const runtime = fakeRuntime(skillFiles(80));
    const fetchImpl = vi.fn();
    const link = must(parseGitHubSkillLink("https://github.com/acme/skills"));
    const result = await fetchGitHubSkillFiles(link, {
      runtime,
      fetchImpl: fetchImpl as never,
    });
    expect(result.via).toBe("connection");
    expect(result.files).toHaveLength(80);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("reads up to 120 files of a private repository through the connection after the archive's 404", async () => {
    const runtime = fakeRuntime(skillFiles(120));
    const fetchImpl = vi.fn(
      async () => new Response("Not Found", { status: 404 }),
    );
    const link = must(parseGitHubSkillLink("https://github.com/acme/skills"));
    const result = await fetchGitHubSkillFiles(link, {
      runtime,
      fetchImpl: fetchImpl as never,
    });
    expect(result.via).toBe("connection");
    expect(result.files).toHaveLength(120);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(runtime.listGitHubRepositoryFiles).toHaveBeenCalledTimes(1);
  });

  it("reads through the connection when the archive is too big, fails, or can't be opened here", async () => {
    const link = must(parseGitHubSkillLink("https://github.com/acme/skills"));
    const answers: Array<() => Promise<Response>> = [
      async () =>
        new Response(new Uint8Array(6_000), {
          status: 200,
          headers: { "content-length": "6000" },
        }),
      async () => new Response("Bad Gateway", { status: 502 }),
      async () => new Response(await zipOf({ "skills-main/a.md": "a" })),
    ];
    for (const [index, answer] of answers.entries()) {
      zipReader.missing = index === 2;
      const runtime = fakeRuntime(skillFiles(81));
      try {
        const result = await fetchGitHubSkillFiles(link, {
          runtime,
          fetchImpl: vi.fn(answer) as never,
          limits: { maxTotalBytes: 1_000 },
        });
        expect(result.via).toBe("connection");
        expect(result.files).toHaveLength(81);
      } finally {
        zipReader.missing = false;
      }
    }
  });

  it("says the connection can't open a repository when a read fails after the archive's 404", async () => {
    const runtime = {
      ...fakeRuntime(skillFiles(81)),
      readGitHubRepositoryFile: vi.fn(async () => {
        throw new Error("GitHub read repository file failed with HTTP 403");
      }),
    };
    const fetchImpl = vi.fn(
      async () => new Response("Not Found", { status: 404 }),
    );
    const link = must(parseGitHubSkillLink("https://github.com/acme/skills"));
    await expect(
      fetchGitHubSkillFiles(link, {
        runtime,
        fetchImpl: fetchImpl as never,
      }),
    ).rejects.toMatchObject({
      reason: "not-found",
      message: expect.stringContaining(
        "Your GitHub connection can't open acme/skills.",
      ),
    });
  });

  it("says a linked SKILL.md is missing before counting a big folder's files", async () => {
    const files: Record<string, string> = {};
    for (let i = 0; i < 121; i += 1) files[`skills/pdf/ref/${i}.md`] = "ref";
    const runtime = fakeRuntime(files);
    const fetchImpl = vi.fn();
    const link = must(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/blob/main/skills/pdf/SKILL.md",
      ),
    );
    await expect(
      fetchGitHubSkillFiles(link, {
        runtime,
        fetchImpl: fetchImpl as never,
      }),
    ).rejects.toMatchObject({ reason: "empty-path" });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(runtime.readGitHubRepositoryFile).not.toHaveBeenCalled();
  });

  it("asks for a folder link when a private repository has too many files for the connection", async () => {
    const runtime = fakeRuntime(skillFiles(121));
    const fetchImpl = vi.fn(
      async () => new Response("Not Found", { status: 404 }),
    );
    const link = must(parseGitHubSkillLink("https://github.com/acme/skills"));
    await expect(
      fetchGitHubSkillFiles(link, {
        runtime,
        fetchImpl: fetchImpl as never,
      }),
    ).rejects.toMatchObject({
      reason: "too-large",
      message: expect.stringContaining(
        "acme/skills has 121 files, more than a GitHub connection can read at once",
      ),
    });
    expect(runtime.readGitHubRepositoryFile).not.toHaveBeenCalled();
  });

  it("says the connection can't open a repository, rather than asking to connect GitHub", async () => {
    const runtime = {
      listGitHubRepositoryFiles: vi.fn(async () => {
        throw new Error("GitHub list repository files failed with HTTP 404");
      }),
      readGitHubRepositoryFile: vi.fn(),
    };
    const fetchImpl = vi.fn(
      async () => new Response("Not Found", { status: 404 }),
    );
    const link = must(
      parseGitHubSkillLink("https://github.com/acme/private-skills"),
    );
    const failure = await fetchGitHubSkillFiles(link, {
      runtime: runtime as never,
      fetchImpl: fetchImpl as never,
    }).catch((error: unknown) => error);
    expect(failure).toMatchObject({
      reason: "not-found",
      githubConnection: undefined,
      message: expect.stringContaining(
        "Your GitHub connection can't open acme/private-skills.",
      ),
    });
    expect((failure as Error).message).not.toMatch(/connect GitHub/);
  });

  it("refuses a file GitHub sends back empty", async () => {
    const runtime = {
      ...fakeRuntime({ "skills/pdf/SKILL.md": "# pdf" }),
      readGitHubRepositoryFile: vi.fn(
        async () => ({ content: "", contentBase64: "" }) as never,
      ),
    };
    const link = must(
      parseGitHubSkillLink(
        "https://github.com/acme/skills/tree/main/skills/pdf",
      ),
    );
    await expect(fetchGitHubSkillFiles(link, { runtime })).rejects.toThrow(
      /sent back nothing for skills\/pdf\/SKILL\.md/,
    );
  });
});

describe("githubLinkedSkillRoot", () => {
  it("names the folder of a linked SKILL.md, and nothing for other links", () => {
    const root = (url: string) =>
      githubLinkedSkillRoot(must(parseGitHubSkillLink(url)));
    expect(
      root("https://github.com/acme/skills/blob/main/skills/pdf/SKILL.md"),
    ).toBe("pdf");
    expect(root("https://github.com/acme/skills/blob/main/SKILL.md")).toBe("");
    expect(
      root("https://github.com/acme/skills/tree/main/skills/pdf"),
    ).toBeUndefined();
    expect(
      root("https://github.com/acme/skills/blob/main/notes/review.md"),
    ).toBeUndefined();
  });
});
