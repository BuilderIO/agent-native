import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { bundledCatalog, type Catalog } from "./catalog.ts";
import { nativeApps } from "./native-apps.ts";
import type { Mod } from "./packages.ts";
import { hash, oid, repoName, stateHome } from "./runtime.ts";

export const DEFAULT_STORE_INSTALLS_ENDPOINT =
  "https://labs.agent-native.com/dispatch/_agent-native/store-installs";
const DEFAULT_COMMUNITY_DIRECTORY_BASE =
  "https://labs.agent-native.com/dispatch/_agent-native";

const OFFICIAL_SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;
const COMMUNITY_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COMMUNITY_MOD_PATH = /^mods\/[a-z0-9][a-z0-9-]{0,79}$/;
const WORKER_FLAG = "AN_MOD_INSTALL_COUNT_WORKER";
const WORKER_JOB_ENV = "AN_MOD_INSTALL_COUNT_JOB";
const MAX_ID_FILE_BYTES = 1024;
const MAX_DIRECTORY_BYTES = 4 * 1024 * 1024;
const MAX_INFO_BYTES = 64 * 1024;
const REPORT_TIMEOUT_MS = 4_000;
const INFO_TIMEOUT_MS = 1_500;

const CI_VARIABLES = [
  "CI",
  "GITHUB_ACTIONS",
  "GITLAB_CI",
  "CIRCLECI",
  "TRAVIS",
  "BUILDKITE",
  "JENKINS_URL",
  "TEAMCITY_VERSION",
  "TF_BUILD",
  "BITBUCKET_BUILD_NUMBER",
  "CODEBUILD_BUILD_ID",
  "DRONE",
  "APPVEYOR",
] as const;

export type StoreInstallKind = "app" | "mod";

export interface StoreInstallPayload {
  readonly kind: StoreInstallKind;
  readonly item: string;
  readonly nonce: string;
  readonly source: "cli";
}

export interface CommunityAppCandidate {
  readonly repo: string;
  readonly revision: string;
}

export interface CommunityModCandidate {
  readonly repo: string;
  readonly revision: string;
  readonly path: string;
}

export type InstallReportTarget =
  | { readonly kind: StoreInstallKind; readonly item: string }
  | { readonly kind: "app"; readonly communityApp: CommunityAppCandidate }
  | { readonly kind: "mod"; readonly communityMod: CommunityModCandidate };

export interface InstallCountWorkerJob {
  readonly endpoint: string;
  readonly targets: readonly InstallReportTarget[];
}

export interface ModReceiptLike {
  readonly id: string;
  readonly alias?: string | undefined;
  readonly source: string;
  readonly digest: string;
  readonly repo?: string | undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isTruthyFlag(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase();
  return (
    normalized !== undefined &&
    normalized !== "" &&
    normalized !== "0" &&
    normalized !== "false" &&
    normalized !== "no" &&
    normalized !== "off"
  );
}

function isOffFlag(value: string | undefined): boolean {
  const normalized = value?.trim().toLowerCase();
  return (
    normalized !== undefined &&
    (normalized === "0" ||
      normalized === "false" ||
      normalized === "no" ||
      normalized === "off" ||
      normalized === "n")
  );
}

export function isValidStoreInstallItem(item: unknown): item is string {
  if (typeof item !== "string") return false;
  if (item.startsWith("official/")) {
    return OFFICIAL_SLUG.test(item.slice("official/".length));
  }
  if (item.startsWith("community/")) {
    const uuid = item.slice("community/".length);
    return COMMUNITY_UUID.test(uuid) && uuid === uuid.toLowerCase();
  }
  return false;
}

export function isInstallCountingBlocked(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (isTruthyFlag(env.DO_NOT_TRACK)) return true;
  if (
    isOffFlag(env.AGENT_NATIVE_TELEMETRY) ||
    isOffFlag(env.AGENT_NATIVE_INSTALL_COUNTS) ||
    isOffFlag(env.T3CODE_TELEMETRY_ENABLED) ||
    isTruthyFlag(env.AGENT_NATIVE_TELEMETRY_DISABLED) ||
    isTruthyFlag(env.AN_MOD_NO_TELEMETRY)
  ) {
    return true;
  }
  if (CI_VARIABLES.some((name) => isTruthyFlag(env[name]))) return true;
  if (env.NODE_ENV?.trim().toLowerCase() === "test") return true;
  return (
    isTruthyFlag(env.NODE_TEST_CONTEXT) ||
    isTruthyFlag(env.VITEST) ||
    isTruthyFlag(env.JEST_WORKER_ID) ||
    isTruthyFlag(env.PLAYWRIGHT) ||
    isTruthyFlag(env.PLAYWRIGHT_TEST) ||
    isTruthyFlag(env.AGENT_NATIVE_QA) ||
    isTruthyFlag(env.AGENT_NATIVE_ISOLATED) ||
    isTruthyFlag(env.AGENT_NATIVE_PROFILE_ROOT) ||
    isTruthyFlag(env.T3CODE_DEV_RUNNER) ||
    isTruthyFlag(env.AN_MOD_TEST_PROFILE)
  );
}

export function storeInstallsEndpoint(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string | undefined {
  const configured = env.AGENT_NATIVE_STORE_INSTALLS_ENDPOINT?.trim();
  if (!configured) return DEFAULT_STORE_INSTALLS_ENDPOINT;
  try {
    const parsed = new URL(configured);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.username ||
      parsed.password
    ) {
      return undefined;
    }
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    // coercion-ok: Skip optional counts when configuration, local identity or the reporting service is unavailable.
    return undefined;
  }
}

export function communityDirectoryBase(endpoint: string): string {
  const trimmed = endpoint.replace(/\/+$/, "");
  if (trimmed.endsWith("/store-installs")) {
    return trimmed.slice(0, -"/store-installs".length);
  }
  return DEFAULT_COMMUNITY_DIRECTORY_BASE;
}

function readBoundedRegularFile(path: string): string | undefined {
  try {
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (
      !stat ||
      !stat.isFile() ||
      stat.size <= 0 ||
      stat.size > MAX_ID_FILE_BYTES
    ) {
      return undefined;
    }
    const raw = readFileSync(path, "utf8");
    return raw.trim().length > 0 ? raw : undefined;
  } catch {
    // coercion-ok: Skip optional counts when configuration, local identity or the reporting service is unavailable.
    return undefined;
  }
}

function homeForEnv(env: Readonly<Record<string, string | undefined>>): string {
  return env.HOME?.trim() || env.USERPROFILE?.trim() || homedir();
}

function desktopAnonymousIdPath(
  env: Readonly<Record<string, string | undefined>>,
): string {
  const desktopHome = resolve(
    env.T3CODE_HOME?.trim() || join(homeForEnv(env), ".agent-native-desktop"),
  );
  return join(desktopHome, "userdata", "anonymous-id");
}

function cliInstallCounterIdPath(
  env: Readonly<Record<string, string | undefined>>,
): string {
  const base =
    env.HOME?.trim() || env.USERPROFILE?.trim()
      ? join(homeForEnv(env), ".agent-native", "mods")
      : stateHome();
  return join(base, "install-counter-id");
}

/**
 * Resolves a persistent random machine seed hashed the same way as Desktop's
 * `getTelemetryIdentity`. Reads Desktop's `userdata/anonymous-id` read-only
 * when present so CLI and Desktop deduplicate the same item; otherwise persists
 * a random CLI-local seed under `~/.agent-native/mods/install-counter-id`.
 */
export function resolveInstallId(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string | undefined {
  const desktopRaw = readBoundedRegularFile(desktopAnonymousIdPath(env));
  if (desktopRaw !== undefined) {
    return hash(desktopRaw);
  }
  const cliPath = cliInstallCounterIdPath(env);
  const existing = readBoundedRegularFile(cliPath);
  if (existing !== undefined) {
    return hash(existing);
  }
  try {
    mkdirSync(dirname(cliPath), { recursive: true, mode: 0o700 });
    const seed = randomBytes(32).toString("hex");
    try {
      writeFileSync(cliPath, seed, { flag: "wx", mode: 0o600 });
      return hash(seed);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") {
        const created = readBoundedRegularFile(cliPath);
        return created !== undefined ? hash(created) : undefined;
      }
      return undefined;
    }
  } catch {
    // coercion-ok: Skip optional counts when configuration, local identity or the reporting service is unavailable.
    return undefined;
  }
}

/** Deterministic 64-char lowercase hex nonce unique to one `(item, device)` pair. */
export function storeInstallNonce(
  installId: string,
  kind: StoreInstallKind,
  item: string,
): string {
  return hash(`${installId}\0store-install\0${kind}\0${item}`);
}

export function buildStoreInstallPayload(
  installId: string,
  kind: StoreInstallKind,
  item: string,
): StoreInstallPayload | undefined {
  if (!isValidStoreInstallItem(item)) return undefined;
  return {
    kind,
    item,
    nonce: storeInstallNonce(installId, kind, item),
    source: "cli",
  };
}

export function resolveOfficialAppTarget(
  slug: string | undefined,
): InstallReportTarget | undefined {
  const trimmed = slug?.trim();
  if (!trimmed || !OFFICIAL_SLUG.test(trimmed)) return undefined;
  return { kind: "app", item: `official/${trimmed}` };
}

export function resolveOfficialModTarget(
  slug: string | undefined,
): InstallReportTarget | undefined {
  const trimmed = slug?.trim();
  if (!trimmed || !OFFICIAL_SLUG.test(trimmed)) return undefined;
  return { kind: "mod", item: `official/${trimmed}` };
}

function officialAppIdByRepo(
  repo: string,
  catalogData?: Catalog,
): string | undefined {
  const lower = repo.toLowerCase();
  const matches = new Set<string>();
  for (const app of nativeApps) {
    if (app.repo.toLowerCase() === lower) matches.add(app.id);
  }
  const sourceCatalog = catalogData ?? bundledCatalog();
  for (const app of sourceCatalog.apps) {
    if (app.repo.toLowerCase() === lower) matches.add(app.id);
  }
  if (matches.size !== 1) return undefined;
  return [...matches][0];
}

export function resolveAppInstallTarget(input: {
  readonly appId?: string | undefined;
  readonly official?: boolean | undefined;
  readonly repo?: string | undefined;
  readonly revision?: string | undefined;
  readonly catalog?: Catalog | undefined;
}): InstallReportTarget | undefined {
  if (input.official) {
    return resolveOfficialAppTarget(input.appId);
  }
  if (input.repo && repoName(input.repo)) {
    const officialId = officialAppIdByRepo(input.repo, input.catalog);
    if (officialId) return resolveOfficialAppTarget(officialId);
    if (input.revision && oid(input.revision)) {
      return {
        kind: "app",
        communityApp: {
          repo: input.repo,
          revision: input.revision.toLowerCase(),
        },
      };
    }
  }
  return undefined;
}

export function parseCommunityModSource(
  source: string,
): CommunityModCandidate | undefined {
  if (!source || source.startsWith("local:")) return undefined;
  const at = source.lastIndexOf("@");
  if (at <= 0) return undefined;
  const revision = source.slice(at + 1);
  if (!oid(revision)) return undefined;
  const location = source.slice(0, at);
  const parts = location.split("/");
  if (parts.length < 2) return undefined;
  const [owner = "", name = "", ...rest] = parts;
  const repo = `${owner}/${name}`;
  if (!repoName(repo)) return undefined;
  const path = rest.join("/");
  if (path !== "" && !COMMUNITY_MOD_PATH.test(path)) return undefined;
  return { repo, revision: revision.toLowerCase(), path };
}

export function resolveModInstallTarget(
  mod:
    | Pick<Mod, "source" | "alias" | "repo" | "manifest" | "patch">
    | ModReceiptLike,
  catalogData?: Catalog,
): InstallReportTarget | undefined {
  if (!mod.source || mod.source.startsWith("local:")) return undefined;
  if (
    mod.alias &&
    OFFICIAL_SLUG.test(mod.alias) &&
    (mod.source.startsWith("BuilderIO/agent-native/") ||
      mod.source.startsWith("BuilderIO/agent-native-desktop/"))
  ) {
    return { kind: "mod", item: `official/${mod.alias}` };
  }
  const modId = "manifest" in mod ? mod.manifest.id : mod.id;
  const patchDigest = "patch" in mod ? hash(mod.patch) : mod.digest;
  const sourceCatalog = catalogData ?? bundledCatalog();
  const matched = sourceCatalog.mods.find((row) => {
    if (
      !row.source ||
      row.source.id !== modId ||
      row.source.patch !== patchDigest
    ) {
      return false;
    }
    if (!mod.repo) return true;
    const app = sourceCatalog.apps.find((entry) => entry.id === row.app);
    return app?.repo.toLowerCase() === mod.repo.toLowerCase();
  });
  if (matched && OFFICIAL_SLUG.test(matched.id)) {
    return { kind: "mod", item: `official/${matched.id}` };
  }
  const communityMod = parseCommunityModSource(mod.source);
  return communityMod ? { kind: "mod", communityMod } : undefined;
}

export function parseStoreInstallCount(value: unknown): number | undefined {
  if (!isRecord(value)) return undefined;
  const raw = value.installs;
  return typeof raw === "number" && Number.isSafeInteger(raw) && raw > 0
    ? raw
    : undefined;
}

async function readBoundedJson(
  response: Pick<Response, "ok" | "body" | "text">,
  maxBytes: number,
): Promise<unknown> {
  if (!response.ok) return undefined;
  if (response.body) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > maxBytes) return undefined;
        chunks.push(value);
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    try {
      return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      // coercion-ok: Skip optional counts when configuration, local identity or the reporting service is unavailable.
      return undefined;
    }
  }
  const text = await response.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    // coercion-ok: Skip optional counts when configuration, local identity or the reporting service is unavailable.
    return undefined;
  }
}

async function fetchPublicDirectory(
  url: string,
  key: "apps" | "mods",
  timeoutMs: number,
  fetchImpl: typeof fetch,
): Promise<readonly unknown[] | undefined> {
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = await readBoundedJson(response, MAX_DIRECTORY_BYTES);
    if (!isRecord(body) || !Array.isArray(body[key])) return undefined;
    return body[key];
  } catch {
    // coercion-ok: Skip optional counts when configuration, local identity or the reporting service is unavailable.
    return undefined;
  }
}

export function matchCommunityAppListing(
  apps: readonly unknown[],
  candidate: CommunityAppCandidate,
): string | undefined {
  const targetRepo = candidate.repo.toLowerCase();
  const targetRevision = candidate.revision.toLowerCase();
  for (const entry of apps) {
    if (!isRecord(entry) || entry.revoked || entry.blocked) continue;
    if (typeof entry.id !== "string") continue;
    const id = entry.id.trim();
    if (!COMMUNITY_UUID.test(id)) continue;
    if (
      typeof entry.repo !== "string" ||
      entry.repo.toLowerCase() !== targetRepo
    ) {
      continue;
    }
    if (
      typeof entry.revision !== "string" ||
      entry.revision.toLowerCase() !== targetRevision
    ) {
      continue;
    }
    return `community/${id.toLowerCase()}`;
  }
  return undefined;
}

export function matchCommunityModListing(
  mods: readonly unknown[],
  candidate: CommunityModCandidate,
): string | undefined {
  const targetRepo = candidate.repo.toLowerCase();
  const targetRevision = candidate.revision.toLowerCase();
  for (const entry of mods) {
    if (!isRecord(entry) || entry.revoked || entry.blocked) continue;
    if (
      !isRecord(entry.checks) ||
      entry.checks.basic !== "passed" ||
      entry.checks.aiScan === "failed"
    ) {
      continue;
    }
    if (typeof entry.id !== "string") continue;
    const id = entry.id.trim();
    if (!COMMUNITY_UUID.test(id)) continue;
    if (
      typeof entry.repo !== "string" ||
      entry.repo.toLowerCase() !== targetRepo
    ) {
      continue;
    }
    if (
      typeof entry.revision !== "string" ||
      entry.revision.toLowerCase() !== targetRevision
    ) {
      continue;
    }
    const entryPath = typeof entry.path === "string" ? entry.path.trim() : "";
    if (entryPath !== candidate.path) continue;
    return `community/${id.toLowerCase()}`;
  }
  return undefined;
}

function targetKey(target: InstallReportTarget): string {
  if ("item" in target) return `${target.kind}:${target.item}`;
  if ("communityApp" in target) {
    return `app:community:${target.communityApp.repo.toLowerCase()}@${target.communityApp.revision.toLowerCase()}`;
  }
  return `mod:community:${target.communityMod.repo.toLowerCase()}@${target.communityMod.revision.toLowerCase()}:${target.communityMod.path}`;
}

function dedupeTargets(
  targets: readonly InstallReportTarget[],
): InstallReportTarget[] {
  const seen = new Set<string>();
  const unique: InstallReportTarget[] = [];
  for (const target of targets) {
    const key = targetKey(target);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(target);
  }
  return unique;
}

export async function deliverInstallCountJob(
  job: InstallCountWorkerJob,
  options?: {
    readonly env?: Readonly<Record<string, string | undefined>>;
    readonly fetchImpl?: typeof fetch;
    readonly timeoutMs?: number;
  },
): Promise<number> {
  const env = options?.env ?? process.env;
  if (isInstallCountingBlocked(env)) return 0;
  const endpoint = storeInstallsEndpoint({
    AGENT_NATIVE_STORE_INSTALLS_ENDPOINT: job.endpoint,
  });
  if (!endpoint || !job.targets.length) return 0;

  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") return 0;
  const timeoutMs = options?.timeoutMs ?? REPORT_TIMEOUT_MS;
  const dirBase = communityDirectoryBase(endpoint);

  const uniqueTargets = dedupeTargets(job.targets);
  const needsApps = uniqueTargets.some((t) => "communityApp" in t);
  const needsMods = uniqueTargets.some((t) => "communityMod" in t);

  const [appsDirectory, modsDirectory] = await Promise.all([
    needsApps
      ? fetchPublicDirectory(
          `${dirBase}/community-apps?view=search`,
          "apps",
          timeoutMs,
          fetchImpl,
        )
      : Promise.resolve(undefined),
    needsMods
      ? fetchPublicDirectory(
          `${dirBase}/community-mod-review?view=search`,
          "mods",
          timeoutMs,
          fetchImpl,
        )
      : Promise.resolve(undefined),
  ]);

  const resolved: { kind: StoreInstallKind; item: string }[] = [];
  const seenItems = new Set<string>();
  for (const target of uniqueTargets) {
    let item: string | undefined;
    if ("item" in target) {
      item = isValidStoreInstallItem(target.item) ? target.item : undefined;
    } else if ("communityApp" in target) {
      item = appsDirectory
        ? matchCommunityAppListing(appsDirectory, target.communityApp)
        : undefined;
    } else {
      item = modsDirectory
        ? matchCommunityModListing(modsDirectory, target.communityMod)
        : undefined;
    }
    if (!item || !isValidStoreInstallItem(item)) continue;
    const key = `${target.kind}:${item}`;
    if (seenItems.has(key)) continue;
    seenItems.add(key);
    resolved.push({ kind: target.kind, item });
  }

  if (!resolved.length) return 0;
  const installId = resolveInstallId(env);
  if (!installId) return 0;

  let sent = 0;
  await Promise.all(
    resolved.map(async ({ kind, item }) => {
      const payload = buildStoreInstallPayload(installId, kind, item);
      if (!payload) return;
      try {
        const response = await fetchImpl(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          redirect: "error",
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (response.ok) sent += 1;
      } catch {
        // coercion-ok: Skip optional counts when configuration, local identity or the reporting service is unavailable.
        // Best-effort counter: network and timeout errors stay silent.
      }
    }),
  );
  return sent;
}

/**
 * Spawns a detached, unref'd background Node worker to deliver install count
 * reports with zero added wait on the CLI install command.
 */
export function reportStoreInstalls(
  targets: readonly InstallReportTarget[],
  options?: {
    readonly offline?: boolean;
    readonly env?: NodeJS.ProcessEnv;
  },
): void {
  if (options?.offline || !targets.length) return;
  const env = options?.env ?? process.env;
  if (isInstallCountingBlocked(env)) return;
  const endpoint = storeInstallsEndpoint(env);
  if (!endpoint) return;
  const uniqueTargets = dedupeTargets(targets);
  if (!uniqueTargets.length) return;

  const job: InstallCountWorkerJob = { endpoint, targets: uniqueTargets };
  try {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url)], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
      env: {
        ...env,
        [WORKER_FLAG]: "1",
        [WORKER_JOB_ENV]: JSON.stringify(job),
      },
    });
    child.unref();
  } catch {
    // coercion-ok: Skip optional counts when configuration, local identity or the reporting service is unavailable.
    // Never fail an install if spawning the background counter fails.
  }
}

/**
 * Fetches the optional public install count for a publicly listed Store item.
 * Public counts are off by default on the server (returns `{}`), and any
 * offline, blocked, unlisted, or error case returns `undefined`.
 */
export async function fetchOptionalInstallCount(
  target: InstallReportTarget,
  options?: {
    readonly offline?: boolean;
    readonly env?: Readonly<Record<string, string | undefined>>;
    readonly fetchImpl?: typeof fetch;
    readonly timeoutMs?: number;
  },
): Promise<number | undefined> {
  if (options?.offline) return undefined;
  const env = options?.env ?? process.env;
  if (isInstallCountingBlocked(env)) return undefined;
  const endpoint = storeInstallsEndpoint(env);
  if (!endpoint) return undefined;

  const fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") return undefined;
  const timeoutMs = options?.timeoutMs ?? INFO_TIMEOUT_MS;
  const dirBase = communityDirectoryBase(endpoint);

  let item: string | undefined;
  if ("item" in target) {
    item = isValidStoreInstallItem(target.item) ? target.item : undefined;
  } else if ("communityApp" in target) {
    const apps = await fetchPublicDirectory(
      `${dirBase}/community-apps?view=search`,
      "apps",
      timeoutMs,
      fetchImpl,
    );
    item = apps
      ? matchCommunityAppListing(apps, target.communityApp)
      : undefined;
  } else {
    const mods = await fetchPublicDirectory(
      `${dirBase}/community-mod-review?view=search`,
      "mods",
      timeoutMs,
      fetchImpl,
    );
    item = mods
      ? matchCommunityModListing(mods, target.communityMod)
      : undefined;
  }
  if (!item || !isValidStoreInstallItem(item)) return undefined;

  try {
    const url = `${endpoint}?kind=${encodeURIComponent(target.kind)}&item=${encodeURIComponent(item)}`;
    const response = await fetchImpl(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = await readBoundedJson(response, MAX_INFO_BYTES);
    return parseStoreInstallCount(body);
  } catch {
    // coercion-ok: Skip optional counts when configuration, local identity or the reporting service is unavailable.
    return undefined;
  }
}

async function runWorkerFromEnv(): Promise<void> {
  const raw = process.env[WORKER_JOB_ENV];
  if (!raw) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return;
  }
  if (
    !isRecord(parsed) ||
    typeof parsed.endpoint !== "string" ||
    !Array.isArray(parsed.targets)
  ) {
    return;
  }
  await deliverInstallCountJob({
    endpoint: parsed.endpoint,
    targets: parsed.targets as InstallReportTarget[],
  });
}

function isWorkerInvocation(): boolean {
  if (process.env[WORKER_FLAG] !== "1" || !process.argv[1]) return false;
  const self = fileURLToPath(import.meta.url);
  try {
    return realpathSync(process.argv[1]) === realpathSync(self);
  } catch {
    return resolve(process.argv[1]) === resolve(self);
  }
}

if (isWorkerInvocation()) {
  void runWorkerFromEnv().finally(() => {
    process.exit(0);
  });
}
