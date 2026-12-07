import path from "node:path";
import { fileURLToPath } from "node:url";

import { build as esbuildBuild } from "esbuild";
import { build as viteBuild } from "vite";
import { describe, expect, it } from "vitest";

import { getMcpAppWidgetEmbedBootScriptBody } from "./mcp-app-widget-embed.js";

const entry = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "mcp-app-widget-embed.ts",
);

type BootScriptBuilder = typeof getMcpAppWidgetEmbedBootScriptBody;

function loadBootScriptBuilder(cjs: string): BootScriptBuilder {
  const module = { exports: {} as Record<string, unknown> };
  new Function("module", "exports", "require", cjs)(
    module,
    module.exports,
    () => {
      throw new Error("unexpected external import");
    },
  );
  return module.exports.getMcpAppWidgetEmbedBootScriptBody as BootScriptBuilder;
}

async function esbuildVariant(options: {
  minify: boolean;
  target: string;
  keepNames: boolean;
}): Promise<BootScriptBuilder> {
  const result = await esbuildBuild({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: "cjs",
    platform: "neutral",
    logLevel: "silent",
    ...options,
  });
  return loadBootScriptBuilder(result.outputFiles[0].text);
}

async function viteVariant(minify: boolean): Promise<BootScriptBuilder> {
  const output = await viteBuild({
    configFile: false,
    logLevel: "silent",
    build: {
      write: false,
      minify,
      ssr: entry,
      rollupOptions: { output: { format: "cjs" } },
    },
  });
  const bundles = Array.isArray(output) ? output : [output];
  const chunk = bundles
    .flatMap((bundle) => ("output" in bundle ? bundle.output : []))
    .find((item) => item.type === "chunk" && item.isEntry);
  if (!chunk || chunk.type !== "chunk") throw new Error("no entry chunk");
  return loadBootScriptBuilder(chunk.code);
}

describe("MCP app widget boot script across bundle transforms", () => {
  // React hydrates the SSR <script> body against the client one, so the dynamic
  // workspace script must be byte-identical however each bundle was compiled.
  it("renders identical dynamic workspace script bodies", async () => {
    const variants = {
      source: getMcpAppWidgetEmbedBootScriptBody,
      esbuildPlain: await esbuildVariant({
        minify: false,
        target: "esnext",
        keepNames: false,
      }),
      esbuildMinified: await esbuildVariant({
        minify: true,
        target: "esnext",
        keepNames: false,
      }),
      esbuildLowered: await esbuildVariant({
        minify: false,
        target: "es2015",
        keepNames: true,
      }),
      viteSsr: await viteVariant(false),
      viteSsrMinified: await viteVariant(true),
    };

    const [reference, ...rest] = Object.entries(variants).map(
      ([name, build]) => [name, build(undefined, true)] as const,
    );
    for (const [name, script] of rest) {
      expect(script, `${name} vs ${reference[0]}`).toBe(reference[1]);
    }
  }, 60_000);
});
