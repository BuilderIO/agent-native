import { existsSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const docsRoot = fileURLToPath(new URL("..", import.meta.url));
const restoreCwd = process.cwd();
let tempRoot: string;
let bundleRoot: string;
let listDocs: { run: (args: Record<string, never>) => Promise<string> };
let searchDocs: { run: (args: { query: string }) => Promise<string> };

describe("production docs actions", () => {
  beforeAll(async () => {
    tempRoot = mkdtempSync(resolve(tmpdir(), "docs-actions-production-"));
    bundleRoot = resolve(tempRoot, "server");
    symlinkSync(
      resolve(docsRoot, "node_modules"),
      resolve(tempRoot, "node_modules"),
      "dir",
    );

    await build({
      configFile: false,
      root: docsRoot,
      logLevel: "error",
      ssr: { noExternal: true },
      build: {
        ssr: true,
        outDir: bundleRoot,
        emptyOutDir: true,
        rollupOptions: {
          input: {
            listDocs: resolve(docsRoot, "actions/list-docs.ts"),
            searchDocs: resolve(docsRoot, "actions/search-docs.ts"),
          },
          output: { entryFileNames: "[name].mjs" },
        },
      },
    });

    process.chdir(tempRoot);
    vi.stubEnv("NODE_ENV", "production");
    listDocs = (
      await import(pathToFileURL(resolve(bundleRoot, "listDocs.mjs")).href)
    ).default;
    searchDocs = (
      await import(pathToFileURL(resolve(bundleRoot, "searchDocs.mjs")).href)
    ).default;
  });

  afterAll(() => {
    process.chdir(restoreCwd);
    vi.unstubAllEnvs();
    if (tempRoot) rmSync(tempRoot, { recursive: true, force: true });
  });

  it("lists docs when the generated asset and source tree are unavailable", async () => {
    expect(existsSync(resolve(tempRoot, "public/docs-source-index.json"))).toBe(
      false,
    );
    expect(existsSync(resolve(tempRoot, "core/docs/content"))).toBe(false);

    const output = await listDocs.run({});

    // oracle-change: /docs/ is the start page; Getting Started has its own address.
    expect(output).toContain("[Agent-Native docs](/docs)");
    expect(output).toContain("[Getting Started](/docs/getting-started)");
    expect(output).toContain("[Onboarding & API Keys](/docs/onboarding)");
  });

  it("searches docs when the generated asset and source tree are unavailable", async () => {
    expect(existsSync(resolve(tempRoot, "public/docs-source-index.json"))).toBe(
      false,
    );
    expect(existsSync(resolve(tempRoot, "core/docs/content"))).toBe(false);

    const output = await searchDocs.run({ query: "registerOnboardingStep" });

    expect(output).toContain("Onboarding");
    expect(output).toContain("**Path:** /docs/onboarding");
  });
});
