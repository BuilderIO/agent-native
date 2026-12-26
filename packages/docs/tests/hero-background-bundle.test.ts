import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const DOCS_ROOT = path.resolve(import.meta.dirname, "..");
const CLIENT_DIR = path.join(DOCS_ROOT, "dist");
const SERVER_DIR = path.join(
  DOCS_ROOT,
  ".netlify",
  "functions-internal",
  "server",
);

const built = existsSync(path.join(CLIENT_DIR, "assets"));
const serverBuilt = existsSync(SERVER_DIR);
const describeBuilt = built ? describe : describe.skip;
const describeServer = serverBuilt ? describe : describe.skip;

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

describeBuilt("prerendered homepage", () => {
  it("ships no GPU code in the prerendered HTML", () => {
    const index = path.join(CLIENT_DIR, "index.html");
    expect(existsSync(index)).toBe(true);
    const html = readFileSync(index, "utf8");
    expect(html).not.toContain("navigator.gpu");
    expect(html).not.toContain("requestAdapter");
    expect(html).not.toContain("@fragment");
    expect(html).not.toContain("textureSample");
  });
});

describeBuilt("client bundle", () => {
  it("keeps GPU code out of the homepage route and its imports", () => {
    // oracle-change: The router manifest identifies the homepage even when chunk names are opaque.
    const manifests = readdirSync(path.join(CLIENT_DIR, "assets")).filter(
      (name) => /^manifest-.*\.js$/.test(name),
    );
    expect(manifests).toHaveLength(1);
    const [filename] = manifests;
    if (!filename) throw new Error("Missing route manifest");
    const manifest = readFileSync(
      path.join(CLIENT_DIR, "assets", filename),
      "utf8",
    );
    const { routes } = JSON.parse(
      manifest
        .replace(/^window\.__reactRouterManifest\s*=\s*/, "")
        .replace(/;\s*$/, ""),
    ) as {
      routes: Partial<Record<string, { module: string; imports?: string[] }>>;
    };
    const homepage = routes["routes/_index"];
    if (!homepage) throw new Error("Missing homepage route");
    for (const file of [homepage.module, ...(homepage.imports ?? [])]) {
      const source = readFileSync(path.join(CLIENT_DIR, file), "utf8");
      expect(source).not.toContain("fft-ocean-live");
      expect(source).not.toContain("VGPUError");
    }
  });

  it("keeps the retired ocean renderer out of all client chunks", () => {
    // oracle-change: The Framework redesign removed the ocean hero in #11471.
    const scripts = walk(path.join(CLIENT_DIR, "assets")).filter((file) =>
      /\.[cm]?js$/.test(file),
    );
    expect(scripts.length).toBeGreaterThan(0);
    expect(
      scripts.filter((file) =>
        /fft-ocean-live|VGPUError/.test(readFileSync(file, "utf8")),
      ),
    ).toEqual([]);
  });
});

describeServer("server bundle", () => {
  it("keeps the Dawn native adapter out of the docs function", () => {
    const offenders = walk(SERVER_DIR).filter((file) => {
      if (/(?:vgpu|dawn)/i.test(file) && file.endsWith(".node")) return true;
      if (!/\.(js|mjs|cjs)$/.test(file)) return false;
      return readFileSync(file, "utf8").includes("@vgpu/adapter-node");
    });
    expect(offenders.map((file) => path.relative(DOCS_ROOT, file))).toEqual([]);
  });

  it("keeps the retired ocean renderer out of all server chunks", () => {
    // oracle-change: The Framework redesign removed the last docs use of this renderer.
    const scripts = walk(SERVER_DIR).filter((file) => /\.[cm]?js$/.test(file));
    expect(scripts.length).toBeGreaterThan(0);
    expect(
      scripts.filter((file) =>
        /fft-ocean-live|VGPUError/.test(readFileSync(file, "utf8")),
      ),
    ).toEqual([]);
  });

  it("reports the server bundle size so a regression is visible in CI logs", () => {
    const total = walk(SERVER_DIR)
      .map((file) => statSync(file).size)
      .reduce((sum, size) => sum + size, 0);
    console.info(`docs server bundle: ${(total / 1_000_000).toFixed(1)}MB`);
    expect(total).toBeGreaterThan(0);
  });
});
