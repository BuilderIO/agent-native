export type NativeExternalAppId =
  | "zed"
  | "ghostty"
  | "zen"
  | "brave"
  | "lapce"
  | "codeedit"
  | "rscode"
  | "drawio"
  | "compositor"
  | "bruno"
  | "rustyfiles"
  | "musescore"
  | "helio"
  | "handy"
  | "hex"
  | "meetily"
  | "openwhispr"
  | "audacity"
  | "anarlog"
  | "mixxx"
  | "kdenlive"
  | "shotcut";

export interface NativeExternalLaunchOptions {
  /** Opt-in unpacked local WebExtension directories for this isolated launch (disabled by default). */
  readonly localExtensionDirs?: readonly string[] | undefined;
}

export interface NativeExternalModSpec {
  readonly menuBar?: boolean;
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  readonly unavailable?: string | undefined;
}

export interface NativeExternalAppStatus {
  readonly id: NativeExternalAppId;
  readonly supported: boolean;
  readonly installed: boolean;
  readonly source: "managed" | "system" | null;
  readonly appPath: string | null;
  readonly version: string | null;
  readonly pinnedVersion: string;
  readonly verified: boolean;
  readonly teamId: string | null;
  readonly running: boolean;
  readonly profileDir: string;
  readonly editableWorkspace: string;
  readonly canRollbackEdit: boolean;
  readonly profileEditId?: string;
  readonly restoredEditId?: string;
  readonly enabledMods: readonly string[];
  readonly mods: ReadonlyArray<
    NativeExternalModSpec & { readonly enabled: boolean }
  >;
}

export interface NativeExternalEditSession {
  readonly status: NativeExternalAppStatus;
  readonly workspace: string;
  readonly prompt: string;
}

export interface ManagedJsonKeyRecord {
  readonly value: unknown;
  readonly hadPrevious: boolean;
  readonly previous?: unknown;
}

export interface ManagedJsonParentRecord {
  readonly existed: boolean;
  readonly wasNonRecord: boolean;
  readonly previous?: unknown;
}

export interface NativeExternalStoredState {
  enabledMods: string[];
  managedKeys?: Record<string, ManagedJsonKeyRecord> | undefined;
  managedParents?: Record<string, ManagedJsonParentRecord> | undefined;
  managedTasks?: Record<string, unknown> | undefined;
  tasksFileCreated?: boolean | undefined;
  managedKeymaps?: Record<string, unknown> | undefined;
  keymapFileCreated?: boolean | undefined;
  managedThemes?: Record<string, string> | undefined;
  themesDirCreated?: boolean | undefined;
  managedFileCreated?: boolean | undefined;
  canRollbackEdit?: boolean | undefined;
  profileEditId?: string | undefined;
  restoredEditId?: string | undefined;
  installedAt?: number | undefined;
  source?: "managed" | "system" | undefined;
  version?: string | undefined;
}

type StoredState = NativeExternalStoredState;

export interface NativeExternalProfileCleanupResult {
  readonly state: NativeExternalStoredState;
  readonly errors: readonly string[];
}

type ProfileCleanupResult = NativeExternalProfileCleanupResult;

export interface NativeExternalManifest {
  readonly minDarwinMajor?: number | undefined;
  readonly minDarwinMinor?: number | undefined;
  readonly id: NativeExternalAppId;
  readonly name: string;
  readonly version: string;
  /** Minimum version required to support isolated profile launch flags (e.g. Zed --user-data-dir). */
  readonly minCompatibleVersion: string;
  readonly normalizeVersion?:
    | ((rawVersion: string | null) => string | null)
    | undefined;
  readonly sha256: string;
  readonly bytes: number;
  readonly maxDownloadBytes: number;
  readonly urls: readonly string[];
  readonly bundleName: string;
  readonly executableName: string;
  readonly bundleId: string;
  readonly teamId: string;
  readonly license: string;
  readonly sourceUrl: string;
  readonly systemAppNames: readonly string[];
  /** Strip HFS+ FinderInfo detritus when extracting DMG bundles while keeping quarantine (`--qtn`). */
  readonly stripCopyMetadataPreserveQuarantine?: boolean | undefined;
  /** Require macOS Gatekeeper assessment (`spctl --assess --type execute`) in addition to codesign. */
  readonly verifyGatekeeper?: boolean | undefined;
  /** Keep live managed layout tracking when rolling back a sibling layout file rather than raw prefs. */
  readonly preserveLiveManagedStateOnRollback?: boolean | undefined;
  /** Refuse live profile writes and duplicate isolated spawns while the browser profile is running. */
  readonly guardWhileRunning?: boolean | undefined;
  readonly mods: readonly NativeExternalModSpec[];
  readonly editableRelativeDir: string;
  readonly editableFiles: readonly string[];
  readonly editableDirs?: readonly string[] | undefined;
  readonly validateEditableFile?:
    | ((file: string, content: string) => void)
    | undefined;
  readonly editPrompt?: (workspaceDir: string) => string;
  readonly syncProfile: (
    profileDir: string,
    enabledMods: ReadonlySet<string>,
    state: StoredState,
  ) => Promise<StoredState>;
  readonly cleanupProfile?: (
    profileDir: string,
    state: StoredState,
  ) => Promise<ProfileCleanupResult>;
  readonly buildLaunch: (
    profileDir: string,
    baseEnv: NodeJS.ProcessEnv,
    options?: NativeExternalLaunchOptions,
    enabledMods?: ReadonlySet<string> | readonly string[],
  ) => {
    readonly args: readonly string[];
    readonly env: NodeJS.ProcessEnv;
    readonly sandboxProfile?: string;
  };
}
