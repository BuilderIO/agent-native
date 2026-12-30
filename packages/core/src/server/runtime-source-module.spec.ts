import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { createJiti } from "jiti";
import { afterEach, expect, it, vi } from "vitest";

import { importRuntimeSourceModule } from "./runtime-source-module.js";

vi.mock("jiti", { spy: true });

const dirs: string[] = [];

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

function fixture(extension = "ts", source = 'export const label = "Inbox";') {
  const dir = mkdtempSync(join(tmpdir(), "runtime-source-"));
  dirs.push(dir);
  const action = join(dir, "action." + extension);
  writeFileSync(action, "globalThis.loadAction(); " + source);
  return { action, dir };
}

function failOnce(error: unknown) {
  vi.stubGlobal(
    "loadAction",
    vi.fn().mockImplementationOnce(() => {
      throw error;
    }),
  );
}

async function missingImport(dir: string, specifier: string) {
  const file = join(dir, "native.cjs");
  writeFileSync(file, `module.exports = import(${JSON.stringify(specifier)});`);
  const pending: Promise<unknown> = createRequire(import.meta.url)(file);
  return pending.catch((error: unknown) => error);
}

it("loads a .js import from the matching TypeScript source", async () => {
  const { action, dir } = fixture(
    "ts",
    'export { label } from "./manifest.js";',
  );
  writeFileSync(join(dir, "manifest.ts"), 'export const label = "Inbox";');
  failOnce(await missingImport(dir, "./manifest.js"));
  await expect(importRuntimeSourceModule(action)).resolves.toMatchObject({
    label: "Inbox",
  });
  expect(createJiti).toHaveBeenCalledOnce();
});

it.each(["./missing.js", "absent-npm-package"])(
  "preserves Node's original error for %s without retrying",
  async (specifier) => {
    const { action, dir } = fixture();
    const error = await missingImport(dir, specifier);
    expect(error).toMatchObject({ code: "ERR_MODULE_NOT_FOUND" });
    failOnce(error);
    await expect(importRuntimeSourceModule(action)).rejects.toBe(error);
    expect(createJiti).not.toHaveBeenCalled();
  },
);

it.each([
  ["ERR_MODULE_NOT_FOUND", "manifest.ts"],
  ["ERR_MODULE_NOT_FOUND", "manifest.jsx"],
  ["ERR_PERMISSION_DENIED", "manifest.js"],
])("leaves %s for %s alone even with a .ts sibling", async (code, file) => {
  const { action, dir } = fixture();
  writeFileSync(join(dir, "manifest.ts"), "export {};");
  const error = { code, url: pathToFileURL(join(dir, file)).href };
  failOnce(error);
  await expect(importRuntimeSourceModule(action)).rejects.toBe(error);
  expect(createJiti).not.toHaveBeenCalled();
});

it.each([
  new Error("action startup failed"),
  null,
  "action startup failed",
  { code: "ERR_MODULE_NOT_FOUND", url: "https://example.test/module.js" },
  { code: "ERR_MODULE_NOT_FOUND", url: 42 },
])("does not retry an error thrown by an action (%j)", async (error) => {
  const { action } = fixture();
  failOnce(error);
  await expect(importRuntimeSourceModule(action)).rejects.toBe(error);
  expect(createJiti).not.toHaveBeenCalled();
});

it.each([
  { code: "ERR_UNKNOWN_FILE_EXTENSION" },
  new Error('Unknown file extension ".ts"'),
])("retries an unknown TypeScript extension (%j)", async (error) => {
  const { action } = fixture();
  failOnce(error);
  await expect(importRuntimeSourceModule(action)).resolves.toMatchObject({
    label: "Inbox",
  });
  expect(createJiti).toHaveBeenCalledOnce();
});

it("does not retry a JavaScript action", async () => {
  const { action } = fixture("js");
  const error = { code: "ERR_UNKNOWN_FILE_EXTENSION" };
  failOnce(error);
  await expect(importRuntimeSourceModule(action)).rejects.toBe(error);
  expect(createJiti).not.toHaveBeenCalled();
});
