import type { CodeAgentPermissionMode } from "./code-agents";
import type { DesktopDesignPreviewRect } from "./design-preview-placement";
import type {
  DesktopShortcutSettings,
  DesktopShortcutUpdateResult,
  DesktopShortcutUpsertRequest,
} from "./desktop-shortcuts";
import type {
  DesktopEnvironmentLane,
  DesktopEnvironmentLanePreference,
} from "./environment-lane";
import type {
  QuickPromptSettings,
  QuickPromptPreferences,
} from "./quick-prompt";

export const IPC = {
  WINDOW_MINIMIZE: "window:minimize",
  WINDOW_TOGGLE_WINDOW_MODE: "window:toggle-window-mode",
  WINDOW_CLOSE: "window:close",
  WINDOW_NATIVE_BUTTONS_VISIBILITY: "window:native-buttons-visibility",

  // Handled only when a host extension registers them (src/main/host-extensions).
  EXTENSIONS_MEETING_ONBOARDING_HOST: "extensions:meeting-onboarding-host",
  EXTENSIONS_VOICE_ONBOARDING: "extensions:voice-onboarding",

  INTER_APP_SEND: "inter-app:send",
  INTER_APP_MESSAGE: "inter-app:message",

  APP_STATUS: "app:status",
  OAUTH_POPUP_CLOSED: "oauth:popup:closed",
  OAUTH_POPUP_CANCEL: "oauth:popup:cancel",
  OAUTH_SYSTEM_BROWSER_RETURNED: "oauth:system-browser:returned",

  IDENTITY_STATUS_GET: "identity:status:get",
  IDENTITY_ONBOARDING_SCOPE_GET: "identity:onboarding-scope:get",
  IDENTITY_AVAILABILITY_GET: "identity:availability:get",
  IDENTITY_STATUS_CHANGED: "identity:status:changed",
  // The verified account changed, possibly without a status change.
  IDENTITY_ACCOUNT_CHANGED: "identity:account:changed",
  IDENTITY_SETTINGS_GET: "identity:settings:get",
  IDENTITY_SSO_ENABLED_SET: "identity:sso-enabled:set",
  IDENTITY_ENVIRONMENT_LANE_GET: "identity:environment-lane:get",
  IDENTITY_ENVIRONMENT_LANE_SET: "identity:environment-lane:set",
  IDENTITY_APP_SESSION_ENSURE: "identity:app-session:ensure",
  IDENTITY_SIGN_IN: "identity:sign-in",
  IDENTITY_AUTHENTICATE: "identity:authenticate",
  IDENTITY_MAGIC_LINK_REQUEST: "identity:magic-link:request",
  IDENTITY_SIGN_OUT: "identity:sign-out",

  APPS_LOAD: "apps:load",
  APPS_LOAD_WORKSPACE: "apps:load-workspace",
  APPS_ADD: "apps:add",
  APPS_REMOVE: "apps:remove",
  APPS_UPDATE: "apps:update",
  APPS_REORDER: "apps:reorder",
  APPS_RESET: "apps:reset",
  APPS_CHOOSE_LOCAL_FOLDER: "apps:choose-local-folder",
  APPS_GET_CREATION_SETTINGS: "apps:get-creation-settings",
  APPS_UPDATE_CREATION_SETTINGS: "apps:update-creation-settings",
  APPS_CREATE_FROM_PROMPT: "apps:create-from-prompt",
  APPS_PREPARE_LOCAL_CODE_CHANGE: "apps:prepare-local-code-change",
  APPS_SHOW_CONTEXT_MENU: "apps:show-context-menu",

  DESKTOP_CHAT_GET_API_URL: "desktop-chat:get-api-url",
  DESKTOP_CHAT_GET_TERMINAL_INFO_URL: "desktop-chat:get-terminal-info-url",
  DESKTOP_CHAT_OPEN_APP: "desktop-chat:open-app",

  PLAN_FILES_GET_FOLDER: "plan-files:get-folder",
  PLAN_FILES_CHOOSE_FOLDER: "plan-files:choose-folder",
  PLAN_FILES_WRITE: "plan-files:write",
  PLAN_FILES_READ: "plan-files:read",
  PLAN_FILES_CLEAR_FOLDER: "plan-files:clear-folder",

  CONTENT_FILES_GET_FOLDER: "content-files:get-folder",
  CONTENT_FILES_CHOOSE_FOLDER: "content-files:choose-folder",
  CONTENT_FILES_ASSOCIATE_SOURCE: "content-files:associate-source",
  CONTENT_FILES_WRITE: "content-files:write",
  CONTENT_FILES_WRITE_FILE: "content-files:write-file",
  CONTENT_FILES_DELETE_FILE: "content-files:delete-file",
  CONTENT_FILES_READ: "content-files:read",
  CONTENT_FILES_REVEAL_FILE: "content-files:reveal-file",
  CONTENT_FILES_CLEAR_FOLDER: "content-files:clear-folder",
  CONTENT_FILES_SUBSCRIBE_CHANGES: "content-files:subscribe-changes",
  CONTENT_FILES_UNSUBSCRIBE_CHANGES: "content-files:unsubscribe-changes",
  CONTENT_FILES_CHANGED: "content-files:changed",

  SET_ACTIVE_APP: "webview:set-active-app",
  SET_ACTIVE_WEBVIEW: "webview:set-active-webview",
  SET_WEBVIEW_BACKGROUND_THROTTLING: "webview:set-background-throttling",

  DESIGN_PREVIEW_REQUEST: "design-preview:request",
  DESIGN_PREVIEW_STATE: "design-preview:state",

  CLIPBOARD_WRITE_TEXT: "clipboard:write-text",
  SHELL_OPEN_EXTERNAL: "shell:open-external",

  UPDATE_CHECK: "update:check",
  UPDATE_DOWNLOAD: "update:download",
  UPDATE_INSTALL: "update:install",
  UPDATE_GET_STATUS: "update:get-status",
  UPDATE_STATUS_CHANGED: "update:status-changed",

  CODE_AGENTS_LIST_RUNS: "code-agents:list-runs",
  CODE_AGENTS_LIST_SCHEDULES: "code-agents:list-schedules",
  CODE_AGENTS_CREATE_SCHEDULE: "code-agents:create-schedule",
  CODE_AGENTS_UPDATE_SCHEDULE: "code-agents:update-schedule",
  CODE_AGENTS_DELETE_SCHEDULE: "code-agents:delete-schedule",
  CODE_AGENTS_RUN_SCHEDULE_NOW: "code-agents:run-schedule-now",
  CODE_AGENTS_LIST_WORKTREES: "code-agents:list-worktrees",
  CODE_AGENTS_CREATE_RUN: "code-agents:create-run",
  CODE_AGENTS_FORK_RUN: "code-agents:fork-run",
  CODE_AGENTS_RESTORE_WORKTREE: "code-agents:restore-worktree",
  CODE_AGENTS_REMOTE_WAITLIST: "code-agents:remote-waitlist",
  CODE_AGENTS_LIST_MODELS: "code-agents:list-models",
  CODE_AGENTS_READ_TRANSCRIPT: "code-agents:read-transcript",
  CODE_AGENTS_APPEND_FOLLOW_UP: "code-agents:append-follow-up",
  CODE_AGENTS_PORTAL_TRANSFER_RUN: "code-agents:portal-transfer-run",
  CODE_AGENTS_PORTAL_TRANSFER_ALL: "code-agents:portal-transfer-all",
  CODE_AGENTS_UPDATE_RUN: "code-agents:update-run",
  CODE_AGENTS_CONTROL_RUN: "code-agents:control-run",
  CODE_AGENTS_RETRY_RUN: "code-agents:retry-run",
  CODE_AGENTS_RERUN_RUN: "code-agents:rerun-run",
  CODE_AGENTS_GET_HOST_METADATA: "code-agents:get-host-metadata",
  CODE_AGENTS_COMPUTER_SETUP: "code-agents:computer-setup",
  CODE_AGENTS_LIST_CODE_PACKS: "code-agents:list-code-packs",
  CODE_AGENTS_LIST_PROJECTS: "code-agents:list-projects",
  CODE_AGENTS_SELECT_PROJECT: "code-agents:select-project",
  CODE_AGENTS_CHOOSE_PROJECT: "code-agents:choose-project",
  CODE_AGENTS_LIST_MIGRATION_RUNS: "code-agents:list-migration-runs",
  CODE_AGENTS_OPEN_TERMINAL: "code-agents:open-terminal",
  CODE_AGENTS_OPEN_CODEX_LOGIN: "code-agents:open-codex-login",
  CODE_AGENTS_REMOTE_CONNECTOR_GET_STATUS:
    "code-agents:remote-connector:get-status",
  CODE_AGENTS_REMOTE_CONNECTOR_SET_ENABLED:
    "code-agents:remote-connector:set-enabled",
  CODE_AGENTS_REMOTE_CONNECTOR_PAIR: "code-agents:remote-connector:pair",
  CODE_AGENTS_PROVIDER_SETTINGS_GET: "code-agents:provider-settings:get",
  CODE_AGENTS_PROVIDER_SETTINGS_UPDATE: "code-agents:provider-settings:update",
  CODE_AGENTS_BUILDER_STATUS_GET: "code-agents:builder-status:get",
  CODE_AGENTS_BUILDER_ACTIVATE: "code-agents:builder:activate",
  CODE_AGENTS_BUILDER_CONNECT_OPEN: "code-agents:builder:connect-open",

  DEEP_LINK_OPEN: "deep-link:open",

  SHORTCUTS_ACTIVATE: "shortcuts:activate",
  SHORTCUTS_ACTIVATE_ACK: "shortcuts:activate-ack",
  SHORTCUTS_LOAD: "shortcuts:load",
  SHORTCUTS_UPSERT: "shortcuts:upsert",
  SHORTCUTS_REMOVE: "shortcuts:remove",

  QUICK_PROMPT_LOAD: "quick-prompt:load",
  QUICK_PROMPT_UPDATE: "quick-prompt:update",
  QUICK_PROMPT_DISMISS: "quick-prompt:dismiss",
  QUICK_PROMPT_SET_PICKER_OPEN: "quick-prompt:set-picker-open",
  QUICK_PROMPT_SET_SETUP_REQUIRED: "quick-prompt:set-setup-required",
  QUICK_PROMPT_OPEN_PROVIDER_SETTINGS: "quick-prompt:open-provider-settings",
  QUICK_PROMPT_HIDDEN: "quick-prompt:hidden",
  QUICK_PROMPT_SUBMIT: "quick-prompt:submit",
} as const;

export interface DesktopTerminalContext {
  appId: string;
  path?: string;
  view?: string;
}

export type CodeAgentScheduleScope = "global" | "thread";
export type CodeAgentScheduleStatus = "queued" | "completed" | "errored";

export interface CodeAgentSchedule {
  schemaVersion: 1;
  id: string;
  name: string;
  prompt: string;
  scope: CodeAgentScheduleScope;
  targetRunId?: string;
  intervalMinutes: number;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  nextRunAt: string;
  lastRunAt?: string;
  lastStatus?: CodeAgentScheduleStatus;
  lastError?: string;
  lastTriggeredRunId?: string;
  createdByRunId?: string;
}

export interface CodeAgentScheduleListResult {
  status: "ok" | "unavailable";
  schedules: CodeAgentSchedule[];
  error?: string;
}

export interface CodeAgentScheduleResult {
  ok: boolean;
  schedule?: CodeAgentSchedule;
  message: string;
  error?: string;
}

export type UpdateStatus =
  | { state: "idle" }
  | { state: "unsupported"; reason: string }
  | { state: "checking" }
  | { state: "available"; version: string; releaseNotes?: string }
  | { state: "not-available"; currentVersion: string }
  | {
      state: "downloading";
      percent: number;
      bytesPerSecond?: number;
      transferred?: number;
      total?: number;
    }
  | { state: "downloaded"; version: string; releaseNotes?: string }
  | { state: "error"; message: string };

export type {
  DesktopEnvironmentLane,
  DesktopEnvironmentLanePreference,
} from "./environment-lane";

export type DesktopIdentityStatus =
  | "idle"
  | "signing-in"
  | "signed-in"
  | "sign-in-required"
  | "failed";

export interface DesktopIdentitySettings {
  ssoEnabled: boolean;
}

export interface DesktopEnvironmentLaneState {
  preference: DesktopEnvironmentLanePreference;
  lane: DesktopEnvironmentLane;
  eligible: boolean;
}

export interface ActiveWebviewTarget {
  appId: string;
  webContentsId?: number;
  active?: boolean;
  hostBounds?: DesktopDesignPreviewRect;
}

export interface InterAppMessage {
  from: string;
  targetAppId: string;
  event: string;
  data: unknown;
}

export interface LocalAppFolderInfo {
  path: string;
  name: string;
  devUrl: string;
  devPort: number;
  devCommand: string;
  packageManager?: string;
  warning?: string;
}

export interface LocalAppFolderSelectResult {
  ok: boolean;
  folder?: LocalAppFolderInfo;
  error?: string;
}

export interface DesktopAppCreationSettings {
  appsRoot: string;
}

export interface DesktopAppCreationSettingsUpdateResult {
  ok: boolean;
  settings: DesktopAppCreationSettings;
  error?: string;
}

export interface DesktopCreateAppRequest {
  prompt: string;
  appsRoot?: string;
  engine?: string;
  model?: string;
  effort?: string;
  attachments?: unknown[];
}

export type DesktopIdentityAuthMode = "sign-in" | "sign-up";

export interface DesktopIdentityAuthRequest {
  mode: DesktopIdentityAuthMode;
  email: string;
  password: string;
}

export interface DesktopIdentityAuthResult {
  ok: boolean;
  email?: string;
  error?: string;
}

export interface DesktopIdentityMagicLinkRequest {
  email: string;
}

export interface DesktopIdentityMagicLinkResult {
  ok: boolean;
  email?: string;
  pending?: boolean;
  error?: string;
}

export interface DesktopWorkspaceAppListResult {
  enabled: boolean;
  apps: import("@agent-native/shared-app-config").AppConfig[];
  unavailable?: boolean;
}

export interface DesktopPrepareLocalCodeChangeRequest {
  appId: string;
  prompt: string;
}

export interface DesktopCreateAppResult {
  ok: boolean;
  apps: import("@agent-native/shared-app-config").AppConfig[];
  app?: import("@agent-native/shared-app-config").AppConfig;
  run?: CodeAgentRun;
  message: string;
  error?: string;
}

export type DesktopPrepareLocalCodeChangeResult = DesktopCreateAppResult;

export type DesktopAppContextAction =
  | "edit"
  | "remove"
  | "move-up"
  | "move-down";

export type DesktopAppRuntimeState =
  | "waiting"
  | "starting"
  | "running"
  | "stopped"
  | "error";

export interface DesktopAppRuntimeStatus {
  appId: string;
  state: DesktopAppRuntimeState;
  message?: string;
}

export interface DesktopPlanMdxFolder {
  "plan.mdx": string;
  "canvas.mdx"?: string;
  "prototype.mdx"?: string;
  ".plan-state.json"?: string;
  "assets/"?: Record<string, string>;
}

export interface DesktopPlanFilesFolder {
  name: string;
  planId: string;
  title?: string;
  updatedAt?: string;
}

export interface DesktopPlanFilesFolderRequest {
  planId: string;
}

export interface DesktopPlanFilesChooseFolderRequest {
  planId: string;
  title?: string;
}

export interface DesktopPlanFilesWriteRequest {
  planId: string;
  title?: string;
  mdx: DesktopPlanMdxFolder;
}

export interface DesktopPlanFilesReadRequest {
  planId: string;
}

export interface DesktopPlanFilesClearFolderRequest {
  planId: string;
}

export type DesktopPlanFilesResult =
  | {
      ok: true;
      folder: DesktopPlanFilesFolder;
      files?: string[];
      mdx?: DesktopPlanMdxFolder;
      controlResources?: Record<string, string>;
    }
  | {
      ok: false;
      error: string;
      canceled?: boolean;
      folder?: DesktopPlanFilesFolder;
    };

export interface DesktopContentFilesFolder {
  id?: string;
  name: string;
  kind?: "persistent" | "temporary";
  repository?: DesktopContentFilesRepository;
  contentSource?: {
    sourceId: string;
    databaseId?: string;
  };
  path?: string;
  sourcePrefix?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DesktopContentFilesRepository {
  localId: string;
  branch?: string;
  commit?: string;
  detached?: boolean;
}

export interface DesktopContentFilesWriteRequest {
  folderId?: string;
  files: Record<string, string>;
  expectedRevisions: Record<string, string | null>;
}

export interface DesktopContentFileWriteRequest {
  folderId?: string;
  path: string;
  content: string;
  expectedRevision?: string | null;
}

export interface DesktopContentFileRevealRequest {
  folderId?: string;
  path: string;
}

export interface DesktopContentFileDeleteRequest {
  folderId?: string;
  path: string;
  expectedRevision: string;
}

export interface DesktopContentFilesFolderRequest {
  folderId?: string;
}

export interface DesktopContentFilesAssociateSourceRequest {
  folderId: string;
  sourceId: string;
  databaseId?: string;
}

export interface DesktopContentFilesClearFolderRequest {
  folderId?: string;
}

export interface DesktopContentFilesChangesRequest {
  folderId?: string;
}

export interface DesktopContentFilesChange {
  folderId: string;
  revision: string;
  changedAt: string;
  missing?: boolean;
  reason?: "attached" | "changed" | "missing";
}

export type DesktopContentFilesResult =
  | {
      ok: true;
      folder: DesktopContentFilesFolder;
      folders?: DesktopContentFilesFolder[];
      files?: string[];
      sources?: Record<string, string>;
      revisions?: Record<string, string>;
      identities?: Record<string, string>;
      skipped?: string[];
      controlResources?: Record<string, string>;
    }
  | {
      ok: false;
      error: string;
      code?:
        | "conflict"
        | "unavailable"
        | "invalid-request"
        | "not-found"
        | "denied";
      canceled?: boolean;
      folder?: DesktopContentFilesFolder;
      folders?: DesktopContentFilesFolder[];
      conflict?: {
        path: string;
        expectedRevision?: string | null;
        actualRevision?: string;
      };
    };

export type CodeAgentRunStatus =
  | "queued"
  | "running"
  | "paused"
  | "needs-approval"
  | "completed"
  | "errored"
  | "unknown";

export interface CodeAgentRunProgress {
  label?: string;
  completed: number;
  total: number;
  failed?: number;
  percent: number;
}

export interface CodeAgentRunDetail {
  label: string;
  value: string;
}

export type CodeAgentReasoningEffort =
  | "auto"
  | "none"
  | "minimal"
  | "low"
  | "medium"
  | "high"
  | "xhigh"
  | "max";

export interface CodeAgentModelSelection {
  engine?: string;
  model?: string;
  effort?: CodeAgentReasoningEffort | (string & {});
}

export interface CodeAgentModelOption {
  engine: string;
  engineLabel: string;
  model: string;
  label: string;
  description?: string;
  configured?: boolean;
  statusLabel?: string;
  isSubscription?: boolean;
}

export interface CodeAgentModelListResult {
  status: "ok" | "unavailable";
  models: CodeAgentModelOption[];
  selected?: CodeAgentModelSelection;
  error?: string;
}

export interface CodeAgentPromptAttachment {
  name: string;
  type?: string;
  size?: number;
  text?: string;
  /** Length of the whole file when `text` holds only its head. */
  totalChars?: number;
  readError?: "read-failed" | "too-large" | "not-utf8";
  dataUrl?: string;
}

export interface CodeAgentProjectCommand {
  kind: "command";
  name: string;
  path: string;
  relativePath: string;
  description?: string;
  argumentHint?: string;
  reserved: boolean;
  body?: string;
}

export interface CodeAgentProjectSkill {
  kind: "skill";
  name: string;
  path: string;
  relativePath: string;
  description?: string;
  body?: string;
}

export interface CodeAgentCodePack {
  schemaVersion: 1;
  root: string;
  commands: CodeAgentProjectCommand[];
  skills: CodeAgentProjectSkill[];
}

export interface CodeAgentCodePackResult {
  status: "ok" | "unavailable";
  pack?: CodeAgentCodePack;
  error?: string;
}

export interface CodeAgentProjectFolder {
  id: string;
  path: string;
  name: string;
  updatedAt?: string;
}

export interface CodeAgentProjectListResult {
  status: "ok" | "unavailable";
  projects: CodeAgentProjectFolder[];
  selectedPath?: string;
  defaultPath?: string;
  error?: string;
}

export interface CodeAgentProjectSelectResult {
  ok: boolean;
  project?: CodeAgentProjectFolder;
  projects: CodeAgentProjectFolder[];
  selectedPath?: string;
  error?: string;
}

export interface CodeAgentQueueMetadata {
  queued: boolean;
  queuedAt?: string;
  queuedBy?: "desktop" | "cli" | "host" | (string & {});
  queueId?: string;
  queuePosition?: number;
  attempt?: number;
  retryOf?: string;
  rerunOf?: string;
}

export interface CodeAgentSteeringMetadata {
  cwd?: string;
  permissionMode?: CodeAgentPermissionMode;
  engine?: string;
  model?: string;
  effort?: CodeAgentReasoningEffort | (string & {});
  attachments?: CodeAgentPromptAttachment[];
}

export interface CodeAgentRun {
  id: string;
  goalId: string;
  title: string;
  subtitle?: string;
  kind?: string;
  source?: string;
  sourceLabel?: string;
  status: CodeAgentRunStatus;
  phase?: string;
  needsApproval?: boolean;
  progress?: CodeAgentRunProgress;
  details?: CodeAgentRunDetail[];
  surfaceUrl?: string;
  createdAt: string;
  updatedAt: string;
  metadata?: Record<string, unknown>;
}

export interface CodeAgentMigrationRun extends CodeAgentRun {
  name: string;
  sourceRoot: string;
  outputRoot: string;
  target: string;
  phase: string;
  approved: boolean;
  taskCount: number;
  passedTaskCount: number;
  failedTaskCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CodeAgentRunListResult<
  TRun extends CodeAgentRun = CodeAgentRun,
> {
  status: "ok" | "unauthorized" | "unavailable";
  goalId?: string;
  runs: TRun[];
  workbenchUrl?: string;
  error?: string;
}

export type CodeAgentTranscriptEventType =
  | "user"
  | "system"
  | "artifact"
  | "status";

export interface CodeAgentTranscriptEvent {
  id: string;
  runId: string;
  type: CodeAgentTranscriptEventType;
  title?: string;
  text: string;
  createdAt: string;
  artifactPath?: string;
  artifactUrl?: string;
  metadata?: Record<string, unknown>;
  signal?: "credential-gap";
}

export interface CodeAgentTranscriptRequest {
  goalId?: string;
  runId: string;
}

export interface CodeAgentTranscriptResult {
  status: "ok" | "unavailable";
  runId?: string;
  events: CodeAgentTranscriptEvent[];
  eventFile?: string;
  error?: string;
}

export interface CodeAgentCreateRunRequest {
  goalId?: string;
  prompt: string;
  cwd?: string;
  executionTarget?: CodeAgentExecutionTarget;
  worktree?: CodeAgentWorktreeSelection;
  permissionMode?: CodeAgentPermissionMode;
  engine?: string;
  model?: string;
  effort?: CodeAgentReasoningEffort | (string & {});
  attachments?: CodeAgentPromptAttachment[];
  metadata?: Record<string, unknown>;
}

export interface CodeAgentCreateRunResult {
  ok: boolean;
  run?: CodeAgentRun;
  event?: CodeAgentTranscriptEvent;
  eventFile?: string;
  message: string;
  error?: string;
}

export type CodeAgentWorktreeMode = "new" | "named";

export interface CodeAgentWorktreeSelection {
  mode: CodeAgentWorktreeMode;
  name?: string;
}

export type CodeAgentWorktreeState =
  | "available"
  | "attached"
  | "cleanup-pending"
  | "recoverable"
  | "removed"
  | "error";

export interface CodeAgentWorktreeSummary {
  id: string;
  name: string;
  branch: string;
  path: string;
  sourcePath: string;
  state: CodeAgentWorktreeState;
  attached: boolean;
  lastUsedAt: string;
  lastCleanupError?: string;
}

export interface CodeAgentWorktreeListResult {
  status: "ok" | "unavailable";
  sourcePath: string;
  worktrees: CodeAgentWorktreeSummary[];
  error?: string;
}

export interface CodeAgentForkRunRequest {
  goalId?: string;
  sourceRunId: string;
  executionTarget: "local" | "worktree";
}

export interface CodeAgentForkRunResult {
  ok: boolean;
  sourceRunId: string;
  run?: CodeAgentRun;
  message: string;
  error?: string;
}

export interface CodeAgentRestoreWorktreeRequest {
  worktreeId: string;
  runId?: string;
}

export interface CodeAgentRestoreWorktreeResult {
  ok: boolean;
  worktreeId: string;
  run?: CodeAgentRun;
  message: string;
  error?: string;
}

export interface CodeAgentFollowUpRequest {
  goalId?: string;
  runId: string;
  prompt: string;
  followUpMode?: "immediate" | "queued";
  permissionMode?: CodeAgentPermissionMode;
  engine?: string;
  model?: string;
  effort?: CodeAgentReasoningEffort | (string & {});
  attachments?: CodeAgentPromptAttachment[];
  metadata?: Record<string, unknown>;
}

export interface CodeAgentFollowUpResult {
  ok: boolean;
  event?: CodeAgentTranscriptEvent;
  eventFile?: string;
  message: string;
  error?: string;
}

export interface CodeAgentPortalTransferRequest {
  runId: string;
  portalHostId?: string;
}

export interface CodeAgentPortalTransferItem {
  runId: string;
  title?: string;
  ok: boolean;
  eventCount?: number;
  message: string;
  error?: string;
}

export interface CodeAgentPortalTransferResult {
  ok: boolean;
  runId: string;
  run?: CodeAgentRun;
  host?: { id: string; label: string };
  eventCount?: number;
  message: string;
  error?: string;
}

export interface CodeAgentPortalTransferAllRequest {
  portalHostId?: string;
}

export interface CodeAgentPortalTransferAllResult {
  ok: boolean;
  host?: { id: string; label: string };
  transferred: CodeAgentPortalTransferItem[];
  skipped: CodeAgentPortalTransferItem[];
  failed: CodeAgentPortalTransferItem[];
  message: string;
  error?: string;
}

export interface CodeAgentUpdateRunRequest {
  goalId?: string;
  runId: string;
  permissionMode?: CodeAgentPermissionMode;
  engine?: string;
  model?: string;
  effort?: CodeAgentReasoningEffort | (string & {});
  metadata?: Record<string, unknown>;
}

export interface CodeAgentUpdateRunResult {
  ok: boolean;
  run?: CodeAgentRun;
  message: string;
  error?: string;
}

export interface CodeAgentTerminalRequest {
  cwd?: string;
  sourceRoot?: string;
  outputRoot?: string;
}

export interface CodeAgentTerminalResult {
  ok: boolean;
  cwd: string;
  error?: string;
}

export type CodeAgentRemoteConnectorState =
  | "disabled"
  | "unconfigured"
  | "starting"
  | "running"
  | "stopped"
  | "error";

export interface CodeAgentRemoteConnectorStatus {
  state: CodeAgentRemoteConnectorState;
  enabled: boolean;
  configured: boolean;
  configPath: string;
  relayUrl?: string;
  workspacePath?: string;
  pid?: number;
  startedAt?: string;
  lastExitAt?: string;
  lastExitCode?: number | null;
  lastExitSignal?: string | null;
  restartCount: number;
  nextRestartAt?: string;
  error?: string;
}

export interface CodeAgentRemoteConnectorControlResult {
  ok: boolean;
  status: CodeAgentRemoteConnectorStatus;
  error?: string;
}

export interface CodeAgentRemoteConnectorPairRequest {
  relayUrl?: string;
  label?: string;
  workspacePath?: string;
}

export interface CodeAgentRemoteConnectorPairResult {
  ok: boolean;
  status: CodeAgentRemoteConnectorStatus;
  deviceId?: string;
  message?: string;
  error?: string;
}

export type CodeAgentProviderId =
  | "builder"
  | "anthropic"
  | "openai"
  | "google"
  | "codex";

export type CodeAgentProviderCredentialKey =
  | "ANTHROPIC_API_KEY"
  | "OPENAI_API_KEY"
  | "GOOGLE_GENERATIVE_AI_API_KEY"
  | "BUILDER_PRIVATE_KEY"
  | "BUILDER_PUBLIC_KEY";

export interface CodeAgentBuilderConnectionStatus {
  configured: boolean;
  builderEnabled: boolean;
  connectUrl: string;
  appHost: string;
  apiHost: string;
  publicKeyConfigured: boolean;
  privateKeyConfigured: boolean;
  grants?: {
    org?: { connectedAt: number | null; needsReconnect: boolean };
    personal?: {
      connectedAt: number | null;
      needsReconnect: boolean;
      restricted: boolean;
    };
  } | null;
  effective?: "personal" | "org" | "workspace" | "env" | null;
  canConnect?: { org: boolean; personal: boolean };
  canDisconnect?: boolean;
  agentNativeProvisioningEnabled?: boolean;
  agentNativeProvisioningToken?: string;
  envManaged?: boolean;
  credentialSource?: "user" | "org" | "workspace" | "env";
  orgName?: string;
  connectError?: { message: string; at: number; code?: string };
  authError?: { message: string; at: number };
}

export type CodeAgentBuilderConnectionResult =
  | { state: "connected"; status: CodeAgentBuilderConnectionStatus }
  | { state: "disconnected"; status: CodeAgentBuilderConnectionStatus }
  | { state: "unavailable"; error: string };

export interface CodeAgentBuilderActivationRequest {
  provisioningToken: string;
  scope?: "org" | "personal";
  connectToken?: string | null;
  source?: string;
  flow?: string;
}

export type CodeAgentBuilderActivationResult =
  | { ok: true; scope?: "org" | "personal" }
  | { ok: false; code: string; message: string | null };

export interface CodeAgentBuilderConnectOpenRequest {
  connectAttemptId: string;
  scope?: "org" | "personal";
  source?: string;
  flow?: string;
}

export type CodeAgentBuilderConnectOpenResult =
  | { ok: true }
  | { ok: false; error: string };

export interface CodeAgentProviderStatus {
  id: CodeAgentProviderId;
  label: string;
  configured: boolean;
  configuredKeys: CodeAgentProviderCredentialKey[];
  missingKeys: CodeAgentProviderCredentialKey[];
  savedKeys: CodeAgentProviderCredentialKey[];
  source?:
    | "desktop-settings"
    | "desktop-managed"
    | "environment"
    | "mixed"
    | "local-codex";
  error?: string;
}

export interface CodeAgentProviderSettings {
  configured: boolean;
  configuredProviders: string[];
  providers: CodeAgentProviderStatus[];
  storagePath: string;
}

export type CodeAgentProviderSettingsUpdate = Partial<
  Record<CodeAgentProviderCredentialKey, string | null>
>;

export interface CodeAgentProviderSettingsUpdateResult {
  ok: boolean;
  settings: CodeAgentProviderSettings;
  message: string;
  error?: string;
}

export type CodeAgentControlCommand =
  | "resume"
  | "status"
  | "stop"
  | "approve"
  | "approve-always"
  | "deny";

export type CodeAgentHostControlCommand =
  | CodeAgentControlCommand
  | "retry"
  | "rerun";

export interface CodeAgentControlResult {
  ok: boolean;
  command: CodeAgentControlCommand;
  action?: "open-ui" | "refresh" | "none" | "select-run";
  run?: CodeAgentRun;
  message: string;
  error?: string;
}

export interface CodeAgentRerunRequest {
  goalId?: string;
  runId: string;
  prompt?: string;
  cwd?: string;
  executionTarget?: CodeAgentExecutionTarget;
  permissionMode?: CodeAgentPermissionMode;
  engine?: string;
  model?: string;
  effort?: CodeAgentReasoningEffort | (string & {});
  attachments?: CodeAgentPromptAttachment[];
  metadata?: Record<string, unknown>;
}

export interface CodeAgentRerunResult extends CodeAgentCreateRunResult {
  sourceRunId?: string;
}

export interface CodeAgentRetryRunRequest {
  goalId?: string;
  runId: string;
  permissionMode?: CodeAgentPermissionMode;
  engine?: string;
  model?: string;
  effort?: CodeAgentReasoningEffort | (string & {});
  metadata?: Record<string, unknown>;
}

export interface CodeAgentRetryRunResult {
  ok: boolean;
  run?: CodeAgentRun;
  message: string;
  error?: string;
}

export type CodeAgentExecutionTarget = "local" | "worktree" | "portal";

export interface CodeAgentRemoteWaitlistRequest {
  email: string;
  pageUrl?: string;
  source?: string;
  useCase?: string;
}

export interface CodeAgentRemoteWaitlistResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export interface CodeAgentCodePackMetadata {
  name: string;
  version?: string;
  root?: string;
  packagePath?: string;
  cliEntry?: string;
  available?: boolean;
}

export interface CodeAgentHostMetadata {
  status: "ok" | "unavailable";
  platform: NodeJS.Platform | (string & {});
  desktopVersion?: string;
  storeRoot: string;
  runsDir: string;
  transcriptsDir: string;
  codePack?: CodeAgentCodePackMetadata;
  llmProvider?: {
    configured: boolean;
    label?: string;
    configuredProviders?: string[];
    missingEnvVars?: string[];
  };
  computerControl?: {
    available: boolean;
    desktop: {
      accessibility: boolean;
      screenRecording: string;
    };
    browser: {
      nativeHostInstalled: boolean;
      extensionBundled: boolean;
      connected: boolean;
    };
  };
  capabilities: {
    fileBackedRuns: boolean;
    nativeTaskRunner: boolean;
    queueMetadata: boolean;
    steeringMetadata: boolean;
    retryRun: boolean;
    rerunRun: boolean;
    openTerminal: boolean;
    controlCommands: CodeAgentHostControlCommand[];
  };
  error?: string;
}

export type CodeAgentComputerSetupAction =
  | "request-accessibility"
  | "request-screen-recording"
  | "open-accessibility-settings"
  | "open-screen-recording-settings"
  | "open-chrome-setup"
  | "restart";

export interface CodeAgentComputerSetupResult {
  ok: boolean;
  action: CodeAgentComputerSetupAction;
  message: string;
  restartRecommended?: boolean;
  error?: string;
}

export interface DesktopOpenRequest {
  app?: string;
  goalId?: string;
  path?: string;
  softOpen?: boolean;
  runId?: string;
  settingsTab?: string;
}

export interface DesktopChatOpenAppRequest {
  app: string;
  path?: string;
  view?: string;
}

export interface DesktopShortcutActivationRequest extends DesktopOpenRequest {
  requestId: string;
}

export interface QuickPromptSubmitRequest {
  prompt: string;
  cwd?: string;
  engine?: string;
  model?: string;
  effort?: CodeAgentReasoningEffort | (string & {});
  attachments?: CodeAgentPromptAttachment[];
}

export type QuickPromptSubmitResult = CodeAgentCreateRunResult;

export type {
  DesktopShortcutSettings,
  DesktopShortcutUpdateResult,
  DesktopShortcutUpsertRequest,
  QuickPromptPreferences,
  QuickPromptSettings,
};
