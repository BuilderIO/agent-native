import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { format } from "oxfmt";

import { apps } from "../../docs/app/components/store-site/store-content";
import { hasPublicModPage } from "../../docs/app/components/store-site/store-mod-details";
import { mods } from "../../docs/app/components/store-site/store-mods-data";
import {
  modName,
  modSummary,
} from "../../docs/app/components/store-site/store-mods-text";
import { readModPackage } from "../desktop/modPackage.ts";
import type { StoreClip } from "../desktop/store/videoPlayback.ts";
import { nativeApps } from "../src/native-apps.ts";

const root = join(import.meta.dirname, "../../../mods");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const hash = (text: string | Buffer) =>
  createHash("sha256").update(text).digest("hex");
const slugs: Partial<Record<string, string>> = {
  "agent-inbox": "inbox",
  "figcraft-classic": "figcraft-classic-tools",
  "photocraft-history": "photocraft-history-wipe",
  "pdfcraft-ocr": "pdfcraft-compare-ocr",
  "hyperframes-narration": "hyperframes-linked-narration",
  "squoosh-batch": "squoosh-batch-compression",
  "excalidraw-code": "excalidraw-code-window",
};
// Record only comparisons made with the complete source recipe at these pins.
const comparisons: Record<
  string,
  { stock: string; payload: string; recipe: string }
> = {
  "3f4c1876c7ebe6f63b0a53672246f381f2d4c816f47dbef983870aed6e998889": {
    recipe: "desktop",
    stock: "0ba393614836934528b473a2da57bf610c54d2ab",
    payload: "e62aa7f6ff172d6bee4dec3a684046ac4fa84f49",
  },
  "3f4c8e719b70d42407d9166ccffeaebd22114e6d43221c9edda4a8932624e04f": {
    recipe: "upstream",
    stock: "d3311e5625898710e0479761bcff509a2e4e6ee9",
    payload: "4ca1fbfa364310c7456db18db5711ba8958f17df",
  },
};
const extra: {
  id: string;
  app: string;
  title: string;
  summary: string;
  url: string;
}[] = [];
const videos: Record<string, StoreClip & { id: string }> = {};
const packages = new Map();
const targets = new Map(nativeApps.map(({ id, base }) => [id, base]));
for (const path of Object.keys(JSON.parse(read("source-lock.json")))) {
  const manifest = read(path + "/mod.json");
  const {
    manifest: metadata,
    patch,
    videoSize,
  } = readModPackage(join(root, path));
  const { app, id, base, version, kind, video } = metadata;
  const slug = slugs[id] ?? id;
  if (
    kind !== "source" ||
    path !== app + "/" + id ||
    mods.some((m) => m.id === slug && m.app !== app) ||
    packages.has(slug)
  )
    throw Error("Unmatched package " + path);
  if (video && videoSize) {
    const url = "/store-preview/mods/" + slug + ".mp4";
    const bytes = readFileSync(join(root, path, video));
    if (mods.some((m) => m.id === slug))
      writeFileSync("../docs/public" + url, bytes);
    videos[slug] = {
      id,
      src: url + "?v=" + hash(bytes).slice(0, 10),
      ...videoSize,
    };
  }
  if (!mods.some((m) => m.id === slug)) {
    const { title, summary } = metadata;
    extra.push({
      id: slug,
      app,
      title,
      summary,
      url: "https://github.com/BuilderIO/agent-native/tree/main/mods/" + path,
    });
  }
  if (targets.has(app) && targets.get(app) !== base)
    throw Error("Mixed pins for " + app);
  targets.set(app, base);
  packages.set(slug, {
    id,
    version,
    base,
    manifest: hash(manifest),
    patch: hash(patch),
    proof: comparisons[hash(patch)],
    identity: hash((app === "t3" ? base : "") + patch),
  });
}
const index = {
  schemaVersion: 1,
  // v0.1.3 and earlier require the final legacy Desktop pin to read the index.
  desktop: "b1055f623e2ec3b4c3470e6eb4484191d6dee797",
  repository: "BuilderIO/agent-native",
  apps: [
    ...apps,
    ...nativeApps
      .filter((native) => !apps.some((a) => a.id === native.id))
      .map(({ id, name, repo, aliases }) => ({
        id,
        name,
        source: "https://github.com/" + repo,
        aliases,
      })),
    ...(!apps.some((a) => String(a.id) === "actual-budget")
      ? [
          {
            id: "actual-budget",
            name: "Actual Budget",
            source: "https://github.com/actualbudget/actual",
            aliases: undefined,
          },
        ]
      : []),
  ].flatMap(({ id, name, source, aliases }) => {
    const repo = /^https:\/\/github.com\/([\w.-]+\/[\w.-]+)/.exec(source)?.[1];
    if (!repo) return [];
    const native = nativeApps.find((a) => a.id === id);
    if (native && native.repo !== repo)
      throw Error("Unexpected repository for " + id);
    const base = targets.get(id);
    const recipe =
      base && existsSync(join(root, id))
        ? readdirSync(join(root, id))
            .filter((f) => /^\d+.*\.patch$/.test(f))
            .sort()
            .map((file) => ({ file, digest: hash(read(id + "/" + file)) }))
        : undefined;
    return [{ id, name, aliases, repo, base, recipe }];
  }),
  mods: [
    ...mods.map((mod) => {
      const { id, app } = mod;
      return {
        id,
        app,
        title: modName(id),
        summary: modSummary(id),
        url:
          "https://www.agent-native.com/apps/" +
          (hasPublicModPage(mod) ? "mods/" + id + "/" : "?tab=mods&mod=" + id),
        status: packages.has(id) ? "source" : "desktop",
        source: packages.get(id),
      };
    }),
    ...extra.map((m) => ({
      ...m,
      status: "source",
      source: packages.get(m.id),
    })),
  ],
};
for (const id of targets.keys())
  if (!index.apps.some((a) => a.id === id)) throw Error("Missing target " + id);
async function formatted(file: string, value: unknown) {
  const { code, errors } = await format(file, JSON.stringify(value, null, 2), {
    printWidth: 80,
  });
  if (errors.length) throw Error(errors.map((e) => e.message).join("\n"));
  return code;
}
const output = "../docs/public/mods/index.json";
const code = await formatted(output, index);
// The website shows a command for these instead of a link to Desktop.
const commandMods = "../docs/app/components/store-site/store-command-mods.json";
writeFileSync(
  commandMods,
  await formatted(
    commandMods,
    mods
      .filter(
        ({ id, app }) =>
          packages.has(id) && nativeApps.some((native) => native.id === app),
      )
      .map(({ id }) => id),
  ),
);
writeFileSync(
  "desktop/store/store-mod-videos.json",
  JSON.stringify(videos, null, 2) + "\n",
);
writeFileSync(output, code);
console.log(
  index.mods.length,
  "listings,",
  packages.size,
  "source packages,",
  targets.size,
  "pinned apps",
);
