import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  assertLazyActionRegistryUsed,
  buildLazyActionRegistry,
  lazyActionRegistryPlugin,
} from "./lazy-action-registry.js";

const tmpDirs: string[] = [];

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.AGENT_NATIVE_LAZY_ACTIONS;
  for (const dir of tmpDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function makeProject(actions: Record<string, string>): string {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "an-lazy-registry-"));
  tmpDirs.push(cwd);
  fs.mkdirSync(path.join(cwd, "actions"));
  fs.mkdirSync(path.join(cwd, ".generated"));
  const imports: string[] = [];
  const entries: string[] = [];
  for (const [name, source] of Object.entries(actions)) {
    fs.writeFileSync(path.join(cwd, "actions", `${name}.ts`), source);
    const ident = `a_${name.replace(/-/g, "_")}`;
    imports.push(`import * as ${ident} from "../actions/${name}";`);
    entries.push(`  ${JSON.stringify(name)}: ${ident},`);
  }
  fs.writeFileSync(
    path.join(cwd, ".generated", "actions-registry.ts"),
    `${imports.join("\n")}\nexport default {\n${entries.join("\n")}\n};\n`,
  );
  return cwd;
}

const plainAction = (description: string, extra = "") =>
  `const defineAction = <T>(definition: T): T => definition;
export default defineAction({
  tool: { description: ${JSON.stringify(description)}, parameters: { type: "object", properties: {} } },
  run: async () => "ok",${extra}
});
`;

describe("buildLazyActionRegistry", () => {
  it("writes a lazy registry with each action's metadata and a dynamic import", async () => {
    const cwd = makeProject({ "list-notes": plainAction("List notes") });
    vi.spyOn(console, "log").mockImplementation(() => undefined);

    const lazyPath = await buildLazyActionRegistry(cwd, {});

    expect(lazyPath).toBe(
      path.join(cwd, ".generated", "actions-registry.lazy.ts"),
    );
    const source = fs.readFileSync(lazyPath ?? "", "utf8");
    expect(source).toContain(
      `"list-notes": lazyActionModule("list-notes", manifest["list-notes"], () => import("../actions/list-notes"))`,
    );
    expect(source).toContain("List notes");
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining("1 actions load on first use"),
    );
    expect(source).not.toContain(
      'import * as a_list_notes from "../actions/list-notes"',
    );
  });

  it("keeps an action eager when its metadata cannot be serialized", async () => {
    const cwd = makeProject({
      "list-notes": plainAction("List notes"),
      "dated-note": plainAction(
        "Dated note",
        "\n  http: { since: new Date(0) },",
      ),
    });
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const lazyPath = await buildLazyActionRegistry(cwd, {});
    const source = fs.readFileSync(lazyPath ?? "", "utf8");

    expect(source).toContain(
      'import * as a_dated_note from "../actions/dated-note";',
    );
    expect(source).toContain(`"dated-note": a_dated_note,`);
    expect(source).toContain('lazyActionModule("list-notes"');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("dated-note"));
  });

  it("fails the build when the actions cannot load at build time", async () => {
    const cwd = makeProject({ broken: "export const tool = ;" });

    await expect(buildLazyActionRegistry(cwd, {})).rejects.toThrow(
      /Loading actions at build time failed.*AGENT_NATIVE_LAZY_ACTIONS=off/s,
    );
  });

  it("keeps the eager registry when lazy loading is turned off", async () => {
    const cwd = makeProject({ broken: "export const tool = ;" });
    process.env.AGENT_NATIVE_LAZY_ACTIONS = "off";
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

    await expect(buildLazyActionRegistry(cwd, {})).resolves.toBeNull();
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("AGENT_NATIVE_LAZY_ACTIONS=off"),
    );
  });

  it("loads an action that imports a bounded task source", async () => {
    const cwd = makeProject({
      "run-task": `import source from "../server/tasks.ts?bounded-task";
if (source.kind !== "bounded-task-source") throw new Error("not a bounded task source");
${plainAction("Run task")}`,
    });
    fs.mkdirSync(path.join(cwd, "server"));
    fs.writeFileSync(
      path.join(cwd, "server", "tasks.ts"),
      "export function add(a: number, b: number) { return a + b; }\n",
    );
    vi.spyOn(console, "log").mockImplementation(() => undefined);

    const lazyPath = await buildLazyActionRegistry(cwd, {});

    expect(fs.readFileSync(lazyPath ?? "", "utf8")).toContain(
      'lazyActionModule("run-task"',
    );
  });

  it("returns null when the project has no generated registry", async () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "an-lazy-registry-"));
    tmpDirs.push(cwd);

    await expect(buildLazyActionRegistry(cwd, {})).resolves.toBeNull();
  });
});

describe("lazyActionRegistryPlugin", () => {
  const cwd = path.join(os.tmpdir(), "an-lazy-plugin-app");
  const lazyPath = path.join(cwd, ".generated", "actions-registry.lazy.ts");
  const importer = path.join(cwd, "server", "plugins", "agent-chat.ts");

  it("swaps the app's eager registry import for the lazy one", () => {
    const plugin = lazyActionRegistryPlugin(cwd, lazyPath);
    expect(
      plugin.resolveId("../../.generated/actions-registry.js", importer),
    ).toBe(lazyPath);
    expect(
      plugin.resolveId("../../.generated/actions-registry", importer),
    ).toBe(lazyPath);
  });

  it("reports that it swapped the registry", () => {
    const onSwap = vi.fn();
    const plugin = lazyActionRegistryPlugin(cwd, lazyPath, onSwap);
    plugin.resolveId("../../server/db.js", importer);
    expect(onSwap).not.toHaveBeenCalled();
    plugin.resolveId("../../.generated/actions-registry.js", importer);
    expect(onSwap).toHaveBeenCalledTimes(1);
  });

  it("fails the build when a built lazy registry was never imported", () => {
    expect(() => assertLazyActionRegistryUsed(lazyPath, false)).toThrow(
      /nothing in the server bundle imported/,
    );
    expect(() => assertLazyActionRegistryUsed(lazyPath, true)).not.toThrow();
    expect(() => assertLazyActionRegistryUsed(null, false)).not.toThrow();
  });

  it("leaves other imports alone", () => {
    const plugin = lazyActionRegistryPlugin(cwd, lazyPath);
    expect(
      plugin.resolveId("../../.generated/actions-registry.js", undefined),
    ).toBeNull();
    expect(plugin.resolveId("./actions-registry.js", importer)).toBeNull();
    expect(plugin.resolveId("../../server/db.js", importer)).toBeNull();
  });
});
