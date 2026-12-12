import { isAgentConnectionRequiredError } from "../action.js";
import type { ProviderApiRuntime } from "../provider-api/index.js";
import { loadOptionalPeer } from "../shared/optional-peer.js";
import {
  DEFAULT_SKILL_IMPORT_LIMITS,
  isIgnoredSkillImportPath,
  normalizeSkillImportPath,
  SkillImportLimitError,
  type SkillImportFile,
  type SkillImportLimits,
} from "./skill-import.js";

interface ZipEntry {
  name: string;
  dir: boolean;
  async(type: "uint8array"): Promise<Uint8Array>;
  _data?: { uncompressedSize?: number };
}

interface ZipArchive {
  files: Record<string, ZipEntry>;
}

async function loadZip(bytes: Uint8Array): Promise<ZipArchive> {
  const module = (await loadOptionalPeer("jszip", () => import("jszip"))) as {
    default: { loadAsync(data: Uint8Array): Promise<ZipArchive> };
  };
  return module.default.loadAsync(bytes);
}

export type GitHubConnectionNeed =
  | "connect"
  | "grant"
  | "reauthorize"
  | "admin_required";

export class SkillImportSourceError extends Error {
  readonly reason:
    | "not-a-zip"
    | "not-found"
    | "empty-path"
    | "too-large"
    | "unsupported-link";
  readonly githubConnection: GitHubConnectionNeed | undefined;

  constructor(
    reason: SkillImportSourceError["reason"],
    message: string,
    githubConnection?: GitHubConnectionNeed,
  ) {
    super(message);
    this.name = "SkillImportSourceError";
    this.reason = reason;
    this.githubConnection = githubConnection;
  }
}

export async function readSkillZip(
  bytes: Uint8Array,
  options: {
    limits?: Partial<SkillImportLimits>;
    include?: (path: string) => boolean;
  } = {},
): Promise<SkillImportFile[]> {
  const limits = { ...DEFAULT_SKILL_IMPORT_LIMITS, ...options.limits };
  let zip: ZipArchive;
  try {
    zip = await loadZip(bytes);
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "OptionalPeerDependencyError"
    ) {
      throw error;
    }
    throw new SkillImportSourceError(
      "not-a-zip",
      "That file isn't a ZIP archive the import can open.",
    );
  }
  const entries = Object.values(zip.files).filter((entry) => {
    if (entry.dir) return false;
    const path = normalizeSkillImportPath(entry.name);
    if (!path || isIgnoredSkillImportPath(path)) return false;
    return options.include ? options.include(path) : true;
  });
  if (entries.length > limits.maxFiles) {
    throw new SkillImportLimitError(
      "maxFiles",
      limits.maxFiles,
      entries.length,
    );
  }
  let total = 0;
  const files: SkillImportFile[] = [];
  for (const entry of entries) {
    const declared = entry._data?.uncompressedSize;
    if (typeof declared === "number" && declared > limits.maxFileBytes) {
      throw new SkillImportLimitError(
        "maxFileBytes",
        limits.maxFileBytes,
        declared,
        entry.name,
      );
    }
    const data = await entry.async("uint8array");
    if (data.byteLength > limits.maxFileBytes) {
      throw new SkillImportLimitError(
        "maxFileBytes",
        limits.maxFileBytes,
        data.byteLength,
        entry.name,
      );
    }
    total += data.byteLength;
    if (total > limits.maxTotalBytes) {
      throw new SkillImportLimitError(
        "maxTotalBytes",
        limits.maxTotalBytes,
        total,
      );
    }
    files.push({ path: entry.name, bytes: data });
  }
  return files;
}

export interface GitHubSkillLink {
  owner: string;
  repo: string;
  ref: string | null;
  path: string;
  isFile: boolean;
}

const GITHUB_NAME = /^[A-Za-z0-9._-]+$/;

export function parseGitHubSkillLink(input: string): GitHubSkillLink | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  if (!URL.canParse(candidate)) return null;
  const url = new URL(candidate);
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  let parts: string[];
  try {
    parts = url.pathname
      .split("/")
      .filter(Boolean)
      .map((part) => decodeURIComponent(part));
    // coercion-ok: a path with a broken percent escape is not a GitHub link, and null is how callers learn that
  } catch {
    return null;
  }
  if (host === "raw.githubusercontent.com") {
    const [owner, repo, ...afterRepo] = parts;
    const spelled =
      afterRepo[0] === "refs" &&
      (afterRepo[1] === "heads" || afterRepo[1] === "tags");
    const [ref, ...rest] = spelled ? afterRepo.slice(2) : afterRepo;
    if (!owner || !repo || !ref || rest.length === 0) return null;
    if (!GITHUB_NAME.test(owner) || !GITHUB_NAME.test(repo)) return null;
    return { owner, repo, ref, path: rest.join("/"), isFile: true };
  }
  if (host !== "github.com") return null;
  const [owner, rawRepo, kind, ref, ...rest] = parts;
  if (!owner || !rawRepo) return null;
  const repo = rawRepo.replace(/\.git$/i, "");
  if (!GITHUB_NAME.test(owner) || !GITHUB_NAME.test(repo)) return null;
  if (!kind) return { owner, repo, ref: null, path: "", isFile: false };
  if ((kind !== "tree" && kind !== "blob") || !ref) return null;
  const path = normalizeSkillImportPath(rest.join("/")) ?? "";
  if (kind === "blob" && !path) return null;
  return { owner, repo, ref, path, isFile: kind === "blob" };
}

function dirname(path: string): string {
  const index = path.lastIndexOf("/");
  return index === -1 ? "" : path.slice(0, index);
}

export function githubSkillFolder(link: GitHubSkillLink): string {
  if (!link.isFile) return link.path;
  return /(^|\/)skill\.md$/i.test(link.path) ? dirname(link.path) : link.path;
}

export function githubLinkedSkillRoot(
  link: GitHubSkillLink,
): string | undefined {
  if (!link.isFile || !/(^|\/)skill\.md$/i.test(link.path)) return undefined;
  const folder = githubSkillFolder(link);
  return folder.slice(folder.lastIndexOf("/") + 1);
}

function relativeImportPath(
  base: string,
  path: string,
  wantsFile: boolean,
): string | null {
  const keepFrom = dirname(base);
  if (wantsFile) {
    if (path !== base) return null;
  } else if (base && path !== base && !path.startsWith(`${base}/`)) {
    return null;
  }
  return keepFrom ? path.slice(keepFrom.length + 1) : path;
}

export interface GitHubSkillFiles {
  files: SkillImportFile[];
  via: "connection" | "public";
  fallbackName: string;
  link: GitHubSkillLink;
}

const GITHUB_MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const GITHUB_MAX_ARCHIVE_BYTES = 50_000_000;
const GITHUB_TIMEOUT_MS = 60_000;
const GITHUB_READS_AT_ONCE = 8;
// The connection reads one file per GitHub request, eight at a time, about a
// second per round on beta. Reading anthropics/skills (469 files) that way ran
// past the hosting gateway's 30 seconds. Past the first count, a public
// repository's one archive download is used instead; past the second, a private
// one asks for a smaller link.
const GITHUB_CONNECTION_QUICK_READS = 80;
const GITHUB_CONNECTION_MAX_READS = 120;

function linkedFileMissing(link: GitHubSkillLink): SkillImportSourceError {
  return new SkillImportSourceError(
    "empty-path",
    `Nothing at ${link.path || "the top"} of ${link.owner}/${link.repo}${link.ref ? ` at ${link.ref}` : ""}.`,
  );
}

function checkLinkedFiles(
  link: GitHubSkillLink,
  files: SkillImportFile[],
): SkillImportFile[] {
  if (files.length === 0) throw linkedFileMissing(link);
  const folder = githubSkillFolder(link);
  if (!link.isFile || folder === link.path) return files;
  const expected = relativeImportPath(folder, link.path, false);
  if (!files.some((file) => file.path === expected)) {
    throw linkedFileMissing(link);
  }
  return files;
}

function isGitHubAccessError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /failed with HTTP (401|403|404|409|422)\b/.test(error.message)
  );
}

type GitHubReader = Pick<
  ProviderApiRuntime,
  "listGitHubRepositoryFiles" | "readGitHubRepositoryFile"
>;

type ListedFile = { path: string; size: number | null };

class GitHubListingCut extends Error {}

async function walkGitHubFolder(
  link: GitHubSkillLink,
  runtime: GitHubReader,
  folder: string,
  limits: SkillImportLimits,
): Promise<ListedFile[]> {
  const files: ListedFile[] = [];
  const pending = [folder];
  for (let next = pending.shift(); next !== undefined; next = pending.shift()) {
    const listed = await runtime.listGitHubRepositoryFiles({
      owner: link.owner,
      repo: link.repo,
      ...(link.ref ? { ref: link.ref } : {}),
      path: next,
      recursive: false,
      includeDirectories: true,
      maxFiles: limits.maxFiles + 1,
      maxBytes: GITHUB_MAX_RESPONSE_BYTES,
      timeoutMs: GITHUB_TIMEOUT_MS,
    });
    for (const entry of listed.entries) {
      if (isIgnoredSkillImportPath(entry.path)) continue;
      if (entry.type === "dir") pending.push(entry.path);
      if (entry.type === "file") {
        files.push({ path: entry.path, size: entry.size });
      }
    }
    if (files.length > limits.maxFiles) {
      throw new SkillImportLimitError(
        "maxFiles",
        limits.maxFiles,
        files.length,
      );
    }
  }
  return files;
}

async function listGitHubFiles(
  link: GitHubSkillLink,
  runtime: GitHubReader,
  folder: string,
  limits: SkillImportLimits,
): Promise<ListedFile[]> {
  const listed = await runtime.listGitHubRepositoryFiles({
    owner: link.owner,
    repo: link.repo,
    ...(link.ref ? { ref: link.ref } : {}),
    ...(folder ? { path: folder } : {}),
    recursive: true,
    maxFiles: limits.maxFiles + 1,
    maxBytes: GITHUB_MAX_RESPONSE_BYTES,
    timeoutMs: GITHUB_TIMEOUT_MS,
  });
  const files = listed.entries
    .filter(
      (entry) => entry.type === "file" && !isIgnoredSkillImportPath(entry.path),
    )
    .map((entry) => ({ path: entry.path, size: entry.size }));
  const complete = !listed.truncated && listed.entries.length > 0;
  if (complete && files.length <= limits.maxFiles) return files;
  if (folder) return walkGitHubFolder(link, runtime, folder, limits);
  if (!complete && listed.entries.length === 0) throw new GitHubListingCut();
  throw new SkillImportLimitError(
    "maxFiles",
    limits.maxFiles,
    Math.max(listed.totalCount, files.length),
  );
}

async function listViaConnection(
  link: GitHubSkillLink,
  runtime: GitHubReader,
  limits: SkillImportLimits,
): Promise<ListedFile[]> {
  const folder = githubSkillFolder(link);
  const wantsFile = link.isFile && folder === link.path;
  return wantsFile
    ? [{ path: link.path, size: null }]
    : listGitHubFiles(link, runtime, folder, limits);
}

async function readViaConnection(
  link: GitHubSkillLink,
  runtime: GitHubReader,
  paths: ListedFile[],
  limits: SkillImportLimits,
): Promise<SkillImportFile[]> {
  const folder = githubSkillFolder(link);
  const wantsFile = link.isFile && folder === link.path;
  const ref = link.ref ?? undefined;
  for (const entry of paths) {
    if (entry.size !== null && entry.size > limits.maxFileBytes) {
      throw new SkillImportLimitError(
        "maxFileBytes",
        limits.maxFileBytes,
        entry.size,
        entry.path,
      );
    }
  }
  const readOne = async ({ path, size }: ListedFile): Promise<Uint8Array> => {
    const read = await runtime.readGitHubRepositoryFile({
      owner: link.owner,
      repo: link.repo,
      path,
      ...(ref ? { ref } : {}),
      maxBytes: GITHUB_MAX_RESPONSE_BYTES,
      timeoutMs: GITHUB_TIMEOUT_MS,
    });
    const bytes = read.contentBase64
      ? new Uint8Array(Buffer.from(read.contentBase64, "base64"))
      : new TextEncoder().encode(read.content ?? "");
    if (bytes.byteLength === 0 && size !== null && size > 0) {
      throw new Error(`GitHub sent back nothing for ${path}. Try again.`);
    }
    if (bytes.byteLength > limits.maxFileBytes) {
      throw new SkillImportLimitError(
        "maxFileBytes",
        limits.maxFileBytes,
        bytes.byteLength,
        path,
      );
    }
    return bytes;
  };
  let total = 0;
  const files: SkillImportFile[] = [];
  for (let start = 0; start < paths.length; start += GITHUB_READS_AT_ONCE) {
    const batch = paths.slice(start, start + GITHUB_READS_AT_ONCE);
    const read = await Promise.all(
      batch.map(async (entry) => ({
        path: entry.path,
        bytes: await readOne(entry),
      })),
    );
    for (const { path, bytes } of read) {
      total += bytes.byteLength;
      if (total > limits.maxTotalBytes) {
        throw new SkillImportLimitError(
          "maxTotalBytes",
          limits.maxTotalBytes,
          total,
        );
      }
      const relative = relativeImportPath(
        wantsFile ? link.path : folder,
        path,
        wantsFile,
      );
      if (relative) files.push({ path: relative, bytes });
    }
  }
  return checkLinkedFiles(link, files);
}

class GitHubArchiveTooBig extends Error {}

async function readCapped(
  response: Response,
  maxBytes: number,
): Promise<Uint8Array> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new GitHubArchiveTooBig();
  }
  if (!response.body) return new Uint8Array(await response.arrayBuffer());
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new GitHubArchiveTooBig();
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function viaPublicArchive(
  link: GitHubSkillLink,
  fetchImpl: typeof fetch,
  limits: SkillImportLimits,
): Promise<SkillImportFile[]> {
  const archiveRef = link.ref ? encodeURIComponent(link.ref) : "HEAD";
  const response = await fetchImpl(
    `https://codeload.github.com/${link.owner}/${link.repo}/zip/${archiveRef}`,
    { redirect: "follow", signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS) },
  );
  if (response.status === 404) {
    throw new SkillImportSourceError(
      "not-found",
      `GitHub has no public ${link.owner}/${link.repo}${link.ref ? ` at ${link.ref}` : ""}. If it's private, connect GitHub and try again.`,
    );
  }
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} for that link.`);
  }
  const archive = await readCapped(
    response,
    Math.min(limits.maxTotalBytes * 5, GITHUB_MAX_ARCHIVE_BYTES),
  );
  const folder = githubSkillFolder(link);
  const wantsFile = link.isFile && folder === link.path;
  const relativeInRepo = (archivePath: string): string | null => {
    const slash = archivePath.indexOf("/");
    if (slash === -1) return null;
    const inRepo = archivePath.slice(slash + 1);
    return inRepo
      ? relativeImportPath(wantsFile ? link.path : folder, inRepo, wantsFile)
      : null;
  };
  const zipFiles = await readSkillZip(archive, {
    limits,
    include: (path) => relativeInRepo(path) !== null,
  });
  const files: SkillImportFile[] = [];
  for (const file of zipFiles) {
    const normalized = normalizeSkillImportPath(file.path);
    const relative = normalized ? relativeInRepo(normalized) : null;
    if (relative) files.push({ path: relative, bytes: file.bytes });
  }
  return checkLinkedFiles(link, files);
}

export function githubRefCandidates(link: GitHubSkillLink): GitHubSkillLink[] {
  const candidates = [link];
  if (!link.ref || !link.path) return candidates;
  const parts = link.path.split("/");
  const last = link.isFile ? parts.length - 1 : parts.length;
  for (let i = 1; i <= last && candidates.length < 4; i += 1) {
    candidates.push({
      ...link,
      ref: `${link.ref}/${parts.slice(0, i).join("/")}`,
      path: parts.slice(i).join("/"),
    });
  }
  return candidates;
}

type GitHubFetchOptions = {
  runtime: GitHubReader | null;
  fetchImpl?: typeof fetch;
  limits?: Partial<SkillImportLimits>;
};

export async function fetchGitHubSkillFiles(
  link: GitHubSkillLink,
  options: GitHubFetchOptions,
): Promise<GitHubSkillFiles> {
  let missing: SkillImportSourceError | null = null;
  for (const candidate of githubRefCandidates(link)) {
    try {
      return await fetchGitHubSkillFilesAt(candidate, options);
    } catch (error) {
      if (
        !(error instanceof SkillImportSourceError) ||
        error.reason !== "not-found"
      ) {
        throw error;
      }
      missing ??= error;
    }
  }
  throw (
    missing ??
    new SkillImportSourceError(
      "not-found",
      `GitHub has no public ${link.owner}/${link.repo}.`,
    )
  );
}

async function fetchGitHubSkillFilesAt(
  link: GitHubSkillLink,
  options: GitHubFetchOptions,
): Promise<GitHubSkillFiles> {
  const limits = { ...DEFAULT_SKILL_IMPORT_LIMITS, ...options.limits };
  const fallbackName =
    link.isFile || link.path
      ? link.path.split("/").pop() || link.repo
      : link.repo;
  const repo = `${link.owner}/${link.repo}`;
  const runtime = options.runtime;
  const viaConnection = (files: SkillImportFile[]): GitHubSkillFiles => ({
    files,
    via: "connection",
    fallbackName,
    link,
  });
  const connectionCantOpen = () =>
    new SkillImportSourceError(
      "not-found",
      `Your GitHub connection can't open ${repo}${link.ref ? ` at ${link.ref}` : ""}. Check the link, or give the connection access to that repository.`,
    );
  let connectionNeed: GitHubConnectionNeed | undefined;
  let listingCut = false;
  let connectionRefused = false;
  let listed: ListedFile[] | null = null;
  if (runtime) {
    try {
      listed = await listViaConnection(link, runtime, limits);
      if (link.isFile && !listed.some(({ path }) => path === link.path)) {
        throw linkedFileMissing(link);
      }
      if (listed.length <= GITHUB_CONNECTION_QUICK_READS) {
        return viaConnection(
          await readViaConnection(link, runtime, listed, limits),
        );
      }
    } catch (error) {
      listed = null;
      if (isAgentConnectionRequiredError(error)) {
        connectionNeed = error.reason;
      } else if (error instanceof GitHubListingCut) {
        listingCut = true;
      } else if (isGitHubAccessError(error)) {
        connectionRefused = true;
      } else {
        throw error;
      }
    }
  }
  try {
    return {
      files: await viaPublicArchive(link, options.fetchImpl ?? fetch, limits),
      via: "public",
      fallbackName,
      link,
    };
  } catch (error) {
    if (runtime && listed && !(error instanceof SkillImportLimitError)) {
      // The archive is private, too big, unreadable here, or failed: read
      // through the connection after all, while that still fits in time.
      if (listed.length > GITHUB_CONNECTION_MAX_READS) {
        const where = link.path ? `${link.path} in ${repo}` : repo;
        throw new SkillImportSourceError(
          "too-large",
          `${where} has ${listed.length} files, more than a GitHub connection can read at once (${GITHUB_CONNECTION_MAX_READS}). Link to one skill's folder, or download the files and add them here.`,
        );
      }
      try {
        return viaConnection(
          await readViaConnection(link, runtime, listed, limits),
        );
      } catch (readError) {
        if (isAgentConnectionRequiredError(readError)) {
          throw new SkillImportSourceError(
            "not-found",
            `GitHub stopped accepting your connection while reading ${repo}. Connect GitHub again and try the link once more.`,
            readError.reason,
          );
        }
        if (isGitHubAccessError(readError)) throw connectionCantOpen();
        throw readError;
      }
    }
    if (error instanceof GitHubArchiveTooBig) {
      throw listingCut
        ? new SkillImportSourceError(
            "too-large",
            `${repo} is too big to read whole. Link to the skill's folder instead.`,
          )
        : new SkillImportSourceError(
            "too-large",
            `${repo} is too big to download whole. Download just the skill's folder and add it here.`,
            connectionNeed,
          );
    }
    if (
      !(error instanceof SkillImportSourceError) ||
      error.reason !== "not-found"
    ) {
      throw error;
    }
    if (listingCut) {
      throw new SkillImportSourceError(
        "too-large",
        `${repo} is too big to read whole through your GitHub connection. Link to the skill's folder instead.`,
      );
    }
    if (connectionRefused) throw connectionCantOpen();
    if (connectionNeed) {
      throw new SkillImportSourceError(
        "not-found",
        connectionNeed === "admin_required"
          ? `GitHub has no public ${repo}. If it's private, ask a workspace admin to connect GitHub.`
          : error.message,
        connectionNeed,
      );
    }
    throw error;
  }
}
