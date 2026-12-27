import { spawn } from "node:child_process";
import {
  closeSync,
  constants as fsConstants,
  existsSync,
  fstatSync,
  lstatSync,
  openSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";

import { hasPrivateText, origin } from "./packages.ts";
import {
  atomic,
  check,
  Failure,
  git,
  hash,
  oid,
  rootOf,
  stateHome,
} from "./runtime.ts";

export const DISPATCH_ORIGIN = "https://labs.agent-native.com";
export const DISPATCH_BASE_URL = DISPATCH_ORIGIN + "/dispatch";
export const COMMUNITY_APPS_URL =
  DISPATCH_BASE_URL + "/_agent-native/community-apps";
export const COMMUNITY_APPS_REPORT_URL = COMMUNITY_APPS_URL + "/report";
export const DEVICE_START_URL = DISPATCH_BASE_URL + "/mcp/connect/device/start";
export const DEVICE_POLL_URL = DISPATCH_BASE_URL + "/mcp/connect/device/poll";
const GITHUB_API_ORIGIN = "https://api.github.com";

export const communityAppCaps = {
  name: 80,
  description: 500,
  reason: 500,
  manifestBytes: 16 * 1024,
  recipeBytes: 16 * 1024,
  imageBytes: 512 * 1024,
  bodyBytes: 2.5 * 1024 * 1024,
  pathChars: 200,
  pathDepth: 8,
} as const;

const MANIFEST_FILE = "agent-native.json";
const REPO_PATTERN =
  /^([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9._-]{1,100})$/;
const SEGMENT_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/;
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const CONTROL_CHARS = /\p{Cc}/u;
const TEXT_CONTROL_CHARS = /(?![\t\n\r])\p{Cc}/u;
const TOKEN_INVALID_CHARS = /\s|\p{Cc}/u;
const LONE_SURROGATE =
  /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const PNG_END = Buffer.from("0000000049454e44ae426082", "hex");
const REQUEST_TIMEOUT_MS = 15_000;
const SUBMIT_TIMEOUT_MS = 30_000;
const MAX_TRANSIENT_POLLS = 5;

const publishHelp = `npx an-mod publish app [<github-url|owner/repo|path>] [options]
  Publish any public GitHub repository to Agent-Native Apps & Mods.
  No framework is required. Reuses agent-native.json and optional assets when present,
  otherwise prefills name and description from GitHub.
  --repo <target>          GitHub URL, owner/repo[@ref], or local checkout path
  --revision <sha>         40-character commit on the repository's default branch
  --name <name>            Override app display name (1-80 characters)
  --description <text>     Override app description (up to 500 characters)
  --recipe <file>          Optional UTF-8 app recipe file (up to 16 KiB)
  --icon <file.png>        Optional PNG icon (up to 512 KiB)
  --tile <file.png>        Optional PNG screenshot (pass twice for 2 tiles, up to 512 KiB each)
  --dir <folder>           Read agent-native.json and optional assets from a local folder
  --dry-run                Preview the pinned revision and listing without submitting
  --yes --digest <digest>  Confirm the exact previewed listing without a prompt
  --no-browser             Print the sign-in URL without opening a browser
  --json | --help
Subcommands:
  publish app login [--no-browser] [--json]   Sign in to Agent-Native via browser approval
  publish app logout [--json]                 Remove saved Agent-Native CLI sign-in`;

const withdrawHelp = `npx an-mod withdraw app <id> [--yes --digest <digest>] [--dry-run] [--json]
  Withdraw a community app listing you submitted.
  --id <id>                Listing ID returned when publishing
  --dry-run                Preview the withdrawal without sending
  --yes --digest <digest>  Confirm the exact previewed withdrawal without a prompt
  --no-browser             Print the sign-in URL without opening a browser
  --json | --help`;

const reportHelp = `npx an-mod report app [<repo|github-url|id>] --reason <text> [options]
  Report an unsafe or broken community app listing for review.
  --id <id>                Listing ID (resolved from the catalog if omitted)
  --revision <sha>         40-character commit revision (resolved from the catalog if omitted)
  --reason <text>          Why this app should be reviewed (1-500 characters)
  --dry-run                Preview the report without sending
  --yes --digest <digest>  Confirm the exact previewed report without a prompt
  --json | --help`;

export interface CommunityAppDeps {
  fetchImpl?: typeof fetch;
  openUrl?: (url: string) => void;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  authFile?: string;
  confirm?: (question: string) => Promise<boolean>;
  interactive?: boolean;
  stderr?: (text: string) => void;
  env?: NodeJS.ProcessEnv;
}

export interface CommunityAppSubmissionPayload {
  repo: string;
  revision: string;
  name: string;
  description: string;
  recipe?: string;
  icon?: string;
  tiles?: [string, string];
}

interface StoredAuth {
  version: 1;
  origin: string;
  token: string;
  updatedAt: string;
}

interface ResolvedTarget {
  repo: string;
  ref?: string;
  localRoot?: string;
}

interface GithubRepoInfo {
  repo: string;
  name: string;
  description: string;
  defaultBranch: string;
  stars: number;
}

interface LoadedAssets {
  name?: string;
  description?: string;
  recipe?: { text: string; source: string; bytes: number };
  icon?: { dataUrl: string; source: string; bytes: number };
  tiles?: {
    dataUrls: [string, string];
    sources: [string, string];
    bytes: [number, number];
  };
  manifestSource?: string;
}

interface CatalogAppEntry {
  id: string;
  repo: string;
  revision: string;
  name: string;
}

function defaultOpenUrl(url: string): void {
  const parsed = new URL(url);
  check(
    parsed.origin === DISPATCH_ORIGIN &&
      parsed.pathname.startsWith("/dispatch/"),
    "Refusing to open a sign-in URL outside Agent-Native.",
    1,
  );
  const cmd =
    process.platform === "darwin"
      ? ["open", url]
      : process.platform === "win32"
        ? ["cmd", "/c", "start", "", url]
        : ["xdg-open", url];
  const [executable, ...args] = cmd;
  if (!executable) return;
  try {
    const child = spawn(executable, args, {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    child.on("error", () => undefined);
    child.unref();
  } catch {
    // coercion-ok: The browser can be opened manually with the displayed link.
    // Best-effort browser open; the verification URL is already printed to stderr.
  }
}

async function defaultConfirm(question: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  rl.on("SIGINT", () => rl.close());
  try {
    process.stderr.write(question + " [y/N] ");
    for await (const line of rl) return /^(y|yes)$/i.test(line.trim());
    return false;
  } finally {
    rl.close();
  }
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolvePromise) => {
    const timer = setTimeout(resolvePromise, ms);
    timer.unref();
  });
}

function runtimeDeps(deps: CommunityAppDeps = {}) {
  const env = deps.env ?? process.env;
  const stderr = deps.stderr ?? ((text: string) => process.stderr.write(text));
  const isTTY =
    deps.interactive ?? Boolean(process.stdin.isTTY && process.stderr.isTTY);
  return {
    fetchImpl: deps.fetchImpl ?? fetch,
    openUrl: deps.openUrl ?? defaultOpenUrl,
    sleep: deps.sleep ?? defaultSleep,
    now: deps.now ?? (() => Date.now()),
    authFile: deps.authFile ?? join(stateHome(), "auth.json"),
    confirm: deps.confirm ?? defaultConfirm,
    isTTY,
    stderr,
    env,
  };
}

function codePointLength(value: string): number {
  return Array.from(value).length;
}

function scrubSecrets(text: string, secrets: readonly string[]): string {
  let out = text
    .replace(/(Bearer\s+)\S+/gi, "$1[redacted]")
    .replace(/(https?:\/\/)[^/\s]*@/g, "$1");
  for (const secret of secrets) {
    if (secret && secret.length >= 6)
      out = out.replaceAll(secret, "[redacted]");
  }
  return out;
}

function assertValidRepo(repo: string): { owner: string; name: string } {
  const match = REPO_PATTERN.exec(repo);
  const owner = match?.[1];
  const name = match?.[2];
  check(
    owner && name && name !== "." && name !== ".." && !repo.endsWith(".git"),
    "Expected a GitHub repository in owner/name form.",
  );
  return { owner, name };
}

function assertSafeText(
  value: string,
  field: string,
  min: number,
  max: number,
  multiline: boolean,
): string {
  const text = value.trim();
  const len = codePointLength(text);
  const pattern = multiline ? TEXT_CONTROL_CHARS : CONTROL_CHARS;
  check(
    len >= min &&
      len <= max &&
      !pattern.test(text) &&
      !LONE_SURROGATE.test(text),
    `${field} must be ${min} to ${max} characters of plain text.`,
  );
  check(
    !hasPrivateText(text),
    `Remove private paths or credentials from ${field} before continuing.`,
  );
  return text;
}

function assertValidRecipe(text: string, source: string): string {
  check(
    !LONE_SURROGATE.test(text) &&
      !text.includes("\u0000") &&
      text.trim().length > 0 &&
      Buffer.byteLength(text, "utf8") <= communityAppCaps.recipeBytes,
    `${source} must be 1 byte to 16 KiB of UTF-8 text.`,
  );
  check(
    !hasPrivateText(text),
    `Remove private paths or credentials from ${source} before continuing.`,
  );
  return text;
}

export function isValidPng(bytes: Buffer): boolean {
  return (
    bytes.length >= 33 &&
    bytes.length <= communityAppCaps.imageBytes &&
    bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE) &&
    bytes.toString("latin1", 12, 16) === "IHDR" &&
    bytes.subarray(-PNG_END.length).equals(PNG_END)
  );
}

function toPngDataUrl(bytes: Buffer, label: string): string {
  check(
    bytes.length <= communityAppCaps.imageBytes,
    `${label} exceeds the 512 KiB PNG limit.`,
  );
  check(isValidPng(bytes), `${label} must be a valid complete PNG image.`);
  return "data:image/png;base64," + bytes.toString("base64");
}

function relativeParts(value: unknown, field: string): string[] {
  check(
    typeof value === "string" &&
      value.length > 0 &&
      value.length <= communityAppCaps.pathChars,
    `${field} must be a relative file path.`,
  );
  const parts = value.split("/");
  check(
    parts.length <= communityAppCaps.pathDepth &&
      parts.every((part) => SEGMENT_PATTERN.test(part)),
    `${field} must be a plain relative path without leading dots or traversal.`,
  );
  return parts;
}

function readRegularFileBounded(
  filePath: string,
  limit: number,
  label: string,
): Buffer {
  let info;
  try {
    info = lstatSync(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      throw new Failure(2, `File not found: ${label}`);
    throw new Failure(1, `Could not inspect ${label}.`);
  }
  check(
    info.isFile() && info.nlink === 1,
    `${label} must be a regular file (symlinks and hard links are refused).`,
  );
  check(
    info.size <= limit,
    `${label} exceeds the ${Math.floor(limit / 1024)} KiB limit.`,
  );
  const flags = fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW;
  const fd = openSync(filePath, flags);
  try {
    const opened = fstatSync(fd);
    check(
      opened.isFile() &&
        opened.ino === info.ino &&
        opened.dev === info.dev &&
        opened.size === info.size,
      `${label} changed while opening.`,
      3,
    );
    const bytes = readFileSync(fd);
    check(bytes.length === info.size, `${label} changed while reading.`, 3);
    check(
      bytes.length <= limit,
      `${label} exceeds the ${Math.floor(limit / 1024)} KiB limit.`,
    );
    return bytes;
  } finally {
    closeSync(fd);
  }
}

function readInsideRoot(
  root: string,
  parts: readonly string[],
  limit: number,
  label: string,
): Buffer {
  let current = root;
  for (const part of parts.slice(0, -1)) {
    current = join(current, part);
    const stat = lstatSync(current, { throwIfNoEntry: false });
    check(stat?.isDirectory(), `Missing directory for ${label}.`);
  }
  const filePath = join(current, parts[parts.length - 1] ?? "");
  return readRegularFileBounded(filePath, limit, label);
}

function decodeUtf8Strict(bytes: Buffer, label: string): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Failure(2, `${label} must be valid UTF-8 text.`);
  }
}

function parseGithubTarget(input: string): { repo: string; ref?: string } {
  const trimmed = input.trim();
  check(trimmed && !CONTROL_CHARS.test(trimmed), "Invalid repository target.");

  if (/^github:/i.test(trimmed)) {
    const rest = trimmed.slice(7);
    const [coord = "", ref, ...extra] = rest.split("@");
    check(!extra.length, "Expected github:owner/repo[@ref].");
    const repo = coord.replace(/\.git$/i, "");
    assertValidRepo(repo);
    if (ref !== undefined) {
      check(
        /^[\w][\w./-]*$/.test(ref) && !ref.includes(".."),
        "Invalid ref: " + ref,
      );
      return { repo, ref };
    }
    return { repo };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    let url: URL;
    try {
      url = new URL(trimmed);
    } catch {
      throw new Failure(2, "Invalid URL: " + trimmed);
    }
    check(
      url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !url.port &&
        (url.hostname.toLowerCase() === "github.com" ||
          url.hostname.toLowerCase() === "www.github.com"),
      "Expected an https://github.com/owner/repo URL.",
    );
    const segments = url.pathname
      .split("/")
      .filter(Boolean)
      .map((part) => {
        try {
          const decoded = decodeURIComponent(part);
          check(!decoded.includes("/"), "Unsafe URL path.");
          return decoded;
        } catch (error) {
          if (error instanceof Failure) throw error;
          throw new Failure(2, "Invalid URL path.");
        }
      });
    const [owner = "", rawName = "", kind, ...rest] = segments;
    const repo = owner + "/" + rawName.replace(/\.git$/i, "");
    assertValidRepo(repo);
    if (!kind) return { repo };
    if (kind === "commit") {
      const sha = rest[0]?.toLowerCase() ?? "";
      check(
        rest.length === 1 && oid(sha),
        "Expected https://github.com/owner/repo/commit/<40-char-sha>.",
      );
      return { repo, ref: sha };
    }
    if (kind === "tree") {
      check(rest.length >= 1, "Missing branch or revision in GitHub tree URL.");
      const ref = rest.join("/");
      check(
        /^[\w][\w./-]*$/.test(ref) && !ref.includes(".."),
        "Invalid ref in GitHub URL.",
      );
      return { repo, ref };
    }
    throw new Failure(
      2,
      "Expected https://github.com/owner/repo, .../tree/<ref> or .../commit/<sha>.",
    );
  }

  const [coord = "", ref, ...extra] = trimmed.split("@");
  check(!extra.length, "Expected owner/repo[@ref] or a GitHub URL.");
  const repo = coord.replace(/\.git$/i, "");
  assertValidRepo(repo);
  if (ref !== undefined) {
    check(
      /^[\w][\w./-]*$/.test(ref) && !ref.includes(".."),
      "Invalid ref: " + ref,
    );
    return { repo, ref };
  }
  return { repo };
}

function resolveTarget(
  rawTarget: string | undefined,
  cwd: string,
): ResolvedTarget {
  if (!rawTarget) {
    const { root } = rootOf(cwd);
    const repo = origin(root);
    check(
      repo,
      "No GitHub origin remote found in " +
        root +
        ". Push to a public GitHub repository or pass its GitHub URL.",
    );
    assertValidRepo(repo);
    return { repo, localRoot: root };
  }

  const trimmed = rawTarget.trim();
  const explicitlyRemote = /^(?:https?:\/\/|github:)/i.test(trimmed);
  if (!explicitlyRemote) {
    const candidate = resolve(cwd, trimmed);
    const stat = lstatSync(candidate, { throwIfNoEntry: false });
    if (stat?.isDirectory()) {
      const { root } = rootOf(candidate);
      const repo = origin(root);
      check(
        repo,
        "No GitHub origin remote found in " +
          root +
          ". Push to a public GitHub repository or pass its GitHub URL.",
      );
      assertValidRepo(repo);
      return { repo, localRoot: root };
    }
    if (
      trimmed === "." ||
      trimmed === ".." ||
      trimmed.startsWith("./") ||
      trimmed.startsWith("../") ||
      trimmed.startsWith("/")
    ) {
      throw new Failure(2, "Local checkout directory not found: " + trimmed);
    }
  }

  return parseGithubTarget(trimmed);
}

async function githubApiGet(
  path: string,
  fetchImpl: typeof fetch,
): Promise<{ status: number; body: Record<string, unknown> | null }> {
  const url = GITHUB_API_ORIGIN + path;
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "agent-native-mod-cli",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new Failure(
      1,
      "GitHub could not be reached to verify this repository. Check your connection and try again.",
    );
  }
  if (response.status === 200) {
    let parsed: unknown;
    try {
      parsed = await response.json();
    } catch {
      throw new Failure(1, "GitHub returned an unreadable response.");
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Failure(1, "GitHub returned an unexpected response.");
    }
    return { status: 200, body: parsed as Record<string, unknown> };
  }
  if (
    response.status === 404 ||
    (response.status >= 300 && response.status < 400)
  ) {
    await response.body?.cancel().catch(() => undefined);
    return { status: response.status, body: null };
  }
  await response.body?.cancel().catch(() => undefined);
  throw new Failure(
    1,
    `GitHub API refused the request (HTTP ${response.status}). Try again later.`,
  );
}

async function verifyPublicRepo(
  repo: string,
  fetchImpl: typeof fetch,
): Promise<GithubRepoInfo> {
  const { owner, name } = assertValidRepo(repo);
  const res = await githubApiGet(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`,
    fetchImpl,
  );
  if (res.status >= 300 && res.status < 400) {
    throw new Failure(
      2,
      "This repository was renamed or moved on GitHub. Submit its current owner/name.",
    );
  }
  const info = res.body;
  if (!info) {
    throw new Failure(
      2,
      `Repository ${repo} was not found as a public GitHub repository.`,
    );
  }
  if (
    info.private !== false ||
    info.visibility !== "public" ||
    info.disabled === true
  ) {
    throw new Failure(
      2,
      `Repository ${repo} is not a public GitHub repository. Only public repositories can be listed.`,
    );
  }
  const fullName = info.full_name;
  const defaultBranch = info.default_branch;
  const repoDisplayName =
    typeof info.name === "string" && info.name.trim() ? info.name.trim() : name;
  const description =
    typeof info.description === "string" ? info.description.trim() : "";
  const stars =
    typeof info.stargazers_count === "number" &&
    Number.isSafeInteger(info.stargazers_count) &&
    info.stargazers_count >= 0
      ? info.stargazers_count
      : 0;
  check(
    typeof fullName === "string" &&
      fullName.toLowerCase() === repo.toLowerCase() &&
      typeof defaultBranch === "string" &&
      defaultBranch.length > 0,
    "GitHub returned incomplete repository metadata.",
    1,
  );
  return {
    repo: fullName,
    name: repoDisplayName,
    description,
    defaultBranch,
    stars,
  };
}

async function resolveDefaultBranchRevision(
  info: GithubRepoInfo,
  requestedRef: string | undefined,
  fetchImpl: typeof fetch,
): Promise<{ revision: string; defaultBranchHead?: string }> {
  const { owner, name } = assertValidRepo(info.repo);
  const repoPath = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
  const encodedBranch = info.defaultBranch
    .split("/")
    .map(encodeURIComponent)
    .join("/");

  const headRes = await githubApiGet(
    `${repoPath}/commits/${encodedBranch}`,
    fetchImpl,
  );
  const headSha =
    typeof headRes.body?.sha === "string" ? headRes.body.sha.toLowerCase() : "";
  check(
    oid(headSha),
    `Could not resolve the default branch (${info.defaultBranch}) commit for ${info.repo}.`,
    1,
  );

  if (!requestedRef) {
    return { revision: headSha, defaultBranchHead: headSha };
  }

  let candidateSha: string;
  if (oid(requestedRef.toLowerCase())) {
    candidateSha = requestedRef.toLowerCase();
  } else {
    const encodedRef = requestedRef
      .split("/")
      .map(encodeURIComponent)
      .join("/");
    const refRes = await githubApiGet(
      `${repoPath}/commits/${encodedRef}`,
      fetchImpl,
    );
    const resolved =
      typeof refRes.body?.sha === "string" ? refRes.body.sha.toLowerCase() : "";
    check(
      oid(resolved),
      `Revision or ref "${requestedRef}" was not found in ${info.repo}.`,
    );
    candidateSha = resolved;
  }

  if (candidateSha === headSha) {
    return { revision: candidateSha, defaultBranchHead: headSha };
  }

  const compare = await githubApiGet(
    `${repoPath}/compare/${encodedBranch}...${candidateSha}?per_page=1`,
    fetchImpl,
  );
  if (!compare.body) {
    throw new Failure(
      2,
      `Revision ${candidateSha} was not found in ${info.repo}.`,
    );
  }
  const mergeBase = compare.body.merge_base_commit as
    | { sha?: unknown }
    | undefined;
  const onDefaultBranch =
    (compare.body.status === "identical" || compare.body.status === "behind") &&
    mergeBase?.sha === candidateSha;
  check(
    onDefaultBranch,
    `Revision ${candidateSha} is not on the default branch (${info.defaultBranch}) of ${info.repo}.`,
  );
  return { revision: candidateSha, defaultBranchHead: headSha };
}

async function fetchGithubFile(
  repo: string,
  revision: string,
  parts: readonly string[],
  limit: number,
  label: string,
  fetchImpl: typeof fetch,
): Promise<Buffer | undefined> {
  const { owner, name } = assertValidRepo(repo);
  const encodedPath = parts.map(encodeURIComponent).join("/");
  const res = await githubApiGet(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contents/${encodedPath}?ref=${encodeURIComponent(revision)}`,
    fetchImpl,
  );
  if (res.status === 404) return undefined;
  const body = res.body;
  check(
    body &&
      body.type === "file" &&
      body.encoding === "base64" &&
      typeof body.content === "string",
    `${label} in ${repo}@${revision.slice(0, 8)} must be a regular file.`,
  );
  if (typeof body.size === "number") {
    check(
      body.size <= limit,
      `${label} exceeds the ${Math.floor(limit / 1024)} KiB limit.`,
    );
  }
  const cleaned = body.content.replace(/\s+/g, "");
  const bytes = Buffer.from(cleaned, "base64");
  check(
    bytes.length <= limit,
    `${label} exceeds the ${Math.floor(limit / 1024)} KiB limit.`,
  );
  return bytes;
}

function parseManifestJson(
  bytes: Buffer,
  label: string,
): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(decodeUtf8Strict(bytes, label));
  } catch (error) {
    if (error instanceof Failure) throw error;
    throw new Failure(2, `Invalid JSON in ${label}.`);
  }
  check(
    parsed && typeof parsed === "object" && !Array.isArray(parsed),
    `${label} must be a JSON object.`,
  );
  const raw = parsed as Record<string, unknown>;
  check(
    raw.version === undefined || raw.version === 1,
    `Unsupported ${label} version: ${String(raw.version)}.`,
  );
  return raw;
}

async function loadRepoAssets(
  repo: string,
  revision: string,
  localDir: string | undefined,
  fetchImpl: typeof fetch,
): Promise<LoadedAssets> {
  const result: LoadedAssets = {};

  const readFile = async (
    parts: readonly string[],
    limit: number,
    label: string,
  ): Promise<Buffer | undefined> => {
    if (localDir) {
      const fullPath = join(localDir, ...parts);
      if (!existsSync(fullPath)) return undefined;
      return readInsideRoot(localDir, parts, limit, label);
    }
    return fetchGithubFile(repo, revision, parts, limit, label, fetchImpl);
  };

  const manifestBytes = await readFile(
    [MANIFEST_FILE],
    communityAppCaps.manifestBytes,
    MANIFEST_FILE,
  );
  let manifest: Record<string, unknown> | undefined;
  if (manifestBytes) {
    manifest = parseManifestJson(manifestBytes, MANIFEST_FILE);
    result.manifestSource = localDir
      ? join(localDir, MANIFEST_FILE)
      : `${repo}@${revision.slice(0, 8)}:${MANIFEST_FILE}`;
    if (manifest.name !== undefined) {
      check(
        typeof manifest.name === "string",
        `${MANIFEST_FILE} name must be a string.`,
      );
      result.name = assertSafeText(
        manifest.name,
        "name",
        1,
        communityAppCaps.name,
        false,
      );
    }
    if (manifest.description !== undefined) {
      check(
        typeof manifest.description === "string",
        `${MANIFEST_FILE} description must be a string.`,
      );
      result.description = assertSafeText(
        manifest.description,
        "description",
        0,
        communityAppCaps.description,
        true,
      );
    }
    if (manifest.recipe !== undefined) {
      const parts = relativeParts(manifest.recipe, "agent-native.json recipe");
      const label = parts.join("/");
      const bytes = await readFile(parts, communityAppCaps.recipeBytes, label);
      check(
        bytes,
        `Recipe file referenced by ${MANIFEST_FILE} was not found: ${label}`,
      );
      const text = assertValidRecipe(decodeUtf8Strict(bytes, label), label);
      result.recipe = {
        text,
        source: label,
        bytes: Buffer.byteLength(text, "utf8"),
      };
    }
    if (manifest.icon !== undefined) {
      const parts = relativeParts(manifest.icon, "agent-native.json icon");
      const label = parts.join("/");
      const bytes = await readFile(parts, communityAppCaps.imageBytes, label);
      check(
        bytes,
        `Icon file referenced by ${MANIFEST_FILE} was not found: ${label}`,
      );
      result.icon = {
        dataUrl: toPngDataUrl(bytes, label),
        source: label,
        bytes: bytes.length,
      };
    }
    if (manifest.tiles !== undefined) {
      check(
        Array.isArray(manifest.tiles) && manifest.tiles.length === 2,
        `${MANIFEST_FILE} tiles must list exactly two PNG file paths.`,
      );
      const firstPath = relativeParts(
        manifest.tiles[0],
        "agent-native.json tiles[0]",
      );
      const secondPath = relativeParts(
        manifest.tiles[1],
        "agent-native.json tiles[1]",
      );
      const firstLabel = firstPath.join("/");
      const secondLabel = secondPath.join("/");
      const [firstBytes, secondBytes] = await Promise.all([
        readFile(firstPath, communityAppCaps.imageBytes, firstLabel),
        readFile(secondPath, communityAppCaps.imageBytes, secondLabel),
      ]);
      check(
        firstBytes,
        `Tile referenced by ${MANIFEST_FILE} was not found: ${firstLabel}`,
      );
      check(
        secondBytes,
        `Tile referenced by ${MANIFEST_FILE} was not found: ${secondLabel}`,
      );
      result.tiles = {
        dataUrls: [
          toPngDataUrl(firstBytes, firstLabel),
          toPngDataUrl(secondBytes, secondLabel),
        ],
        sources: [firstLabel, secondLabel],
        bytes: [firstBytes.length, secondBytes.length],
      };
    }
  }

  // For local checkouts or --dir, also reuse conventional root assets when not set by agent-native.json.
  if (localDir) {
    if (!result.recipe && existsSync(join(localDir, "app.yaml"))) {
      const bytes = readInsideRoot(
        localDir,
        ["app.yaml"],
        communityAppCaps.recipeBytes,
        "app.yaml",
      );
      const text = assertValidRecipe(
        decodeUtf8Strict(bytes, "app.yaml"),
        "app.yaml",
      );
      result.recipe = {
        text,
        source: "app.yaml",
        bytes: Buffer.byteLength(text, "utf8"),
      };
    }
    if (!result.icon && existsSync(join(localDir, "icon.png"))) {
      const bytes = readInsideRoot(
        localDir,
        ["icon.png"],
        communityAppCaps.imageBytes,
        "icon.png",
      );
      result.icon = {
        dataUrl: toPngDataUrl(bytes, "icon.png"),
        source: "icon.png",
        bytes: bytes.length,
      };
    }
    const hasTile1 = existsSync(join(localDir, "tile-1.png"));
    const hasTile2 = existsSync(join(localDir, "tile-2.png"));
    if (!result.tiles && hasTile1 && hasTile2) {
      const t1 = readInsideRoot(
        localDir,
        ["tile-1.png"],
        communityAppCaps.imageBytes,
        "tile-1.png",
      );
      const t2 = readInsideRoot(
        localDir,
        ["tile-2.png"],
        communityAppCaps.imageBytes,
        "tile-2.png",
      );
      result.tiles = {
        dataUrls: [
          toPngDataUrl(t1, "tile-1.png"),
          toPngDataUrl(t2, "tile-2.png"),
        ],
        sources: ["tile-1.png", "tile-2.png"],
        bytes: [t1.length, t2.length],
      };
    }
  }

  return result;
}

function readStoredToken(authFile: string): string | undefined {
  let stat;
  try {
    stat = lstatSync(authFile);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new Failure(
      1,
      `Could not read saved Agent-Native sign-in at ${authFile}.`,
    );
  }
  check(
    stat.isFile() && stat.size <= 64 * 1024,
    `Invalid Agent-Native sign-in file at ${authFile}. Run \`npx an-mod publish app logout\` and sign in again.`,
    1,
  );
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(authFile, "utf8"));
  } catch {
    throw new Failure(
      1,
      `Saved Agent-Native sign-in file is corrupt (${authFile}). Run \`npx an-mod publish app logout\` and sign in again.`,
    );
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Failure(
      1,
      `Saved Agent-Native sign-in file is invalid (${authFile}). Run \`npx an-mod publish app logout\` and sign in again.`,
    );
  }
  const record = parsed as Partial<StoredAuth>;
  if (
    record.version !== 1 ||
    record.origin !== DISPATCH_BASE_URL ||
    typeof record.token !== "string" ||
    !record.token.trim() ||
    TOKEN_INVALID_CHARS.test(record.token.trim())
  ) {
    throw new Failure(
      1,
      `Saved Agent-Native sign-in file is invalid (${authFile}). Run \`npx an-mod publish app logout\` and sign in again.`,
    );
  }
  return record.token.trim();
}

function writeStoredToken(
  authFile: string,
  token: string,
  nowMs: number,
): void {
  const payload: StoredAuth = {
    version: 1,
    origin: DISPATCH_BASE_URL,
    token,
    updatedAt: new Date(nowMs).toISOString(),
  };
  atomic(authFile, JSON.stringify(payload, null, 2) + "\n");
}

function clearStoredToken(authFile: string): boolean {
  if (!existsSync(authFile)) return false;
  rmSync(authFile, { force: true });
  return true;
}

function assertDispatchUrl(urlString: string): URL {
  let url: URL;
  try {
    url = new URL(urlString);
  } catch {
    throw new Failure(1, "Invalid Agent-Native endpoint URL.");
  }
  check(
    url.origin === DISPATCH_ORIGIN &&
      url.pathname.startsWith("/dispatch/") &&
      !url.username &&
      !url.password,
    "Refusing to contact an unexpected Agent-Native origin.",
    1,
  );
  return url;
}

async function dispatchJsonRequest(
  url: string,
  init: {
    method: "GET" | "POST" | "DELETE";
    token?: string;
    body?: unknown;
    csrf?: boolean;
    timeoutMs?: number;
  },
  fetchImpl: typeof fetch,
  secrets: readonly string[] = [],
): Promise<{ status: number; json: Record<string, unknown> | null }> {
  assertDispatchUrl(url);
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (init.csrf) headers["X-Agent-Native-CSRF"] = "1";
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  if (init.token) headers["Authorization"] = `Bearer ${init.token}`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: init.method,
      headers,
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      redirect: "error",
      signal: AbortSignal.timeout(init.timeoutMs ?? SUBMIT_TIMEOUT_MS),
    });
  } catch (error) {
    const detail = scrubSecrets(
      error instanceof Error ? error.message : "Network error",
      [...(init.token ? [init.token] : []), ...secrets],
    );
    throw new Failure(
      1,
      `Could not reach Agent-Native (${detail}). Check your connection and try again.`,
    );
  }

  let parsed: Record<string, unknown> | null = null;
  try {
    const raw = await response.json();
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      parsed = raw as Record<string, unknown>;
    }
  } catch {
    parsed = null;
  }
  return { status: response.status, json: parsed };
}

function serverErrorDetail(
  body: Record<string, unknown> | null,
  status: number,
  secrets: readonly string[],
): { code: string | undefined; message: string } {
  const code = typeof body?.error === "string" ? body.error : undefined;
  const rawMessage =
    typeof body?.message === "string" && body.message.trim()
      ? body.message.trim()
      : typeof body?.error === "string" && body.error.trim()
        ? body.error.trim()
        : `HTTP ${status}`;
  return {
    code,
    message: scrubSecrets(rawMessage, secrets).slice(0, 300),
  };
}

async function deviceLogin(
  deps: ReturnType<typeof runtimeDeps>,
  options: { openBrowser: boolean },
): Promise<string> {
  const started = await dispatchJsonRequest(
    DEVICE_START_URL,
    {
      method: "POST",
      body: { client: "an-mod", app: "dispatch", purpose: "credential" },
      timeoutMs: REQUEST_TIMEOUT_MS,
    },
    deps.fetchImpl,
  );
  if (started.status < 200 || started.status >= 300 || !started.json) {
    const detail = serverErrorDetail(started.json, started.status, []);
    throw new Failure(
      1,
      `Could not start Agent-Native sign-in (${detail.message}).`,
    );
  }

  const deviceCode =
    typeof started.json.device_code === "string"
      ? started.json.device_code.trim()
      : "";
  const userCode =
    typeof started.json.user_code === "string"
      ? started.json.user_code.trim()
      : "";
  const verificationRaw =
    typeof started.json.verification_uri_complete === "string"
      ? started.json.verification_uri_complete.trim()
      : typeof started.json.verification_uri === "string"
        ? started.json.verification_uri.trim()
        : "";
  check(
    deviceCode && userCode && !CONTROL_CHARS.test(userCode) && verificationRaw,
    "Agent-Native sign-in returned an incomplete device code response.",
    1,
  );
  const verificationUrl = assertDispatchUrl(verificationRaw);
  check(
    !verificationUrl.href.includes(deviceCode) &&
      !verificationUrl.searchParams.has("token") &&
      !verificationUrl.searchParams.has("access_token") &&
      !verificationUrl.searchParams.has("device_code"),
    "Agent-Native sign-in verification URL must not contain credentials.",
    1,
  );

  const intervalSeconds = Math.min(
    30,
    Math.max(1, Number(started.json.interval) || 5),
  );
  const expiresInSeconds = Math.min(
    1800,
    Math.max(intervalSeconds, Number(started.json.expires_in) || 600),
  );
  const deadline = deps.now() + expiresInSeconds * 1000;

  deps.stderr(
    [
      "Sign in to Agent-Native in your browser:",
      "  Code: " + userCode,
      "  Open: " + verificationUrl.href,
      "Waiting for browser approval...",
      "",
    ].join("\n"),
  );
  if (options.openBrowser) {
    deps.openUrl(verificationUrl.href);
  }

  let transientCount = 0;
  while (deps.now() < deadline) {
    const polled = await dispatchJsonRequest(
      DEVICE_POLL_URL,
      {
        method: "POST",
        body: { device_code: deviceCode },
        timeoutMs: REQUEST_TIMEOUT_MS,
      },
      deps.fetchImpl,
      [deviceCode],
    );
    const body = polled.json;
    const status = typeof body?.status === "string" ? body.status : undefined;

    if (polled.status >= 200 && polled.status < 300) {
      transientCount = 0;
      if (status === "approved") {
        const token = typeof body?.token === "string" ? body.token.trim() : "";
        check(
          token.length > 0 && !TOKEN_INVALID_CHARS.test(token),
          "Agent-Native sign-in completed without returning a valid credential.",
          1,
        );
        writeStoredToken(deps.authFile, token, deps.now());
        deps.stderr("Signed in to Agent-Native.\n");
        return token;
      }
      if (status === "expired") {
        throw new Failure(
          1,
          "The Agent-Native sign-in request expired before approval. Try again.",
        );
      }
      if (status === "consumed") {
        throw new Failure(
          1,
          "That Agent-Native sign-in code was already used. Try again.",
        );
      }
      if (status === "error" || status === "not_found") {
        const detail = serverErrorDetail(body, polled.status, [deviceCode]);
        throw new Failure(1, `Agent-Native sign-in failed: ${detail.message}`);
      }
      await deps.sleep(intervalSeconds * 1000);
      continue;
    }

    if (
      status === "expired" ||
      status === "consumed" ||
      status === "not_found" ||
      status === "error"
    ) {
      const detail = serverErrorDetail(body, polled.status, [deviceCode]);
      throw new Failure(1, `Agent-Native sign-in failed: ${detail.message}`);
    }
    if (polled.status >= 500) {
      transientCount++;
      if (transientCount > MAX_TRANSIENT_POLLS) {
        throw new Failure(
          1,
          "Agent-Native sign-in service is temporarily unavailable. Try again later.",
        );
      }
      await deps.sleep(intervalSeconds * 1000);
      continue;
    }
    const detail = serverErrorDetail(body, polled.status, [deviceCode]);
    throw new Failure(1, `Agent-Native sign-in failed: ${detail.message}`);
  }

  throw new Failure(
    1,
    "Timed out waiting for Agent-Native browser sign-in approval.",
  );
}

async function resolveAuthToken(
  deps: ReturnType<typeof runtimeDeps>,
  options: { allowLogin: boolean; openBrowser: boolean },
): Promise<{ token: string; source: "env" | "stored" | "login" }> {
  const envToken = deps.env.AGENT_NATIVE_TOKEN?.trim();
  if (envToken) {
    check(
      !TOKEN_INVALID_CHARS.test(envToken),
      "AGENT_NATIVE_TOKEN contains invalid whitespace or control characters.",
      2,
    );
    return { token: envToken, source: "env" };
  }
  const stored = readStoredToken(deps.authFile);
  if (stored) return { token: stored, source: "stored" };
  if (options.allowLogin) {
    const fresh = await deviceLogin(deps, { openBrowser: options.openBrowser });
    return { token: fresh, source: "login" };
  }
  throw new Failure(
    1,
    "Sign in to Agent-Native first: run `npx an-mod publish app login`.",
  );
}

async function sendAuthenticatedDispatch(
  url: string,
  init: { method: "POST" | "DELETE"; body?: unknown },
  deps: ReturnType<typeof runtimeDeps>,
  options: { allowInteractiveLogin: boolean; openBrowser: boolean },
): Promise<{ status: number; json: Record<string, unknown> | null }> {
  let auth = await resolveAuthToken(deps, {
    allowLogin: options.allowInteractiveLogin,
    openBrowser: options.openBrowser,
  });
  let response = await dispatchJsonRequest(
    url,
    {
      method: init.method,
      token: auth.token,
      ...(init.body !== undefined ? { body: init.body } : {}),
      csrf: true,
    },
    deps.fetchImpl,
  );
  if (response.status === 401 && auth.source === "stored") {
    clearStoredToken(deps.authFile);
    if (options.allowInteractiveLogin) {
      deps.stderr(
        "Your saved Agent-Native sign-in expired. Starting a fresh browser sign-in...\n",
      );
      const fresh = await deviceLogin(deps, {
        openBrowser: options.openBrowser,
      });
      auth = { token: fresh, source: "login" };
      response = await dispatchJsonRequest(
        url,
        {
          method: init.method,
          token: auth.token,
          ...(init.body !== undefined ? { body: init.body } : {}),
          csrf: true,
        },
        deps.fetchImpl,
      );
    } else {
      throw new Failure(
        1,
        "Your Agent-Native sign-in expired or was revoked. Run `npx an-mod publish app login` and retry.",
      );
    }
  }
  if (response.status < 200 || response.status >= 300) {
    const detail = serverErrorDetail(response.json, response.status, [
      auth.token,
    ]);
    const exitCode =
      response.status === 409
        ? 3
        : response.status === 400 ||
            response.status === 413 ||
            response.status === 415 ||
            response.status === 422
          ? 2
          : 1;
    throw new Failure(exitCode, detail.message, {
      status: response.status,
      ...(detail.code ? { code: detail.code } : {}),
    });
  }
  return response;
}

function formatBytes(bytes: number): string {
  return bytes >= 1024 ? (bytes / 1024).toFixed(1) + " KiB" : bytes + " B";
}

function parseFlagArgs<
  T extends Record<string, { type: "string" | "boolean"; multiple?: boolean }>,
>(args: string[], options: T) {
  try {
    return parseArgs({ args, options, allowPositionals: true });
  } catch (error) {
    throw new Failure(2, String(error));
  }
}

export async function publishApp(
  args: string[],
  cwd: string,
  deps: CommunityAppDeps = {},
): Promise<Record<string, unknown>> {
  const runtime = runtimeDeps(deps);
  if (args[0] === "login") {
    const parsed = parseFlagArgs(args.slice(1), {
      "no-browser": { type: "boolean" },
      json: { type: "boolean" },
      help: { type: "boolean" },
    });
    if (parsed.values.help) return { help: publishHelp };
    check(parsed.positionals.length === 0, "Unexpected arguments for login.");
    await deviceLogin(runtime, { openBrowser: !parsed.values["no-browser"] });
    return {
      state: "ok",
      signedIn: true,
      origin: DISPATCH_BASE_URL,
      ...(!parsed.values.json && {
        brief: "Signed in to Agent-Native (" + DISPATCH_BASE_URL + ").",
      }),
    };
  }
  if (args[0] === "logout") {
    const parsed = parseFlagArgs(args.slice(1), {
      json: { type: "boolean" },
      help: { type: "boolean" },
    });
    if (parsed.values.help) return { help: publishHelp };
    check(parsed.positionals.length === 0, "Unexpected arguments for logout.");
    const removed = clearStoredToken(runtime.authFile);
    return {
      state: "ok",
      signedOut: true,
      removed,
      ...(!parsed.values.json && {
        brief: removed
          ? "Removed saved Agent-Native sign-in."
          : "No saved Agent-Native sign-in was found.",
      }),
    };
  }

  const parsed = parseFlagArgs(args, {
    repo: { type: "string" },
    revision: { type: "string" },
    name: { type: "string" },
    description: { type: "string" },
    recipe: { type: "string" },
    icon: { type: "string" },
    tile: { type: "string", multiple: true },
    dir: { type: "string" },
    digest: { type: "string" },
    "dry-run": { type: "boolean" },
    yes: { type: "boolean" },
    "no-browser": { type: "boolean" },
    json: { type: "boolean" },
    help: { type: "boolean" },
  });
  const v = parsed.values;
  if (v.help) return { help: publishHelp };
  check(
    parsed.positionals.length <= 1,
    "Expected at most one repository URL or checkout path.",
  );
  check(
    !(parsed.positionals[0] && v.repo),
    "Pass either a positional repository target or --repo, not both.",
  );
  check(
    v.repo !== "" && v.dir !== "",
    "Expected a nonempty path or repository.",
  );

  const target = resolveTarget(parsed.positionals[0] ?? v.repo, cwd);
  const requestedRef = v.revision?.trim() || target.ref;
  if (v.revision !== undefined) {
    check(
      oid(v.revision.trim().toLowerCase()),
      "Expected --revision to be a 40-character hex commit hash.",
    );
  }

  const repoInfo = await verifyPublicRepo(target.repo, runtime.fetchImpl);
  const { revision, defaultBranchHead } = await resolveDefaultBranchRevision(
    repoInfo,
    requestedRef,
    runtime.fetchImpl,
  );

  let localAssetDir = target.localRoot;
  if (v.dir) {
    const resolvedDir = resolve(cwd, v.dir);
    check(
      lstatSync(resolvedDir, { throwIfNoEntry: false })?.isDirectory(),
      "Asset directory not found: " + v.dir,
    );
    localAssetDir = resolvedDir;
  }

  const assets = await loadRepoAssets(
    repoInfo.repo,
    revision,
    localAssetDir,
    runtime.fetchImpl,
  );

  // Apply explicit CLI overrides on top of agent-native.json and GitHub metadata.
  let nameSource: string;
  let rawName: string;
  if (v.name !== undefined) {
    rawName = v.name;
    nameSource = "flag";
  } else if (assets.name !== undefined) {
    rawName = assets.name;
    nameSource = MANIFEST_FILE;
  } else {
    rawName = repoInfo.name;
    nameSource = "github";
  }
  const name = assertSafeText(rawName, "name", 1, communityAppCaps.name, false);

  let descriptionSource: string;
  let rawDescription: string;
  if (v.description !== undefined) {
    rawDescription = v.description;
    descriptionSource = "flag";
  } else if (assets.description !== undefined) {
    rawDescription = assets.description;
    descriptionSource = MANIFEST_FILE;
  } else {
    rawDescription = repoInfo.description;
    descriptionSource = "github";
  }
  const description = assertSafeText(
    rawDescription,
    "description",
    0,
    communityAppCaps.description,
    true,
  );

  let recipe = assets.recipe;
  if (v.recipe !== undefined) {
    check(v.recipe.trim(), "Expected a nonempty --recipe file path.");
    const recipePath = resolve(cwd, v.recipe);
    const bytes = readRegularFileBounded(
      recipePath,
      communityAppCaps.recipeBytes,
      v.recipe,
    );
    const text = assertValidRecipe(decodeUtf8Strict(bytes, v.recipe), v.recipe);
    recipe = {
      text,
      source: v.recipe,
      bytes: Buffer.byteLength(text, "utf8"),
    };
  }

  let icon = assets.icon;
  if (v.icon !== undefined) {
    check(v.icon.trim(), "Expected a nonempty --icon PNG path.");
    const iconPath = resolve(cwd, v.icon);
    const bytes = readRegularFileBounded(
      iconPath,
      communityAppCaps.imageBytes,
      v.icon,
    );
    icon = {
      dataUrl: toPngDataUrl(bytes, v.icon),
      source: v.icon,
      bytes: bytes.length,
    };
  }

  let tiles = assets.tiles;
  if (v.tile !== undefined) {
    check(
      v.tile.length === 2,
      "Pass --tile <file.png> exactly twice for two PNG screenshots.",
    );
    const firstArg = v.tile[0] ?? "";
    const secondArg = v.tile[1] ?? "";
    check(
      firstArg.trim() && secondArg.trim(),
      "Expected nonempty --tile paths.",
    );
    const b1 = readRegularFileBounded(
      resolve(cwd, firstArg),
      communityAppCaps.imageBytes,
      firstArg,
    );
    const b2 = readRegularFileBounded(
      resolve(cwd, secondArg),
      communityAppCaps.imageBytes,
      secondArg,
    );
    tiles = {
      dataUrls: [toPngDataUrl(b1, firstArg), toPngDataUrl(b2, secondArg)],
      sources: [firstArg, secondArg],
      bytes: [b1.length, b2.length],
    };
  }

  const payload: CommunityAppSubmissionPayload = {
    repo: repoInfo.repo,
    revision,
    name,
    description,
    ...(recipe ? { recipe: recipe.text } : {}),
    ...(icon ? { icon: icon.dataUrl } : {}),
    ...(tiles ? { tiles: tiles.dataUrls } : {}),
  };
  const bodyBytes = Buffer.byteLength(JSON.stringify(payload), "utf8");
  check(
    bodyBytes <= communityAppCaps.bodyBytes,
    "Submission exceeds the 2.5 MiB total payload limit.",
  );
  const digest = hash(JSON.stringify(payload));

  const warnings: string[] = [];
  if (target.localRoot) {
    const dirty = git(target.localRoot, ["status", "--porcelain"]).length > 0;
    if (dirty) {
      warnings.push(
        "Local checkout has uncommitted changes. Only code at the pinned GitHub revision will be listed.",
      );
    }
    let localHead: string | undefined;
    try {
      localHead = git(target.localRoot, ["rev-parse", "HEAD"]);
    } catch {
      localHead = undefined;
    }
    if (localHead && localHead !== revision) {
      warnings.push(
        `Local HEAD (${localHead.slice(0, 8)}) differs from pinned GitHub revision (${revision.slice(0, 8)}). Push to ${repoInfo.defaultBranch} first if you want local commits included.`,
      );
    }
  }
  if (defaultBranchHead && defaultBranchHead !== revision) {
    warnings.push(
      `Pinned revision (${revision.slice(0, 8)}) is behind ${repoInfo.defaultBranch} HEAD (${defaultBranchHead.slice(0, 8)}).`,
    );
  }
  if (!description) {
    warnings.push(
      "Description is empty. Add --description or a GitHub repository description for a clearer listing.",
    );
  }

  const pinnedUrl = `https://github.com/${repoInfo.repo}/tree/${revision}`;
  const listingSummary = {
    name,
    description,
    hasRecipe: Boolean(recipe),
    ...(recipe ? { recipeBytes: recipe.bytes } : {}),
    hasIcon: Boolean(icon),
    ...(icon ? { iconBytes: icon.bytes } : {}),
    tileCount: tiles ? 2 : 0,
    ...(tiles ? { tileBytes: tiles.bytes } : {}),
  };
  const sources = {
    name: nameSource,
    description: descriptionSource,
    ...(assets.manifestSource ? { manifest: assets.manifestSource } : {}),
    ...(recipe ? { recipe: recipe.source } : {}),
    ...(icon ? { icon: icon.source } : {}),
    ...(tiles ? { tiles: tiles.sources } : {}),
  };
  const reviewLines = [
    `App: ${name} (${repoInfo.repo})`,
    `Pinned revision: ${revision} (default branch: ${repoInfo.defaultBranch})`,
    `Source URL: ${pinnedUrl}`,
    `Description (${descriptionSource}): ${description || "(empty)"}`,
    `Recipe: ${recipe ? `${recipe.source} (${formatBytes(recipe.bytes)})` : "none"}`,
    `Icon: ${icon ? `${icon.source} (${formatBytes(icon.bytes)})` : "none"}`,
    `Tiles: ${
      tiles
        ? `${tiles.sources[0]} (${formatBytes(tiles.bytes[0])}), ${tiles.sources[1]} (${formatBytes(tiles.bytes[1])})`
        : "none"
    }`,
    `Destination: ${COMMUNITY_APPS_URL}`,
    ...(warnings.length
      ? ["Warnings:", ...warnings.map((w) => "  - " + w)]
      : []),
    "Publishing makes this app listing public in Agent-Native Apps & Mods at the pinned commit above.",
    "Digest: " + digest,
  ];
  const reviewText = reviewLines.join("\n");

  const baseResult = {
    repo: repoInfo.repo,
    revision,
    defaultBranch: repoInfo.defaultBranch,
    url: pinnedUrl,
    stars: repoInfo.stars,
    listing: listingSummary,
    sources,
    warnings,
    digest,
    endpoint: COMMUNITY_APPS_URL,
  };

  const interactive = Boolean(
    !v.json && !v.yes && !runtime.env.CI && runtime.isTTY,
  );
  if (v["dry-run"]) {
    const next =
      "Dry run. Nothing was submitted. Repeat with --yes --digest " +
      digest +
      " to publish.";
    return {
      ...baseResult,
      state: "planned",
      next,
      ...(!v.json && { brief: reviewText + "\n\n" + next }),
    };
  }
  if (!interactive && !v.yes) {
    const next =
      "Nothing was submitted. Review the listing, then repeat with --yes --digest " +
      digest +
      ".";
    return {
      ...baseResult,
      state: "planned",
      next,
      ...(!v.json && { brief: reviewText + "\n\n" + next }),
    };
  }
  if (v.yes) {
    check(
      v.digest,
      "Preview first, then pass --yes --digest <digest> for that listing.",
    );
  }
  check(
    !v.digest || v.digest === digest,
    "The listing changed since your preview. Nothing was submitted.",
    3,
  );

  if (interactive) {
    runtime.stderr(reviewText + "\n");
    check(
      await runtime.confirm("Submit this public app listing to Agent-Native?"),
      "Nothing was submitted.",
    );
  }

  const response = await sendAuthenticatedDispatch(
    COMMUNITY_APPS_URL,
    { method: "POST", body: payload },
    runtime,
    {
      allowInteractiveLogin: interactive,
      openBrowser: !v["no-browser"],
    },
  );
  const status =
    typeof response.json?.status === "string" ? response.json.status : "";
  const id =
    typeof response.json?.id === "string" && response.json.id.trim()
      ? response.json.id.trim()
      : undefined;
  check(
    status === "approved" || status === "pending",
    "Agent-Native returned an unexpected publish response.",
    1,
  );
  if (status === "approved") {
    check(
      id,
      "Agent-Native returned an approved response without a listing ID.",
      1,
    );
  }

  return {
    ...baseResult,
    state: "ok",
    ...(id ? { id } : {}),
    status,
    ...(!v.json && {
      brief: [
        `Published ${name} (${repoInfo.repo}@${revision.slice(0, 8)}).`,
        ...(id ? ["Listing ID: " + id] : []),
        "Status: " + status,
      ].join("\n"),
    }),
  };
}

export async function withdrawApp(
  args: string[],
  _cwd: string,
  deps: CommunityAppDeps = {},
): Promise<Record<string, unknown>> {
  const runtime = runtimeDeps(deps);
  const parsed = parseFlagArgs(args, {
    id: { type: "string" },
    digest: { type: "string" },
    "dry-run": { type: "boolean" },
    yes: { type: "boolean" },
    "no-browser": { type: "boolean" },
    json: { type: "boolean" },
    help: { type: "boolean" },
  });
  const v = parsed.values;
  if (v.help) return { help: withdrawHelp };
  check(parsed.positionals.length <= 1, "Expected at most one listing ID.");
  check(
    !(parsed.positionals[0] && v.id),
    "Pass either a positional listing ID or --id, not both.",
  );
  const id = (parsed.positionals[0] ?? v.id ?? "").trim();
  check(
    id && ID_PATTERN.test(id),
    "Supply a valid listing ID to withdraw. See --help.",
  );

  const digest = hash(JSON.stringify({ action: "withdraw-app", id }));
  const endpoint = COMMUNITY_APPS_URL + "?id=" + encodeURIComponent(id);
  const reviewText = [
    "Withdraw community app listing: " + id,
    "Destination: DELETE " + endpoint,
    "Withdrawing removes this listing from Agent-Native Apps & Mods.",
    "Digest: " + digest,
  ].join("\n");

  const interactive = Boolean(
    !v.json && !v.yes && !runtime.env.CI && runtime.isTTY,
  );
  if (v["dry-run"]) {
    const next =
      "Dry run. Nothing was withdrawn. Repeat with --yes --digest " +
      digest +
      " to withdraw.";
    return {
      state: "planned",
      id,
      digest,
      endpoint,
      next,
      ...(!v.json && { brief: reviewText + "\n\n" + next }),
    };
  }
  if (!interactive && !v.yes) {
    const next =
      "Nothing was withdrawn. Review the listing ID, then repeat with --yes --digest " +
      digest +
      ".";
    return {
      state: "planned",
      id,
      digest,
      endpoint,
      next,
      ...(!v.json && { brief: reviewText + "\n\n" + next }),
    };
  }
  if (v.yes) {
    check(
      v.digest,
      "Preview first, then pass --yes --digest <digest> for that withdrawal.",
    );
  }
  check(
    !v.digest || v.digest === digest,
    "The withdrawal request changed since your preview. Nothing was withdrawn.",
    3,
  );

  if (interactive) {
    runtime.stderr(reviewText + "\n");
    check(
      await runtime.confirm(`Withdraw community app listing ${id}?`),
      "Nothing was withdrawn.",
    );
  }

  const response = await sendAuthenticatedDispatch(
    endpoint,
    { method: "DELETE" },
    runtime,
    {
      allowInteractiveLogin: interactive,
      openBrowser: !v["no-browser"],
    },
  );
  const status =
    typeof response.json?.status === "string" ? response.json.status : "";
  check(
    status.length > 0,
    "Agent-Native returned an unexpected withdrawal response.",
    1,
  );
  const returnedId =
    typeof response.json?.id === "string" && response.json.id.trim()
      ? response.json.id.trim()
      : id;

  return {
    state: "ok",
    id: returnedId,
    status,
    digest,
    ...(!v.json && {
      brief: `Withdrew community app listing ${returnedId} (status: ${status}).`,
    }),
  };
}

async function listCatalogApps(
  fetchImpl: typeof fetch,
): Promise<CatalogAppEntry[]> {
  const response = await dispatchJsonRequest(
    COMMUNITY_APPS_URL,
    { method: "GET", timeoutMs: REQUEST_TIMEOUT_MS },
    fetchImpl,
  );
  if (response.status < 200 || response.status >= 300) {
    const detail = serverErrorDetail(response.json, response.status, []);
    throw new Failure(
      1,
      `Could not fetch listed community apps (${detail.message}).`,
    );
  }
  const rawApps = response.json?.apps;
  if (!Array.isArray(rawApps)) return [];
  const entries: CatalogAppEntry[] = [];
  for (const item of rawApps) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    if (
      typeof row.id === "string" &&
      ID_PATTERN.test(row.id) &&
      typeof row.repo === "string" &&
      typeof row.revision === "string" &&
      oid(row.revision) &&
      typeof row.name === "string"
    ) {
      entries.push({
        id: row.id,
        repo: row.repo,
        revision: row.revision,
        name: row.name,
      });
    }
  }
  return entries;
}

export async function reportApp(
  args: string[],
  _cwd: string,
  deps: CommunityAppDeps = {},
): Promise<Record<string, unknown>> {
  const runtime = runtimeDeps(deps);
  const parsed = parseFlagArgs(args, {
    id: { type: "string" },
    revision: { type: "string" },
    reason: { type: "string" },
    digest: { type: "string" },
    "dry-run": { type: "boolean" },
    yes: { type: "boolean" },
    json: { type: "boolean" },
    help: { type: "boolean" },
  });
  const v = parsed.values;
  if (v.help) return { help: reportHelp };
  check(
    parsed.positionals.length <= 1,
    "Expected at most one repository or listing ID.",
  );
  const rawReason = v.reason ?? "";
  check(rawReason.trim(), "Supply --reason <text> explaining what to review.");
  const reason = assertSafeText(
    rawReason,
    "reason",
    1,
    communityAppCaps.reason,
    true,
  );

  let id = v.id?.trim();
  let revision = v.revision?.trim().toLowerCase();
  if (id !== undefined) check(ID_PATTERN.test(id), "Invalid --id.");
  if (revision !== undefined) {
    check(
      oid(revision),
      "Expected --revision to be a 40-character hex commit hash.",
    );
  }

  const targetArg = parsed.positionals[0]?.trim();
  let repo: string | undefined;

  if (!id || !revision) {
    check(
      targetArg || id,
      "Supply a listing ID, repository (owner/name or GitHub URL), or --id and --revision.",
    );
    let lookupRepo: string | undefined;
    let lookupId = id;
    if (targetArg) {
      if (
        /^https?:\/\//i.test(targetArg) ||
        /^github:/i.test(targetArg) ||
        targetArg.includes("/")
      ) {
        const parsedTarget = parseGithubTarget(targetArg);
        lookupRepo = parsedTarget.repo;
        if (
          !revision &&
          parsedTarget.ref &&
          oid(parsedTarget.ref.toLowerCase())
        ) {
          revision = parsedTarget.ref.toLowerCase();
        }
      } else {
        check(
          !lookupId || lookupId === targetArg,
          "Pass either a positional listing ID or --id, not both.",
        );
        check(ID_PATTERN.test(targetArg), "Invalid listing ID: " + targetArg);
        lookupId = targetArg;
      }
    }
    const apps = await listCatalogApps(runtime.fetchImpl);
    const matches = apps.filter((entry) => {
      if (lookupId && entry.id !== lookupId) return false;
      if (lookupRepo && entry.repo.toLowerCase() !== lookupRepo.toLowerCase())
        return false;
      if (revision && entry.revision !== revision) return false;
      return true;
    });
    check(
      matches.length > 0,
      "No listed community app matched. Pass --id <id> and --revision <sha> directly.",
    );
    check(
      matches.length === 1,
      "Multiple listed apps matched. Narrow with --id <id> and --revision <sha>.",
    );
    const match = matches.at(0);
    check(match, "No matching app.");
    id = match.id;
    revision = match.revision;
    repo = match.repo;
  }

  const payload = { id, revision, reason };
  const digest = hash(JSON.stringify({ action: "report-app", ...payload }));
  const reviewText = [
    "Report community app listing: " + id,
    ...(repo ? ["Repository: " + repo] : []),
    "Revision: " + revision,
    "Reason: " + reason,
    "Destination: POST " + COMMUNITY_APPS_REPORT_URL,
    "Digest: " + digest,
  ].join("\n");

  const interactive = Boolean(
    !v.json && !v.yes && !runtime.env.CI && runtime.isTTY,
  );
  if (v["dry-run"]) {
    const next =
      "Dry run. Nothing was sent. Repeat with --yes --digest " +
      digest +
      " to submit this report.";
    return {
      state: "planned",
      id,
      revision,
      ...(repo ? { repo } : {}),
      reason,
      digest,
      endpoint: COMMUNITY_APPS_REPORT_URL,
      next,
      ...(!v.json && { brief: reviewText + "\n\n" + next }),
    };
  }
  if (!interactive && !v.yes) {
    const next =
      "Nothing was sent. Review the report, then repeat with --yes --digest " +
      digest +
      ".";
    return {
      state: "planned",
      id,
      revision,
      ...(repo ? { repo } : {}),
      reason,
      digest,
      endpoint: COMMUNITY_APPS_REPORT_URL,
      next,
      ...(!v.json && { brief: reviewText + "\n\n" + next }),
    };
  }
  if (v.yes) {
    check(
      v.digest,
      "Preview first, then pass --yes --digest <digest> for that report.",
    );
  }
  check(
    !v.digest || v.digest === digest,
    "The report changed since your preview. Nothing was sent.",
    3,
  );

  if (interactive) {
    runtime.stderr(reviewText + "\n");
    check(
      await runtime.confirm("Send this report to Agent-Native?"),
      "Nothing was sent.",
    );
  }

  // Public report endpoint: never attach Authorization headers.
  const response = await dispatchJsonRequest(
    COMMUNITY_APPS_REPORT_URL,
    { method: "POST", body: payload, csrf: true },
    runtime.fetchImpl,
  );
  if (response.status < 200 || response.status >= 300) {
    const detail = serverErrorDetail(response.json, response.status, []);
    const exitCode =
      response.status === 400 ||
      response.status === 413 ||
      response.status === 422
        ? 2
        : 1;
    throw new Failure(exitCode, detail.message, {
      status: response.status,
      ...(detail.code ? { code: detail.code } : {}),
    });
  }

  check(
    response.json !== null,
    "Agent-Native returned an unexpected report response.",
    1,
  );
  return {
    state: "ok",
    id,
    revision,
    ...(repo ? { repo } : {}),
    reason,
    reported: true,
    digest,
    ...(!v.json && {
      brief: `Reported community app listing ${id} (${revision.slice(0, 8)}).`,
    }),
  };
}
