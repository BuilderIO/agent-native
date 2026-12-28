/**
 * A publish replaces every file on the site, so a tab opened before it asks for
 * hashed script files that no longer exist. This copies the files that recent
 * publishes served into the directory about to be uploaded.
 *
 * The files come from the previous publish's cache. The live site only fills
 * gaps: asking it for thousands of files trips its rate limit, which then
 * refuses the checks that follow the upload.
 *
 * `published-assets.json` on the live site records when each file was last part
 * of a build. It never fails the publish: without the history, an old tab falls
 * back to the client's reload recovery.
 */
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
  existsSync,
  readFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const HISTORY_FILE = "published-assets.json";
const KEEP_MS = 24 * 60 * 60 * 1000;
const MAX_KEPT_BYTES = 300 * 1024 * 1024;
const MAX_DOWNLOADS = 1500;
const CONCURRENCY = 8;

export type AssetHistory = Record<string, number>;

const isAssetPath = (file: string) =>
  /^assets\/[\w.\-~@+/]+$/.test(file) && !file.split("/").includes("..");

function listAssets(publishDirectory: string): string[] {
  const root = path.join(publishDirectory, "assets");
  if (!existsSync(root)) return [];
  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((name) => statSync(path.join(root, name)).isFile())
    .map((name) => `assets/${name.split(path.sep).join("/")}`);
}

async function get(url: string): Promise<Response> {
  let failure: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(30_000),
      });
      if (response.status < 500) return response;
      failure = new Error(`HTTP ${response.status}`);
    } catch (error) {
      failure = error;
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 500));
  }
  throw failure;
}

async function readHistory(origin: string, now: number): Promise<AssetHistory> {
  const response = await get(`${origin}/${HISTORY_FILE}?at=${now}`);
  if (response.status === 404) return {};
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = (await response.json()) as { files?: AssetHistory };
  return body.files ?? {};
}

export async function keepPreviousAssets(options: {
  publishDirectory: string;
  origin: string;
  cacheDirectory?: string;
  now?: number;
  maxBytes?: number;
  maxDownloads?: number;
}): Promise<{
  kept: number;
  bytes: number;
  missing: number;
  downloaded: number;
}> {
  const {
    publishDirectory,
    origin,
    cacheDirectory,
    now = Date.now(),
    maxBytes = MAX_KEPT_BYTES,
    maxDownloads = MAX_DOWNLOADS,
  } = options;
  const current = listAssets(publishDirectory);
  const files: AssetHistory = Object.fromEntries(
    current.map((file) => [file, now]),
  );

  let previous: AssetHistory = {};
  try {
    previous = await readHistory(origin, now);
  } catch (error) {
    console.log(
      `::warning::Could not read the live asset history, so tabs opened before this publish will reload: ${String(error)}`,
    );
  }

  // Newest first, so the size limit drops the oldest files.
  const queue = Object.entries(previous)
    .filter(
      ([file, at]) =>
        isAssetPath(file) && !(file in files) && now - at <= KEEP_MS,
    )
    .sort((left, right) => right[1] - left[1]);

  let kept = 0;
  let bytes = 0;
  let missing = 0;
  let downloaded = 0;
  let limited = false;

  async function read(file: string): Promise<Buffer | undefined> {
    const cached = cacheDirectory && path.join(cacheDirectory, file);
    if (cached && existsSync(cached)) return readFileSync(cached);
    if (limited || downloaded >= maxDownloads) return;
    downloaded += 1;
    const response = await get(`${origin}/${file}`);
    if (response.status === 429) limited = true;
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || type.startsWith("text/html")) return;
    return Buffer.from(await response.arrayBuffer());
  }

  async function worker() {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [file, at] = next;
      if (bytes >= maxBytes) return;
      try {
        const body = await read(file);
        if (!body) {
          missing += 1;
          continue;
        }
        const target = path.join(publishDirectory, file);
        mkdirSync(path.dirname(target), { recursive: true });
        writeFileSync(target, body);
        files[file] = at;
        kept += 1;
        bytes += body.length;
      } catch {
        missing += 1;
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  writeFileSync(
    path.join(publishDirectory, HISTORY_FILE),
    JSON.stringify({ files }),
  );
  if (cacheDirectory) {
    rmSync(cacheDirectory, { recursive: true, force: true });
    for (const file of Object.keys(files)) {
      const target = path.join(cacheDirectory, file);
      mkdirSync(path.dirname(target), { recursive: true });
      copyFileSync(path.join(publishDirectory, file), target);
    }
  }
  return { kept, bytes, missing, downloaded };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const option = (name: string) => {
    const value = process.argv[process.argv.indexOf(name) + 1];
    if (!process.argv.includes(name) || !value)
      throw new Error(`${name} is required`);
    return value;
  };
  const { kept, bytes, missing, downloaded } = await keepPreviousAssets({
    publishDirectory: option("--publish"),
    origin: option("--origin").replace(/\/$/, ""),
    cacheDirectory: option("--cache"),
  });
  console.log(
    `Kept ${kept} files (${Math.round(bytes / 1024 / 1024)} MB) from earlier publishes, ${downloaded} requested from the live site; ${missing} were unavailable.`,
  );
}
