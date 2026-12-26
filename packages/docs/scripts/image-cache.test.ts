import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { afterEach, expect, it, vi } from "vitest";

import { imageCache } from "./image-cache";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "docs-images-"));
  roots.push(root);
  const generator = pathToFileURL(join(root, "render.ts"));
  writeFileSync(generator, "template");
  const create = (font = "regular") =>
    imageCache("cards", generator, () => font, root);
  return { root, generator, create, folder: join(root, "cards") };
}

const roots: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const root of roots.splice(0))
    rmSync(root, { force: true, recursive: true });
});

it("reuses only matching inputs, discards retired entries and keeps unchanged manifests stable", async () => {
  const { create, generator, folder } = fixture();
  const render = vi.fn(async () => Buffer.from("image"));
  const first = create();
  await first.get("title", render);
  await first.get("retired", render);
  first.finish();
  const next = create();
  expect(await next.get("title", render)).toEqual(Buffer.from("image"));
  expect(render).toHaveBeenCalledTimes(2);
  next.finish();
  const manifest = () => readFileSync(join(folder, "manifest"), "utf8");
  const key = manifest();
  expect(readdirSync(folder).sort()).toEqual([key, "manifest"].sort());
  const same = create();
  await same.get("title", render);
  same.finish();
  expect(manifest()).toBe(key);
  await create("bold").get("title", render);
  writeFileSync(generator, "changed template");
  await create().get("title", render);
  expect(render).toHaveBeenCalledTimes(4);
});

it("regenerates damaged or misplaced entries and tolerates an unavailable cache", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const { create, folder, generator } = fixture();
  const render = vi.fn(async () => Buffer.from("new"));
  const cache = create();
  await cache.get("first", async () => Buffer.from("old"));
  cache.finish();
  const first = join(folder, readFileSync(join(folder, "manifest"), "utf8"));
  expect(warn).not.toHaveBeenCalled();
  const old = readFileSync(first);
  writeFileSync(first, "corrupt");
  expect(await create().get("first", render)).toEqual(Buffer.from("new"));
  expect(warn).toHaveBeenCalledExactlyOnceWith(
    expect.stringContaining(readFileSync(join(folder, "manifest"), "utf8")),
  );
  const next = create();
  await next.get("second", render);
  next.finish();
  writeFileSync(
    join(folder, readFileSync(join(folder, "manifest"), "utf8")),
    old,
  );
  expect(await create().get("second", render)).toEqual(Buffer.from("new"));
  const disabled = imageCache(
    "pictures",
    generator,
    undefined,
    join(folder, "manifest"),
  );
  expect(await disabled.get("first", render)).toEqual(Buffer.from("new"));
  expect(warn).toHaveBeenLastCalledWith(
    expect.stringContaining("pictures unavailable"),
  );
  await expect(
    disabled.get("missing", async () => {
      throw new Error("invalid source");
    }),
  ).rejects.toThrow("invalid source");
});
