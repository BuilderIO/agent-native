import fs from "fs";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";

import { CODE_AGENT_GOALS, getCodeAgentGoal } from "@shared/code-agents";
import {
  IPC,
  type CodeAgentCodePackResult,
  type CodeAgentControlResult,
  type CodeAgentCreateRunResult,
  type CodeAgentForkRunResult,
  type CodeAgentFollowUpResult,
  type CodeAgentHostMetadata,
  type CodeAgentModelListResult,
  type CodeAgentProjectFolder,
  type CodeAgentProjectListResult,
  type CodeAgentProjectSelectResult,
  type CodeAgentProviderSettings,
  type CodeAgentProviderSettingsUpdateResult,
  type CodeAgentBuilderConnectionResult,
  type CodeAgentBuilderActivationRequest,
  type CodeAgentBuilderActivationResult,
  type CodeAgentBuilderConnectOpenRequest,
  type CodeAgentBuilderConnectOpenResult,
  type CodeAgentPortalTransferAllResult,
  type CodeAgentPortalTransferResult,
  type CodeAgentRemoteWaitlistResult,
  type CodeAgentRemoteConnectorControlResult,
  type CodeAgentRemoteConnectorPairResult,
  type CodeAgentRemoteConnectorStatus,
  type CodeAgentRerunResult,
  type CodeAgentRetryRunResult,
  type CodeAgentRun,
  type CodeAgentRunListResult,
  type CodeAgentScheduleListResult,
  type CodeAgentScheduleResult,
  type CodeAgentRestoreWorktreeResult,
  type CodeAgentTerminalResult,
  type CodeAgentTranscriptResult,
  type CodeAgentUpdateRunResult,
  type CodeAgentWorktreeListResult,
} from "@shared/ipc-channels";
import {
  app,
  clipboard,
  desktopCapturer,
  ipcMain,
  shell,
  systemPreferences,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
} from "electron";

import {
  CODE_AGENTS_SUBSCRIBE_TRANSCRIPT_CHANNEL,
  CODE_AGENTS_TRANSCRIPT_EVENTS_CHANNEL,
  CODE_AGENTS_UNSUBSCRIBE_TRANSCRIPT_CHANNEL,
} from "../code-agent-transcript-ipc.js";
import {
  getComputerPermissionStatus,
  requestAccessibilityPermission,
  runComputerSetupAction,
} from "../computer-control";
import type {
  CodeAgentTranscriptSubscription,
  CodeAgentTranscriptSubscriptionBatch,
} from "../index.js";

export interface CodeAgentsIpcDeps {
  isObject: (value: unknown) => value is Record<string, unknown>;
  firstStringValue: (...values: unknown[]) => string | undefined;
  timestampSlug: (value: string) => string;
  normalizeCodeAgentRunId: (value: unknown) => string | null;
  listDesktopCodeAgentRuns: (goalId?: string) => CodeAgentRun[];
  listCodeAgentSchedules: () => CodeAgentScheduleListResult;
  createCodeAgentSchedule: (input: unknown) => CodeAgentScheduleResult;
  updateCodeAgentSchedule: (input: unknown) => CodeAgentScheduleResult;
  deleteCodeAgentSchedule: (input: unknown) => CodeAgentScheduleResult;
  runCodeAgentScheduleNow: (input: unknown) => Promise<CodeAgentScheduleResult>;
  listCodeAgentWorktrees: (input?: unknown) => CodeAgentWorktreeListResult;
  createCodeAgentRun: (input: unknown) => Promise<CodeAgentCreateRunResult>;
  forkCodeAgentRun: (input: unknown) => Promise<CodeAgentForkRunResult>;
  restoreCodeAgentWorktree: (
    input: unknown,
  ) => Promise<CodeAgentRestoreWorktreeResult>;
  submitCodeAgentRemoteWaitlist: (
    input: unknown,
  ) => Promise<CodeAgentRemoteWaitlistResult>;
  getCodeAgentModelList: (input?: unknown) => Promise<CodeAgentModelListResult>;
  readCodeAgentTranscript: (input: unknown) => CodeAgentTranscriptResult;
  removeCodeAgentTranscriptSubscription: (subscriptionId: string) => void;
  initializeCodeAgentTranscriptSubscriptionKeys: (
    subscription: CodeAgentTranscriptSubscription,
  ) => CodeAgentTranscriptResult;
  watchCodeAgentTranscriptSubscription: (
    subscription: CodeAgentTranscriptSubscription,
  ) => void;
  setCodeAgentTranscriptSubscription: (
    subscriptionId: string,
    subscription: CodeAgentTranscriptSubscription,
  ) => void;
  sendCodeAgentTranscriptSubscriptionBatch: (
    subscription: CodeAgentTranscriptSubscription,
    batch: Omit<CodeAgentTranscriptSubscriptionBatch, "subscriptionId">,
  ) => void;
  appendCodeAgentFollowUp: (input: unknown) => Promise<CodeAgentFollowUpResult>;
  transferCodeAgentRun: (
    input: unknown,
  ) => Promise<CodeAgentPortalTransferResult>;
  transferAllCodeAgentRuns: (
    input?: unknown,
  ) => Promise<CodeAgentPortalTransferAllResult>;
  updateCodeAgentRun: (input: unknown) => CodeAgentUpdateRunResult;
  retryCodeAgentRun: (input: unknown) => CodeAgentRetryRunResult;
  rerunCodeAgentRun: (input: unknown) => Promise<CodeAgentRerunResult>;
  controlCodeAgentRun: (input: unknown) => Promise<CodeAgentControlResult>;
  getCodeAgentHostMetadata: () => Promise<CodeAgentHostMetadata>;
  getBundledChromeExtensionPath: () => string;
  prepareBrowserSetup: () => Promise<void>;
  getCodeAgentProviderSettings: () => Promise<CodeAgentProviderSettings>;
  getBuilderConnectionStatus: (
    connectAttemptId?: string,
  ) => Promise<CodeAgentBuilderConnectionResult>;
  activateBuilderAccount: (
    input: CodeAgentBuilderActivationRequest,
  ) => Promise<CodeAgentBuilderActivationResult>;
  openBuilderConnectUrl: (
    input: CodeAgentBuilderConnectOpenRequest,
  ) => Promise<CodeAgentBuilderConnectOpenResult>;
  updateCodeAgentProviderSettings: (
    input: unknown,
  ) => Promise<CodeAgentProviderSettingsUpdateResult>;
  listCodeAgentProjectPacks: (input?: unknown) => CodeAgentCodePackResult;
  listCodeAgentProjects: () => CodeAgentProjectListResult;
  upsertCodeAgentProject: (folderPath: string) => CodeAgentProjectSelectResult;
  readCodeAgentProjectsState: () => {
    selectedPath?: string;
    projects: CodeAgentProjectFolder[];
  };
  chooseCodeAgentProject: () => Promise<CodeAgentProjectSelectResult>;
  openTerminalForCodeAgents: (
    request?: unknown,
  ) => CodeAgentTerminalResult | Promise<CodeAgentTerminalResult>;
  openCodeAgentCodexLogin: () =>
    | CodeAgentTerminalResult
    | Promise<CodeAgentTerminalResult>;
  getRemoteConnectorStatus: () => CodeAgentRemoteConnectorStatus;
  setRemoteConnectorEnabled: (
    enabled: boolean,
  ) => Promise<CodeAgentRemoteConnectorControlResult>;
  pairRemoteCodeAgentConnector: (
    input: unknown,
  ) => Promise<CodeAgentRemoteConnectorPairResult>;
}

export function registerCodeAgentsIpc(deps: CodeAgentsIpcDeps): void {
  const {
    isObject,
    firstStringValue,
    timestampSlug,
    normalizeCodeAgentRunId,
    listDesktopCodeAgentRuns,
    listCodeAgentSchedules,
    createCodeAgentSchedule,
    updateCodeAgentSchedule,
    deleteCodeAgentSchedule,
    runCodeAgentScheduleNow,
    listCodeAgentWorktrees,
    createCodeAgentRun,
    forkCodeAgentRun,
    restoreCodeAgentWorktree,
    submitCodeAgentRemoteWaitlist,
    getCodeAgentModelList,
    readCodeAgentTranscript,
    removeCodeAgentTranscriptSubscription,
    initializeCodeAgentTranscriptSubscriptionKeys,
    watchCodeAgentTranscriptSubscription,
    setCodeAgentTranscriptSubscription,
    sendCodeAgentTranscriptSubscriptionBatch,
    appendCodeAgentFollowUp,
    transferCodeAgentRun,
    transferAllCodeAgentRuns,
    updateCodeAgentRun,
    retryCodeAgentRun,
    rerunCodeAgentRun,
    controlCodeAgentRun,
    getCodeAgentHostMetadata,
    getBundledChromeExtensionPath,
    prepareBrowserSetup,
    getCodeAgentProviderSettings,
    getBuilderConnectionStatus,
    activateBuilderAccount,
    openBuilderConnectUrl,
    updateCodeAgentProviderSettings,
    listCodeAgentProjectPacks,
    listCodeAgentProjects,
    upsertCodeAgentProject,
    readCodeAgentProjectsState,
    chooseCodeAgentProject,
    openTerminalForCodeAgents,
    openCodeAgentCodexLogin,
    getRemoteConnectorStatus,
    setRemoteConnectorEnabled,
    pairRemoteCodeAgentConnector,
  } = deps;

  ipcMain.handle(
    IPC.CLIPBOARD_WRITE_TEXT,
    (_event: IpcMainInvokeEvent, text: unknown): boolean => {
      if (typeof text !== "string" || text.length === 0) return false;
      clipboard.writeText(text);
      return true;
    },
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_LIST_RUNS,
    (
      _event: IpcMainInvokeEvent,
      goalId?: string,
    ): Promise<CodeAgentRunListResult> => {
      const goal = getCodeAgentGoal(
        goalId ?? CODE_AGENT_GOALS[0]?.id ?? "task",
      );
      if (!goal) {
        return Promise.resolve({
          status: "unavailable",
          goalId,
          runs: [],
          error: `Unknown Agent-Native Code goal: ${goalId}`,
        });
      }
      const runs = listDesktopCodeAgentRuns(goal.id);
      return Promise.resolve({
        status: "ok",
        goalId: goal.id,
        runs,
      });
    },
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_CREATE_RUN,
    (
      _event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CodeAgentCreateRunResult> => createCodeAgentRun(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_LIST_SCHEDULES,
    (): CodeAgentScheduleListResult => listCodeAgentSchedules(),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_CREATE_SCHEDULE,
    (_event: IpcMainInvokeEvent, input: unknown): CodeAgentScheduleResult =>
      createCodeAgentSchedule(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_UPDATE_SCHEDULE,
    (_event: IpcMainInvokeEvent, input: unknown): CodeAgentScheduleResult =>
      updateCodeAgentSchedule(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_DELETE_SCHEDULE,
    (_event: IpcMainInvokeEvent, input: unknown): CodeAgentScheduleResult =>
      deleteCodeAgentSchedule(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_RUN_SCHEDULE_NOW,
    (
      _event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CodeAgentScheduleResult> => runCodeAgentScheduleNow(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_LIST_WORKTREES,
    (_event: IpcMainInvokeEvent, cwd?: unknown): CodeAgentWorktreeListResult =>
      listCodeAgentWorktrees(cwd),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_FORK_RUN,
    (
      _event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CodeAgentForkRunResult> => forkCodeAgentRun(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_RESTORE_WORKTREE,
    (
      _event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CodeAgentRestoreWorktreeResult> =>
      restoreCodeAgentWorktree(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_REMOTE_WAITLIST,
    (
      _event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CodeAgentRemoteWaitlistResult> =>
      submitCodeAgentRemoteWaitlist(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_LIST_MODELS,
    (_event: IpcMainInvokeEvent, input?: unknown) =>
      getCodeAgentModelList(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_READ_TRANSCRIPT,
    (_event: IpcMainInvokeEvent, input: unknown): CodeAgentTranscriptResult =>
      readCodeAgentTranscript(input),
  );

  ipcMain.on(
    CODE_AGENTS_SUBSCRIBE_TRANSCRIPT_CHANNEL,
    (event: IpcMainEvent, input: unknown) => {
      const payload = isObject(input) ? input : {};
      const subscriptionId =
        firstStringValue(payload.subscriptionId) ??
        `subscription-${timestampSlug(new Date().toISOString())}-${randomUUID().slice(0, 8)}`;
      const request = isObject(payload.request) ? payload.request : payload;
      const runId = normalizeCodeAgentRunId(request.runId);
      if (!runId) {
        event.sender.send(CODE_AGENTS_TRANSCRIPT_EVENTS_CHANNEL, {
          subscriptionId,
          status: "unavailable",
          runId: "",
          events: [],
          error: "Missing or invalid run id.",
        } satisfies CodeAgentTranscriptSubscriptionBatch);
        return;
      }

      removeCodeAgentTranscriptSubscription(subscriptionId);
      const subscription: CodeAgentTranscriptSubscription = {
        id: subscriptionId,
        runId,
        senderId: event.sender.id,
        knownEventKeys: new Set(),
      };
      const result =
        initializeCodeAgentTranscriptSubscriptionKeys(subscription);
      setCodeAgentTranscriptSubscription(subscriptionId, subscription);
      watchCodeAgentTranscriptSubscription(subscription);
      event.sender.once("destroyed", () => {
        removeCodeAgentTranscriptSubscription(subscriptionId);
      });
      sendCodeAgentTranscriptSubscriptionBatch(subscription, {
        status: result.status,
        runId: result.runId ?? runId,
        events: result.events,
        eventFile: result.eventFile,
        reason: "snapshot",
        error: result.error,
      });
    },
  );

  ipcMain.on(
    CODE_AGENTS_UNSUBSCRIBE_TRANSCRIPT_CHANNEL,
    (_event: IpcMainEvent, input: unknown) => {
      const subscriptionId = isObject(input)
        ? firstStringValue(input.subscriptionId)
        : firstStringValue(input);
      if (subscriptionId) removeCodeAgentTranscriptSubscription(subscriptionId);
    },
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_APPEND_FOLLOW_UP,
    (
      _event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CodeAgentFollowUpResult> => appendCodeAgentFollowUp(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_PORTAL_TRANSFER_RUN,
    (
      _event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CodeAgentPortalTransferResult> => transferCodeAgentRun(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_PORTAL_TRANSFER_ALL,
    (
      _event: IpcMainInvokeEvent,
      input?: unknown,
    ): Promise<CodeAgentPortalTransferAllResult> =>
      transferAllCodeAgentRuns(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_UPDATE_RUN,
    (_event: IpcMainInvokeEvent, input: unknown): CodeAgentUpdateRunResult =>
      updateCodeAgentRun(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_RETRY_RUN,
    (_event: IpcMainInvokeEvent, input: unknown): CodeAgentRetryRunResult =>
      retryCodeAgentRun(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_RERUN_RUN,
    (
      _event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CodeAgentRerunResult> => rerunCodeAgentRun(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_CONTROL_RUN,
    (
      _event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CodeAgentControlResult> => controlCodeAgentRun(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_GET_HOST_METADATA,
    (): Promise<CodeAgentHostMetadata> => getCodeAgentHostMetadata(),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_COMPUTER_SETUP,
    (_event: IpcMainInvokeEvent, action: unknown) =>
      runComputerSetupAction(action, {
        platform: process.platform,
        requestAccessibility: () =>
          requestAccessibilityPermission(systemPreferences),
        requestScreenRecording: async () => {
          await desktopCapturer.getSources({
            types: ["screen"],
            thumbnailSize: { width: 1, height: 1 },
          });
          return (
            getComputerPermissionStatus(systemPreferences).screenRecording ===
            "granted"
          );
        },
        openExternal: (url) => shell.openExternal(url),
        extensionPath: getBundledChromeExtensionPath,
        pathExists: fs.existsSync,
        prepareBrowserSetup,
        revealExtensionFolder: async (extensionPath) => {
          const openError = await shell.openPath(extensionPath);
          if (openError) throw new Error(openError);
        },
        openChromeExtensions: () => {
          const chrome = spawnSync(
            "open",
            ["-a", "Google Chrome", "chrome://extensions/"],
            { encoding: "utf8", stdio: "ignore" },
          );
          if (chrome.error || chrome.status !== 0) {
            throw (
              chrome.error ?? new Error("Google Chrome could not be opened.")
            );
          }
        },
        restart: () => {
          setTimeout(() => {
            app.relaunch();
            app.exit(0);
          }, 250);
        },
      }),
  );

  ipcMain.handle(IPC.CODE_AGENTS_PROVIDER_SETTINGS_GET, () =>
    getCodeAgentProviderSettings(),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_BUILDER_STATUS_GET,
    (_event: IpcMainInvokeEvent, connectAttemptId?: unknown) =>
      getBuilderConnectionStatus(
        typeof connectAttemptId === "string" ? connectAttemptId : undefined,
      ),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_BUILDER_ACTIVATE,
    (_event: IpcMainInvokeEvent, input: CodeAgentBuilderActivationRequest) =>
      activateBuilderAccount(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_BUILDER_CONNECT_OPEN,
    (_event: IpcMainInvokeEvent, input: CodeAgentBuilderConnectOpenRequest) =>
      openBuilderConnectUrl(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_PROVIDER_SETTINGS_UPDATE,
    (_event: IpcMainInvokeEvent, input: unknown) =>
      updateCodeAgentProviderSettings(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_LIST_CODE_PACKS,
    (_event: IpcMainInvokeEvent, input?: unknown): CodeAgentCodePackResult =>
      listCodeAgentProjectPacks(input),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_LIST_PROJECTS,
    (): CodeAgentProjectListResult => listCodeAgentProjects(),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_SELECT_PROJECT,
    (
      _event: IpcMainInvokeEvent,
      folderPath: unknown,
    ): CodeAgentProjectSelectResult => {
      if (typeof folderPath === "string")
        return upsertCodeAgentProject(folderPath);
      const state = readCodeAgentProjectsState();
      return {
        ok: false,
        projects: state.projects,
        selectedPath: state.selectedPath,
        error: "Missing project folder.",
      };
    },
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_CHOOSE_PROJECT,
    (): Promise<CodeAgentProjectSelectResult> => chooseCodeAgentProject(),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_LIST_MIGRATION_RUNS,
    (): Promise<CodeAgentRunListResult> =>
      Promise.resolve({
        status: "ok",
        goalId: "migrate",
        runs: listDesktopCodeAgentRuns("migrate"),
      }),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_OPEN_TERMINAL,
    async (
      _event: IpcMainInvokeEvent,
      request?: unknown,
    ): Promise<CodeAgentTerminalResult> => {
      return await openTerminalForCodeAgents(request);
    },
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_OPEN_CODEX_LOGIN,
    async (): Promise<CodeAgentTerminalResult> =>
      await openCodeAgentCodexLogin(),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_REMOTE_CONNECTOR_GET_STATUS,
    (): CodeAgentRemoteConnectorStatus => getRemoteConnectorStatus(),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_REMOTE_CONNECTOR_SET_ENABLED,
    (
      _event: IpcMainInvokeEvent,
      enabled: unknown,
    ): Promise<CodeAgentRemoteConnectorControlResult> =>
      setRemoteConnectorEnabled(Boolean(enabled)),
  );

  ipcMain.handle(
    IPC.CODE_AGENTS_REMOTE_CONNECTOR_PAIR,
    (
      _event: IpcMainInvokeEvent,
      input: unknown,
    ): Promise<CodeAgentRemoteConnectorPairResult> =>
      pairRemoteCodeAgentConnector(input),
  );
}
