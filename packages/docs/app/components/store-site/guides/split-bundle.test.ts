// Builds the guide registry the way a browser gets it and reads the chunks.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { build, type Rollup } from "vite";
import { assert, expect, it } from "vitest";

import { guideSplitPlugin } from "../../../vite-guide-split-plugin";

const guides = path.dirname(fileURLToPath(import.meta.url));
const kinds = ["alternatives", "apps", "comparisons", "originals"];

/** A stretch of plain prose from each guide file, long enough to be its own. */
function markers() {
  const found = new Map<string, string>();
  const texts = new Map<string, string>();
  for (const kind of kinds)
    for (const file of readdirSync(path.join(guides, kind)))
      if (file.endsWith(".ts") && !/^(index|types)\.ts$|test/.test(file))
        texts.set(
          kind + "/" + file.slice(0, -3),
          // The build drops comments.
          readFileSync(path.join(guides, kind, file), "utf8").replace(
            /^\s*(\/\/|\*|\/\*).*$/gm,
            "",
          ),
        );
  for (const [name, text] of texts) {
    const own = [...text.matchAll(/[A-Za-z][A-Za-z ,]{60,}/g)]
      .map(([run]) => run)
      .find((run) =>
        [...texts].every(([other, t]) => other === name || !t.includes(run)),
      );
    if (own) found.set(name, own);
  }
  return found;
}

it("ships each guide on its own, apart from the registry and other guides", async () => {
  const result = (await build({
    configFile: false,
    logLevel: "silent",
    plugins: [guideSplitPlugin()],
    build: {
      write: false,
      minify: false,
      rollupOptions: {
        input: ["load.ts", "index.ts", "comparisons/index.ts"].map((file) =>
          path.join(guides, file),
        ),
        preserveEntrySignatures: "strict",
      },
    },
  })) as Rollup.RollupOutput;
  const output = result.output.filter((item) => item.type === "chunk");
  // The review list's card text is the one chunk with a line from every review.
  const cards = output.filter((chunk) => chunk.name.includes("guide-cards"));
  expect(cards).toHaveLength(1);
  const [card] = cards;
  assert(card);
  const chunks = output.filter((chunk) => chunk !== card);
  const prose = markers();
  expect(prose.size).toBeGreaterThan(200);
  const held = chunks.map((chunk) => ({
    name: chunk.fileName,
    guides: [...prose].filter(([, run]) => chunk.code.includes(run)),
  }));
  expect(
    held
      .filter((chunk) => chunk.guides.length > 1)
      .map((chunk) => [chunk.name, chunk.guides.map(([name]) => name)]),
  ).toEqual([]);
  // The guides are all there, each in a chunk a page asks for by name.
  // The guides are all there, each in a chunk a page asks for by name.
  const shipped = held.flatMap((chunk) => chunk.guides.map(([name]) => name));
  expect([...prose.keys()].filter((name) => !shipped.includes(name))).toEqual(
    [],
  );

  expect(
    chunks.filter((chunk) => card.imports.includes(chunk.fileName)),
  ).toEqual([]);

  // What every page starts with: the entries and what they import outright.
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const start = new Set(
    chunks.filter((chunk) => chunk.isEntry).map((chunk) => chunk.fileName),
  );
  for (const name of start)
    for (const next of byName.get(name)?.imports ?? []) start.add(next);
  expect(start).not.toContain(card.fileName);
  expect(
    held.filter((chunk) => start.has(chunk.name) && chunk.guides.length),
  ).toEqual([]);
}, 120_000);
