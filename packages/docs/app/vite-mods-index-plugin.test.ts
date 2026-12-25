import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, expect, it, vi } from "vitest";

import { stampModsIndex } from "./vite-mods-index-plugin";

const roots: string[] = [];

afterEach(() => {
  vi.restoreAllMocks();
  for (const root of roots.splice(0))
    fs.rmSync(root, { recursive: true, force: true });
});

function repository() {
  const root = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "docs-mods-index-")),
  );
  roots.push(root);
  const docs = path.join(root, "packages/docs");
  const output = path.join(docs, "build/client/mods/index.json");
  const source = path.join(docs, "public/mods/index.json");
  const mod = path.join(root, "mods/fixture/custom/mod.json");
  for (const file of [output, source, mod]) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, '{"schemaVersion":1,"mods":[]}');
  }
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  git("init", "-q");
  git("add", "mods", "packages/docs/public");
  git(
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=test@example.invalid",
    "commit",
    "-qm",
    "Mods",
  );
  return {
    docs,
    output,
    mod,
    head: git("rev-parse", "HEAD"),
    committedAt: Number(git("show", "-s", "--format=%ct", "HEAD")),
  };
}

it("records the published commit with its time and keeps the listings", () => {
  const { docs, output, head, committedAt } = repository();
  stampModsIndex(docs, output);
  stampModsIndex(docs, output);
  expect(JSON.parse(fs.readFileSync(output, "utf8"))).toEqual({
    schemaVersion: 1,
    mods: [],
    revision: head,
    committedAt,
  });
  expect(committedAt).toBeGreaterThan(1_700_000_000);
});

it("doesn't name a commit that lacks the local mods", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { docs, output, mod } = repository();
  fs.writeFileSync(mod, "edited");
  stampModsIndex(docs, output);
  expect(JSON.parse(fs.readFileSync(output, "utf8"))).toEqual({
    schemaVersion: 1,
    mods: [],
  });
  expect(warn).toHaveBeenCalledOnce();
});
