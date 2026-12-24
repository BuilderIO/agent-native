// Shared with Desktop. Keep this reader dependency-free so contributors can validate offline.
// @effect-diagnostics nodeBuiltinImport:off -- Offline package validation uses Node file descriptors.
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

const kinds = [
  "source",
  "preset",
  "canvas",
  "extension",
  "compiled",
  "theme",
  "selection",
] as const;
export interface ModManifest {
  schemaVersion: 1;
  id: string;
  app: string;
  title: string;
  description: string;
  summary: string;
  base: string;
  version: number;
  defaultOn: boolean;
  icon: string;
  promoTile: string;
  video?: string;
  screenshots: string[];
  author: string;
  kind: (typeof kinds)[number];
  metadata?: Record<string, unknown>;
}

export interface ModPackage {
  manifest: ModManifest;
  readme: string;
  patch: string;
  digest: string;
  videoSize?: { width: number; height: number };
}

function requireValid(value: unknown, field: string): asserts value {
  if (!value) throw new Error("Invalid mod package " + field);
}

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export const maxVideoBytes = 2 * 1024 * 1024;
export function isModVideoPath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^assets\/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.mp4$/.test(value)
  );
}

function checkManifest(
  m: unknown,
  app: string,
  id: string,
): asserts m is ModManifest {
  requireValid(record(m) && m.schemaVersion === 1, "schemaVersion");
  requireValid(
    m.app === app && slug.test(app) && m.id === id && slug.test(id),
    "identity",
  );
  requireValid(
    typeof m.version === "number" &&
      Number.isSafeInteger(m.version) &&
      m.version > 0,
    "version",
  );
  requireValid(
    typeof m.base === "string" &&
      /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(m.base),
    "base",
  );
  requireValid(
    kinds.some((k) => k === m.kind),
    "kind",
  );
  requireValid(
    typeof m.defaultOn === "boolean" &&
      (!m.defaultOn ||
        (m.kind === "theme" && id === "independent-theme") ||
        (m.kind === "selection" && id === "selection-awareness")),
    "defaultOn",
  );
  for (const key of ["title", "summary", "description", "author"]) {
    const value = m[key];
    requireValid(
      typeof value === "string" && value.trim() && !value.includes("\0"),
      key,
    );
  }
  requireValid(m.metadata === undefined || record(m.metadata), "metadata");
  requireValid(
    Array.isArray(m.screenshots) &&
      m.screenshots.length > 0 &&
      m.screenshots.length <= 16,
    "screenshots",
  );
  if (m.video !== undefined)
    requireValid(isModVideoPath(m.video), "video path");
  for (const asset of [m.icon, m.promoTile, ...m.screenshots]) {
    requireValid(
      typeof asset === "string" &&
        /^assets\/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(png|webp|jpe?g|svg)$/.test(
          asset,
        ),
      "asset path",
    );
  }
}

// Validate text structure here. The app adapter remains responsible for its path
// allowlist, base compatibility and a real git apply --check before installation.
function checkPatch(patch: string) {
  requireValid(!patch.includes("\0") && patch.endsWith("\n"), "diff");
  const lines = patch.slice(0, -1).split("\n");
  const seen = new Set<string>();
  let i = 0;
  while (i < lines.length) {
    const match = /^diff --git a\/(\S+) b\/(\S+)$/.exec(lines[i++] ?? "");
    const path = match?.[1];
    requireValid(
      path &&
        path === match[2] &&
        !seen.has(path) &&
        !/[\\:]/.test(path) &&
        !path
          .split("/")
          .some(
            (part) =>
              !part ||
              part === "." ||
              part === ".." ||
              part.toLowerCase() === ".git",
          ),
      "patch path",
    );
    seen.add(path);
    const mode = lines[i];
    const added = mode === "new file mode 100644";
    const removed = mode === "deleted file mode 100644";
    if (added || removed) i++;
    if (/^index [0-9a-f]+\.\.[0-9a-f]+(?: 100644)?$/.test(lines[i] ?? "")) i++;
    requireValid(
      lines[i++] === "--- " + (added ? "/dev/null" : "a/" + path) &&
        lines[i++] === "+++ " + (removed ? "/dev/null" : "b/" + path),
      "patch headers",
    );
    let edits = 0;
    while (i < lines.length && !lines[i]?.startsWith("diff --git ")) {
      const hunk = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(
        lines[i++] ?? "",
      );
      requireValid(hunk, "patch hunk");
      let before = Number(hunk[1] ?? 1);
      let after = Number(hunk[2] ?? 1);
      while (before > 0 || after > 0) {
        const line = lines[i++];
        requireValid(
          line !== undefined && (!line || /^[ +-]/.test(line)),
          "patch content",
        );
        if (line[0] !== "+") before--;
        if (line[0] !== "-") after--;
        if (line[0] === "+" || line[0] === "-") edits++;
        if (lines[i] === "\\ No newline at end of file") i++;
      }
      requireValid(before === 0 && after === 0, "patch counts");
    }
    requireValid(edits > 0, "empty diff");
  }
}
function checkImage(path: string, data: Buffer) {
  if (path.endsWith(".svg")) {
    const svg = data.toString("utf8");
    requireValid(
      /<svg[\s>]/.test(svg) &&
        /<\/svg>\s*$/.test(svg) &&
        !/<(?:script|foreignObject|iframe|!DOCTYPE|!ENTITY|style|image)\b|\bon\w+\s*=|(?:href\s*=\s*["']|url\(\s*["']?)(?!#)/i.test(
          svg,
        ),
      "static SVG",
    );
  } else if (path.endsWith(".webp")) {
    requireValid(
      data.toString("ascii", 0, 4) === "RIFF" &&
        data.toString("ascii", 8, 12) === "WEBP",
      "WebP",
    );
  } else if (path.endsWith(".png")) {
    requireValid(
      data.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")),
      "PNG",
    );
  } else
    requireValid(data[0] === 255 && data[1] === 216 && data[2] === 255, "JPEG");
}

// Accept ordinary, unfragmented fast-start MP4s. The package reader also runs
// in the installed app, where no system codecs or ffprobe are guaranteed.
function checkVideo(data: Buffer) {
  function boxes(parent: Buffer, offset = 0) {
    const entries: { type: string; body: Buffer }[] = [];
    while (offset < parent.length) {
      requireValid(offset + 8 <= parent.length, "MP4 box");
      const end = offset + parent.readUInt32BE(offset);
      requireValid(end >= offset + 8 && end <= parent.length, "MP4 size");
      entries.push({
        type: parent.toString("latin1", offset + 4, offset + 8),
        body: parent.subarray(offset + 8, end),
      });
      offset = end;
    }
    return entries;
  }
  function one(entries: ReturnType<typeof boxes>, type: string) {
    const matches = entries.filter((entry) => entry.type === type);
    const match = matches.at(0);
    requireValid(match && matches.length === 1, "MP4 " + type);
    return match.body;
  }
  const top = boxes(data);
  const movie = one(top, "moov");
  requireValid(
    top[0]?.type === "ftyp" &&
      movie.byteOffset < one(top, "mdat").byteOffset &&
      !top.some((box) => box.type === "moof"),
    "fast-start MP4",
  );
  const track = one(boxes(movie), "trak");
  const media = boxes(one(boxes(track), "mdia"));
  requireValid(
    one(media, "hdlr").toString("latin1", 8, 12) === "vide",
    "video track",
  );
  const header = one(media, "mdhd");
  const timescale = header.readUInt32BE(header[0] === 1 ? 20 : 12);
  const table = boxes(one(boxes(one(media, "minf")), "stbl"));
  const times = one(table, "stts");
  const runs = times.readUInt32BE(4);
  requireValid(
    timescale && runs > 0 && times.length === 8 + runs * 8,
    "video timing",
  );
  let duration = 0;
  for (let i = 8; i < times.length; i += 8) {
    const count = times.readUInt32BE(i);
    const delta = times.readUInt32BE(i + 4);
    requireValid(count && delta * 30 >= timescale, "video frame rate");
    duration += count * delta;
  }
  requireValid(
    duration >= 4 * timescale && duration <= 8 * timescale,
    "video duration",
  );
  const descriptions = boxes(one(table, "stsd"), 8);
  requireValid(descriptions.length === 1, "video codec");
  const avc = one(descriptions, "avc1");
  const width = avc.readUInt16BE(24);
  const height = avc.readUInt16BE(26);
  requireValid(
    width &&
      height &&
      width <= 1280 &&
      height <= 800 &&
      !(width % 2 || height % 2),
    "video dimensions",
  );
  const config = one(boxes(avc, 78), "avcC");
  // Baseline, Main and High constrain AVC to 8-bit 4:2:0. Higher
  // profiles can also encode 10-bit, 4:2:2 or 4:4:4.
  requireValid(
    config[0] === 1 &&
      [66, 77, 100].includes(config.readUInt8(1)) &&
      config.length > 7,
    "H.264 yuv420p",
  );
  return { width, height };
}

export function readModPackage(directory: string): ModPackage {
  const root = NodePath.resolve(directory);
  for (const dir of [
    NodePath.dirname(root),
    root,
    NodePath.join(root, "assets"),
  ])
    requireValid(NodeFS.lstatSync(dir).isDirectory(), "directory");
  const hash = NodeCrypto.createHash("sha256");
  let total = 0;
  function file(path: string, limit: number) {
    const full = NodePath.join(root, path);
    const stat = NodeFS.lstatSync(full);
    total += stat.size;
    requireValid(
      stat.isFile() &&
        stat.nlink === 1 &&
        stat.size > 0 &&
        stat.size <= limit &&
        total <= 32 * 1024 * 1024,
      path,
    );
    const fd = NodeFS.openSync(
      full,
      NodeFS.constants.O_RDONLY |
        NodeFS.constants.O_NOFOLLOW |
        NodeFS.constants.O_NONBLOCK,
    );
    let bytes: Buffer;
    try {
      const opened = NodeFS.fstatSync(fd);
      requireValid(
        opened.isFile() &&
          opened.dev === stat.dev &&
          opened.ino === stat.ino &&
          opened.size === stat.size &&
          opened.nlink === 1,
        path,
      );
      bytes = NodeFS.readFileSync(fd);
      requireValid(bytes.length === stat.size, path);
    } finally {
      NodeFS.closeSync(fd);
    }
    hash.update(JSON.stringify([path, bytes.length])).update(bytes);
    return bytes;
  }
  const decode = new TextDecoder("utf-8", { fatal: true });
  const manifest: unknown = JSON.parse(decode.decode(file("mod.json", 65536)));
  checkManifest(
    manifest,
    NodePath.basename(NodePath.dirname(root)),
    NodePath.basename(root),
  );
  const readme = decode.decode(file("README.md", 128 * 1024));
  requireValid(readme.trim(), "README");
  const patch = decode.decode(file("changes.patch", 2 * 1024 * 1024));
  checkPatch(patch);
  const assets = new Set([
    manifest.icon,
    manifest.promoTile,
    ...manifest.screenshots,
  ]);
  requireValid(
    NodeFS.readdirSync(root).every((name) =>
      ["mod.json", "README.md", "changes.patch", "assets", "previous"].includes(
        name,
      ),
    ),
    "unexpected file",
  );
  // Earlier releases of the patch, named by their SHA-256. They stay out of the package digest.
  const previous = NodePath.join(root, "previous");
  if (NodeFS.existsSync(previous)) {
    requireValid(NodeFS.lstatSync(previous).isDirectory(), "previous");
    for (const name of NodeFS.readdirSync(previous)) {
      const full = NodePath.join(previous, name);
      const stat = NodeFS.lstatSync(full);
      requireValid(
        /^[a-f0-9]{64}\.patch$/.test(name) &&
          stat.isFile() &&
          stat.nlink === 1 &&
          stat.size <= 2 * 1024 * 1024,
        "previous patch",
      );
      const text = NodeFS.readFileSync(full);
      requireValid(
        NodeCrypto.createHash("sha256").update(text).digest("hex") ===
          name.slice(0, -6),
        "previous patch digest",
      );
      checkPatch(decode.decode(text));
    }
  }
  requireValid(
    NodeFS.readdirSync(NodePath.join(root, "assets")).every(
      (name) =>
        assets.has("assets/" + name) || manifest.video === "assets/" + name,
    ),
    "unlisted asset",
  );
  for (const asset of assets) {
    checkImage(asset, file(asset, 8 * 1024 * 1024));
  }
  const videoSize =
    manifest.video && checkVideo(file(manifest.video, maxVideoBytes));
  return {
    manifest,
    readme,
    patch,
    digest: hash.digest("hex"),
    ...(videoSize && { videoSize }),
  };
}
export function readModPackages(root: string): ModPackage[] {
  requireValid(NodeFS.lstatSync(root).isDirectory(), "root");
  const packages: ModPackage[] = [];
  const ids = new Set<string>();
  for (const app of NodeFS.readdirSync(root).sort()) {
    const dir = NodePath.join(root, app);
    requireValid(NodeFS.lstatSync(dir).isDirectory(), "app directory");
    for (const id of NodeFS.readdirSync(dir).sort()) {
      const pkg = readModPackage(NodePath.join(dir, id));
      requireValid(!ids.has(pkg.manifest.id), "duplicate ID");
      ids.add(pkg.manifest.id);
      packages.push(pkg);
    }
  }
  return packages;
}
