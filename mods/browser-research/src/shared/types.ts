export type TargetBrowser = "chromium" | "firefox";

export type ReplyAuthorRole = "user" | "assistant" | "note";

export type NativeRequestKind = "status" | "selection" | "summary" | "organize";

export interface NativeHostRequest {
  readonly version: 1;
  readonly kind: NativeRequestKind;
  readonly text: string;
}

export type NativeHostResponse =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly error: string };

export interface PageRef {
  readonly title: string;
  readonly url: string;
  readonly normalizedUrl: string;
}

export interface SelectionCapture {
  readonly quote: string;
  readonly prefix: string;
  readonly suffix: string;
  readonly heading: string;
  readonly page: PageRef;
  readonly capturedAt: string;
}

export interface AnnotationReply {
  readonly id: string;
  readonly role: ReplyAuthorRole;
  readonly text: string;
  readonly createdAt: string;
  readonly sourceLabel?: string;
}

export interface PageAnnotation {
  readonly id: string;
  readonly pageUrl: string;
  readonly normalizedUrl: string;
  readonly pageTitle: string;
  readonly quote: string;
  readonly prefix: string;
  readonly suffix: string;
  readonly heading: string;
  readonly note: string;
  readonly workspaceId: string | null;
  readonly resolved: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly replies: readonly AnnotationReply[];
}

export type WorkspaceItemKind = "note" | "page" | "qa";

export interface WorkspaceItem {
  readonly id: string;
  readonly workspaceId: string;
  readonly kind: WorkspaceItemKind;
  readonly title: string;
  readonly quote?: string;
  readonly url?: string;
  readonly text: string;
  readonly answer?: string;
  readonly createdAt: string;
}

export interface WorkspaceSummary {
  readonly id: string;
  readonly workspaceId: string;
  readonly prompt: string;
  readonly text: string;
  readonly includedItemIds: readonly string[];
  readonly sourceLabel: string;
  readonly createdAt: string;
}

export interface ResearchWorkspace {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface TabCandidate {
  readonly key: string;
  readonly title: string;
  readonly tabId?: number;
  readonly windowId?: number;
  readonly selected: boolean;
  readonly source: "activeTab" | "windowOptIn" | "manual";
}

export interface OrganizeTabInput {
  readonly key: string;
  readonly title: string;
}

export type TabGroupColor =
  | "grey"
  | "blue"
  | "red"
  | "yellow"
  | "green"
  | "pink"
  | "purple"
  | "cyan"
  | "orange";

export interface ProposedTabGroup {
  readonly id: string;
  readonly name: string;
  readonly keys: readonly string[];
  readonly color: TabGroupColor;
  readonly enabled: boolean;
}

export interface ValidatedTabOrganizationPlan {
  readonly groups: readonly ProposedTabGroup[];
  readonly ungroupedKeys: readonly string[];
}

export interface PendingSelectionDraft {
  readonly mode: "ask" | "annotate";
  readonly quote: string;
  readonly pageTitle: string;
  readonly pageUrl: string;
  readonly createdAt: string;
}

export interface ResearchStoreState {
  readonly schemaVersion: 1;
  readonly activeWorkspaceId: string;
  readonly workspaces: readonly ResearchWorkspace[];
  readonly annotations: readonly PageAnnotation[];
  readonly workspaceItems: readonly WorkspaceItem[];
  readonly workspaceSummaries: readonly WorkspaceSummary[];
  readonly nativeConnectOptIn: boolean;
}
