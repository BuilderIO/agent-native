import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  atomic,
  check,
  hash,
  json,
  oid,
  read,
  repoName,
  slug,
  stateHome,
} from "./runtime.ts";

export interface App {
  id: string;
  name: string;
  aliases?: string[];
  repo: string;
  base?: string;
  recipe?: { file: string; digest: string }[];
}
export interface Proof {
  stock: string;
  payload: string;
  recipe: "desktop" | "upstream";
}
interface Source {
  proof?: Proof;
  id: string;
  base: string;
  version: number;
  manifest: string;
  patch: string;
  identity: string;
}
export interface Listing {
  id: string;
  app: string;
  title: string;
  summary: string;
  url: string;
  source?: Source;
  status: string;
}
export interface Catalog {
  schemaVersion: 1;
  desktop?: string;
  repository?: "BuilderIO/agent-native";
  apps: App[];
  mods: Listing[];
}
export const endpoint = "https://www.agent-native.com/mods/index.json";
export function catalogData(input: unknown) {
  check(
    input &&
      typeof input === "object" &&
      "schemaVersion" in input &&
      input.schemaVersion === 1,
    "Unsupported catalog",
  );
  const data = input as Catalog;
  check(
    (data.repository === "BuilderIO/agent-native" ||
      (data.desktop && oid(data.desktop))) &&
      Array.isArray(data.apps) &&
      Array.isArray(data.mods),
    "Invalid catalog",
  );
  const ids = new Set<string>();
  for (const app of data.apps) {
    check(
      slug(app.id) &&
        repoName(app.repo) &&
        typeof app.name === "string" &&
        (app.aliases === undefined ||
          (Array.isArray(app.aliases) &&
            app.aliases.every(
              (alias) => typeof alias === "string" && alias.trim(),
            ))) &&
        (!app.base || oid(app.base)) &&
        !ids.has(app.id),
      "Invalid catalog target: " + app.id,
    );
    ids.add(app.id);
    for (const row of app.recipe ?? [])
      check(
        /^\d+[\w.-]*\.patch$/.test(row.file) &&
          /^[a-f0-9]{64}$/.test(row.digest),
        "Invalid base recipe",
      );
  }
  const names = new Set<string>();
  for (const mod of data.mods) {
    check(
      slug(mod.id) &&
        slug(mod.app) &&
        typeof mod.title === "string" &&
        typeof mod.summary === "string",
      "Invalid listing: " + mod.id,
    );
    const s = mod.source;
    if (s?.proof)
      check(
        oid(s.proof.stock) && oid(s.proof.payload),
        "Invalid source tree proof",
      );
    if (s)
      check(
        ids.has(mod.app) &&
          slug(s.id) &&
          oid(s.base) &&
          [s.patch, s.manifest, s.identity].every((d) =>
            /^[a-f0-9]{64}$/.test(d),
          ),
        "Invalid source pin",
      );
    for (const name of new Set([mod.id, s?.id ?? mod.id])) {
      check(!names.has(name), "Ambiguous mod: " + name);
      names.add(name);
    }
  }
  return data;
}
async function download(url: string) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    redirect: "error",
  });
  check(res.ok, "Fetch failed: HTTP " + res.status, 1);
  const chunks = [];
  let size = 0;
  check(res.body, "Empty response", 1);
  for await (const chunk of res.body) {
    size += chunk.length;
    check(size <= 2 * 1024 * 1024, "Response too large");
    chunks.push(chunk);
  }
  return new TextDecoder("utf8", { fatal: true }).decode(Buffer.concat(chunks));
}
export function bundledCatalog() {
  const path = import.meta.filename.endsWith(".ts")
    ? "../../docs/public/mods/index.json"
    : "./catalog.json";
  return catalogData(
    JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")),
  );
}
export async function catalog(file?: string) {
  if (file) return { data: catalogData(json(file)), origin: "local" };
  const cache = join(stateHome(), "catalog.json");
  let text: string;
  try {
    text = await download(endpoint);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "offline";
    if (existsSync(cache))
      return { data: catalogData(json(cache)), origin: "cache", reason };
    return {
      data: bundledCatalog(),
      origin: "bundled",
      reason,
    };
  }
  const data = catalogData(JSON.parse(text));
  atomic(cache, text);
  return { data, origin: "live" };
}
export function search(data: Catalog, term: string, app?: string) {
  const normalize = (text: string) =>
    text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[-_\s]+/g, " ")
      .trim();
  const words = normalize(term).split(" ");
  const apps = new Map(data.apps.map((a) => [a.id, a]));
  return data.mods.filter((m) => {
    if (app && m.app !== app) return false;
    const target = apps.get(m.app);
    const text = normalize(
      [
        m.id,
        m.source?.id,
        m.title,
        m.summary,
        m.app,
        target?.name,
        target?.repo,
        ...(target?.aliases ?? []),
      ].join(" "),
    );
    return words.every((word) => text.includes(word));
  });
}
export function listing(data: Catalog, ref: string) {
  const mod = data.mods.find((m) => m.id === ref || m.source?.id === ref);
  check(mod, "No such mod: " + ref);
  return mod;
}
export async function payload(data: Catalog, path: string, digest: string) {
  const file = join(stateHome(), "objects", digest);
  const bundled = new URL("./objects/" + digest, import.meta.url);
  const text = existsSync(file)
    ? read(file)
    : existsSync(bundled)
      ? readFileSync(bundled, "utf8")
      : await download(
          data.repository === "BuilderIO/agent-native"
            ? "https://raw.githubusercontent.com/BuilderIO/agent-native/main/mods/" +
                path
            : "https://raw.githubusercontent.com/BuilderIO/agent-native-desktop/" +
                data.desktop +
                "/agent-native/mods/" +
                path,
        );
  check(hash(text) === digest, "Digest mismatch for " + path);
  if (!existsSync(file)) atomic(file, text);
  return text;
}
export async function fromStore(data: Catalog, ref: string) {
  const row = listing(data, ref),
    s = row.source;
  check(s, "This listing requires Desktop and has no standalone source patch");
  const path = row.app + "/" + s.id;
  const manifest = JSON.parse(
    await payload(data, path + "/mod.json", s.manifest),
  );
  const patch = await payload(data, path + "/changes.patch", s.patch);
  check(
    manifest.app === row.app &&
      manifest.id === s.id &&
      manifest.base === s.base &&
      manifest.version === s.version &&
      hash((row.app === "t3" ? s.base : "") + patch) === s.identity,
    "Package does not match catalog",
  );
  const app = data.apps.find((a) => a.id === row.app);
  check(app, "Unknown source target");
  check(
    manifest.target === undefined ||
      manifest.target?.repo?.toLowerCase() === app.repo.toLowerCase(),
    "Package target does not match catalog",
  );
  return {
    manifest,
    patch,
    source:
      data.repository === "BuilderIO/agent-native"
        ? "BuilderIO/agent-native/mods/" + path + "@main"
        : "BuilderIO/agent-native-desktop/agent-native/mods/" +
          path +
          "@" +
          data.desktop,
    repo: app.repo,
    alias: row.id,
    identity: s.identity,
    proof: s.proof,
  };
}
