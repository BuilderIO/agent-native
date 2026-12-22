// @effect-diagnostics nodeBuiltinImport:off -- The catalog caches reviewed mods in disposable profile folders.

import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import { localModCatalog } from "./LocalModCatalog.ts";
import { directory as checkedDirectory } from "./ModDirectory.ts";
import { T3_GUEST_PREVIEW_CAPABILITY } from "./previewCapability.ts";
import { reviewedT3Mods } from "./ReviewedT3Mods.ts";
import { sourceModKey, type SourceModPackage } from "./SourceModPackage.ts";
import { readJson } from "./SourceModStore.ts";
type SourceMod = SourceModPackage<"t3">;
// Contributors read the public repo anonymously and never need access to a private review queue.
const publicRepo = "BuilderIO/agent-native";
// Scoped to one directory of the existing public repo, so merges go through its normal review.
const publicDirectory = "community-mods/t3";
const directory = "reviewed/t3";
const maxFile = 4 * 1024 * 1024;
const maxTotal = 16 * 1024 * 1024;
const maxItems = 32;
type Direction = "next" | "previous";
type Page = Array<[id: string, size: number]>;
const cacheName = "reviewed-t3-v1.json";
const publicCacheName = "community-t3-v1.json";
const sha = /^[a-f0-9]{40}$/;
const unpublished = "The public mod catalog is not published yet.";

export function key(mod: SourceMod) {
  return sourceModKey(mod);
}

function objectId(value: unknown): string {
  if (typeof value !== "string" || !sha.test(value))
    throw new Error("Could not verify the team catalog revision.");
  return value;
}

function blobId(content: string | Buffer) {
  return NodeCrypto.createHash("sha1")
    .update(`blob ${Buffer.byteLength(content)}\0`)
    .update(content)
    .digest("hex");
}

export function createCatalogReader({
  revision,
  validate,
  offline,
}: {
  revision: string;
  validate: (input: unknown) => SourceMod;
  offline: () => boolean;
}) {
  return function createModCatalog(
    cacheRoot?: string,
    gitDir?: string,
    fetcher: typeof fetch = fetch,
    hostCapabilities: readonly string[] = [],
  ) {
    const local = gitDir === undefined ? undefined : localModCatalog(gitDir);
    const repo = publicRepo;
    const proposalOnly = !local;
    // Older clients share the guest revision. A nested directory keeps host-only mods
    // invisible to their path matcher, and a separate cache keeps downgrades safe.
    const picker =
      proposalOnly && hostCapabilities.includes(T3_GUEST_PREVIEW_CAPABILITY);
    const root = proposalOnly ? publicDirectory : directory;
    const paths = new Map<string, string>();
    const cacheFile =
      gitDir === undefined
        ? proposalOnly
          ? picker
            ? "community-t3-picker-v1.json"
            : publicCacheName
          : cacheName
        : "reviewed-t3-" +
          NodeCrypto.createHash("sha256").update(gitDir).digest("hex") +
          ".json";
    async function fetchPublic(url: string, size = 2 * maxFile) {
      if (offline())
        throw new Error(
          "The public mod catalog is disabled during desktop smoke tests.",
        );
      const response = await fetcher(url, {
        headers: { accept: "application/vnd.github+json" },
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      }).catch(() => {
        throw new Error("Could not reach the public mod catalog.");
      });
      if (response.status === 404) throw new Error(unpublished);
      if (
        !response.ok ||
        Number(response.headers.get("content-length") ?? 0) > size
      )
        throw new Error("Could not read the public mod catalog.");
      return Buffer.from(await response.arrayBuffer());
    }

    async function tree() {
      // Anonymous visitors share IP limits on api.github.com, so the public listing is a reviewed
      // manifest served from raw.githubusercontent.com. Each file is still checked against its blob id.
      const bytes = await fetchPublic(
        `https://raw.githubusercontent.com/${repo}/main/${publicDirectory}/manifest.json`,
        8 * maxFile,
      );
      let result: unknown;
      try {
        result = JSON.parse(
          new TextDecoder("utf-8", { fatal: true }).decode(bytes),
        );
      } catch {
        throw new Error("Could not read the public mod catalog.");
      }
      if (
        !result ||
        typeof result !== "object" ||
        !("version" in result) ||
        result.version !== 1 ||
        !("files" in result) ||
        !Array.isArray(result.files)
      )
        throw new Error("Could not read the public mod catalog.");
      return {
        tree: result.files.flatMap((file: unknown) => {
          if (
            !file ||
            typeof file !== "object" ||
            !("path" in file) ||
            typeof file.path !== "string" ||
            !("size" in file) ||
            typeof file.size !== "number"
          )
            return [];
          return [
            {
              type: "blob",
              mode: "100644",
              path: file.path,
              size: file.size,
              sha: "sha" in file ? file.sha : undefined,
            },
          ];
        }),
      };
    }

    async function submit(input: SourceMod) {
      const mod = validate(input);
      const id = key(mod);
      const branch = `mods/t3-${id}`;
      const path = `${directory}/${mod.base}/${id}.t3mod.json`;
      const content = JSON.stringify(mod);
      if (local) return local.submit(branch, path, content);
      // The contributor sends the exported file from their own GitHub account as a pull request.
      // Nothing is published from here: the mod is listed only if a reviewer merges that pull request.
      return `https://github.com/${repo}/upload/main/${root}/${mod.base}`;
    }

    async function cached(): Promise<SourceMod[]> {
      if (!cacheRoot) return [];
      try {
        const folder = await checkedDirectory(cacheRoot);
        const read = (name: string) =>
          readJson(NodePath.join(folder, name), maxTotal + maxItems + 1);
        // Keep the ordinary listings available offline until the first supported refresh.
        const items = await read(cacheFile).catch(
          (error: NodeJS.ErrnoException) => {
            if (picker && error.code === "ENOENT") return read(publicCacheName);
            throw error;
          },
        );
        if (!Array.isArray(items) || items.length > maxItems) return [];
        const mods = items.map(validate);
        if (new Set(mods.map(key)).size !== mods.length) return [];
        return mods.filter((item) => item.base === revision);
      } catch (error) {
        // First public launch is a local read. Even an empty refreshed page supersedes
        // the bundled snapshot. Never write a download receipt.
        if (!proposalOnly || (error as NodeJS.ErrnoException).code !== "ENOENT")
          return [];
        const initial: SourceMod[] = [];
        for (const [id, { payload, capability }] of reviewedT3Mods) {
          if (capability && !hostCapabilities.includes(capability)) continue;
          const mod = validate(payload);
          if (mod.base === revision && key(mod) === id) initial.push(mod);
        }
        return initial;
      }
    }

    async function persist(mods: SourceMod[]) {
      if (!cacheRoot) return;
      // Refresh can be the first launcher action. The package folder is created lazily.
      const parent = NodePath.dirname(cacheRoot);
      await checkedDirectory(NodePath.dirname(parent));
      await NodeFSP.mkdir(parent, { recursive: true, mode: 0o700 });
      await checkedDirectory(parent);
      await NodeFSP.mkdir(cacheRoot, { recursive: true, mode: 0o700 });
      const folder = await checkedDirectory(cacheRoot);
      const target = NodePath.join(folder, cacheFile);
      const temp = `${target}.${NodeCrypto.randomUUID()}.tmp`;
      const data = JSON.stringify(mods);
      if (Buffer.byteLength(data) > maxTotal + maxItems + 1)
        throw new Error("Team catalog exceeds the cache limit.");
      await using file = await NodeFSP.open(temp, "wx", 0o600);
      try {
        await file.writeFile(data);
        await file.sync();
        await NodeFSP.rename(temp, target);
      } catch (error) {
        await NodeFSP.unlink(temp).catch(() => undefined);
        throw error;
      }
    }

    async function pages() {
      const files = local ? await local.files() : (await tree()).tree;
      const current = new Map<string, number>();
      const legacy = new Map<string, number>();
      for (const file of files) {
        if (
          file.type !== "blob" ||
          file.mode !== "100644" ||
          typeof file.path !== "string" ||
          !Number.isSafeInteger(file.size) ||
          file.size < 1 ||
          file.size > maxFile
        )
          continue;
        const full = proposalOnly ? `${root}/${file.path}` : file.path;
        const match =
          /^(?:reviewed\/t3|community-mods\/t3)\/(?:([0-9a-f]{40})\/)?[\w.-]+\.json$/.exec(
            full,
          ) ??
          (picker
            ? /^community-mods\/t3\/([0-9a-f]{40})\/guest-preview-picker-v1\/[0-9a-f]{64}\.t3mod\.json$/.exec(
                full,
              )
            : null);
        if (
          !match ||
          !full.startsWith(`${root}/`) ||
          (match[1] && match[1] !== revision)
        )
          continue;
        (match[1] ? current : legacy).set(objectId(file.sha), file.size);
        paths.set(objectId(file.sha), full);
      }

      // Prefer versioned entries. A large archive of unversioned mods must not hide new ones.
      let page: Page = [];
      const resultPages: Page[] = [page];
      let remaining = maxTotal;
      for (const [id, size] of new Map([...current, ...legacy])) {
        if (size > remaining || page.length === maxItems) {
          page = [];
          resultPages.push(page);
          remaining = maxTotal;
        }
        page.push([id, size]);
        remaining -= size;
      }
      return resultPages;
    }

    async function download(entries: Page) {
      const mods = new Map<string, SourceMod>();
      for (let i = 0; i < entries.length; i += 4) {
        const batch = await Promise.allSettled(
          entries.slice(i, i + 4).map(async ([id, size]) => {
            const bytes = local
              ? await local.blob(id)
              : await fetchPublic(
                  `https://raw.githubusercontent.com/${repo}/main/${paths.get(id)}`,
                  size,
                );
            if (bytes.length !== size || blobId(bytes) !== id)
              throw new Error("Invalid team catalog download.");
            try {
              return validate(
                JSON.parse(
                  new TextDecoder("utf-8", { fatal: true }).decode(bytes),
                ),
              );
              // coercion-ok: Omit just the malformed catalog entry while retaining valid downloads.
            } catch {
              return undefined;
            }
          }),
        );
        for (const item of batch) {
          if (item.status === "rejected") throw item.reason;
          const mod = item.value;
          if (mod?.base === revision && !mods.has(key(mod)))
            mods.set(key(mod), mod);
        }
      }
      return [...mods.values()];
    }

    let snapshot: Page[] = [];
    let index = 0;
    function navigation() {
      return {
        ...(index > 0 && { previousPage: true }),
        ...(index + 1 < snapshot.length && { nextPage: true }),
      };
    }

    async function refresh(direction?: Direction) {
      if (local) await local.verify();
      // A page change must follow the same verified tree, even if main moved in the meantime.
      const next = direction ? snapshot : await pages();
      const position = direction ? index + (direction === "next" ? 1 : -1) : 0;
      const entries = next[position];
      if (!entries) throw new Error("Refresh the team catalog first.");
      const reviewed = await download(entries);
      await persist(reviewed);
      await record("download", reviewed);
      snapshot = next;
      index = position;
      return reviewed;
    }

    let pending: Promise<SourceMod[]> | undefined;
    function list(direction?: Direction) {
      pending ??= refresh(direction).finally(() => {
        pending = undefined;
      });
      return pending;
    }

    // A dedicated local catalog may opt in to counts. Never send activity to GitHub.
    async function record(event: "download" | "install", items: SourceMod[]) {
      if (!local || !cacheRoot || !items.length) return;
      try {
        await local.verify();
        if (
          (
            await local.git([
              "config",
              "--bool",
              "--default",
              "false",
              "--local",
              "agentnative.modCounts",
            ])
          )
            .toString()
            .trim() !== "true"
        )
          return;
        const file = NodePath.join(
          await checkedDirectory(cacheRoot),
          cacheFile + ".profile",
        );
        await NodeFSP.writeFile(file, JSON.stringify(NodeCrypto.randomUUID()), {
          flag: "wx",
          mode: 0o600,
        }).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== "EEXIST") throw error;
        });
        const profile = await readJson(file, 64);
        if (typeof profile !== "string" || !/^[a-f0-9-]{36}$/.test(profile))
          return;
        // Repeated refreshes, cold opens and reinstalls cannot increment the same counter.
        const updates = items.map((item) => {
          const id = key(item);
          const receipt = NodeCrypto.createHash("sha256")
            .update(profile)
            .update(id)
            .digest("hex");
          return `update refs/mod-counts/${id}/${event}/${receipt} refs/heads/main\n`;
        });
        await local.git(["update-ref", "--stdin"], updates.join(""));
        // coercion-ok: A read-only local counter must not invalidate a completed save.
      } catch {
        return;
      }
    }

    return {
      submit,
      proposalOnly,
      list,
      cached,
      navigation,
      installed: (mod: SourceMod) => record("install", [mod]),
    };
  };
}
