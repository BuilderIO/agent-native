import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  importZipToBuilder,
  listImportFiles,
  parseBuilderImportArgs,
  runBuilderImport,
  zipImportFiles,
} from "./builder-import.js";

let dir: string;

function write(rel: string, text = "x") {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), text);
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "builder-import-"));
  write("package.json", '{"name":"webinar-desk"}');
  write("app/root.tsx");
  write(".env", "SECRET=1");
  write(".env.local", "SECRET=2");
  write(".env.example", "SECRET=");
  write("node_modules/pkg/index.js");
  write("build/server.js");
  write("data/pglite/base");
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

describe("listImportFiles", () => {
  it("sends the app but not env files, dependencies, build output or local data", () => {
    expect(listImportFiles(dir)).toEqual([
      ".env.example",
      "app/root.tsx",
      "package.json",
    ]);
  });

  it("follows .gitignore in a git work tree and still drops a tracked .env", () => {
    write(".gitignore", "node_modules\nbuild/\ndata/\nnotes.md\n");
    write("notes.md");
    execFileSync("git", ["init", "-q"], { cwd: dir });
    execFileSync("git", ["add", "-f", ".env"], { cwd: dir });
    expect(listImportFiles(dir)).toEqual([
      ".env.example",
      ".gitignore",
      "app/root.tsx",
      "package.json",
    ]);
  });

  // oracle-change: creating symlinks on Windows needs admin rights or developer mode
  it.skipIf(process.platform === "win32")(
    "leaves out symlinks, which Builder's import skips",
    () => {
      write("AGENTS.md");
      fs.symlinkSync("AGENTS.md", path.join(dir, "CLAUDE.md"));
      fs.mkdirSync(path.join(dir, ".claude"));
      fs.symlinkSync("../app", path.join(dir, ".claude/skills"));
      execFileSync("git", ["init", "-q"], { cwd: dir });
      expect(listImportFiles(dir)).not.toContain("CLAUDE.md");
      expect(listImportFiles(dir)).not.toContain(".claude/skills");
      expect(listImportFiles(dir)).toContain("AGENTS.md");
    },
  );
});

describe("zipImportFiles", () => {
  it("puts each file at its path from the app folder", async () => {
    const zip = await JSZip.loadAsync(
      await zipImportFiles(dir, ["app/root.tsx", "package.json"]),
    );
    expect(Object.keys(zip.files).filter((f) => !zip.files[f]?.dir)).toEqual([
      "app/root.tsx",
      "package.json",
    ]);
  });
});

describe("parseBuilderImportArgs", () => {
  it("defaults to the current folder's name and the convert path", () => {
    expect(
      parseBuilderImportArgs(["--space", "space1"], {}, dir),
    ).toMatchObject({
      dir,
      name: path.basename(dir),
      spaceId: "space1",
      convert: true,
      dryRun: false,
    });
  });

  it("reads the space from the environment and takes --name and --as-is", () => {
    expect(
      parseBuilderImportArgs(
        ["--name=Desk", "--as-is"],
        { BUILDER_SPACE_ID: "space2" },
        dir,
      ),
    ).toMatchObject({ name: "Desk", spaceId: "space2", convert: false });
  });

  it("refuses a missing space, an unknown option and a folder without package.json", () => {
    expect(() => parseBuilderImportArgs([], {}, dir)).toThrow(/--space/);
    expect(() =>
      parseBuilderImportArgs(["--space", "s", "--force"], {}, dir),
    ).toThrow(/Unknown option/);
    expect(() =>
      parseBuilderImportArgs(["--space", "s", os.tmpdir()], {}, dir),
    ).toThrow(/package\.json/);
  });
});

function response(
  status: number,
  body: unknown = {},
  headers: Record<string, string> = {},
) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("importZipToBuilder", () => {
  it("starts the upload, sends the bytes, then creates the project from the upload", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchImpl = vi.fn(
      async (url: string | URL | Request, init?: RequestInit) => {
        calls.push({ url: String(url), init: init ?? {} });
        switch (calls.length) {
          case 1:
            return response(200, {
              uploadUrl: "https://proxy/upload?token=t",
              uploadToken: "tok",
            });
          case 2:
            return response(201, {}, { Location: "https://storage/session" });
          case 3:
            return response(200);
          default:
            return response(200, {
              project: { id: "p1" },
              browserUrl: "https://builder.io/app/projects/p1/development",
            });
        }
      },
    ) as unknown as typeof fetch;

    const zip = new Uint8Array([1, 2, 3]);
    const result = await importZipToBuilder(
      { name: "Desk", spaceId: "space1", convert: true },
      "btk-secret",
      zip,
      "Desk.zip",
      fetchImpl,
    );

    expect(result).toEqual({
      projectId: "p1",
      url: "https://builder.io/app/projects/p1/development",
    });
    expect(calls.map((c) => `${c.init.method} ${c.url}`)).toEqual([
      "POST https://api.builder.io/projects/imports/upload/start?apiKey=space1",
      "POST https://proxy/upload?token=t",
      "PUT https://storage/session",
      "POST https://api.builder.io/projects/create?apiKey=space1",
    ]);
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
      fileName: "Desk.zip",
      size: 3,
    });
    expect(calls[1]?.init.headers).toMatchObject({
      "x-goog-content-length-range": "0,3",
    });
    expect(calls[2]?.init.headers).toEqual({
      "Content-Range": "bytes 0-2/3",
    });
    expect(JSON.stringify(calls.slice(1, 3))).not.toContain("btk-secret");
    expect(JSON.parse(String(calls[3]?.init.body))).toEqual({
      name: "Desk",
      source: {
        kind: "upload",
        uploadToken: "tok",
        origin: "upload",
        convertToAgentNative: true,
      },
    });
  });

  it("explains a refusal while project import is off for the account", async () => {
    const fetchImpl = vi.fn(async () =>
      response(403, { message: "Project import is not enabled" }),
    ) as unknown as typeof fetch;
    await expect(
      importZipToBuilder(
        { name: "Desk", spaceId: "s", convert: true },
        "btk-x",
        new Uint8Array([1]),
        "Desk.zip",
        fetchImpl,
      ),
    ).rejects.toThrow(
      "Starting the upload failed (403): Project import is not enabled. Builder hasn't turned on project import for this account yet.",
    );
  });

  it.each([
    [
      "Invalid or inactive personal access token",
      "Builder doesn't know this token, or it was revoked or has expired",
    ],
    ["Personal access token lacks required scope", "needs write scope"],
    [
      "Personal access token is not authorized for this space",
      "Allow this space on the token",
    ],
  ])("turns Builder's plain-text %j into a fix", async (said, hint) => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(said, {
          status: 403,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
    ) as unknown as typeof fetch;
    const refused = importZipToBuilder(
      { name: "Desk", spaceId: "s", convert: true },
      "btk-x",
      new Uint8Array([1]),
      "Desk.zip",
      fetchImpl,
    );
    await expect(refused).rejects.toThrow(
      `Starting the upload failed (403): ${said}.`,
    );
    await expect(refused).rejects.toThrow(hint);
  });
});

describe("runBuilderImport", () => {
  it("lists what it would send and sends nothing on --dry-run", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    await expect(
      runBuilderImport(["--dry-run"], {}, fetchImpl),
    ).resolves.toBeUndefined();
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(log.mock.calls.flat().join("\n")).toContain("3 files");
  });

  it("asks for the token before uploading anything", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    await expect(
      runBuilderImport(["--space", "s"], {}, fetchImpl),
    ).rejects.toThrow(/BUILDER_PERSONAL_ACCESS_TOKEN/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
