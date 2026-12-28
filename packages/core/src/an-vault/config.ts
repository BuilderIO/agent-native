import { getAppConfig } from "../app-config/index.js";
import { readDeployCredentialEnv } from "../server/credential-provider.js";
import {
  AN_VAULT_DEFAULT_URL,
  AN_VAULT_ENV,
  AN_VAULT_ID_PATTERN,
  importAppKey,
} from "./client.js";

/** One part of a branch app id: no `--`, which separates the parts. */
const ID_PART_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9._]|-(?!-))*$/;
const MAX_APP_ID_LENGTH = 128;
const ENROLL_TOKEN_PREFIX = "anv_et_";

/** Deployed app: its own credential, from the deploy command, in suffixed env vars. */
export interface AnVaultStaticFlow {
  kind: "static";
  workspaceId: string;
  appId: string;
  privateKeyB64: string;
  /** Present until first boot redeems it. */
  enrollmentCode?: string;
}

/** Builder Code branch container: enrolls `<app>--<branch>` itself with the enroll-only token. */
export interface AnVaultBranchFlow {
  kind: "branch";
  workspaceId: string;
  appId: string;
  branch: string;
  enrollToken: string;
}

export type AnVaultConfig =
  | { provider: "built-in" }
  | {
      provider: "an-vault";
      url: string;
      /** This app's framework id: the key of its stored tokens. */
      frameworkAppId: string;
      flow: AnVaultStaticFlow | AnVaultBranchFlow;
    };

/** The AN Vault provider is on but can't run as configured. Never caught into the built-in provider. */
export class AnVaultConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnVaultConfigError";
  }
}

/** `dispatch` → `__DISPATCH`, `my-app` → `__MY_APP`: the suffix of this app's static credential vars. */
export function anVaultEnvSuffix(frameworkAppId: string): string {
  return `__${frameworkAppId.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
}

/** The env var names of one app's static credential. */
export function anVaultStaticEnvNames(frameworkAppId: string) {
  const suffix = anVaultEnvSuffix(frameworkAppId);
  return {
    workspaceId: `${AN_VAULT_ENV.workspaceId}${suffix}`,
    appId: `${AN_VAULT_ENV.appId}${suffix}`,
    appKey: `${AN_VAULT_ENV.appKey}${suffix}`,
    enrollmentCode: `${AN_VAULT_ENV.enrollmentCode}${suffix}`,
  };
}

/**
 * The provider choice and, when it is AN Vault, this app's whole credential
 * config, validated together. Throws `AnVaultConfigError` for anything missing,
 * malformed or ambiguous: with the provider on, nothing falls back.
 */
export function readAnVaultConfig(): AnVaultConfig {
  const config = getAppConfig();
  if (config.secrets.provider !== "an-vault") return { provider: "built-in" };

  const frameworkAppId = config.app.workspaceId ?? config.app.id;
  if (!frameworkAppId) {
    throw new AnVaultConfigError(
      "The AN Vault provider needs this app's id (AGENT_NATIVE_APP_ID or a workspace deploy's app id).",
    );
  }
  const url = vaultUrl(config.secrets.anVaultUrl ?? AN_VAULT_DEFAULT_URL);
  const staticNames = anVaultStaticEnvNames(frameworkAppId);
  const staticValues = {
    workspaceId: readDeployCredentialEnv(staticNames.workspaceId),
    appId: readDeployCredentialEnv(staticNames.appId),
    appKey: readDeployCredentialEnv(staticNames.appKey),
    enrollmentCode: readDeployCredentialEnv(staticNames.enrollmentCode),
  };
  const anyStatic = Object.values(staticValues).some(Boolean);
  const branch = config.secrets.anVaultBranch;

  if (branch !== undefined) {
    if (anyStatic) {
      throw new AnVaultConfigError(
        `${AN_VAULT_ENV.branch} is set, so this container enrolls its own branch app, but ${staticNames.appKey} and the other static credential vars are set too. Remove one of the two.`,
      );
    }
    return {
      provider: "an-vault",
      url,
      frameworkAppId,
      flow: branchFlow(frameworkAppId, branch),
    };
  }

  const missing = (["workspaceId", "appId", "appKey"] as const)
    .filter((field) => !staticValues[field])
    .map((field) => staticNames[field]);
  if (missing.length) {
    throw new AnVaultConfigError(
      `The AN Vault provider is on but ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} not set. A Builder Code branch container needs ${AN_VAULT_ENV.branch} instead.`,
    );
  }
  const workspaceId = staticValues.workspaceId as string;
  const appId = staticValues.appId as string;
  const privateKeyB64 = staticValues.appKey as string;
  assertId(staticNames.workspaceId, workspaceId, AN_VAULT_ID_PATTERN);
  assertId(staticNames.appId, appId, AN_VAULT_ID_PATTERN);
  try {
    importAppKey(privateKeyB64);
  } catch {
    throw new AnVaultConfigError(
      `${staticNames.appKey} isn't an Ed25519 private key (PKCS#8 DER, base64).`,
    );
  }
  const flow: AnVaultStaticFlow = {
    kind: "static",
    workspaceId,
    appId,
    privateKeyB64,
  };
  if (staticValues.enrollmentCode) {
    flow.enrollmentCode = staticValues.enrollmentCode;
  }
  return { provider: "an-vault", url, frameworkAppId, flow };
}

function branchFlow(frameworkAppId: string, branch: string): AnVaultBranchFlow {
  const enrollToken = readDeployCredentialEnv(AN_VAULT_ENV.enrollToken);
  const workspaceId = readDeployCredentialEnv(AN_VAULT_ENV.workspaceId);
  const missing = [
    !enrollToken && AN_VAULT_ENV.enrollToken,
    !workspaceId && AN_VAULT_ENV.workspaceId,
  ].filter(Boolean);
  if (!enrollToken || !workspaceId) {
    throw new AnVaultConfigError(
      `${AN_VAULT_ENV.branch} is set but ${missing.join(" and ")} ${missing.length === 1 ? "is" : "are"} not.`,
    );
  }
  if (!enrollToken.startsWith(ENROLL_TOKEN_PREFIX)) {
    throw new AnVaultConfigError(
      `${AN_VAULT_ENV.enrollToken} isn't an AN Vault enroll-only token (${ENROLL_TOKEN_PREFIX}…).`,
    );
  }
  assertId(AN_VAULT_ENV.workspaceId, workspaceId, AN_VAULT_ID_PATTERN);
  assertId(AN_VAULT_ENV.branch, branch, ID_PART_PATTERN);
  if (!ID_PART_PATTERN.test(frameworkAppId)) {
    throw new AnVaultConfigError(
      `This app's id "${frameworkAppId}" can't start a branch app id: use letters, digits, ".", "_" and single "-".`,
    );
  }
  const appId = `${frameworkAppId}--${branch}`;
  if (appId.length > MAX_APP_ID_LENGTH) {
    throw new AnVaultConfigError(
      `The branch app id ${appId} is longer than ${MAX_APP_ID_LENGTH} characters.`,
    );
  }
  return { kind: "branch", workspaceId, appId, branch, enrollToken };
}

function vaultUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new AnVaultConfigError(`${AN_VAULT_ENV.url} isn't a URL.`);
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(
    parsed.hostname,
  );
  if (
    parsed.protocol !== "https:" &&
    !(parsed.protocol === "http:" && loopback)
  ) {
    throw new AnVaultConfigError(
      `${AN_VAULT_ENV.url} must use https (http only for localhost).`,
    );
  }
  if (parsed.pathname !== "/" || parsed.search || parsed.hash) {
    throw new AnVaultConfigError(
      `${AN_VAULT_ENV.url} must be the vault's origin, with no path.`,
    );
  }
  return parsed.origin;
}

function assertId(name: string, value: string, pattern: RegExp): void {
  if (!pattern.test(value)) {
    throw new AnVaultConfigError(
      `${name} has characters AN Vault doesn't accept in an id.`,
    );
  }
}
