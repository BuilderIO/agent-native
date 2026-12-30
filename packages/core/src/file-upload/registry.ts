import { builderFileUploadProvider } from "./builder.js";
import type {
  FileUploadDeleteInput,
  FileUploadInput,
  FileUploadProvider,
  FileUploadResult,
} from "./types.js";

interface FileUploadGlobals {
  __agentNativeFileUploadProviders?: Map<string, FileUploadProvider>;
  __agentNativeFileUploadWarnedFallback?: { value: boolean };
}
const globals = globalThis as typeof globalThis & FileUploadGlobals;
const providers: Map<string, FileUploadProvider> =
  (globals.__agentNativeFileUploadProviders ??= new Map());
const warnedFallbackRef: { value: boolean } =
  (globals.__agentNativeFileUploadWarnedFallback ??= { value: false });

export class FileUploadProviderUnavailableError extends Error {
  readonly errorCode = "file_upload_provider_unavailable";
  readonly statusCode = 503;

  constructor(cause: unknown) {
    super("File upload provider status is temporarily unavailable.", {
      cause,
    });
    this.name = "FileUploadProviderUnavailableError";
  }
}

export function registerFileUploadProvider(provider: FileUploadProvider): void {
  providers.set(provider.id, provider);
}

export function unregisterFileUploadProvider(id: string): void {
  providers.delete(id);
}

export function listFileUploadProviders(): FileUploadProvider[] {
  return [...providers.values()];
}

/**
 * Resolve a public upload URL only through a provider that claims ownership.
 * Each provider is checked independently: one provider whose check throws
 * (S3 reads its config from the DB) must not hide another's positive claim, so
 * this throws only when no provider claims the URL and at least one could not
 * answer — "unverifiable", never reported as "not owned".
 */
export async function findFileUploadProviderOwningUrl(
  url: string,
  signal?: AbortSignal,
): Promise<FileUploadProvider | null> {
  const candidates = [
    builderFileUploadProvider,
    ...[...providers.values()].filter((p) => p !== builderFileUploadProvider),
  ];
  const failures: unknown[] = [];
  const unverifiable: string[] = [];
  for (const provider of candidates) {
    if (signal?.aborted) return null;
    if (!provider.isOwnedUrl) continue;
    try {
      if (await provider.isOwnedUrl(url, signal)) return provider;
    } catch (error) {
      failures.push(error);
      unverifiable.push(provider.id);
    }
  }
  if (failures.length > 0) {
    throw new AggregateError(
      failures,
      `Upload URL ownership is unverifiable: ${unverifiable.join(", ")} failed its check`,
    );
  }
  return null;
}

export function getActiveFileUploadProvider(): FileUploadProvider | null {
  for (const provider of providers.values()) {
    if (provider.isConfigured()) return provider;
  }
  if (builderFileUploadProvider.isConfigured()) {
    return builderFileUploadProvider;
  }
  return null;
}

/**
 * Every registered provider's configured state for this request, in the same
 * precedence order `getActiveFileUploadProviderForRequest` walks. A status read
 * that needs both the list and the active provider derives the active one from
 * this instead of detecting each provider a second time.
 */
export async function listFileUploadProviderStatusesForRequest(): Promise<
  Array<{
    provider: FileUploadProvider;
    configured: boolean;
    unavailable: boolean;
  }>
> {
  return Promise.all(
    [...providers.values()].map(async (provider) => {
      try {
        return {
          provider,
          configured:
            provider.isConfigured() ||
            (provider.isConfiguredForRequest
              ? await provider.isConfiguredForRequest()
              : false),
          unavailable: false,
        };
      } catch {
        return { provider, configured: false, unavailable: true };
      }
    }),
  );
}

export async function getActiveFileUploadProviderForRequest(): Promise<FileUploadProvider | null> {
  for (const provider of providers.values()) {
    // The built-in provider's sync check only sees deployment configuration.
    // Always require request authorization, even when explicitly registered.
    if (provider === builderFileUploadProvider) {
      if (provider.isConfigured()) break;
      continue;
    }
    if (provider.isConfigured()) return provider;
    if (provider.isConfiguredForRequest) {
      if (await provider.isConfiguredForRequest()) return provider;
    }
  }
  const [{ canAuthorizeBuilderApiRequest }, { BUILDER_ASSETS_WRITE_SCOPE }] =
    await Promise.all([
      import("../server/builder-api-auth.js"),
      import("../server/builder-oauth.js"),
    ]);
  if (await canAuthorizeBuilderApiRequest(BUILDER_ASSETS_WRITE_SCOPE)) {
    return builderFileUploadProvider;
  }
  return null;
}

export async function deleteUploadedFile(
  providerId: string,
  input: FileUploadDeleteInput,
): Promise<boolean> {
  const provider =
    providerId === builderFileUploadProvider.id
      ? builderFileUploadProvider
      : providers.get(providerId);
  if (!provider?.delete) return false;
  return provider.delete(input);
}

export async function uploadFile({
  reportBuilderReauthorization,
  ...input
}: FileUploadInput & {
  reportBuilderReauthorization?: boolean;
}): Promise<FileUploadResult | null> {
  let provider: FileUploadProvider | null;
  try {
    provider = await getActiveFileUploadProviderForRequest();
  } catch (error) {
    const { McpOAuthRefreshUnavailableError } =
      await import("../mcp-client/oauth-client.js");
    if (error instanceof McpOAuthRefreshUnavailableError) {
      throw new FileUploadProviderUnavailableError(error);
    }
    throw error;
  }

  if (provider) return provider.upload(input);

  // A refresh may have completed since selection. Preserve the null contract
  // for queue and legacy callers that cannot surface reconnect guidance.
  const { canAuthorizeBuilderApiRequest, hasStoredBuilderApiOAuthGrant } =
    await import("../server/builder-api-auth.js");
  const { BUILDER_ASSETS_WRITE_SCOPE } =
    await import("../server/builder-oauth.js");
  let authorized: boolean;
  let reconnect = false;
  try {
    authorized = await canAuthorizeBuilderApiRequest(
      BUILDER_ASSETS_WRITE_SCOPE,
    );
    if (!authorized && reportBuilderReauthorization)
      reconnect = await hasStoredBuilderApiOAuthGrant();
  } catch (error) {
    throw new FileUploadProviderUnavailableError(error);
  }
  if (authorized) return builderFileUploadProvider.upload(input);
  if (reconnect) {
    const { ActionContractError } = await import("../action.js");
    throw new ActionContractError("Builder.io needs to be reconnected.", {
      errorCode: "builder_oauth_reauthorization_required",
      statusCode: 400,
    });
  }

  if (!warnedFallbackRef.value) {
    warnedFallbackRef.value = true;
    console.warn(
      "[agent-native] No file upload provider configured. " +
        "Use Builder.io (free tier available) in Settings → File uploads, " +
        "or register a custom provider (S3, R2, GCS, …) via registerFileUploadProvider().",
    );
  }
  return null;
}
