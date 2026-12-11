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

  constructor(cause: Error) {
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

export async function uploadFile(
  input: FileUploadInput,
): Promise<FileUploadResult | null> {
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
  // User-registered providers (S3, etc.) may be configured by sync runtime
  // state or request-scoped DB secrets. Builder still gets an explicit async
  // credential check below because its sync isConfigured() only checks env.
  if (provider && provider !== builderFileUploadProvider) {
    return provider.upload(input);
  }

  let hasBuilderCredential = false;
  try {
    const [{ canAuthorizeBuilderApiRequest }, { BUILDER_ASSETS_WRITE_SCOPE }] =
      await Promise.all([
        import("../server/builder-api-auth.js"),
        import("../server/builder-oauth.js"),
      ]);
    hasBuilderCredential = await canAuthorizeBuilderApiRequest(
      BUILDER_ASSETS_WRITE_SCOPE,
    );
  } catch (err) {
    // DB unavailable or credential store not ready — can't resolve a
    // credential. Return an unavailable-provider state below; never fall back
    // to SQL.
    console.warn(
      "[agent-native] Builder credential check failed:",
      err instanceof Error ? err.message : String(err),
    );
  }

  if (hasBuilderCredential) {
    return await builderFileUploadProvider.upload(input);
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
