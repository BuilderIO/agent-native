import {
  getBrowserTabId,
  setClientAppState,
} from "@agent-native/core/client/hooks";
import { useAgentRouteState } from "@agent-native/core/client/navigation";
import type { InteractThemeMode } from "@shared/preview-color-scheme";
import { useEffect } from "react";
import { useLocation, useParams } from "react-router";

import {
  designEditorViewFromSearchParams,
  isPersistedDesignEditorRoute,
} from "@/lib/design-editor-route";
import {
  normalizeDesignLeftPanel,
  normalizeDesignTool,
} from "@/pages/design-editor/tool-state";
import type { DesignLeftPanel } from "@/pages/design-editor/types";

export interface NavigationState {
  view: string;
  designId?: string;
  templateId?: string;
  editorView?: "single" | "overview";
  mode?: "edit" | "comment" | "interact";
  /**
   * Ignored: the inspector has no tabs. Only the legacy `extensions` value is
   * still read, as an alias for the Tools left panel.
   */
  inspectorTab?: string;
  /** Alias for `inspectorTab`. */
  inspector?: string;
  leftPanel?: DesignLeftPanel | "tokens";
  panel?: DesignLeftPanel | "tokens";
  fileId?: string;
  pageId?: string;
  screenId?: string;
  filename?: string;
  screen?: string;
  selection?: string;
  zoom?: number;
  tool?: string;
  interactDevice?: string;
  interactFormat?: "responsive" | "fixed";
  interactOrientation?: "portrait" | "landscape";
  interactTheme?: InteractThemeMode;
  path?: string;
  search?: string;
  copyLiveFrame?: boolean;
}

export interface DesignEditorCommand {
  designId: string;
  editorView?: "single" | "overview";
  viewMode?: "single" | "overview";
  mode?: "edit" | "comment" | "interact";
  leftPanel?: DesignLeftPanel;
  panel?: DesignLeftPanel;
  fileId?: string;
  screenId?: string;
  filename?: string;
  screen?: string;
  selection?: string;
  zoom?: number;
  tool?: string;
  interactDevice?: string;
  interactFormat?: "responsive" | "fixed";
  interactOrientation?: "portrait" | "landscape";
  interactTheme?: InteractThemeMode;
  path?: string;
  copyLiveFrame?: boolean;
  issuedAt: number;
}

const FOCUSED_SCREEN_ZOOM = 100;

/**
 * Hands a navigate command to the editor already open in this tab. The stored
 * copy reaches that editor only when its write comes back through sync,
 * seconds later, and until then the editor writes its own panel, screen and
 * zoom back over the address the command just set.
 */
export const DESIGN_EDITOR_COMMAND_EVENT = "agent-native:design-editor-command";

export function designEditorCommandKey(browserTabId?: string): string {
  return browserTabId
    ? `design-editor-command:${browserTabId}`
    : "design-editor-command";
}

export function designEditorCommandKeysForTab(browserTabId?: string): string[] {
  return [designEditorCommandKey(browserTabId)];
}

export function designSelectionStateKeysForTab(
  browserTabId?: string,
): string[] {
  return browserTabId
    ? [`design-selection:${browserTabId}`, "design-selection"]
    : ["design-selection"];
}

export function designSelectionCleanupKeysForTab(
  browserTabId?: string,
): string[] {
  return [
    browserTabId ? `design-selection:${browserTabId}` : "design-selection",
  ];
}

function normalizeEditorView(
  value: unknown,
): "single" | "overview" | undefined {
  return value === "single" || value === "overview" ? value : undefined;
}

function normalizeLeftPanel(value: unknown): DesignLeftPanel | undefined {
  return normalizeDesignLeftPanel(value);
}

// `inspector=extensions` predates the left rail and still opens Tools. Every
// other inspector value (design, comments, tweaks, code) is ignored.
function legacyInspectorLeftPanel(value: unknown) {
  return value === "extensions" ? normalizeLeftPanel(value) : undefined;
}

function normalizeEditorMode(
  value: unknown,
): "edit" | "comment" | "interact" | undefined {
  return value === "edit" || value === "interact" ? value : undefined;
}

export function editorPathFromCommand(cmd: NavigationState): string | null {
  if (cmd.path) return cmd.path;
  if (cmd.view !== "editor" || !cmd.designId) return null;

  const params = new URLSearchParams();
  const editorView = normalizeEditorView(cmd.editorView);
  if (editorView) params.set("editorView", editorView);
  if (editorView === "single") params.set("mode", cmd.mode ?? "interact");
  const leftPanel =
    normalizeLeftPanel(cmd.leftPanel ?? cmd.panel) ??
    legacyInspectorLeftPanel(cmd.inspectorTab ?? cmd.inspector);
  if (leftPanel) params.set("panel", leftPanel);
  const screen = cmd.fileId ?? cmd.screenId ?? cmd.filename ?? cmd.screen;
  if (screen) params.set("screen", screen);
  if (cmd.pageId) params.set("page", cmd.pageId);
  if (cmd.selection) params.set("selection", cmd.selection);
  if (typeof cmd.zoom === "number" && Number.isFinite(cmd.zoom)) {
    params.set("zoom", String(cmd.zoom));
  } else if (editorView === "single") {
    params.set("zoom", String(FOCUSED_SCREEN_ZOOM));
  }
  const tool = normalizeDesignTool(cmd.tool);
  if (tool) params.set("tool", tool);

  const query = params.toString();
  return `/design/${encodeURIComponent(cmd.designId)}${query ? `?${query}` : ""}`;
}

export function homeSearchFromSearchParams(
  searchParams: URLSearchParams,
): string | undefined {
  return searchParams.get("search")?.trim() || undefined;
}

export function commandPathFromNavigation(cmd: NavigationState): string {
  const editorPath = editorPathFromCommand(cmd);
  if (editorPath) return editorPath;
  if (cmd.view === "templates") {
    return cmd.templateId
      ? `/templates?templateId=${encodeURIComponent(cmd.templateId)}`
      : "/templates";
  }
  if (cmd.view === "present" && cmd.designId) return `/present/${cmd.designId}`;
  if (cmd.view === "settings") return "/settings";
  const search = cmd.search?.trim();
  if (search) return `/home?${new URLSearchParams({ search }).toString()}`;
  return "/home";
}

export function editorCommandFromNavigate(
  cmd: NavigationState,
  path: string,
): DesignEditorCommand | null {
  if (cmd.view !== "editor" || !cmd.designId) return null;
  const editorView = normalizeEditorView(cmd.editorView);
  const leftPanel =
    normalizeLeftPanel(cmd.leftPanel ?? cmd.panel) ??
    legacyInspectorLeftPanel(cmd.inspectorTab ?? cmd.inspector);
  const command: DesignEditorCommand = {
    designId: cmd.designId,
    issuedAt: Date.now(),
    path,
  };
  if (editorView) command.editorView = editorView;
  if (editorView === "single") command.mode = cmd.mode ?? "interact";
  if (leftPanel) command.leftPanel = leftPanel;
  if (cmd.fileId) command.fileId = cmd.fileId;
  if (cmd.screenId) command.screenId = cmd.screenId;
  if (cmd.filename) command.filename = cmd.filename;
  if (cmd.screen) command.screen = cmd.screen;
  if (cmd.selection) command.selection = cmd.selection;
  if (typeof cmd.zoom === "number" && Number.isFinite(cmd.zoom)) {
    command.zoom = cmd.zoom;
  } else if (editorView === "single") {
    command.zoom = FOCUSED_SCREEN_ZOOM;
  }
  const tool = normalizeDesignTool(cmd.tool);
  if (tool) command.tool = tool;
  if (cmd.interactDevice) command.interactDevice = cmd.interactDevice;
  if (cmd.interactFormat) command.interactFormat = cmd.interactFormat;
  if (cmd.interactOrientation) {
    command.interactOrientation = cmd.interactOrientation;
  }
  if (cmd.interactTheme) command.interactTheme = cmd.interactTheme;
  if (cmd.copyLiveFrame) command.copyLiveFrame = true;
  return command;
}

/**
 * Stores the command for an editor still to open on its design, and hands it
 * to one already open in this tab.
 */
export function sendDesignEditorCommand(
  command: DesignEditorCommand,
  browserTabId?: string,
): void {
  for (const key of designEditorCommandKeysForTab(browserTabId)) {
    setClientAppState(key, command).catch(() => {});
  }
  window.dispatchEvent(
    new CustomEvent<DesignEditorCommand>(DESIGN_EDITOR_COMMAND_EVENT, {
      detail: command,
    }),
  );
}

export function useNavigationState(enabled = true) {
  const params = useParams();
  const location = useLocation();
  const browserTabId = getBrowserTabId();

  useEffect(() => {
    if (!enabled) return;
    if (isPersistedDesignEditorRoute(location.pathname)) return;
    for (const key of designSelectionCleanupKeysForTab(browserTabId)) {
      setClientAppState(key, null).catch(() => {});
    }
  }, [browserTabId, enabled, location.pathname]);

  useAgentRouteState<NavigationState>({
    browserTabId,
    writeDebounceMs: 300,
    getNavigationState: ({ pathname, search }) => {
      const state: NavigationState = { view: "list" };
      const searchParams = new URLSearchParams(search);

      if (isPersistedDesignEditorRoute(pathname)) {
        state.view = "editor";
        state.designId = params.id;
        const editorView = designEditorViewFromSearchParams(searchParams);
        if (editorView) state.editorView = editorView;
        const mode = normalizeEditorMode(searchParams.get("mode"));
        if (mode) state.mode = mode;
        const leftPanel =
          normalizeLeftPanel(searchParams.get("panel")) ??
          legacyInspectorLeftPanel(searchParams.get("inspector"));
        if (leftPanel) state.leftPanel = leftPanel;
        const screen = searchParams.get("screen");
        if (screen) state.screen = screen;
        const fileId = searchParams.get("fileId");
        if (fileId) state.fileId = fileId;
        const pageId = searchParams.get("page");
        if (pageId) state.pageId = pageId;
        const filename = searchParams.get("filename");
        if (filename) state.filename = filename;
        const selection = searchParams.get("selection");
        if (selection) state.selection = selection;
        const rawZoom = searchParams.get("zoom");
        if (rawZoom !== null) {
          const zoom = Number(rawZoom);
          if (Number.isFinite(zoom)) state.zoom = zoom;
        }
        const tool = normalizeDesignTool(searchParams.get("tool"));
        if (tool) state.tool = tool;
      } else if (pathname.startsWith("/templates")) {
        state.view = "templates";
      } else if (pathname.startsWith("/present/")) {
        state.view = "present";
        state.designId = params.id;
      } else if (pathname.startsWith("/settings")) {
        state.view = "settings";
      }

      const templateId = searchParams.get("templateId");
      if (templateId) state.templateId = templateId;

      if (state.view === "list") {
        const homeSearch = homeSearchFromSearchParams(searchParams);
        if (homeSearch) state.search = homeSearch;
      }

      return state;
    },
    getCommandPath: commandPathFromNavigation,
    onNavigate: (cmd, path) => {
      const command = editorCommandFromNavigate(cmd, path);
      if (command) sendDesignEditorCommand(command, browserTabId);
    },
    enabled,
  });
}
