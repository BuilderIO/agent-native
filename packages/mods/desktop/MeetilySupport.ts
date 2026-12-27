// @effect-diagnostics nodeBuiltinImport:off -- Verify on-device models before an isolated launch.
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";
import { pipeline } from "node:stream/promises";

import source from "../../../mods/meetily/source.json" with { type: "json" };
import { musicManifest } from "./AudacityMixxxProfile.ts";
import { withDownloadProgress } from "./DownloadProgress.ts";
import { privateDirectory } from "./MuseScoreHelioProfile.ts";
import type {
  NativeExternalManifest,
  NativeExternalModSpec,
} from "./nativeTypes.ts";

const dmg = source.upstream.macosDmg;
const base = musicManifest({
  id: "meetily",
  name: source.name,
  version: dmg.shortVersion,
  sourceUrl: source.upstream.repository,
  license: source.license.spdx,
  url: dmg.url,
  bytes: dmg.bytes,
  sha256: dmg.sha256,
  bundleName: dmg.bundleName,
  bundleId: dmg.bundleId,
  executableName: dmg.executableName,
  teamId: dmg.teamId,
  launch: () => ({ args: [], env: { DO_NOT_TRACK: "1" } }),
});

const speech = "parakeet/parakeet-tdt-0.6b-v3-int8/";
const files = [
  [
    speech + "encoder-model.int8.onnx",
    652183999,
    "6139d2fa7e1b086097b277c7149725edbab89cc7c7ae64b23c741be4055aff09",
  ],
  [
    speech + "decoder_joint-model.int8.onnx",
    18202004,
    "eea7483ee3d1a30375daedc8ed83e3960c91b098812127a0d99d1c8977667a70",
  ],
  [
    speech + "nemo128.onnx",
    139764,
    "a9fde1486ebfcc08f328d75ad4610c67835fea58c73ba57e3209a6f6cf019e9f",
  ],
  [
    speech + "vocab.txt",
    93939,
    "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d",
  ],
  [
    "summary/Qwen3.5-4B-Q4_K_M.gguf",
    2740937888,
    "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4",
  ],
] as const;

// A missing model may be downloaded. Other filesystem errors must reach the caller.
export async function meetilyModelStat(path: string) {
  try {
    return await NodeFSP.lstat(path);
  } catch (cause) {
    if (cause instanceof Error && "code" in cause && cause.code === "ENOENT")
      return null;
    throw cause;
  }
}

const partial = /^\.download-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

async function clearPartials(dir: string) {
  for (const name of await NodeFSP.readdir(dir)) {
    if (!partial.test(name)) continue;
    const path = NodePath.join(dir, name);
    const info = await meetilyModelStat(path);
    if (
      info?.isFile() &&
      info.nlink === 1 &&
      info.uid === process.getuid?.() &&
      (info.mode & 0o077) === 0
    )
      await NodeFSP.unlink(path);
  }
}

async function inspectModel(
  path: string,
  bytes: number,
  sha: string,
  signal?: AbortSignal,
) {
  const existing = await meetilyModelStat(path);
  if (!existing) return { valid: false, existing };
  if (
    !existing.isFile() ||
    existing.nlink !== 1 ||
    existing.uid !== process.getuid?.() ||
    (await NodeFSP.realpath(path)) !== path
  )
    throw new Error("Model path changed.");
  if (existing.size !== bytes) return { valid: false, existing };
  const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = NodeFS.constants;
  const file = await NodeFSP.open(path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
  try {
    const stat = await file.stat();
    if (stat.dev !== existing.dev || stat.ino !== existing.ino)
      throw new Error("Model path changed.");
    const hash = NodeCrypto.createHash("sha256");
    for await (const chunk of file.createReadStream({ autoClose: false })) {
      signal?.throwIfAborted();
      hash.update(chunk);
    }
    const after = await NodeFSP.lstat(path);
    if (
      after.ino !== stat.ino ||
      after.dev !== stat.dev ||
      after.mtimeMs !== stat.mtimeMs ||
      after.nlink !== 1
    )
      throw new Error("Model path changed.");
    return { valid: hash.digest("hex") === sha, existing };
  } finally {
    await file.close();
  }
}

// Inspect every destination and budget the entire remaining transfer before the first request.
export async function prepareMeetilyModels(
  profile: string,
  signal?: AbortSignal,
) {
  const canonical = await NodeFSP.realpath(profile);
  if (
    canonical !==
    NodePath.join(await NodeFSP.realpath(NodePath.dirname(profile)), "profile")
  )
    throw new Error("The Meetily profile changed.");
  const root = NodePath.join(
    canonical,
    "Library/Application Support/com.meetily.ai/models",
  );
  const pending: Array<{
    path: string;
    relative: string;
    bytes: number;
    sha: string;
    existing: NodeFS.Stats | null;
  }> = [];
  const cleaned = new Set<string>();
  let requiredBytes = 0;
  for (const [relative, bytes, sha] of files) {
    signal?.throwIfAborted();
    const path = NodePath.join(root, relative);
    let dir = canonical;
    for (const part of NodePath.relative(
      canonical,
      NodePath.dirname(path),
    ).split(NodePath.sep)) {
      dir = NodePath.join(dir, part);
      await privateDirectory(dir);
      const stat = await NodeFSP.lstat(dir);
      if (stat.uid !== process.getuid?.() || (stat.mode & 0o022) !== 0)
        throw new Error("The model directory is writable by another user.");
    }
    if (!cleaned.has(dir)) {
      await clearPartials(dir);
      cleaned.add(dir);
    }
    const { valid, existing } = await inspectModel(path, bytes, sha, signal);
    if (!valid) {
      requiredBytes += bytes;
      pending.push({ path, relative, bytes, sha, existing });
    }
  }
  return {
    requiredBytes,
    async provision(download: typeof fetch) {
      const free = await NodeFSP.statfs(canonical);
      if (free.bavail * free.bsize < requiredBytes)
        throw new Error("Not enough space for Meetily’s local models.");
      for (const model of pending) {
        signal?.throwIfAborted();
        await withDownloadProgress(signal, (transfer, progress) =>
          downloadModel(
            download,
            model.path,
            model.relative,
            model.bytes,
            model.sha,
            model.existing,
            transfer,
            progress,
          ),
        );
      }
    },
  };
}

async function downloadModel(
  download: typeof fetch,
  path: string,
  relative: string,
  bytes: number,
  sha: string,
  existing: NodeFS.Stats | null,
  signal: AbortSignal,
  progress: () => void,
) {
  const dir = NodePath.dirname(path);
  const free = await NodeFSP.statfs(dir);
  if (free.bavail * free.bsize < bytes)
    throw new Error("Not enough space for Meetily’s local models.");
  const url = relative.startsWith(speech)
    ? "https://huggingface.co/buckets/zackriya/parakeet-tdt-0.6b-v3-onnx-bucket/resolve/"
    : "https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/";
  const temp = NodePath.join(dir, ".download-" + NodeCrypto.randomUUID());
  const options = {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "manual",
    signal,
  } as const;
  let target = new URL(url + NodePath.basename(relative));
  let response = await download(target.href, options);
  for (
    let hops = 0;
    hops < 5 && [301, 302, 303, 307, 308].includes(response.status);
    hops++
  ) {
    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!location) throw new Error("Missing model download location.");
    target = new URL(location, target);
    if (
      target.protocol !== "https:" ||
      target.username ||
      target.password ||
      target.port ||
      !/(^|\.)(huggingface\.co|hf\.co)$/.test(target.hostname)
    )
      throw new Error("Unexpected model download destination.");
    response = await download(target.href, options);
  }
  if (response.status !== 200 || !response.body) {
    await response.body?.cancel();
    throw new Error(
      "Meetily model download failed (HTTP " + response.status + ").",
    );
  }
  const output = await NodeFSP.open(temp, "wx", 0o600);
  const initial = await output.stat();
  try {
    let size = 0;
    const hash = NodeCrypto.createHash("sha256");
    await pipeline(
      response.body,
      async function* (chunks) {
        for await (const chunk of chunks) {
          if (chunk.byteLength) progress();
          size += chunk.byteLength;
          if (size > bytes)
            throw new Error("Meetily model exceeds its published size.");
          hash.update(chunk);
          yield chunk;
        }
      },
      output.createWriteStream(),
      { signal },
    );
    if (size !== bytes || hash.digest("hex") !== sha)
      throw new Error("Meetily model verification failed.");
    const check = await NodeFSP.lstat(temp);
    if (
      check.dev !== initial.dev ||
      check.ino !== initial.ino ||
      check.nlink !== 1 ||
      (await NodeFSP.realpath(dir)) !== dir
    )
      throw new Error("The model destination changed.");
    signal.throwIfAborted();
    if (existing) {
      // Keep the changed file under a distinct name. Never overwrite a replacement.
      const current = await NodeFSP.lstat(path);
      if (
        current.dev !== existing.dev ||
        current.ino !== existing.ino ||
        current.ctimeMs !== existing.ctimeMs ||
        current.nlink !== 1
      )
        throw new Error("The local model changed during repair.");
      const backup = path + ".previous-" + NodeCrypto.randomUUID();
      await NodeFSP.rename(path, backup);
      try {
        await NodeFSP.link(temp, path);
      } catch (error) {
        if (!(await meetilyModelStat(path))) await NodeFSP.rename(backup, path);
        throw error;
      }
    } else {
      await NodeFSP.link(temp, path);
    }
  } finally {
    await output.close();
    const check = await meetilyModelStat(temp);
    if (check?.dev === initial.dev && check.ino === initial.ino)
      await NodeFSP.unlink(temp);
  }
}

export function meetilyManifest(
  tools: readonly NativeExternalModSpec[],
): NativeExternalManifest {
  return {
    ...base,
    mods: tools.map(({ id, name, summary }) => ({
      id,
      name,
      summary,
      menuBar: true,
    })),
    async syncProfile(profile, enabled, state) {
      const synced = await base.syncProfile(profile, enabled, state);
      await privateDirectory(NodePath.join(profile, "Movies"));
      return synced;
    },
    buildLaunch(profile, env, options, enabled) {
      const launch = base.buildLaunch(profile, env, options, enabled);
      if (!launch.sandboxProfile)
        throw new Error("Meetily requires an isolated profile.");
      // macOS 26 resolves MobileDevice outside /System. Only map its two Apple binaries.
      return {
        ...launch,
        sandboxProfile:
          launch.sandboxProfile +
          '\n(allow file-read-data file-map-executable (subpath "/private/preboot/Cryptexes/OS/usr/lib/dyld") (subpath "/System/Volumes/Preboot/Cryptexes/OS/usr/lib/dyld"))' +
          "\n(allow file-read-data file-map-executable" +
          ' (literal "/Library/Apple/System/Library/PrivateFrameworks/MobileDevice.framework/Versions/A/MobileDevice")' +
          ' (literal "/Library/Apple/System/Library/PrivateFrameworks/DeviceInterface.framework/Versions/A/DeviceInterface"))',
      };
    },
  };
}
