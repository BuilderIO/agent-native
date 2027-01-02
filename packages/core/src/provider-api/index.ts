import { createHash } from "node:crypto";

import { AgentConnectionRequiredError, fail } from "../action.js";
import {
  getWorkspaceConnectionProvider,
  isOwnerBoundOAuthProvider,
  type WorkspaceConnectionTemplateUse,
} from "../connections/catalog.js";
import {
  normalizeSigmaApiBaseUrl,
  normalizeSigmaDirectApiBaseUrl,
} from "../connections/sigma-api.js";
import {
  assertCredentialCanReachEndpoint,
  describeCredentialScopeGap,
  resolveCredentialDetailed,
  type CredentialEndpointOwner,
  type CredentialContext,
} from "../credentials/index.js";
import {
  CredentialUseLedger,
  credentialUseLedgerOrgCredentialsOnly,
  recordCredentialUse,
  runWithCredentialUseLedger,
  type CredentialUse,
} from "../credentials/use-ledger.js";
import {
  createSsrfSafeDispatcher,
  isBlockedExtensionUrlWithDns,
} from "../extensions/url-safety.js";
import {
  processWebContent,
  type WebContentSearchOptions,
  type WebExtractMode,
  type WebResponseMode,
} from "../extensions/web-content.js";
import {
  deleteOAuthTokens,
  listOAuthAccountsByOwner,
  resolveOAuthTokenBundleAccess,
  saveOAuthTokens,
} from "../oauth-tokens/index.js";
import {
  type CredentialMethod,
  type CredentialSecretScope,
  type CredentialUnavailableReason,
  CredentialUnavailableError,
  credentialUnavailableMessage,
} from "../secrets/errors.js";
import type { SecretScope } from "../secrets/register.js";
import { keyAddressPolicy } from "../secrets/substitution.js";
import { resolveSecret } from "../server/credential-provider.js";
import { resolveGoogleProviderCredentialCandidates } from "../server/google-oauth-credentials.js";
import { verificationAccessToken } from "../server/google-verification.js";
import { getCredentialContext } from "../server/request-context.js";
import { mergeDefinitionsById } from "../shared/merge-by-id.js";
import { parseRetryAfterMs } from "../shared/retry-after.js";
import { resolveWorkspaceConnectionCredentialForApp } from "../workspace-connections/credentials.js";
import {
  resolveWorkspaceConnectionForApp,
  type WorkspaceConnection,
} from "../workspace-connections/store.js";
import {
  recordProviderCall,
  type ProviderCallCensusKey,
} from "./call-census.js";
import {
  assertTrackedProviderAdmission,
  isProviderCallGateRefusal,
  markProviderCallGateRefusal,
  precheckProviderCall,
  prepareProviderCallGate,
  runProviderCallGateHook,
  type PreparedProviderCallGate,
  type ProviderCallGateRefusal,
} from "./call-gates.js";
import type {
  CustomProviderConfig,
  CustomProviderAuthKind,
} from "./custom-registry.js";
import { customProviderKeyNames } from "./custom-registry.js";
import { noteProviderWriteDispatch } from "./provider-dispatch.js";
import {
  createProviderQuotaIdentity,
  createProviderRequestDedupeKey,
  executeWithProviderQuota,
  type ProviderQuotaIdentity,
  type ProviderQuotaExhaustedDetail,
} from "./quota-governor.js";

export { dbtCloudHosts, type DbtCloudHosts } from "./dbt-cloud.js";
export {
  registerProviderCallGate,
  listProviderCallGates,
  fetchWithProviderCallGate,
  precheckGatedProviderCall,
  ProviderAccountLookupTimeoutError,
  ProviderCallGateAdmissionTimeoutError,
  isProviderCallGateRefusal,
  type ProviderCallAdmission,
  type ProviderCallGateFetchInput,
  type ProviderCallPrecheckReceipt,
  type ProviderCallGate,
  type ProviderCallGateRefusal,
  type ProviderCallGateRequest,
  type ProviderCallGateTarget,
} from "./call-gates.js";
export {
  isChatTurnInteractiveScope,
  isDurableProviderInteractiveScope,
  isProviderInteractiveScope,
  runWithDurableTurnToolScope,
  runWithProviderInteractiveScope,
  type ProviderTurnGrant,
} from "./interactive-scope.js";
export type {
  CustomProviderConfig,
  CustomProviderScope,
  CustomProviderAuthKind,
  UpsertCustomProviderArgs,
} from "./custom-registry.js";
export {
  upsertCustomProvider,
  deleteCustomProvider,
  listCustomProviders,
  getCustomProvider,
  validateCustomBaseUrl,
  assertCanMutateCustomProviderScope,
  CustomProviderAuthError,
  customProviderKeyNames,
} from "./custom-registry.js";
import { setBodyValueAtPath } from "./request-body.js";

export const PROVIDER_API_IDS = [
  "amplitude",
  "apollo",
  "bigquery",
  "clay",
  "commonroom",
  "dataforseo",
  "dbt",
  "ga4",
  "gcloud",
  "github",
  "figma",
  "fullstory",
  "gmail",
  "gong",
  "google_calendar",
  "google_drive",
  "google_sheets",
  "google_slides",
  "granola",
  "grafana",
  "hubspot",
  "salesforce",
  "jira",
  "mixpanel",
  "notion",
  "posthog",
  "prometheus",
  "pylon",
  "sentry",
  "sigma",
  "slack",
  "stripe",
  "twitter",
  "zoom",
] as const;

export type ProviderApiId = (typeof PROVIDER_API_IDS)[number];

export type ProviderApiMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "PROPFIND"
  | "REPORT";

export interface FetchAllPagesConfig {
  cursorPath: string;
  cursorParam?: string;
  cursorBodyPath?: string;
  itemsPath?: string;
  maxPages?: number;
}

export interface ProviderApiRequestArgs {
  provider: ProviderApiId | string;
  method?: ProviderApiMethod;
  path: string;
  query?: unknown;
  headers?: Record<string, unknown>;
  body?: unknown;
  auth?: "default" | "none";
  timeoutMs?: number;
  signal?: AbortSignal;
  maxBytes?: number;
  connectionId?: string | null;
  accountId?: string | null;
  saveToFile?: string;
  fetchAllPages?: FetchAllPagesConfig;
}

export interface GitHubRepositoryRef {
  owner: string;
  repo: string;
}

export interface GitHubRepositoryFileEntry {
  name: string;
  path: string;
  type: "file" | "dir" | "symlink" | "submodule" | "unknown";
  sha: string | null;
  size: number | null;
  url: string | null;
  htmlUrl: string | null;
  downloadUrl: string | null;
}

export interface GitHubRepositoryFileListArgs extends GitHubRepositoryRef {
  path?: string;
  ref?: string;
  recursive?: boolean;
  includeDirectories?: boolean;
  maxFiles?: number;
  connectionId?: string | null;
  timeoutMs?: number;
  maxBytes?: number;
}

export interface GitHubRepositoryFileSearchArgs extends GitHubRepositoryRef {
  query?: string;
  path?: string;
  filename?: string;
  extension?: string;
  language?: string;
  ref?: string;
  perPage?: number;
  page?: number;
  maxFiles?: number;
  includeTextMatches?: boolean;
  connectionId?: string | null;
  timeoutMs?: number;
  maxBytes?: number;
}

export interface GitHubRepositoryFileReadArgs extends GitHubRepositoryRef {
  path: string;
  ref?: string;
  connectionId?: string | null;
  timeoutMs?: number;
  maxBytes?: number;
}

export interface GitHubRepositoryFileWriteArgs extends GitHubRepositoryRef {
  path: string;
  content: string;
  message: string;
  branch?: string;
  sha?: string;
  overwriteExisting?: boolean;
  committer?: GitHubRepositoryCommitIdentity;
  author?: GitHubRepositoryCommitIdentity;
  connectionId?: string | null;
  timeoutMs?: number;
  maxBytes?: number;
}

export interface GitHubRepositoryFileDeleteArgs extends GitHubRepositoryRef {
  path: string;
  message: string;
  branch?: string;
  sha?: string;
  committer?: GitHubRepositoryCommitIdentity;
  author?: GitHubRepositoryCommitIdentity;
  connectionId?: string | null;
  timeoutMs?: number;
  maxBytes?: number;
}

export interface GitHubRepositoryCommitIdentity {
  name: string;
  email: string;
  date?: string;
}

export interface GitHubRepositoryFileListResult {
  repository: GitHubRepositoryRef;
  ref: string | null;
  path: string;
  recursive: boolean;
  entries: GitHubRepositoryFileEntry[];
  totalCount: number;
  truncated: boolean;
  providerTruncated: boolean;
  response: Pick<ProviderApiHttpResponse, "status" | "statusText" | "ok">;
}

export interface GitHubRepositoryFileSearchResult {
  repository: GitHubRepositoryRef;
  mode: "code-search" | "tree-filter";
  query: string | null;
  ref: string | null;
  items: GitHubRepositoryFileEntry[];
  totalCount: number;
  truncated: boolean;
  incompleteResults: boolean;
  response: Pick<ProviderApiHttpResponse, "status" | "statusText" | "ok">;
}

export interface GitHubRepositoryFileReadResult {
  repository: GitHubRepositoryRef;
  path: string;
  ref: string | null;
  name: string;
  type: string;
  sha: string;
  size: number;
  encoding: string | null;
  content: string | null;
  contentBase64: string | null;
  url: string | null;
  htmlUrl: string | null;
  downloadUrl: string | null;
  response: Pick<ProviderApiHttpResponse, "status" | "statusText" | "ok">;
}

export interface GitHubRepositoryFileWriteResult {
  repository: GitHubRepositoryRef;
  path: string;
  branch: string | null;
  content: {
    name: string | null;
    path: string | null;
    sha: string | null;
    url: string | null;
    htmlUrl: string | null;
  };
  commit: {
    sha: string | null;
    url: string | null;
    htmlUrl: string | null;
    message: string | null;
  };
  response: Pick<ProviderApiHttpResponse, "status" | "statusText" | "ok">;
}

export interface GitHubRepositoryFileDeleteResult {
  repository: GitHubRepositoryRef;
  path: string;
  branch: string | null;
  commit: {
    sha: string | null;
    url: string | null;
    htmlUrl: string | null;
    message: string | null;
  };
  response: Pick<ProviderApiHttpResponse, "status" | "statusText" | "ok">;
}

export interface ProviderApiDocsOptions {
  provider: ProviderApiId | string;
  url?: string;
  maxBytes?: number;
  maxChars?: number;
  responseMode?: WebResponseMode;
  extract?: WebExtractMode;
  includeLinks?: boolean;
  search?: WebContentSearchOptions;
}

export type ProviderApiAuthKind =
  | { type: "none" }
  | {
      type: "bearer";
      keys: readonly string[];
      workspaceProvider?: string;
    }
  | {
      type: "basic";
      usernameKey: string;
      passwordKey: string;
      workspaceProvider?: string;
    }
  | {
      type: "basic-raw";
      key: string;
      workspaceProvider?: string;
    }
  | {
      type: "api-key-header";
      key: string;
      header: string;
      workspaceProvider?: string;
    }
  | {
      type: "google-service-account";
      scopes: readonly string[];
      oauthProvider?: string;
      workspaceProvider?: string;
    }
  | {
      type: "oauth-bearer";
      oauthProvider: string;
      tokenLabel: string;
      workspaceProvider?: string;
    }
  | {
      type: "oauth-client-credentials";
      clientIdKey: string;
      clientSecretKey: string;
      tokenPath: string;
      workspaceProvider: string;
    }
  | {
      type: "oauth-bearer-or-client-credentials";
      oauthProvider: string;
      tokenLabel: string;
      clientIdKey: string;
      clientSecretKey: string;
      tokenPath: string;
      workspaceProvider: string;
    }
  | {
      type: "oauth-bearer-or-api-key-header";
      oauthProvider: string;
      tokenLabel: string;
      key: string;
      fallbackKeys?: readonly string[];
      header: string;
      workspaceProvider: string;
    }
  | {
      type: "oauth-bearer-or-bearer-key";
      oauthProvider: string;
      tokenLabel: string;
      key: string;
      fallbackKeys?: readonly string[];
      workspaceProvider: string;
    }
  | {
      type: "oauth-bearer-or-basic";
      oauthProvider: string;
      tokenLabel: string;
      usernameKey: string;
      passwordKey: string;
      workspaceProvider: string;
    }
  | {
      type: "prometheus";
    };

export interface ProviderApiConfig {
  id: ProviderApiId;
  label: string;
  /** Absent when every request takes its URL from the connection. */
  defaultBaseUrl?: string;
  requiresConnectionId?: boolean;
  requiresWorkspaceConnection?: boolean;
  baseUrlCredentialKey?: string;
  baseUrlConnectionConfigKey?: string;
  baseUrlMustMatchAllowedHost?: boolean;
  auth: ProviderApiAuthKind;
  credentialKeys: readonly string[];
  docsUrls: readonly string[];
  specUrls?: readonly string[];
  allowedHostSuffixes?: readonly string[];
  requireHttps?: boolean;
  defaultHeaders?: Record<string, string>;
  placeholders?: readonly ProviderApiPlaceholder[];
  examples?: readonly ProviderApiExample[];
  notes?: readonly string[];
  accessErrorGuidance?: string;
  corpusRecipes?: readonly ProviderApiCorpusRecipe[];
  templateUses?: readonly WorkspaceConnectionTemplateUse[];
  bodyOkField?: string;
}

export interface ProviderApiPlaceholder {
  name: string;
  credentialKey: string;
  label: string;
}

export interface ProviderApiExample {
  label: string;
  method: ProviderApiMethod;
  path: string;
  query?: unknown;
  body?: unknown;
}

export interface ProviderApiCorpusRecipe {
  label: string;
  useWhen: string;
  workflow: readonly string[];
  request: {
    method: ProviderApiMethod;
    path: string;
    body?: unknown;
    query?: unknown;
  };
  pagination?: {
    itemsPath?: string;
    nextCursorPath?: string;
    cursorParam?: string;
    cursorBodyPath?: string;
    pageParam?: string;
    offsetParam?: string;
    pageSize?: number;
    maxPages?: number;
  };
  batch?: {
    inputValuePath?: string;
    itemBodyPath?: string;
    itemQueryParam?: string;
    responseItemsPath?: string;
    batchSize?: number;
  };
  search?: {
    textPaths?: readonly string[];
    idPaths?: readonly string[];
    metadataPaths?: readonly string[];
  };
}

export interface ProviderApiResolvedCredential {
  key: string;
  value: string;
  source: string;
  provider: string;
  connectionId?: string;
  connectionLabel?: string;
  accountId?: string;
  accountLabel?: string | null;
  scope?: string;
  scopeId?: string;
}

export interface ProviderApiCredentialLookupOptions {
  appId: string;
  provider: string;
  key: string;
  ctx: CredentialContext;
  workspaceProvider?: string;
  connectionId?: string | null;
  localCredentialSource: string;
}

export type ProviderApiCredentialResolver = (
  options: ProviderApiCredentialLookupOptions,
) => Promise<ProviderApiResolvedCredential | null>;

export interface ProviderApiRuntimeOptions {
  appId: string;
  maxResponseBytes?: number;
  /** Do not replay unsafe requests after their first dispatch attempt. */
  unsafeRequestPolicy?: "single-attempt";
  providerIds?: readonly (ProviderApiId | string)[];
  providerOverrides?: readonly ProviderApiConfig[];
  localCredentialSource?: string;
  getCredentialContext?: () => CredentialContext | null;
  resolveCredential?: ProviderApiCredentialResolver;
  oauthProviderOverrides?: Record<string, string>;
  getCustomProviders?: () => Promise<CustomProviderConfig[]>;
}

export interface ProviderApiRuntime {
  providerIds: readonly ProviderApiId[];
  readonly requestCapabilities?: Readonly<{
    singleAttemptUnsafeRequests: boolean;
  }>;
  listCatalog(
    provider?: ProviderApiId | string,
  ): ReturnType<typeof listProviderApiCatalog> | Promise<unknown[]>;
  fetchDocs(options: ProviderApiDocsOptions): Promise<unknown>;
  executeRequest(args: ProviderApiRequestArgs): Promise<unknown>;
  resolveOAuthAccessToken(args: {
    provider: ProviderApiId;
    connectionId?: string | null;
    accountId?: string | null;
  }): Promise<ProviderApiOAuthAccessToken>;
  listGitHubRepositoryFiles(
    args: GitHubRepositoryFileListArgs,
  ): Promise<GitHubRepositoryFileListResult>;
  searchGitHubRepositoryFiles(
    args: GitHubRepositoryFileSearchArgs,
  ): Promise<GitHubRepositoryFileSearchResult>;
  readGitHubRepositoryFile(
    args: GitHubRepositoryFileReadArgs,
  ): Promise<GitHubRepositoryFileReadResult>;
  writeGitHubRepositoryFile(
    args: GitHubRepositoryFileWriteArgs,
  ): Promise<GitHubRepositoryFileWriteResult>;
  deleteGitHubRepositoryFile(
    args: GitHubRepositoryFileDeleteArgs,
  ): Promise<GitHubRepositoryFileDeleteResult>;
}

export interface ProviderApiOAuthAccessToken {
  accessToken: string;
  accountId: string | null;
  accountLabel: string | null;
  connectionId: string | null;
  connectionLabel: string | null;
}

interface ResolvedAuth {
  headers: Record<string, string>;
  credentialSources: Array<Omit<ProviderApiResolvedCredential, "value">>;
  secretValues: string[];
}

interface ResolvedProviderEndpoint {
  url: string;
  owner?: CredentialEndpointOwner;
  credentialMode?: "oauth";
}

interface ProviderApiHttpResponse {
  status: number;
  statusText: string;
  ok: boolean;
  elapsedMs: number;
  headers: Record<string, string>;
  contentType: string | null;
  size: number;
  /** `size` counts only what was read before the cap; the body was longer. */
  sizeIsLowerBound?: true;
  /** The body was not read, so `size`, `text`, and `json` say nothing about it. */
  bodyDiscarded?: true;
  truncated: boolean;
  text?: string;
  json?: unknown;
  quota?: {
    exhausted: boolean;
    providerId: string;
    retryAfterMs: number;
    retryAt: string;
    reason: string;
  };
}

interface ProviderApiFetchQuotaOptions {
  identity: ProviderQuotaIdentity;
  method: ProviderApiMethod;
  target: string;
  requestKey?: string;
}

interface OAuthTokens {
  access_token?: string;
  accessToken?: string;
  refresh_token?: string;
  refreshToken?: string;
  expiry_date?: number;
  expiresAt?: number;
  expires_in?: number;
  token_type?: string;
  scope?: string;
  personalProviderOAuth?: boolean;
  sigma_api_base_url?: string;
  sigma_token_url?: string;
  sigma_client_id?: string;
  sigma_client_secret?: string;
  sigma_token_endpoint_auth_method?:
    | "none"
    | "client_secret_basic"
    | "client_secret_post";
}

const PERMANENT_GOOGLE_OAUTH_REFRESH_ERRORS = new Set([
  "invalid_grant",
  "unauthorized_client",
  "invalid_client",
]);
const GOOGLE_SHEETS_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const GOOGLE_SHEETS_LEGACY_ALLOWED_SCOPES = new Set([
  GOOGLE_SHEETS_DRIVE_SCOPE,
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
]);

function hasIsolatedGoogleSheetsScopes(scopes: ReadonlySet<string>): boolean {
  return (
    scopes.has(GOOGLE_SHEETS_DRIVE_SCOPE) &&
    [...scopes].every((scope) => GOOGLE_SHEETS_LEGACY_ALLOWED_SCOPES.has(scope))
  );
}

const DEFAULT_TIMEOUT_MS = 30_000;
/** How long a call gate may hold a request for admission before refusing it. */
const PROVIDER_CALL_ADMISSION_WAIT_MS = 2_000;
const MAX_TIMEOUT_MS = 120_000;
const DEFAULT_MAX_BYTES = 1024 * 1024;
const MAX_MAX_BYTES = 4 * 1024 * 1024;
const MAX_RUNTIME_RESPONSE_BYTES = 36 * 1024 * 1024;
const SAVE_TO_FILE_MAX_BYTES = 20 * 1024 * 1024;
const FETCH_ALL_PAGES_MAX = 50;
const HEADER_NAME_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
// The method-override headers are blocked because approval gates decide on the
// request's `method`: a GET carrying one could be tunneled to a write.
const BLOCKED_OUTBOUND_HEADERS = new Set([
  "connection",
  "content-length",
  "cookie",
  "forwarded",
  "host",
  "keep-alive",
  "origin",
  "proxy-authenticate",
  "proxy-authorization",
  "referer",
  "set-cookie",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-http-method",
  "x-http-method-override",
  "x-method-override",
]);

const PROVIDER_CONFIGS: Record<ProviderApiId, ProviderApiConfig> = {
  amplitude: {
    id: "amplitude",
    label: "Amplitude",
    defaultBaseUrl: "https://amplitude.com/api/2",
    auth: {
      type: "basic",
      usernameKey: "AMPLITUDE_API_KEY",
      passwordKey: "AMPLITUDE_SECRET_KEY",
    },
    credentialKeys: ["AMPLITUDE_API_KEY", "AMPLITUDE_SECRET_KEY"],
    docsUrls: ["https://amplitude.com/docs/apis"],
    allowedHostSuffixes: ["amplitude.com"],
    templateUses: ["analytics"],
    examples: [
      {
        label: "Export events",
        method: "GET",
        path: "/export?start=20260601T00&end=20260602T00",
      },
    ],
  },
  sigma: {
    id: "sigma",
    label: "Sigma REST API",
    defaultBaseUrl: "https://aws-api.sigmacomputing.com",
    baseUrlCredentialKey: "SIGMA_BASE_URL",
    baseUrlMustMatchAllowedHost: true,
    requiresConnectionId: true,
    requireHttps: true,
    auth: {
      type: "oauth-bearer-or-client-credentials",
      oauthProvider: "sigma",
      tokenLabel: "Sigma OAuth token",
      clientIdKey: "SIGMA_CLIENT_ID",
      clientSecretKey: "SIGMA_CLIENT_SECRET",
      tokenPath: "/v2/auth/token",
      workspaceProvider: "sigma",
    },
    credentialKeys: [
      "SIGMA_CLIENT_ID",
      "SIGMA_CLIENT_SECRET",
      "SIGMA_BASE_URL",
    ],
    docsUrls: [
      "https://help.sigmacomputing.com/reference/get-started-sigma-api",
      "https://help.sigmacomputing.com/reference/post-token",
      "https://help.sigmacomputing.com/reference/list-workbooks",
      "https://help.sigmacomputing.com/reference/list-workbook-elements",
      "https://help.sigmacomputing.com/reference/list-workbook-queries",
    ],
    specUrls: [
      "https://help.sigmacomputing.com/openapi/openapi/sigma-rest-api.json",
    ],
    allowedHostSuffixes: ["sigmacomputing.com"],
    templateUses: ["analytics"],
    examples: [
      { label: "List workbooks", method: "GET", path: "/v2/workbooks" },
      {
        label: "List workbook elements",
        method: "GET",
        path: "/v2/workbooks/{workbookId}/elements",
      },
      {
        label: "List workbook queries",
        method: "GET",
        path: "/v2/workbooks/{workbookId}/queries",
      },
    ],
    notes: [
      "Uses a personal Sigma OAuth connection when selected, or the existing OAuth client-credentials exchange for directly configured connections. Sigma is optional; use it for reviewed examples, and use dbt as the canonical schema and grain source.",
    ],
  },
  apollo: {
    id: "apollo",
    label: "Apollo",
    defaultBaseUrl: "https://api.apollo.io",
    auth: {
      type: "api-key-header",
      key: "APOLLO_API_KEY",
      header: "x-api-key",
    },
    credentialKeys: ["APOLLO_API_KEY"],
    docsUrls: ["https://docs.apollo.io/reference/api-reference"],
    templateUses: ["analytics", "calendar"],
    examples: [
      {
        label: "Search people",
        method: "POST",
        path: "/api/v1/mixed_people/search",
        body: { q_keywords: "vp marketing", page: 1, per_page: 10 },
      },
    ],
  },
  bigquery: {
    id: "bigquery",
    label: "BigQuery REST API",
    defaultBaseUrl: "https://bigquery.googleapis.com/bigquery/v2",
    auth: {
      type: "google-service-account",
      scopes: [
        "https://www.googleapis.com/auth/cloud-platform",
        "https://www.googleapis.com/auth/bigquery",
      ],
      oauthProvider: "google",
      workspaceProvider: "bigquery",
    },
    credentialKeys: [
      "BIGQUERY_PROJECT_ID",
      "GOOGLE_APPLICATION_CREDENTIALS_JSON",
    ],
    docsUrls: ["https://cloud.google.com/bigquery/docs/reference/rest"],
    specUrls: ["https://bigquery.googleapis.com/$discovery/rest?version=v2"],
    allowedHostSuffixes: ["googleapis.com"],
    templateUses: ["analytics"],
    placeholders: [
      {
        name: "projectId",
        credentialKey: "BIGQUERY_PROJECT_ID",
        label: "Configured BigQuery project ID",
      },
    ],
    examples: [
      {
        label: "List datasets",
        method: "GET",
        path: "/projects/{projectId}/datasets",
      },
      {
        label: "Run query",
        method: "POST",
        path: "/projects/{projectId}/queries",
        body: { query: "SELECT 1", useLegacySql: false },
      },
    ],
  },
  clay: {
    id: "clay",
    label: "Clay Public API",
    defaultBaseUrl: "https://api.clay.com/public/v0",
    auth: {
      type: "api-key-header",
      key: "CLAY_PUBLIC_API_KEY",
      header: "clay-api-key",
    },
    credentialKeys: ["CLAY_PUBLIC_API_KEY"],
    docsUrls: [
      "https://developers.clay.com/llms.txt",
      "https://developers.clay.com/public-api/authentication",
      "https://developers.clay.com/concepts/execution-model.md",
    ],
    specUrls: ["https://developers.clay.com/openapi.json"],
    templateUses: ["analytics"],
    examples: [
      {
        label: "Get authenticated user and workspace",
        method: "GET",
        path: "/me",
      },
      {
        label: "List people search filter fields",
        method: "GET",
        path: "/search/filters-mode/fields",
        query: { source_type: "people" },
      },
      {
        label: "Create a people search",
        method: "POST",
        path: "/search/filters-mode",
        body: {
          source_type: "people",
          filters: {
            job_title_keywords: ["software engineer"],
            location_cities_include: ["New York"],
          },
        },
      },
    ],
    notes: [
      "Clay is a GTM provider API capability, not a messaging channel.",
      "The Public API key is tied to a Clay user and workspace. It is separate from the optional local clay CLI/MCP session created by clay login; hosted Agent-Native access does not require that plugin session.",
      "Search results use a stateful forward-only iterator: repeat POST /search/filters-mode/{search_id}/run while has_more is true.",
      "The Tables API is query-only, requires an Enterprise plan, and needs a known table id; the Public API does not list, create, or update tables.",
      "Routine runs are asynchronous. Start a run, then poll the documented results endpoint or use a verified completion webhook.",
    ],
  },
  commonroom: {
    id: "commonroom",
    label: "Common Room",
    defaultBaseUrl: "https://api.commonroom.io/community/v1",
    auth: {
      type: "bearer",
      keys: ["COMMONROOM_API_TOKEN"],
    },
    credentialKeys: ["COMMONROOM_API_TOKEN"],
    docsUrls: ["https://developer.commonroom.io/reference/overview"],
    templateUses: ["analytics"],
    examples: [{ label: "List members", method: "GET", path: "/members" }],
  },
  dataforseo: {
    id: "dataforseo",
    label: "DataForSEO",
    defaultBaseUrl: "https://api.dataforseo.com/v3",
    auth: {
      type: "basic",
      usernameKey: "DATAFORSEO_LOGIN",
      passwordKey: "DATAFORSEO_PASSWORD",
    },
    credentialKeys: ["DATAFORSEO_LOGIN", "DATAFORSEO_PASSWORD"],
    docsUrls: ["https://docs.dataforseo.com/v3/"],
    templateUses: ["analytics"],
    examples: [
      {
        label: "SERP task post",
        method: "POST",
        path: "/serp/google/organic/task_post",
        body: [
          { keyword: "builder.io", location_code: 2840, language_code: "en" },
        ],
      },
    ],
  },
  dbt: {
    id: "dbt",
    label: "dbt Semantic Layer",
    baseUrlConnectionConfigKey: "semanticLayerBaseUrl",
    baseUrlMustMatchAllowedHost: true,
    requiresConnectionId: true,
    requireHttps: true,
    auth: {
      type: "bearer",
      keys: ["DBT_SEMANTIC_LAYER_TOKEN"],
      workspaceProvider: "dbt",
    },
    credentialKeys: ["DBT_SEMANTIC_LAYER_TOKEN"],
    docsUrls: ["https://docs.getdbt.com/docs/dbt-apis/sl-graphql"],
    allowedHostSuffixes: ["dbt.com", "getdbt.com"],
    templateUses: ["analytics"],
    examples: [
      {
        label: "List metric metadata",
        method: "POST",
        path: "/api/graphql",
        body: {
          query:
            "query Metrics($environmentId: BigInt!, $search: String) { metricsPaginated(environmentId: $environmentId, search: $search, pageNum: 1, pageSize: 20) { items { name description type dimensions { name description type } queryableGranularities } totalItems totalPages } }",
        },
      },
    ],
    notes: [
      "Use the Semantic Layer only for owner-defined dbt metrics. Sigma and Amplitude are examples and cross-checks, not metric definitions.",
    ],
  },
  ga4: {
    id: "ga4",
    label: "Google Analytics Data API",
    defaultBaseUrl: "https://analyticsdata.googleapis.com/v1beta",
    auth: {
      type: "google-service-account",
      scopes: ["https://www.googleapis.com/auth/analytics.readonly"],
    },
    credentialKeys: ["GOOGLE_APPLICATION_CREDENTIALS_JSON", "GA4_PROPERTY_ID"],
    docsUrls: [
      "https://developers.google.com/analytics/devguides/reporting/data/v1/rest",
    ],
    specUrls: [
      "https://analyticsdata.googleapis.com/$discovery/rest?version=v1beta",
    ],
    allowedHostSuffixes: ["googleapis.com"],
    templateUses: ["analytics"],
    placeholders: [
      {
        name: "propertyId",
        credentialKey: "GA4_PROPERTY_ID",
        label: "Configured GA4 property ID",
      },
    ],
    examples: [
      {
        label: "Run report",
        method: "POST",
        path: "/properties/{propertyId}:runReport",
        body: {
          dateRanges: [{ startDate: "30daysAgo", endDate: "today" }],
          metrics: [{ name: "activeUsers" }],
        },
      },
    ],
  },
  gcloud: {
    id: "gcloud",
    label: "Google Cloud APIs",
    defaultBaseUrl: "https://cloudresourcemanager.googleapis.com",
    auth: {
      type: "google-service-account",
      scopes: [
        "https://www.googleapis.com/auth/cloud-platform",
        "https://www.googleapis.com/auth/monitoring.read",
        "https://www.googleapis.com/auth/logging.read",
        "https://www.googleapis.com/auth/bigquery",
      ],
    },
    credentialKeys: [
      "GOOGLE_APPLICATION_CREDENTIALS_JSON",
      "BIGQUERY_PROJECT_ID",
    ],
    docsUrls: ["https://cloud.google.com/apis/docs/overview"],
    specUrls: ["https://www.googleapis.com/discovery/v1/apis"],
    allowedHostSuffixes: ["googleapis.com"],
    templateUses: ["analytics"],
    placeholders: [
      {
        name: "projectId",
        credentialKey: "BIGQUERY_PROJECT_ID",
        label: "Configured Google Cloud project ID",
      },
    ],
    examples: [
      {
        label: "Get project",
        method: "GET",
        path: "https://cloudresourcemanager.googleapis.com/v1/projects/{projectId}",
      },
    ],
  },
  github: {
    id: "github",
    label: "GitHub REST API",
    defaultBaseUrl: "https://api.github.com",
    auth: {
      type: "oauth-bearer-or-bearer-key",
      oauthProvider: "github",
      tokenLabel: "GitHub OAuth token",
      key: "GITHUB_TOKEN",
      workspaceProvider: "github",
    },
    credentialKeys: ["GITHUB_TOKEN"],
    docsUrls: ["https://docs.github.com/rest"],
    specUrls: [
      "https://raw.githubusercontent.com/github/rest-api-description/main/descriptions/api.github.com/api.github.com.json",
    ],
    defaultHeaders: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    templateUses: ["analytics", "brain", "design", "dispatch"],
    examples: [
      { label: "Authenticated user", method: "GET", path: "/user" },
      { label: "Search issues", method: "GET", path: "/search/issues" },
    ],
  },
  figma: {
    id: "figma",
    label: "Figma REST API",
    defaultBaseUrl: "https://api.figma.com/v1",
    auth: {
      type: "oauth-bearer-or-api-key-header",
      oauthProvider: "figma",
      tokenLabel: "Figma OAuth token",
      key: "FIGMA_ACCESS_TOKEN",
      header: "X-Figma-Token",
      workspaceProvider: "figma",
    },
    credentialKeys: ["FIGMA_ACCESS_TOKEN"],
    docsUrls: [
      "https://developers.figma.com/docs/rest-api/",
      "https://developers.figma.com/docs/rest-api/scopes/",
      "https://developers.figma.com/docs/rest-api/file-endpoints/",
    ],
    allowedHostSuffixes: ["figma.com"],
    templateUses: ["design"],
    examples: [
      {
        label: "Get file document",
        method: "GET",
        path: "/files/{fileKey}",
      },
      {
        label: "Get exact file nodes",
        method: "GET",
        path: "/files/{fileKey}/nodes",
        query: { ids: "1:2" },
      },
      {
        label: "List file components",
        method: "GET",
        path: "/files/{fileKey}/components",
      },
      {
        label: "Render file nodes",
        method: "GET",
        path: "/images/{fileKey}",
        query: { ids: "1:2", format: "svg" },
      },
    ],
    notes: [
      "Personal access tokens should include current_user:read for validation and file_content:read for file/node imports. Add library_content:read for file libraries, team_library_content:read for team libraries, or library_assets:read for individual published assets only when needed.",
      "Enterprise Variables endpoints require file_variables:read; writes additionally require file_variables:write, a Full seat, and edit access.",
      "The REST API cannot create arbitrary canvas frames or layers. Use Figma's official OAuth MCP write tools when connected, or export a Design selection as Figma-compatible SVG for visual handoff.",
    ],
  },
  fullstory: {
    id: "fullstory",
    label: "FullStory Server API",
    defaultBaseUrl: "https://api.fullstory.com",
    auth: {
      type: "basic-raw",
      key: "FULLSTORY_API_KEY",
    },
    credentialKeys: ["FULLSTORY_API_KEY"],
    docsUrls: [
      "https://developer.fullstory.com/server/authentication/",
      "https://developer.fullstory.com/server/sessions/introduction/",
      "https://developer.fullstory.com/server/sessions/get-session-events/",
    ],
    allowedHostSuffixes: ["fullstory.com"],
    templateUses: ["analytics"],
    examples: [
      {
        label: "List sessions for a user",
        method: "GET",
        path: "/sessions/v2",
        query: { email: "<user-email>", limit: 20 },
      },
      {
        label: "Get session events",
        method: "GET",
        path: "/v2/sessions/{sessionId}/events",
      },
    ],
    notes: [
      "FullStory Server API uses Basic <API_KEY> authentication. Architect access is required for user-data reads and exports.",
      "Use the connected FullStory MCP for natural-language metrics, session replay, screenshots, and accessibility trees; this API fallback is for structured reads and event payloads.",
    ],
  },
  gmail: {
    id: "gmail",
    label: "Gmail API",
    defaultBaseUrl: "https://gmail.googleapis.com/gmail/v1",
    auth: {
      type: "oauth-bearer",
      oauthProvider: "google",
      tokenLabel: "Google OAuth token",
      workspaceProvider: "gmail",
    },
    credentialKeys: ["GOOGLE_OAUTH_ACCOUNT"],
    docsUrls: ["https://developers.google.com/gmail/api/reference/rest"],
    specUrls: ["https://gmail.googleapis.com/$discovery/rest?version=v1"],
    allowedHostSuffixes: ["googleapis.com"],
    templateUses: ["brain", "mail", "dispatch"],
    examples: [
      {
        label: "List messages",
        method: "GET",
        path: "/users/me/messages",
      },
      {
        label: "Search messages",
        method: "GET",
        path: "/users/me/messages",
        body: undefined,
      },
    ],
    notes: [
      "Uses the current user's stored Google OAuth account. Pass accountId when the user has multiple Google accounts connected.",
    ],
  },
  gong: {
    id: "gong",
    label: "Gong",
    defaultBaseUrl: "https://api.gong.io/v2",
    baseUrlCredentialKey: "GONG_API_BASE",
    baseUrlMustMatchAllowedHost: true,
    requireHttps: true,
    allowedHostSuffixes: ["api.gong.io"],
    auth: {
      type: "basic",
      usernameKey: "GONG_ACCESS_KEY",
      passwordKey: "GONG_ACCESS_SECRET",
    },
    credentialKeys: ["GONG_ACCESS_KEY", "GONG_ACCESS_SECRET"],
    docsUrls: ["https://gong.app.gong.io/settings/api/documentation"],
    templateUses: ["analytics", "brain", "calendar"],
    examples: [
      { label: "List calls", method: "GET", path: "/calls" },
      {
        label: "Call transcript",
        method: "POST",
        path: "/calls/transcript",
        body: { filter: { callIds: ["<call-id>"] } },
      },
      {
        label: "Calls with CRM context and summaries",
        method: "POST",
        path: "/calls/extensive",
        body: {
          filter: {
            fromDateTime: "<start-iso-date-time>",
            toDateTime: "<end-iso-date-time>",
          },
          contentSelector: {
            context: "Extended",
            contextTiming: ["TimeOfCall"],
            exposedFields: {
              parties: true,
              content: { brief: true, keyPoints: true },
            },
          },
        },
      },
    ],
    notes: [
      "Brain uses provider-api-request with the organization's GONG_ACCESS_KEY and GONG_ACCESS_SECRET for on-demand Gong queries; Gong calls are not indexed Brain Sources, and the caller does not need a personal Gong seat or Gong MCP connection. Other apps may use connected Gong MCP account/deal tools for native Gong search; Analytics may use call-agent for CRM or warehouse joins.",
      "The Gong REST API has no account, company, customer/prospect, or topic filter. For account-call reports, scan only an explicit bounded date/workspace cohort, match calls by returned CRM context, and report scanned and matched counts. Mark results partial when response or page limits leave records unread.",
      "For complete /calls/extensive cohorts, use provider-api-request with stageAs and pagination { nextCursorPath: 'records.cursor', cursorBodyPath: 'cursor', maxPages: 200 }, or run-code's providerFetchAll with the same cursor paths. Gong returns the next cursor at records.cursor and expects it in the next POST JSON body at cursor. Report staging's truncated flag or fetchAll's hasMore/stoppedReason and lastCursor; provider response-size truncation is an incomplete result.",
      "The public Gong REST API does not expose an arbitrary transcript-text filter. Use configured keyword tracker results from /calls/extensive when they cover the requested term; otherwise use the bounded call-id transcript recipe below. Non-Brain apps may use connected Gong MCP search for open-ended questions.",
    ],
    corpusRecipes: [
      {
        label: "Find Gong calls for an account with CRM context",
        useWhen:
          "Use for weekly account-call reports or customer/prospect call counts for a bounded date range.",
        workflow: [
          "In Brain, use run-code with providerFetchAll to call the Gong REST endpoint; it uses the organization's Gong credentials through provider-api-request and does not require the caller's personal Gong seat or Gong MCP connection.",
          "Set both fromDateTime and toDateTime to the requested ISO-8601 range (start inclusive, end exclusive). Gong has no server-side account filter, so this returns the full date/workspace cohort.",
          "Request Extended CRM context at TimeOfCall plus parties, brief, and keyPoints. Set pagination { itemsPath: 'calls', nextCursorPath: 'records.cursor', cursorBodyPath: 'cursor', maxPages: 200 } and continue until the cursor is empty; flatten and reduce the nested CRM fields inside run-code.",
          "Associate each call with its Account or Opportunity using calls[].context[].objects[] CRM IDs and fields; for a named account, prefer its CRM object ID and otherwise match exact name or website. Treat missing or ambiguous links separately; do not match only on call title or participant names.",
          "Classify customer versus prospect only when the returned CRM context contains an organization-defined lifecycle/customer-status field at TimeOfCall or an opportunity stage with an explicit stage-to-cohort mapping. Otherwise count the call as unclassified rather than inferring status from Gong content.",
          "Report the date range, calls scanned, CRM-linked calls, customer/prospect/unclassified/ambiguous counts, and pageCount/itemCount. Include hasMore, stoppedReason, and lastCursor for coverage/resume context; if hasMore is true or stoppedReason is not completed, label counts partial. Compare itemCount with records.totalRecords when present, and treat response-size errors as incomplete rather than as zero calls.",
        ],
        request: {
          method: "POST",
          path: "/calls/extensive",
          body: {
            filter: {
              fromDateTime: "<start-iso-date-time>",
              toDateTime: "<end-iso-date-time>",
            },
            contentSelector: {
              context: "Extended",
              contextTiming: ["TimeOfCall"],
              exposedFields: {
                parties: true,
                content: { brief: true, keyPoints: true },
              },
            },
          },
        },
        pagination: {
          itemsPath: "calls",
          nextCursorPath: "records.cursor",
          cursorBodyPath: "cursor",
          maxPages: 200,
        },
      },
      {
        label: "Stage Gong calls with configured keyword tracker hits",
        useWhen:
          "Use when the requested term or phrase already exists as a Gong keyword tracker and the answer can use tracker matches instead of arbitrary transcript-text search.",
        workflow: [
          "Call /calls/extensive with an explicit bounded date range and the narrowest workspace or owner filters available, and contentSelector.exposedFields.content.trackers = true.",
          "Stage the calls pages with provider-api-request stageAs or saveToFile; use the POST-body cursor at records.cursor for complete pagination.",
          "Use query-staged-dataset or a Data Program to flatten content.trackers, filter by tracker id/name/phrase, and aggregate counts or occurrences.",
          "Tracker results are provider-indexed evidence for configured trackers, not an arbitrary transcript search. For an unconfigured term, use the transcript batch recipe below; non-Brain apps may also use connected Gong MCP search.",
        ],
        request: {
          method: "POST",
          path: "/calls/extensive",
          body: {
            filter: {
              fromDateTime: "<start-iso-date-time>",
              toDateTime: "<end-iso-date-time>",
            },
            contentSelector: {
              exposedFields: {
                content: { trackers: true, trackerOccurrences: true },
              },
            },
          },
        },
        pagination: {
          itemsPath: "calls",
          nextCursorPath: "records.cursor",
          cursorBodyPath: "cursor",
          maxPages: 200,
        },
      },
      {
        label: "Batch-search Gong call transcripts from staged call ids",
        useWhen:
          "Use when the user asks to search, count, or prove absence across Gong transcript text for a bounded cohort of call ids.",
        workflow: [
          "Stage or otherwise collect the exact call ids in scope first, and confirm that the source cohort was not truncated.",
          "Use provider-api-request to POST /calls/transcript with body.filter.callIds in batches of at most 20 ids; repeat until every id has been attempted.",
          "Match response callTranscripts by callId and search transcript.sentence text fields.",
          "Report ids requested, calls returned, batches processed, matches, missing ids, and any incomplete source or transcript response.",
        ],
        request: {
          method: "POST",
          path: "/calls/transcript",
          body: { filter: { callIds: [] } },
        },
        batch: {
          inputValuePath: "id",
          itemBodyPath: "filter.callIds",
          responseItemsPath: "callTranscripts",
          batchSize: 20,
        },
        search: {
          textPaths: ["transcript.sentences.text", "transcript"],
          idPaths: ["callId"],
          metadataPaths: ["callId"],
        },
      },
      {
        label: "Stage Gong calls with parties/content",
        useWhen:
          "Use when the user needs a complete Gong call cohort before a transcript/message join or coverage-sensitive search.",
        workflow: [
          "Call provider-api-request with stageAs and pagination.",
          "Use /calls/extensive when party fields or content summaries are needed; use /calls for lightweight metadata.",
          "Do not treat staged call metadata as transcript text.",
        ],
        request: {
          method: "POST",
          path: "/calls/extensive",
          body: {
            filter: {
              fromDateTime: "<start-iso-date-time>",
              toDateTime: "<end-iso-date-time>",
            },
            contentSelector: {
              context: "Extended",
              contextTiming: ["TimeOfCall"],
              exposedFields: { parties: true },
            },
          },
        },
        pagination: {
          itemsPath: "calls",
          nextCursorPath: "records.cursor",
          cursorBodyPath: "cursor",
          maxPages: 200,
        },
      },
    ],
  },
  google_calendar: {
    id: "google_calendar",
    label: "Google Calendar API",
    defaultBaseUrl: "https://www.googleapis.com/calendar/v3",
    auth: {
      type: "oauth-bearer",
      oauthProvider: "google",
      tokenLabel: "Google OAuth token",
      workspaceProvider: "google_calendar",
    },
    credentialKeys: ["GOOGLE_OAUTH_ACCOUNT"],
    docsUrls: ["https://developers.google.com/calendar/api/v3/reference"],
    specUrls: ["https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest"],
    allowedHostSuffixes: ["googleapis.com"],
    templateUses: ["brain", "calendar", "dispatch", "mail"],
    examples: [
      {
        label: "List calendars",
        method: "GET",
        path: "/users/me/calendarList",
      },
      {
        label: "Search events",
        method: "GET",
        path: "/calendars/primary/events",
      },
    ],
    notes: [
      "Uses the current user's stored Google OAuth account. Pass accountId when the user has multiple Google accounts connected.",
    ],
  },
  google_drive: {
    id: "google_drive",
    label: "Google Drive API",
    defaultBaseUrl: "https://www.googleapis.com/drive/v3",
    auth: {
      type: "oauth-bearer",
      oauthProvider: "google",
      tokenLabel: "Google OAuth token",
      workspaceProvider: "google_drive",
    },
    credentialKeys: ["GOOGLE_OAUTH_ACCOUNT"],
    docsUrls: ["https://developers.google.com/drive/api/reference/rest/v3"],
    specUrls: ["https://www.googleapis.com/discovery/v1/apis/drive/v3/rest"],
    allowedHostSuffixes: ["googleapis.com"],
    templateUses: ["brain", "content", "slides", "dispatch", "analytics"],
    examples: [
      { label: "List files", method: "GET", path: "/files" },
      { label: "Get file metadata", method: "GET", path: "/files/{fileId}" },
    ],
    notes: [
      "Uses the current user's stored Google OAuth account. Pass accountId when the user has multiple Google accounts connected.",
    ],
  },
  google_sheets: {
    id: "google_sheets",
    label: "Google Sheets API",
    defaultBaseUrl: "https://sheets.googleapis.com/v4",
    requiresWorkspaceConnection: true,
    auth: {
      type: "oauth-bearer",
      oauthProvider: "google_sheets",
      tokenLabel: "Google OAuth token",
      workspaceProvider: "google_sheets",
    },
    credentialKeys: ["GOOGLE_OAUTH_ACCOUNT"],
    docsUrls: [
      "https://developers.google.com/workspace/sheets/api/reference/rest",
    ],
    specUrls: ["https://sheets.googleapis.com/$discovery/rest?version=v4"],
    templateUses: ["analytics"],
    examples: [
      { label: "Create a spreadsheet", method: "POST", path: "/spreadsheets" },
      {
        label: "Write spreadsheet values",
        method: "PUT",
        path: "/spreadsheets/{spreadsheetId}/values/{range}",
      },
    ],
    notes: [
      "Uses the current user's Google Sheets connection and the non-sensitive drive.file scope, limited to files created by this app or explicitly selected by the user.",
      "Google Sheets authorization is isolated from scopes previously granted to other Google integrations.",
      "Pass accountId when the user has multiple Google accounts connected.",
    ],
  },
  google_slides: {
    id: "google_slides",
    label: "Google Slides API",
    defaultBaseUrl: "https://slides.googleapis.com/v1",
    auth: {
      type: "oauth-bearer",
      oauthProvider: "google",
      tokenLabel: "Google OAuth token",
      workspaceProvider: "google_drive",
    },
    credentialKeys: ["GOOGLE_OAUTH_ACCOUNT"],
    docsUrls: [
      "https://developers.google.com/workspace/slides/api/reference/rest",
    ],
    specUrls: ["https://slides.googleapis.com/$discovery/rest?version=v1"],
    allowedHostSuffixes: ["googleapis.com"],
    templateUses: ["brain", "content", "slides", "dispatch"],
    examples: [
      {
        label: "Get presentation with slides and speaker notes",
        method: "GET",
        path: "/presentations/{presentationId}",
      },
    ],
    notes: [
      "Creative context imports use the non-sensitive drive.file scope. A user must choose each presentation through Google Picker before the Slides API can read it; unrestricted Drive-wide discovery is intentionally unavailable.",
      "Uses the current user's stored Google OAuth account. Pass accountId when the user has multiple Google accounts connected.",
    ],
  },
  granola: {
    id: "granola",
    label: "Granola Public API",
    defaultBaseUrl: "https://public-api.granola.ai/v1",
    auth: {
      type: "bearer",
      keys: ["GRANOLA_API_KEY"],
      workspaceProvider: "granola",
    },
    credentialKeys: ["GRANOLA_API_KEY"],
    docsUrls: ["https://docs.granola.ai/"],
    templateUses: ["brain", "dispatch"],
    examples: [
      { label: "List notes", method: "GET", path: "/notes" },
      { label: "Get note", method: "GET", path: "/notes/<note-id>" },
    ],
  },
  grafana: {
    id: "grafana",
    label: "Grafana",
    defaultBaseUrl: "https://grafana.example.com",
    baseUrlCredentialKey: "GRAFANA_URL",
    auth: {
      type: "bearer",
      keys: ["GRAFANA_API_TOKEN"],
    },
    credentialKeys: ["GRAFANA_URL", "GRAFANA_API_TOKEN"],
    docsUrls: ["https://grafana.com/docs/grafana/latest/developers/http_api/"],
    templateUses: ["analytics"],
    examples: [
      { label: "List dashboards", method: "GET", path: "/api/search" },
    ],
  },
  hubspot: {
    id: "hubspot",
    label: "HubSpot",
    defaultBaseUrl: "https://api.hubapi.com",
    auth: {
      type: "oauth-bearer-or-bearer-key",
      oauthProvider: "hubspot",
      tokenLabel: "HubSpot OAuth token",
      key: "HUBSPOT_PRIVATE_APP_TOKEN",
      fallbackKeys: ["HUBSPOT_PRIVATE_APP_TOKEN", "HUBSPOT_ACCESS_TOKEN"],
      workspaceProvider: "hubspot",
    },
    credentialKeys: ["HUBSPOT_PRIVATE_APP_TOKEN", "HUBSPOT_ACCESS_TOKEN"],
    docsUrls: ["https://developers.hubspot.com/docs/api/overview"],
    templateUses: ["analytics", "brain", "calendar", "mail", "dispatch"],
    examples: [
      {
        label: "Search deals with any HubSpot CRM filter",
        method: "POST",
        path: "/crm/v3/objects/deals/search",
        body: {
          filterGroups: [
            {
              filters: [
                {
                  propertyName: "products",
                  operator: "CONTAINS_TOKEN",
                  value: "Publish",
                },
              ],
            },
          ],
          properties: ["dealname", "products", "dealstage", "closedate"],
          limit: 100,
        },
      },
      {
        label: "List deal property metadata",
        method: "GET",
        path: "/crm/v3/properties/deals",
      },
    ],
  },
  salesforce: {
    id: "salesforce",
    label: "Salesforce",
    defaultBaseUrl: "https://login.salesforce.com",
    requiresConnectionId: true,
    auth: {
      type: "oauth-bearer",
      oauthProvider: "salesforce",
      tokenLabel: "Salesforce OAuth token",
      workspaceProvider: "salesforce",
    },
    credentialKeys: ["SALESFORCE_OAUTH_ACCOUNT"],
    docsUrls: [
      "https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/",
    ],
    allowedHostSuffixes: [],
    templateUses: ["analytics", "brain", "crm", "dispatch"],
    examples: [
      {
        label: "List recent Accounts",
        method: "GET",
        path: "/services/data/v60.0/sobjects/Account",
      },
      {
        label: "Query Opportunity records with SOQL",
        method: "GET",
        path: "/services/data/v60.0/query",
        query: {
          q: "SELECT Id, Name, StageName, Amount, CloseDate FROM Opportunity LIMIT 100",
        },
      },
    ],
    notes: [
      "Workspace OAuth stores the Salesforce instance URL on the connection. Requests with a connectionId use that instance instead of the login host.",
      "CRM templates own object allow-lists, field projections, and API-version selection.",
    ],
  },
  jira: {
    id: "jira",
    label: "Jira Cloud",
    defaultBaseUrl: "https://example.atlassian.net",
    baseUrlCredentialKey: "JIRA_BASE_URL",
    auth: {
      type: "oauth-bearer-or-basic",
      oauthProvider: "jira",
      tokenLabel: "Jira",
      usernameKey: "JIRA_USER_EMAIL",
      passwordKey: "JIRA_API_TOKEN",
      workspaceProvider: "jira",
    },
    credentialKeys: ["JIRA_BASE_URL", "JIRA_USER_EMAIL", "JIRA_API_TOKEN"],
    docsUrls: [
      "https://developer.atlassian.com/cloud/jira/platform/rest/v3/intro/",
    ],
    specUrls: [
      "https://dac-static.atlassian.com/cloud/jira/platform/swagger-v3.v3.json",
    ],
    templateUses: ["analytics"],
    examples: [
      {
        label: "JQL search",
        method: "GET",
        path: "/rest/api/3/search/jql",
      },
    ],
  },
  mixpanel: {
    id: "mixpanel",
    label: "Mixpanel",
    defaultBaseUrl: "https://mixpanel.com/api/query",
    auth: {
      type: "basic-raw",
      key: "MIXPANEL_SERVICE_ACCOUNT",
    },
    credentialKeys: ["MIXPANEL_PROJECT_ID", "MIXPANEL_SERVICE_ACCOUNT"],
    docsUrls: ["https://developer.mixpanel.com/reference/overview"],
    allowedHostSuffixes: ["mixpanel.com"],
    templateUses: ["analytics"],
    placeholders: [
      {
        name: "projectId",
        credentialKey: "MIXPANEL_PROJECT_ID",
        label: "Configured Mixpanel project ID",
      },
    ],
    examples: [
      {
        label: "Query events",
        method: "GET",
        path: "/events",
      },
    ],
    notes: [
      "Mixpanel uses multiple API hosts. You may pass full URLs for mixpanel.com or data.mixpanel.com endpoints.",
    ],
  },
  notion: {
    id: "notion",
    label: "Notion",
    defaultBaseUrl: "https://api.notion.com/v1",
    auth: {
      type: "oauth-bearer-or-bearer-key",
      oauthProvider: "notion",
      tokenLabel: "Notion OAuth token",
      key: "NOTION_API_KEY",
      workspaceProvider: "notion",
    },
    credentialKeys: ["NOTION_API_KEY"],
    docsUrls: ["https://developers.notion.com/reference/intro"],
    defaultHeaders: { "Notion-Version": "2026-03-11" },
    templateUses: ["analytics", "brain", "content", "dispatch", "slides"],
    examples: [
      { label: "Search", method: "POST", path: "/search", body: {} },
      {
        label: "Read page markdown",
        method: "GET",
        path: "/pages/{page_id}/markdown",
      },
    ],
    notes: [
      "The name GET /users/me returns is the label whoever minted the token typed into Notion, so it often names an unrelated product or team. Call it the Notion-side integration label and never restate it as the workspace, app, or product the user is currently in.",
    ],
    accessErrorGuidance:
      "Notion 401/403/404 on a specific page or database usually means that object was never shared with the integration, not that the id is wrong or the key is invalid. Fix: open the page or database in Notion, then ••• → Connections → add the integration. When naming the integration, describe it as the Notion-side integration label from GET /users/me and note that it may not match this app or workspace.",
    corpusRecipes: [
      {
        label: "Search a Notion data source with complete cursor coverage",
        useWhen:
          "Use for coverage-sensitive searches across one known Notion data source's page properties. This does not search page block bodies.",
        workflow: [
          "Resolve the exact data source id and apply the narrowest provider-side filter and filter_properties projection first.",
          "Start provider-corpus-job with mode=paginated-search and pass next_cursor back as start_cursor in the POST body.",
          "Search only the returned properties and report the 10,000-result API ceiling plus any incomplete request_status.",
          "For page body text, stage page ids and fetch block children through a separate bounded data program; property search is not body search.",
        ],
        request: {
          method: "POST",
          path: "/data_sources/<data-source-id>/query",
          body: { page_size: 100 },
        },
        pagination: {
          itemsPath: "results",
          nextCursorPath: "next_cursor",
          cursorBodyPath: "start_cursor",
          maxPages: 100,
        },
        search: {
          textPaths: ["properties"],
          idPaths: ["id"],
          metadataPaths: ["id", "url", "created_time", "last_edited_time"],
        },
      },
    ],
  },
  posthog: {
    id: "posthog",
    label: "PostHog",
    defaultBaseUrl: "https://app.posthog.com",
    baseUrlCredentialKey: "POSTHOG_HOST",
    auth: {
      type: "bearer",
      keys: ["POSTHOG_API_KEY"],
    },
    credentialKeys: ["POSTHOG_API_KEY", "POSTHOG_PROJECT_ID", "POSTHOG_HOST"],
    docsUrls: ["https://posthog.com/docs/api"],
    templateUses: ["analytics"],
    placeholders: [
      {
        name: "projectId",
        credentialKey: "POSTHOG_PROJECT_ID",
        label: "Configured PostHog project ID",
      },
    ],
    examples: [
      {
        label: "Aggregate events with HogQL",
        method: "POST",
        path: "/api/projects/{projectId}/query/",
        body: {
          query: {
            kind: "HogQLQuery",
            query:
              "SELECT event, count() AS events FROM events WHERE timestamp >= now() - INTERVAL 7 DAY GROUP BY event ORDER BY events DESC LIMIT 100",
          },
        },
      },
    ],
    notes: [
      "Prefer the query endpoint with a bounded HogQL projection or server-side aggregation over paging raw events into the agent context.",
    ],
  },
  prometheus: {
    id: "prometheus",
    label: "Prometheus",
    defaultBaseUrl: "https://prometheus.example.com",
    baseUrlCredentialKey: "PROMETHEUS_URL",
    auth: { type: "prometheus" },
    credentialKeys: [
      "PROMETHEUS_URL",
      "PROMETHEUS_USERNAME",
      "PROMETHEUS_PASSWORD",
      "PROMETHEUS_BEARER_TOKEN",
    ],
    docsUrls: ["https://prometheus.io/docs/prometheus/latest/querying/api/"],
    templateUses: ["analytics"],
    examples: [
      {
        label: "Instant query",
        method: "GET",
        path: "/api/v1/query",
      },
    ],
  },
  pylon: {
    id: "pylon",
    label: "Pylon",
    defaultBaseUrl: "https://api.usepylon.com",
    auth: {
      type: "bearer",
      keys: ["PYLON_API_KEY"],
    },
    credentialKeys: ["PYLON_API_KEY"],
    docsUrls: ["https://docs.usepylon.com/pylon-docs/developer/api-reference"],
    templateUses: ["analytics", "calendar"],
    examples: [{ label: "List issues", method: "GET", path: "/issues" }],
  },
  sentry: {
    id: "sentry",
    label: "Sentry",
    defaultBaseUrl: "https://sentry.io/api/0",
    auth: {
      type: "oauth-bearer-or-bearer-key",
      oauthProvider: "sentry",
      tokenLabel: "Sentry OAuth token",
      key: "SENTRY_AUTH_TOKEN",
      fallbackKeys: ["SENTRY_AUTH_TOKEN", "SENTRY_SERVER_TOKEN"],
      workspaceProvider: "sentry",
    },
    credentialKeys: [
      "SENTRY_AUTH_TOKEN",
      "SENTRY_SERVER_TOKEN",
      "SENTRY_ORG_SLUG",
    ],
    docsUrls: ["https://docs.sentry.io/api/"],
    templateUses: ["analytics"],
    placeholders: [
      {
        name: "orgSlug",
        credentialKey: "SENTRY_ORG_SLUG",
        label: "Configured Sentry organization slug",
      },
    ],
    examples: [
      {
        label: "List issues for org",
        method: "GET",
        path: "/organizations/{orgSlug}/issues/",
      },
    ],
  },
  slack: {
    id: "slack",
    label: "Slack Web API",
    defaultBaseUrl: "https://slack.com/api",
    bodyOkField: "ok",
    auth: {
      type: "oauth-bearer-or-bearer-key",
      oauthProvider: "slack",
      tokenLabel: "Slack OAuth token",
      key: "SLACK_BOT_TOKEN",
      workspaceProvider: "slack",
    },
    credentialKeys: ["SLACK_BOT_TOKEN", "SLACK_BOT_TOKEN_2"],
    docsUrls: ["https://api.slack.com/web"],
    specUrls: [
      "https://api.slack.com/specs/openapi/v2/slack_web_openapi_v2_without_examples.json",
    ],
    templateUses: ["analytics", "brain", "dispatch"],
    examples: [
      { label: "Search messages", method: "GET", path: "/search.messages" },
      { label: "Post message", method: "POST", path: "/chat.postMessage" },
    ],
    notes: [
      "Bot-token reads must not call conversations.join implicitly. A bot can read only conversations it is already a member of with the required history scope.",
      "search.messages requires a compatible user token; do not assume a bot token can use it. Use conversations.history for channel-scoped bot reads.",
    ],
    corpusRecipes: [
      {
        label: "Search complete Slack channel history",
        useWhen:
          "Use for all-message, mention, phrase, or absence-sensitive searches in one known Slack conversation without one agent turn per cursor page.",
        workflow: [
          "Resolve the exact channel id without joining or mutating membership.",
          "Start provider-corpus-job with mode=paginated-search against conversations.history, bounded by oldest/latest when possible.",
          "Pass response_metadata.next_cursor back as cursor and let quota_wait pause/resume rate-limited installations.",
          "Report channel id, time bounds, pages, messages searched, matches, and is_limited or access gaps.",
        ],
        request: {
          method: "GET",
          path: "/conversations.history",
          query: { channel: "<channel-id>" },
        },
        pagination: {
          itemsPath: "messages",
          nextCursorPath: "response_metadata.next_cursor",
          cursorParam: "cursor",
          maxPages: 500,
        },
        search: {
          textPaths: ["text", "blocks", "attachments"],
          idPaths: ["ts", "client_msg_id"],
          metadataPaths: ["ts", "user", "thread_ts", "type", "subtype"],
        },
      },
    ],
  },
  stripe: {
    id: "stripe",
    label: "Stripe",
    defaultBaseUrl: "https://api.stripe.com/v1",
    auth: {
      type: "bearer",
      keys: ["STRIPE_SECRET_KEY"],
    },
    credentialKeys: ["STRIPE_SECRET_KEY"],
    docsUrls: ["https://docs.stripe.com/api"],
    specUrls: [
      "https://raw.githubusercontent.com/stripe/openapi/master/openapi/spec3.json",
    ],
    templateUses: ["analytics"],
    examples: [{ label: "List customers", method: "GET", path: "/customers" }],
  },
  twitter: {
    id: "twitter",
    label: "Twitter/X via TwitterAPI.io",
    defaultBaseUrl: "https://api.twitterapi.io",
    auth: {
      type: "api-key-header",
      key: "TWITTER_BEARER_TOKEN",
      header: "X-API-Key",
    },
    credentialKeys: ["TWITTER_BEARER_TOKEN"],
    docsUrls: ["https://docs.twitterapi.io/"],
    templateUses: ["analytics"],
    examples: [
      {
        label: "Look up a user",
        method: "GET",
        path: "/twitter/user/info",
        query: { userName: "<username>" },
      },
    ],
  },
  zoom: {
    id: "zoom",
    label: "Zoom",
    defaultBaseUrl: "https://api.zoom.us/v2",
    auth: {
      type: "oauth-bearer",
      oauthProvider: "zoom",
      tokenLabel: "Zoom OAuth token",
      workspaceProvider: "zoom",
    },
    credentialKeys: ["ZOOM_CLIENT_ID", "ZOOM_CLIENT_SECRET"],
    docsUrls: ["https://developers.zoom.us/docs/api/"],
    templateUses: ["calendar"],
    examples: [
      {
        label: "Create a meeting",
        method: "POST",
        path: "/users/me/meetings",
        body: { topic: "Meeting", type: 2 },
      },
    ],
  },
};

/** The auth method a stored key serves, from the provider that reads it. */
export function credentialMethodForKey(
  key: string,
): CredentialMethod | undefined {
  const config = mergeProviderApiConfigs([]).find((candidate) =>
    candidate.credentialKeys.includes(key),
  );
  return config ? KEY_METHOD_BY_AUTH_TYPE[config.auth.type] : undefined;
}

export function getProviderApiConfig(
  provider: ProviderApiId | string,
  overrides: readonly ProviderApiConfig[] = [],
): ProviderApiConfig {
  const config = mergeProviderApiConfigs(overrides).find(
    (candidate) => candidate.id === provider,
  );
  if (!config) throw new Error(`Unsupported provider API: ${provider}`);
  return config;
}

export function isValidProviderApiBaseUrl(
  provider: ProviderApiId | string,
  value: string,
  overrides: readonly ProviderApiConfig[] = [],
): boolean {
  return isValidProviderApiBaseUrlForConfig(
    getProviderApiConfig(provider, overrides),
    value,
  );
}

function isValidProviderApiBaseUrlForConfig(
  config: ProviderApiConfig,
  value: string,
): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch (error) {
    if (error instanceof TypeError) return false;
    throw error;
  }

  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    (config.requireHttps && url.protocol !== "https:")
  ) {
    return false;
  }

  if (!config.baseUrlMustMatchAllowedHost) return true;
  return (
    !url.username &&
    !url.password &&
    !url.port &&
    !url.search &&
    !url.hash &&
    // Gong request paths are relative to its versioned API base.
    (config.id !== "gong" || url.pathname.replace(/\/+$/, "") === "/v2") &&
    isAllowedProviderHost(url.hostname, config)
  );
}

export function mergeProviderApiConfigs(
  overrides: readonly ProviderApiConfig[] = [],
): ProviderApiConfig[] {
  for (const override of overrides) {
    if (!isProviderApiId(override.id)) {
      throw new Error(
        `Provider API overrides must replace a built-in id: ${override.id}`,
      );
    }
  }
  return mergeDefinitionsById(Object.values(PROVIDER_CONFIGS), overrides);
}

export function isProviderApiId(provider: string): provider is ProviderApiId {
  return Object.prototype.hasOwnProperty.call(PROVIDER_CONFIGS, provider);
}

export function listProviderApiIdsForTemplateUse(
  templateUse: string,
  overrides: readonly ProviderApiConfig[] = [],
): ProviderApiId[] {
  const configs = new Map(
    mergeProviderApiConfigs(overrides).map((config) => [config.id, config]),
  );
  return PROVIDER_API_IDS.filter((id) =>
    (configs.get(id)?.templateUses ?? []).some((use) => use === templateUse),
  );
}

export function listProviderApiCatalog(
  provider?: ProviderApiId | string,
  options: {
    providerIds?: readonly (ProviderApiId | string)[];
    providerOverrides?: readonly ProviderApiConfig[];
  } = {},
) {
  const providerIds = normalizeProviderIds(options.providerIds);
  if (provider) {
    assertProviderAllowed(provider, providerIds);
  }
  const configs = provider
    ? [getProviderApiConfig(provider, options.providerOverrides)]
    : providerIds.map((id) =>
        getProviderApiConfig(id, options.providerOverrides),
      );
  return configs.map((config) => ({
    id: config.id,
    label: config.label,
    defaultBaseUrl: config.defaultBaseUrl ?? null,
    requiresConnectionId: config.requiresConnectionId ?? false,
    baseUrlCredentialKey: config.baseUrlCredentialKey ?? null,
    auth: describeAuth(config.auth),
    credentialKeys: config.credentialKeys,
    docsUrls: config.docsUrls,
    specUrls: config.specUrls ?? [],
    allowedHostSuffixes: config.allowedHostSuffixes ?? [],
    placeholders: config.placeholders ?? [],
    defaultHeaders: config.defaultHeaders ?? {},
    examples: config.examples ?? [],
    notes: config.notes ?? [],
    accessErrorGuidance: config.accessErrorGuidance ?? null,
    corpusRecipes: config.corpusRecipes ?? [],
    templateUses: config.templateUses ?? [],
  }));
}

const registeredProviderApiRuntimes = new Map<
  string,
  ProviderApiRuntimeOptions
>();
const providerApiRuntimeOptions = new WeakMap<
  object,
  ProviderApiRuntimeOptions
>();

export function registerProviderApiActionRuntime(runtime: object): void {
  const options = providerApiRuntimeOptions.get(runtime);
  if (options) registeredProviderApiRuntimes.set(options.appId, options);
}

export function getRegisteredProviderApiRuntimeOptions(
  appId: string,
): ProviderApiRuntimeOptions | undefined {
  return registeredProviderApiRuntimes.get(appId);
}

export async function listRegisteredCustomProviderCapabilities(
  appId: string,
  context: CredentialContext,
): Promise<{ id: string; label: string }[]> {
  const runtime = getRegisteredProviderApiRuntimeOptions(appId);
  if (!runtime?.getCustomProviders) return [];
  const providers = await runtime.getCustomProviders();
  const result: { id: string; label: string }[] = [];
  for (const provider of providers) {
    if (
      !(
        (provider.scope === "org" && provider.scopeId === context.orgId) ||
        (provider.scope === "user" && provider.scopeId === context.userEmail)
      )
    )
      continue;
    const keys = customProviderKeyNames(provider.auth);
    const credentials = await Promise.all(
      keys.map((key) =>
        (runtime.resolveCredential ?? defaultProviderApiCredentialResolver)({
          appId,
          provider: provider.id,
          key,
          ctx: context,
          localCredentialSource: runtime.localCredentialSource ?? "app_local",
        }),
      ),
    );
    if (credentials.some((credential) => !credential)) continue;
    for (const credential of credentials) {
      if (credential)
        assertCredentialCanReachEndpoint(
          { scope: provider.scope, scopeId: provider.scopeId },
          credential,
          credential.key,
        );
    }
    result.push({ id: provider.id, label: provider.label });
  }
  return result;
}

export function createProviderApiRuntime(
  options: ProviderApiRuntimeOptions,
): ProviderApiRuntime {
  mergeProviderApiConfigs(options.providerOverrides);
  const providerIds = normalizeProviderIds(options.providerIds);
  const runtimeOptions: Required<
    Pick<ProviderApiRuntimeOptions, "appId" | "localCredentialSource">
  > &
    Omit<ProviderApiRuntimeOptions, "appId" | "localCredentialSource"> = {
    ...options,
    providerIds,
    localCredentialSource: options.localCredentialSource ?? "app_local",
  };
  const runtime: ProviderApiRuntime = {
    providerIds,
    requestCapabilities: Object.freeze({
      singleAttemptUnsafeRequests:
        runtimeOptions.unsafeRequestPolicy === "single-attempt",
    }),
    listCatalog: (provider) =>
      listProviderApiCatalogWithCustom(
        provider,
        { providerIds, providerOverrides: options.providerOverrides },
        runtimeOptions,
      ),
    fetchDocs: (docsOptions) =>
      fetchProviderApiDocs(docsOptions, runtimeOptions),
    executeRequest: (args) => executeProviderApiRequest(args, runtimeOptions),
    resolveOAuthAccessToken: (args) =>
      resolveProviderApiOAuthAccessToken(args, runtimeOptions),
    listGitHubRepositoryFiles: (args) =>
      listGitHubRepositoryFiles(args, runtimeOptions),
    searchGitHubRepositoryFiles: (args) =>
      searchGitHubRepositoryFiles(args, runtimeOptions),
    readGitHubRepositoryFile: (args) =>
      readGitHubRepositoryFile(args, runtimeOptions),
    writeGitHubRepositoryFile: (args) =>
      writeGitHubRepositoryFile(args, runtimeOptions),
    deleteGitHubRepositoryFile: (args) =>
      deleteGitHubRepositoryFile(args, runtimeOptions),
  };
  providerApiRuntimeOptions.set(runtime, runtimeOptions);
  return runtime;
}

export async function fetchProviderApiDocs(
  options: ProviderApiDocsOptions,
  runtime: ProviderApiRuntimeOptions = { appId: "app" },
) {
  await assertProviderAllowedAsync(options.provider, runtime);

  const builtIn = isProviderApiId(options.provider)
    ? getProviderApiConfig(options.provider, runtime.providerOverrides)
    : null;
  const customConfig = builtIn
    ? null
    : await resolveCustomProvider(options.provider, runtime);

  if (!builtIn && !customConfig) {
    const known = await listAllProviderIds(runtime);
    throw new Error(
      `Unknown provider "${options.provider}". Known providers: ${known.join(", ")}`,
    );
  }

  const catalog = builtIn
    ? listProviderApiCatalog(options.provider, {
        providerOverrides: runtime.providerOverrides,
      })[0]
    : customProviderToCatalogEntry(customConfig!);

  if (!options.url) {
    return {
      provider: options.provider,
      catalog,
      guidance:
        "provider-api-docs can fetch ANY public http(s) URL — pass url to retrieve API documentation, OpenAPI specs, changelogs, or any public web page. Registered docsUrls above are curated starting points.",
    };
  }

  let url: URL;
  try {
    url = new URL(options.url);
  } catch {
    throw new Error(`Invalid docs URL: ${options.url}`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    fail(`Docs URL must use https: or http: (got ${url.protocol})`, {
      errorCode: "provider_docs_url_unsupported_scheme",
      statusCode: 400,
      details: { protocol: url.protocol },
    });
  }
  if (await isBlockedExtensionUrlWithDns(url.href)) {
    throw new Error(`Blocked private/internal docs URL: ${url.href}`);
  }

  const { response, finalUrl } = await fetchPublicDocsPage(
    url.href,
    clampMaxBytes(options.maxBytes),
    options.provider,
    runtime,
  );

  const responseBody =
    response.text ??
    (response.json !== undefined ? JSON.stringify(response.json, null, 2) : "");
  const content = await processWebContent({
    url: finalUrl,
    body: responseBody,
    contentType: response.contentType,
    responseMode: options.responseMode ?? "auto",
    extract: options.extract ?? "readability",
    includeLinks: options.includeLinks ?? true,
    search: options.search,
    maxChars: options.maxChars,
  });
  const responseForOutput =
    content.mode === "raw" ? response : compactProviderDocsResponse(response);

  return {
    provider: options.provider,
    catalog,
    request: { url: url.href, finalUrl },
    response: responseForOutput,
    ...(content.mode === "raw" ? {} : { content }),
  };
}

const PROVIDER_DOCS_MAX_REDIRECTS = 5;
const PROVIDER_DOCS_REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

type ProviderDocsRedirectFailure =
  | "blocked"
  | "loop"
  | "missing_location"
  | "too_many_redirects";

function failProviderDocsRedirect(
  reason: ProviderDocsRedirectFailure,
  message: string,
  details: Record<string, unknown>,
): never {
  fail(message, {
    errorCode: `provider_docs_redirect_${reason}`,
    statusCode: reason === "blocked" ? 400 : 502,
    details: { reason, ...details },
  });
}

// Docs fetches are unauthenticated public GETs, so unlike credentialed
// provider requests (which must never chase a 30x to another host) they follow
// redirects. Each hop gets the same SSRF check as the first URL before it is
// fetched; a 30x is never returned as if it were the page.
async function fetchPublicDocsPage(
  startUrl: string,
  maxBytes: number,
  providerId: string,
  runtime: ProviderApiRuntimeOptions,
): Promise<{ response: ProviderApiHttpResponse; finalUrl: string }> {
  const visited = new Set<string>();
  let currentUrl = startUrl;
  for (let redirects = 0; ; redirects++) {
    visited.add(urlWithoutHash(currentUrl));
    // Each hop is claimed by its own URL, attributed to the provider and app
    // that asked, so gates and budgets see docs fetches as that provider's.
    const response = await fetchWithTimeout(currentUrl, {
      method: "GET",
      maxBytes,
      discardRedirectBody: true,
      census: providerCallCensusKey(providerId, runtime, "GET"),
      gate:
        prepareProviderCallGate({
          providerId,
          url: currentUrl,
          method: "GET",
          path: currentUrl,
          body: undefined,
          appId: runtimeOptionsAppId(runtime),
          accountId: undefined,
          connectionId: null,
          runtime,
          deadline: Date.now() + PROVIDER_CALL_ADMISSION_WAIT_MS,
          signal: undefined,
        }) ?? null,
    });
    if (response.status < 300 || response.status >= 400) {
      return { response, finalUrl: currentUrl };
    }

    const location = response.headers.location;
    const details = {
      url: startUrl,
      from: currentUrl,
      status: response.status,
      redirects,
    };
    if (!PROVIDER_DOCS_REDIRECT_STATUSES.has(response.status) || !location) {
      failProviderDocsRedirect(
        "missing_location",
        `Docs URL ${currentUrl} returned HTTP ${response.status} ${response.statusText} without a redirect Location to follow.`,
        details,
      );
    }
    let nextUrl: URL;
    try {
      nextUrl = new URL(location, currentUrl);
    } catch {
      failProviderDocsRedirect(
        "missing_location",
        `Docs URL ${currentUrl} redirected to an invalid Location: ${location}`,
        { ...details, location },
      );
    }
    const next = { ...details, location: nextUrl.href };
    if (visited.has(urlWithoutHash(nextUrl.href))) {
      failProviderDocsRedirect(
        "loop",
        `Docs URL ${startUrl} redirects in a loop (${currentUrl} -> ${nextUrl.href}).`,
        next,
      );
    }
    if (redirects >= PROVIDER_DOCS_MAX_REDIRECTS) {
      failProviderDocsRedirect(
        "too_many_redirects",
        `Docs URL ${startUrl} redirected more than ${PROVIDER_DOCS_MAX_REDIRECTS} times (last hop ${currentUrl} -> ${nextUrl.href}).`,
        next,
      );
    }
    if (nextUrl.protocol !== "https:" && nextUrl.protocol !== "http:") {
      failProviderDocsRedirect(
        "blocked",
        `Docs URL ${currentUrl} redirected to a non-http(s) URL: ${nextUrl.href}`,
        next,
      );
    }
    if (await isBlockedExtensionUrlWithDns(nextUrl.href)) {
      failProviderDocsRedirect(
        "blocked",
        `Docs URL ${currentUrl} redirected to a blocked private/internal URL: ${nextUrl.href}`,
        next,
      );
    }
    currentUrl = nextUrl.href;
  }
}

function urlWithoutHash(href: string): string {
  const url = new URL(href);
  url.hash = "";
  return url.href;
}

function compactProviderDocsResponse(response: ProviderApiHttpResponse) {
  return {
    status: response.status,
    statusText: response.statusText,
    ok: response.ok,
    elapsedMs: response.elapsedMs,
    headers: response.headers,
    contentType: response.contentType,
    size: response.size,
    ...(response.sizeIsLowerBound ? { sizeIsLowerBound: true as const } : {}),
    truncated: response.truncated,
  };
}

function recordProviderCredentialSource(
  provider: string,
  source: Omit<ProviderApiResolvedCredential, "value">,
  requested: { connectionId?: string | null; accountId?: string | null },
): void {
  recordCredentialUse({
    kind: "provider-auth",
    provider,
    key: source.key,
    source: source.source,
    scope: source.scope ?? null,
    scopeId: source.scopeId ?? null,
    connectionId:
      source.connectionId ?? (requested.connectionId?.trim() || null),
    accountId: source.accountId ?? (requested.accountId?.trim() || null),
  });
}

function recordProviderCredentialUses(
  provider: string,
  args: ProviderApiRequestArgs,
  endpoint: ResolvedProviderEndpoint,
  auth: ResolvedAuth,
): void {
  if (
    endpoint.credentialMode ||
    endpoint.owner?.source === "workspace_connection" ||
    endpoint.owner?.connectionId
  ) {
    recordCredentialUse({ kind: "provider-connection", provider });
  }
  for (const source of auth.credentialSources) {
    recordProviderCredentialSource(provider, source, args);
  }
}

async function recordingUnresolvedProvider<T>(
  provider: string,
  resolve: () => Promise<T>,
): Promise<T> {
  try {
    return await resolve();
  } catch (error) {
    recordCredentialUse({ kind: "provider-unresolved", provider });
    throw error;
  }
}

export async function resolveProviderApiCredentialUses(
  provider: string,
  runtime: ProviderApiRuntimeOptions,
  options: { signal?: AbortSignal } = {},
): Promise<CredentialUse[]> {
  if (!isProviderApiId(provider)) {
    throw new Error(`Provider API ${provider} is not a built-in provider.`);
  }
  const config = getProviderApiConfig(provider, runtime.providerOverrides);
  const args: ProviderApiRequestArgs = {
    provider,
    path: "/",
    ...(options.signal ? { signal: options.signal } : {}),
  };
  const ledger = new CredentialUseLedger();
  await runWithCredentialUseLedger(ledger, async () => {
    recordCredentialUse({ kind: "provider-request", provider: config.id });
    const ctx = requireRuntimeCredentialContext(
      runtime,
      config.credentialKeys[0] ?? config.id,
    );
    const endpoint = await resolveBaseUrl(config, runtime, ctx, args);
    await resolvePlaceholders(config, runtime, ctx, args);
    const auth = await resolveAuth(config, runtime, ctx, args, endpoint);
    recordProviderCredentialUses(config.id, args, endpoint, auth);
  });
  return ledger.uses;
}

async function admitRequestProvider(
  provider: string,
  runtime: ProviderApiRuntimeOptions,
) {
  await precheckProviderCall(provider);
  await assertProviderAllowedAsync(provider, runtime);

  const builtIn = isProviderApiId(provider)
    ? getProviderApiConfig(provider, runtime.providerOverrides)
    : null;
  const customConfig = builtIn
    ? null
    : await resolveCustomProvider(provider, runtime);

  if (!builtIn && !customConfig) {
    const known = await listAllProviderIds(runtime);
    throw new Error(
      `Unknown provider "${provider}". Known providers: ${known.join(", ")}`,
    );
  }
  return { builtIn, customConfig };
}

export async function executeProviderApiRequest(
  args: ProviderApiRequestArgs,
  runtime: ProviderApiRuntimeOptions,
) {
  const admissionWaitMs = Math.min(
    PROVIDER_CALL_ADMISSION_WAIT_MS,
    clampTimeout(args.timeoutMs),
  );
  const { builtIn, customConfig } = await recordingUnresolvedProvider(
    args.provider,
    () => admitRequestProvider(args.provider, runtime),
  );

  if (customConfig) {
    return executeCustomProviderApiRequest(args, customConfig, runtime);
  }

  const config = builtIn!;
  recordCredentialUse({ kind: "provider-request", provider: config.id });
  if (config.requiresConnectionId && !args.connectionId?.trim()) {
    throw new Error(
      `${config.label} Provider API requests require a workspace connectionId.`,
    );
  }
  const ctx = requireRuntimeCredentialContext(
    runtime,
    config.credentialKeys[0] ?? config.id,
  );
  const endpoint = await recordingUnresolvedProvider(config.id, () =>
    resolveBaseUrl(config, runtime, ctx, args),
  );
  const placeholders = await recordingUnresolvedProvider(config.id, () =>
    resolvePlaceholders(config, runtime, ctx, args),
  );
  const method = normalizeMethod(args.method);
  const singleAttempt = resolveSingleAttempt(runtime, method, args);
  const url = buildProviderUrl({
    config,
    baseUrl: endpoint.url,
    rawPath: substituteString(args.path, placeholders),
    query: substituteUnknown(args.query, placeholders),
  });
  if (await isBlockedExtensionUrlWithDns(url.href)) {
    throw new Error(`Blocked private/internal provider URL: ${url.href}`);
  }

  const auth =
    args.auth === "none"
      ? emptyAuth()
      : await recordingUnresolvedProvider(config.id, () =>
          resolveAuth(config, runtime, ctx, args, endpoint),
        );
  if (args.auth === "none" && config.auth.type !== "none") {
    recordCredentialUse({ kind: "caller-auth", provider: config.id });
  }
  recordProviderCredentialUses(config.id, args, endpoint, auth);
  if (endpoint.owner) {
    for (const credential of auth.credentialSources) {
      assertCredentialCanReachEndpoint(
        endpoint.owner,
        credential,
        credential.key,
      );
    }
  }
  // A paged request is admitted page by page, against that page's own URL and body.
  const gateFor = (target: string, body: unknown) =>
    prepareProviderCallGate({
      providerId: config.id,
      url: target,
      method,
      path: args.path,
      body,
      appId: runtimeOptionsAppId(runtime),
      accountId:
        args.accountId ??
        auth.credentialSources.find((source) => source.accountId)?.accountId ??
        undefined,
      connectionId: args.connectionId ?? null,
      runtime,
      deadline: Date.now() + admissionWaitMs,
      signal: args.signal,
    });
  const gate = gateFor(url.href, args.body);
  const extraHeaders = substituteUnknown(args.headers ?? {}, placeholders);
  const headers = sanitizeOutboundHeaders({
    ...(config.defaultHeaders ?? {}),
    ...(isPlainRecord(extraHeaders) ? extraHeaders : {}),
    ...auth.headers,
  });

  const effectiveMaxBytes = args.saveToFile
    ? SAVE_TO_FILE_MAX_BYTES
    : clampMaxBytes(args.maxBytes, runtime.maxResponseBytes);
  const quotaIdentity = createProviderQuotaIdentity({
    appId: runtimeOptionsAppId(runtime),
    providerId: config.id,
    ctx,
    credentialSources: auth.credentialSources,
    connectionId: args.connectionId,
    accountId: args.accountId,
  });

  if (args.fetchAllPages) {
    const pageCfg = args.fetchAllPages;
    const {
      items,
      pageCount,
      lastStatus,
      lastContentType,
      truncated,
      nextCursor,
    } = await fetchAllPages(pageCfg, async (extra) => {
      const queryWithCursor = extra?.query
        ? mergeQueryObjects(
            substituteUnknown(args.query, placeholders),
            extra.query,
          )
        : substituteUnknown(args.query, placeholders);
      const pageUrl = buildProviderUrl({
        config,
        baseUrl: endpoint.url,
        rawPath: substituteString(args.path, placeholders),
        query: queryWithCursor,
      });
      const bodyWithCursor = extra?.bodyCursor
        ? setBodyValueAtPath(
            substituteUnknown(args.body, placeholders),
            extra.bodyCursor.path,
            extra.bodyCursor.value,
          )
        : substituteUnknown(args.body, placeholders);
      const pageBody = prepareBody(bodyWithCursor, headers);
      const requestKey = createProviderRequestDedupeKey({
        method,
        url: pageUrl.href,
        body: pageBody,
        headers,
        maxBytes: effectiveMaxBytes,
      });
      const resp = applyBodyEnvelopeOutcome(
        await fetchWithTimeout(pageUrl.href, {
          gate: gateFor(pageUrl.href, bodyWithCursor) ?? null,
          method,
          headers,
          body: pageBody,
          maxBytes: effectiveMaxBytes,
          maxResponseBytes: effectiveMaxBytes,
          requireTextForSave: Boolean(args.saveToFile),
          timeoutMs: clampTimeout(args.timeoutMs),
          signal: args.signal,
          secretValues: auth.secretValues,
          census: providerCallCensusKey(
            config.id,
            runtime,
            method,
            args.connectionId,
          ),
          quota: {
            identity: quotaIdentity,
            method,
            target: describeProviderRequestTarget(
              pageUrl.href,
              auth.secretValues,
            ),
            requestKey:
              requestKey && args.saveToFile
                ? `${requestKey}:text-save`
                : requestKey,
          },
        }),
        config,
      );
      return {
        text:
          resp.text ??
          (resp.json !== undefined ? JSON.stringify(resp.json) : ""),
        contentType: resp.contentType,
        status: resp.status,
        ok: resp.ok,
        truncated: resp.truncated,
      };
    });

    const allItemsJson = JSON.stringify(items, null, 2);
    const metadata = {
      provider: { id: config.id, label: config.label },
      pagesRead: pageCount,
      totalItems: Array.isArray(items) ? items.length : 0,
      lastStatus,
      truncated,
      nextCursor,
    };

    if (args.saveToFile) {
      const saved = (await handleSaveToFile(
        args.saveToFile,
        allItemsJson,
        lastContentType ?? "application/json",
        lastStatus,
      )) as Record<string, unknown>;
      return { ...metadata, ...saved };
    }

    return { ...metadata, items };
  }

  const body = prepareBody(substituteUnknown(args.body, placeholders), headers);
  const requestKey = createProviderRequestDedupeKey({
    method,
    url: url.href,
    body,
    headers,
    maxBytes: effectiveMaxBytes,
  });
  const response = applyBodyEnvelopeOutcome(
    await fetchWithTimeout(url.href, {
      gate: gate ?? null,
      method,
      singleAttempt,
      headers,
      body,
      maxBytes: effectiveMaxBytes,
      maxResponseBytes: effectiveMaxBytes,
      requireTextForSave: Boolean(args.saveToFile),
      timeoutMs: clampTimeout(args.timeoutMs),
      signal: args.signal,
      secretValues: auth.secretValues,
      census: providerCallCensusKey(
        config.id,
        runtime,
        method,
        args.connectionId,
      ),
      quota: {
        identity: quotaIdentity,
        method,
        target: describeProviderRequestTarget(url.href, auth.secretValues),
        requestKey:
          requestKey && args.saveToFile
            ? `${requestKey}:text-save`
            : requestKey,
      },
    }),
    config,
  );

  if (args.saveToFile) {
    if (response.truncated) {
      throw new Error(
        `The response was cut at ${effectiveMaxBytes} bytes (${describeResponseSize(response)} available), so saving it would persist an incomplete file. Narrow the request with a server-side filter or fetch it in pages with fetchAllPages.`,
      );
    }
    const rawText =
      response.text ??
      (response.json !== undefined ? JSON.stringify(response.json) : "");
    const saved = (await handleSaveToFile(
      args.saveToFile,
      rawText,
      response.contentType,
      response.status,
      response.ok,
    )) as Record<string, unknown>;
    return {
      provider: { id: config.id, label: config.label },
      request: {
        method,
        url: redactString(url.href, auth.secretValues),
        path: redactString(`${url.pathname}${url.search}`, auth.secretValues),
      },
      ...saved,
    };
  }

  return {
    provider: {
      id: config.id,
      label: config.label,
      docsUrls: config.docsUrls,
      specUrls: config.specUrls ?? [],
    },
    request: {
      method,
      url: redactString(url.href, auth.secretValues),
      path: redactString(`${url.pathname}${url.search}`, auth.secretValues),
      auth: args.auth === "none" ? "none" : describeAuth(config.auth),
      credentialSources: auth.credentialSources.map((source) => ({
        ...source,
        ...describeCredentialSource(
          config.auth.type,
          configDisplayName(config),
          source,
        ),
        fingerprint: fingerprint(source.key),
      })),
      headerNames: Object.keys(headers).filter(
        (name) => name.toLowerCase() !== "authorization",
      ),
      ...(args.accountId ? { accountId: args.accountId } : {}),
      ...(args.connectionId ? { connectionId: args.connectionId } : {}),
    },
    response,
    guidance: [
      "This was a raw provider API request. Use provider docs/spec URLs to choose endpoints and include method/path/status plus relevant filters in the methodology. A data API returns records: when the provider can filter, search, or answer the question itself, make it do that instead of pulling records to filter locally.",
      response.truncated
        ? truncatedResponseGuidance(response, effectiveMaxBytes)
        : null,
      providerAccessErrorGuidance(config, response.status),
    ]
      .filter(Boolean)
      .join(" "),
  };
}

// A truncated body is incomplete, not a smaller answer. Raising maxBytes and
// paging the whole collection is the wrong recovery, so name the right ones.
function describeResponseSize(response: ProviderApiHttpResponse): string {
  return response.sizeIsLowerBound
    ? `at least ${response.size}`
    : String(response.size);
}

function truncatedResponseGuidance(
  response: ProviderApiHttpResponse,
  maxBytes: number,
): string {
  return `This response is incomplete: ${describeResponseSize(response)} bytes came back and only the first ${maxBytes} are included. Do not raise maxBytes or page the whole collection to filter it locally. Add a server-side filter or query parameter, use the provider's own search or semantic tool, or run the scan with stageAs or provider-corpus-job. If none of those can express the question, say so or hand it to the app that owns this source.`;
}

const PROVIDER_ACCESS_ERROR_STATUSES = new Set([401, 403, 404]);

function providerAccessErrorGuidance(
  config: ProviderApiConfig,
  status: number,
): string | null {
  if (!PROVIDER_ACCESS_ERROR_STATUSES.has(status)) return null;
  return config.accessErrorGuidance ?? null;
}

/**
 * Resolve a provider OAuth token for a trusted server-side integration bridge
 * such as a CRM adapter or Google Picker. Callers must keep the result out of
 * agent, MCP, A2A, logs, persistence, and extension/tool surfaces. The one
 * exception is the provider's own remote MCP endpoint, which may receive it as
 * a per-request bearer (`mcp-client/workspace-connection-servers.ts`); it is
 * still never stored on the server config or shown to the agent.
 * Pass the operation's requiredScopes with a workspace connection to verify
 * both the connection grant and the scopes on the stored token.
 */
export async function resolveProviderApiOAuthAccessToken(
  args: {
    provider: ProviderApiId;
    connectionId?: string | null;
    accountId?: string | null;
    requiredScopes?: readonly string[];
  },
  runtime: ProviderApiRuntimeOptions,
): Promise<ProviderApiOAuthAccessToken> {
  await assertProviderAllowedAsync(args.provider, runtime);
  const config = getProviderApiConfig(args.provider, runtime.providerOverrides);
  const auth = config.auth;
  const oauthAuth =
    auth.type === "oauth-bearer"
      ? auth
      : auth.type === "oauth-bearer-or-api-key-header" ||
          auth.type === "oauth-bearer-or-bearer-key"
        ? {
            type: "oauth-bearer" as const,
            oauthProvider: auth.oauthProvider,
            tokenLabel: auth.tokenLabel,
            workspaceProvider: auth.workspaceProvider,
          }
        : auth.type === "oauth-bearer-or-basic"
          ? {
              type: "oauth-bearer" as const,
              oauthProvider: auth.oauthProvider,
              tokenLabel: auth.tokenLabel,
              workspaceProvider: auth.workspaceProvider,
            }
          : auth.type === "oauth-bearer-or-client-credentials"
            ? {
                type: "oauth-bearer" as const,
                oauthProvider: auth.oauthProvider,
                tokenLabel: auth.tokenLabel,
                workspaceProvider: auth.workspaceProvider,
              }
            : auth.type === "google-service-account" && auth.oauthProvider
              ? {
                  type: "oauth-bearer" as const,
                  oauthProvider: auth.oauthProvider,
                  tokenLabel: "Google OAuth token",
                  workspaceProvider: auth.workspaceProvider,
                }
              : null;
  if (!oauthAuth) {
    throw new Error(
      `Provider API ${args.provider} does not use a direct OAuth bearer token.`,
    );
  }
  const ctx = requireRuntimeCredentialContext(
    runtime,
    config.credentialKeys[0] ?? config.id,
  );
  if (args.provider === "bigquery" && ctx.credentialScope === "org") {
    throw new Error(
      "Personal BigQuery OAuth is unavailable for org-only credential scope.",
    );
  }
  const credential = oauthAuth.workspaceProvider
    ? await resolveOptionalConnectionBoundOAuthBearerToken({
        auth: oauthAuth,
        runtime,
        ctx,
        workspaceProvider: oauthAuth.workspaceProvider,
        connectionId: args.connectionId,
        accountId: args.accountId,
        requiredScopes: args.requiredScopes,
      })
    : await resolveOAuthBearerToken({
        auth: oauthAuth,
        runtime,
        ctx,
        accountId: args.accountId,
      });
  if (!credential) {
    return throwWorkspaceConnectionRequired({
      runtime,
      provider: oauthAuth.workspaceProvider ?? oauthAuth.oauthProvider,
      connectionId: args.connectionId,
      message: `${oauthAuth.tokenLabel} workspace connection is not available to ${runtime.appId}.`,
    });
  }
  return {
    accessToken: credential.value,
    accountId: credential.accountId ?? null,
    accountLabel: credential.accountLabel ?? null,
    connectionId: credential.connectionId ?? null,
    connectionLabel: credential.connectionLabel ?? null,
  };
}

/**
 * The token a `bearer` provider sends, for a caller that sets its own
 * Authorization header, such as an MCP server behind the same connection.
 */
export async function resolveProviderApiBearerToken(
  runtime: ProviderApiRuntime,
  args: { provider: ProviderApiId; connectionId?: string | null },
): Promise<string> {
  const options = providerApiRuntimeOptions.get(runtime);
  if (!options) {
    throw new Error(
      "resolveProviderApiBearerToken needs a runtime from createProviderApiRuntime.",
    );
  }
  await assertProviderAllowedAsync(args.provider, options);
  const config = getProviderApiConfig(args.provider, options.providerOverrides);
  if (config.auth.type !== "bearer") {
    throw new Error(
      `Provider API ${args.provider} does not use a bearer token.`,
    );
  }
  if (config.requiresConnectionId && !args.connectionId?.trim()) {
    throw new Error(
      `${config.label} Provider API requests require a workspace connectionId.`,
    );
  }
  const ctx = requireRuntimeCredentialContext(
    options,
    config.credentialKeys[0] ?? config.id,
  );
  const credential = await resolveAnyCredential({
    provider: config.id,
    workspaceProvider: config.auth.workspaceProvider,
    keys: config.auth.keys,
    ctx,
    runtime: options,
    ...(args.connectionId !== undefined
      ? { connectionId: args.connectionId }
      : {}),
  });
  return credential.value;
}

const GITHUB_REPO_FILES_DEFAULT_MAX = 1_000;
const GITHUB_REPO_FILES_MAX = 10_000;
const GITHUB_CODE_SEARCH_DEFAULT_PER_PAGE = 30;
const GITHUB_CODE_SEARCH_MAX_PER_PAGE = 100;

export async function listGitHubRepositoryFiles(
  args: GitHubRepositoryFileListArgs,
  runtime: ProviderApiRuntimeOptions,
): Promise<GitHubRepositoryFileListResult> {
  const repository = normalizeGitHubRepository(args);
  const pathPrefix = normalizeGitHubFilePath(args.path);
  const maxFiles = clampPositiveInt(
    args.maxFiles,
    GITHUB_REPO_FILES_DEFAULT_MAX,
    GITHUB_REPO_FILES_MAX,
  );

  if (args.recursive) {
    const ref =
      args.ref?.trim() || (await resolveGitHubDefaultBranch(args, runtime));
    const { json, response } = await executeGitHubJsonRequest({
      runtime,
      label: "list repository tree",
      args: {
        provider: "github",
        path: `${githubRepoApiPath(repository)}/git/trees/${encodeURIComponent(
          ref,
        )}`,
        query: { recursive: "1" },
        connectionId: args.connectionId,
        timeoutMs: args.timeoutMs,
        maxBytes: args.maxBytes,
      },
    });
    const tree = asRecord(json);
    const rawEntries = Array.isArray(tree.tree) ? tree.tree : [];
    const entries = rawEntries
      .map((entry) =>
        normalizeGitHubTreeEntry(entry, {
          owner: repository.owner,
          repo: repository.repo,
          ref,
        }),
      )
      .filter((entry): entry is GitHubRepositoryFileEntry => !!entry)
      .filter((entry) => args.includeDirectories || entry.type === "file")
      .filter((entry) => githubPathMatchesPrefix(entry.path, pathPrefix));
    const limitedEntries = entries.slice(0, maxFiles);

    return {
      repository,
      ref,
      path: pathPrefix,
      recursive: true,
      entries: limitedEntries,
      totalCount: entries.length,
      truncated:
        Boolean(tree.truncated) || entries.length > limitedEntries.length,
      providerTruncated: Boolean(tree.truncated),
      response: compactResponseStatus(response),
    };
  }

  const { json, response } = await executeGitHubJsonRequest({
    runtime,
    label: "list repository contents",
    args: {
      provider: "github",
      path: githubContentsApiPath(repository, pathPrefix),
      query: args.ref ? { ref: args.ref } : undefined,
      connectionId: args.connectionId,
      timeoutMs: args.timeoutMs,
      maxBytes: args.maxBytes,
    },
  });
  const rawEntries = Array.isArray(json) ? json : [json];
  const entries = rawEntries
    .map(normalizeGitHubContentsEntry)
    .filter((entry): entry is GitHubRepositoryFileEntry => !!entry)
    .filter((entry) => args.includeDirectories || entry.type === "file");
  const limitedEntries = entries.slice(0, maxFiles);

  return {
    repository,
    ref: args.ref?.trim() || null,
    path: pathPrefix,
    recursive: false,
    entries: limitedEntries,
    totalCount: entries.length,
    truncated: entries.length > limitedEntries.length,
    providerTruncated: false,
    response: compactResponseStatus(response),
  };
}

export async function searchGitHubRepositoryFiles(
  args: GitHubRepositoryFileSearchArgs,
  runtime: ProviderApiRuntimeOptions,
): Promise<GitHubRepositoryFileSearchResult> {
  const repository = normalizeGitHubRepository(args);
  const query = args.query?.trim() ?? "";

  if (!query) {
    const listed = await listGitHubRepositoryFiles(
      {
        owner: repository.owner,
        repo: repository.repo,
        path: args.path,
        ref: args.ref,
        recursive: true,
        includeDirectories: false,
        maxFiles: GITHUB_REPO_FILES_MAX,
        connectionId: args.connectionId,
        timeoutMs: args.timeoutMs,
        maxBytes: args.maxBytes,
      },
      runtime,
    );
    const filtered = listed.entries.filter((entry) =>
      githubTreeEntryMatchesSearchFilters(entry, args),
    );
    const maxFiles = clampPositiveInt(
      args.maxFiles,
      GITHUB_REPO_FILES_DEFAULT_MAX,
      GITHUB_REPO_FILES_MAX,
    );
    const limitedItems = filtered.slice(0, maxFiles);
    return {
      repository,
      mode: "tree-filter",
      query: null,
      ref: listed.ref,
      items: limitedItems,
      totalCount: filtered.length,
      truncated: listed.truncated || filtered.length > limitedItems.length,
      incompleteResults: listed.providerTruncated,
      response: listed.response,
    };
  }

  const perPage = clampPositiveInt(
    args.perPage,
    GITHUB_CODE_SEARCH_DEFAULT_PER_PAGE,
    GITHUB_CODE_SEARCH_MAX_PER_PAGE,
  );
  const page = clampPositiveInt(args.page, 1, 100);
  const q = buildGitHubCodeSearchQuery(repository, args, query);
  const { json, response } = await executeGitHubJsonRequest({
    runtime,
    label: "search repository code",
    args: {
      provider: "github",
      path: "/search/code",
      query: { q, per_page: perPage, page },
      headers: args.includeTextMatches
        ? { Accept: "application/vnd.github.text-match+json" }
        : undefined,
      connectionId: args.connectionId,
      timeoutMs: args.timeoutMs,
      maxBytes: args.maxBytes,
    },
  });
  const body = asRecord(json);
  const rawItems = Array.isArray(body.items) ? body.items : [];
  const items = rawItems
    .map(normalizeGitHubCodeSearchEntry)
    .filter((entry): entry is GitHubRepositoryFileEntry => !!entry);

  return {
    repository,
    mode: "code-search",
    query: q,
    ref: null,
    items,
    totalCount:
      typeof body.total_count === "number" && Number.isFinite(body.total_count)
        ? body.total_count
        : items.length,
    truncated: items.length >= perPage,
    incompleteResults: Boolean(body.incomplete_results),
    response: compactResponseStatus(response),
  };
}

export async function readGitHubRepositoryFile(
  args: GitHubRepositoryFileReadArgs,
  runtime: ProviderApiRuntimeOptions,
): Promise<GitHubRepositoryFileReadResult> {
  const repository = normalizeGitHubRepository(args);
  const path = requireGitHubFilePath(args.path);
  const { json, response } = await executeGitHubJsonRequest({
    runtime,
    label: "read repository file",
    args: {
      provider: "github",
      path: githubContentsApiPath(repository, path),
      query: args.ref ? { ref: args.ref } : undefined,
      connectionId: args.connectionId,
      timeoutMs: args.timeoutMs,
      maxBytes: args.maxBytes,
    },
  });
  if (Array.isArray(json)) {
    throw new Error(
      `GitHub path "${path}" is a directory. Use listGitHubRepositoryFiles or the github-repo-files action with operation="list".`,
    );
  }
  const file = asRecord(json);
  const encoding =
    typeof file.encoding === "string" ? file.encoding.toLowerCase() : null;
  const rawBase64 =
    encoding === "base64" && typeof file.content === "string"
      ? file.content.replace(/\s+/g, "")
      : null;
  const content = rawBase64
    ? Buffer.from(rawBase64, "base64").toString("utf8")
    : null;
  const sha = typeof file.sha === "string" ? file.sha : "";
  if (!sha) throw new Error(`GitHub read for "${path}" did not return a SHA.`);

  return {
    repository,
    path: typeof file.path === "string" ? file.path : path,
    ref: args.ref?.trim() || null,
    name: typeof file.name === "string" ? file.name : githubBasename(path),
    type: typeof file.type === "string" ? file.type : "file",
    sha,
    size: typeof file.size === "number" ? file.size : 0,
    encoding,
    content,
    contentBase64: rawBase64,
    url: typeof file.url === "string" ? file.url : null,
    htmlUrl: typeof file.html_url === "string" ? file.html_url : null,
    downloadUrl:
      typeof file.download_url === "string" ? file.download_url : null,
    response: compactResponseStatus(response),
  };
}

export async function writeGitHubRepositoryFile(
  args: GitHubRepositoryFileWriteArgs,
  runtime: ProviderApiRuntimeOptions,
): Promise<GitHubRepositoryFileWriteResult> {
  const repository = normalizeGitHubRepository(args);
  const path = requireGitHubFilePath(args.path);
  const message = args.message.trim();
  if (!message) throw new Error("GitHub file write requires a commit message.");

  let sha = args.sha?.trim();
  if (!sha && args.overwriteExisting) {
    try {
      const existing = await readGitHubRepositoryFile(
        {
          owner: repository.owner,
          repo: repository.repo,
          path,
          ref: args.branch,
          connectionId: args.connectionId,
          timeoutMs: args.timeoutMs,
          maxBytes: args.maxBytes,
        },
        runtime,
      );
      sha = existing.sha;
    } catch (error) {
      if (!isGitHubNotFoundError(error)) throw error;
    }
  }

  const body: Record<string, unknown> = {
    message,
    content: Buffer.from(args.content, "utf8").toString("base64"),
  };
  if (sha) body.sha = sha;
  if (args.branch?.trim()) body.branch = args.branch.trim();
  if (args.committer) body.committer = args.committer;
  if (args.author) body.author = args.author;

  const { json, response } = await executeGitHubJsonRequest({
    runtime,
    label: "write repository file",
    args: {
      provider: "github",
      method: "PUT",
      path: githubContentsApiPath(repository, path),
      body,
      connectionId: args.connectionId,
      timeoutMs: args.timeoutMs,
      maxBytes: args.maxBytes,
    },
  });
  const result = asRecord(json);
  const content = asRecord(result.content);
  const commit = asRecord(result.commit);

  return {
    repository,
    path,
    branch: args.branch?.trim() || null,
    content: {
      name: stringOrNull(content.name),
      path: stringOrNull(content.path),
      sha: stringOrNull(content.sha),
      url: stringOrNull(content.url),
      htmlUrl: stringOrNull(content.html_url),
    },
    commit: {
      sha: stringOrNull(commit.sha),
      url: stringOrNull(commit.url),
      htmlUrl: stringOrNull(commit.html_url),
      message: stringOrNull(commit.message),
    },
    response: compactResponseStatus(response),
  };
}

export async function deleteGitHubRepositoryFile(
  args: GitHubRepositoryFileDeleteArgs,
  runtime: ProviderApiRuntimeOptions,
): Promise<GitHubRepositoryFileDeleteResult> {
  const repository = normalizeGitHubRepository(args);
  const path = requireGitHubFilePath(args.path);
  const message = args.message.trim();
  if (!message) {
    throw new Error("GitHub file delete requires a commit message.");
  }

  let sha = args.sha?.trim();
  if (!sha) {
    const existing = await readGitHubRepositoryFile(
      {
        owner: repository.owner,
        repo: repository.repo,
        path,
        ref: args.branch,
        connectionId: args.connectionId,
        timeoutMs: args.timeoutMs,
        maxBytes: args.maxBytes,
      },
      runtime,
    );
    sha = existing.sha;
  }

  const body: Record<string, unknown> = { message, sha };
  if (args.branch?.trim()) body.branch = args.branch.trim();
  if (args.committer) body.committer = args.committer;
  if (args.author) body.author = args.author;

  const { json, response } = await executeGitHubJsonRequest({
    runtime,
    label: "delete repository file",
    args: {
      provider: "github",
      method: "DELETE",
      path: githubContentsApiPath(repository, path),
      body,
      connectionId: args.connectionId,
      timeoutMs: args.timeoutMs,
      maxBytes: args.maxBytes,
    },
  });
  const result = asRecord(json);
  const commit = asRecord(result.commit);

  return {
    repository,
    path,
    branch: args.branch?.trim() || null,
    commit: {
      sha: stringOrNull(commit.sha),
      url: stringOrNull(commit.url),
      htmlUrl: stringOrNull(commit.html_url),
      message: stringOrNull(commit.message),
    },
    response: compactResponseStatus(response),
  };
}

async function executeGitHubJsonRequest(options: {
  runtime: ProviderApiRuntimeOptions;
  label: string;
  args: Omit<ProviderApiRequestArgs, "provider"> & { provider?: "github" };
}): Promise<{ json: unknown; response: ProviderApiHttpResponse }> {
  const result = (await executeProviderApiRequest(
    { provider: "github", ...options.args },
    options.runtime,
  )) as Record<string, unknown>;
  const response = result.response as ProviderApiHttpResponse | undefined;
  if (!response) {
    throw new Error(`GitHub ${options.label} returned an unexpected result.`);
  }
  if (!response.ok) {
    throw new Error(
      `GitHub ${options.label} failed with HTTP ${response.status}${
        response.statusText ? ` ${response.statusText}` : ""
      }${providerResponseErrorDetail(response)}`,
    );
  }
  return { json: response.json, response };
}

async function resolveGitHubDefaultBranch(
  args: GitHubRepositoryRef & {
    connectionId?: string | null;
    timeoutMs?: number;
    maxBytes?: number;
  },
  runtime: ProviderApiRuntimeOptions,
): Promise<string> {
  const repository = normalizeGitHubRepository(args);
  const { json } = await executeGitHubJsonRequest({
    runtime,
    label: "get repository metadata",
    args: {
      provider: "github",
      path: githubRepoApiPath(repository),
      connectionId: args.connectionId,
      timeoutMs: args.timeoutMs,
      maxBytes: args.maxBytes,
    },
  });
  const body = asRecord(json);
  const defaultBranch = stringOrNull(body.default_branch);
  if (!defaultBranch) {
    throw new Error(
      `GitHub repository ${repository.owner}/${repository.repo} did not return a default branch.`,
    );
  }
  return defaultBranch;
}

function normalizeGitHubRepository(
  args: GitHubRepositoryRef,
): GitHubRepositoryRef {
  const owner = args.owner.trim();
  const repo = args.repo.trim().replace(/\.git$/i, "");
  if (!owner) throw new Error("GitHub repository owner is required.");
  if (!repo) throw new Error("GitHub repository name is required.");
  return { owner, repo };
}

function githubRepoApiPath(repository: GitHubRepositoryRef): string {
  return `/repos/${encodeURIComponent(repository.owner)}/${encodeURIComponent(
    repository.repo,
  )}`;
}

function githubContentsApiPath(
  repository: GitHubRepositoryRef,
  filePath: string,
): string {
  const encodedPath = encodeGitHubFilePath(filePath);
  return `${githubRepoApiPath(repository)}/contents${
    encodedPath ? `/${encodedPath}` : ""
  }`;
}

function encodeGitHubFilePath(filePath: string): string {
  return normalizeGitHubFilePath(filePath)
    .split("/")
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join("/");
}

function normalizeGitHubFilePath(filePath: string | undefined): string {
  return (filePath ?? "").trim().replace(/^\/+|\/+$/g, "");
}

function requireGitHubFilePath(filePath: string): string {
  const normalized = normalizeGitHubFilePath(filePath);
  if (!normalized) throw new Error("GitHub file path is required.");
  return normalized;
}

function githubBasename(filePath: string): string {
  return filePath.split("/").filter(Boolean).pop() ?? filePath;
}

function githubPathMatchesPrefix(path: string, prefix: string): boolean {
  if (!prefix) return true;
  return path === prefix || path.startsWith(`${prefix}/`);
}

function normalizeGitHubTreeEntry(
  value: unknown,
  options: GitHubRepositoryRef & { ref: string },
): GitHubRepositoryFileEntry | null {
  const entry = asRecord(value);
  const path = stringOrNull(entry.path);
  if (!path) return null;
  const type = stringOrNull(entry.type);
  const normalizedType =
    type === "blob"
      ? "file"
      : type === "tree"
        ? "dir"
        : type === "commit"
          ? "submodule"
          : "unknown";
  return {
    name: githubBasename(path),
    path,
    type: normalizedType,
    sha: stringOrNull(entry.sha),
    size: numberOrNull(entry.size),
    url: stringOrNull(entry.url),
    htmlUrl:
      normalizedType === "file"
        ? githubWebFileUrl(options, path)
        : normalizedType === "dir"
          ? githubWebTreeUrl(options, path)
          : null,
    downloadUrl: null,
  };
}

function normalizeGitHubContentsEntry(
  value: unknown,
): GitHubRepositoryFileEntry | null {
  const entry = asRecord(value);
  const path = stringOrNull(entry.path);
  if (!path) return null;
  const type = stringOrNull(entry.type);
  return {
    name: stringOrNull(entry.name) ?? githubBasename(path),
    path,
    type:
      type === "file" ||
      type === "dir" ||
      type === "symlink" ||
      type === "submodule"
        ? type
        : "unknown",
    sha: stringOrNull(entry.sha),
    size: numberOrNull(entry.size),
    url: stringOrNull(entry.url),
    htmlUrl: stringOrNull(entry.html_url),
    downloadUrl: stringOrNull(entry.download_url),
  };
}

function normalizeGitHubCodeSearchEntry(
  value: unknown,
): GitHubRepositoryFileEntry | null {
  return normalizeGitHubContentsEntry({ ...asRecord(value), type: "file" });
}

function githubTreeEntryMatchesSearchFilters(
  entry: GitHubRepositoryFileEntry,
  args: GitHubRepositoryFileSearchArgs,
): boolean {
  const filename = args.filename?.trim();
  if (filename && entry.name !== filename) return false;
  const extension = args.extension?.trim().replace(/^\./, "");
  if (extension && !entry.path.endsWith(`.${extension}`)) return false;
  const pathFilter = normalizeGitHubFilePath(args.path);
  if (pathFilter && !entry.path.includes(pathFilter)) return false;
  return true;
}

function buildGitHubCodeSearchQuery(
  repository: GitHubRepositoryRef,
  args: GitHubRepositoryFileSearchArgs,
  query: string,
): string {
  const qualifiers = [`repo:${repository.owner}/${repository.repo}`];
  const path = normalizeGitHubFilePath(args.path);
  if (path) qualifiers.push(`path:${quoteGitHubSearchQualifier(path)}`);
  if (args.filename?.trim()) {
    qualifiers.push(
      `filename:${quoteGitHubSearchQualifier(args.filename.trim())}`,
    );
  }
  if (args.extension?.trim()) {
    qualifiers.push(
      `extension:${quoteGitHubSearchQualifier(
        args.extension.trim().replace(/^\./, ""),
      )}`,
    );
  }
  if (args.language?.trim()) {
    qualifiers.push(
      `language:${quoteGitHubSearchQualifier(args.language.trim())}`,
    );
  }
  return [query, "in:file", ...qualifiers].join(" ");
}

function quoteGitHubSearchQualifier(value: string): string {
  return /\s/.test(value) ? JSON.stringify(value) : value;
}

function githubWebFileUrl(
  options: GitHubRepositoryRef & { ref: string },
  filePath: string,
): string {
  return `https://github.com/${encodeURIComponent(
    options.owner,
  )}/${encodeURIComponent(options.repo)}/blob/${encodeURIComponent(
    options.ref,
  )}/${encodeGitHubFilePath(filePath)}`;
}

function githubWebTreeUrl(
  options: GitHubRepositoryRef & { ref: string },
  filePath: string,
): string {
  return `https://github.com/${encodeURIComponent(
    options.owner,
  )}/${encodeURIComponent(options.repo)}/tree/${encodeURIComponent(
    options.ref,
  )}/${encodeGitHubFilePath(filePath)}`;
}

function clampPositiveInt(
  value: number | undefined,
  defaultValue: number,
  maxValue: number,
): number {
  if (!Number.isFinite(value) || value! <= 0) return defaultValue;
  return Math.min(maxValue, Math.floor(value!));
}

function compactResponseStatus(
  response: ProviderApiHttpResponse,
): Pick<ProviderApiHttpResponse, "status" | "statusText" | "ok"> {
  return {
    status: response.status,
    statusText: response.statusText,
    ok: response.ok,
  };
}

function providerResponseErrorDetail(
  response: ProviderApiHttpResponse,
): string {
  const body = asRecord(response.json);
  const message = stringOrNull(body.message);
  const detail =
    message ??
    (typeof response.text === "string"
      ? response.text.replace(/\s+/g, " ").trim().slice(0, 500)
      : "");
  return detail ? `: ${detail}` : "";
}

function isGitHubNotFoundError(error: unknown): boolean {
  return error instanceof Error && /\bHTTP 404\b/.test(error.message);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

async function executeCustomProviderApiRequest(
  args: ProviderApiRequestArgs,
  customConfig: CustomProviderConfig,
  runtime: ProviderApiRuntimeOptions,
): Promise<unknown> {
  recordCredentialUse({ kind: "custom-provider", provider: customConfig.id });
  const ctx = requireRuntimeCredentialContext(runtime, customConfig.id);
  const method = normalizeMethod(args.method);
  const singleAttempt = resolveSingleAttempt(runtime, method, args);
  const baseUrl = customConfig.baseUrl;

  const syntheticConfig: ProviderApiConfig = {
    id: customConfig.id as ProviderApiId,
    label: customConfig.label,
    defaultBaseUrl: baseUrl,
    auth: { type: "none" },
    credentialKeys: [],
    docsUrls: customConfig.docsUrls,
    allowedHostSuffixes: customConfig.allowedHostSuffixes,
    defaultHeaders: customConfig.defaultHeaders,
  };

  const url = buildProviderUrl({
    config: syntheticConfig,
    baseUrl,
    rawPath: args.path,
    query: args.query,
  });

  if (await isBlockedExtensionUrlWithDns(url.href)) {
    throw new Error(`Blocked private/internal provider URL: ${url.href}`);
  }

  const auth =
    args.auth === "none"
      ? emptyAuth()
      : await resolveCustomAuth(customConfig, runtime, ctx, args);
  for (const credential of auth.credentialSources) {
    assertCredentialCanReachEndpoint(
      { scope: customConfig.scope, scopeId: customConfig.scopeId },
      credential,
      credential.key,
    );
    await assertCustomProviderAddress(customConfig, credential, url);
  }

  const extraHeaders = args.headers ?? {};
  const headers = sanitizeOutboundHeaders({
    ...(customConfig.defaultHeaders ?? {}),
    ...(isPlainRecord(extraHeaders) ? extraHeaders : {}),
    ...auth.headers,
  });
  const body = prepareBody(args.body, headers);
  const customGateFor = (target: string, requestBody: unknown) =>
    prepareProviderCallGate({
      providerId: customConfig.id,
      url: target,
      method,
      path: args.path,
      body: requestBody,
      appId: runtimeOptionsAppId(runtime),
      accountId:
        args.accountId ??
        auth.credentialSources.find((source) => source.accountId)?.accountId ??
        undefined,
      connectionId: args.connectionId ?? null,
      runtime,
      deadline:
        Date.now() +
        Math.min(PROVIDER_CALL_ADMISSION_WAIT_MS, clampTimeout(args.timeoutMs)),
      signal: args.signal,
    });
  const gate = customGateFor(url.href, args.body);

  const effectiveMaxBytes = args.saveToFile
    ? SAVE_TO_FILE_MAX_BYTES
    : clampMaxBytes(args.maxBytes, runtime.maxResponseBytes);
  const quotaIdentity = createProviderQuotaIdentity({
    appId: runtimeOptionsAppId(runtime),
    providerId: customConfig.id,
    ctx,
    credentialSources: auth.credentialSources,
    connectionId: args.connectionId,
    accountId: args.accountId,
  });

  if (args.fetchAllPages) {
    const pageCfg = args.fetchAllPages;
    const {
      items,
      pageCount,
      lastStatus,
      lastContentType,
      truncated,
      nextCursor,
    } = await fetchAllPages(pageCfg, async (extra) => {
      const queryWithCursor = extra?.query
        ? mergeQueryObjects(args.query, extra.query)
        : args.query;
      const pageUrl = buildProviderUrl({
        config: syntheticConfig,
        baseUrl,
        rawPath: args.path,
        query: queryWithCursor,
      });
      const bodyWithCursor = extra?.bodyCursor
        ? setBodyValueAtPath(
            args.body,
            extra.bodyCursor.path,
            extra.bodyCursor.value,
          )
        : args.body;
      const pageBody = prepareBody(bodyWithCursor, headers);
      const requestKey = createProviderRequestDedupeKey({
        method,
        url: pageUrl.href,
        body: pageBody,
        headers,
        maxBytes: effectiveMaxBytes,
      });
      const resp = await fetchWithTimeout(pageUrl.href, {
        method,
        headers,
        body: pageBody,
        maxBytes: effectiveMaxBytes,
        maxResponseBytes: effectiveMaxBytes,
        requireTextForSave: Boolean(args.saveToFile),
        timeoutMs: clampTimeout(args.timeoutMs),
        signal: args.signal,
        secretValues: auth.secretValues,
        gate: customGateFor(pageUrl.href, bodyWithCursor) ?? null,
        census: providerCallCensusKey(
          customConfig.id,
          runtime,
          method,
          args.connectionId,
        ),
        quota: {
          identity: quotaIdentity,
          method,
          target: describeProviderRequestTarget(
            pageUrl.href,
            auth.secretValues,
          ),
          requestKey:
            requestKey && args.saveToFile
              ? `${requestKey}:text-save`
              : requestKey,
        },
      });
      return {
        text:
          resp.text ??
          (resp.json !== undefined ? JSON.stringify(resp.json) : ""),
        contentType: resp.contentType,
        status: resp.status,
        ok: resp.ok,
        truncated: resp.truncated,
      };
    });

    const allItemsJson = JSON.stringify(items, null, 2);
    const metadata = {
      provider: {
        id: customConfig.id,
        label: customConfig.label,
        custom: true,
      },
      pagesRead: pageCount,
      totalItems: Array.isArray(items) ? items.length : 0,
      lastStatus,
      truncated,
      nextCursor,
    };

    if (args.saveToFile) {
      const saved = (await handleSaveToFile(
        args.saveToFile,
        allItemsJson,
        lastContentType ?? "application/json",
        lastStatus,
      )) as Record<string, unknown>;
      return { ...metadata, ...saved };
    }

    return { ...metadata, items };
  }

  const requestKey = createProviderRequestDedupeKey({
    method,
    url: url.href,
    ...(body === undefined ? {} : { body }),
    headers,
    maxBytes: effectiveMaxBytes,
  });
  const response = await fetchWithTimeout(url.href, {
    method,
    singleAttempt,
    headers,
    body,
    maxBytes: effectiveMaxBytes,
    maxResponseBytes: effectiveMaxBytes,
    requireTextForSave: Boolean(args.saveToFile),
    timeoutMs: clampTimeout(args.timeoutMs),
    signal: args.signal,
    secretValues: auth.secretValues,
    gate: gate ?? null,
    census: providerCallCensusKey(
      customConfig.id,
      runtime,
      method,
      args.connectionId,
    ),
    quota: {
      identity: quotaIdentity,
      method,
      target: describeProviderRequestTarget(url.href, auth.secretValues),
      requestKey:
        requestKey && args.saveToFile ? `${requestKey}:text-save` : requestKey,
    },
  });

  if (args.saveToFile) {
    if (response.truncated) {
      throw new Error(
        `The response was cut at ${effectiveMaxBytes} bytes (${describeResponseSize(response)} available), so saving it would persist an incomplete file. Narrow the request with a server-side filter or fetch it in pages with fetchAllPages.`,
      );
    }
    const rawText =
      response.text ??
      (response.json !== undefined ? JSON.stringify(response.json) : "");
    const saved = (await handleSaveToFile(
      args.saveToFile,
      rawText,
      response.contentType,
      response.status,
      response.ok,
    )) as Record<string, unknown>;
    return {
      provider: {
        id: customConfig.id,
        label: customConfig.label,
        custom: true,
      },
      request: {
        method,
        url: redactString(url.href, auth.secretValues),
        path: redactString(`${url.pathname}${url.search}`, auth.secretValues),
      },
      ...saved,
    };
  }

  return {
    provider: {
      id: customConfig.id,
      label: customConfig.label,
      docsUrls: customConfig.docsUrls,
      specUrls: [],
      custom: true,
    },
    request: {
      method,
      url: redactString(url.href, auth.secretValues),
      path: redactString(`${url.pathname}${url.search}`, auth.secretValues),
      auth:
        args.auth === "none" ? "none" : describeCustomAuth(customConfig.auth),
      credentialSources: auth.credentialSources.map((source) => ({
        ...source,
        ...describeCredentialSource(
          customConfig.auth.type,
          customConfig.label,
          source,
        ),
        fingerprint: fingerprint(source.key),
      })),
      headerNames: Object.keys(headers).filter(
        (name) => name.toLowerCase() !== "authorization",
      ),
    },
    response,
    guidance: [
      "This was a raw provider API request to a custom provider. Use provider docs URLs to choose endpoints.",
      response.truncated
        ? truncatedResponseGuidance(response, effectiveMaxBytes)
        : null,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

/**
 * A key goes to an address its own settings allow. A key without address
 * settings goes only to an address a person approved for this provider. An
 * https provider's keys never go out over plain http, on any allowed host.
 */
async function assertCustomProviderAddress(
  customConfig: CustomProviderConfig,
  credential: Omit<ProviderApiResolvedCredential, "value">,
  url: URL,
): Promise<void> {
  if (
    url.protocol !== "https:" &&
    new URL(customConfig.baseUrl).protocol === "https:"
  ) {
    fail(
      `The key "${credential.key}" is only sent to "${customConfig.label}" over https, and this request goes to ${url.origin}. Change the request to an https address.`,
      { errorCode: "key_needs_https", statusCode: 403 },
    );
  }
  const policy = await keyAddressPolicy(
    {
      name: credential.key,
      // The ownership check has already refused every other scope.
      scope: credential.scope as SecretScope,
      scopeId: credential.scopeId ?? "",
    },
    url.href,
  );
  if (policy === "allowed") return;
  if (policy === "refused") {
    const howToAllow =
      url.protocol === "https:"
        ? `add ${url.origin} to that key's allowed addresses in Settings, or clear that list`
        : "change this provider to an https address and add that to the key's allowed addresses in Settings, or clear that list";
    fail(
      `The key "${credential.key}" can't be sent to ${url.origin}, because its allowed addresses don't include it. To allow it, ${howToAllow}.`,
      { errorCode: "key_address_not_allowed", statusCode: 403 },
    );
  }
  if (customConfig.addressApproved) return;
  fail(
    `Nobody has approved sending the key "${credential.key}" to ${url.origin}. Read this provider with provider-api-register (operation "get", id "${customConfig.id}", scope "${customConfig.scope}"), then save the same settings again with operation "upsert", which asks for that approval.${customConfig.scope === "org" ? " An organization owner or admin has to do this." : ""}`,
    { errorCode: "provider_address_approval_required", statusCode: 403 },
  );
}

async function resolveCustomAuth(
  customConfig: CustomProviderConfig,
  runtime: ProviderApiRuntimeOptions,
  ctx: CredentialContext,
  args: ProviderApiRequestArgs,
): Promise<ResolvedAuth> {
  const auth = customConfig.auth;
  if (auth.type === "none") return emptyAuth();

  if (auth.type === "bearer") {
    const credential = await resolveRequiredCredentialByKey({
      provider: customConfig.id,
      key: auth.credentialKey,
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    return {
      headers: { Authorization: `Bearer ${credential.value}` },
      credentialSources: [omitCredentialValue(credential)],
      secretValues: [credential.value],
    };
  }

  if (auth.type === "basic") {
    const username = await resolveRequiredCredentialByKey({
      provider: customConfig.id,
      key: auth.usernameKey,
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    const password =
      auth.passwordKey === auth.usernameKey
        ? username
        : await resolveRequiredCredentialByKey({
            provider: customConfig.id,
            key: auth.passwordKey,
            ctx,
            runtime,
            connectionId: args.connectionId,
          });
    const encoded = Buffer.from(`${username.value}:${password.value}`).toString(
      "base64",
    );
    return {
      headers: { Authorization: `Basic ${encoded}` },
      credentialSources: [
        omitCredentialValue(username),
        ...(password.key === username.key
          ? []
          : [omitCredentialValue(password)]),
      ],
      secretValues: [username.value, password.value, encoded],
    };
  }

  if (auth.type === "api-key-header") {
    const credential = await resolveRequiredCredentialByKey({
      provider: customConfig.id,
      key: auth.credentialKey,
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    return {
      headers: { [auth.headerName]: credential.value },
      credentialSources: [omitCredentialValue(credential)],
      secretValues: [credential.value],
    };
  }

  return emptyAuth();
}

async function resolveRequiredCredentialByKey(options: {
  provider: string;
  key: string;
  ctx: CredentialContext;
  runtime: ProviderApiRuntimeOptions;
  connectionId?: string | null;
}): Promise<ProviderApiResolvedCredential> {
  const localCredentialSource =
    options.runtime.localCredentialSource ?? "app_local";
  const lookup: ProviderApiCredentialLookupOptions = {
    appId: options.runtime.appId,
    provider: options.provider,
    key: options.key,
    ctx: options.ctx,
    workspaceProvider: undefined,
    connectionId: options.connectionId,
    localCredentialSource,
  };
  const resolver =
    options.runtime.resolveCredential ?? defaultProviderApiCredentialResolver;
  const credential = withCredentialConnectionIdentity(
    await resolver(lookup),
    options.connectionId,
  );
  if (!credential?.value) {
    throw new CredentialUnavailableError("missing", {
      provider: options.provider,
      key: options.key,
    });
  }
  return credential;
}

function describeCustomAuth(auth: CustomProviderAuthKind): string {
  if (auth.type === "none") return "none";
  if (auth.type === "bearer") return "bearer";
  if (auth.type === "basic") return "basic";
  if (auth.type === "api-key-header")
    return `api-key-header:${auth.headerName}`;
  return "unknown";
}

function customProviderToCatalogEntry(config: CustomProviderConfig) {
  return {
    id: config.id,
    label: config.label,
    defaultBaseUrl: config.baseUrl,
    baseUrlCredentialKey: null,
    auth: describeCustomAuth(config.auth),
    credentialKeys: customProviderKeyNames(config.auth),
    docsUrls: config.docsUrls,
    specUrls: [] as string[],
    allowedHostSuffixes: config.allowedHostSuffixes,
    placeholders: [] as unknown[],
    defaultHeaders: config.defaultHeaders,
    examples: [] as unknown[],
    notes: config.notes ? [config.notes] : ([] as string[]),
    corpusRecipes: [] as unknown[],
    templateUses: [] as string[],
    custom: true,
  };
}

async function listProviderApiCatalogWithCustom(
  provider: ProviderApiId | string | undefined,
  options: {
    providerIds?: readonly (ProviderApiId | string)[];
    providerOverrides?: readonly ProviderApiConfig[];
  },
  runtime: ProviderApiRuntimeOptions,
): Promise<unknown[]> {
  const customConfigs = runtime.getCustomProviders
    ? await runtime.getCustomProviders()
    : [];

  if (provider) {
    if (isProviderApiId(provider)) {
      return listProviderApiCatalog(provider, options) as unknown[];
    }
    const custom = customConfigs.find((c) => c.id === provider);
    if (custom) return [customProviderToCatalogEntry(custom)];
    const known = [
      ...normalizeProviderIds(options.providerIds),
      ...customConfigs.map((c) => c.id),
    ];
    throw new Error(
      `Unknown provider "${provider}". Known providers: ${known.join(", ")}`,
    );
  }

  const builtInEntries = listProviderApiCatalog(
    undefined,
    options,
  ) as unknown[];
  const builtInIds = new Set(
    (options.providerIds ?? PROVIDER_API_IDS).map(String),
  );
  const customEntries = customConfigs
    .filter((c) => !builtInIds.has(c.id))
    .map(customProviderToCatalogEntry);
  return [...builtInEntries, ...customEntries];
}

async function resolveCustomProvider(
  id: string,
  runtime: ProviderApiRuntimeOptions,
): Promise<CustomProviderConfig | null> {
  if (!runtime.getCustomProviders) return null;
  const configs = await runtime.getCustomProviders();
  return configs.find((c) => c.id === id) ?? null;
}

async function listAllProviderIds(
  runtime: ProviderApiRuntimeOptions,
): Promise<string[]> {
  const builtIn = normalizeProviderIds(runtime.providerIds).map(String);
  if (!runtime.getCustomProviders) return builtIn;
  const custom = await runtime.getCustomProviders();
  return [...builtIn, ...custom.map((c) => c.id)];
}

async function assertProviderAllowedAsync(
  provider: string,
  runtime: ProviderApiRuntimeOptions,
): Promise<void> {
  if (isProviderApiId(provider)) {
    const allowed = normalizeProviderIds(runtime.providerIds);
    if (!allowed.includes(provider as ProviderApiId)) {
      throw new Error(`Provider API ${provider} is not enabled for this app.`);
    }
    return;
  }
  const custom = await resolveCustomProvider(provider, runtime);
  if (custom) return;
  const known = await listAllProviderIds(runtime);
  throw new Error(
    `Unknown provider "${provider}". Known providers: ${known.join(", ")}`,
  );
}

export async function defaultProviderApiCredentialResolver(
  options: ProviderApiCredentialLookupOptions,
): Promise<ProviderApiResolvedCredential | null> {
  if (options.workspaceProvider) {
    const result = await resolveWorkspaceConnectionCredentialForApp({
      appId: options.appId,
      provider: options.workspaceProvider,
      key: options.key,
      connectionId: options.connectionId,
      userEmail: options.ctx.userEmail,
      orgId: options.ctx.orgId,
      ...(options.ctx.credentialScope === "org"
        ? { credentialScope: "org" as const }
        : {}),
    });
    if (result.available && result.value) {
      return {
        key: result.provenance?.resolvedKey ?? result.key,
        value: result.value,
        source: "workspace_connection",
        provider: result.provider,
        connectionId: result.provenance?.connectionId,
        connectionLabel: result.provenance?.connectionLabel,
        scope:
          typeof result.provenance?.secretScope === "string"
            ? result.provenance.secretScope
            : undefined,
        ...(result.provenance?.secretScope === "user"
          ? { scopeId: options.ctx.userEmail }
          : result.provenance?.secretScope === "org" ||
              result.provenance?.secretScope === "workspace"
            ? { scopeId: options.ctx.orgId ?? undefined }
            : {}),
      };
    }
    // An explicit source is authoritative; a missing or revoked grant must
    // never be substituted by a generic user/org credential. A key the
    // connection simply does not hold is absent; any other status means the
    // selected connection itself cannot be used, which callers must not read as
    // "use the provider default".
    if (options.connectionId?.trim()) {
      if (result.status === "missing_ref") return null;
      throw new Error(
        `The selected workspace connection is not available (${result.status}).`,
      );
    }
  }

  const credential = await resolveCredentialDetailed(options.key, options.ctx);
  if (!credential) return null;
  return {
    key: options.key,
    value: credential.value,
    source: options.localCredentialSource,
    provider: options.provider,
    scope: credential.scope,
    scopeId: credential.scopeId,
  };
}

function normalizeProviderIds(
  providerIds?: readonly (ProviderApiId | string)[],
): ProviderApiId[] {
  if (!providerIds) return [...PROVIDER_API_IDS];
  const result: ProviderApiId[] = [];
  const seen = new Set<string>();
  for (const providerId of providerIds) {
    if (!isProviderApiId(providerId)) {
      throw new Error(`Unsupported provider API: ${providerId}`);
    }
    if (seen.has(providerId)) continue;
    seen.add(providerId);
    result.push(providerId);
  }
  return result;
}

function assertProviderAllowed(
  provider: ProviderApiId | string,
  providerIds?: readonly (ProviderApiId | string)[],
) {
  const allowed = normalizeProviderIds(providerIds);
  if (!allowed.includes(provider as ProviderApiId)) {
    throw new Error(`Provider API ${provider} is not enabled for this app.`);
  }
}

function describeAuth(auth: ProviderApiAuthKind): string {
  if (auth.type === "none") return "none";
  if (auth.type === "bearer") return "bearer";
  if (auth.type === "basic") return "basic";
  if (auth.type === "basic-raw") return "basic";
  if (auth.type === "api-key-header") return `api-key-header:${auth.header}`;
  if (auth.type === "google-service-account") return "google-service-account";
  if (auth.type === "oauth-bearer") return `oauth-bearer:${auth.oauthProvider}`;
  if (auth.type === "oauth-client-credentials") {
    return `oauth-client-credentials:${auth.workspaceProvider}`;
  }
  if (auth.type === "oauth-bearer-or-client-credentials") {
    return `oauth-bearer:${auth.oauthProvider}-or-oauth-client-credentials:${auth.workspaceProvider}`;
  }
  if (auth.type === "oauth-bearer-or-api-key-header") {
    return `oauth-bearer:${auth.oauthProvider}-or-api-key-header:${auth.header}:${(auth.fallbackKeys ?? [auth.key]).join(",")}`;
  }
  if (auth.type === "oauth-bearer-or-bearer-key") {
    return `oauth-bearer:${auth.oauthProvider}-or-bearer-key:${(auth.fallbackKeys ?? [auth.key]).join(",")}`;
  }
  if (auth.type === "oauth-bearer-or-basic") {
    return `oauth-bearer:${auth.oauthProvider}-or-basic:${auth.usernameKey}:${auth.passwordKey}`;
  }
  return "prometheus-basic-or-bearer";
}

function requireRuntimeCredentialContext(
  runtime: ProviderApiRuntimeOptions,
  credentialKey: string,
): CredentialContext {
  const ctx = runtime.getCredentialContext?.() ?? getCredentialContext();
  if (!ctx) {
    throw new Error(
      `Cannot resolve credential "${credentialKey}" outside an authenticated request context.`,
    );
  }
  return ctx;
}

async function resolveBaseUrl(
  config: ProviderApiConfig,
  runtime: ProviderApiRuntimeOptions,
  ctx: CredentialContext,
  args: ProviderApiRequestArgs,
): Promise<ResolvedProviderEndpoint> {
  const oauthEndpoint = await resolveWorkspaceOAuthBaseUrl(
    config,
    runtime,
    args,
  );
  if (oauthEndpoint) return oauthEndpoint;
  if (config.baseUrlConnectionConfigKey) {
    const auth = config.auth;
    const workspaceProvider =
      "workspaceProvider" in auth ? auth.workspaceProvider : undefined;
    if (!workspaceProvider) {
      throw new Error(
        `${config.label} connection URL configuration requires a workspace provider.`,
      );
    }
    const resolved = await resolveWorkspaceConnectionForApp({
      appId: runtime.appId,
      provider: workspaceProvider,
      connectionId: args.connectionId ?? undefined,
      requireConnected: true,
    });
    if (!resolved.available || !resolved.connection) {
      throw new Error(
        `${config.label} requires an available workspace connection.`,
      );
    }
    const configured =
      resolved.connection.config[config.baseUrlConnectionConfigKey];
    const value =
      typeof configured === "string" && configured.trim()
        ? configured.trim()
        : config.defaultBaseUrl;
    if (!value) {
      throw new Error(`${config.label} connection has no URL configured.`);
    }
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error(`${config.label} connection URL is invalid.`);
    }
    if (
      (config.requireHttps && url.protocol !== "https:") ||
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash ||
      url.pathname !== "/api/graphql" ||
      (config.baseUrlMustMatchAllowedHost &&
        !isAllowedProviderHost(url.hostname, config))
    ) {
      throw new Error(
        `${config.label} requests must use the HTTPS /api/graphql endpoint on a registered provider host suffix.`,
      );
    }
    return {
      url: value.replace(/\/+$/, ""),
      owner: workspaceConnectionEndpointOwner(resolved.connection),
    };
  }
  if (!config.baseUrlCredentialKey) {
    if (!config.defaultBaseUrl) {
      throw new Error(`${config.label} has no base URL configured.`);
    }
    return { url: config.defaultBaseUrl };
  }
  const auth = config.auth;
  const workspaceProvider =
    "workspaceProvider" in auth ? auth.workspaceProvider : undefined;
  const configured = await resolveCredentialResult({
    config,
    runtime,
    ctx,
    key: config.baseUrlCredentialKey,
    args,
    workspaceProvider,
  });
  const configuredUrl = configured?.value || config.defaultBaseUrl;
  if (!configuredUrl) {
    throw new Error(`${config.label} has no base URL configured.`);
  }
  const url = configuredUrl.replace(/\/+$/, "");
  if (
    !isValidProviderApiBaseUrlForConfig(config, url) ||
    (config.id === "sigma" && !normalizeSigmaDirectApiBaseUrl(url))
  ) {
    throw new Error(
      config.id === "sigma"
        ? `${config.label} API region is not supported.`
        : `${config.label} API base URL is invalid or must use the configured provider host or registered provider host suffix.`,
    );
  }
  return {
    url,
    ...(configured
      ? {
          owner: {
            scope: configured.scope ?? "unknown",
            scopeId: configured.scopeId,
            source: configured.source,
            connectionId: configured.connectionId,
          },
        }
      : {}),
  };
}

async function resolveWorkspaceOAuthBaseUrl(
  config: ProviderApiConfig,
  runtime: ProviderApiRuntimeOptions,
  args: ProviderApiRequestArgs,
): Promise<ResolvedProviderEndpoint | null> {
  const auth = config.auth;
  const workspaceProvider =
    auth.type === "oauth-bearer" ||
    auth.type === "oauth-bearer-or-api-key-header" ||
    auth.type === "oauth-bearer-or-bearer-key" ||
    auth.type === "oauth-bearer-or-basic" ||
    auth.type === "oauth-bearer-or-client-credentials"
      ? auth.workspaceProvider
      : undefined;
  if (
    workspaceProvider !== "jira" &&
    workspaceProvider !== "salesforce" &&
    workspaceProvider !== "sigma"
  ) {
    return null;
  }
  let resolved: Awaited<ReturnType<typeof resolveWorkspaceConnectionForApp>>;
  try {
    resolved = await resolveWorkspaceConnectionForApp({
      appId: runtime.appId,
      provider: workspaceProvider,
      connectionId: args.connectionId ?? undefined,
      requireConnected: true,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "Workspace connections require an authenticated user."
    ) {
      return null;
    }
    throw error;
  }
  if (
    workspaceProvider === "sigma" &&
    resolved.connection?.config.credentialMode === "oauth"
  ) {
    if (!resolved.available) {
      return throwWorkspaceConnectionRequired({
        runtime,
        provider: workspaceProvider,
        connectionId: args.connectionId,
        message: resolved.reason,
      });
    }
    const baseUrl = normalizeSigmaApiBaseUrl(
      String(resolved.connection.config.sigmaBaseUrl ?? ""),
    );
    if (!baseUrl) {
      throw new Error(
        "Sigma OAuth connection has an invalid API region. Reconnect it to continue.",
      );
    }
    return {
      url: baseUrl,
      owner: workspaceConnectionEndpointOwner(resolved.connection),
      credentialMode: "oauth",
    };
  }
  if (!resolved.available || !resolved.connection) return null;
  const connectionConfig = resolved.connection.config;
  if (connectionConfig.credentialMode !== "oauth") return null;
  const baseUrl =
    workspaceProvider === "salesforce"
      ? connectionConfig.salesforceInstanceUrl
      : connectionConfig.atlassianApiBaseUrl;
  if (typeof baseUrl !== "string" || !baseUrl.trim()) return null;
  if (workspaceProvider === "salesforce" && !isSalesforceInstanceUrl(baseUrl)) {
    return null;
  }
  return {
    url: baseUrl.replace(/\/+$/, ""),
    owner: workspaceConnectionEndpointOwner(resolved.connection),
  };
}

function workspaceConnectionEndpointOwner(
  connection: Pick<WorkspaceConnection, "id" | "ownerEmail" | "orgId">,
): CredentialEndpointOwner {
  return {
    scope: connection.orgId !== null ? "org" : "user",
    scopeId: connection.orgId ?? connection.ownerEmail,
    source: "workspace_connection",
    connectionId: connection.id,
  };
}

function isSalesforceInstanceUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      (host === "salesforce.com" || host.endsWith(".salesforce.com"))
    );
  } catch {
    return false;
  }
}

async function resolvePlaceholders(
  config: ProviderApiConfig,
  runtime: ProviderApiRuntimeOptions,
  ctx: CredentialContext,
  args: ProviderApiRequestArgs,
): Promise<Record<string, string>> {
  const placeholders: Record<string, string> = {};
  for (const placeholder of config.placeholders ?? []) {
    const value = await resolveCredentialValue({
      config,
      runtime,
      ctx,
      key: placeholder.credentialKey,
      args,
    });
    if (value) placeholders[placeholder.name] = value;
  }
  return placeholders;
}

async function resolveCredentialValue(options: {
  config: ProviderApiConfig;
  runtime: ProviderApiRuntimeOptions;
  ctx: CredentialContext;
  key: string;
  args: ProviderApiRequestArgs;
  workspaceProvider?: string;
}): Promise<string | undefined> {
  return (await resolveCredentialResult(options))?.value;
}

async function resolveCredentialResult(options: {
  config: ProviderApiConfig;
  runtime: ProviderApiRuntimeOptions;
  ctx: CredentialContext;
  key: string;
  args: ProviderApiRequestArgs;
  workspaceProvider?: string;
}): Promise<ProviderApiResolvedCredential | null> {
  return resolveOptionalCredential({
    provider: options.config.id,
    workspaceProvider: options.workspaceProvider,
    key: options.key,
    ctx: options.ctx,
    runtime: options.runtime,
    connectionId: options.args.connectionId,
  });
}

function substituteString(
  value: string,
  placeholders: Record<string, string>,
): string {
  let result = value;
  for (const [name, replacement] of Object.entries(placeholders)) {
    result = result.split(`{${name}}`).join(replacement);
  }
  return result;
}

function substituteUnknown(
  value: unknown,
  placeholders: Record<string, string>,
): unknown {
  if (typeof value === "string") return substituteString(value, placeholders);
  if (Array.isArray(value)) {
    return value.map((item) => substituteUnknown(item, placeholders));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        substituteUnknown(entry, placeholders),
      ]),
    );
  }
  return value;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function buildProviderUrl(options: {
  config: ProviderApiConfig;
  baseUrl: string;
  rawPath: string;
  query: unknown;
}): URL {
  const base = new URL(options.baseUrl);
  const rawPath = options.rawPath.trim();
  const url = /^https?:\/\//i.test(rawPath)
    ? new URL(rawPath)
    : new URL(joinProviderUrlPath(base, rawPath), base.origin);

  if (!isAllowedProviderUrl(url, base, options.config)) {
    throw new Error(
      `${options.config.label} API requests must stay on the configured provider host or registered provider host suffix.`,
    );
  }

  for (const [key, value] of queryEntries(options.query)) {
    url.searchParams.append(key, value);
  }

  return url;
}

function joinProviderUrlPath(base: URL, rawPath: string): string {
  const basePath = base.pathname.replace(/\/+$/, "");
  const providerPath = rawPath.replace(/^\/+/, "");
  if (!providerPath) return basePath || "/";
  const baseSegments = basePath.split("/").filter(Boolean);
  const providerSegments = providerPath.split("/").filter(Boolean);
  if (
    baseSegments.length > 0 &&
    providerSegments.length >= baseSegments.length &&
    baseSegments.every((segment, index) => segment === providerSegments[index])
  ) {
    return `/${providerPath}`;
  }
  return `${basePath}/${providerPath}`;
}

function isAllowedProviderUrl(
  url: URL,
  base: URL,
  config: ProviderApiConfig,
): boolean {
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (config.requireHttps && url.protocol !== "https:") return false;
  if (config.id === "gong") return url.origin === base.origin;
  return (
    url.origin === base.origin || isAllowedProviderHost(url.hostname, config)
  );
}

function isAllowedProviderHost(
  hostname: string,
  config: ProviderApiConfig,
): boolean {
  const host = hostname.toLowerCase();
  if (config.id === "gong") {
    // Gong assigns one tenant or region label before api.gong.io.
    return (
      host === "api.gong.io" ||
      /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.api\.gong\.io$/.test(host)
    );
  }
  return (config.allowedHostSuffixes ?? []).some((suffix) => {
    const normalized = suffix.toLowerCase().replace(/^\./, "");
    return host === normalized || host.endsWith(`.${normalized}`);
  });
}

function queryEntries(value: unknown): Array<[string, string]> {
  if (!value) return [];
  if (typeof value === "string") {
    const params = new URLSearchParams(value.replace(/^\?/, ""));
    return Array.from(params.entries());
  }
  if (typeof value !== "object" || Array.isArray(value)) return [];
  const entries: Array<[string, string]> = [];
  for (const [key, raw] of Object.entries(value)) {
    if (raw === undefined || raw === null) continue;
    if (Array.isArray(raw)) {
      for (const item of raw) entries.push([key, String(item)]);
    } else {
      entries.push([key, String(raw)]);
    }
  }
  return entries;
}

async function resolveAuth(
  config: ProviderApiConfig,
  runtime: ProviderApiRuntimeOptions,
  ctx: CredentialContext,
  args: ProviderApiRequestArgs,
  endpoint: ResolvedProviderEndpoint,
): Promise<ResolvedAuth> {
  const auth = config.auth;
  if (auth.type === "none") return emptyAuth();
  if (auth.type === "bearer") {
    const credential = await resolveAnyCredential({
      provider: config.id,
      workspaceProvider: auth.workspaceProvider,
      keys: auth.keys,
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    return {
      headers: { Authorization: `Bearer ${credential.value}` },
      credentialSources: [omitCredentialValue(credential)],
      secretValues: [credential.value],
    };
  }
  if (auth.type === "basic") {
    const username = await resolveRequiredCredential({
      provider: config.id,
      workspaceProvider: auth.workspaceProvider,
      key: auth.usernameKey,
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    const password =
      auth.passwordKey === auth.usernameKey
        ? username
        : await resolveRequiredCredential({
            provider: config.id,
            workspaceProvider: auth.workspaceProvider,
            key: auth.passwordKey,
            ctx,
            runtime,
            connectionId: args.connectionId,
          });
    const encoded = Buffer.from(`${username.value}:${password.value}`).toString(
      "base64",
    );
    return {
      headers: { Authorization: `Basic ${encoded}` },
      credentialSources: [
        omitCredentialValue(username),
        ...(password.key === username.key
          ? []
          : [omitCredentialValue(password)]),
      ],
      secretValues: [username.value, password.value, encoded],
    };
  }
  if (auth.type === "basic-raw") {
    const credential = await resolveRequiredCredential({
      provider: config.id,
      workspaceProvider: auth.workspaceProvider,
      key: auth.key,
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    const encoded = Buffer.from(credential.value).toString("base64");
    return {
      headers: { Authorization: `Basic ${encoded}` },
      credentialSources: [omitCredentialValue(credential)],
      secretValues: [credential.value, encoded],
    };
  }
  if (auth.type === "api-key-header") {
    const credential = await resolveRequiredCredential({
      provider: config.id,
      workspaceProvider: auth.workspaceProvider,
      key: auth.key,
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    return {
      headers: { [auth.header]: credential.value },
      credentialSources: [omitCredentialValue(credential)],
      secretValues: [credential.value],
    };
  }
  if (
    auth.type === "oauth-client-credentials" ||
    auth.type === "oauth-bearer-or-client-credentials"
  ) {
    if (
      auth.type === "oauth-bearer-or-client-credentials" &&
      endpoint.credentialMode === "oauth"
    ) {
      const oauthCredential = await resolveConnectionBoundOAuthBearerToken({
        auth: {
          type: "oauth-bearer",
          oauthProvider: auth.oauthProvider,
          tokenLabel: auth.tokenLabel,
          workspaceProvider: auth.workspaceProvider,
        },
        runtime,
        ctx,
        workspaceProvider: auth.workspaceProvider,
        connectionId: args.connectionId,
      });
      return {
        headers: { Authorization: `Bearer ${oauthCredential.value}` },
        credentialSources: [omitCredentialValue(oauthCredential)],
        secretValues: [oauthCredential.value],
      };
    }
    const clientId = await resolveRequiredCredential({
      provider: config.id,
      workspaceProvider: auth.workspaceProvider,
      key: auth.clientIdKey,
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    const clientSecret = await resolveRequiredCredential({
      provider: config.id,
      workspaceProvider: auth.workspaceProvider,
      key: auth.clientSecretKey,
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    if (endpoint.owner) {
      assertCredentialCanReachEndpoint(endpoint.owner, clientId, clientId.key);
      assertCredentialCanReachEndpoint(
        endpoint.owner,
        clientSecret,
        clientSecret.key,
      );
    }
    const tokenUrl = buildProviderUrl({
      config,
      baseUrl: endpoint.url,
      rawPath: auth.tokenPath,
      query: undefined,
    });
    if (await isBlockedExtensionUrlWithDns(tokenUrl.href)) {
      throw new Error(
        `Blocked private/internal provider URL: ${tokenUrl.href}`,
      );
    }
    const tokenResponse = await fetchWithTimeout(tokenUrl.href, {
      trackProviderMutation: false,
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: clientId.value,
        client_secret: clientSecret.value,
      }),
      timeoutMs: clampTimeout(args.timeoutMs),
      signal: args.signal,
      maxBytes: 16_384,
      secretValues: [clientId.value, clientSecret.value],
    });
    if (!tokenResponse.ok) {
      throw new Error(
        `${config.label} client-credentials exchange failed (HTTP ${tokenResponse.status}).`,
      );
    }
    const accessToken = asRecord(tokenResponse.json).access_token;
    if (typeof accessToken !== "string" || !accessToken.trim()) {
      throw new Error(`${config.label} did not return an access token.`);
    }
    return {
      headers: { Authorization: `Bearer ${accessToken}` },
      credentialSources: [
        omitCredentialValue(clientId),
        omitCredentialValue(clientSecret),
      ],
      secretValues: [clientId.value, clientSecret.value, accessToken],
    };
  }
  if (auth.type === "google-service-account") {
    if (
      auth.oauthProvider &&
      auth.workspaceProvider &&
      !(auth.workspaceProvider === "bigquery" && ctx.credentialScope === "org")
    ) {
      let oauthCredential: ProviderApiResolvedCredential | null;
      try {
        oauthCredential = await resolveOptionalConnectionBoundOAuthBearerToken({
          auth: {
            type: "oauth-bearer",
            oauthProvider: auth.oauthProvider,
            tokenLabel: "Google OAuth token",
            workspaceProvider: auth.workspaceProvider,
          },
          runtime,
          ctx,
          workspaceProvider: auth.workspaceProvider,
          connectionId: args.connectionId,
          accountId: args.accountId,
        });
      } catch (error) {
        if (
          auth.workspaceProvider !== "bigquery" ||
          !(error instanceof AgentConnectionRequiredError) ||
          error.provider !== "bigquery" ||
          error.reason !== "reauthorize"
        ) {
          throw error;
        }
        if (args.connectionId?.trim() || args.accountId?.trim()) {
          throw error;
        }
        oauthCredential = null;
      }
      if (oauthCredential) {
        return {
          headers: { Authorization: `Bearer ${oauthCredential.value}` },
          credentialSources: [omitCredentialValue(oauthCredential)],
          secretValues: [oauthCredential.value],
        };
      }
    }
    const token = await getGoogleServiceAccountToken(
      auth.scopes,
      runtime,
      ctx,
      {
        config,
        args,
        ...(auth.workspaceProvider
          ? { workspaceProvider: auth.workspaceProvider }
          : {}),
      },
    );
    return {
      headers: { Authorization: `Bearer ${token.token}` },
      credentialSources: [omitCredentialValue(token.credential)],
      secretValues: [token.token, token.credential.value],
    };
  }
  if (auth.type === "oauth-bearer") {
    const oauthProvider =
      runtime.oauthProviderOverrides?.[config.id] ?? auth.oauthProvider;
    const credential =
      auth.workspaceProvider &&
      (args.connectionId || config.requiresWorkspaceConnection)
        ? await resolveConnectionBoundOAuthBearerToken({
            auth: { ...auth, oauthProvider },
            runtime,
            ctx,
            workspaceProvider: auth.workspaceProvider,
            connectionId: args.connectionId,
            accountId: args.accountId,
          })
        : await resolveOAuthBearerToken({
            auth: { ...auth, oauthProvider },
            runtime,
            ctx,
            accountId: args.accountId,
            connectionId: args.connectionId,
          });
    return {
      headers: { Authorization: `Bearer ${credential.value}` },
      credentialSources: [omitCredentialValue(credential)],
      secretValues: [credential.value],
    };
  }
  if (auth.type === "oauth-bearer-or-api-key-header") {
    const explicitConnectionFallback =
      Boolean(args.connectionId?.trim()) && Boolean(runtime.resolveCredential);
    const resolvedFallback = explicitConnectionFallback
      ? await resolveHybridFallbackCredential({
          auth,
          config,
          runtime,
          ctx,
          args,
        })
      : null;
    if (resolvedFallback) {
      return {
        headers: { [auth.header]: resolvedFallback.value },
        credentialSources: [omitCredentialValue(resolvedFallback)],
        secretValues: [resolvedFallback.value],
      };
    }
    const workspaceCredential =
      await resolveOptionalConnectionBoundOAuthBearerToken({
        auth: {
          type: "oauth-bearer",
          oauthProvider: auth.oauthProvider,
          tokenLabel: auth.tokenLabel,
        },
        runtime,
        ctx,
        connectionId: args.connectionId,
        accountId: args.accountId,
        workspaceProvider: auth.workspaceProvider,
        allowUnbound: true,
      });
    if (workspaceCredential) {
      return {
        headers: { Authorization: `Bearer ${workspaceCredential.value}` },
        credentialSources: [omitCredentialValue(workspaceCredential)],
        secretValues: [workspaceCredential.value],
      };
    }
    if (!explicitConnectionFallback) {
      const resolvedFallback = await resolveHybridFallbackCredential({
        auth,
        config,
        runtime,
        ctx,
        args,
      });
      if (resolvedFallback) {
        return {
          headers: { [auth.header]: resolvedFallback.value },
          credentialSources: [omitCredentialValue(resolvedFallback)],
          secretValues: [resolvedFallback.value],
        };
      }
    }
    const credential = await resolveAnyCredential({
      provider: config.id,
      workspaceProvider: auth.workspaceProvider,
      keys: auth.fallbackKeys ?? [auth.key],
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    return {
      headers: { [auth.header]: credential.value },
      credentialSources: [omitCredentialValue(credential)],
      secretValues: [credential.value],
    };
  }
  if (auth.type === "oauth-bearer-or-bearer-key") {
    const explicitConnectionFallback =
      Boolean(args.connectionId?.trim()) && Boolean(runtime.resolveCredential);
    const resolvedFallback = explicitConnectionFallback
      ? await resolveHybridFallbackCredential({
          auth,
          config,
          runtime,
          ctx,
          args,
        })
      : null;
    if (resolvedFallback) {
      return {
        headers: { Authorization: `Bearer ${resolvedFallback.value}` },
        credentialSources: [omitCredentialValue(resolvedFallback)],
        secretValues: [resolvedFallback.value],
      };
    }
    const workspaceCredential =
      await resolveOptionalConnectionBoundOAuthBearerToken({
        auth: {
          type: "oauth-bearer",
          oauthProvider: auth.oauthProvider,
          tokenLabel: auth.tokenLabel,
        },
        runtime,
        ctx,
        connectionId: args.connectionId,
        accountId: args.accountId,
        workspaceProvider: auth.workspaceProvider,
        allowUnbound: true,
      });
    if (workspaceCredential) {
      return {
        headers: { Authorization: `Bearer ${workspaceCredential.value}` },
        credentialSources: [omitCredentialValue(workspaceCredential)],
        secretValues: [workspaceCredential.value],
      };
    }
    if (!explicitConnectionFallback) {
      const resolvedFallback = await resolveHybridFallbackCredential({
        auth,
        config,
        runtime,
        ctx,
        args,
      });
      if (resolvedFallback) {
        return {
          headers: { Authorization: `Bearer ${resolvedFallback.value}` },
          credentialSources: [omitCredentialValue(resolvedFallback)],
          secretValues: [resolvedFallback.value],
        };
      }
    }
    const credential = await resolveAnyCredential({
      provider: config.id,
      workspaceProvider: auth.workspaceProvider,
      keys: auth.fallbackKeys ?? [auth.key],
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    return {
      headers: { Authorization: `Bearer ${credential.value}` },
      credentialSources: [omitCredentialValue(credential)],
      secretValues: [credential.value],
    };
  }
  if (auth.type === "oauth-bearer-or-basic") {
    const workspaceCredential =
      await resolveOptionalConnectionBoundOAuthBearerToken({
        auth: {
          type: "oauth-bearer",
          oauthProvider: auth.oauthProvider,
          tokenLabel: auth.tokenLabel,
        },
        runtime,
        ctx,
        connectionId: args.connectionId,
        accountId: args.accountId,
        workspaceProvider: auth.workspaceProvider,
        allowUnbound: true,
      });
    if (workspaceCredential) {
      return {
        headers: { Authorization: `Bearer ${workspaceCredential.value}` },
        credentialSources: [omitCredentialValue(workspaceCredential)],
        secretValues: [workspaceCredential.value],
      };
    }
    const username = await resolveRequiredCredential({
      provider: config.id,
      workspaceProvider: auth.workspaceProvider,
      key: auth.usernameKey,
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    const password = await resolveRequiredCredential({
      provider: config.id,
      workspaceProvider: auth.workspaceProvider,
      key: auth.passwordKey,
      ctx,
      runtime,
      connectionId: args.connectionId,
    });
    const encoded = Buffer.from(`${username.value}:${password.value}`).toString(
      "base64",
    );
    return {
      headers: { Authorization: `Basic ${encoded}` },
      credentialSources: [
        omitCredentialValue(username),
        omitCredentialValue(password),
      ],
      secretValues: [username.value, password.value, encoded],
    };
  }

  const bearer = await resolveCredentialResult({
    config,
    runtime,
    ctx,
    key: "PROMETHEUS_BEARER_TOKEN",
    args,
  });
  if (bearer?.value) {
    return {
      headers: { Authorization: `Bearer ${bearer.value}` },
      credentialSources: [omitCredentialValue(bearer)],
      secretValues: [bearer.value],
    };
  }
  const username = await resolveCredentialResult({
    config,
    runtime,
    ctx,
    key: "PROMETHEUS_USERNAME",
    args,
  });
  const password = await resolveCredentialResult({
    config,
    runtime,
    ctx,
    key: "PROMETHEUS_PASSWORD",
    args,
  });
  if (username?.value && password?.value) {
    const encoded = Buffer.from(`${username.value}:${password.value}`).toString(
      "base64",
    );
    return {
      headers: { Authorization: `Basic ${encoded}` },
      credentialSources: [
        omitCredentialValue(username),
        omitCredentialValue(password),
      ],
      secretValues: [username.value, password.value, encoded],
    };
  }
  return emptyAuth();
}

function emptyAuth(): ResolvedAuth {
  return { headers: {}, credentialSources: [], secretValues: [] };
}

async function resolveHybridFallbackCredential(options: {
  auth:
    | Extract<ProviderApiAuthKind, { type: "oauth-bearer-or-api-key-header" }>
    | Extract<ProviderApiAuthKind, { type: "oauth-bearer-or-bearer-key" }>;
  config: ProviderApiConfig;
  runtime: ProviderApiRuntimeOptions;
  ctx: CredentialContext;
  args: ProviderApiRequestArgs;
}): Promise<ProviderApiResolvedCredential | null> {
  if (!options.runtime.resolveCredential) return null;
  return resolveOptionalCredential({
    provider: options.config.id,
    workspaceProvider: options.auth.workspaceProvider,
    key: options.auth.key,
    ctx: options.ctx,
    runtime: options.runtime,
    connectionId: options.args.connectionId,
  });
}

async function resolveAnyCredential(options: {
  provider: ProviderApiId;
  workspaceProvider: string | undefined;
  keys: readonly string[];
  ctx: CredentialContext;
  runtime: ProviderApiRuntimeOptions;
  connectionId?: string | null;
}): Promise<ProviderApiResolvedCredential> {
  for (const key of options.keys) {
    const credential = await resolveOptionalCredential({ ...options, key });
    if (credential?.value) return credential;
  }
  const scopeGap = await describeGenericScopeGap(options.keys, options);
  if (options.workspaceProvider && !scopeGap) {
    return throwWorkspaceConnectionRequired({
      runtime: options.runtime,
      provider: options.workspaceProvider,
      connectionId: options.connectionId,
      message: `${options.provider} requires an available workspace connection.`,
    });
  }
  throw new CredentialUnavailableError(
    "missing",
    {
      provider: options.provider,
      providerLabel: providerDisplayName(
        options.workspaceProvider ?? options.provider,
      ),
      key: options.keys[0],
    },
    `${options.provider} credential not configured. ` +
      `${scopeGap ? `${scopeGap} ` : ""}Tried: ${options.keys.join(", ")}`,
  );
}

async function resolveRequiredCredential(options: {
  provider: ProviderApiId;
  workspaceProvider: string | undefined;
  key: string;
  ctx: CredentialContext;
  runtime: ProviderApiRuntimeOptions;
  connectionId?: string | null;
}): Promise<ProviderApiResolvedCredential> {
  const credential = await resolveOptionalCredential(options);
  if (credential?.value) return credential;
  const scopeGap = await describeGenericScopeGap([options.key], options);
  if (options.workspaceProvider && !scopeGap) {
    return throwWorkspaceConnectionRequired({
      runtime: options.runtime,
      provider: options.workspaceProvider,
      connectionId: options.connectionId,
      message: `${options.provider} requires an available workspace connection.`,
    });
  }
  throw new CredentialUnavailableError(
    "missing",
    {
      provider: options.provider,
      providerLabel: providerDisplayName(
        options.workspaceProvider ?? options.provider,
      ),
      key: options.key,
    },
    scopeGap
      ? `${options.provider} credential not configured. ${scopeGap} Tried: ${options.key}`
      : undefined,
  );
}

async function describeGenericScopeGap(
  keys: readonly string[],
  options: {
    workspaceProvider: string | undefined;
    ctx: CredentialContext;
    connectionId?: string | null;
  },
): Promise<string | null> {
  if (options.workspaceProvider && options.connectionId?.trim()) return null;
  return (
    describeCredentialScopeGap(keys, options.ctx)
      // coercion-ok: only enriches an error we throw either way, never a success.
      .catch(() => null)
  );
}

async function resolveOptionalCredential(options: {
  provider: ProviderApiId;
  workspaceProvider: string | undefined;
  key: string;
  ctx: CredentialContext;
  runtime: ProviderApiRuntimeOptions;
  connectionId?: string | null;
}): Promise<ProviderApiResolvedCredential | null> {
  const localCredentialSource =
    options.runtime.localCredentialSource ?? "app_local";
  const lookup: ProviderApiCredentialLookupOptions = {
    appId: options.runtime.appId,
    provider: options.provider,
    key: options.key,
    ctx: options.ctx,
    workspaceProvider: options.workspaceProvider,
    connectionId: options.connectionId,
    localCredentialSource,
  };
  const credential = options.runtime.resolveCredential
    ? withCredentialConnectionIdentity(
        await options.runtime.resolveCredential(lookup),
        options.connectionId,
      )
    : await defaultProviderApiCredentialResolver(lookup);
  if (credential) {
    recordProviderCredentialSource(options.provider, credential, {
      connectionId: options.connectionId ?? null,
    });
  }
  return credential;
}

function withCredentialConnectionIdentity(
  credential: ProviderApiResolvedCredential | null,
  connectionId?: string | null,
): ProviderApiResolvedCredential | null {
  return credential?.source === "workspace_connection" &&
    !credential.connectionId &&
    connectionId
    ? { ...credential, connectionId }
    : credential;
}

function omitCredentialValue(
  credential: ProviderApiResolvedCredential,
): Omit<ProviderApiResolvedCredential, "value"> {
  const { value: _value, ...rest } = credential;
  return rest;
}

const googleServiceTokenCache = new Map<
  string,
  { token: string; expiresAt: number }
>();

const DEFAULT_GOOGLE_TOKEN_URI = "https://oauth2.googleapis.com/token";
const ALLOWED_GOOGLE_TOKEN_URI_HOSTS = new Set([
  "oauth2.googleapis.com",
  "accounts.google.com",
  "www.googleapis.com",
]);

async function resolveGoogleServiceAccountTokenUri(
  tokenUri: string | undefined,
): Promise<string> {
  const aud = tokenUri?.trim() || DEFAULT_GOOGLE_TOKEN_URI;
  let parsed: URL;
  try {
    parsed = new URL(aud);
  } catch {
    throw new Error(
      "Invalid or untrusted token_uri in service account credentials",
    );
  }
  if (parsed.protocol !== "https:") {
    throw new Error(
      "Invalid or untrusted token_uri in service account credentials",
    );
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !ALLOWED_GOOGLE_TOKEN_URI_HOSTS.has(host) ||
    (await isBlockedExtensionUrlWithDns(aud))
  ) {
    throw new Error(
      "Invalid or untrusted token_uri in service account credentials",
    );
  }
  return aud;
}

async function getGoogleServiceAccountToken(
  scopes: readonly string[],
  runtime: ProviderApiRuntimeOptions,
  ctx: CredentialContext,
  source: {
    config: ProviderApiConfig;
    args: ProviderApiRequestArgs;
    workspaceProvider?: string;
  },
): Promise<{ token: string; credential: ProviderApiResolvedCredential }> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    clampTimeout(source.args.timeoutMs),
  );
  const signal = source.args.signal
    ? AbortSignal.any([source.args.signal, controller.signal])
    : controller.signal;
  try {
    signal.throwIfAborted();
    // Resolve before consulting the cache so source revocation is observed on
    // every use. Cache identity includes exact credential material, never its
    // plaintext value, as well as actor, source and authorization scopes.
    const connectionId = source.args.connectionId?.trim();
    // Without an explicit connection the lookup is the one this exchange has
    // always made, through the gcloud provider's own credential order. Only a
    // selected connection binds the lookup to the requesting provider.
    const credential = await resolveCredentialResult(
      connectionId
        ? {
            config: source.config,
            runtime,
            ctx,
            key: "GOOGLE_APPLICATION_CREDENTIALS_JSON",
            args: source.args,
            ...(source.workspaceProvider
              ? { workspaceProvider: source.workspaceProvider }
              : {}),
          }
        : {
            config: getProviderApiConfig("gcloud", runtime.providerOverrides),
            runtime,
            ctx,
            key: "GOOGLE_APPLICATION_CREDENTIALS_JSON",
            args: { provider: "gcloud", path: "/", signal },
          },
    );
    if (
      connectionId &&
      (!credential?.value ||
        credential.source !== "workspace_connection" ||
        credential.connectionId !== connectionId)
    ) {
      throw new CredentialUnavailableError("missing", {
        provider: "Google",
        method: "service-account",
      });
    }
    if (!credential?.value) {
      throw new CredentialUnavailableError("missing", {
        provider: "Google",
        method: "service-account",
        key: "GOOGLE_APPLICATION_CREDENTIALS_JSON",
      });
    }
    signal.throwIfAborted();
    const credsJson = credential.value;
    const cacheKey = createHash("sha256")
      .update(
        JSON.stringify([
          runtime.appId,
          ctx.orgId ?? null,
          ctx.userEmail,
          ctx.credentialScope ?? null,
          source.config.id,
          connectionId ?? null,
          scopes,
          createHash("sha256").update(credsJson).digest("hex"),
        ]),
      )
      .digest("hex");
    const cached = googleServiceTokenCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt - 30_000)
      return { token: cached.token, credential };

    let creds: {
      type?: string;
      client_email?: string;
      private_key?: string;
      token_uri?: string;
    };
    try {
      creds = JSON.parse(credsJson) as typeof creds;
    } catch {
      throw new Error(
        "GOOGLE_APPLICATION_CREDENTIALS_JSON is not valid JSON. Upload a service account JSON key.",
      );
    }
    if (!creds.client_email || !creds.private_key) {
      throw new Error(
        "GOOGLE_APPLICATION_CREDENTIALS_JSON must be a service account JSON key.",
      );
    }

    const now = Math.floor(Date.now() / 1000);
    const aud = await resolveGoogleServiceAccountTokenUri(creds.token_uri);
    const jwt = await signRs256Jwt(
      {
        iss: creds.client_email,
        scope: scopes.join(" "),
        aud,
        iat: now,
        exp: now + 3600,
      },
      creds.private_key,
    );
    signal.throwIfAborted();
    const res = await fetch(aud, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt,
      }),
      signal,
    });
    if (!res.ok) {
      throw new Error(`Google OAuth error ${res.status}: ${await res.text()}`);
    }
    const data: unknown = await res.json();
    // A token whose request was cancelled while its body was read is never cached.
    signal.throwIfAborted();
    if (
      !isPlainRecord(data) ||
      "error" in data ||
      typeof data.access_token !== "string" ||
      !data.access_token ||
      /\s/u.test(data.access_token) ||
      (data.expires_in !== undefined &&
        (typeof data.expires_in !== "number" ||
          !Number.isSafeInteger(data.expires_in) ||
          data.expires_in <= 0))
    ) {
      throw new Error("Google OAuth returned an invalid token response.");
    }
    const expiresAt = Date.now() + (data.expires_in ?? 3600) * 1000;
    if (!Number.isSafeInteger(expiresAt))
      throw new Error("Google OAuth returned an invalid token response.");
    for (const [key, entry] of googleServiceTokenCache) {
      if (entry.expiresAt <= Date.now()) googleServiceTokenCache.delete(key);
    }
    googleServiceTokenCache.set(cacheKey, {
      token: data.access_token,
      expiresAt,
    });
    return { token: data.access_token, credential };
  } finally {
    clearTimeout(timeout);
  }
}

async function resolveOAuthBearerToken(options: {
  auth: Extract<ProviderApiAuthKind, { type: "oauth-bearer" }>;
  runtime: ProviderApiRuntimeOptions;
  ctx: CredentialContext;
  accountId?: string | null;
  ownerEmail?: string | null;
  salesforceLoginUrl?: string | null;
  connectionId?: string | null;
  requiredScopes?: readonly string[];
}): Promise<ProviderApiResolvedCredential> {
  if (credentialUseLedgerOrgCredentialsOnly()) {
    throw new Error(
      `${options.auth.tokenLabel} comes from a person's OAuth account, which a run shared with the org doesn't use.`,
    );
  }
  const ownerEmail = options.ownerEmail?.trim() || options.ctx.userEmail;
  const requestedAccountId = options.accountId?.trim();
  const accounts = await listOAuthAccountsByOwner(
    options.auth.oauthProvider,
    ownerEmail,
  );
  const eligibleAccounts = accounts.filter(
    (entry) =>
      options.connectionId ||
      !(entry.tokens as OAuthTokens).personalProviderOAuth,
  );
  const account = requestedAccountId
    ? eligibleAccounts.find((entry) => entry.accountId === requestedAccountId)
    : eligibleAccounts[0];
  if (
    !account &&
    options.auth.oauthProvider === "google_sheets" &&
    requestedAccountId &&
    options.connectionId?.trim()
  ) {
    const legacyAccounts = await listOAuthAccountsByOwner("google", ownerEmail);
    const legacyAccount = legacyAccounts.find(
      (entry) => entry.accountId === requestedAccountId,
    );
    const legacyTokens = legacyAccount?.tokens as OAuthTokens | undefined;
    const legacyAccessToken =
      legacyTokens?.access_token ?? legacyTokens?.accessToken;
    const legacyExpiresAt =
      legacyTokens?.expiry_date ?? legacyTokens?.expiresAt;
    const legacyRefreshToken =
      legacyTokens?.refresh_token ?? legacyTokens?.refreshToken;
    const legacyScopes = new Set(
      typeof legacyTokens?.scope === "string"
        ? legacyTokens.scope.split(/[\s,]+/).filter(Boolean)
        : [],
    );
    if (
      legacyAccount &&
      legacyTokens &&
      typeof legacyAccessToken === "string" &&
      legacyAccessToken &&
      hasIsolatedGoogleSheetsScopes(legacyScopes) &&
      typeof legacyExpiresAt === "number" &&
      Number.isFinite(legacyExpiresAt) &&
      (legacyExpiresAt > Date.now() + 60_000 ||
        (typeof legacyRefreshToken === "string" && legacyRefreshToken))
    ) {
      let accessToken = legacyAccessToken;
      if (legacyExpiresAt <= Date.now() + 60_000) {
        try {
          accessToken = await getValidOAuthAccessToken({
            oauthProvider: "google",
            accountId: legacyAccount.accountId,
            ownerEmail,
            tokens: legacyTokens,
            preserveTokensOnPermanentFailure: true,
          });
        } catch (error) {
          if (!isPermanentGoogleOAuthRefreshFailure(error)) throw error;
          return throwWorkspaceConnectionRequired({
            runtime: options.runtime,
            provider: options.auth.workspaceProvider ?? "google_sheets",
            connectionId: options.connectionId,
            message:
              "Google Sheets needs to be reconnected because its Google authorization has expired.",
            reason: "reauthorize",
          });
        }
      }
      return {
        key: "GOOGLE_OAUTH_TOKEN",
        value: accessToken,
        source: "oauth_token",
        provider: "google",
        accountId: legacyAccount.accountId,
        accountLabel: legacyAccount.displayName,
      };
    }
    return throwWorkspaceConnectionRequired({
      runtime: options.runtime,
      provider: options.auth.workspaceProvider ?? "google_sheets",
      connectionId: options.connectionId,
      message:
        "Google Sheets needs to be reconnected because its saved access token is missing, expired, or lacks file-level access.",
      reason: "reauthorize",
    });
  }
  if (!account) {
    if (accounts.length === 0) {
      if (options.auth.workspaceProvider) {
        return throwWorkspaceConnectionRequired({
          runtime: options.runtime,
          provider: options.auth.workspaceProvider,
          connectionId: options.connectionId,
          message: `${options.auth.tokenLabel} requires an available workspace connection.`,
          ...(options.auth.oauthProvider === "google_sheets" &&
          options.connectionId
            ? { reason: "reauthorize" as const }
            : {}),
        });
      }
      throw new CredentialUnavailableError("missing", {
        provider: options.auth.oauthProvider,
        providerLabel: providerDisplayName(
          options.auth.workspaceProvider ?? options.auth.oauthProvider,
        ),
        method: "oauth",
        grantType: "user",
        secretScope: "user",
      });
    }
    throw new CredentialUnavailableError(
      "missing",
      {
        provider: options.auth.oauthProvider,
        providerLabel: providerDisplayName(
          options.auth.workspaceProvider ?? options.auth.oauthProvider,
        ),
        method: "oauth",
        grantType: "user",
        secretScope: "user",
      },
      `${options.auth.tokenLabel} account ${requestedAccountId} is not connected for you. Connect it, or pick one of your connected accounts.`,
    );
  }
  const tokens = account.tokens as OAuthTokens;
  if (
    options.requiredScopes?.some(
      (scope) => !oauthTokenScopes(tokens).includes(scope),
    )
  ) {
    return throwWorkspaceConnectionRequired({
      runtime: options.runtime,
      provider: options.auth.oauthProvider,
      connectionId: options.connectionId ?? null,
      message: credentialUnavailableMessage("insufficient-scope", {
        providerLabel: providerDisplayName(
          options.auth.workspaceProvider ?? options.auth.oauthProvider,
        ),
        method: "oauth",
        secretScope: "user",
      }),
      reason: "reauthorize",
    });
  }
  const preserveSharedGoogleGrant =
    options.auth.oauthProvider === "google" &&
    Boolean(options.auth.workspaceProvider);
  let token: string;
  try {
    const verification = preserveSharedGoogleGrant
      ? verificationAccessToken(
          options.auth.workspaceProvider,
          options.ctx.userEmail,
          ownerEmail,
          account.accountId,
          options.requiredScopes,
        )
      : undefined;
    token =
      verification ??
      (await getValidOAuthAccessToken({
        oauthProvider: options.auth.oauthProvider,
        accountId: account.accountId,
        ownerEmail,
        tokens,
        ...(options.requiredScopes
          ? { requiredScopes: options.requiredScopes }
          : {}),
        preserveTokensOnPermanentFailure: preserveSharedGoogleGrant,
        ...(options.salesforceLoginUrl !== undefined
          ? { salesforceLoginUrl: options.salesforceLoginUrl }
          : {}),
      }));
  } catch (error) {
    if (error instanceof PersonalOAuthReauthorizationError) {
      return throwWorkspaceConnectionRequired({
        runtime: options.runtime,
        provider: options.auth.oauthProvider,
        connectionId: options.connectionId ?? null,
        message: error.message,
        reason: "reauthorize",
        cause: error,
      });
    }
    if (
      preserveSharedGoogleGrant &&
      options.auth.workspaceProvider &&
      isPermanentGoogleOAuthRefreshFailure(error)
    ) {
      return throwWorkspaceConnectionRequired({
        runtime: options.runtime,
        provider: options.auth.workspaceProvider,
        connectionId: options.connectionId,
        message: `${options.auth.tokenLabel} requires an available workspace connection.`,
        reason: "reauthorize",
      });
    }
    throw error;
  }
  return {
    key: `${options.auth.oauthProvider.toUpperCase()}_OAUTH_TOKEN`,
    value: token,
    source: "oauth_token",
    provider: options.auth.oauthProvider,
    accountId: account.accountId,
    accountLabel: account.displayName,
  };
}

async function resolveConnectionBoundOAuthBearerToken(options: {
  auth: Extract<ProviderApiAuthKind, { type: "oauth-bearer" }>;
  runtime: ProviderApiRuntimeOptions;
  ctx: CredentialContext;
  workspaceProvider: string;
  connectionId?: string | null;
  accountId?: string | null;
}): Promise<ProviderApiResolvedCredential> {
  const credential =
    await resolveOptionalConnectionBoundOAuthBearerToken(options);
  if (credential) return credential;
  return throwWorkspaceConnectionRequired({
    runtime: options.runtime,
    provider: options.workspaceProvider,
    connectionId: options.connectionId,
    message: `${options.auth.tokenLabel} requires an available workspace connection.`,
  });
}

async function throwWorkspaceConnectionRequired(options: {
  runtime: ProviderApiRuntimeOptions;
  provider: string;
  connectionId?: string | null;
  message: string;
  reason?: "connect" | "grant" | "reauthorize";
  cause?: CredentialUnavailableError;
}): Promise<never> {
  let reason: "connect" | "grant" | "reauthorize" = options.reason ?? "connect";
  const resolved = await resolveWorkspaceConnectionForApp({
    appId: options.runtime.appId,
    provider: options.provider,
    connectionId: options.connectionId?.trim() || undefined,
    includeDisabled: true,
    requireConnected: false,
  });
  if (
    !options.reason &&
    resolved.connection &&
    resolved.appAccess?.available === false
  ) {
    reason = "grant";
  } else if (
    !options.reason &&
    resolved.connection &&
    resolved.connection.status !== "connected"
  ) {
    reason = "reauthorize";
  }
  const connectionProvider = getWorkspaceConnectionProvider(options.provider);
  const error = new AgentConnectionRequiredError(options.message, {
    provider: options.provider,
    reason,
    appId: options.runtime.appId,
    ...(connectionProvider
      ? {
          source: {
            id: options.provider,
            kind: "workspace_connection",
            label: connectionProvider.label,
          },
        }
      : {}),
  });
  if (options.cause) {
    Object.assign(error, {
      cause: options.cause,
      details: options.cause.details,
    });
  }
  throw error;
}

async function resolveOptionalConnectionBoundOAuthBearerToken(options: {
  auth: Extract<ProviderApiAuthKind, { type: "oauth-bearer" }>;
  runtime: ProviderApiRuntimeOptions;
  ctx: CredentialContext;
  workspaceProvider: string;
  connectionId?: string | null;
  accountId?: string | null;
  allowUnbound?: boolean;
  requiredScopes?: readonly string[];
}): Promise<ProviderApiResolvedCredential | null> {
  const requestedConnectionId = options.connectionId?.trim();
  const requestedAccountId = options.accountId?.trim();
  let resolved: Awaited<ReturnType<typeof resolveWorkspaceConnectionForApp>>;
  try {
    resolved = await resolveWorkspaceConnectionForApp({
      appId: options.runtime.appId,
      provider: options.workspaceProvider,
      connectionId: requestedConnectionId,
      accountId: requestedAccountId,
      ...(isOwnerBoundOAuthProvider(options.workspaceProvider)
        ? { connectionOwnerEmail: options.ctx.userEmail }
        : {}),
      requireConnected: true,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "Workspace connections require an authenticated user."
    ) {
      if (requestedConnectionId || requestedAccountId) {
        return throwWorkspaceConnectionRequired({
          runtime: options.runtime,
          provider: options.workspaceProvider,
          connectionId: requestedConnectionId,
          message: "Sign in to use the selected workspace connection.",
        });
      }
      return null;
    }
    throw error;
  }
  if (!resolved.available || !resolved.connection) {
    if (requestedConnectionId || requestedAccountId) {
      return throwWorkspaceConnectionRequired({
        runtime: options.runtime,
        provider: options.workspaceProvider,
        connectionId: requestedConnectionId,
        message: resolved.reason,
      });
    }
    return null;
  }
  if (
    options.workspaceProvider === "google_sheets" &&
    !resolved.connection.scopes.includes(GOOGLE_SHEETS_DRIVE_SCOPE)
  ) {
    return throwWorkspaceConnectionRequired({
      runtime: options.runtime,
      provider: options.workspaceProvider,
      connectionId: requestedConnectionId,
      message:
        "Google Sheets needs to be reconnected to grant file-level access.",
      reason: "reauthorize",
    });
  }
  const connection = resolved.connection;
  const personal = isPersonalProviderConnection(connection);
  if (personal && !requestedConnectionId && !requestedAccountId) return null;
  if (personal && (!requestedConnectionId || !options.requiredScopes?.length)) {
    return throwWorkspaceConnectionRequired({
      runtime: options.runtime,
      provider: options.workspaceProvider,
      connectionId: requestedConnectionId ?? null,
      message:
        "Personal OAuth requires a selected connection and operation scopes.",
    });
  }
  if (
    (personal &&
      (connection.config.workspaceConnectionScope !== "user" ||
        options.ctx.credentialScope === "org" ||
        connection.ownerEmail.toLowerCase() !==
          options.ctx.userEmail.toLowerCase() ||
        connection.orgId !== options.ctx.orgId)) ||
    options.requiredScopes?.some(
      (scope) =>
        !connection.scopes.includes(scope) ||
        (connection.explicitGrant &&
          !connection.explicitGrant.scopes.includes(scope)),
    )
  ) {
    return throwWorkspaceConnectionRequired({
      runtime: options.runtime,
      provider: options.workspaceProvider,
      connectionId: requestedConnectionId ?? null,
      message: `${options.auth.tokenLabel} is unavailable for this scope.`,
    });
  }
  const requiredScopes = personal
    ? [...new Set([...connection.scopes, ...(options.requiredScopes ?? [])])]
    : options.requiredScopes;
  const connectionAccountId = resolved.connection.accountId?.trim();
  if (!connectionAccountId) {
    if (options.allowUnbound) return null;
    throw new Error(
      `${options.auth.tokenLabel} workspace connection ${resolved.connection.id} is missing its OAuth account binding.`,
    );
  }
  if (requestedAccountId && requestedAccountId !== connectionAccountId) {
    throw new Error(
      `${options.auth.tokenLabel} account binding does not match the requested workspace connection.`,
    );
  }
  const credential = await resolveOAuthBearerToken({
    auth: options.auth,
    runtime: options.runtime,
    ctx: options.ctx,
    accountId: connectionAccountId,
    ownerEmail: resolved.connection.ownerEmail,
    connectionId: resolved.connection.id,
    requiredScopes,
    salesforceLoginUrl:
      options.auth.oauthProvider === "salesforce" &&
      typeof resolved.connection.config?.salesforceLoginUrl === "string"
        ? resolved.connection.config.salesforceLoginUrl
        : null,
  });
  const endpointOwner = workspaceConnectionEndpointOwner(resolved.connection);
  return {
    ...credential,
    scope: personal ? "user" : endpointOwner.scope,
    scopeId: personal ? connection.ownerEmail : endpointOwner.scopeId,
    connectionId: endpointOwner.connectionId,
    connectionLabel: resolved.connection.label,
  };
}

function isPersonalProviderConnection(connection: {
  config?: WorkspaceConnection["config"];
}): boolean {
  return connection.config?.personalProviderOAuth === true;
}

function isPermanentGoogleOAuthRefreshFailure(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const oauthError = (error as { oauthError?: unknown }).oauthError;
  return (
    typeof oauthError === "string" &&
    PERMANENT_GOOGLE_OAUTH_REFRESH_ERRORS.has(oauthError)
  );
}

async function getValidOAuthAccessToken(options: {
  oauthProvider: string;
  accountId: string;
  ownerEmail: string;
  tokens: OAuthTokens;
  requiredScopes?: readonly string[];
  preserveTokensOnPermanentFailure?: boolean;
  salesforceLoginUrl?: string | null;
}): Promise<string> {
  if (
    options.tokens.personalProviderOAuth &&
    (options.oauthProvider === "slack" || options.oauthProvider === "zoom")
  ) {
    return resolvePersonalProviderOAuthAccess({
      ...options,
      provider: options.oauthProvider,
    });
  }
  const accessToken =
    options.tokens.access_token ?? options.tokens.accessToken ?? "";
  if (!accessToken) {
    throw new CredentialUnavailableError("missing", {
      provider: options.oauthProvider,
      providerLabel: providerDisplayName(options.oauthProvider),
      method: "oauth",
    });
  }
  const expiresAt = options.tokens.expiry_date ?? options.tokens.expiresAt;
  if (
    !expiresAt ||
    !Number.isFinite(expiresAt) ||
    expiresAt > Date.now() + 60_000
  ) {
    return accessToken;
  }

  const refreshToken =
    options.tokens.refresh_token ?? options.tokens.refreshToken;
  if (!refreshToken) {
    if (options.oauthProvider === "zoom" && expiresAt <= Date.now()) {
      throw new CredentialUnavailableError("expired", {
        provider: "zoom",
        providerLabel: "Zoom",
        method: "oauth",
      });
    }
    return accessToken;
  }
  if (
    options.oauthProvider === "google" ||
    options.oauthProvider === "google-docs" ||
    options.oauthProvider === "google_sheets"
  ) {
    return refreshGoogleOAuthToken(options, refreshToken);
  }
  if (options.oauthProvider === "figma") {
    return refreshFigmaOAuthToken(options, refreshToken);
  }
  if (options.oauthProvider === "notion") {
    return refreshNotionOAuthToken(options, refreshToken);
  }
  if (options.oauthProvider === "github") {
    return refreshGitHubOAuthToken(options, refreshToken);
  }
  if (options.oauthProvider === "hubspot") {
    return refreshHubSpotOAuthToken(options, refreshToken);
  }
  if (options.oauthProvider === "salesforce") {
    return refreshSalesforceOAuthToken(options, refreshToken);
  }
  if (options.oauthProvider === "jira") {
    return refreshJiraOAuthToken(options, refreshToken);
  }
  if (options.oauthProvider === "sentry") {
    return refreshSentryOAuthToken(options, refreshToken);
  }
  if (options.oauthProvider === "sigma") {
    return refreshSigmaOAuthToken(options);
  }
  if (options.oauthProvider === "zoom") {
    return refreshZoomOAuthToken(options, refreshToken);
  }
  throw new CredentialUnavailableError("expired", {
    provider: options.oauthProvider,
    providerLabel: providerDisplayName(options.oauthProvider),
    method: "oauth",
  });
}

class PersonalOAuthReauthorizationError extends CredentialUnavailableError {
  constructor(
    reason: CredentialUnavailableReason,
    provider: string,
    label: string,
    upstreamCode?: string,
  ) {
    super(
      reason,
      {
        provider,
        providerLabel: label,
        method: "oauth",
        grantType: "user",
        secretScope: "user",
      },
      undefined,
      { causeCode: upstreamCode && `${provider}: ${upstreamCode}` },
    );
  }
}

function oauthTokenScopes(tokens: OAuthTokens): string[] {
  return typeof tokens.scope === "string"
    ? tokens.scope.split(/[\s,]+/).filter(Boolean)
    : [];
}

async function resolvePersonalProviderOAuthAccess(options: {
  provider: "slack" | "zoom";
  accountId: string;
  ownerEmail: string;
  tokens: OAuthTokens;
  requiredScopes?: readonly string[];
}): Promise<string> {
  const slack = options.provider === "slack";
  const label = slack ? "Slack" : "Zoom";
  const shouldRefresh = (tokens: OAuthTokens, now: number) =>
    typeof tokens.expiry_date === "number" &&
    tokens.expiry_date <= now + 60_000;
  const tokens = shouldRefresh(options.tokens, Date.now())
    ? await resolveOAuthTokenBundleAccess<OAuthTokens>(
        {
          provider: options.provider,
          accountId: options.accountId,
          resource: "provider-api",
          owner: { scope: "user", id: options.ownerEmail },
        },
        {
          storageOwner: options.ownerEmail,
          shouldRefresh,
          refresh: async (stored) => {
            const refreshToken = stored.refresh_token;
            if (!refreshToken)
              throw new PersonalOAuthReauthorizationError(
                "expired",
                options.provider,
                label,
              );
            const prefix = options.provider.toUpperCase();
            const [clientId, clientSecret] = await Promise.all([
              resolveSecret(`${prefix}_CLIENT_ID`),
              resolveSecret(`${prefix}_CLIENT_SECRET`),
            ]);
            if (!clientId || !clientSecret) {
              throw oauthClientMissing(prefix, label, [
                [
                  [`${prefix}_CLIENT_ID`, clientId],
                  [`${prefix}_CLIENT_SECRET`, clientSecret],
                ],
              ]);
            }
            const { response, data } = await fetchBoundedOAuthRefreshJson<{
              ok?: boolean;
              access_token?: string;
              refresh_token?: string;
              expires_in?: number;
              token_type?: string;
              scope?: string;
              error?: string;
              reason?: string;
            }>(
              slack
                ? "https://slack.com/api/oauth.v2.access"
                : "https://zoom.us/oauth/token",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/x-www-form-urlencoded",
                  ...(slack
                    ? {}
                    : {
                        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
                      }),
                },
                redirect: "error",
                body: new URLSearchParams({
                  grant_type: "refresh_token",
                  refresh_token: refreshToken,
                  ...(slack
                    ? { client_id: clientId, client_secret: clientSecret }
                    : {}),
                }),
              },
              label,
            );
            const refusal = [
              "invalid_grant",
              "invalid_refresh_token",
              "token_revoked",
            ].find((code) => data.error === code || data.reason === code);
            if (refusal) {
              throw new PersonalOAuthReauthorizationError(
                "revoked",
                options.provider,
                label,
                refusal,
              );
            }
            const { expires_in: expiresIn } = data;
            if (
              !response.ok ||
              (slack && (data.ok !== true || data.token_type !== "user")) ||
              typeof data.access_token !== "string" ||
              !data.access_token ||
              typeof data.refresh_token !== "string" ||
              !data.refresh_token ||
              typeof expiresIn !== "number" ||
              !Number.isFinite(expiresIn) ||
              expiresIn <= 0
            ) {
              throw new Error(
                `${label} OAuth refresh failed (${response.status}).`,
              );
            }
            return {
              ...stored,
              access_token: data.access_token,
              refresh_token: data.refresh_token,
              expiry_date: Date.now() + expiresIn * 1_000,
              ...(data.scope === undefined ? {} : { scope: data.scope }),
            };
          },
        },
      )
    : options.tokens;
  const accessToken = tokens.access_token;
  const heldScopes = oauthTokenScopes(tokens);
  if (
    !tokens.personalProviderOAuth ||
    !accessToken ||
    (!slack && !Number.isFinite(tokens.expiry_date)) ||
    (tokens.expiry_date !== undefined &&
      (!Number.isFinite(tokens.expiry_date) ||
        tokens.expiry_date <= Date.now())) ||
    !heldScopes.length
  ) {
    throw new PersonalOAuthReauthorizationError(
      "expired",
      options.provider,
      label,
    );
  }
  if (options.requiredScopes?.some((scope) => !heldScopes.includes(scope))) {
    throw new PersonalOAuthReauthorizationError(
      "insufficient-scope",
      options.provider,
      label,
    );
  }
  const { response, data } = await fetchBoundedOAuthRefreshJson<{
    ok?: boolean;
    id?: string;
    error?: string;
  }>(
    slack
      ? "https://slack.com/api/auth.test"
      : "https://api.zoom.us/v2/users/me",
    {
      method: slack ? "POST" : "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
      redirect: "error",
    },
    label,
  );
  if (
    response.status === 401 ||
    (slack &&
      [
        "invalid_auth",
        "token_revoked",
        "token_expired",
        "account_inactive",
      ].some((code) => data.error === code))
  ) {
    throw new PersonalOAuthReauthorizationError(
      slack && data.error === "token_expired"
        ? "expired"
        : slack &&
            (data.error === "token_revoked" ||
              data.error === "account_inactive")
          ? "revoked"
          : "rejected",
      options.provider,
      label,
      slack && data.error ? data.error : `HTTP ${response.status}`,
    );
  }
  if (
    !response.ok ||
    (slack ? data.ok !== true : typeof data.id !== "string" || !data.id)
  ) {
    throw new Error(
      `${label} OAuth credential could not be validated (${response.status}).`,
    );
  }
  return accessToken;
}

async function refreshSigmaOAuthToken(options: {
  oauthProvider: string;
  accountId: string;
  ownerEmail: string;
  tokens: OAuthTokens;
}): Promise<string> {
  const tokens = await resolveOAuthTokenBundleAccess<OAuthTokens>(
    {
      provider: options.oauthProvider,
      accountId: options.accountId,
      resource: "provider-api",
      owner: { scope: "user", id: options.ownerEmail },
    },
    {
      storageOwner: options.ownerEmail,
      shouldRefresh: (stored, now) => {
        const expiresAt = stored.expiry_date ?? stored.expiresAt;
        return Boolean(
          expiresAt && Number.isFinite(expiresAt) && expiresAt <= now + 60_000,
        );
      },
      refresh: refreshSigmaOAuthTokenBundle,
    },
  );
  const accessToken = tokens.access_token ?? tokens.accessToken;
  if (typeof accessToken !== "string" || !accessToken) {
    throw new CredentialUnavailableError("missing", {
      provider: "sigma",
      providerLabel: "Sigma",
      method: "client-credentials",
      secretScope: "org",
    });
  }
  return accessToken;
}

async function refreshSigmaOAuthTokenBundle(
  tokens: OAuthTokens,
): Promise<OAuthTokens> {
  const refreshToken = tokens.refresh_token ?? tokens.refreshToken;
  if (typeof refreshToken !== "string" || !refreshToken) {
    throw new Error("Sigma OAuth connection has no refresh token.");
  }
  const apiBaseUrl = normalizeSigmaApiBaseUrl(tokens.sigma_api_base_url ?? "");
  const clientId = tokens.sigma_client_id?.trim();
  const tokenUrl = tokens.sigma_token_url;
  const authMethod = tokens.sigma_token_endpoint_auth_method;
  if (!apiBaseUrl || !clientId || !tokenUrl) {
    throw new Error(
      "Sigma OAuth connection is missing its refresh configuration.",
    );
  }
  let parsedTokenUrl: URL;
  try {
    parsedTokenUrl = new URL(tokenUrl);
  } catch {
    throw new Error("Sigma OAuth token endpoint is invalid.");
  }
  if (
    parsedTokenUrl.protocol !== "https:" ||
    parsedTokenUrl.origin !== apiBaseUrl
  ) {
    throw new Error("Sigma OAuth token endpoint is outside its API region.");
  }
  if (
    authMethod !== "none" &&
    authMethod !== "client_secret_basic" &&
    authMethod !== "client_secret_post"
  ) {
    throw new Error("Sigma OAuth token endpoint authentication is invalid.");
  }
  const fields = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: clientId,
    refresh_token: refreshToken,
  });
  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
  };
  const clientSecret = tokens.sigma_client_secret;
  if (authMethod === "client_secret_basic") {
    if (!clientSecret) {
      throw new Error(
        "Sigma OAuth client secret is missing for token refresh.",
      );
    }
    headers.Authorization = `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`;
  } else if (authMethod === "client_secret_post") {
    if (!clientSecret) {
      throw new Error(
        "Sigma OAuth client secret is missing for token refresh.",
      );
    }
    fields.set("client_secret", clientSecret);
  }
  const { response, data } = await fetchBoundedOAuthRefreshJson<{
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
  }>(
    parsedTokenUrl.href,
    { method: "POST", headers, body: fields, redirect: "error" },
    "Sigma",
  );
  if (
    !response.ok ||
    typeof data.access_token !== "string" ||
    !data.access_token.trim()
  ) {
    throw new Error(`Sigma OAuth refresh failed (${response.status}).`);
  }
  if (
    typeof data.expires_in !== "number" ||
    !Number.isSafeInteger(data.expires_in) ||
    data.expires_in <= 0
  ) {
    throw new Error("Sigma OAuth refresh returned an invalid token lifetime.");
  }
  return {
    ...tokens,
    access_token: data.access_token,
    refresh_token:
      typeof data.refresh_token === "string" && data.refresh_token
        ? data.refresh_token
        : refreshToken,
    token_type: data.token_type ?? tokens.token_type,
    expiry_date: Date.now() + data.expires_in * 1_000,
  };
}

async function refreshFigmaOAuthToken(
  options: {
    oauthProvider: string;
    accountId: string;
    ownerEmail: string;
    tokens: OAuthTokens;
  },
  refreshToken: string,
): Promise<string> {
  const [clientId, clientSecret] = await Promise.all([
    resolveSecret("FIGMA_CLIENT_ID"),
    resolveSecret("FIGMA_CLIENT_SECRET"),
  ]);
  if (!clientId || !clientSecret) {
    throw oauthClientMissing("FIGMA", "Figma", [
      [
        ["FIGMA_CLIENT_ID", clientId],
        ["FIGMA_CLIENT_SECRET", clientSecret],
      ],
    ]);
  }
  const { response, data } = await fetchBoundedOAuthRefreshJson<{
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
  }>(
    "https://api.figma.com/v1/oauth/token",
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    },
    "Figma",
  );
  if (!response.ok || !data.access_token) {
    throw new Error(`Figma OAuth refresh failed (${response.status}).`);
  }
  const updated = {
    ...options.tokens,
    access_token: data.access_token,
    token_type: data.token_type ?? "bearer",
    expiry_date: Date.now() + (data.expires_in ?? 3600) * 1_000,
    refresh_token: data.refresh_token ?? refreshToken,
  };
  await saveOAuthTokens(
    options.oauthProvider,
    options.accountId,
    updated as unknown as Record<string, unknown>,
    options.ownerEmail,
  );
  return data.access_token;
}

async function refreshNotionOAuthToken(
  options: {
    oauthProvider: string;
    accountId: string;
    ownerEmail: string;
    tokens: OAuthTokens;
  },
  refreshToken: string,
): Promise<string> {
  const [clientId, clientSecret] = await Promise.all([
    resolveSecret("NOTION_CLIENT_ID"),
    resolveSecret("NOTION_CLIENT_SECRET"),
  ]);
  if (!clientId || !clientSecret) {
    throw oauthClientMissing("NOTION", "Notion", [
      [
        ["NOTION_CLIENT_ID", clientId],
        ["NOTION_CLIENT_SECRET", clientSecret],
      ],
    ]);
  }
  const { response, data } = await fetchBoundedOAuthRefreshJson<{
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
  }>(
    "https://api.notion.com/v1/oauth/token",
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        "Content-Type": "application/json",
        "Notion-Version": "2026-03-11",
      },
      body: JSON.stringify({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    },
    "Notion",
  );
  if (!response.ok || !data.access_token) {
    throw new Error(`Notion OAuth refresh failed (${response.status}).`);
  }
  const updated = {
    ...options.tokens,
    access_token: data.access_token,
    token_type: data.token_type ?? "bearer",
    expiry_date: Date.now() + (data.expires_in ?? 3600) * 1_000,
    refresh_token: data.refresh_token ?? refreshToken,
  };
  await saveOAuthTokens(
    options.oauthProvider,
    options.accountId,
    updated as unknown as Record<string, unknown>,
    options.ownerEmail,
  );
  return data.access_token;
}

async function refreshZoomOAuthToken(
  options: {
    oauthProvider: string;
    accountId: string;
    ownerEmail: string;
    tokens: OAuthTokens;
  },
  refreshToken: string,
): Promise<string> {
  const [clientId, clientSecret] = await Promise.all([
    resolveSecret("ZOOM_CLIENT_ID"),
    resolveSecret("ZOOM_CLIENT_SECRET"),
  ]);
  if (!clientId || !clientSecret) {
    throw oauthClientMissing("ZOOM", "Zoom", [
      [
        ["ZOOM_CLIENT_ID", clientId],
        ["ZOOM_CLIENT_SECRET", clientSecret],
      ],
    ]);
  }
  const { response, data } = await fetchBoundedOAuthRefreshJson<{
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
  }>(
    "https://zoom.us/oauth/token",
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    },
    "Zoom",
  );
  if (!response.ok || !data.access_token) {
    throw new Error(`Zoom OAuth refresh failed (${response.status}).`);
  }
  const updated = {
    ...options.tokens,
    access_token: data.access_token,
    token_type: data.token_type ?? "bearer",
    expiry_date: Date.now() + (data.expires_in ?? 3600) * 1_000,
    refresh_token: data.refresh_token ?? refreshToken,
  };
  await saveOAuthTokens(
    options.oauthProvider,
    options.accountId,
    updated,
    options.ownerEmail,
  );
  return data.access_token;
}

async function refreshGitHubOAuthToken(
  options: {
    oauthProvider: string;
    accountId: string;
    ownerEmail: string;
    tokens: OAuthTokens;
  },
  refreshToken: string,
): Promise<string> {
  const credentials = await resolveOAuthClientCredentialCandidates(
    "GITHUB",
    "GitHub",
  );

  let response: Response | null = null;
  let data: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
  } = {};
  for (const credential of credentials) {
    const result = await fetchBoundedOAuthRefreshJson<{
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      token_type?: string;
    }>(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: credential.clientId,
          client_secret: credential.clientSecret,
          grant_type: "refresh_token",
          refresh_token: refreshToken,
        }),
      },
      "GitHub",
    );
    response = result.response;
    data = result.data;
    if (response.ok && data.access_token) break;
  }

  if (!response?.ok || !data.access_token) {
    throw new Error(`GitHub OAuth refresh failed (${response?.status ?? 0}).`);
  }
  const updated = {
    ...options.tokens,
    access_token: data.access_token,
    refresh_token: data.refresh_token ?? refreshToken,
    token_type: data.token_type ?? options.tokens.token_type,
    ...(Number.isFinite(data.expires_in) && (data.expires_in ?? 0) > 0
      ? { expiry_date: Date.now() + (data.expires_in as number) * 1_000 }
      : {}),
  };
  await saveOAuthTokens(
    options.oauthProvider,
    options.accountId,
    updated as unknown as Record<string, unknown>,
    options.ownerEmail,
  );
  return data.access_token;
}

async function saveOAuthTokensAndLinkedJiraAccounts(options: {
  options: {
    oauthProvider: string;
    accountId: string;
    ownerEmail: string;
    tokens: OAuthTokens;
  };
  previousRefreshToken: string;
  updated: OAuthTokens;
}): Promise<void> {
  const serializedTokens = options.updated as unknown as Record<
    string,
    unknown
  >;
  await saveOAuthTokens(
    options.options.oauthProvider,
    options.options.accountId,
    serializedTokens,
    options.options.ownerEmail,
  );

  const accounts = await listOAuthAccountsByOwner(
    options.options.oauthProvider,
    options.options.ownerEmail,
  );
  for (const account of accounts) {
    if (account.accountId === options.options.accountId) continue;
    const accountRefreshToken =
      (account.tokens.refresh_token as string | undefined) ??
      (account.tokens.refreshToken as string | undefined);
    if (accountRefreshToken !== options.previousRefreshToken) continue;
    await saveOAuthTokens(
      options.options.oauthProvider,
      account.accountId,
      serializedTokens,
      options.options.ownerEmail,
    );
  }
}

async function refreshHubSpotOAuthToken(
  options: {
    oauthProvider: string;
    accountId: string;
    ownerEmail: string;
    tokens: OAuthTokens;
  },
  refreshToken: string,
): Promise<string> {
  const credentials = await resolveOAuthClientCredentialCandidates(
    "HUBSPOT",
    "HubSpot",
  );

  let response: Response | null = null;
  let data: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
  } = {};
  for (const credential of credentials) {
    const result = await fetchBoundedOAuthRefreshJson<{
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      token_type?: string;
    }>(
      "https://api.hubapi.com/oauth/v3/token",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: credential.clientId,
          client_secret: credential.clientSecret,
          refresh_token: refreshToken,
        }),
      },
      "HubSpot",
    );
    response = result.response;
    data = result.data;
    if (response.ok && data.access_token) break;
  }

  if (!response?.ok || !data.access_token) {
    throw new Error(`HubSpot OAuth refresh failed (${response?.status ?? 0}).`);
  }
  const updated = {
    ...options.tokens,
    access_token: data.access_token,
    refresh_token: data.refresh_token ?? refreshToken,
    token_type: data.token_type ?? options.tokens.token_type,
    ...(Number.isFinite(data.expires_in) && (data.expires_in ?? 0) > 0
      ? { expiry_date: Date.now() + (data.expires_in as number) * 1_000 }
      : {}),
  };
  await saveOAuthTokens(
    options.oauthProvider,
    options.accountId,
    updated as unknown as Record<string, unknown>,
    options.ownerEmail,
  );
  return data.access_token;
}

async function refreshSalesforceOAuthToken(
  options: {
    oauthProvider: string;
    accountId: string;
    ownerEmail: string;
    tokens: OAuthTokens;
    salesforceLoginUrl?: string | null;
  },
  refreshToken: string,
): Promise<string> {
  const credentials = await resolveOAuthClientCredentialCandidates(
    "SALESFORCE",
    "Salesforce",
  );

  let response: Response | null = null;
  let data: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
  } = {};
  for (const credential of credentials) {
    const result = await fetchBoundedOAuthRefreshJson<{
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      token_type?: string;
    }>(
      salesforceOAuthRefreshUrl(options.salesforceLoginUrl),
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: credential.clientId,
          client_secret: credential.clientSecret,
          refresh_token: refreshToken,
        }),
      },
      "Salesforce",
    );
    response = result.response;
    data = result.data;
    if (response.ok && data.access_token) break;
  }

  if (!response?.ok || !data.access_token) {
    throw new Error(
      `Salesforce OAuth refresh failed (${response?.status ?? 0}).`,
    );
  }
  const updated = {
    ...options.tokens,
    access_token: data.access_token,
    refresh_token: data.refresh_token ?? refreshToken,
    token_type: data.token_type ?? options.tokens.token_type,
    ...(Number.isFinite(data.expires_in) && (data.expires_in ?? 0) > 0
      ? { expiry_date: Date.now() + (data.expires_in as number) * 1_000 }
      : {}),
  };
  await saveOAuthTokens(
    options.oauthProvider,
    options.accountId,
    updated as unknown as Record<string, unknown>,
    options.ownerEmail,
  );
  return data.access_token;
}

function salesforceOAuthRefreshUrl(value: string | null | undefined): string {
  const loginUrl = value?.trim() || "https://login.salesforce.com";
  try {
    const url = new URL(loginUrl);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname !== "/" ||
      url.search ||
      url.hash ||
      (url.hostname !== "login.salesforce.com" &&
        url.hostname !== "test.salesforce.com")
    ) {
      throw new Error("Invalid Salesforce OAuth login URL.");
    }
    return `${url.origin}/services/oauth2/token`;
  } catch {
    throw new Error("Invalid Salesforce OAuth login URL.");
  }
}

async function refreshJiraOAuthToken(
  options: {
    oauthProvider: string;
    accountId: string;
    ownerEmail: string;
    tokens: OAuthTokens;
  },
  refreshToken: string,
): Promise<string> {
  const credentials = await resolveOAuthClientCredentialCandidates(
    "JIRA",
    "Jira",
  );

  let response: Response | null = null;
  let data: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
  } = {};
  for (const credential of credentials) {
    const result = await fetchBoundedOAuthRefreshJson<{
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      token_type?: string;
    }>(
      "https://auth.atlassian.com/oauth/token",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grant_type: "refresh_token",
          client_id: credential.clientId,
          client_secret: credential.clientSecret,
          refresh_token: refreshToken,
        }),
      },
      "Jira",
    );
    response = result.response;
    data = result.data;
    if (response.ok && data.access_token) break;
  }

  if (!response?.ok || !data.access_token) {
    throw new Error(`Jira OAuth refresh failed (${response?.status ?? 0}).`);
  }
  const updated = {
    ...options.tokens,
    access_token: data.access_token,
    refresh_token: data.refresh_token ?? refreshToken,
    token_type: data.token_type ?? options.tokens.token_type,
    ...(Number.isFinite(data.expires_in) && (data.expires_in ?? 0) > 0
      ? { expiry_date: Date.now() + (data.expires_in as number) * 1_000 }
      : {}),
  };
  await saveOAuthTokensAndLinkedJiraAccounts({
    options,
    previousRefreshToken: refreshToken,
    updated,
  });
  return data.access_token;
}

async function refreshSentryOAuthToken(
  options: {
    oauthProvider: string;
    accountId: string;
    ownerEmail: string;
    tokens: OAuthTokens;
  },
  refreshToken: string,
): Promise<string> {
  const credentials = await resolveOAuthClientCredentialCandidates(
    "SENTRY",
    "Sentry",
  );

  let response: Response | null = null;
  let data: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    token_type?: string;
  } = {};
  for (const credential of credentials) {
    const result = await fetchBoundedOAuthRefreshJson<{
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      token_type?: string;
    }>(
      "https://sentry.io/oauth/token/",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: credential.clientId,
          client_secret: credential.clientSecret,
          refresh_token: refreshToken,
        }),
      },
      "Sentry",
    );
    response = result.response;
    data = result.data;
    if (response.ok && data.access_token) break;
  }

  if (!response?.ok || !data.access_token) {
    throw new Error(`Sentry OAuth refresh failed (${response?.status ?? 0}).`);
  }
  const updated = {
    ...options.tokens,
    access_token: data.access_token,
    refresh_token: data.refresh_token ?? refreshToken,
    token_type: data.token_type ?? options.tokens.token_type,
    ...(Number.isFinite(data.expires_in) && (data.expires_in ?? 0) > 0
      ? { expiry_date: Date.now() + (data.expires_in as number) * 1_000 }
      : {}),
  };
  await saveOAuthTokens(
    options.oauthProvider,
    options.accountId,
    updated as unknown as Record<string, unknown>,
    options.ownerEmail,
  );
  return data.access_token;
}

const OAUTH_REFRESH_TIMEOUT_MS = 10_000;
const OAUTH_REFRESH_MAX_BYTES = 256 * 1024;

async function fetchBoundedOAuthRefreshJson<T extends Record<string, unknown>>(
  url: string,
  init: RequestInit,
  providerLabel: string,
): Promise<{ response: Response; data: T }> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(OAUTH_REFRESH_TIMEOUT_MS),
    });
  } catch {
    throw new Error(`${providerLabel} OAuth refresh request failed.`);
  }
  const declaredLength = Number(response.headers.get("content-length"));
  if (
    Number.isFinite(declaredLength) &&
    declaredLength > OAUTH_REFRESH_MAX_BYTES
  ) {
    throw new Error(
      `${providerLabel} OAuth refresh response exceeded the size limit.`,
    );
  }
  if (!response.body) return { response, data: {} as T };
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length > OAUTH_REFRESH_MAX_BYTES) {
        await reader.cancel();
        break;
      }
      chunks.push(chunk.value);
    }
  } catch {
    throw new Error(`${providerLabel} OAuth refresh request failed.`);
  }
  if (length > OAUTH_REFRESH_MAX_BYTES) {
    throw new Error(
      `${providerLabel} OAuth refresh response exceeded the size limit.`,
    );
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return {
      response,
      data:
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? (parsed as T)
          : ({} as T),
    };
  } catch {
    return { response, data: {} as T };
  }
}

async function refreshGoogleOAuthToken(
  options: {
    oauthProvider: string;
    accountId: string;
    ownerEmail: string;
    tokens: OAuthTokens;
    preserveTokensOnPermanentFailure?: boolean;
  },
  refreshToken: string,
): Promise<string> {
  const [scopedClientId, scopedClientSecret] = await Promise.all([
    resolveSecret("GOOGLE_CLIENT_ID"),
    resolveSecret("GOOGLE_CLIENT_SECRET"),
  ]);
  const credentialCandidates = dedupeGoogleOAuthCredentials([
    ...(scopedClientId && scopedClientSecret
      ? [{ clientId: scopedClientId, clientSecret: scopedClientSecret }]
      : []),
    ...resolveGoogleProviderCredentialCandidates(),
  ]);
  if (!credentialCandidates.length) {
    throw oauthClientMissing("GOOGLE", "Google", [
      [
        ["GOOGLE_CLIENT_ID", scopedClientId],
        ["GOOGLE_CLIENT_SECRET", scopedClientSecret],
      ],
    ]);
  }

  let data: {
    access_token?: string;
    expires_in?: number;
    token_type?: string;
    scope?: string;
    error?: string;
    error_description?: string;
  } | null = null;
  let lastStatusText = "refresh failed";
  for (const credentials of credentialCandidates) {
    let res: Response;
    try {
      res = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          refresh_token: refreshToken,
          client_id: credentials.clientId,
          client_secret: credentials.clientSecret,
          grant_type: "refresh_token",
        }),
      });
    } catch (error) {
      const isRetryableTransportError =
        error instanceof TypeError ||
        (typeof error === "object" &&
          error !== null &&
          "name" in error &&
          error.name === "AbortError");
      if (!isRetryableTransportError) throw error;
      const retryableError = new Error(
        `Google OAuth refresh failed: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
      Object.assign(retryableError, { retryable: true });
      throw retryableError;
    }
    lastStatusText = res.statusText;
    try {
      data = (await res.json()) as {
        access_token?: string;
        expires_in?: number;
        token_type?: string;
        scope?: string;
        error?: string;
        error_description?: string;
      };
    } catch (error) {
      if (res.ok) throw error;
      data = null;
    }
    const retryable =
      res.status === 408 || res.status === 429 || res.status >= 500;
    if (res.ok && data?.access_token) break;
    if (
      !retryable &&
      data?.error &&
      PERMANENT_GOOGLE_OAUTH_REFRESH_ERRORS.has(data.error)
    ) {
      continue;
    }
    const detail = data?.error_description ?? data?.error ?? lastStatusText;
    const error = new Error(`Google OAuth refresh failed: ${detail}`);
    Object.assign(error, {
      status: res.status,
      ...(retryable ? { retryable: true } : {}),
    });
    throw error;
  }

  if (!data?.access_token) {
    if (data?.error && PERMANENT_GOOGLE_OAUTH_REFRESH_ERRORS.has(data.error)) {
      if (!options.preserveTokensOnPermanentFailure) {
        await deleteOAuthTokens(options.oauthProvider, options.accountId);
      }
    }
    const detail = data?.error_description ?? data?.error ?? lastStatusText;
    const error = new Error(`Google OAuth refresh failed: ${detail}`);
    if (data?.error && PERMANENT_GOOGLE_OAUTH_REFRESH_ERRORS.has(data.error)) {
      Object.assign(error, { oauthError: data.error });
    }
    throw error;
  }
  const merged: OAuthTokens = {
    ...options.tokens,
    access_token: data.access_token,
    expiry_date: Date.now() + (data.expires_in ?? 3600) * 1000,
    token_type: data.token_type ?? options.tokens.token_type,
    scope: data.scope ?? options.tokens.scope,
  };
  await saveOAuthTokens(
    options.oauthProvider,
    options.accountId,
    merged as unknown as Record<string, unknown>,
    options.ownerEmail,
  );
  return data.access_token;
}

function dedupeGoogleOAuthCredentials(
  candidates: Array<{ clientId: string; clientSecret: string }>,
): Array<{ clientId: string; clientSecret: string }> {
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    if (seen.has(candidate.clientId)) return false;
    seen.add(candidate.clientId);
    return true;
  });
}

async function resolveOAuthClientCredentialCandidates(
  provider: string,
  label: string,
): Promise<Array<{ clientId: string; clientSecret: string }>> {
  const [clientId, clientSecret, integrationClientId, integrationClientSecret] =
    await Promise.all([
      resolveSecret(`${provider}_CLIENT_ID`),
      resolveSecret(`${provider}_CLIENT_SECRET`),
      resolveSecret(`${provider}_INTEGRATION_CLIENT_ID`),
      resolveSecret(`${provider}_INTEGRATION_CLIENT_SECRET`),
    ]);
  const candidates = [
    integrationClientId && integrationClientSecret
      ? { clientId: integrationClientId, clientSecret: integrationClientSecret }
      : null,
    clientId && clientSecret ? { clientId, clientSecret } : null,
  ].filter((value): value is { clientId: string; clientSecret: string } =>
    Boolean(value),
  );
  const pairs: Array<[SavedOAuthClientKey, SavedOAuthClientKey]> = [
    [
      [`${provider}_CLIENT_ID`, clientId],
      [`${provider}_CLIENT_SECRET`, clientSecret],
    ],
    [
      [`${provider}_INTEGRATION_CLIENT_ID`, integrationClientId],
      [`${provider}_INTEGRATION_CLIENT_SECRET`, integrationClientSecret],
    ],
  ];
  if (provider === "SALESFORCE") {
    const [consumerKey, consumerSecret] = await Promise.all([
      resolveSecret("SALESFORCE_CONSUMER_KEY"),
      resolveSecret("SALESFORCE_CONSUMER_SECRET"),
    ]);
    if (consumerKey && consumerSecret) {
      candidates.push({ clientId: consumerKey, clientSecret: consumerSecret });
    }
    pairs.push([
      ["SALESFORCE_CONSUMER_KEY", consumerKey],
      ["SALESFORCE_CONSUMER_SECRET", consumerSecret],
    ]);
  }
  if (!candidates.length) throw oauthClientMissing(provider, label, pairs);
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    if (seen.has(candidate.clientId)) return false;
    seen.add(candidate.clientId);
    return true;
  });
}

function normalizeMethod(
  method: ProviderApiMethod | undefined,
): ProviderApiMethod {
  const normalized = String(method || "GET").toUpperCase();
  if (
    normalized === "GET" ||
    normalized === "POST" ||
    normalized === "PUT" ||
    normalized === "PATCH" ||
    normalized === "DELETE" ||
    normalized === "HEAD" ||
    normalized === "PROPFIND" ||
    normalized === "REPORT"
  ) {
    return normalized;
  }
  throw new Error(`Unsupported HTTP method: ${method}`);
}

function sanitizeOutboundHeaders(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const headers: Record<string, string> = {};
  for (const [name, rawValue] of Object.entries(value)) {
    const lower = name.toLowerCase();
    if (!HEADER_NAME_RE.test(name) || BLOCKED_OUTBOUND_HEADERS.has(lower)) {
      continue;
    }
    if (rawValue === undefined || rawValue === null) continue;
    const headerValue = String(rawValue);
    if (/[\r\n]/.test(headerValue)) continue;
    headers[name] = headerValue;
  }
  return headers;
}

function prepareBody(
  body: unknown,
  headers: Record<string, string>,
): BodyInit | undefined {
  if (body === undefined || body === null) return undefined;
  const hasContentType = Object.keys(headers).some(
    (name) => name.toLowerCase() === "content-type",
  );
  if (typeof body === "string") {
    let isJson = false;
    try {
      JSON.parse(body);
      isJson = true;
    } catch {
      // coercion-ok: JSON.parse is a probe; a throw means plain text, which keeps its existing content type.
    }
    if (isJson && !hasContentType) {
      headers["Content-Type"] = "application/json";
    }
    return body;
  }
  if (!hasContentType) headers["Content-Type"] = "application/json";
  return JSON.stringify(body);
}

function runtimeOptionsAppId(runtime: ProviderApiRuntimeOptions): string {
  return runtime.appId || "app";
}

function resolveSingleAttempt(
  runtime: ProviderApiRuntimeOptions,
  method: ProviderApiMethod,
  args: ProviderApiRequestArgs,
): boolean {
  const singleAttempt =
    runtime.unsafeRequestPolicy === "single-attempt" &&
    method !== "GET" &&
    method !== "HEAD";
  if (singleAttempt && args.fetchAllPages) {
    throw new Error(
      "Unsafe pagination is unavailable under the single-attempt policy.",
    );
  }
  return singleAttempt;
}

/**
 * Attribution key for the always-on provider call census, resolved at the
 * request boundary so every app sharing a provider client is countable. The
 * operation is the HTTP method only: paths can carry account ids and are
 * never recorded.
 */
function providerCallCensusKey(
  providerId: string,
  runtime: ProviderApiRuntimeOptions,
  method: ProviderApiMethod,
  connectionId?: string | null,
): ProviderCallCensusKey {
  return {
    app: runtimeOptionsAppId(runtime),
    provider: providerId,
    operation: method.toLowerCase(),
    connection: connectionId ?? null,
  };
}

async function fetchWithTimeout(
  optionsUrl: string,
  options: {
    method?: ProviderApiMethod;
    headers?: Record<string, string>;
    body?: BodyInit;
    timeoutMs?: number;
    signal?: AbortSignal;
    maxBytes?: number;
    maxResponseBytes?: number;
    secretValues?: string[];
    quota?: ProviderApiFetchQuotaOptions;
    discardRedirectBody?: boolean;
    requireTextForSave?: boolean;
    census?: ProviderCallCensusKey;
    singleAttempt?: boolean;

    trackProviderMutation?: false;
    /** The request's prepared call gate; null when it resolved to none. */
    gate?: PreparedProviderCallGate | null;
  },
): Promise<ProviderApiHttpResponse> {
  type FetchResult = ProviderApiHttpResponse & { bodyValidationError?: Error };
  // Requests that did not come through a named provider (custom providers,
  // docs, token exchanges) are still claimed by URL.
  const gate =
    options.gate === undefined
      ? prepareProviderCallGate({
          providerId: undefined,
          url: optionsUrl,
          method: options.method ?? "GET",
          path: optionsUrl,
          body: options.body,
          appId: options.census?.app ?? "provider-api",
          accountId: undefined,
          connectionId: options.census?.connection ?? null,
          runtime: undefined,
          deadline: Date.now() + PROVIDER_CALL_ADMISSION_WAIT_MS,
          signal: options.signal,
        })
      : (options.gate ?? undefined);
  const perAttempt = gate?.gate.admission === "attempt";
  let finalCheck: (() => void) | undefined;
  const admit = async (): Promise<FetchResult | undefined> => {
    if (!gate) return undefined;
    try {
      const check = await gate.admit();
      finalCheck = typeof check === "function" ? check : undefined;
      return undefined;
    } catch (error) {
      const refusal = perAttempt
        ? undefined
        : gate.gate.refusalResponse?.(error);
      if (refusal) return providerCallGateRefusalResponse(refusal);
      throw error;
    }
  };
  const admitDispatch = (): Promise<FetchResult | undefined> =>
    runProviderCallGateHook(async () => {
      if (!perAttempt) return admit();
      await gate?.gate.recheck?.(gate.request);
      return undefined;
    });
  const beforeAttempt = perAttempt
    ? () => runProviderCallGateHook(async () => void (await admit()))
    : undefined;
  const runOnce = async (): Promise<FetchResult> => {
    const controller = new AbortController();
    const timeoutMs = clampTimeout(options.timeoutMs);
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const method = options.method ?? "GET";
    const secretValues = options.secretValues ?? [];
    try {
      const dispatcher = await createSsrfSafeDispatcher();
      if (!dispatcher) {
        throw new Error(
          "SSRF protection is unavailable because the server dispatcher is empty.",
        );
      }
      const fetchOptions: RequestInit & { dispatcher?: unknown } = {
        method,
        headers: options.headers,
        body: options.body,
        signal: options.signal
          ? AbortSignal.any([options.signal, controller.signal])
          : controller.signal,
        redirect: "manual",
      };
      fetchOptions.dispatcher = dispatcher;
      const refused = await admitDispatch();
      if (refused) return refused;
      if (options.trackProviderMutation !== false)
        assertTrackedProviderAdmission(gate?.gate);
      try {
        finalCheck?.();
      } catch (error) {
        markProviderCallGateRefusal(error);
        throw error;
      }
      if (options.trackProviderMutation !== false)
        noteProviderWriteDispatch(method, {
          url: optionsUrl,
          body: options.body,
        });
      return await fetchProviderResponse(optionsUrl, fetchOptions, {
        ...(options.maxBytes !== undefined
          ? { maxBytes: options.maxBytes }
          : {}),
        ...(options.maxResponseBytes !== undefined
          ? { maxResponseBytes: options.maxResponseBytes }
          : {}),
        secretValues,
        ...(options.requireTextForSave === undefined
          ? {}
          : { requireTextForSave: options.requireTextForSave }),
        ...(options.discardRedirectBody !== undefined
          ? { discardRedirectBody: options.discardRedirectBody }
          : {}),
        ...(options.census ? { census: options.census } : {}),
      });
    } catch (error) {
      throw normalizeFetchError(error, {
        method,
        url: optionsUrl,
        timeoutMs,
        secretValues,
      });
    } finally {
      clearTimeout(timeout);
    }
  };

  let lastBodyValidationError: Error | undefined;
  const result = options.quota
    ? await executeWithProviderQuota<FetchResult>({
        request: {
          identity: options.quota.identity,
          method: options.quota.method,
          target: options.quota.target,
          ...(options.quota.requestKey === undefined
            ? {}
            : { requestKey: options.quota.requestKey }),
        },
        ...(beforeAttempt ? { beforeAttempt } : {}),
        execute: async () => {
          const response = await runOnce();
          lastBodyValidationError = response.bodyValidationError;
          return response;
        },
        ...(options.singleAttempt ? { singleAttempt: true } : {}),
        inspect: (response) => ({
          // A gate's own refusal is not the provider rate limiting us.
          status: gateRefusalResponses.has(response)
            ? undefined
            : response.status,
          headers: response.headers,
        }),
        buildQuotaExhaustedResult: (detail) => ({
          ...providerQuotaExhaustedResponse(detail),
          ...(lastBodyValidationError
            ? { bodyValidationError: lastBodyValidationError }
            : {}),
        }),
      })
    : await (async () => {
        await beforeAttempt?.();
        return runOnce();
      })();

  if (result.bodyValidationError) {
    if (result.status !== 429) {
      fail(
        result.status >= 200 && result.status < 300
          ? `${result.bodyValidationError.message} (HTTP ${result.status}).`
          : `Cannot save binary or invalid UTF-8 provider response (HTTP ${result.status}).`,
        {
          errorCode: "provider_response_invalid",
          statusCode:
            result.status >= 400 && result.status < 600 ? result.status : 502,
        },
      );
    }
    const retryAfterMs =
      result.quota?.retryAfterMs ?? parseRetryAfterMs(result.headers);
    const retryAfterSeconds =
      retryAfterMs !== null && Number.isFinite(retryAfterMs)
        ? Math.min(Math.ceil(retryAfterMs / 1000), Number.MAX_SAFE_INTEGER)
        : undefined;
    const retry =
      retryAfterSeconds === undefined
        ? ""
        : `; retry after ${retryAfterSeconds} seconds`;
    fail(
      `Cannot save binary or invalid UTF-8 provider response (HTTP 429${retry}).`,
      {
        errorCode: "provider_response_invalid",
        statusCode: 429,
        ...(retryAfterSeconds === undefined
          ? {}
          : { details: { retryAfterSeconds } }),
      },
    );
  }
  return result;
}

const gateRefusalResponses = new WeakSet<object>();

function providerCallGateRefusalResponse(
  refusal: ProviderCallGateRefusal,
): ProviderApiHttpResponse {
  const response: ProviderApiHttpResponse = {
    status: refusal.status,
    statusText: refusal.statusText,
    ok: false,
    elapsedMs: 0,
    headers: refusal.headers ?? {},
    contentType: refusal.json === undefined ? null : "application/json",
    size: 0,
    truncated: false,
    ...(refusal.json === undefined ? {} : { json: refusal.json }),
  };
  gateRefusalResponses.add(response);
  return response;
}

function providerQuotaExhaustedResponse(
  detail: ProviderQuotaExhaustedDetail,
): ProviderApiHttpResponse {
  const retryAfterSeconds = Math.max(0, Math.ceil(detail.retryAfterMs / 1000));
  return {
    status: 429,
    statusText: "Provider quota cooldown",
    ok: false,
    elapsedMs: 0,
    headers: {
      "retry-after": String(retryAfterSeconds),
      "x-agent-native-provider-quota": "exhausted",
    },
    contentType: "application/json",
    size: 0,
    truncated: false,
    json: {
      error: "provider_quota_exhausted",
      provider: detail.providerId,
      message:
        `Provider API quota is cooling down for ${detail.providerId}. ` +
        `Retry after ${detail.retryAt}.`,
      retryAt: detail.retryAt,
      retryAfterMs: detail.retryAfterMs,
      reason: detail.reason,
      method: detail.method,
      target: detail.target,
    },
    quota: {
      exhausted: true,
      providerId: detail.providerId,
      retryAfterMs: detail.retryAfterMs,
      retryAt: detail.retryAt,
      reason: detail.reason,
    },
  };
}

export function providerApiResponseOutcomeForUrl(
  url: string,
  response: Pick<ProviderApiHttpResponse, "ok" | "statusText">,
  body: string,
): Pick<ProviderApiHttpResponse, "ok" | "statusText"> {
  const target = new URL(url);
  const config = Object.values(PROVIDER_CONFIGS).find((candidate) => {
    if (!candidate.bodyOkField || !candidate.defaultBaseUrl) return false;
    const base = new URL(candidate.defaultBaseUrl);
    const path = base.pathname.replace(/\/$/, "");
    return (
      target.origin === base.origin &&
      (target.pathname === path || target.pathname.startsWith(`${path}/`))
    );
  });
  return config
    ? applyBodyEnvelopeOutcome(
        {
          ok: response.ok,
          statusText: response.statusText,
          json: tryParseJson(body),
        },
        config,
      )
    : response;
}

function applyBodyEnvelopeOutcome<
  T extends Pick<ProviderApiHttpResponse, "ok" | "statusText" | "json">,
>(response: T, config: ProviderApiConfig): T {
  const field = config.bodyOkField;
  if (!field || !response.ok) return response;
  const body = response.json;
  if (!body || typeof body !== "object" || Array.isArray(body)) return response;
  if ((body as Record<string, unknown>)[field] !== false) return response;
  const error = stringOrNull((body as Record<string, unknown>).error);
  return {
    ...response,
    ok: false,
    statusText: error
      ? `${response.statusText} (${config.label} reported ${field}: false — ${error})`
      : `${response.statusText} (${config.label} reported ${field}: false)`,
  };
}

class ProviderResponseBodyValidationError extends Error {}

async function fetchProviderResponse(
  url: string,
  fetchOptions: RequestInit & { dispatcher?: unknown },
  options: {
    maxBytes?: number;
    maxResponseBytes?: number;
    secretValues: string[];
    discardRedirectBody?: boolean;
    requireTextForSave?: boolean;
    census?: ProviderCallCensusKey;
  },
): Promise<ProviderApiHttpResponse & { bodyValidationError?: Error }> {
  const startedAt = Date.now();
  let res: Response;
  try {
    res = await fetch(url, fetchOptions);
  } catch (error) {
    if (options.census) recordProviderCall(options.census, null);
    throw error;
  }
  if (options.census) recordProviderCall(options.census, res.status);
  const elapsedMs = Date.now() - startedAt;
  const headers = redactSecrets(
    headersToObject(res.headers),
    options.secretValues,
  );
  if (options.discardRedirectBody && res.status >= 300 && res.status < 400) {
    await res.body?.cancel();
    return {
      status: res.status,
      statusText: res.statusText,
      ok: res.ok,
      elapsedMs,
      headers,
      contentType: res.headers.get("content-type") ?? null,
      size: 0,
      bodyDiscarded: true,
      truncated: false,
    };
  }
  let rawText: Awaited<ReturnType<typeof readResponseTextWithLimit>>;
  try {
    rawText = await readResponseTextWithLimit(
      res,
      clampMaxBytes(options.maxBytes, options.maxResponseBytes),
      options.requireTextForSave ? headers["content-type"] : undefined,
      options.requireTextForSave,
    );
  } catch (error) {
    if (!(error instanceof ProviderResponseBodyValidationError)) {
      throw error;
    }
    // The governor must observe 429 headers before this rejection escapes.
    return {
      status: res.status,
      statusText: res.statusText,
      ok: res.ok,
      elapsedMs,
      headers,
      contentType: res.headers.get("content-type") ?? null,
      size: 0,
      truncated: false,
      bodyValidationError: error,
    };
  }
  const redactedText = redactString(rawText.text, options.secretValues);
  const parsed = tryParseJson(redactedText);
  return {
    status: res.status,
    statusText: res.statusText,
    ok: res.ok,
    elapsedMs,
    headers,
    contentType: res.headers.get("content-type") ?? null,
    size: rawText.size,
    ...(rawText.sizeIsLowerBound ? { sizeIsLowerBound: true as const } : {}),
    truncated: rawText.truncated,
    text: parsed === undefined ? redactedText : undefined,
    json: parsed,
  };
}

function normalizeFetchError(
  error: unknown,
  options: {
    method: ProviderApiMethod;
    url: string;
    timeoutMs: number;
    secretValues: string[];
  },
): Error {
  // A gate's refusal is already typed for the caller; wrapping it would turn a
  // pause or budget refusal into an opaque network failure.
  if (isProviderCallGateRefusal(error)) return error as Error;
  const target = describeProviderRequestTarget(
    options.url,
    options.secretValues,
  );
  const err = error as {
    name?: unknown;
    message?: unknown;
    cause?: { code?: unknown; message?: unknown };
  };
  if (err?.name === "AbortError") {
    return new Error(
      `Provider API request timed out after ${options.timeoutMs}ms: ${options.method} ${target}`,
      { cause: error },
    );
  }

  const causeCode =
    typeof err?.cause?.code === "string" && err.cause.code
      ? ` (${err.cause.code})`
      : "";
  const detail =
    typeof err?.cause?.message === "string" && err.cause.message
      ? err.cause.message
      : typeof err?.message === "string" && err.message
        ? err.message
        : String(error);
  return new Error(
    `Provider API request failed${causeCode}: ${options.method} ${target}: ${redactString(detail, options.secretValues)}`,
    { cause: error },
  );
}

function describeProviderRequestTarget(
  rawUrl: string,
  secretValues: string[],
): string {
  try {
    const url = new URL(rawUrl);
    return redactString(
      `${url.host}${url.pathname}${url.search}`,
      secretValues,
    );
  } catch {
    return redactString(rawUrl, secretValues);
  }
}

async function readResponseTextWithLimit(
  response: Response,
  maxBytes: number,
  contentType?: string,
  requireTextForSave = false,
): Promise<{
  text: string;
  truncated: boolean;
  size: number;
  sizeIsLowerBound?: true;
}> {
  const mediaType =
    response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ??
    "";
  const redactedType = contentType?.split(";")[0]?.trim().toLowerCase() ?? "";
  const displayType = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(
    redactedType,
  )
    ? redactedType.slice(0, 100)
    : "unknown";
  if (!response.body) return { text: "", truncated: false, size: 0 };
  const binaryForSave =
    requireTextForSave && isBinaryProviderContentType(mediaType);
  if (binaryForSave && response.status === 429) {
    // Cancellation can itself wait for the stream, but the quota is already known.
    void response.body.cancel().catch(() => undefined);
    throw new ProviderResponseBodyValidationError(
      `Cannot save binary provider response (content type: ${displayType}) as a text workspace file. Use a binary storage capability instead.`,
    );
  }
  const contentLength = response.headers.get("content-length");
  if (!binaryForSave && contentLength && Number(contentLength) > maxBytes) {
    await response.body?.cancel();
    return {
      text: `(response too large - ${contentLength} bytes, max ${maxBytes})`,
      truncated: true,
      size: Number(contentLength),
    };
  }
  // Stop at the cap: a missing or understated Content-Length must not let a
  // response force an unbounded allocation or hold the request open while it
  // streams bytes nobody keeps. The total past the cap is then unknown.
  const kept: Uint8Array[] = [];
  let size = 0;
  if (response.body) {
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > 0 && binaryForSave) {
        await reader.cancel();
        throw new ProviderResponseBodyValidationError(
          `Cannot save binary provider response (content type: ${displayType}) as a text workspace file. Use a binary storage capability instead.`,
        );
      }
      size += value.byteLength;
      if (size > maxBytes) {
        kept.push(value.subarray(0, value.byteLength - (size - maxBytes)));
        await reader.cancel();
        return {
          text: requireTextForSave
            ? `(response too large - max ${maxBytes} bytes)`
            : new TextDecoder().decode(Buffer.concat(kept, maxBytes)),
          truncated: true,
          size,
          sizeIsLowerBound: true,
        };
      }
      kept.push(value);
    }
  }
  const bytes = Buffer.concat(kept, size);
  if (requireTextForSave && bytes.includes(0)) {
    throw new ProviderResponseBodyValidationError(
      `Cannot save provider response containing NUL bytes (content type: ${displayType}) as a text workspace file.`,
    );
  }
  if (
    requireTextForSave &&
    bytes.some(
      (byte) =>
        byte < 9 || byte === 11 || (byte >= 14 && byte < 32) || byte === 127,
    )
  ) {
    throw new ProviderResponseBodyValidationError(
      `Cannot save provider response containing binary control bytes (content type: ${displayType}) as a text workspace file.`,
    );
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: requireTextForSave }).decode(
      bytes,
    );
  } catch {
    throw new ProviderResponseBodyValidationError(
      `Cannot save provider response with invalid UTF-8 (content type: ${displayType}) as a text workspace file.`,
    );
  }
  return { text, truncated: false, size };
}

function isBinaryProviderContentType(mediaType: string): boolean {
  if (
    mediaType === "application/vnd.ms-excel" ||
    mediaType.endsWith("+json") ||
    mediaType.endsWith("+xml")
  )
    return false;
  return (
    /^(image|audio|video|font)\//.test(mediaType) ||
    /^application\/(?:octet-stream|pdf|zip|x-zip-compressed|gzip|x-gzip|x-tar|x-bzip2|x-xz|zstd|x-rar-compressed|vnd\.rar|x-7z-compressed|wasm|protobuf|x-protobuf|msword|vnd\.ms-[^/]+|vnd\.openxmlformats-officedocument\.[^/]+|vnd\.oasis\.opendocument\.[^/]+)$/.test(
      mediaType,
    )
  );
}

function headersToObject(headers: Headers): Record<string, string> {
  const result: Record<string, string> = {};
  headers.forEach((value, key) => {
    if (key.toLowerCase() !== "set-cookie") result[key] = value;
  });
  return result;
}

function tryParseJson(text: string): unknown | undefined {
  const trimmed = text.trim();
  if (!trimmed || !/^[{[]/.test(trimmed)) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch {
    return undefined;
  }
}

function redactSecrets<T>(value: T, secretValues: string[]): T {
  if (secretValues.length === 0) return value;
  if (typeof value === "string") return redactString(value, secretValues) as T;
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item, secretValues)) as T;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        redactSecrets(entry, secretValues),
      ]),
    ) as T;
  }
  return value;
}

function redactString(text: string, secretValues: string[]): string {
  let output = text;
  for (const secret of [...secretValues].sort((a, b) => b.length - a.length)) {
    if (!secret) continue;
    output = output.split(secret).join("[redacted]");
    try {
      output = output.split(encodeURIComponent(secret)).join("[redacted]");
    } catch {}
  }
  return output;
}

function mergeQueryObjects(
  base: unknown,
  extra: Record<string, string>,
): unknown {
  if (!base) return extra;
  if (typeof base === "string") {
    const params = new URLSearchParams(base.replace(/^\?/, ""));
    for (const [key, value] of Object.entries(extra)) {
      params.set(key, value);
    }
    return params.toString();
  }
  if (typeof base === "object" && !Array.isArray(base)) {
    return { ...(base as Record<string, unknown>), ...extra };
  }
  return extra;
}

function clampTimeout(timeoutMs: number | undefined): number {
  if (!Number.isFinite(timeoutMs)) return DEFAULT_TIMEOUT_MS;
  return Math.max(1_000, Math.min(MAX_TIMEOUT_MS, Math.floor(timeoutMs!)));
}

function clampMaxBytes(
  maxBytes: number | undefined,
  runtimeMax?: number,
): number {
  if (typeof maxBytes !== "number" || !Number.isFinite(maxBytes)) {
    return DEFAULT_MAX_BYTES;
  }
  return Math.max(
    1_000,
    Math.min(runtimeMaxBytesLimit(runtimeMax), Math.floor(maxBytes)),
  );
}

// The runtime opt-in can raise the per-request cap above the default ceiling,
// but never past the hard maximum, and never below the existing ceiling so
// apps that set nothing keep their current behavior.
function runtimeMaxBytesLimit(runtimeMax: number | undefined): number {
  if (typeof runtimeMax !== "number" || !Number.isFinite(runtimeMax)) {
    return MAX_MAX_BYTES;
  }
  return Math.max(
    MAX_MAX_BYTES,
    Math.min(MAX_RUNTIME_RESPONSE_BYTES, Math.floor(runtimeMax)),
  );
}

function dotGet(obj: unknown, path: string): unknown {
  if (!path) return obj;
  let current: unknown = obj;
  for (const key of path.split(".")) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

async function handleSaveToFile(
  filePath: string,
  responseText: string,
  contentType: string | null,
  status: number,
  ok = true,
): Promise<unknown> {
  const {
    writeWorkspaceFile,
    SAVE_TO_FILE_MAX_BYTES: maxSaveBytes,
    isScratchWorkspacePath,
    toWorkspaceFileCard,
  } = await import("../workspace-files/store.js");
  const { getRequestOrgId, getRequestUserEmail } =
    await import("../server/request-context.js");

  const orgId = getRequestOrgId();
  const email = getRequestUserEmail();
  const scope = orgId
    ? { scope: "org" as const, scopeId: orgId }
    : email
      ? { scope: "user" as const, scopeId: email }
      : null;

  if (!scope) {
    throw new Error(
      "saveToFile requires an authenticated request context (no user email or orgId found).",
    );
  }

  const scratchPath = isScratchWorkspacePath(filePath);
  if (!ok && !scratchPath) {
    throw new Error(
      `Refusing to save a failed provider response to durable workspace file "${filePath}" (status ${status}). Use a scratch/... path for diagnostics.`,
    );
  }

  const mimeType = contentType?.split(";")[0].trim() ?? "text/plain";
  const meta = await writeWorkspaceFile(
    scope,
    filePath,
    responseText,
    mimeType,
    {
      maxFileBytes: maxSaveBytes,
    },
  );
  const bytes = Buffer.byteLength(responseText, "utf8");
  const preview = responseText.slice(0, 2000);
  return {
    savedToFile: true,
    savedTo: filePath,
    status,
    ok,
    bytes,
    contentType: mimeType,
    preview: preview.length < responseText.length ? `${preview}…` : preview,
    ...(scratchPath ? {} : { file: toWorkspaceFileCard(meta) }),
  };
}

async function fetchAllPages(
  config: FetchAllPagesConfig,
  executeOnePage: (extra?: {
    query?: Record<string, string>;
    bodyCursor?: { path: string; value: string };
  }) => Promise<{
    text: string;
    contentType: string | null;
    status: number;
    ok: boolean;
    truncated: boolean;
  }>,
): Promise<{
  items: unknown[];
  pageCount: number;
  lastStatus: number;
  lastContentType: string | null;
  truncated: boolean;
  nextCursor: string | null;
}> {
  const maxPages = Math.min(
    Number.isFinite(config.maxPages) && config.maxPages! > 0
      ? config.maxPages!
      : 10,
    FETCH_ALL_PAGES_MAX,
  );

  const items: unknown[] = [];
  let cursor: string | undefined;
  let pageCount = 0;
  let lastStatus = 0;
  let lastContentType: string | null = null;
  let truncated = false;

  if (!config.cursorParam && !config.cursorBodyPath) {
    throw new Error(
      "fetchAllPages requires cursorParam or cursorBodyPath to send the next cursor.",
    );
  }
  if (config.cursorParam && config.cursorBodyPath) {
    throw new Error(
      "fetchAllPages accepts exactly one cursor method: cursorParam or cursorBodyPath.",
    );
  }

  while (pageCount < maxPages) {
    const extra: {
      query?: Record<string, string>;
      bodyCursor?: { path: string; value: string };
    } = {};
    if (cursor) {
      if (config.cursorParam) extra.query = { [config.cursorParam]: cursor };
      if (config.cursorBodyPath) {
        extra.bodyCursor = { path: config.cursorBodyPath, value: cursor };
      }
    }

    const page = await executeOnePage(pageCount > 0 ? extra : undefined);
    lastStatus = page.status;
    lastContentType = page.contentType;
    pageCount++;

    if (!page.ok) {
      const preview = page.text.replace(/\s+/g, " ").trim().slice(0, 500);
      throw new Error(
        `fetchAllPages request failed with HTTP ${page.status}${
          preview ? `: ${preview}` : ""
        }`,
      );
    }

    if (page.truncated) {
      throw new Error(
        `fetchAllPages page ${pageCount} was cut at the response size limit, so its items and next cursor are incomplete. Request smaller pages (a lower limit or fewer fields) or add a server-side filter.`,
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(page.text);
    } catch {
      body = page.text;
    }

    if (config.itemsPath) {
      const extracted = dotGet(body, config.itemsPath);
      if (Array.isArray(extracted)) {
        items.push(...extracted);
      } else if (extracted !== undefined) {
        items.push(extracted);
      }
    } else {
      items.push(body);
    }

    const nextCursor = dotGet(body, config.cursorPath);
    if (
      !nextCursor ||
      nextCursor === "" ||
      nextCursor === null ||
      nextCursor === cursor
    ) {
      truncated = false;
      break;
    }
    cursor = String(nextCursor);
    truncated = pageCount >= maxPages;
  }

  return {
    items,
    pageCount,
    lastStatus,
    lastContentType,
    truncated,
    nextCursor: truncated ? (cursor ?? null) : null,
  };
}

const KEY_METHOD_BY_AUTH_TYPE: Record<string, CredentialMethod | undefined> = {
  none: "none",
  bearer: "api-key",
  "api-key-header": "api-key",
  basic: "basic",
  "basic-raw": "basic",
  "google-service-account": "service-account",
  "oauth-bearer": "oauth",
  "oauth-client-credentials": "client-credentials",
  "oauth-bearer-or-client-credentials": "client-credentials",
  "oauth-bearer-or-api-key-header": "api-key",
  "oauth-bearer-or-bearer-key": "api-key",
  "oauth-bearer-or-basic": "basic",
};

type SavedOAuthClientKey = [key: string, value: string | null | undefined];

/** Names a key only when exactly one ID/secret pair is half saved. */
function oauthClientMissing(
  prefix: string,
  label: string,
  pairs: Array<[SavedOAuthClientKey, SavedOAuthClientKey]>,
): CredentialUnavailableError {
  const halfSaved = pairs.filter(([id, secret]) => !id[1] !== !secret[1]);
  const onlyHalfSaved: (typeof pairs)[number] | undefined =
    halfSaved.length === 1 ? halfSaved[0] : undefined;
  const key = onlyHalfSaved?.find(([, value]) => !value)?.[0];
  return new CredentialUnavailableError("missing", {
    provider: prefix.toLowerCase(),
    providerLabel: label,
    method: "oauth-client",
    secretScope: "org",
    ...(key ? { key } : {}),
  });
}

/** The plain provider name people know, e.g. "Slack" for the Slack Web API. */
function providerDisplayName(
  id: string | undefined,
  fallback?: string,
): string | undefined {
  return (id && getWorkspaceConnectionProvider(id)?.label) || fallback || id;
}

function configDisplayName(config: {
  id: string;
  label: string;
  auth: { type: string };
}): string {
  const auth = config.auth as {
    workspaceProvider?: string;
    oauthProvider?: string;
  };
  return (
    providerDisplayName(
      auth.workspaceProvider ?? auth.oauthProvider ?? config.id,
      config.label,
    ) ?? config.label
  );
}

/** How and whose: the display facts "Ran with" and failures name. */
function describeCredentialSource(
  authType: string,
  providerLabel: string,
  source: Pick<ProviderApiResolvedCredential, "source" | "scope" | "scopeId">,
): {
  providerLabel: string;
  method?: CredentialMethod;
  grantType?: "user";
  secretScope?: CredentialSecretScope;
} {
  const secretScope: CredentialSecretScope | undefined =
    source.scope === "user" || source.scopeId?.startsWith("solo:")
      ? "user"
      : source.scope === "org" || source.scope === "workspace"
        ? "org"
        : undefined;
  if (source.source === "oauth_token") {
    return {
      providerLabel,
      method: "oauth",
      grantType: "user",
      secretScope: secretScope ?? "user",
    };
  }
  const method = KEY_METHOD_BY_AUTH_TYPE[authType];
  return {
    providerLabel,
    ...(method ? { method } : {}),
    ...(secretScope ? { secretScope } : {}),
  };
}

function fingerprint(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 12);
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlEncodeString(value: string): string {
  return base64UrlEncode(new TextEncoder().encode(value));
}

function pemToPkcs8(pem: string): Uint8Array {
  const body = pem
    .replace(/-----BEGIN [^-]+-----/g, "")
    .replace(/-----END [^-]+-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(body);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

const keyCache = new Map<string, Promise<CryptoKey>>();

async function privateKeyCacheKey(privateKeyPem: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(privateKeyPem) as BufferSource,
  );
  return `sha256:${base64UrlEncode(new Uint8Array(digest))}`;
}

async function importRs256Key(privateKeyPem: string): Promise<CryptoKey> {
  const cacheKey = await privateKeyCacheKey(privateKeyPem);
  let cached = keyCache.get(cacheKey);
  if (!cached) {
    cached = crypto.subtle.importKey(
      "pkcs8",
      pemToPkcs8(privateKeyPem) as BufferSource,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
    keyCache.set(cacheKey, cached);
  }
  return cached;
}

async function signRs256Jwt(
  payload: Record<string, unknown>,
  privateKeyPem: string,
): Promise<string> {
  const header = { alg: "RS256", typ: "JWT" };
  const signingInput = `${base64UrlEncodeString(
    JSON.stringify(header),
  )}.${base64UrlEncodeString(JSON.stringify(payload))}`;

  const key = await importRs256Key(privateKeyPem);
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(signingInput) as BufferSource,
  );

  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
}
