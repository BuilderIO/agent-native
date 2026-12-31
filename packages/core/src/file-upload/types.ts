export interface FileUploadInput {
  data: Uint8Array | Buffer;
  filename?: string;
  mimeType?: string;
  ownerEmail?: string;
  stableUrl?: boolean;
  recordAsset?: boolean;
}

export interface FileUploadResult {
  url: string;
  id?: string;
  provider: string;
}

export interface FileUploadDeleteInput {
  url: string;
  id?: string;
}

export interface ResumableUploadSession {
  sessionId: string;
  meta: Record<string, unknown>;
}

export interface ResumableChunkResult {
  ok: boolean;
  status: number;
  updatedMeta?: Record<string, unknown>;
}

export interface FileUploadProvider {
  id: string;
  name: string;
  isConfigured: () => boolean;
  isConfiguredForRequest?: () => Promise<boolean>;
  isOwnedUrl?: (
    url: string,
    signal?: AbortSignal,
  ) => boolean | Promise<boolean>;
  /**
   * Exact origins this provider allows the attachment hydration fetch to reach
   * on a private network. Only deployment-owned storage may return an origin;
   * workspace-configured or user-supplied origins must stay blocked.
   */
  trustedPrivateOriginsForOwnedUrl?: (
    url: string,
    signal?: AbortSignal,
  ) => readonly string[] | Promise<readonly string[]>;
  /**
   * True when the provider can serve files without a public base URL (for
   * example by reading objects through signed requests). The shared storage
   * settings form makes the Public URL field optional only then.
   */
  publicBaseUrlOptional?: boolean;
  upload: (input: FileUploadInput) => Promise<FileUploadResult>;
  /** Resolves true when the object was deleted or was already missing. */
  delete?: (input: FileUploadDeleteInput) => Promise<boolean>;
  resumable?: {
    startSession(
      filename: string,
      mimeType: string,
      maxBytes: number,
    ): Promise<ResumableUploadSession>;
    relayChunk(
      session: ResumableUploadSession,
      contentRange: string,
      bytes: Uint8Array,
      options?: { mimeType?: string },
    ): Promise<ResumableChunkResult>;
    completeSession(
      session: ResumableUploadSession,
      filename: string,
      options?: { stableUrl?: boolean; recordAsset?: boolean },
    ): Promise<string>;
    abortSession?(session: ResumableUploadSession): Promise<void>;
  };
}
