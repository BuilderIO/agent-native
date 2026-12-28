import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  atomic,
  check,
  command,
  Failure,
  git,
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
export interface Source {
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
  // The website build records the commit it published, so packages stay readable
  // after main moves on.
  revision?: string;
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
      (data.revision === undefined || oid(data.revision)) &&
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
// Limit the silence, not the total time. A slow connection can finish a large
// patch, and a dead one still fails quickly. Race each read, because Node's
// fetch can ignore an abort once the body is streaming.
export async function download(url: string) {
  const stop = new AbortController();
  async function arrive<T>(work: Promise<T>) {
    let timer;
    const silence = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Failure(1, "No data arrived for 12 seconds")),
        12000,
      );
    });
    try {
      return await Promise.race([work, silence]);
    } finally {
      clearTimeout(timer);
    }
  }
  let reader;
  try {
    const res = await arrive(
      fetch(url, { signal: stop.signal, redirect: "error" }),
    );
    check(res.ok, "Fetch failed: HTTP " + res.status, 1);
    check(res.body, "Empty response", 1);
    reader = res.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await arrive(reader.read());
      if (done) break;
      size += value.length;
      check(size <= 2 * 1024 * 1024, "Response too large");
      chunks.push(value);
    }
    return new TextDecoder("utf8", { fatal: true }).decode(
      Buffer.concat(chunks),
    );
  } catch (error) {
    // Close the connection, or it keeps the command from exiting.
    stop.abort();
    void reader?.cancel().catch(() => undefined);
    throw error;
  }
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
  try {
    const text = await download(endpoint);
    const data = catalogData(JSON.parse(text));
    atomic(cache, text);
    return { data, origin: "live" };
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
// Payload bytes come from reviewed main, never from the website that serves the
// index, so neither one alone can change what gets applied.
async function published(data: Catalog, path: string, digest: string) {
  const { repository, revision } = data;
  check(repository, "This catalog has no package source");
  const file = "mods/" + path;
  let problem: string;
  try {
    const text = await download(
      "https://raw.githubusercontent.com/" + repository + "/main/" + file,
    );
    if (hash(text) === digest) return text;
    problem = "Digest mismatch";
  } catch (error) {
    problem = error instanceof Error ? error.message : String(error);
    check(
      !/HTTP (?:401|403|429)$/.test(problem),
      "GitHub refused to serve " + path + ". " + problem + ". Try again later.",
      1,
    );
  }
  // Main can move ahead of the index until the website deploys. GitHub also
  // serves fork commits under the parent repository, so accept the index's
  // revision only from main's own history.
  const dir = mkdtempSync(join(tmpdir(), "an-mod-payload-"));
  const url = "https://github.com/" + repository + ".git";
  try {
    git(dir, ["init", "-q", "--bare"]);
    git(dir, ["remote", "add", "origin", url]);
    git(dir, ["config", "http.lowSpeedLimit", "1"]);
    git(dir, ["config", "http.lowSpeedTime", "30"]);
    const flags = ["-q", "--no-tags", "--depth=1000", "--filter=tree:0"];
    git(dir, ["fetch", ...flags, "origin", "main"]);
    if (revision)
      check(
        git(dir, ["rev-list", "FETCH_HEAD"]).split("\n").includes(revision),
        "The catalog's revision is not in recent main",
      );
    const ref = revision ?? "FETCH_HEAD";
    return command(dir, "git", ["show", ref + ":" + file]);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Failure(
      1,
      "Could not download " + path + ". " + problem + ". " + reason,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
export async function payload(data: Catalog, path: string, digest: string) {
  const file = join(stateHome(), "objects", digest);
  const bundled = new URL("./objects/" + digest, import.meta.url);
  const text = existsSync(file)
    ? read(file)
    : existsSync(bundled)
      ? readFileSync(bundled, "utf8")
      : await published(data, path, digest);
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
    (
      manifest.target?.repo ??
      bundledCatalog().apps.find((a) => a.id === row.app)?.repo
    )?.toLowerCase() === app.repo.toLowerCase(),
    "Package target does not match catalog",
  );
  return {
    manifest,
    patch,
    source:
      data.repository === "BuilderIO/agent-native"
        ? "BuilderIO/agent-native/mods/" +
          path +
          "@" +
          (data.revision ?? "main")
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
