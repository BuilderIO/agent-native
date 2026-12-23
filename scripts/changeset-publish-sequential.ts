import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { appendFile, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  MOD_COMMAND,
  MOD_PACKAGE,
  NPM_PUBLISH_PACKAGE_NAMES,
} from "./public-package-names.ts";

export { NPM_PUBLISH_PACKAGE_NAMES } from "./public-package-names.ts";

type PackageJson = {
  name?: string;
  version?: string;
  private?: boolean;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  publishConfig?: {
    access?: string;
    directory?: string;
  };
};

type PublishPackage = {
  dir: string;
  name: string;
  version: string;
  packageJson: PackageJson;
};

type RunResult = {
  code: number;
  stdout: string;
  stderr: string;
};

const rootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const registry = "https://registry.npmjs.org";
const npmDistTag = process.env.AGENT_NATIVE_NPM_DIST_TAG ?? "latest";
const stagingDistTag = `${npmDistTag}-staging`;
const availabilityPollIntervalMs = 10_000;
const distTagReadBackTimeoutMs = 10 * 60_000;
const distTagMoveAttempts = 3;
const distTagMoveRetryDelayMs = 5_000;
// The coordinator's 120-minute stable publish wait also covers the deploy
// gate, package builds, and dist-tag readback.
export const DEFAULT_NPM_AVAILABILITY_TIMEOUT_MS = 60 * 60_000;
const availabilityTimeoutMs = Number(
  process.env.AGENT_NATIVE_NPM_AVAILABILITY_TIMEOUT_MS ??
    DEFAULT_NPM_AVAILABILITY_TIMEOUT_MS,
);
const npmPublishAllowlist = new Set<string>(NPM_PUBLISH_PACKAGE_NAMES);

async function readJson<T>(filePath: string): Promise<T> {
  return JSON.parse(await readFile(filePath, "utf8")) as T;
}

function run(
  command: string,
  args: string[],
  options: { cwd?: string; stream?: boolean; env?: NodeJS.ProcessEnv } = {},
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    // guard:allow-bare-pnpm — publishing runs only on Linux CI
    const child = spawn(command, args, {
      cwd: options.cwd ?? rootDir,
      env: { ...process.env, ...options.env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      stdout += text;
      if (options.stream !== false) {
        process.stdout.write(text);
      }
    });
    child.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      stderr += text;
      if (options.stream !== false) {
        process.stderr.write(text);
      }
    });
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

function isRegistryNotFound(output: string): boolean {
  return (
    output.includes("E404") ||
    output.includes("404 Not Found") ||
    output.includes("No match found")
  );
}

function parseJsonOutput(output: string, context: string): unknown {
  const trimmed = output.trim();
  const starts: number[] = [];
  for (let index = 0; index < trimmed.length; index += 1) {
    const char = trimmed[index];
    if (
      (char === "[" || char === "{") &&
      (index === 0 || trimmed[index - 1] === "\n")
    ) {
      starts.push(index);
    }
  }

  for (let index = starts.length - 1; index >= 0; index -= 1) {
    const start = starts[index];
    try {
      return JSON.parse(trimmed.slice(start));
    } catch {}
  }

  throw new Error(`Unable to parse JSON output for ${context}:\n${output}`);
}

export function parsePackJson(output: string, pkg: PublishPackage): string {
  let parsed: unknown;
  try {
    parsed = parseJsonOutput(output, `pnpm pack ${tagName(pkg)}`);
  } catch (error) {
    const parseError = new Error(
      `Unable to parse pnpm pack output for ${tagName(pkg)}:\n${output}`,
    );
    (parseError as Error & { cause?: unknown }).cause = error;
    throw parseError;
  }

  const packResult = Array.isArray(parsed) ? parsed[0] : parsed;
  if (
    !packResult ||
    typeof packResult !== "object" ||
    typeof (packResult as { filename?: unknown }).filename !== "string"
  ) {
    throw new Error(
      `pnpm pack did not return a tarball filename for ${tagName(pkg)}:\n${output}`,
    );
  }

  return (packResult as { filename: string }).filename;
}

function protocolDependencyFailures(pkg: PackageJson): string[] {
  const packageName = pkg.name ?? "unknown package";
  const failures: string[] = [];
  for (const [field, dependencies] of Object.entries({
    dependencies: pkg.dependencies,
    devDependencies: pkg.devDependencies,
    optionalDependencies: pkg.optionalDependencies,
    peerDependencies: pkg.peerDependencies,
  })) {
    if (!dependencies) continue;
    for (const [dependencyName, version] of Object.entries(dependencies)) {
      if (/^(catalog|workspace):/.test(version)) {
        failures.push(
          `${packageName} ${field}.${dependencyName} still uses ${version}`,
        );
      }
    }
  }
  return failures;
}

async function assertPackedManifestIsPublishable(
  tarballPath: string,
  pkg: PublishPackage,
): Promise<void> {
  const result = await run(
    "tar",
    ["-xOf", tarballPath, "package/package.json"],
    { stream: false },
  );
  if (result.code !== 0) {
    throw new Error(
      `Unable to read packed package.json for ${tagName(pkg)}:\n${result.stderr}`,
    );
  }

  const packedPackageJson = JSON.parse(result.stdout) as PackageJson;
  const failures = protocolDependencyFailures(packedPackageJson);
  if (
    pkg.name === MOD_COMMAND &&
    packedPackageJson.dependencies?.[MOD_PACKAGE] !== pkg.version
  ) {
    failures.push(`${pkg.name} must pin ${MOD_PACKAGE} to ${pkg.version}`);
  }
  if (failures.length > 0) {
    throw new Error(
      `Packed manifest for ${tagName(pkg)} is not publishable:\n${failures
        .map((failure) => `- ${failure}`)
        .join("\n")}`,
    );
  }
}

async function getPublishPackages(): Promise<PublishPackage[]> {
  const changesetConfig = await readJson<{ ignore?: string[] }>(
    path.join(rootDir, ".changeset/config.json"),
  );
  const ignored = new Set(changesetConfig.ignore ?? []);
  const packageRoot = path.join(rootDir, "packages");
  const packageDirs = await readdir(packageRoot);
  const packages: PublishPackage[] = [];

  for (const packageDir of packageDirs) {
    const dir = path.join(packageRoot, packageDir);
    const packageJsonPath = path.join(dir, "package.json");
    if (!existsSync(packageJsonPath)) {
      continue;
    }
    const packageJson = await readJson<PackageJson>(packageJsonPath);
    if (
      packageJson.private ||
      !packageJson.name ||
      !packageJson.version ||
      ignored.has(packageJson.name) ||
      !npmPublishAllowlist.has(packageJson.name)
    ) {
      continue;
    }
    packages.push({
      dir,
      name: packageJson.name,
      version: packageJson.version,
      packageJson,
    });
  }

  // Keep other uploads ahead of the registry wait for an-mod.
  packages.sort(
    (a, b) => Number(a.name === MOD_COMMAND) - Number(b.name === MOD_COMMAND),
  );
  return sortByLocalDependencies(packages);
}

function sortByLocalDependencies(packages: PublishPackage[]): PublishPackage[] {
  const byName = new Map(packages.map((pkg) => [pkg.name, pkg]));
  const sorted: PublishPackage[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const visit = (pkg: PublishPackage) => {
    if (visited.has(pkg.name)) {
      return;
    }
    if (visiting.has(pkg.name)) {
      throw new Error(`Cycle detected in publish package graph at ${pkg.name}`);
    }
    visiting.add(pkg.name);
    const deps = {
      ...pkg.packageJson.dependencies,
      ...pkg.packageJson.peerDependencies,
      ...pkg.packageJson.devDependencies,
    };
    for (const depName of Object.keys(deps)) {
      const localDep = byName.get(depName);
      if (localDep) {
        visit(localDep);
      }
    }
    visiting.delete(pkg.name);
    visited.add(pkg.name);
    sorted.push(pkg);
  };

  for (const pkg of packages) {
    visit(pkg);
  }

  return sorted;
}

async function isPublished(pkg: PublishPackage): Promise<boolean> {
  const result = await run(
    "npm",
    [
      "view",
      `${pkg.name}@${pkg.version}`,
      "version",
      `--registry=${registry}`,
      "--json",
    ],
    { stream: false },
  );
  if (result.code === 0) {
    return true;
  }
  const output = `${result.stdout}\n${result.stderr}`;
  if (isRegistryNotFound(output)) {
    return false;
  }
  throw new Error(
    `Unable to check whether ${pkg.name}@${pkg.version} is published:\n${output}`,
  );
}

async function packageExistsOnRegistry(pkg: PublishPackage): Promise<boolean> {
  const result = await run(
    "npm",
    ["view", pkg.name, "version", `--registry=${registry}`, "--json"],
    { stream: false },
  );
  if (result.code === 0) return true;
  const output = `${result.stdout}\n${result.stderr}`;
  if (isRegistryNotFound(output)) return false;
  throw new Error(
    `Unable to check whether ${pkg.name} exists on npm:\n${output}`,
  );
}

function firstPublishToken(): string | null {
  return (
    process.env.AGENT_NATIVE_NPM_BOOTSTRAP_TOKEN ||
    process.env.NODE_AUTH_TOKEN ||
    process.env.NPM_TOKEN ||
    null
  );
}

export function isAlreadyPublished(output: string): boolean {
  return /cannot publish over the previously published versions/i.test(output);
}

export function isAlreadyStaged(output: string): boolean {
  return (
    output.includes("E409") &&
    output.includes("Cannot publish over previously staged version")
  );
}

// A 404 on the PUT for a package that isn't on npm yet means the registry
// would not let us CREATE the package. With OIDC trusted publishing this is
// expected: a brand-new package's first version cannot be created over OIDC
// and must be bootstrapped with a token (npm/cli#8544).
function isNotFoundOnPublish(output: string): boolean {
  return (
    (output.includes("E404") || output.includes("404 Not Found")) &&
    (output.includes("PUT") ||
      output.includes("could not be found or you do not have permission"))
  );
}

export type PublishNotFoundCause = "new-package" | "no-trusted-publisher";

export function publishNotFoundCause(
  output: string,
  packageExists: boolean,
): PublishNotFoundCause | null {
  if (!isNotFoundOnPublish(output)) return null;
  return packageExists ? "no-trusted-publisher" : "new-package";
}

const TRUSTED_PUBLISHER_SETTINGS =
  "repo BuilderIO/agent-native, workflow auto-publish.yml, environment npm-publish";

export function publishNotFoundHint(
  packageName: string,
  packageDir: string,
  cause: PublishNotFoundCause,
): string {
  if (cause === "no-trusted-publisher") {
    return (
      `${packageName} is already on npm, so this 404 does not mean the ` +
      `package is missing. npm refuses an OIDC publish with a 404 when the ` +
      `package has no Trusted Publisher matching this workflow. A maintainer ` +
      `of ${packageName} on npmjs.com should add one under the package's ` +
      `Settings > Trusted Publisher, with the same values as the other ` +
      `@agent-native packages (${TRUSTED_PUBLISHER_SETTINGS}). The next run ` +
      `then publishes it, and the packages skipped because they depend on it.`
    );
  }
  if (packageName === MOD_COMMAND || packageName === MOD_PACKAGE) {
    return (
      `${packageName} does not exist on npm yet. Follow .changeset/README.md to bootstrap the Mod CLI packages from pnpm-packed tarballs, scoped package first. ` +
      `Then allow npm publish and npm dist-tag for each Trusted Publisher (${TRUSTED_PUBLISHER_SETTINGS}).`
    );
  }
  return (
    `${packageName} does not exist on npm yet, and OIDC trusted publishing ` +
    `cannot create a brand-new package (npm/cli#8544). Configure ` +
    `AGENT_NATIVE_NPM_BOOTSTRAP_TOKEN, NODE_AUTH_TOKEN, or NPM_TOKEN ` +
    `for a one-time token publish, or bootstrap it manually ` +
    `(\`cd ${packageDir} && npm publish --access public --no-provenance\`). ` +
    `Then add a Trusted Publisher for it on npmjs.com matching the ` +
    `other @agent-native packages (${TRUSTED_PUBLISHER_SETTINGS}). After ` +
    `that, OIDC publishes every future version automatically.`
  );
}

function makePublishError(
  message: string,
  notFoundCause: PublishNotFoundCause | null,
): Error {
  const error = new Error(message);
  (
    error as Error & { notFoundCause?: PublishNotFoundCause | null }
  ).notFoundCause = notFoundCause;
  return error;
}

function tagName(pkg: PublishPackage): string {
  return `${pkg.name}@${pkg.version}`;
}

async function pollRegistry(
  messages: { pending: string; timedOut: string; timeoutHint?: string },
  timeoutMs: number,
  check: (tmpRoot: string) => Promise<{ done: boolean; output: string }>,
): Promise<number> {
  const startedAt = Date.now();
  let attempt = 0;
  let lastOutput = "";

  while (Date.now() - startedAt <= timeoutMs) {
    attempt += 1;
    const tmpRoot = await mkdtemp(path.join(os.tmpdir(), "agent-native-npm-"));
    try {
      const result = await check(tmpRoot);
      if (result.done) {
        return attempt;
      }
      lastOutput = result.output;
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }

    const elapsedMs = Date.now() - startedAt;
    const remainingMs = timeoutMs - elapsedMs;
    if (remainingMs <= 0) {
      break;
    }
    const waitMs = Math.min(availabilityPollIntervalMs, remainingMs);
    console.warn(
      `${messages.pending}; retrying in ${Math.ceil(waitMs / 1000)}s`,
    );
    await sleep(waitMs);
  }

  throw new Error(
    `${messages.timedOut} within ${Math.ceil(timeoutMs / 1000)}s:\n${lastOutput}` +
      (messages.timeoutHint ? `\n${messages.timeoutHint}` : ""),
  );
}

async function waitForPackageAvailability(pkg: PublishPackage): Promise<void> {
  const attempts = await pollRegistry(
    {
      pending: `${tagName(pkg)} is published but not fetchable yet`,
      timedOut: `${tagName(pkg)} was published but npm could not fetch it`,
      timeoutHint:
        "The registry may still be propagating a version that npm accepted (npm publish exit 0). Re-running the failed job is safe.",
    },
    availabilityTimeoutMs,
    async (tmpRoot) => {
      const result = await run(
        "npm",
        [
          "pack",
          tagName(pkg),
          "--pack-destination",
          tmpRoot,
          `--registry=${registry}`,
          "--json",
          "--prefer-online",
          "--cache",
          path.join(tmpRoot, "cache"),
        ],
        { stream: false },
      );
      return {
        done: result.code === 0,
        output: `${result.stdout}\n${result.stderr}`.trim(),
      };
    },
  );
  console.log(
    `${tagName(pkg)} is fetchable from npm after ${attempts} attempt(s)`,
  );
}

async function waitForDistTag(pkg: PublishPackage): Promise<void> {
  const attempts = await pollRegistry(
    {
      pending: `npm does not report ${pkg.name}@${npmDistTag} as ${pkg.version} yet`,
      timedOut: `${pkg.name}@${npmDistTag} was moved to ${pkg.version} but npm did not report it`,
    },
    distTagReadBackTimeoutMs,
    async (tmpRoot) => {
      const result = await run(
        "npm",
        [
          "view",
          pkg.name,
          `dist-tags.${npmDistTag}`,
          `--registry=${registry}`,
          "--json",
          "--prefer-online",
          "--cache",
          path.join(tmpRoot, "cache"),
        ],
        { stream: false },
      );
      return {
        done:
          result.code === 0 &&
          result.stdout.trim() === JSON.stringify(pkg.version),
        output: `${result.stdout}\n${result.stderr}`.trim(),
      };
    },
  );
  console.log(
    `npm reports ${pkg.name}@${npmDistTag} as ${pkg.version} after ${attempts} attempt(s)`,
  );
}

export function installDependencyNames(pkg: PublishPackage): string[] {
  return Object.keys({
    ...pkg.packageJson.dependencies,
    ...pkg.packageJson.optionalDependencies,
    ...pkg.packageJson.peerDependencies,
  });
}

export async function waitForEach(
  packages: PublishPackage[],
  wait: (pkg: PublishPackage) => Promise<void>,
): Promise<{
  packages: PublishPackage[];
  failures: { pkg: PublishPackage; error: unknown }[];
}> {
  const results = await Promise.all(
    packages.map(async (pkg) => {
      try {
        await wait(pkg);
        return undefined;
      } catch (error) {
        return { pkg, error };
      }
    }),
  );
  const failures = results.filter((result) => result !== undefined);
  const failedNames = new Set(failures.map((failure) => failure.pkg.name));
  return {
    packages: packages.filter((pkg) => !failedNames.has(pkg.name)),
    failures,
  };
}

type DistTagState = {
  "dist-tags"?: Record<string, string>;
  time?: Record<string, string>;
};

export function planDistTagMove(
  pkg: PublishPackage,
  distTag: string,
  state: DistTagState,
): "move" | "already-set" {
  const current = state["dist-tags"]?.[distTag];
  if (current === pkg.version) return "already-set";
  if (current === undefined) return "move";
  const currentPublishedAt = state.time?.[current];
  const ownPublishedAt = state.time?.[pkg.version];
  if (currentPublishedAt === undefined || ownPublishedAt === undefined) {
    throw new Error(
      `npm lists no publish time for ${pkg.name}@${current} or ${tagName(pkg)}, so it is unknown whether moving ${distTag} would move it backwards`,
    );
  }
  if (Date.parse(currentPublishedAt) > Date.parse(ownPublishedAt)) {
    throw new Error(
      `${pkg.name}@${distTag} is already ${current}, published after ${pkg.version}. A newer release superseded this one, so the tag stays.`,
    );
  }
  return "move";
}

export function isTransientRegistryError(output: string): boolean {
  return /\bE5\d\d\b|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up/.test(
    output,
  );
}

function isRegistryAuthError(output: string): boolean {
  return /\bE40[134]\b|EOTP|ENEEDAUTH/.test(output);
}

async function moveDistTag(pkg: PublishPackage): Promise<void> {
  const view = await run(
    "npm",
    [
      "view",
      pkg.name,
      "dist-tags",
      "time",
      `--registry=${registry}`,
      "--json",
      "--prefer-online",
    ],
    { stream: false },
  );
  if (view.code !== 0) {
    throw new Error(
      `Unable to read ${pkg.name}'s dist-tags from npm:\n${view.stdout}\n${view.stderr}`,
    );
  }
  const state = parseJsonOutput(
    view.stdout,
    `npm view ${pkg.name} dist-tags time`,
  ) as DistTagState;
  if (planDistTagMove(pkg, npmDistTag, state) === "already-set") {
    console.log(`${pkg.name}@${npmDistTag} is already ${pkg.version}`);
    return;
  }

  for (let attempt = 1; ; attempt += 1) {
    const result = await run(
      "npm",
      ["dist-tag", "add", tagName(pkg), npmDistTag, `--registry=${registry}`],
      { stream: false },
    );
    if (result.code === 0) {
      console.log(`Moved ${pkg.name}@${npmDistTag} to ${pkg.version}`);
      return;
    }
    const output = `${result.stdout}\n${result.stderr}`.trim();
    if (attempt === distTagMoveAttempts || !isTransientRegistryError(output)) {
      const hint = isRegistryAuthError(output)
        ? `\nnpm refuses an OIDC dist-tag move unless the package's Trusted Publisher allows it. A maintainer of ${pkg.name} on npmjs.com turns on "Allow npm dist-tag" under Settings > Trusted Publisher (${TRUSTED_PUBLISHER_SETTINGS}); then re-run this job to move the remaining tags.`
        : "";
      throw new Error(
        `Unable to move ${pkg.name}@${npmDistTag} to ${pkg.version}:\n${output}${hint}`,
      );
    }
    console.warn(
      `Moving ${pkg.name}@${npmDistTag} failed (attempt ${attempt}/${distTagMoveAttempts}); retrying in ${distTagMoveRetryDelayMs / 1000}s`,
    );
    await sleep(distTagMoveRetryDelayMs);
  }
}

export async function promoteDistTags(
  packages: PublishPackage[],
  failedNames: Set<string>,
  moveTag: (pkg: PublishPackage) => Promise<void>,
): Promise<{
  moved: PublishPackage[];
  failures: { pkg: PublishPackage; error: unknown }[];
}> {
  if (failedNames.size > 0) {
    // A partial stable release is worse than a delayed one: leave every
    // staged version fetchable for a retry and move no dist-tag.
    const stagedPackages = packages.map(({ name }) => name);
    console.error(
      `Holding all ${npmDistTag} dist-tags because ${[...failedNames].join(", ")} failed to publish or become fetchable${stagedPackages.length > 0 ? `; leaving ${stagedPackages.join(", ")} staged for a retry` : ""}`,
    );
    return { moved: [], failures: [] };
  }
  const blocked = new Set<string>();
  const moved: PublishPackage[] = [];
  const failures: { pkg: PublishPackage; error: unknown }[] = [];
  for (const pkg of packages) {
    const blockedBy = installDependencyNames(pkg).filter((name) =>
      blocked.has(name),
    );
    if (blockedBy.length > 0) {
      blocked.add(pkg.name);
      failures.push({
        pkg,
        error: new Error(
          `${tagName(pkg)} is not moved to ${npmDistTag} because it needs ${blockedBy.join(", ")}, which did not move`,
        ),
      });
      continue;
    }
    try {
      await moveTag(pkg);
      moved.push(pkg);
    } catch (error) {
      blocked.add(pkg.name);
      failures.push({ pkg, error });
    }
  }
  return { moved, failures };
}

export function supportsTrustedDistTag(npmVersion: string): boolean {
  const match = /^(\d+)\.(\d+)\.\d+/.exec(npmVersion.trim());
  if (!match) {
    throw new Error(`Unrecognized npm version: ${npmVersion}`);
  }
  const major = Number(match[1]);
  const minor = Number(match[2]);
  return (
    major > 12 || (major === 12 && minor >= 2) || (major === 11 && minor >= 21)
  );
}

async function assertNpmSupportsTrustedDistTag(): Promise<void> {
  const result = await run("npm", ["--version"], { stream: false });
  if (result.code !== 0) {
    throw new Error(`Unable to read the npm version:\n${result.stderr}`);
  }
  if (!supportsTrustedDistTag(result.stdout)) {
    throw new Error(
      `npm ${result.stdout.trim()} cannot move dist-tags over OIDC trusted publishing. This publisher needs npm 11.21.0+ or 12.2.0+ before it publishes anything.`,
    );
  }
}

function formatError(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const details = error.stack ?? error.message;
  const cause = (error as Error & { cause?: unknown }).cause;
  if (!cause) {
    return details;
  }
  return `${details}\nCaused by: ${formatError(cause)}`;
}

async function hasRemoteTag(pkg: PublishPackage): Promise<boolean> {
  const result = await run(
    "git",
    ["ls-remote", "--tags", "origin", tagName(pkg)],
    { stream: false },
  );
  if (result.code !== 0) {
    throw new Error(
      `Unable to check whether ${tagName(pkg)} exists on origin:\n${result.stderr}`,
    );
  }
  return result.stdout.trim().length > 0;
}

async function hasLocalTag(pkg: PublishPackage): Promise<boolean> {
  const result = await run(
    "git",
    ["rev-parse", "-q", "--verify", `refs/tags/${tagName(pkg)}`],
    { stream: false },
  );
  if (result.code === 0) {
    return true;
  }
  if (result.code === 1) {
    return false;
  }
  throw new Error(
    `Unable to check whether ${tagName(pkg)} exists locally:\n${result.stderr}`,
  );
}

async function createLocalTag(pkg: PublishPackage): Promise<void> {
  if (await hasLocalTag(pkg)) {
    return;
  }
  const result = await run("git", ["tag", tagName(pkg)], { stream: false });
  if (result.code !== 0) {
    throw new Error(
      `Unable to create local tag ${tagName(pkg)}:\n${result.stderr}`,
    );
  }
}

async function publishPackage(pkg: PublishPackage): Promise<boolean> {
  const publishDir = path.resolve(
    pkg.dir,
    pkg.packageJson.publishConfig?.directory ?? ".",
  );
  const access = pkg.packageJson.publishConfig?.access ?? "public";
  const packageExists = await packageExistsOnRegistry(pkg);
  const bootstrapToken = packageExists ? null : firstPublishToken();

  if (!packageExists && !bootstrapToken) {
    throw makePublishError(
      `${pkg.name} does not exist on npm yet, and no first-publish token is configured. Set AGENT_NATIVE_NPM_BOOTSTRAP_TOKEN, NODE_AUTH_TOKEN, or NPM_TOKEN for the one-time package creation publish.`,
      "new-package",
    );
  }

  console.log(`Publishing \"${pkg.name}\" at \"${pkg.version}\"`);
  if (bootstrapToken) {
    console.log(
      `${pkg.name} does not exist on npm yet; bootstrapping the first publish with a token and --no-provenance.`,
    );
  }
  const packDir = await mkdtemp(path.join(os.tmpdir(), "agent-native-pack-"));
  let result: RunResult | undefined;
  try {
    const packResult = await run("pnpm", [
      "--dir",
      publishDir,
      "pack",
      "--pack-destination",
      packDir,
      "--json",
    ]);
    if (packResult.code !== 0) {
      throw new Error(
        `Failed to pack ${tagName(pkg)} with exit code ${packResult.code}`,
      );
    }

    const tarballPath = parsePackJson(packResult.stdout, pkg);
    await assertPackedManifestIsPublishable(tarballPath, pkg);
    const publishArgs = [
      "publish",
      tarballPath,
      "--access",
      access,
      "--tag",
      bootstrapToken ? npmDistTag : stagingDistTag,
      `--registry=${registry}`,
      bootstrapToken ? "--no-provenance" : "--provenance",
      "--json",
    ];
    result = await run(
      "npm",
      publishArgs,
      bootstrapToken
        ? {
            env: {
              NODE_AUTH_TOKEN: bootstrapToken,
              NPM_CONFIG_PROVENANCE: "false",
            },
          }
        : undefined,
    );
  } finally {
    await rm(packDir, { recursive: true, force: true });
  }

  if (!result) {
    throw new Error(`Publishing ${tagName(pkg)} did not produce a result`);
  }

  if (result.code === 0) {
    return true;
  }

  const output = `${result.stdout}\n${result.stderr}`;
  if (isAlreadyStaged(output)) {
    console.warn(
      tagName(pkg) +
        " was already staged on npm; verifying availability before tagging.",
    );
    return true;
  }

  if (isAlreadyPublished(output)) {
    console.warn(
      `${tagName(pkg)} was already published on npm. Checking whether dist-tag promotion and git tagging are still needed.`,
    );
    return true;
  }

  throw makePublishError(
    `Failed to publish ${pkg.name}@${pkg.version} with exit code ${result.code}`,
    publishNotFoundCause(output, packageExists),
  );
}

async function writePublishedPackagesOutput(
  packages: PublishPackage[],
): Promise<void> {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) {
    return;
  }
  const payload = JSON.stringify(
    packages.map((pkg) => ({ name: pkg.name, version: pkg.version })),
  );
  await appendFile(outputPath, `published-packages=${payload}\n`);
}

async function main() {
  const packages = await getPublishPackages();
  const mods = packages.find((pkg) => pkg.name === MOD_PACKAGE);
  let modsReady: Promise<void> | undefined;
  await assertNpmSupportsTrustedDistTag();
  const packagesNeedingTags: PublishPackage[] = [];
  const failures: { pkg: PublishPackage; error: unknown }[] = [];

  for (const pkg of packages) {
    if (await isPublished(pkg)) {
      if (await hasRemoteTag(pkg)) {
        console.log(
          `${pkg.name} is not being published because version ${pkg.version} is already published on npm and ${tagName(pkg)} exists on origin`,
        );
      } else {
        console.log(
          `${pkg.name} is already published on npm, but ${tagName(pkg)} is missing on origin`,
        );
        packagesNeedingTags.push(pkg);
      }
      continue;
    }

    console.log(
      `${pkg.name} is being published because local version ${pkg.version} has not been published on npm`,
    );
    try {
      // Bootstrap publishes directly to the target tag. Waiting until tag
      // promotion would expose an-mod with an uninstallable dependency.
      if (pkg.name === MOD_COMMAND) {
        if (
          !mods ||
          mods.version !== pkg.version ||
          failures.some((failure) => failure.pkg === mods)
        ) {
          throw new Error(
            `Cannot publish ${tagName(pkg)} without ${MOD_PACKAGE}@${pkg.version}`,
          );
        }
        modsReady ??= waitForPackageAvailability(mods);
        await modsReady;
      }
      if ((await publishPackage(pkg)) && !(await hasRemoteTag(pkg))) {
        packagesNeedingTags.push(pkg);
      }
    } catch (error) {
      failures.push({ pkg, error });
      console.error(`::error::Failed to publish ${tagName(pkg)}`);
      console.error(formatError(error));
      const notFoundCause = (
        error as { notFoundCause?: PublishNotFoundCause | null }
      ).notFoundCause;
      if (notFoundCause) {
        console.error(
          publishNotFoundHint(
            pkg.name,
            path.relative(rootDir, pkg.dir),
            notFoundCause,
          ),
        );
      }
    }
  }

  const fetchable = await waitForEach(packagesNeedingTags, (pkg) =>
    pkg === mods && modsReady ? modsReady : waitForPackageAvailability(pkg),
  );
  for (const failure of fetchable.failures) {
    failures.push(failure);
    console.error(
      `::error::Failed to make ${tagName(failure.pkg)} fetchable before tagging`,
    );
    console.error(formatError(failure.error));
  }

  const promotion = await promoteDistTags(
    fetchable.packages,
    new Set(failures.map((failure) => failure.pkg.name)),
    moveDistTag,
  );
  for (const failure of promotion.failures) {
    failures.push(failure);
    console.error(
      `::error::Did not move ${failure.pkg.name}@${npmDistTag} to ${failure.pkg.version}`,
    );
    console.error(formatError(failure.error));
  }

  const tagPreparation = await waitForEach(promotion.moved, waitForDistTag);
  for (const failure of tagPreparation.failures) {
    failures.push(failure);
    console.error(
      `::error::npm does not report ${failure.pkg.name}@${npmDistTag} as ${failure.pkg.version} yet`,
    );
    console.error(formatError(failure.error));
  }

  if (tagPreparation.packages.length === 0) {
    console.log("No unpublished packages found");
  } else {
    console.log("packages ready for release tags:");
    for (const pkg of tagPreparation.packages) {
      console.log(`${pkg.name}@${pkg.version}`);
    }
    for (const pkg of tagPreparation.packages) {
      console.log("Creating git tag...");
      await createLocalTag(pkg);
      console.log(`New tag:  ${tagName(pkg)}`);
    }
  }

  await writePublishedPackagesOutput(tagPreparation.packages);

  if (failures.length > 0) {
    throw new Error(
      `Failed to publish ${failures.length} package(s): ${failures
        .map((failure) => tagName(failure.pkg))
        .join(", ")}`,
    );
  }
}

function isDirectExecution(): boolean {
  const entrypoint = process.argv[1];
  return Boolean(
    entrypoint &&
    import.meta.url === pathToFileURL(path.resolve(entrypoint)).href,
  );
}

if (isDirectExecution()) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
