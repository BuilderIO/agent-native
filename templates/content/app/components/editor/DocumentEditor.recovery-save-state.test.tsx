// @vitest-environment happy-dom

import { createHash } from "node:crypto";
import { performance as realPerformance } from "node:perf_hooks";
import { setTimeout as realDelay } from "node:timers/promises";

import type {
  ResourceSuggestion,
  SuggestionOperation,
} from "@agent-native/core/review";
import type { Document, DocumentPropertiesResponse } from "@shared/api";
import { legacyBlocksFieldIdentity } from "@shared/blocks-field-identity";
import { canonicalizeNfm, docToNfm, nfmToDoc, type PMDoc } from "@shared/nfm";
import {
  markdownSuggestionOperations,
  type MarkdownSuggestionOperation,
} from "@shared/suggestion-diff";
import { type QueryClient, useMutation } from "@tanstack/react-query";
import { Editor } from "@tiptap/core";
import { act, createElement, type ComponentProps, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { toast } from "sonner";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { Awareness } from "y-protocols/awareness";
import * as Y from "yjs";

import type { PageEditorSession } from "./DocumentEditor";
import type { useDocumentReconcileRecovery } from "./useDocumentReconcileRecovery";
import type {
  VisualEditor,
  VisualEditorPersistenceController,
} from "./VisualEditor";

const fixture = vi.hoisted(() => ({
  page: null as Document | null,
  linkedFileBridge: null as {
    onPersisted: (persisted: Document) => void;
  } | null,
  commentsSidebars: [] as {
    presentation?: "inline" | "history";
    focusPageComposer?: boolean;
    focusSuggestionId?: string | null;
    activeSuggestionId?: string | null;
    unplaceableSuggestionRevisions?: ReadonlyMap<string, number>;
    onDecideSuggestion?: (
      suggestion: ResourceSuggestion,
      decision: "accepted" | "rejected",
    ) => void;
    onDecideSuggestionProposal?: (
      proposalId: string,
      decision: "accepted" | "rejected",
      members: ResourceSuggestion[],
    ) => Promise<void>;
  }[],
  toolbar: null as {
    onUtilityPanelChange?: (tab: "info" | "comments" | null) => void;
    onDelete?: () => Promise<void>;
    onSuggestingChange?: (next: boolean) => void;
  } | null,
  suggestions: null as {
    data: { suggestions: ResourceSuggestion[] };
    isFetching: boolean;
    isError: boolean;
    refetch: () => Promise<{
      data: { suggestions: ResourceSuggestion[] };
      isError: boolean;
      error: null;
    }>;
  } | null,
  callAction: vi.fn<(name: string) => Promise<unknown>>(),
  fields: null as DocumentPropertiesResponse | null,
  realAdditionalEditors: false,
  realPrimaryEditor: false,
  realPrimaryCollab: false,
  collabInitialization: { status: "ready" } as { status: "ready" | "error" },
  cachedDocument: false,
  sessionReady: true,
  realDocumentMutation: false,
  lockAdditionalForSuggestions: false,
  session: null as PageEditorSession | null,
  fieldEditor: null as Editor | null,
  fieldProps: null as ComponentProps<typeof VisualEditor> | null,
  fieldController: null as VisualEditorPersistenceController | null,
  fieldSave: vi.fn(),
  visualFlush: vi.fn(),
  onCollabEvent: null as
    | ((event: { source: string; key: string }) => void)
    | null,
  awareness: null as Awareness | null,
  fromLocalCopy: false,
  editor: null as ComponentProps<typeof VisualEditor> | null,
  pickIcon: null as ((icon: string | null) => Promise<void>) | null,
  blocksCanEdit: undefined as boolean | undefined,
  recovery: null as ReturnType<typeof useDocumentReconcileRecovery> | null,
  save: vi.fn(),
  keepalive: vi.fn(),
  flushUpdates: vi.fn(),
  recoverySaveSettled: vi.fn(),
  finishRecovery: Promise.resolve(),
  t: (key: string) => key,
  mutation: { mutate: vi.fn(), mutateAsync: vi.fn() },
  emptyQuery: { data: undefined, isFetching: false, isError: false },
  readAppState: vi.fn(),
  compareAppState: vi.fn(),
  onSyncEvent: null as
    | ((event: { source: string; key: string }) => void)
    | null,
}));

const barrierStore = vi.hoisted(() => ({
  get: vi.fn(),
  many: vi.fn(),
  compare: vi.fn(),
  awareness: vi.fn(),
  hasCollab: vi.fn(),
  capture: vi.fn(),
}));
vi.mock("@agent-native/core", () => import("@agent-native/core/action"));
vi.mock("@agent-native/core/db", () => ({
  getDbExec: () => {
    throw new Error("The mounted editor tests prohibit database access.");
  },
  createGetDb: () => {
    throw new Error(
      "The mounted editor tests prohibit database initialization.",
    );
  },
}));
vi.mock("@agent-native/core/sharing", async (original) => ({
  ...(await original<typeof import("@agent-native/core/sharing")>()),
  resolveAccess: async () => ({ resource: fixture.page }),
}));
vi.mock("@agent-native/core/server", async (original) => ({
  ...(await original<typeof import("@agent-native/core/server")>()),
  buildDeepLink: () => "https://example.test/page/recovery-page",
}));
vi.mock("../../../actions/_database-utils.js", () => ({
  isSoftDeletedDatabaseDocument: async () => false,
}));
vi.mock("../../../server/db/index.js", () => ({
  getDb: () => {
    throw new Error("The mounted barrier uses its canonical storage fixture.");
  },
  schema: {},
}));
vi.mock("@agent-native/core/application-state", () => ({
  appStateGet: barrierStore.get,
  appStateGetManyEntries: barrierStore.many,
  appStateCompareAndSet: barrierStore.compare,
}));
vi.mock("@agent-native/core/collab", () => ({
  AGENT_CLIENT_ID: 0xffffffff,
  hasCollabState: barrierStore.hasCollab,
  loadAwarenessRowsStrict: barrierStore.awareness,
}));
vi.mock("../../../actions/_document-save-row.js", async (original) => ({
  ...(await original<
    typeof import("../../../actions/_document-save-row.js")
  >()),
  createDocumentFlushCapture: () => barrierStore.capture,
}));
vi.mock("../../../server/lib/live-body-writer.js", async (original) => ({
  ...(await original<
    typeof import("../../../server/lib/live-body-writer.js")
  >()),
  isLiveBodyWriterPage: async () => false,
}));

vi.mock("./DocumentBlockFields", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./DocumentBlockFields")>();
  const React = await import("react");
  return {
    ...actual,
    DocumentBlockFields: (
      props: ComponentProps<typeof actual.DocumentBlockFields>,
    ) =>
      React.createElement(actual.DocumentBlockFields, {
        ...props,
        suggesting: fixture.lockAdditionalForSuggestions || props.suggesting,
      }),
  };
});

vi.mock("@agent-native/core/client/application-state", () => ({
  readClientAppState: fixture.readAppState,
  compareAndSetClientAppState: fixture.compareAppState,
  writeClientAppState: async () => {},
}));

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useSession: () => ({
    session: fixture.sessionReady
      ? { email: "writer@example.test", orgId: "org" }
      : null,
  }),
  useDbSync: (options: { onEvent?: typeof fixture.onSyncEvent }) => {
    if (options.onEvent) fixture.onSyncEvent = options.onEvent;
  },
  useAvatarUrl: () => undefined,
  useActionMutation: (name: string, options: any) => {
    const mutation = useMutation({ ...options, mutationFn: fixture.save });
    return fixture.realDocumentMutation && name === "update-document"
      ? mutation
      : fixture.mutation;
  },
  callAction: (name: string) => fixture.callAction(name),
  tryCallActionKeepalive: (...args: unknown[]) => fixture.keepalive(...args),
  setClientAppState: vi.fn(async () => {}),
}));
vi.mock("@agent-native/core/client/i18n", () => ({ useT: () => fixture.t }));
vi.mock("@agent-native/core/client/feature-flags", () => ({
  useFeatureFlag: () => false,
}));
vi.mock("@agent-native/core/client/collab", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/collab")
  >()),
  useCollaborativeDoc: (options: {
    onEvent?: typeof fixture.onCollabEvent;
  }) => {
    fixture.onCollabEvent = options.onEvent ?? null;
    return {
      ydoc: fixture.awareness?.doc ?? null,
      awareness: fixture.awareness,
      isSynced: !fixture.fromLocalCopy,
      fromLocalCopy: fixture.fromLocalCopy,
      initialization: fixture.collabInitialization,
      activeUsers: [],
      requestSync: vi.fn(),
      flushUpdates: fixture.flushUpdates,
    };
  },
}));
vi.mock("@agent-native/core/client/review", () => ({
  useResourceSuggestions: () => fixture.suggestions ?? fixture.emptyQuery,
  useCreateResourceSuggestionProposal: () => fixture.mutation,
  useDecideResourceSuggestion: () => fixture.mutation,
  useDecideResourceSuggestionProposal: () => fixture.mutation,
  useReopenResourceSuggestion: () => fixture.mutation,
  useUpdateResourceSuggestion: () => fixture.mutation,
}));
vi.mock("@agent-native/core/client/agent-chat", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/agent-chat")>()),
  generateTabId: () => "recovery-tab",
}));
vi.mock("@/hooks/use-documents", async (importOriginal) => {
  const actualDocuments =
    await importOriginal<typeof import("@/hooks/use-documents")>();
  return {
    ...actualDocuments,
    usePageOpenDocument: () => ({
      query: {
        data: fixture.cachedDocument
          ? (queryClient.getQueryData([
              "action",
              "get-document",
              { id: fixture.page!.id },
            ]) ?? fixture.page)
          : fixture.page,
        dataUpdatedAt: 1,
      },
      fetchedForThisOpen: true,
      readsStartedEarly: true,
    }),
    useUpdateDocument: (
      ...args: Parameters<typeof actualDocuments.useUpdateDocument>
    ) =>
      fixture.realDocumentMutation
        ? actualDocuments.useUpdateDocument(...args)
        : { mutateAsync: fixture.save },
    useDeleteDocument: () => fixture.mutation,
    useResolvePreviewDocumentDraft: () => fixture.mutation,
    useUpdatePreviewDocumentDraft: () => fixture.mutation,
    useDocuments: () => fixture.emptyQuery,
    useContentNavigationContext: () => fixture.emptyQuery,
  };
});
vi.mock("@/hooks/use-content-spaces", () => ({
  useContentSpaces: () => fixture.emptyQuery,
}));
vi.mock("@/hooks/use-content-database", async (original) => ({
  ...(await original<typeof import("@/hooks/use-content-database")>()),
  useDeleteContentDatabase: () => fixture.mutation,
  useProcessBuilderBodyHydration: () => fixture.mutation,
}));
vi.mock("@/hooks/use-content-recent", () => ({
  useRecordContentVisit: () => {},
}));
vi.mock("@/hooks/use-t3-agents-lab", () => ({
  useT3AgentsLab: () => false,
}));
vi.mock("@/hooks/use-notion", () => ({
  useDocumentSyncStatus: () => fixture.emptyQuery,
  usePushDocumentToNotion: () => fixture.mutation,
  documentSyncStatusQueryKey: () => ["sync-status"],
}));
vi.mock("@/hooks/use-comments", () => ({
  useComments: () => fixture.emptyQuery,
}));
vi.mock("./comment-ai", () => ({
  useCommentAiRequests: () => ({ requests: [], freshResolutions: new Map() }),
  isCommentAiWorkingOn: () => false,
  missingCommentAiReplyIds: () => "",
  noteCommentAiPageChanges: () => false,
}));
vi.mock("./CommentsSidebar", () => ({
  CommentsSidebar: (props: (typeof fixture.commentsSidebars)[number]) => {
    fixture.commentsSidebars.push(props);
    return null;
  },
  preserveCommentComposerEscape: () => {},
  useCommentReplyDrafts: () => ({
    setOpenReply: vi.fn(),
    focus: { current: null },
  }),
  usePendingCommentDraft: () => ({ setPendingComment: vi.fn() }),
}));
vi.mock("./PageDraftRecovery", () => ({
  PageDraftRecovery: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("./DocumentToolbar", () => ({
  DocumentToolbar: (props: NonNullable<typeof fixture.toolbar>) => {
    fixture.toolbar = props;
    return null;
  },
}));
vi.mock("./ContentImportDialog", () => ({ ContentImportDialog: () => null }));
vi.mock("./NotionConflictBanner", () => ({ NotionConflictBanner: () => null }));
vi.mock("./EmojiPicker", () => ({
  EmojiPicker: (props: {
    onSelect: (icon: string | null) => Promise<void>;
  }) => {
    fixture.pickIcon = props.onSelect;
    return null;
  },
}));
vi.mock("./DocumentProperties", () => ({ DocumentProperties: () => null }));
vi.mock("@/hooks/use-document-properties", async (original) => ({
  ...(await original<typeof import("@/hooks/use-document-properties")>()),
  useDocumentProperties: () => ({
    data: fixture.fields,
    isError: false,
    isRefetching: false,
  }),
  useConfigureDocumentProperty: () => fixture.mutation,
  useDeleteDocumentProperty: () => fixture.mutation,
  useReorderDocumentProperty: () => fixture.mutation,
  useSetDocumentProperty: () => ({ mutateAsync: fixture.fieldSave }),
}));
vi.mock("./DocumentDatabase", () => ({ DocumentDatabase: () => null }));
vi.mock("./DocumentInfoPanel", () => ({ DocumentInfoPanel: () => null }));
vi.mock("./LinkedLocalDocumentAgentBridge", () => ({
  LinkedLocalDocumentAgentBridge: (props: {
    onPersisted: (persisted: Document) => void;
  }) => {
    fixture.linkedFileBridge = props;
    return null;
  },
}));
vi.mock("@/lib/local-content-source-files", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/local-content-source-files")
  >()),
  readDocumentFromLinkedLocalSource: async (page: Document) => ({
    ok: true,
    path: page.source?.path ?? "",
    content: page.content,
    document: page,
    updatedAt: page.updatedAt,
    runtime: "browser",
  }),
  watchLinkedLocalSource: async () => ({ ok: false, error: "No watcher" }),
}));
vi.mock("./DocumentReconcileRecovery", () => ({
  DocumentReconcileRecovery: () => null,
}));
vi.mock("@tiptap/react", async (original) => {
  const actual = await original<typeof import("@tiptap/react")>();
  return {
    ...actual,
    useEditor: (...args: Parameters<typeof actual.useEditor>) => {
      const editor = actual.useEditor(...args);
      fixture.fieldEditor = editor;
      return editor;
    },
  };
});
vi.mock("./VisualEditor", async (original) => {
  const actual = await original<typeof import("./VisualEditor")>();
  const React = await import("react");
  const { useOptionalBlockRegistry } =
    await import("@agent-native/toolkit/app/blocks");
  function RealAdditionalEditor(props: ComponentProps<typeof VisualEditor>) {
    const current = React.useRef(props);
    current.current = props;
    fixture.fieldProps = props;
    const publish = React.useCallback(
      (next: VisualEditorPersistenceController | null) => {
        fixture.fieldController = next;
        current.current.onPersistenceControllerChange?.(next);
      },
      [],
    );
    return React.createElement(actual.VisualEditor, {
      ...props,
      ...(fixture.realPrimaryEditor && !fixture.realPrimaryCollab
        ? { ydoc: null, awareness: null }
        : {}),
      onPersistenceControllerChange: publish,
    });
  }
  function FixtureVisualEditor(props: ComponentProps<typeof VisualEditor>) {
    const primary = !props.localFileMode;
    const blocks = useOptionalBlockRegistry();
    if (primary)
      fixture.blocksCanEdit = (
        blocks?.ctx as { canEdit?: boolean } | undefined
      )?.canEdit;
    const current = React.useRef(props);
    current.current = props;
    const draft = React.useRef(props.content);
    const version = React.useRef({}).current;
    const reportRemoteSnapshot = props.onRemoteSnapshotChange;
    if (primary)
      fixture.editor = {
        ...props,
        onChange: (content) => {
          draft.current = content;
          props.onChange(content);
        },
        // A remote snapshot is the whole live document, so the editor holds
        // and serializes it from then on.
        ...(reportRemoteSnapshot
          ? {
              onRemoteSnapshotChange: (content: string) => {
                draft.current = content;
                reportRemoteSnapshot(content);
              },
            }
          : {}),
      };
    React.useEffect(() => {
      if (!props.onPersistenceControllerChange) return;
      props.onPersistenceControllerChange({
        version,
        flushLatest: async () => {
          if (primary) fixture.visualFlush(draft.current);
          const result = await current.current.onSaveContent!(draft.current);
          return result !== false && result !== "failed";
        },
      });
      return () => props.onPersistenceControllerChange!(null);
    }, [props.onPersistenceControllerChange, version]);
    return React.createElement("div", {
      "data-visual-body": primary ? "primary" : "additional",
    });
  }
  return {
    ...actual,
    VisualEditor: (props: ComponentProps<typeof VisualEditor>) =>
      React.createElement(
        (fixture.realAdditionalEditors && props.localFileMode) ||
          (fixture.realPrimaryEditor && !props.localFileMode)
          ? RealAdditionalEditor
          : FixtureVisualEditor,
        props,
      ),
  };
});
vi.mock("./useDocumentReconcileRecovery", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./useDocumentReconcileRecovery")>();
  return {
    ...actual,
    useDocumentReconcileRecovery: (
      options: Parameters<typeof actual.useDocumentReconcileRecovery>[0],
    ) => {
      const recovery = actual.useDocumentReconcileRecovery({
        ...options,
        save: async (...args) => {
          const saved = await options.save(...args);
          fixture.recoverySaveSettled(saved);
          // Let acknowledgment-driven editor renders settle before recovery
          // clears, without depending on a later incidental query refresh.
          await fixture.finishRecovery;
          return saved;
        },
      });
      fixture.recovery = recovery;
      return recovery;
    },
  };
});

import { trackDocumentPropertyWrite } from "@/hooks/document-property-persistence";

import {
  documentContentHash,
  documentRevisionToken,
} from "../../../server/lib/document-revision";
import {
  __resetBlockFieldSaveRegistry,
  flushAllBlockFieldSaveControllersForDocument,
  peekBlockFieldSaveController,
} from "./blockFieldSaveRegistry";
import { PageEditorSurface } from "./DocumentEditor";
import { setCommentHighlights } from "./extensions/CommentHighlight";
import { createPageEditorMount } from "./page-editor-test-utils";
import { createVisualEditorExtensions } from "./VisualEditor";

let mount: ReturnType<typeof createPageEditorMount>;
let root: Root;
let container: HTMLDivElement;
let queryClient: QueryClient;
let ydoc: Y.Doc;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, options?: RequestInit) => {
      if (String(url).includes("/_agent-native/application-state/")) {
        if (options?.method === "PATCH") {
          const { expected, next } = JSON.parse(options.body as string);
          const changed = await fixture.compareAppState(
            String(url).split("/").pop(),
            expected,
            next,
          );
          return new Response(JSON.stringify({ changed }));
        }
        return new Response(
          JSON.stringify(
            await fixture.readAppState(String(url).split("/").pop()),
          ),
        );
      }
      return new Response("{}");
    }),
  );
  fixture.page = {
    id: "recovery-page",
    title: "Saved title",
    content: "Saved body",
    revision: "r1",
    updatedAt: "2026-10-19T12:00:00.000Z",
    canEdit: true,
  } as Document;
  fixture.commentsSidebars = [];
  fixture.linkedFileBridge = null;
  fixture.toolbar = null;
  fixture.suggestions = null;
  fixture.callAction.mockReset().mockResolvedValue(null);
  fixture.save.mockReset();
  fixture.keepalive.mockReset().mockReturnValue({ accepted: false });
  fixture.flushUpdates.mockReset().mockResolvedValue(true);
  fixture.recoverySaveSettled.mockReset();
  fixture.finishRecovery = Promise.resolve();
  fixture.mutation.mutateAsync
    .mockReset()
    .mockImplementation(async (input) =>
      input.operation === "upsert"
        ? { status: "saved", draft: { ...input.draft, version: 1 } }
        : { status: "deleted", draft: null },
    );
  fixture.editor = null;
  fixture.pickIcon = null;
  fixture.blocksCanEdit = undefined;
  fixture.fields = null;
  fixture.realAdditionalEditors = false;
  fixture.realPrimaryEditor = false;
  fixture.realPrimaryCollab = false;
  fixture.collabInitialization = { status: "ready" };
  fixture.cachedDocument = false;
  fixture.sessionReady = true;
  fixture.realDocumentMutation = false;
  fixture.lockAdditionalForSuggestions = false;
  fixture.session = null;
  fixture.fieldEditor = null;
  fixture.fieldProps = null;
  fixture.fieldController = null;
  fixture.fieldSave.mockReset().mockResolvedValue({});
  fixture.visualFlush.mockReset();
  fixture.onCollabEvent = null;
  fixture.readAppState.mockReset().mockResolvedValue(null);
  fixture.compareAppState.mockReset().mockResolvedValue(true);
  fixture.onSyncEvent = null;
  fixture.recovery = null;
  fixture.fromLocalCopy = false;
  ydoc = new Y.Doc();
  fixture.awareness = new Awareness(ydoc);
  fixture.awareness.setLocalState({ user: { email: "writer@example.test" } });
  mount = createPageEditorMount();
  ({ root, container, queryClient } = mount);
});

afterEach(async () => {
  const fieldEditor = fixture.fieldEditor;
  await mount.unmount();
  if (fieldEditor && !fieldEditor.isDestroyed) fieldEditor.destroy();
  fixture.awareness!.destroy();
  ydoc.destroy();
  mount.discard();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  __resetBlockFieldSaveRegistry();
});

const WIDE_LAYOUT = {
  sidebar: "docked",
  sidebarAutoCollapsed: false,
  agentPanel: "closed",
  comments: { margin: "lane" },
} as const;

function renderEditor({
  host = "preview",
  location = "/",
  wide = false,
}: { host?: "page" | "preview"; location?: string; wide?: boolean } = {}) {
  mount.render(
    [
      createElement(PageEditorSurface, {
        documentId: mounted(fixture.page).id,
        host,
        onSessionChange: (session) => {
          fixture.session = session;
        },
      }),
    ],
    { location, layout: wide ? WIDE_LAYOUT : null },
  );
}

function flushRequest(
  phase: "prepare" | "verify",
  prepareToken = "prepare-one",
  propertyId?: string,
) {
  const state = fixture.awareness!.getLocalState()!;
  return {
    protocol: 2,
    id: fixture.page!.id,
    requestId: "fresh-request",
    phase,
    phaseToken: phase === "prepare" ? prepareToken : "verify-after-capture",
    prepareToken,
    ...(propertyId ? { propertyId } : {}),
    expiresAt: Date.now() + 20_000,
    targets: [
      {
        clientId: fixture.awareness!.clientID,
        editorSessionId: state.editorSessionId,
      },
    ],
  };
}

async function deliver(request: ReturnType<typeof flushRequest>) {
  fixture.readAppState.mockResolvedValue(request);
  await act(async () => {
    fixture.onSyncEvent!({
      source: "app-state",
      key: `flush-request-${fixture.page!.id}`,
    });
  });
}

function publishedAcks() {
  return fixture.compareAppState.mock.calls
    .filter(([key, , next]) => key.startsWith("flush-ack-") && next !== null)
    .map((call) => call[2]);
}

function acknowledgeCurrentSaves() {
  fixture.save.mockImplementation(async (input) => {
    fixture.page = {
      ...fixture.page!,
      title: input.title ?? fixture.page!.title,
      content: input.content ?? fixture.page!.content,
      revision: "r2",
      updatedAt: "2026-10-19T12:00:01.000Z",
    };
    return fixture.page;
  });
}

// A save that does not land, and recovery, hash a recovery draft before the
// next save or retry goes out. WebCrypto settles that hash from Node's thread
// pool, which neither fake timers nor act() wait for, so hash on this thread.
function hashOnTestThread() {
  vi.spyOn(crypto.subtle, "digest").mockImplementation(
    async (algorithm, data) => {
      if (algorithm !== "SHA-256")
        throw new Error(`Unexpected digest ${JSON.stringify(algorithm)}`);
      const bytes = ArrayBuffer.isView(data)
        ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
        : new Uint8Array(data);
      return new Uint8Array(createHash("sha256").update(bytes).digest()).buffer;
    },
  );
}

function connectBarrierStore(propertyId?: string) {
  const values = new Map<string, any>();
  const requests: any[] = [];
  const captures: any[] = [];
  barrierStore.hasCollab.mockResolvedValue(false);
  barrierStore.awareness.mockImplementation(async () => [
    {
      clientId: fixture.awareness!.clientID,
      state: JSON.stringify(fixture.awareness!.getLocalState()),
      lastSeen: Date.now(),
    },
  ]);
  barrierStore.get.mockImplementation(
    async (_email, key) => values.get(key) ?? null,
  );
  barrierStore.many.mockImplementation(async (_email, keys: string[]) =>
    keys.map((key) => ({ key, value: values.get(key) ?? null })),
  );
  const compare = async (key: string, expected: unknown, next: unknown) => {
    if (JSON.stringify(values.get(key) ?? null) !== JSON.stringify(expected))
      return false;
    if (next === null) values.delete(key);
    else values.set(key, next);
    return true;
  };
  fixture.readAppState.mockImplementation(
    async (key) => values.get(key) ?? null,
  );
  fixture.compareAppState.mockImplementation(compare);
  barrierStore.compare.mockImplementation(
    async (_email, key, expected, next) => {
      const changed = await compare(key, expected, next);
      if (changed && next && key.startsWith("flush-request-")) {
        requests.push(next);
        fixture.onSyncEvent!({ source: "app-state", key });
      }
      return changed;
    },
  );
  barrierStore.capture.mockImplementation(async () => {
    const content = propertyId
      ? (fixture.fields!.properties.find(
          (field) => field.definition.id === propertyId,
        )!.value as string)
      : fixture.page!.content;
    const snapshot = propertyId
      ? {
          kind: "property",
          propertyId,
          content,
          contentHash: documentContentHash(content),
        }
      : {
          kind: "document",
          bodyRevision: fixture.page!.bodyRevision ?? 1,
          content,
          contentHash: documentContentHash(content),
          title: fixture.page!.title,
          updatedAt: fixture.page!.updatedAt,
        };
    captures.push(snapshot);
    return snapshot;
  });
  return { values, requests, captures };
}

async function runConnectedBarrier(propertyId?: string) {
  const { flushOpenDocumentEditorToSql } =
    await import("../../../actions/_document-flush");
  return runConnectedRequest(() =>
    flushOpenDocumentEditorToSql({
      documentId: fixture.page!.id,
      propertyId,
    }),
  );
}

async function runConnectedPull() {
  const { default: pullDocument } =
    await import("../../../actions/pull-document");
  return runConnectedRequest(async () =>
    pullDocument.run({ id: fixture.page!.id, format: "markdown" }),
  );
}

async function runConnectedRequest(request: () => Promise<unknown>) {
  let result: { value?: unknown; error?: unknown } | null = null;
  void request().then(
    (value) => {
      result = { value };
    },
    (error) => {
      result = { error };
    },
  );
  for (let elapsed = 0; result === null && elapsed < 20_200; elapsed += 200) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
      await realDelay(5);
    });
  }
  expect(result).not.toBeNull();
  return result;
}

it("shows the localized protected-reference refusal when deleting a page", async () => {
  const toastError = vi.spyOn(toast, "error").mockImplementation(() => "toast");
  await act(async () => renderEditor({ host: "page" }));
  fixture.mutation.mutateAsync.mockRejectedValueOnce(
    Object.assign(
      new Error("Workspace references cannot be deleted as pages"),
      {
        errorCode: "WORKSPACE_CATALOG_REFERENCE_PROTECTED",
      },
    ),
  );
  await act(async () => fixture.toolbar?.onDelete?.());
  expect(toastError).toHaveBeenCalledWith("sidebar.failedDeletePage", {
    description: "sidebar.workspaceReferenceProtected",
  });
});

it("confirms an actually edited settled VisualEditor through the server barrier without reauthoring its applied save", async () => {
  fixture.realPrimaryEditor = true;
  fixture.page!.revision = documentRevisionToken(0, fixture.page!.content);
  acknowledgeCurrentSaves();
  const acknowledge = fixture.save.getMockImplementation()!;
  fixture.save.mockImplementation(async (input) => {
    const saved = await acknowledge(input);
    fixture.page = {
      ...saved,
      revision: documentRevisionToken(1, saved.content),
    };
    return fixture.page;
  });
  await act(async () => renderEditor());
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  act(() => {
    const editor = fixture.fieldEditor!;
    editor.view.dom.dispatchEvent(
      new InputEvent("beforeinput", {
        bubbles: true,
        inputType: "insertText",
        data: " settled",
      }),
    );
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    editor.view.dispatch(editor.state.tr.insertText(" settled"));
  });
  await act(async () => vi.advanceTimersByTimeAsync(500));
  await act(async () => renderEditor());
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(fixture.page!.content).toBe("Saved body settled");
  expect(fixture.awareness!.getLocalState()?.savedRevision).toBe(
    fixture.page!.revision,
  );
  expect(fixture.save).toHaveBeenCalledTimes(1);
  const applied = structuredClone(fixture.save.mock.calls[0][0]);
  const store = connectBarrierStore();
  barrierStore.hasCollab.mockResolvedValue(true);
  const result = await runConnectedBarrier();
  expect(result).toMatchObject({
    value: {
      status: "flushed",
      snapshot: { content: "Saved body settled" },
      editors: [
        {
          flush: "answered",
          prepareToken: expect.any(String),
          verifyToken: expect.any(String),
        },
      ],
    },
  });
  expect(store.requests.map((request) => request.phase)).toEqual([
    "prepare",
    "verify",
  ]);
  expect(store.captures).toHaveLength(1);
  expect(fixture.save).toHaveBeenCalledTimes(1);
  expect(fixture.save.mock.calls[0][0]).toEqual(applied);
  expect(publishedAcks().map((ack) => ack.status)).toEqual([
    "prepared",
    "verified",
  ]);
  expect(store.values.size).toBe(0);
});

it.each([false, true])(
  "keeps the original fresh barrier during actual early-delivered typing (continuous: %s)",
  async (continuous) => {
    fixture.realPrimaryEditor = true;
    fixture.page!.revision = documentRevisionToken(0, fixture.page!.content);
    let bodyRevision = 0;
    fixture.save.mockImplementation(async (input) => {
      await new Promise<void>((resolve) => setTimeout(resolve, 120));
      fixture.page = {
        ...fixture.page!,
        title: input.title ?? fixture.page!.title,
        content: input.content ?? fixture.page!.content,
        bodyRevision: ++bodyRevision,
        revision: documentRevisionToken(
          bodyRevision,
          input.content ?? fixture.page!.content,
        ),
        updatedAt: new Date(
          Date.parse("2026-10-19T12:00:00.000Z") + bodyRevision,
        ).toISOString(),
      };
      return fixture.page;
    });
    await act(async () => renderEditor());
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    const type = () => {
      const editor = fixture.fieldEditor!;
      editor.view.dom.dispatchEvent(
        new InputEvent("beforeinput", {
          bubbles: true,
          inputType: "insertText",
          data: "x",
        }),
      );
      editor.commands.setTextSelection(editor.state.doc.content.size - 1);
      editor.view.dispatch(editor.state.tr.insertText("x"));
    };
    const duration = continuous ? 24_000 : 1_600;
    for (let elapsed = 0; elapsed < duration; elapsed += 40)
      setTimeout(type, elapsed);
    await act(async () => vi.advanceTimersByTimeAsync(continuous ? 500 : 400));
    const store = connectBarrierStore();
    const started = Date.now();
    const result = await runConnectedBarrier();
    const prepares = store.requests.filter(
      (request) => request.phase === "prepare",
    );
    expect(
      prepares.every((request) => request.expiresAt === started + 20_000),
    ).toBe(true);
    expect(
      new Set(store.requests.map((request) => request.phaseToken)).size,
    ).toBe(store.requests.length);
    expect(prepares.length).toBeGreaterThan(3);
    if (continuous) {
      expect(result).toMatchObject({
        error: { errorCode: "open_editor_flush_timeout" },
      });
      expect(Date.now() - started).toBeGreaterThanOrEqual(20_000);
      expect(Date.now() - started).toBeLessThanOrEqual(20_200);
      expect(store.captures).toHaveLength(0);
      expect(publishedAcks().some((ack) => ack.status === "verified")).toBe(
        false,
      );
    } else {
      const latest = "Saved body" + "x".repeat(duration / 40);
      expect(fixture.fieldEditor!.getText()).toBe(latest);
      expect(fixture.page!.content).toBe(latest);
      expect(result).toMatchObject({
        value: { status: "flushed", snapshot: { content: latest } },
      });
      expect(Date.now() - started).toBeLessThan(20_000);
      expect(store.captures).toHaveLength(1);
      const final = publishedAcks().slice(-2);
      expect(final.map((ack) => ack.status)).toEqual(["prepared", "verified"]);
      expect(final[1].stabilityToken).toBe(final[0].stabilityToken);
      expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(false);
    }
  },
);

it.each([false, true])(
  "settles a real peer update before preparing a never-typed sibling (peer ACK held: %s)",
  async (heldPeer) => {
    fixture.realPrimaryEditor = true;
    fixture.realPrimaryCollab = true;
    fixture.page!.revision = documentRevisionToken(0, fixture.page!.content);
    const peerDoc = new Y.Doc();
    const peerMount = document.createElement("div");
    document.body.append(peerMount);
    const peer = new Editor({
      element: peerMount,
      extensions: createVisualEditorExtensions({ ydoc: peerDoc }),
      content: { type: "doc", content: [{ type: "paragraph" }] },
    });
    peer.commands.setContent(nfmToDoc(fixture.page!.content));
    Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(peerDoc), "peer");
    peerDoc.on("update", (update) => Y.applyUpdate(ydoc, update, "peer"));
    try {
      await act(async () => renderEditor());
      expect(fixture.fieldEditor!.getText()).toBe("Saved body");
      vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
      act(() => peer.view.dispatch(peer.state.tr.insertText("Peer ", 1)));
      expect(fixture.fieldEditor!.getText()).toBe("Peer Saved body");
      fixture.page = {
        ...fixture.page!,
        content: docToNfm(fixture.fieldEditor!.getJSON()),
        revision: documentRevisionToken(1, "Peer Saved body"),
        updatedAt: "2026-10-19T12:00:01.000Z",
      };
      await act(async () => renderEditor());
      expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(true);
      const store = connectBarrierStore();
      if (heldPeer) {
        const cleanRow = (await barrierStore.awareness())[0];
        barrierStore.awareness.mockResolvedValue([
          cleanRow,
          {
            ...cleanRow,
            clientId: peerDoc.clientID,
            state: JSON.stringify({
              ...JSON.parse(cleanRow.state),
              editorSessionId: "held-peer",
              unsavedEdits: true,
            }),
          },
        ]);
      }
      const started = Date.now();
      const result = await runConnectedBarrier();
      const prepared = publishedAcks().find((ack) => ack.status === "prepared");
      expect(prepared).toMatchObject({
        clientId: fixture.awareness!.clientID,
        claim: { kind: "document", save: { revision: fixture.page!.revision } },
      });
      expect(Date.now() - started).toBeGreaterThanOrEqual(1_500);
      if (heldPeer) {
        expect(result).toMatchObject({
          error: { errorCode: "open_editor_flush_timeout" },
        });
        expect(Date.now() - started).toBeGreaterThanOrEqual(20_000);
        expect(Date.now() - started).toBeLessThanOrEqual(20_200);
        expect(store.requests[0].targets).toHaveLength(2);
        expect(store.captures).toHaveLength(0);
        expect(publishedAcks().map((ack) => ack.status)).toEqual(["prepared"]);
      } else {
        expect(result).toMatchObject({
          value: {
            status: "flushed",
            snapshot: { content: "Peer Saved body" },
          },
        });
        expect(publishedAcks().map((ack) => ack.status)).toEqual([
          "prepared",
          "verified",
        ]);
        expect(publishedAcks()[1].stabilityToken).toBe(prepared.stabilityToken);
      }
      expect(fixture.save).not.toHaveBeenCalled();
      expect(fixture.mutation.mutateAsync).not.toHaveBeenCalledWith(
        expect.objectContaining({ operation: "upsert" }),
      );
    } finally {
      peer.destroy();
      peerDoc.destroy();
      peerMount.remove();
    }
  },
);

function pasteTitle(value: string) {
  act(() => {
    const title = container.querySelector<HTMLTextAreaElement>("textarea")!;
    title.setSelectionRange(0, title.value.length);
    const paste = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(paste, "clipboardData", {
      value: { getData: () => value },
    });
    title.dispatchEvent(paste);
  });
}

function mounted<T>(value: T | null | undefined): T {
  if (value === null || value === undefined)
    throw new Error("Expected a mounted editor fixture.");
  return value;
}

it("closes a newly edited row without resubmitting its confirmed generation", async () => {
  fixture.realPrimaryEditor = true;
  fixture.page = {
    ...mounted(fixture.page),
    title: "Untitled",
    content: "",
    revision: documentRevisionToken(0, ""),
  };
  let bodyRevision = 0;
  fixture.save.mockImplementation(async (input) => {
    const stored = mounted(fixture.page);
    const content = input.content ?? stored.content;
    if (content !== stored.content) bodyRevision += 1;
    fixture.page = {
      ...stored,
      title: input.title ?? stored.title,
      content,
      revision: documentRevisionToken(bodyRevision, content),
      updatedAt: new Date(
        Date.parse("2026-10-19T12:00:00.000Z") + fixture.save.mock.calls.length,
      ).toISOString(),
    };
    return fixture.page;
  });
  await act(async () => renderEditor());
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  pasteTitle("Edited row");
  await act(async () => vi.advanceTimersByTimeAsync(500));
  await act(async () => renderEditor());
  act(() => {
    const editor = mounted(fixture.fieldEditor);
    editor.view.dom.dispatchEvent(
      new InputEvent("beforeinput", {
        bubbles: true,
        inputType: "insertText",
        data: "Saved body for the edited row.",
      }),
    );
    editor.view.dispatch(
      editor.state.tr.insertText("Saved body for the edited row.", 1),
    );
  });
  await act(async () => vi.advanceTimersByTimeAsync(500));
  await act(async () => renderEditor());
  expect(fixture.page).toMatchObject({
    title: "Edited row",
    content: "Saved body for the edited row.",
    revision: documentRevisionToken(1, "Saved body for the edited row."),
  });
  expect(fixture.save).toHaveBeenCalledTimes(2);
  expect(mounted(fixture.save.mock.calls[1])[0]).toMatchObject({
    editorEditGeneration: 2,
    authoredBaseContent: "",
    authoredCandidateContent: "Saved body for the edited row.",
  });
  const saved = structuredClone(fixture.page);
  await act(async () => {
    await expect(mounted(fixture.session).flush()).resolves.toBeUndefined();
  });
  expect(fixture.save.mock.calls.slice(2)).toEqual([]);
  expect(fixture.page).toEqual(saved);
});

it("still attests a failed edit reverted after a confirmed generation when the page closes", async () => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  const page = mounted(fixture.page);
  page.revision = documentRevisionToken(1, page.content);
  acknowledgeCurrentSaves();
  await act(async () => renderEditor());
  act(() => mounted(fixture.editor).onChange("Confirmed body"));
  await act(async () => vi.advanceTimersByTimeAsync(500));
  await act(async () => renderEditor());
  expect(fixture.save).toHaveBeenCalledOnce();
  expect(mounted(fixture.save.mock.calls[0])[0]).toMatchObject({
    content: "Confirmed body",
    editorEditGeneration: 1,
  });
  fixture.save.mockRejectedValue(
    new Error("Primary save failed before revert."),
  );
  act(() => mounted(fixture.editor).onChange("Failed body"));
  await act(async () => vi.advanceTimersByTimeAsync(500));
  expect(fixture.save).toHaveBeenCalledTimes(2);
  const failedGeneration = mounted(fixture.save.mock.calls[1])[0]
    .editorEditGeneration;
  expect(failedGeneration).toBeGreaterThan(1);
  act(() => mounted(fixture.editor).onChange("Confirmed body"));
  acknowledgeCurrentSaves();
  await act(async () => {
    await expect(mounted(fixture.session).flush()).resolves.toBeUndefined();
  });
  expect(fixture.save).toHaveBeenCalledTimes(3);
  const attestation = mounted(fixture.save.mock.calls[2])[0];
  expect(attestation).toMatchObject({
    title: "Saved title",
    content: "Confirmed body",
    editorSessionId: mounted(mounted(fixture.awareness).getLocalState())
      .editorSessionId,
  });
  expect(attestation.editorEditGeneration).toBeGreaterThan(failedGeneration);
  await act(async () => {
    await expect(mounted(fixture.session).flush()).resolves.toBeUndefined();
  });
  expect(fixture.save).toHaveBeenCalledTimes(3);
});

it.each([false, true])(
  "freshly reads an accepted primary title while preserving an independent failed icon and navigation refusal (reverted: %s)",
  async (reverted) => {
    fixture.realPrimaryEditor = true;
    hashOnTestThread();
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    fixture.page!.revision = documentRevisionToken(1, fixture.page!.content);
    const failure = new Error("The direct icon and title save failed.");
    let failing = reverted;
    let iconFailed = false;
    fixture.save.mockImplementation(async (input) => {
      if (failing || (input.icon !== undefined && !iconFailed)) {
        if (input.icon !== undefined) iconFailed = true;
        throw failure;
      }
      fixture.page = {
        ...fixture.page!,
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.icon !== undefined ? { icon: input.icon } : {}),
        updatedAt: "2026-10-19T12:00:01.000Z",
      };
      return fixture.page;
    });
    await act(async () => renderEditor());
    pasteTitle("Saved after the icon failure");
    await act(async () => {
      await expect(fixture.pickIcon!("tabler:star")).rejects.toBe(failure);
    });
    expect(fixture.save.mock.calls[0][0]).toMatchObject({
      icon: "tabler:star",
      title: "Saved after the icon failure",
      editorSessionId: undefined,
      editorEditGeneration: undefined,
    });
    if (reverted) {
      await act(async () => vi.advanceTimersByTimeAsync(500));
      pasteTitle("Saved title");
      await act(async () => vi.advanceTimersByTimeAsync(500));
      expect(fixture.save.mock.calls[2][0]).toMatchObject({
        title: "Saved title",
        content: "Saved body",
        editorEditGeneration: 2,
      });
      expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(true);
      const refused = connectBarrierStore();
      expect(await runConnectedPull()).toMatchObject({
        error: { errorCode: "open_editor_flush_timeout" },
      });
      expect(refused.captures).toHaveLength(0);
      failing = false;
      pasteTitle("Saved title");
    }
    await act(async () => vi.advanceTimersByTimeAsync(500));
    await act(async () => renderEditor());
    const acceptedTitle = reverted
      ? "Saved title"
      : "Saved after the icon failure";
    expect(fixture.page!.title).toBe(acceptedTitle);
    const acceptedCount = reverted ? 4 : 2;
    expect(fixture.save).toHaveBeenCalledTimes(acceptedCount);
    expect(fixture.save.mock.calls[acceptedCount - 1][0]).toMatchObject({
      title: acceptedTitle,
      editorSessionId: fixture.awareness!.getLocalState()!.editorSessionId,
      editorEditGeneration: reverted ? 3 : 1,
    });
    expect(
      fixture.save.mock.calls
        .slice(1)
        .every(([input]) => input.icon === undefined),
    ).toBe(true);
    const store = connectBarrierStore();
    const ackStart = publishedAcks().length;
    expect(await runConnectedPull()).toMatchObject({
      value: {
        title: acceptedTitle,
        content: "Saved body",
        editorFlush: {
          status: "flushed",
          editors: [
            {
              clientId: fixture.awareness!.clientID,
              editorSessionId:
                fixture.awareness!.getLocalState()!.editorSessionId,
              flush: "answered",
              prepareToken: expect.any(String),
              verifyToken: expect.any(String),
            },
          ],
        },
      },
    });
    expect(store.requests.map((request) => request.phase)).toEqual([
      "prepare",
      "verify",
    ]);
    expect(store.captures).toEqual([
      expect.objectContaining({ title: acceptedTitle, content: "Saved body" }),
    ]);
    expect(
      publishedAcks()
        .slice(ackStart)
        .map((answer) => answer.status),
    ).toEqual(["prepared", "verified"]);
    expect(store.requests[0].phaseToken).not.toBe(store.requests[1].phaseToken);
    expect(store.values.size).toBe(0);
    expect(fixture.save).toHaveBeenCalledTimes(acceptedCount);
    await act(async () => {
      await expect(fixture.session!.flush()).rejects.toThrow(
        "editor.pageSaveBeforeNavigationFailed",
      );
    });
    expect(fixture.save).toHaveBeenCalledTimes(acceptedCount);
    await act(async () => {
      await fixture.pickIcon!("tabler:star");
    });
    expect(mounted(fixture.save.mock.calls[acceptedCount])[0]).toMatchObject({
      icon: "tabler:star",
    });
    expect(
      mounted(fixture.save.mock.calls[acceptedCount])[0],
    ).not.toHaveProperty("title");
    await act(async () => {
      await expect(fixture.session!.flush()).resolves.toBeUndefined();
    });
    expect(fixture.save).toHaveBeenCalledTimes(acceptedCount + 1);
  },
);

it.each(["title", "body"] as const)(
  "preserves attestation and retained recovery for reverted primary %s input until an accepted retry",
  async (field) => {
    hashOnTestThread();
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    fixture.page!.revision = documentRevisionToken(1, fixture.page!.content);
    const failure = new Error("Primary save failed before revert.");
    fixture.save.mockRejectedValue(failure);
    await act(async () => renderEditor());
    if (field === "title") pasteTitle("Failed title");
    else act(() => fixture.editor!.onChange("Failed body"));
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(fixture.save).toHaveBeenCalledOnce();
    expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(true);
    expect(fixture.mutation.mutateAsync).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        operation: "upsert",
        draft: expect.objectContaining({
          title: field === "title" ? "Failed title" : "Saved title",
          content: field === "title" ? "Saved body" : "Failed body",
          editGeneration: 1,
        }),
      }),
    );
    if (field === "title") pasteTitle("Saved title");
    else act(() => fixture.editor!.onChange("Saved body"));
    let rejectAttestation!: (error: Error) => void;
    fixture.save.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectAttestation = reject;
        }),
    );
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(fixture.save).toHaveBeenCalledTimes(2);
    expect(fixture.save.mock.calls[1][0]).toMatchObject({
      title: "Saved title",
      content: "Saved body",
      editorSessionId: fixture.awareness!.getLocalState()!.editorSessionId,
      editorEditGeneration: 2,
    });
    expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(true);
    await act(async () =>
      rejectAttestation(new Error("Revert attestation unavailable.")),
    );
    await act(async () => renderEditor());
    expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(true);
    const refused = connectBarrierStore();
    const started = Date.now();
    expect(await runConnectedBarrier()).toMatchObject({
      error: { errorCode: "open_editor_flush_timeout" },
    });
    expect(Date.now() - started).toBeGreaterThanOrEqual(20_000);
    expect(Date.now() - started).toBeLessThanOrEqual(20_200);
    expect(refused.captures).toHaveLength(0);
    expect(fixture.save).toHaveBeenCalledTimes(2);
    expect(fixture.mutation.mutateAsync).not.toHaveBeenCalledWith(
      expect.objectContaining({ operation: "delete" }),
    );
    fixture.save.mockResolvedValue(fixture.page!);
    pasteTitle("Saved title");
    await act(async () => vi.advanceTimersByTimeAsync(500));
    await act(async () => renderEditor());
    expect(fixture.save).toHaveBeenCalledTimes(3);
    expect(fixture.save.mock.calls[2][0]).toMatchObject({
      title: "Saved title",
      content: "Saved body",
      editorEditGeneration: 3,
    });
    expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(false);
    expect(fixture.mutation.mutateAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ operation: "delete" }),
    );
    const store = connectBarrierStore();
    expect(await runConnectedBarrier()).toMatchObject({
      value: {
        status: "flushed",
        snapshot: { title: "Saved title", content: "Saved body" },
      },
    });
    expect(store.requests.map((request) => request.phase)).toEqual([
      "prepare",
      "verify",
    ]);
    expect(
      publishedAcks()
        .slice(-2)
        .map((ack) => ack.status),
    ).toEqual(["prepared", "verified"]);
    expect(fixture.save).toHaveBeenCalledTimes(3);
  },
);

it("confirms a title-only save and adopts a newer peer rename once clean", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  fixture.cachedDocument = true;
  const key = ["action", "get-document", { id: fixture.page!.id }];
  queryClient.setQueryData(key, fixture.page);
  let acknowledge!: (document: Document) => void;
  fixture.save.mockImplementation(
    () =>
      new Promise((resolve) => {
        acknowledge = resolve;
      }),
  );
  await act(async () => renderEditor());
  pasteTitle("My title-only rename");
  await act(async () => vi.advanceTimersByTimeAsync(500));
  await act(async () => renderEditor());
  expect(fixture.save).toHaveBeenCalledOnce();
  expect(fixture.save.mock.calls[0][0]).toMatchObject({
    title: "My title-only rename",
    baseTitle: "Saved title",
  });
  expect(fixture.save.mock.calls[0][0]).not.toHaveProperty("content");
  await act(async () => {
    queryClient.setQueryData(key, fixture.page);
    renderEditor();
  });
  expect(container.querySelector<HTMLTextAreaElement>("textarea")!.value).toBe(
    "My title-only rename",
  );
  const saved = {
    ...fixture.page!,
    title: "My title-only rename",
    updatedAt: "2026-10-19T12:00:01.000Z",
  };
  await act(async () => acknowledge(saved));
  await act(async () => {
    queryClient.setQueryData(key, saved);
    renderEditor();
  });
  expect(fixture.awareness!.getLocalState()).toMatchObject({
    unsavedEdits: false,
    savedTitle: saved.title,
  });
  const peer = {
    ...saved,
    title: "Newer peer rename",
    updatedAt: "2026-10-19T12:00:02.000Z",
  };
  await act(async () => {
    queryClient.setQueryData(key, peer);
    renderEditor();
  });
  expect(container.querySelector<HTMLTextAreaElement>("textarea")!.value).toBe(
    peer.title,
  );
  expect(fixture.awareness!.getLocalState()).toMatchObject({
    unsavedEdits: false,
    savedTitle: peer.title,
  });
  expect(fixture.save).toHaveBeenCalledOnce();
});

async function observeTitleSave(predicate: () => boolean) {
  const deadline = realPerformance.now() + 2_000;
  while (!predicate() && realPerformance.now() < deadline) {
    await act(async () => {
      await realDelay(10);
      renderEditor();
    });
  }
  expect(predicate()).toBe(true);
}

it("settles an accepted matching canonical winner into clean receipts and a fresh barrier without another write", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  fixture.cachedDocument = true;
  const key = ["action", "get-document", { id: fixture.page!.id }];
  queryClient.setQueryData(key, fixture.page);
  let finish!: (value: unknown) => void;
  fixture.save.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await act(async () => renderEditor());
  await act(async () => {
    pasteTitle("Matching canonical title");
    renderEditor();
  });
  act(() => fixture.editor!.onChange("Matching canonical body"));
  await act(async () => vi.advanceTimersByTimeAsync(500));
  const winner = {
    ...fixture.page!,
    title: "Matching canonical title",
    content: "Matching canonical body",
    revision: "r2",
    updatedAt: "2026-10-19T12:00:01.000Z",
  };
  await act(async () => {
    queryClient.setQueryData(key, winner);
    renderEditor();
    finish({ conflict: true, document: winner });
  });
  await observeTitleSave(
    () => fixture.awareness!.getLocalState()?.unsavedEdits === false,
  );
  expect(fixture.awareness!.getLocalState()).toMatchObject({
    unsavedEdits: false,
    savedTitle: winner.title,
    savedRevision: winner.revision,
  });
  expect(fixture.recovery!.state).toBeNull();
  expect(fixture.mutation.mutateAsync).not.toHaveBeenCalled();
  await deliver(flushRequest("prepare"));
  await observeTitleSave(() =>
    publishedAcks().some((ack) => ack.status === "prepared"),
  );
  expect(publishedAcks()[publishedAcks().length - 1]).toMatchObject({
    status: "prepared",
  });
  expect(fixture.save).toHaveBeenCalledOnce();
});

it("prepares and verifies a previously edited settled editor with its persistence controller registered", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  acknowledgeCurrentSaves();
  await act(async () => renderEditor());
  act(() => fixture.editor!.onChange("Edited and saved body"));
  await act(async () => vi.advanceTimersByTimeAsync(500));
  expect(fixture.page!.content).toBe("Edited and saved body");
  expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(false);
  const flushLatest = vi.fn(
    async () =>
      (await fixture.editor!.onSaveContent!("Edited and saved body")) !==
      "failed",
  );
  act(() =>
    fixture.editor!.onPersistenceControllerChange!({
      flushLatest,
      version: {},
    }),
  );
  await deliver(flushRequest("prepare", "settled-prepare"));
  expect(publishedAcks()[0]).toMatchObject({
    status: "prepared",
    claim: { kind: "document", save: { revision: "r2" } },
  });
  await deliver(flushRequest("verify", "settled-prepare"));
  expect(publishedAcks()[1]).toMatchObject({
    status: "verified",
    stabilityToken: publishedAcks()[0].stabilityToken,
  });
  expect(flushLatest).toHaveBeenCalledOnce();
});

it("flushes un-emitted visual input, changes the first prepare, then prepares and verifies a stable retry", async () => {
  acknowledgeCurrentSaves();
  await act(async () => renderEditor());
  const flushLatest = vi.fn(
    async () =>
      (await fixture.editor!.onSaveContent!("Not yet emitted visual body")) !==
      "failed",
  );
  act(() =>
    fixture.editor!.onPersistenceControllerChange!({
      flushLatest,
      version: {},
    }),
  );
  await deliver(flushRequest("prepare", "changed-first"));
  expect(publishedAcks()[0]).toHaveProperty("status", "changed");
  expect(fixture.page!.content).toBe("Not yet emitted visual body");
  expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(false);
  await vi.waitFor(async () => {
    await act(async () => renderEditor());
    expect(fixture.editor?.content).toBe("Not yet emitted visual body");
    expect(fixture.awareness?.getLocalState()).toMatchObject({
      unsavedEdits: false,
      savedRevision: "r2",
    });
  });
  await deliver(flushRequest("prepare", "stable-retry"));
  expect(publishedAcks()[1]).toHaveProperty("status", "prepared");
  await deliver(flushRequest("verify", "stable-retry"));
  expect(publishedAcks()[2]).toMatchObject({
    status: "verified",
    stabilityToken: publishedAcks()[1].stabilityToken,
  });
  expect(flushLatest).toHaveBeenCalledTimes(2);
});

it("answers the page's immediate body save with whether the server kept it", async () => {
  acknowledgeCurrentSaves();
  await act(async () => renderEditor());
  let kept: unknown;
  await act(async () => {
    kept = await mounted(mounted(fixture.editor).onSaveContent)(
      "Body the server keeps",
    );
  });
  expect(kept).toBe("persisted");

  fixture.save.mockImplementation(async () => ({
    conflict: true,
    document: fixture.page,
  }));
  let refused: unknown;
  await act(async () => {
    refused = await mounted(mounted(fixture.editor).onSaveContent)(
      "Body the server refuses",
    );
  });
  expect(fixture.save.mock.lastCall?.[0]).toMatchObject({
    content: "Body the server refuses",
  });
  expect(refused).toBe("failed");
});

it("reports refusal and retains the body when an immediate save conflicts after a stale query", async () => {
  const page = mounted(fixture.page);
  fixture.cachedDocument = true;
  queryClient.setQueryData(["action", "get-document", { id: page.id }], page);
  acknowledgeCurrentSaves();
  await act(async () => renderEditor());
  let kept: unknown;
  await act(async () => {
    kept = await mounted(mounted(fixture.editor).onSaveContent)(
      "Body the server keeps",
    );
  });
  expect(kept).toBe("persisted");

  fixture.save.mockImplementation(async () => ({
    conflict: true,
    document: fixture.page,
  }));
  let refused: unknown;
  await act(async () => {
    refused = await mounted(mounted(fixture.editor).onSaveContent)(
      "Body the server refuses",
    );
  });
  expect(fixture.save.mock.lastCall?.[0]).toMatchObject({
    content: "Body the server refuses",
  });
  expect(refused).toBe("failed");
  expect(fixture.mutation.mutateAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      operation: "upsert",
      draft: expect.objectContaining({ content: "Body the server refuses" }),
    }),
  );
});

it("publishes a fresh per-client prepare and verify for an unchanged mounted editor", async () => {
  await act(async () => renderEditor());
  const request = flushRequest("prepare");
  await deliver(request);
  expect(publishedAcks()).toHaveLength(1);
  expect(publishedAcks()[0]).toMatchObject({
    status: "prepared",
    clientId: fixture.awareness!.clientID,
    editorSessionId: request.targets[0]!.editorSessionId,
    claim: {
      kind: "document",
      save: { revision: fixture.page!.revision, title: fixture.page!.title },
    },
  });
  await deliver(flushRequest("verify"));
  expect(publishedAcks()).toHaveLength(2);
  expect(publishedAcks()[1]).toMatchObject({
    status: "verified",
    stabilityToken: publishedAcks()[0].stabilityToken,
    phaseToken: "verify-after-capture",
  });
});

it.each([
  ["Error", new Error("Synthetic persistence detail")],
  ["opaque", { syntheticFailure: true }],
])(
  "publishes only a typed failure when the mounted controller rejects with an %s value",
  async (_kind, failure) => {
    await act(async () => renderEditor());
    const flushLatest = vi.fn().mockRejectedValue(failure);
    act(() =>
      fixture.editor!.onPersistenceControllerChange!({
        version: {},
        flushLatest,
      }),
    );
    const request = flushRequest("prepare", "typed-failure");
    await deliver(request);
    expect(publishedAcks()).toEqual([
      {
        protocol: request.protocol,
        id: request.id,
        requestId: request.requestId,
        phase: request.phase,
        phaseToken: request.phaseToken,
        ...request.targets[0],
        status: "error",
        errorCode: "editor_flush_failed",
      },
    ]);
    expect(flushLatest).toHaveBeenCalledOnce();
    expect(fixture.save).not.toHaveBeenCalled();
    await deliver(flushRequest("verify", "typed-failure"));
    expect(publishedAcks().map((ack) => ack.status)).toEqual([
      "error",
      "changed",
    ]);
  },
);

it("answers a mounted editor's flush request while the session resolves", async () => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  fixture.sessionReady = false;
  await act(async () => renderEditor());
  const request = flushRequest("prepare");
  await deliver(request);
  expect(publishedAcks()).toEqual([
    expect.objectContaining({ status: "prepared", ...request.targets[0] }),
  ]);
});

it("stops checking a closed editor's flush mailbox", async () => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  await act(async () => renderEditor());
  await deliver(flushRequest("prepare"));
  expect(publishedAcks()).toHaveLength(1);
  await act(async () => root.unmount());
  root = createRoot(container);
  fixture.readAppState.mockClear();
  fixture.compareAppState.mockClear();
  await act(async () => vi.advanceTimersByTimeAsync(500));
  expect(fixture.readAppState).not.toHaveBeenCalled();
  expect(fixture.compareAppState).not.toHaveBeenCalled();
});

it.each(["mailbox", "wildcard"] as const)(
  "wakes the current mounted participant from a shared-sync %s event without waiting for a poll",
  async (key) => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    await act(async () => renderEditor());
    const notify = fixture.onSyncEvent!;
    fixture.readAppState.mockClear();
    fixture.page = { ...fixture.page!, updatedAt: "2026-10-19T12:00:01.000Z" };
    await act(async () => renderEditor());
    expect(fixture.readAppState).not.toHaveBeenCalled();
    const request = flushRequest("prepare", "shared-sync");
    fixture.readAppState.mockResolvedValue(request);
    await act(async () => {
      notify({ source: "document", key: `flush-request-${fixture.page!.id}` });
      notify({ source: "app-state", key: "flush-request-another-page" });
    });
    await act(async () => vi.advanceTimersByTimeAsync(1800));
    expect(fixture.readAppState).not.toHaveBeenCalled();
    expect(publishedAcks()).toEqual([]);
    const started = Date.now();
    await act(async () =>
      notify({
        source: "app-state",
        key: key === "mailbox" ? `flush-request-${fixture.page!.id}` : "*",
      }),
    );
    expect(Date.now()).toBe(started);
    expect(fixture.readAppState).toHaveBeenCalledWith(
      `flush-request-${fixture.page!.id}`,
    );
    expect(fixture.visualFlush).toHaveBeenCalledOnce();
    expect(publishedAcks()).toEqual([
      {
        protocol: request.protocol,
        id: request.id,
        requestId: request.requestId,
        phase: request.phase,
        phaseToken: request.phaseToken,
        ...request.targets[0],
        status: "prepared",
        stabilityToken: expect.any(String),
        claim: {
          kind: "document",
          save: {
            revision: fixture.page!.revision,
            title: fixture.page!.title,
            titleUpdatedAt: fixture.page!.updatedAt,
          },
        },
      },
    ]);
    expect(fixture.save).not.toHaveBeenCalled();
  },
);

function collectionFields() {
  fixture.page!.databaseMembership = {
    databaseId: "db-1",
    databaseDocumentId: "db-page",
    databaseTitle: "Collection",
    position: 0,
  };
  fixture.fields = {
    documentId: fixture.page!.id,
    databaseId: "db-1",
    canEditValues: true,
    canManageSchema: false,
    properties: ["content", "notes"].map((id, position) => ({
      definition: {
        id,
        databaseId: "db-1",
        name: id,
        type: "blocks",
        visibility: "always_show",
        options: { blocks: { primary: id === "content" } },
        position,
        createdAt: fixture.page!.updatedAt,
        updatedAt: fixture.page!.updatedAt,
      },
      value: id === "content" ? fixture.page!.content : "Additional body",
      editable: true,
      blocksField: legacyBlocksFieldIdentity({
        documentId: fixture.page!.id,
        propertyId: id,
        markdown: id === "content" ? fixture.page!.content : "Additional body",
      }),
    })),
  };
}

it("drains the current primary controller while another real field tab hides its panel", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  collectionFields();
  acknowledgeCurrentSaves();
  await act(async () => renderEditor());
  act(() => fixture.editor!.onChange("Edited before hiding the primary tab"));
  await act(async () => vi.advanceTimersByTimeAsync(500));
  expect(fixture.page!.content).toBe("Edited before hiding the primary tab");
  const primary = container.querySelector<HTMLElement>(
    "[data-primary-block-field-panel]",
  )!;
  const primaryBody = primary.querySelector('[data-visual-body="primary"]');
  act(() =>
    container
      .querySelector<HTMLButtonElement>(
        '[role="tab"][data-block-field-id="notes"]',
      )!
      .click(),
  );
  expect(primary.hidden).toBe(true);
  expect(primary.querySelector('[data-visual-body="primary"]')).toBe(
    primaryBody,
  );
  await deliver(flushRequest("prepare", "hidden-primary"));
  expect(fixture.visualFlush).toHaveBeenCalledOnce();
  expect(publishedAcks()[0]).toHaveProperty("status", "prepared");
  await deliver(flushRequest("verify", "hidden-primary"));
  expect(publishedAcks()[1]).toHaveProperty("status", "verified");
});

it("refuses a primary prepare when field selection has unmounted its controller despite old clean parent state", async () => {
  collectionFields();
  await act(async () => renderEditor());
  expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(false);
  fixture.fields = {
    ...fixture.fields!,
    properties: fixture.fields!.properties.filter(
      (field) => field.definition.id === "notes",
    ),
  };
  await act(async () => renderEditor());
  expect(container.querySelector('[data-visual-body="primary"]')).toBeNull();
  await deliver(flushRequest("prepare", "missing-primary"));
  expect(publishedAcks()[0]).toMatchObject({
    status: "error",
    errorCode: "editor_flush_failed",
  });
  expect(fixture.visualFlush).not.toHaveBeenCalled();
});

it("invalidates verification if the primary persistence controller becomes unavailable", async () => {
  await act(async () => renderEditor());
  await deliver(flushRequest("prepare"));
  expect(publishedAcks()[0]).toHaveProperty("status", "prepared");
  act(() => fixture.editor!.onPersistenceControllerChange!(null));
  await deliver(flushRequest("verify"));
  expect(publishedAcks()[1]).toHaveProperty("status", "changed");
});

it("delivers the identity-specific barrier through the existing collaboration event callback", async () => {
  await act(async () => renderEditor());
  const request = flushRequest("prepare", "collab-delivery");
  fixture.readAppState.mockResolvedValue(request);
  await act(async () =>
    fixture.onCollabEvent!({
      source: "app-state",
      key: `flush-request-${fixture.page!.id}`,
    }),
  );
  expect(publishedAcks()[0]).toMatchObject({
    status: "prepared",
    phaseToken: "collab-delivery",
  });
});

it("refuses stale success when second body and title edits arrive across a mounted save await", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  let acknowledge!: (document: Document) => void;
  fixture.save.mockReturnValue(new Promise<Document>(() => {}));
  fixture.save.mockReturnValueOnce(
    new Promise<Document>((resolve) => {
      acknowledge = resolve;
    }),
  );
  await act(async () => renderEditor());
  act(() => fixture.editor!.onChange("First input"));
  await deliver(flushRequest("prepare"));
  expect(fixture.save).toHaveBeenCalledOnce();
  act(() => fixture.editor!.onChange("Later input during save"));
  act(() => {
    const title = container.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label="editor.documentTitle"]',
    )!;
    title.setSelectionRange(0, title.value.length);
    const paste = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(paste, "clipboardData", {
      value: { getData: () => "Later title during save" },
    });
    title.dispatchEvent(paste);
  });
  expect(container.querySelector<HTMLTextAreaElement>("textarea")!.value).toBe(
    "Later title during save",
  );
  await act(async () =>
    acknowledge({
      ...fixture.page!,
      content: "First input",
      revision: "r2",
      updatedAt: "2026-10-19T12:00:01.000Z",
    }),
  );
  expect(publishedAcks().every((ack) => ack.status !== "prepared")).toBe(true);
  expect(
    fixture.compareAppState.mock.calls.some(
      ([, , next]) => next?.status === "success",
    ),
  ).toBe(false);
  expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(true);
  await act(async () => vi.advanceTimersByTimeAsync(500));
  expect(fixture.save).toHaveBeenLastCalledWith(
    expect.objectContaining({
      content: "Later input during save",
      title: "Later title during save",
    }),
  );
});

it("rejects post-capture verification when local input follows its prepare acknowledgment", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  await act(async () => renderEditor());
  await deliver(flushRequest("prepare"));
  expect(publishedAcks()[0]).toHaveProperty("status", "prepared");
  act(() => fixture.editor!.onChange("Input before verify"));
  await deliver(flushRequest("verify"));
  expect(publishedAcks()[publishedAcks().length - 1]).toHaveProperty(
    "status",
    "changed",
  );
  expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(true);
});

it("cannot promote a held save into a prepared claim before expiry", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  fixture.save.mockReturnValue(new Promise(() => {}));
  await act(async () => renderEditor());
  act(() => fixture.editor!.onChange("Held input"));
  await deliver(flushRequest("prepare"));
  expect(fixture.save).toHaveBeenCalledOnce();
  expect(publishedAcks()).toHaveLength(0);
  await act(async () => vi.advanceTimersByTimeAsync(20_000));
  expect(publishedAcks()).toHaveLength(0);
  expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(true);
});

it("confirms an exact additional field independently of a dirty primary body and invalidates later field input", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  collectionFields();
  await act(async () => renderEditor());
  const controller = peekBlockFieldSaveController(`${fixture.page!.id}:notes`)!;
  act(() => fixture.editor!.onChange("Unrelated dirty primary body"));
  await deliver(flushRequest("prepare", "field-prepare", "notes"));
  await act(async () => {
    await vi.waitFor(() => expect(publishedAcks()).toHaveLength(1), {
      interval: 1,
      timeout: 300,
    });
  });
  expect(publishedAcks()[0]).toMatchObject({
    status: "prepared",
    claim: {
      kind: "property",
      propertyId: "notes",
      contentHash: expect.stringMatching(/^sha256:[a-f0-9]{64}$/),
    },
  });
  expect(fixture.save).not.toHaveBeenCalled();
  expect(fixture.fieldSave).not.toHaveBeenCalled();
  controller.change("New additional field input");
  await deliver(flushRequest("verify", "field-prepare", "notes"));
  expect(publishedAcks()[publishedAcks().length - 1]).toHaveProperty(
    "status",
    "changed",
  );
  expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(true);
  controller.cancel();
});

it("republishes an acknowledged save when recovery alone finishes", async () => {
  hashOnTestThread();
  let acknowledge!: (document: Document) => void;
  fixture.save.mockReturnValue(
    new Promise<Document>((resolve) => {
      acknowledge = resolve;
    }),
  );
  let finishRecovery!: () => void;
  fixture.finishRecovery = new Promise<void>((resolve) => {
    finishRecovery = resolve;
  });
  await act(async () => renderEditor());
  expect(fixture.editor).not.toBeNull();
  expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(false);

  act(() => fixture.recovery!.report("conflict", "Recovered body"));
  act(() => fixture.editor!.onChange("Recovered body"));
  let resolved!: Promise<boolean>;
  await act(async () => {
    resolved = fixture.recovery!.resolve({
      title: fixture.page!.title,
      content: fixture.page!.content,
      updatedAt: fixture.page!.updatedAt,
      revision: fixture.page!.revision,
    });
  });
  expect(fixture.save).toHaveBeenCalledOnce();
  expect(fixture.awareness!.getLocalState()).toMatchObject({
    unsavedEdits: true,
    savedRevision: null,
    savedTitle: null,
    savedTitleAt: null,
  });

  const acknowledged = {
    ...fixture.page!,
    content: "Recovered body",
    revision: "r2",
    updatedAt: "2026-10-19T12:00:01.000Z",
  };
  await act(async () => {
    acknowledge(acknowledged);
  });
  expect(fixture.recoverySaveSettled).toHaveBeenCalledWith(true);
  fixture.page = acknowledged;
  await act(async () => renderEditor());
  expect(fixture.recovery!.state?.saving).toBe(true);
  expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(true);

  await act(async () => {
    finishRecovery();
    await resolved;
  });
  expect(await resolved).toBe(true);
  expect(fixture.recovery!.state).toBeNull();
  expect(fixture.awareness!.getLocalState()).toMatchObject({
    unsavedEdits: false,
    savedRevision: acknowledged.revision,
    savedTitle: acknowledged.title,
    savedTitleAt: acknowledged.updatedAt,
    user: { email: "writer@example.test" },
  });
});

it("republishes a newer acknowledged save when an obsolete retry is consumed", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const deferredSignal = () => {
    const signal: { resolve?: () => void } = {};
    const promise = new Promise<void>((resolve) => {
      signal.resolve = resolve;
    });
    if (!signal.resolve) throw new Error("Missing deferred signal");
    return { promise, resolve: signal.resolve };
  };
  const allowHash = deferredSignal();
  onTestFinished(() => allowHash.resolve());
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  const hashing = vi
    .spyOn(crypto.subtle, "digest")
    .mockImplementation(async (...args) => {
      await allowHash.promise;
      return digest(...args);
    });
  const retained = deferredSignal();
  const mutate = fixture.mutation.mutateAsync.getMockImplementation();
  if (!mutate) throw new Error("Missing draft mutation fixture");
  fixture.mutation.mutateAsync.mockImplementation(async (input) => {
    const result = await mutate(input);
    if (input.operation === "upsert") retained.resolve();
    return result;
  });
  fixture.flushUpdates.mockResolvedValueOnce(false);
  let acknowledge!: (document: Document) => void;
  fixture.save.mockReturnValue(
    new Promise<Document>((resolve) => {
      acknowledge = resolve;
    }),
  );
  await act(async () => renderEditor());
  const publish = vi.spyOn(fixture.awareness!, "setLocalState");
  const dirty = {
    unsavedEdits: true,
    savedRevision: null,
    savedTitle: null,
    savedTitleAt: null,
  };

  act(() => fixture.editor!.onChange("Old edit"));
  await act(async () => vi.advanceTimersByTimeAsync(500));
  expect(hashing).toHaveBeenCalledOnce();
  expect(fixture.flushUpdates).toHaveBeenCalledOnce();
  expect(fixture.save).not.toHaveBeenCalled();
  await act(async () => {
    allowHash.resolve();
    await retained.promise;
  });
  expect(fixture.mutation.mutateAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      operation: "upsert",
      draft: expect.objectContaining({
        content: "Old edit",
        deferredReason: null,
      }),
    }),
  );
  expect(fixture.awareness!.getLocalState()).toMatchObject(dirty);

  act(() => fixture.editor!.onChange("New acknowledged edit"));
  await act(async () => vi.advanceTimersByTimeAsync(500));
  expect(fixture.flushUpdates).toHaveBeenCalledTimes(2);
  expect(fixture.save).toHaveBeenCalledOnce();
  expect(fixture.awareness!.getLocalState()).toMatchObject(dirty);

  const acknowledged = {
    ...fixture.page!,
    content: "New acknowledged edit",
    revision: "r2",
    updatedAt: "2026-10-19T12:00:01.000Z",
  };
  await act(async () => acknowledge(acknowledged));
  fixture.page = acknowledged;
  await act(async () => renderEditor());
  expect(fixture.mutation.mutateAsync).toHaveBeenCalledWith(
    expect.objectContaining({ operation: "delete" }),
  );
  expect(fixture.recovery!.state).toBeNull();
  expect(fixture.awareness!.getLocalState()).toMatchObject(dirty);

  await act(async () => vi.advanceTimersByTimeAsync(299));
  expect(fixture.awareness!.getLocalState()).toMatchObject(dirty);
  expect(
    publish.mock.calls.every(([state]) => state?.unsavedEdits === true),
  ).toBe(true);
  publish.mockClear();
  await act(async () => vi.advanceTimersByTimeAsync(1));
  expect(fixture.flushUpdates).toHaveBeenCalledTimes(2);
  expect(fixture.save).toHaveBeenCalledOnce();
  expect(fixture.awareness!.getLocalState()).toMatchObject({
    unsavedEdits: false,
    savedRevision: acknowledged.revision,
    savedTitle: acknowledged.title,
    savedTitleAt: acknowledged.updatedAt,
    user: { email: "writer@example.test" },
  });
  expect(publish).toHaveBeenCalledOnce();
  publish.mockRestore();
});

describe("a page another tab is still saving, opened from this browser's saved copy", () => {
  const theirs = "Saved body, typed in another tab";

  async function open() {
    const block = new Y.XmlElement("paragraph");
    block.insert(0, [new Y.XmlText("Saved body")]);
    ydoc.getXmlFragment("default").insert(0, [block]);
    fixture.fromLocalCopy = true;
    acknowledgeCurrentSaves();
    await act(async () => renderEditor());
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  }

  async function synced() {
    fixture.fromLocalCopy = false;
    await act(async () => renderEditor());
  }

  it("saves nothing when it catches up with the server", async () => {
    await open();
    act(() => mounted(mounted(fixture.editor).onRemoteSnapshotChange)(theirs));
    await synced();
    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    expect(fixture.save).not.toHaveBeenCalled();
  });

  it("still saves what the editors converge on after that", async () => {
    await open();
    await synced();
    act(() => mounted(mounted(fixture.editor).onRemoteSnapshotChange)(theirs));
    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    expect(fixture.save).toHaveBeenCalledOnce();
    expect(fixture.save.mock.calls[0]?.[0]).toMatchObject({ content: theirs });
  });
});

describe("a retried save whose edit a peer's save already stored", () => {
  const edited = "Saved body, edited in this tab";
  const stored = `${edited}, and in another`;

  function journalKeys() {
    return Object.keys(localStorage).filter((key) =>
      key.startsWith("content-page-draft-journal-v1:"),
    );
  }

  async function retryAfterPeerStoredEdit() {
    hashOnTestThread();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fixture.flushUpdates.mockResolvedValueOnce(false);
    await act(async () => renderEditor());

    act(() => fixture.editor!.onChange(edited));
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(fixture.save).not.toHaveBeenCalled();
    expect(journalKeys()).toHaveLength(1);

    act(() => fixture.editor!.onRemoteSnapshotChange!(stored));
    fixture.page = {
      ...fixture.page!,
      content: stored,
      revision: "r2",
      updatedAt: "2026-10-19T12:00:01.000Z",
    };
    await act(async () => renderEditor());
    await act(async () => vi.advanceTimersByTimeAsync(800));
    expect(fixture.save).toHaveBeenCalledOnce();
    expect(fixture.save.mock.calls[0][0]).toMatchObject({
      title: fixture.page.title,
      content: stored,
      baseRevision: "r2",
    });
  }

  it("clears the journal once the server confirms it holds the edit", async () => {
    fixture.save.mockImplementation(async () => fixture.page);
    await retryAfterPeerStoredEdit();
    expect(journalKeys()).toEqual([]);
  });

  it("keeps the journal when the server refuses the confirmation", async () => {
    fixture.save.mockImplementation(async () => ({
      conflict: true,
      document: fixture.page,
    }));
    await retryAfterPeerStoredEdit();
    expect(journalKeys()).toHaveLength(1);
  });
});

describe("a sent save whose answer finds another writer's text in the editor", () => {
  const mine = "Saved body, mine";
  const both = "Saved body, theirs, mine";

  async function answerAfterPeerText(reply: (page: object) => object) {
    hashOnTestThread();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    let answer: (value: unknown) => void = () => {
      throw new Error("The first save has not started.");
    };
    fixture.save.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    await act(async () => renderEditor());
    act(() => mounted(fixture.editor).onChange(mine));
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(fixture.save).toHaveBeenCalledOnce();

    act(() => mounted(mounted(fixture.editor).onRemoteSnapshotChange)(both));
    const page = {
      ...mounted(fixture.page),
      content: "Saved body, theirs",
      revision: "r2",
      updatedAt: "2026-10-19T12:00:01.000Z",
    };
    fixture.page = page;
    await act(async () => renderEditor());
    acknowledgeCurrentSaves();
    await act(async () => answer(reply(page)));
  }

  it.each([
    [
      "was displaced by the other writer's",
      (page: object) => ({
        ...page,
        bodyIntentOutcome: {
          status: "displaced-preserved",
          displacedCheckpointId: "checkpoint-1",
        },
      }),
    ],
    [
      "conflicts with a newer page",
      (page: object) => ({ conflict: true, document: page }),
    ],
  ])(
    "saves both with the base they were written on when it %s",
    async (_, reply) => {
      await answerAfterPeerText(reply);
      await act(async () => vi.advanceTimersByTimeAsync(5_000));

      expect(fixture.save).toHaveBeenCalledTimes(2);
      expect(mounted(fixture.save.mock.calls[1])[0]).toMatchObject({
        content: both,
        authoredBaseContent: "Saved body",
        authoredCandidateContent: both,
        editorEditGeneration: 2,
      });
    },
  );

  it("keeps a discarded draft's generation, so the server still holds it back", async () => {
    await answerAfterPeerText((page) => ({
      superseded: true,
      id: "recovery-page",
      document: page,
      editorSessionId: "recovery-session",
      editGeneration: 1,
      discardedGeneration: 1,
    }));
    await act(async () => vi.advanceTimersByTimeAsync(800));

    expect(fixture.save).toHaveBeenCalledTimes(2);
    expect(mounted(fixture.save.mock.calls[1])[0]).toMatchObject({
      editorEditGeneration: 1,
    });
  });
});

describe("an edit still waiting for its autosave", () => {
  function hideTab() {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    onTestFinished(() => {
      delete (document as { visibilityState?: unknown }).visibilityState;
    });
    document.dispatchEvent(new Event("visibilitychange"));
  }

  async function typeBody(content: string) {
    await act(async () => renderEditor());
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    act(() => mounted(fixture.editor).onChange(content));
  }

  it("goes out as an unload-safe copy, then an ordinary save, when the tab hides", async () => {
    acknowledgeCurrentSaves();
    await typeBody("Typed before hiding");
    await act(async () => hideTab());
    expect(fixture.keepalive).toHaveBeenCalledOnce();
    expect(fixture.keepalive.mock.invocationCallOrder[0]).toBeLessThan(
      mounted(fixture.save.mock.invocationCallOrder[0]),
    );
    const [action, copy] = mounted(fixture.keepalive.mock.calls[0]);
    expect(action).toBe("update-document");
    expect(copy).toMatchObject({ content: "Typed before hiding" });
    expect(fixture.save).toHaveBeenCalledOnce();
    expect(mounted(fixture.save.mock.calls[0])[0]).toMatchObject({
      content: "Typed before hiding",
      browserSaveAttemptId: copy.browserSaveAttemptId,
    });
  });

  it("sends the unload-safe copy the base its words were typed on", async () => {
    fixture.page = { ...mounted(fixture.page), content: "" };
    let answer: () => void = () => {
      throw new Error("The first save has not started.");
    };
    fixture.save.mockImplementationOnce(
      (input) =>
        new Promise((resolve) => {
          answer = () =>
            resolve({
              ...mounted(fixture.page),
              content: input.content,
              revision: "r2",
              updatedAt: "2026-10-19T12:00:01.000Z",
            });
        }),
    );
    await typeBody("First words");
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(fixture.save).toHaveBeenCalledOnce();
    act(() => mounted(fixture.editor).onChange("First words, then more"));
    await act(async () => answer());
    await act(async () => hideTab());
    expect(mounted(fixture.keepalive.mock.calls[0])[1]).toMatchObject({
      content: "First words, then more",
      baseRevision: "r1",
      baseUpdatedAt: "2026-10-19T12:00:00.000Z",
      loadedContentWasEmpty: true,
    });
  });

  it("gives the unload-safe copy the load watermark of the ordinary save", async () => {
    acknowledgeCurrentSaves();
    await typeBody("Typed before another tab changes the icon");
    fixture.page = {
      ...mounted(fixture.page),
      icon: "tabler:star",
      updatedAt: "2026-10-19T12:00:02.000Z",
    };
    await act(async () => renderEditor());
    await act(async () => hideTab());
    const copy = mounted(fixture.keepalive.mock.calls[0])[1];
    expect(copy).toMatchObject({
      content: "Typed before another tab changes the icon",
      loadedUpdatedAt: "2026-10-19T12:00:00.000Z",
    });
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(mounted(fixture.save.mock.calls[0])[0]).toMatchObject({
      browserSaveAttemptId: copy.browserSaveAttemptId,
      loadedUpdatedAt: "2026-10-19T12:00:00.000Z",
    });
  });

  it("is saved when the editor closes", async () => {
    acknowledgeCurrentSaves();
    await typeBody("Typed just before closing");
    await act(async () => root.render(null));
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(fixture.save).toHaveBeenCalledOnce();
    expect(mounted(fixture.save.mock.calls[0])[0]).toMatchObject({
      content: "Typed just before closing",
    });
  });

  it("is saved when the page turns read-only before the autosave", async () => {
    acknowledgeCurrentSaves();
    await typeBody("Typed before losing edit access");
    fixture.page = { ...mounted(fixture.page), canEdit: false };
    await act(async () => renderEditor());
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(fixture.save).toHaveBeenCalledOnce();
    expect(mounted(fixture.save.mock.calls[0])[0]).toMatchObject({
      content: "Typed before losing edit access",
    });
  });

  it("journals the attempt that confirms words typed back to this tab's own save", async () => {
    const page = mounted(fixture.page);
    page.revision = documentRevisionToken(1, page.content);
    const journaledAttempts: (string | undefined)[][] = [];
    let answer: () => void = () => {
      throw new Error("The first save has not started.");
    };
    fixture.save.mockImplementation(async (input) => {
      journaledAttempts.push(
        Object.keys(localStorage)
          .filter((key) => key.startsWith("content-page-draft-journal-v1:"))
          .map(
            (key) =>
              JSON.parse(mounted(localStorage.getItem(key))).snapshot
                .saveAttemptId,
          ),
      );
      if (fixture.save.mock.calls.length > 1) return fixture.page;
      return new Promise((resolve) => {
        answer = () => {
          fixture.page = {
            ...mounted(fixture.page),
            content: input.content,
            revision: documentRevisionToken(2, input.content),
            updatedAt: "2026-10-19T12:00:01.000Z",
          };
          resolve(fixture.page);
        };
      });
    });
    await typeBody("Saved body, edited");
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(fixture.save).toHaveBeenCalledOnce();
    act(() => mounted(fixture.editor).onChange("Saved body, edited twice"));
    act(() => mounted(fixture.editor).onChange("Saved body, edited"));
    await act(async () => answer());
    await act(async () => renderEditor());
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(fixture.save).toHaveBeenCalledTimes(2);
    const confirmation = mounted(fixture.save.mock.calls[1])[0];
    expect(confirmation).toMatchObject({ content: "Saved body, edited" });
    expect(journaledAttempts[1]).toContain(confirmation.browserSaveAttemptId);
  });
});

it("keeps the page body read-only when its live copy fails to start", async () => {
  fixture.collabInitialization = { status: "error" };
  await act(async () => renderEditor());
  expect(
    container.querySelector("[data-collab-initialization-error]"),
  ).not.toBeNull();
  expect(fixture.editor?.editable).toBe(false);
  expect(fixture.editor?.awareness).toBeNull();
});

it("asks the editor for its latest words before the page closes", async () => {
  acknowledgeCurrentSaves();
  await act(async () => renderEditor());
  act(() => mounted(fixture.editor).onChange("Saved body, edited"));
  await act(async () => {
    await expect(mounted(fixture.session).flush()).resolves.toBeUndefined();
  });
  expect(fixture.visualFlush).toHaveBeenCalledWith("Saved body, edited");
  expect(fixture.page?.content).toBe("Saved body, edited");
});

it("tells other tabs about typing in the keystroke that made it", async () => {
  mounted(fixture.page).writePath = "live_copy";
  await act(async () => renderEditor());
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const awareness = mounted(fixture.awareness);
  expect(awareness.getLocalState()?.unsavedEdits).toBe(false);
  let typing = false;
  let shownWhileTyping = false;
  awareness.on("change", () => {
    if (typing && awareness.getLocalState()?.unsavedEdits)
      shownWhileTyping = true;
  });
  act(() => {
    typing = true;
    mounted(fixture.editor).onChange("Saved body, edited");
    typing = false;
  });
  expect(shownWhileTyping).toBe(true);
});

it("holds typing out of autosave while a recovery prompt is open", async () => {
  await act(async () => renderEditor());
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  act(() => mounted(fixture.recovery).report("conflict", "Recovered body"));
  act(() => mounted(fixture.editor).onChange("Typed during the prompt"));
  await act(async () => vi.advanceTimersByTimeAsync(1_000));
  expect(fixture.save).not.toHaveBeenCalled();
  expect(mounted(fixture.recovery).state?.localDraft).toBe(
    "Typed during the prompt",
  );
  pasteTitle("Retitled during the prompt");
  await act(async () => vi.advanceTimersByTimeAsync(1_000));
  expect(fixture.save).not.toHaveBeenCalled();
});

it("settles a clean merge against the title another tab gave the Page", async () => {
  acknowledgeCurrentSaves();
  await act(async () => renderEditor());
  pasteTitle("My title");
  fixture.page = { ...mounted(fixture.page), title: "Their title" };
  await act(async () => renderEditor());
  const page = mounted(fixture.page);
  await act(async () =>
    mounted(mounted(fixture.editor).onBaseAwareReconcile)({
      status: "merged",
      content: "Merged body",
      serverContent: page.content,
      baseRevision: mounted(page.revision),
      serverRevision: mounted(page.revision),
    }),
  );
  expect(fixture.save.mock.calls.slice(-1)[0]?.[0]).toMatchObject({
    content: "Merged body",
    title: "My title",
    baseTitle: "Their title",
    editorSnapshotTitleBase: "Their title",
  });
});

it("asks about a merged edit when the Page has moved past what it merged with", async () => {
  await act(async () => renderEditor());
  act(() =>
    mounted(mounted(fixture.editor).onBaseAwareReconcile)({
      status: "merged",
      content: "Merged body",
      serverContent: "An older Page",
      baseRevision: "r0",
      serverRevision: "r0",
    }),
  );
  expect(fixture.recovery?.state).toMatchObject({
    reason: "failed",
    localDraft: "Merged body",
  });
});

describe("typing past a merged agent edit while the first save is in flight", () => {
  it.each([
    {
      label: "same paragraph",
      rev0: "Alpha start. Tail.",
      rev1: "Alpha agent. Tail.",
      typedHalf: "Alpha start. Tail. half",
      mergedHalf: "Alpha agent. Tail. half",
      mergedFull: "Alpha agent. Tail. halfEnd",
      agentToken: "Alpha agent.",
      userToken: "halfEnd",
    },
    {
      label: "another paragraph",
      rev0: "Alpha paragraph.\nDelta stays untouched.",
      rev1: "Alpha paragraph.\nDelta edited by agent.",
      typedHalf: "Alpha paragraph. half\nDelta stays untouched.",
      mergedHalf: "Alpha paragraph. half\nDelta edited by agent.",
      mergedFull: "Alpha paragraph. halfEnd\nDelta edited by agent.",
      agentToken: "Delta edited by agent.",
      userToken: "halfEnd",
    },
    {
      label: "same toggle block",
      rev0: "<details open>\n<summary>Plan</summary>\n\tAlpha paragraph.\n\tDelta stays untouched.\n</details>",
      rev1: "<details open>\n<summary>Plan</summary>\n\tAlpha paragraph.\n\tDelta edited by agent.\n</details>",
      typedHalf:
        "<details open>\n<summary>Plan</summary>\n\tAlpha paragraph. half\n\tDelta stays untouched.\n</details>",
      mergedHalf:
        "<details open>\n<summary>Plan</summary>\n\tAlpha paragraph. half\n\tDelta edited by agent.\n</details>",
      mergedFull:
        "<details open>\n<summary>Plan</summary>\n\tAlpha paragraph. halfEnd\n\tDelta edited by agent.\n</details>",
      agentToken: "Delta edited by agent.",
      userToken: "halfEnd",
    },
  ])(
    "keeps the merged base instead of falling back to version 0 ($label)",
    async ({
      rev0,
      rev1,
      typedHalf,
      mergedHalf,
      mergedFull,
      agentToken,
      userToken,
    }) => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const rev0Token = "body:0:sha256:rev0";
      const rev1Token = "body:1:sha256:rev1";
      const rev2Token = "body:2:sha256:rev2";
      const rev3Token = "body:3:sha256:rev3";
      fixture.page = {
        ...mounted(fixture.page),
        content: rev0,
        revision: rev0Token,
        bodyRevision: 0,
        updatedAt: "2026-10-19T12:00:00.000Z",
      };
      await act(async () => renderEditor());

      // Typing starts while the debounced save is still pending (no save sent yet).
      act(() => mounted(fixture.editor).onChange(typedHalf));

      // Agent edit lands at rev 1; the editor merges it while Save #1 is held in flight.
      let finishSave1: (doc: Document) => void = () => {
        throw new Error("Save 1 has not started.");
      };
      fixture.save.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishSave1 = resolve;
          }),
      );
      fixture.page = {
        ...mounted(fixture.page),
        content: rev1,
        revision: rev1Token,
        bodyRevision: 1,
        updatedAt: "2026-10-19T12:00:01.000Z",
      };
      await act(async () => renderEditor());

      act(() =>
        mounted(mounted(fixture.editor).onBaseAwareReconcile)({
          status: "merged",
          content: mergedHalf,
          serverContent: rev1,
          baseRevision: rev0Token,
          serverRevision: rev1Token,
        }),
      );
      await act(async () => vi.advanceTimersByTimeAsync(10));
      expect(fixture.save).toHaveBeenCalledTimes(1);
      expect(mounted(fixture.save.mock.calls[0])[0]).toMatchObject({
        content: mergedHalf,
        baseRevision: rev1Token,
        authoredBaseRevision: rev1Token,
      });

      // While Save #1 is in flight, the person finishes typing the word and debounce fires.
      act(() => mounted(fixture.editor).onChange(mergedFull));
      await act(async () => vi.advanceTimersByTimeAsync(600));

      // Save #1 returns rev 2 (with the half-typed word + agent edit); Save #2 dequeues.
      const savedRev2: Document = {
        ...mounted(fixture.page),
        content: mergedHalf,
        revision: rev2Token,
        bodyRevision: 2,
        updatedAt: "2026-10-19T12:00:02.000Z",
      };
      fixture.save.mockResolvedValueOnce({
        ...savedRev2,
        content: mergedFull,
        revision: rev3Token,
        bodyRevision: 3,
        updatedAt: "2026-10-19T12:00:03.000Z",
        bodyIntentOutcome: { status: "applied" },
      });
      await act(async () => {
        finishSave1(savedRev2);
      });
      await act(async () => vi.advanceTimersByTimeAsync(100));

      expect(fixture.save).toHaveBeenCalledTimes(2);
      const save2Args = mounted(fixture.save.mock.calls[1])[0];
      expect(save2Args).toMatchObject({
        content: mergedFull,
        baseRevision: rev2Token,
        authoredBaseRevision: rev2Token,
      });
      expect(save2Args.authoredBaseRevision).not.toBe(rev0Token);
      expect(save2Args.content.match(new RegExp(userToken, "g"))).toHaveLength(
        1,
      );
      expect(
        save2Args.content.match(
          new RegExp(agentToken.replace(".", "\\."), "g"),
        ),
      ).toHaveLength(1);

      // Reload the editor from the saved rev3 document: both edits appear once.
      fixture.page = {
        ...savedRev2,
        content: mergedFull,
        revision: rev3Token,
        bodyRevision: 3,
        updatedAt: "2026-10-19T12:00:03.000Z",
      };
      await act(async () => {
        mount.render([]);
      });
      await act(async () => renderEditor());
      const reloadedContent = mounted(fixture.editor).content;
      expect(reloadedContent).toBe(mergedFull);
      expect(reloadedContent.match(new RegExp(userToken, "g"))).toHaveLength(1);
      expect(
        reloadedContent.match(new RegExp(agentToken.replace(".", "\\."), "g")),
      ).toHaveLength(1);
    },
  );

  it("does not roll the saved base backwards when a slow earlier save answers after a newer merge", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const rev0 = "Alpha.\nDelta.";
    const rev1 = "Alpha first.\nDelta.";
    const rev2 = "Alpha first.\nDelta agent.";
    const merged = "Alpha first.\nDelta agent.";
    const nextTyped = "Alpha first second.\nDelta agent.";
    const rev0Token = "body:0:sha256:rev0";
    const rev1Token = "body:1:sha256:rev1";
    const rev2Token = "body:2:sha256:rev2";
    fixture.page = {
      ...mounted(fixture.page),
      content: rev0,
      revision: rev0Token,
      bodyRevision: 0,
      updatedAt: "2026-10-19T12:00:00.000Z",
    };
    await act(async () => renderEditor());

    let finishSlowSave1: (doc: Document) => void = () => {
      throw new Error("Slow save 1 has not started.");
    };
    fixture.save.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishSlowSave1 = resolve;
        }),
    );
    act(() => mounted(fixture.editor).onChange(rev1));
    await act(async () => vi.advanceTimersByTimeAsync(600));
    expect(fixture.save).toHaveBeenCalledTimes(1);

    // While Save #1 (which will return rev 1) is still in flight, rev 2 arrives and merges.
    fixture.page = {
      ...mounted(fixture.page),
      content: rev2,
      revision: rev2Token,
      bodyRevision: 2,
      updatedAt: "2026-10-19T12:00:02.000Z",
    };
    await act(async () => renderEditor());
    act(() =>
      mounted(mounted(fixture.editor).onBaseAwareReconcile)({
        status: "merged",
        content: merged,
        serverContent: rev2,
        baseRevision: rev0Token,
        serverRevision: rev2Token,
      }),
    );

    // Slow Save #1 answers with older rev 1; it must NOT roll lastSavedContentRef back to rev 1.
    fixture.save.mockResolvedValue({
      ...mounted(fixture.page),
      content: nextTyped,
      revision: "body:3:sha256:rev3",
      bodyRevision: 3,
      updatedAt: "2026-10-19T12:00:03.000Z",
      bodyIntentOutcome: { status: "applied" },
    });
    await act(async () => {
      finishSlowSave1({
        ...mounted(fixture.page),
        content: rev1,
        revision: rev1Token,
        bodyRevision: 1,
        updatedAt: "2026-10-19T12:00:01.000Z",
      });
    });
    await act(async () => vi.advanceTimersByTimeAsync(50));

    act(() => mounted(fixture.editor).onChange(nextTyped));
    await act(async () => vi.advanceTimersByTimeAsync(600));

    const lastCall = mounted(
      fixture.save.mock.calls[fixture.save.mock.calls.length - 1],
    )[0];
    expect(lastCall).toMatchObject({
      content: nextTyped,
      baseRevision: rev2Token,
      authoredBaseRevision: rev2Token,
    });
    expect(lastCall.authoredBaseRevision).not.toBe(rev1Token);
  });

  // oracle-change: takes back #12088, which was never deployed; its assertions return with it
  it("does not loop identical retries when the server answers displaced-preserved with no new edits", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const rev0 = "Alpha paragraph.\nDelta stays untouched.";
    const rev2 = "Alpha paragraph. half\nDelta edited by agent.";
    const full = "Alpha paragraph. halfEnd\nDelta edited by agent.";
    fixture.page = {
      ...mounted(fixture.page),
      content: rev0,
      revision: "body:0:sha256:rev0",
      bodyRevision: 0,
      updatedAt: "2026-10-19T12:00:00.000Z",
    };
    await act(async () => renderEditor());

    fixture.save.mockResolvedValue({
      ...mounted(fixture.page),
      content: rev2,
      revision: "body:2:sha256:rev2",
      bodyRevision: 2,
      updatedAt: "2026-10-19T12:00:02.000Z",
      bodyIntentOutcome: {
        status: "displaced-preserved",
        displacedCheckpointId: "cp-displaced-1",
      },
      browserSaveAttempt: {
        attemptId: "attempt-1",
        result: "displaced-preserved",
        revision: "body:2:sha256:rev2",
        updatedAt: "2026-10-19T12:00:02.000Z",
        displacedCheckpointId: "cp-displaced-1",
      },
    });

    act(() => mounted(fixture.editor).onChange(full));
    await act(async () => vi.advanceTimersByTimeAsync(600));
    expect(fixture.save).toHaveBeenCalledTimes(1);

    // Advance 30 seconds — must NOT keep looping the same displaced save.
    await act(async () => vi.advanceTimersByTimeAsync(30_000));
    expect(fixture.save).toHaveBeenCalledTimes(1);
    expect(fixture.recovery?.state).toMatchObject({
      reason: "conflict",
      localDraft: full,
    });
  });

  it("falls back to keepalive without priorAuthored fields and a fresh attempt ID when the prior copy exceeds 48 KB", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const rev0 = "Alpha paragraph.\nDelta paragraph.";
    const save1Text = "Alpha paragraph.\nDelta paragraph. first";
    const save2Text = "Alpha paragraph.\nDelta paragraph. first second";
    fixture.page = {
      ...mounted(fixture.page),
      content: rev0,
      revision: "body:0:sha256:rev0",
      bodyRevision: 0,
      updatedAt: "2026-10-19T12:00:00.000Z",
    };
    await act(async () => renderEditor());

    // First save merges an agent edit in Alpha, leaving authoredBase held at rev0
    // while recording lastAcceptedAuthoredIntentRef for save1Text.
    const savedRev2 = {
      ...mounted(fixture.page),
      content: "Alpha paragraph. agent\nDelta paragraph. first",
      revision: "body:2:sha256:rev2",
      bodyRevision: 2,
      updatedAt: "2026-10-19T12:00:02.000Z",
      bodyIntentOutcome: { status: "applied" as const },
    };
    fixture.save.mockImplementationOnce(async () => {
      fixture.page = savedRev2;
      return savedRev2;
    });
    act(() => mounted(fixture.editor).onChange(save1Text));
    await act(async () => vi.advanceTimersByTimeAsync(600));
    await act(async () => renderEditor());

    // Queue a second edit (which attaches priorAuthoredCandidateContent), then
    // trigger pagehide while keepalive rejects the larger payload with body-too-large.
    fixture.keepalive
      .mockReturnValueOnce({
        accepted: false,
        bodyBytes: 53_530,
        reason: "body-too-large",
        completion: null,
      })
      .mockReturnValueOnce({
        accepted: true,
        bodyBytes: 42_931,
        completion: Promise.resolve({}),
      });
    act(() => mounted(fixture.editor).onChange(save2Text));
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });

    expect(fixture.keepalive).toHaveBeenCalledTimes(2);
    const firstPayload = fixture.keepalive.mock.calls[0]?.[1] as Record<
      string,
      unknown
    >;
    const secondPayload = fixture.keepalive.mock.calls[1]?.[1] as Record<
      string,
      unknown
    >;
    expect(firstPayload.priorAuthoredCandidateContent).toBe(save1Text);
    expect(firstPayload.priorAuthoredEditGeneration).toBeDefined();
    expect(secondPayload.priorAuthoredCandidateContent).toBeUndefined();
    expect(secondPayload.priorAuthoredEditGeneration).toBeUndefined();
    expect(secondPayload.browserSaveAttemptId).toBeTruthy();
    expect(secondPayload.browserSaveAttemptId).not.toBe(
      firstPayload.browserSaveAttemptId,
    );
  });

  it("fetches the fresh server revision instead of dropping a retyped word after a remote Yjs deletion", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const body6 = "Alpha paragraph.\nDelta paragraph. B6x";
    const body7 = "Alpha paragraph.\nDelta paragraph.";
    const retyped = "Alpha paragraph.\nDelta paragraph. B6x B8x";
    fixture.page = {
      ...mounted(fixture.page),
      content: body6,
      revision: "body:6:sha256:rev6",
      bodyRevision: 6,
      updatedAt: "2026-10-19T12:00:06.000Z",
    };
    await act(async () => renderEditor());

    // Tab A deleted B6x in Yjs and saved body:7, while Tab B hasn't polled body:7 yet.
    act(() => mounted(fixture.editor).onRemoteSnapshotChange?.(body7));
    fixture.callAction.mockImplementation(async (name: string) => {
      if (name === "get-document") {
        return {
          ...mounted(fixture.page),
          content: body7,
          revision: "body:7:sha256:rev7",
          bodyRevision: 7,
          updatedAt: "2026-10-19T12:00:07.000Z",
        };
      }
      return undefined;
    });
    fixture.save.mockResolvedValueOnce({
      ...mounted(fixture.page),
      content: retyped,
      revision: "body:8:sha256:rev8",
      bodyRevision: 8,
      updatedAt: "2026-10-19T12:00:08.000Z",
      bodyIntentOutcome: { status: "applied" },
    });

    act(() => mounted(fixture.editor).onChange(retyped));
    await act(async () => vi.advanceTimersByTimeAsync(600));

    expect(fixture.save).toHaveBeenCalledTimes(1);
    expect(fixture.save.mock.calls[0]?.[0]).toMatchObject({
      content: retyped,
      baseRevision: "body:7:sha256:rev7",
      authoredBaseRevision: "body:7:sha256:rev7",
      authoredBaseContent: body7,
    });
  });

  it("keeps a peer's deletion deleted when this tab edits another paragraph after seeing the deletion", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const body6 = "Alpha paragraph.\nDelta paragraph. B6x";
    const body7 = "Alpha paragraph.\nDelta paragraph.";
    const editedAlpha = "Alpha paragraph. more\nDelta paragraph.";
    fixture.page = {
      ...mounted(fixture.page),
      content: body6,
      revision: "body:6:sha256:rev6",
      bodyRevision: 6,
      updatedAt: "2026-10-19T12:00:06.000Z",
    };
    await act(async () => renderEditor());

    act(() => mounted(fixture.editor).onRemoteSnapshotChange?.(body7));
    fixture.callAction.mockImplementation(async (name: string) => {
      if (name === "get-document") {
        return {
          ...mounted(fixture.page),
          content: body7,
          revision: "body:7:sha256:rev7",
          bodyRevision: 7,
          updatedAt: "2026-10-19T12:00:07.000Z",
        };
      }
      return undefined;
    });
    fixture.save.mockResolvedValueOnce({
      ...mounted(fixture.page),
      content: editedAlpha,
      revision: "body:8:sha256:rev8",
      bodyRevision: 8,
      updatedAt: "2026-10-19T12:00:08.000Z",
      bodyIntentOutcome: { status: "applied" },
    });

    act(() => mounted(fixture.editor).onChange(editedAlpha));
    await act(async () => vi.advanceTimersByTimeAsync(600));

    expect(fixture.save).toHaveBeenCalledTimes(1);
    expect(fixture.save.mock.calls[0]?.[0]).toMatchObject({
      content: editedAlpha,
      baseRevision: "body:7:sha256:rev7",
      authoredBaseRevision: "body:7:sha256:rev7",
    });
    expect(
      (fixture.save.mock.calls[0]?.[0] as { content: string }).content,
    ).not.toContain("B6x");
  });

  it("keeps the journal entry unconfirmed when a 200 answer lacks words this tab typed", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const body6 = "Alpha paragraph.\nDelta paragraph.";
    const typed = "Alpha paragraph.\nDelta paragraph. B6x B8x";
    const missingB6x = "Alpha paragraph.\nDelta paragraph. B8x";
    fixture.page = {
      ...mounted(fixture.page),
      content: body6,
      revision: "body:6:sha256:rev6",
      bodyRevision: 6,
      updatedAt: "2026-10-19T12:00:06.000Z",
    };
    await act(async () => renderEditor());

    fixture.save.mockResolvedValueOnce({
      ...mounted(fixture.page),
      content: missingB6x,
      revision: "body:8:sha256:rev8",
      bodyRevision: 8,
      updatedAt: "2026-10-19T12:00:08.000Z",
      bodyIntentOutcome: { status: "applied" },
    });

    act(() => mounted(fixture.editor).onChange(typed));
    await act(async () => vi.advanceTimersByTimeAsync(600));

    const journalKeys = Object.keys(localStorage).filter((key) =>
      key.startsWith("content-page-draft-journal-v1:"),
    );
    expect(journalKeys.length).toBe(1);
  });
});

it("keeps the Page's own save time when an agent writes its linked file", async () => {
  const page = mounted(fixture.page);
  page.source = { mode: "local-files", kind: "file", path: "notes/page.md" };
  const key = ["action", "get-document", { id: page.id }];
  queryClient.setQueryData(key, page);
  await act(async () => renderEditor());
  await act(async () =>
    mounted(fixture.linkedFileBridge).onPersisted({
      ...page,
      content: "Written by the agent",
      updatedAt: "2026-10-19T13:00:00.000Z",
    }),
  );
  expect(queryClient.getQueryData(key)).toMatchObject({
    content: "Written by the agent",
    updatedAt: page.updatedAt,
  });
});

describe("closing a page this tab never edited", () => {
  function refuseUnsolicitedSaves() {
    fixture.save.mockRejectedValue(
      Object.assign(new Error("Action update-document failed (409)"), {
        status: 409,
      }),
    );
  }

  async function closeSession() {
    let closed: unknown;
    await act(async () => {
      closed = await mounted(fixture.session)
        .flush()
        .then(
          () => "closed",
          (error: unknown) => error,
        );
    });
    return closed;
  }

  it("closes an opened page without writing its title or body", async () => {
    const page = mounted(fixture.page);
    page.revision = documentRevisionToken(1, page.content);
    refuseUnsolicitedSaves();
    await act(async () => renderEditor());
    const closed = await closeSession();
    expect(fixture.save).not.toHaveBeenCalled();
    expect(closed).toBe("closed");
    expect(mounted(fixture.awareness).getLocalState()?.unsavedEdits).toBe(
      false,
    );
  });

  // An agent's write keeps a blank line between blocks. A real editor that
  // adopts it holds the same page one block per line.
  async function adoptBlankLineRewrite() {
    const written = "## Goal\n\nFinish the row.\n\n## Where it stands\n\nOpen.";
    const writerDoc = new Y.Doc();
    const writerMount = document.createElement("div");
    document.body.append(writerMount);
    const writer = new Editor({
      element: writerMount,
      extensions: createVisualEditorExtensions({ ydoc: writerDoc }),
      content: { type: "doc", content: [{ type: "paragraph" }] },
    });
    writer.commands.setContent(nfmToDoc(written));
    const held = docToNfm(writer.getJSON() as PMDoc);
    writer.destroy();
    writerDoc.destroy();
    writerMount.remove();
    expect(held).toContain("Finish the row.");
    expect(held).not.toBe(written);
    fixture.cachedDocument = true;
    const page = mounted(fixture.page);
    page.revision = documentRevisionToken(1, page.content);
    const key = ["action", "get-document", { id: page.id }];
    queryClient.setQueryData(key, page);
    const rewritten = {
      ...page,
      content: written,
      revision: documentRevisionToken(2, written),
      updatedAt: "2026-10-19T12:00:01.000Z",
    };
    // The server keeps the other writer's body rather than this tab's unedited
    // copy of it, as update-document does for a browser save with no edit. It
    // takes a title on its own.
    fixture.save.mockImplementation(async (input) =>
      input.content === undefined
        ? { ...rewritten, title: input.title ?? rewritten.title }
        : {
            preservationRequired: true,
            id: page.id,
            document: rewritten,
            reason: "provenance",
            checkpointId: "kept-writer-body",
          },
    );
    await act(async () => renderEditor());
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await act(async () => {
      queryClient.setQueryData(key, rewritten);
      renderEditor();
    });
    act(() => mounted(mounted(fixture.editor).onRemoteSnapshotChange)(held));
    // The change settles before the tab saves or closes.
    await act(async () => vi.advanceTimersByTimeAsync(2_000));
    return written;
  }

  it("closes a page another writer rewrote with blank lines", async () => {
    await adoptBlankLineRewrite();
    expect(await closeSession()).toBe("closed");
    expect(fixture.save).not.toHaveBeenCalled();
  });

  it("renames a page another writer rewrote with blank lines without sending its body", async () => {
    await adoptBlankLineRewrite();
    pasteTitle("Renamed row");
    // The tab goes away before the title's save is due, so the keepalive copy
    // goes out, and the ordinary save after it when the copy is refused.
    await act(async () => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(fixture.keepalive).toHaveBeenCalledOnce();
    const [action, copy] = mounted(fixture.keepalive.mock.calls[0]);
    expect(action).toBe("update-document");
    expect(copy).toMatchObject({ title: "Renamed row" });
    expect(copy).not.toHaveProperty("content");
    expect(fixture.save).toHaveBeenCalledOnce();
    const saved = mounted(fixture.save.mock.calls[0])[0];
    expect(saved).toMatchObject({ title: "Renamed row" });
    expect(saved).not.toHaveProperty("content");
    expect(copy.browserSaveAttemptId).toBeTypeOf("string");
    for (const request of [copy, saved])
      expect(request).toMatchObject({
        browserSaveAttemptId: copy.browserSaveAttemptId,
        loadedUpdatedAt: "2026-10-19T12:00:01.000Z",
      });
  });

  it("journals a failed rename of a page another writer rewrote on its stored body", async () => {
    const written = await adoptBlankLineRewrite();
    fixture.save.mockRejectedValue(
      new Error("Action update-document failed (500)"),
    );
    pasteTitle("Renamed row");
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(fixture.save).toHaveBeenCalledOnce();
    // Recovery compares the journaled body with the stored one exactly, so
    // the editor's spelling would come back as a body edit nobody made.
    const journal = Object.keys(localStorage)
      .filter((key) => key.startsWith("content-page-draft-journal-v1:"))
      .map((key) => JSON.parse(mounted(localStorage.getItem(key))));
    expect(journal).toHaveLength(1);
    expect(mounted(journal[0]).snapshot).toMatchObject({
      title: "Renamed row",
      content: written,
    });
  });

  it.each([
    ["stored", "Saved body"],
    ["legacy", "Saved body.\n\n\nCost $2.21.\n"],
  ])(
    "closes a real collaborative editor after selecting %s text to comment on",
    async (_kind, storedBody) => {
      fixture.realPrimaryEditor = true;
      fixture.realPrimaryCollab = true;
      const page = mounted(fixture.page);
      page.content = storedBody;
      page.revision = documentRevisionToken(1, storedBody);
      refuseUnsolicitedSaves();
      const peerDoc = new Y.Doc();
      const peerMount = document.createElement("div");
      document.body.append(peerMount);
      const peer = new Editor({
        element: peerMount,
        extensions: createVisualEditorExtensions({ ydoc: peerDoc }),
        content: { type: "doc", content: [{ type: "paragraph" }] },
      });
      peer.commands.setContent(nfmToDoc(storedBody));
      Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(peerDoc), "peer");
      try {
        await act(async () => renderEditor());
        vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
        act(() => {
          const editor = mounted(fixture.fieldEditor);
          editor.commands.focus();
          editor.commands.setTextSelection({ from: 1, to: 6 });
          setCommentHighlights(editor.view, { pending: { from: 1, to: 6 } });
        });
        await act(async () => vi.advanceTimersByTimeAsync(2_000));
        const closed = await closeSession();
        expect(fixture.save).not.toHaveBeenCalled();
        expect(closed).toBe("closed");
      } finally {
        peer.destroy();
        peerDoc.destroy();
        peerMount.remove();
      }
    },
  );

  it("still drains a property write held when the page closes", async () => {
    refuseUnsolicitedSaves();
    await act(async () => renderEditor());
    let finishWrite: () => void = () => {
      throw new Error("The property write has not started.");
    };
    const write = trackDocumentPropertyWrite(
      mounted(fixture.page).id,
      "status",
      () =>
        new Promise<void>((resolve) => {
          finishWrite = resolve;
        }),
    );
    let closed = false;
    const close = mounted(fixture.session)
      .flush()
      .then(() => {
        closed = true;
      });
    await act(async () => realDelay(10));
    expect(closed).toBe(false);
    await act(async () => {
      finishWrite();
      await write;
      await close;
    });
    expect(closed).toBe(true);
    expect(fixture.save).not.toHaveBeenCalled();
  });

  it.each(["title", "body"] as const)(
    "still saves a %s edited just before closing",
    async (field) => {
      acknowledgeCurrentSaves();
      await act(async () => renderEditor());
      if (field === "title") pasteTitle("Renamed before closing");
      else act(() => mounted(fixture.editor).onChange("Edited before closing"));
      await act(async () => {
        await expect(mounted(fixture.session).flush()).resolves.toBeUndefined();
      });
      const firstSave = fixture.save.mock.calls.find((_, index) => index === 0);
      if (!firstSave) throw new Error("Expected a page save.");
      expect(firstSave[0]).toMatchObject(
        field === "title"
          ? { title: "Renamed before closing" }
          : { content: "Edited before closing" },
      );
      expect(fixture.page).toMatchObject(
        field === "title"
          ? { title: "Renamed before closing" }
          : { content: "Edited before closing" },
      );
    },
  );

  it("keeps a real edit's refused save visible when the page closes", async () => {
    refuseUnsolicitedSaves();
    await act(async () => renderEditor());
    act(() => mounted(fixture.editor).onChange("Edited before closing"));
    await act(async () => {
      await expect(mounted(fixture.session).flush()).rejects.toThrow(
        "editor.pageSaveBeforeNavigationFailed",
      );
    });
    const firstSave = fixture.save.mock.calls.find((_, index) => index === 0);
    if (!firstSave) throw new Error("Expected a page save.");
    expect(firstSave[0]).toMatchObject({
      content: "Edited before closing",
    });
    expect(mounted(fixture.awareness).getLocalState()?.unsavedEdits).toBe(true);
  });
});

describe("actual additional field freshness", () => {
  async function mountField(fakeDate = false) {
    fixture.realAdditionalEditors = true;
    collectionFields();
    acknowledgeCurrentSaves();
    fixture.fieldSave.mockImplementation(async (input) => {
      fixture.fields = {
        ...fixture.fields!,
        properties: fixture.fields!.properties.map((field) =>
          field.definition.id === input.propertyId
            ? {
                ...field,
                value: input.value,
                blocksField: {
                  ...field.blocksField!,
                  revision: field.blocksField!.revision + 1,
                },
              }
            : field,
        ),
      };
      return fixture.fields;
    });
    await act(async () => renderEditor());
    act(() =>
      container
        .querySelector<HTMLButtonElement>(
          '[role="tab"][data-block-field-id="notes"]',
        )!
        .click(),
    );
    expect(fixture.fieldEditor!.getText()).toBe("Additional body");
    vi.useFakeTimers({
      toFake: fakeDate
        ? ["Date", "setTimeout", "clearTimeout"]
        : ["setTimeout", "clearTimeout"],
    });
  }
  function fieldInput(text: string) {
    act(() => {
      const editor = fixture.fieldEditor!;
      editor.view.dom.dispatchEvent(
        new InputEvent("beforeinput", {
          bubbles: true,
          inputType: "insertText",
          data: text,
        }),
      );
      editor.commands.setTextSelection(editor.state.doc.content.size - 1);
      editor.view.dispatch(editor.state.tr.insertText(text));
    });
  }
  async function fieldAcks(count: number, timeoutMs = 2_000) {
    const deadline = realPerformance.now() + timeoutMs;
    // Native time lets WebCrypto finish without advancing debounce or request expiry.
    while (publishedAcks().length < count && realPerformance.now() < deadline)
      await act(async () => {
        await realDelay(10);
      });
    expect(publishedAcks()).toHaveLength(count);
    return publishedAcks()[count - 1];
  }
  async function fieldPhase(
    phase: "prepare" | "verify",
    token: string,
    count: number,
  ) {
    await deliver(flushRequest(phase, token, "notes"));
    return fieldAcks(count);
  }
  function fieldState() {
    return peekBlockFieldSaveController(`${fixture.page!.id}:notes`)!;
  }

  it("discovers an empty-primary page's live field editor and captures its real un-emitted input through the server barrier", async () => {
    fixture.page!.content = "";
    await mountField(true);
    fieldInput(" fresh");
    expect(fieldState().pending).toBe("Additional body");
    const store = connectBarrierStore("notes");
    const result = await runConnectedBarrier("notes");
    expect(result).toMatchObject({
      value: {
        status: "flushed",
        snapshot: {
          kind: "property",
          propertyId: "notes",
          content: "Additional body fresh",
        },
        editors: [{ flush: "answered" }],
      },
    });
    expect(fixture.fieldSave).toHaveBeenCalledTimes(1);
    expect(store.requests[0].phase).toBe("prepare");
    expect(store.requests[store.requests.length - 1].phase).toBe("verify");
    expect(store.captures.length).toBeGreaterThan(0);
    expect(
      store.captures.every(
        (snapshot) => snapshot.content === "Additional body fresh",
      ),
    ).toBe(true);
    const acks = publishedAcks();
    expect(acks[acks.length - 1]).toHaveProperty("status", "verified");
    expect(store.values.size).toBe(0);
  });

  async function saveThenLockField() {
    await mountField();
    fieldInput(" saved before suggesting");
    await act(async () => {
      expect(await fixture.fieldController!.flushLatest()).toBe(true);
    });
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(fieldState().isClean).toBe(true);
    expect(fieldState().lastSaved).toBe(
      "Additional body saved before suggesting",
    );
    expect(fixture.fieldSave).toHaveBeenCalledOnce();
    const editor = fixture.fieldEditor;
    fixture.lockAdditionalForSuggestions = true;
    await act(async () => renderEditor());
    expect(fixture.fieldEditor).toBe(editor);
    expect(editor!.isEditable).toBe(false);
    expect(fieldState().isClean).toBe(true);
  }

  it.each(["field navigation helper", "parent session"] as const)(
    "flushes an acknowledged unchanged suggestion-locked field through the %s without writing again",
    async (path) => {
      await saveThenLockField();
      const version = fieldState().version;
      await act(async () => {
        if (path === "field navigation helper")
          await expect(
            flushAllBlockFieldSaveControllersForDocument(fixture.page!.id),
          ).resolves.toBeUndefined();
        else {
          expect(fixture.session).not.toBeNull();
          await expect(fixture.session!.flush()).resolves.toBeUndefined();
        }
      });
      expect(fieldState().version).toBe(version);
      expect(fixture.fieldSave).toHaveBeenCalledOnce();
    },
  );

  it("refuses a different actual serialization in a clean suggestion-locked field", async () => {
    await saveThenLockField();
    fieldInput(" new locked input");
    expect(fixture.fieldEditor!.getText()).toBe(
      "Additional body saved before suggesting new locked input",
    );
    expect(fieldState().isClean).toBe(true);
    await act(async () => {
      await expect(
        flushAllBlockFieldSaveControllersForDocument(fixture.page!.id),
      ).rejects.toThrow("A Blocks field could not be saved before reading it.");
    });
    expect(fieldState().lastSaved).toBe(
      "Additional body saved before suggesting",
    );
    expect(fixture.fieldSave).toHaveBeenCalledOnce();
  });

  it("requires fresh confirmation before flushing a reverted failed field under suggestion lock", async () => {
    await mountField();
    const failure = new Error("Blocks field revision conflict");
    fixture.fieldSave.mockRejectedValue(failure);
    fieldInput(" rejected edit");
    await act(async () => {
      expect(await fixture.fieldController!.flushLatest()).toBe(false);
    });
    expect(fieldState().pending).toBe("Additional body rejected edit");
    expect(fieldState().lastSaved).toBe("Additional body");
    expect(fieldState().lastError).toBe(failure);
    act(() => {
      const editor = fixture.fieldEditor!;
      editor.view.dispatch(
        editor.state.tr.delete(
          "Additional body".length + 1,
          editor.state.doc.content.size - 1,
        ),
      );
    });
    expect(fixture.fieldEditor!.getText()).toBe("Additional body");
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(fieldState().pending).toBe("Additional body");
    expect(fieldState().lastError).toBe(failure);
    fixture.lockAdditionalForSuggestions = true;
    await act(async () => renderEditor());
    expect(fixture.fieldEditor!.isEditable).toBe(false);
    await act(async () => {
      await expect(fixture.session!.flush()).rejects.toThrow(
        "editor.pageSaveBeforeNavigationFailed",
      );
    });
    expect(fieldState().isClean).toBe(false);
    expect(fixture.fieldSave).toHaveBeenCalledOnce();
    // A newer authoritative field read confirms the reverted value.
    fixture.fields = {
      ...fixture.fields!,
      properties: fixture.fields!.properties.map((field) =>
        field.definition.id === "notes"
          ? {
              ...field,
              blocksField: {
                ...field.blocksField!,
                revision: field.blocksField!.revision + 1,
              },
            }
          : field,
      ),
    };
    await act(async () => renderEditor());
    await act(async () => {
      await expect(fixture.session!.flush()).resolves.toBeUndefined();
    });
    expect(fieldState().lastError).toBeNull();
    expect(fieldState().isClean).toBe(true);
    expect(fixture.fieldSave).toHaveBeenCalledOnce();
  });

  it("drains real un-emitted field input before prepare then confirms a stable retry beside a dirty primary", async () => {
    await mountField();
    act(() => fixture.editor!.onChange("Unrelated dirty primary"));
    fieldInput(" new field input");
    expect(fieldState().pending).toBe("Additional body");
    expect(fixture.fieldEditor!.getText()).toBe(
      "Additional body new field input",
    );
    expect(await fieldPhase("prepare", "first", 1)).toHaveProperty(
      "status",
      "changed",
    );
    expect(fixture.fieldSave).toHaveBeenCalledWith(
      expect.objectContaining({
        propertyId: "notes",
        value: "Additional body new field input",
      }),
    );
    expect(fieldState().lastSaved).toBe("Additional body new field input");
    const prepared = await fieldPhase("prepare", "stable", 2);
    expect(prepared).toMatchObject({
      status: "prepared",
      claim: {
        kind: "property",
        propertyId: "notes",
        contentHash:
          "sha256:" +
          createHash("sha256")
            .update("Additional body new field input")
            .digest("hex"),
      },
    });
    expect(await fieldPhase("verify", "stable", 3)).toMatchObject({
      status: "verified",
      stabilityToken: prepared.stabilityToken,
    });
    expect(fixture.awareness!.getLocalState()?.unsavedEdits).toBe(true);
  });

  it("invalidates verify for real field input before its deferred parent callback", async () => {
    await mountField();
    expect(await fieldPhase("prepare", "before-input", 1)).toHaveProperty(
      "status",
      "prepared",
    );
    fieldInput(" later input");
    expect(fieldState().pending).toBe("Additional body");
    expect(fixture.fieldSave).not.toHaveBeenCalled();
    expect(await fieldPhase("verify", "before-input", 2)).toHaveProperty(
      "status",
      "changed",
    );
    expect(fieldState().pending).toBe("Additional body");
  });

  it("invalidates real visual change-back while both ordinary field callbacks are held", async () => {
    await mountField();
    expect(await fieldPhase("prepare", "change-back", 1)).toHaveProperty(
      "status",
      "prepared",
    );
    fieldInput("x");
    act(() => {
      const editor = fixture.fieldEditor!;
      const end = editor.state.doc.content.size - 1;
      editor.view.dispatch(editor.state.tr.delete(end - 1, end));
    });
    expect(fixture.fieldEditor!.getText()).toBe("Additional body");
    expect(fieldState().pending).toBe("Additional body");
    expect(fixture.fieldSave).not.toHaveBeenCalled();
    expect(await fieldPhase("verify", "change-back", 2)).toHaveProperty(
      "status",
      "changed",
    );
  });

  it("prepares and verifies a previously edited settled field without manufacturing another save version", async () => {
    await mountField();
    fieldInput(" edited and settled");
    await act(async () => {
      expect(await fixture.fieldController!.flushLatest()).toBe(true);
    });
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(fieldState().lastSaved).toBe("Additional body edited and settled");
    expect(fixture.fieldSave).toHaveBeenCalledOnce();
    const version = fieldState().version;
    const prepared = await fieldPhase("prepare", "settled", 1);
    expect(prepared).toHaveProperty("status", "prepared");
    expect(await fieldPhase("verify", "settled", 2)).toMatchObject({
      status: "verified",
      stabilityToken: prepared.stabilityToken,
    });
    expect(fieldState().version).toBe(version);
    expect(fixture.fieldSave).toHaveBeenCalledOnce();
  });

  it("keeps a hidden field's same live controller valid through verification", async () => {
    await mountField();
    expect(await fieldPhase("prepare", "hidden", 1)).toHaveProperty(
      "status",
      "prepared",
    );
    const controller = fixture.fieldController;
    const editor = fixture.fieldEditor;
    act(() =>
      container
        .querySelector<HTMLButtonElement>(
          '[role="tab"][data-block-field-id="content"]',
        )!
        .click(),
    );
    expect(
      container.querySelector<HTMLElement>(
        '[role="tabpanel"][data-block-field-id="notes"]',
      )!.hidden,
    ).toBe(true);
    expect(fixture.fieldController).toBe(controller);
    expect(fixture.fieldEditor).toBe(editor);
    expect(await fieldPhase("verify", "hidden", 2)).toHaveProperty(
      "status",
      "verified",
    );
  });

  it.each(["prepare", "verify"] as const)(
    "refuses an unavailable live field controller at %s",
    async (phase) => {
      await mountField();
      if (phase === "verify")
        expect(await fieldPhase("prepare", "missing", 1)).toHaveProperty(
          "status",
          "prepared",
        );
      fixture.fieldProps!.onPersistenceControllerChange!(null);
      const answer = await fieldPhase(
        phase,
        "missing",
        phase === "prepare" ? 1 : 2,
      );
      expect(answer).toMatchObject(
        phase === "prepare"
          ? { status: "error", errorCode: "editor_flush_failed" }
          : { status: "changed" },
      );
      fixture.fieldProps!.onPersistenceControllerChange!(
        fixture.fieldController,
      );
    },
  );

  it("invalidates a prepared interval after an actual field unmount and remount", async () => {
    await mountField();
    expect(await fieldPhase("prepare", "replace", 1)).toHaveProperty(
      "status",
      "prepared",
    );
    const oldEditor = fixture.fieldEditor!;
    const oldController = fixture.fieldController;
    const oldField = fixture.fields!.properties.find(
      (field) => field.definition.id === "notes",
    )!;
    fixture.fields = {
      ...fixture.fields!,
      properties: fixture.fields!.properties.filter(
        (field) => field !== oldField,
      ),
    };
    await act(async () => renderEditor());
    await act(async () => vi.advanceTimersByTimeAsync(2));
    expect(oldEditor.isDestroyed).toBe(true);
    expect(
      peekBlockFieldSaveController(`${fixture.page!.id}:notes`),
    ).toBeUndefined();
    fixture.fields = {
      ...fixture.fields!,
      properties: [...fixture.fields!.properties, oldField],
    };
    await act(async () => renderEditor());
    expect(fixture.fieldEditor).not.toBe(oldEditor);
    expect(fixture.fieldController).not.toBe(oldController);
    expect(await fieldPhase("verify", "replace", 2)).toHaveProperty(
      "status",
      "changed",
    );
  });

  it("invalidates input across a held field save await and then confirms the newer current body", async () => {
    await mountField();
    const persist = fixture.fieldSave.getMockImplementation()!;
    const release: Array<() => Promise<void>> = [];
    fixture.fieldSave.mockImplementation(
      (input) =>
        new Promise((resolve) => {
          release.push(async () => resolve(await persist(input)));
        }),
    );
    fieldInput(" first");
    await deliver(flushRequest("prepare", "held-first", "notes"));
    expect(fixture.fieldSave).toHaveBeenCalledOnce();
    expect(publishedAcks()).toHaveLength(0);
    fieldInput(" second");
    await act(async () => release.shift()!());
    expect(await fieldAcks(1)).toHaveProperty("status", "changed");
    expect(fixture.fieldEditor!.getText()).toBe("Additional body first second");
    await deliver(flushRequest("prepare", "held-second", "notes"));
    expect(fixture.fieldSave).toHaveBeenLastCalledWith(
      expect.objectContaining({ value: "Additional body first second" }),
    );
    expect(publishedAcks()).toHaveLength(1);
    await act(async () => release.shift()!());
    expect(await fieldAcks(2)).toHaveProperty("status", "changed");
    expect(await fieldPhase("prepare", "current", 3)).toHaveProperty(
      "status",
      "prepared",
    );
    expect(await fieldPhase("verify", "current", 4)).toHaveProperty(
      "status",
      "verified",
    );
    expect(fieldState().lastSaved).toBe("Additional body first second");
  });

  it("publishes a typed refusal when actual field persistence keeps failing", async () => {
    await mountField();
    const failure = new Error("field save unavailable");
    fixture.fieldSave.mockRejectedValue(failure);
    fieldInput(" failed input");
    expect(await fieldPhase("prepare", "failed-first", 1)).toHaveProperty(
      "status",
      "changed",
    );
    expect(fieldState().lastError).toBe(failure);
    expect(await fieldPhase("prepare", "failed-retry", 2)).toMatchObject({
      status: "error",
      errorCode: "editor_flush_failed",
    });
    expect(publishedAcks().some((ack) => ack.status === "prepared")).toBe(
      false,
    );
  });

  it("refuses un-emitted field input when the field becomes read-only before prepare", async () => {
    await mountField();
    fieldInput(" before permission changed");
    fixture.fields = { ...fixture.fields!, canEditValues: false };
    await act(async () => renderEditor());
    expect(fixture.fieldEditor!.isEditable).toBe(false);
    expect(fieldState().pending).toBe("Additional body");
    expect(await fieldPhase("prepare", "locked", 1)).toMatchObject({
      status: "error",
      errorCode: "editor_flush_failed",
    });
    expect(fixture.fieldSave).not.toHaveBeenCalled();
  });

  it("waits for a held native field hash and verifies its receipt without advancing editor timers", async () => {
    await mountField(true);
    act(() => fixture.editor!.onChange("Unrelated debounced primary edit"));
    const frozenTime = Date.now();
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const hash = vi
      .spyOn(crypto.subtle, "digest")
      .mockImplementation(async (...args) => {
        await gate;
        return digest(...args);
      });
    await deliver(flushRequest("prepare", "held-hash", "notes"));
    expect(hash).toHaveBeenCalledOnce();
    let settled = false;
    const waiting = fieldAcks(1).then(
      (ack) => {
        settled = true;
        return { ack, error: undefined };
      },
      (error: unknown) => {
        settled = true;
        return { ack: undefined, error };
      },
    );
    await realDelay(50);
    const settledWhileHeld = settled;
    const acksWhileHeld = publishedAcks();
    release();
    const answer = await waiting;
    expect(settledWhileHeld).toBe(false);
    expect(acksWhileHeld).toHaveLength(0);
    expect(answer.error).toBeUndefined();
    expect(answer.ack).toMatchObject({
      status: "prepared",
      claim: {
        kind: "property",
        propertyId: "notes",
        contentHash:
          "sha256:" +
          createHash("sha256").update("Additional body").digest("hex"),
      },
    });
    expect(await fieldPhase("verify", "held-hash", 2)).toMatchObject({
      status: "verified",
      stabilityToken: answer.ack.stabilityToken,
    });
    expect(publishedAcks().map((ack) => ack.status)).toEqual([
      "prepared",
      "verified",
    ]);
    expect(Date.now()).toBe(frozenTime);
    expect(fixture.save).not.toHaveBeenCalled();
    expect(fixture.fieldSave).not.toHaveBeenCalled();
  });

  it("bounds an absent field ACK wait in real time while the fixture clock remains frozen", async () => {
    await mountField(true);
    const frozenTime = Date.now();
    await deliver({
      ...flushRequest("prepare", "already-expired", "notes"),
      expiresAt: frozenTime - 1,
    });
    const started = realPerformance.now();
    await expect(fieldAcks(1, 50)).rejects.toThrow(/length of 1/);
    expect(realPerformance.now() - started).toBeGreaterThanOrEqual(50);
    expect(Date.now()).toBe(frozenTime);
    expect(publishedAcks()).toHaveLength(0);
    expect(fixture.fieldSave).not.toHaveBeenCalled();
  }, 5_000);

  it("cannot acknowledge a field save held past the request deadline", async () => {
    await mountField();
    const persist = fixture.fieldSave.getMockImplementation()!;
    let release!: () => Promise<void>;
    fixture.fieldSave.mockImplementation(
      (input) =>
        new Promise((resolve) => {
          release = async () => resolve(await persist(input));
        }),
    );
    fieldInput(" held input");
    await deliver(flushRequest("prepare", "expired", "notes"));
    expect(fixture.fieldSave).toHaveBeenCalledOnce();
    await act(async () => vi.advanceTimersByTimeAsync(20_000));
    expect(publishedAcks()).toHaveLength(0);
    await act(async () => release());
    expect(publishedAcks()).toHaveLength(0);
    expect(fieldState().lastSaved).toBe("Additional body held input");
  });
});

describe("a link that starts a comment on the whole page", () => {
  const link = "/page/recovery-page?commentPage=1";
  const discussions = () =>
    fixture.commentsSidebars.filter(
      (props) => props.presentation === "history",
    );
  // The page panel's tabs sit in the toolbar, which these tests leave out.
  async function selectTab(name: "info" | "comments") {
    const change = fixture.toolbar?.onUtilityPanelChange;
    if (!change) throw new Error("No page panel tabs.");
    await act(async () => change(name));
  }

  beforeEach(() => {
    fixture.page = { ...fixture.page, canComment: true } as Document;
  });

  it("opens Discussion on the page it addresses and asks for its composer", async () => {
    await act(async () => renderEditor({ host: "page", location: link }));
    expect(discussions().pop()?.focusPageComposer).toBe(true);
  });

  it("drops the request when Discussion closes before the composer takes it", async () => {
    await act(async () => renderEditor({ host: "page", location: link }));
    await selectTab("info");
    await selectTab("comments");
    expect(discussions().pop()?.focusPageComposer).toBe(false);
  });

  it("leaves a row previewed beside that page alone", async () => {
    await act(async () => renderEditor({ host: "preview", location: link }));
    expect(discussions()).toEqual([]);
  });
});

describe("a Suggesting draft typed while another tab saves the Page", () => {
  const page = (...paragraphs: string[]) =>
    canonicalizeNfm(paragraphs.join("\n\n"));
  const opened = page("Opening paragraph.", "Closing paragraph.");
  const typed = page("Opening paragraph. Typed here.", "Closing paragraph.");
  const elsewhere = page(
    "Opening paragraph.",
    "Closing paragraph. Words from another tab.",
  );
  const creates: Array<{ baseRevision: string; changed: string[] }> = [];
  const amends: Array<{ baseRevision: string; changed: string[] }> = [];
  const stored = new Map<string, ResourceSuggestion>();
  const cacheKey = () => ["action", "get-document", { id: fixture.page?.id }];
  let heldRead: Promise<Document | null> | null = null;
  let toastError: ReturnType<typeof vi.spyOn>;

  const savedSuggestion = (
    id: string,
    baseRevision: string,
    operations: SuggestionOperation[],
  ): ResourceSuggestion => ({
    id,
    proposalId: "proposal",
    revision: 1,
    resourceType: "document",
    resourceId: "recovery-page",
    adapterKind: "content.document-markdown",
    adapterVersion: 1,
    threadId: `thread-${id}`,
    authorEmail: "writer@example.test",
    actorKind: "human",
    baseRevision,
    status: "pending",
    summary: "editor.toolbar.suggestEdits",
    ownerEmail: "writer@example.test",
    orgId: "org",
    visibility: "private",
    createdAt: "2026-10-19T12:06:00.000Z",
    updatedAt: "2026-10-19T12:06:00.000Z",
    metadata: null,
    operations,
  });
  const changedText = (operations: MarkdownSuggestionOperation[]) =>
    operations.map(({ after }) => after.changedText);
  const refused = () =>
    Object.assign(
      new Error("The Page changed; refresh before saving this suggestion"),
      { status: 409, errorCode: "suggestion_conflict" },
    );

  beforeEach(() => {
    creates.length = 0;
    amends.length = 0;
    stored.clear();
    heldRead = null;
    toastError = vi.spyOn(toast, "error").mockImplementation(() => "toast");
    fixture.page = {
      ...fixture.page,
      content: opened,
      canComment: true,
      canSuggest: true,
    } as Document;
    fixture.suggestions = {
      data: { suggestions: [] },
      isFetching: false,
      isError: false,
      refetch: async () => ({
        data: { suggestions: [...stored.values()] },
        isError: false,
        error: null,
      }),
    };
    fixture.callAction.mockImplementation(async (name) => {
      if (name !== "get-document") return null;
      const read = heldRead;
      heldRead = null;
      return read ?? fixture.page;
    });
    const otherwise = fixture.mutation.mutateAsync.getMockImplementation();
    fixture.mutation.mutateAsync.mockImplementation(async (input) => {
      if (input?.adapterKind === "content.document-markdown") {
        const suggestions: Array<{
          operations: MarkdownSuggestionOperation[];
        }> = input.suggestions;
        creates.push({
          baseRevision: input.baseRevision,
          changed: suggestions.flatMap(({ operations }) =>
            changedText(operations),
          ),
        });
        if (input.baseRevision !== fixture.page?.revision) throw refused();
        const created = suggestions.map(({ operations }, index) =>
          savedSuggestion(`saved-${index}`, input.baseRevision, operations),
        );
        for (const suggestion of created) stored.set(suggestion.id, suggestion);
        return {
          proposal: { id: "proposal", summary: input.summary },
          suggestions: created,
        };
      }
      const current = stored.get(input?.id);
      if (current && Array.isArray(input.operations)) {
        const operations: MarkdownSuggestionOperation[] = input.operations;
        const baseRevision: string = input.baseRevision ?? current.baseRevision;
        amends.push({ baseRevision, changed: changedText(operations) });
        if (baseRevision !== fixture.page?.revision) throw refused();
        const amended = {
          ...current,
          revision: current.revision + 1,
          baseRevision,
          operations,
        };
        stored.set(amended.id, amended);
        return amended;
      }
      return otherwise?.(input);
    });
  });

  async function startSuggesting() {
    await act(async () => renderEditor({ host: "page" }));
    await act(async () => fixture.toolbar?.onSuggestingChange?.(true));
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  }

  async function advance(ms: number) {
    for (let elapsed = 0; elapsed < ms; elapsed += 100)
      await act(async () => vi.advanceTimersByTimeAsync(100));
  }

  async function anotherTabSaves(
    content: string,
    revision: string,
    updatedAt: string,
    { seen = true } = {},
  ) {
    fixture.page = {
      ...fixture.page,
      content,
      revision,
      updatedAt,
    } as Document;
    if (fixture.cachedDocument)
      queryClient.setQueryData(cacheKey(), fixture.page);
    if (seen) await act(async () => renderEditor({ host: "page" }));
  }

  function holdNextRead() {
    let release!: (page: Document | null) => void;
    heldRead = new Promise((resolve) => {
      release = resolve;
    });
    return async (page: Document | null) => act(async () => release(page));
  }

  async function typeWhileAnotherTabSaves(draft: string, newer: string) {
    act(() => fixture.editor?.onChange(draft));
    await anotherTabSaves(newer, "r2", "2026-10-19T12:05:00.000Z");
    await advance(6_000);
  }

  it("moves the typing onto the newer Page and saves it there, with no alert", async () => {
    await startSuggesting();
    await typeWhileAnotherTabSaves(typed, elsewhere);
    expect(creates).toEqual([
      { baseRevision: "r1", changed: [" Typed here."] },
      { baseRevision: "r2", changed: [" Typed here."] },
    ]);
    expect(toastError).not.toHaveBeenCalled();
    expect(fixture.editor?.content).toBe(
      page(
        "Opening paragraph. Typed here.",
        "Closing paragraph. Words from another tab.",
      ),
    );
  });

  it("moves words added to a saved suggestion onto the newer Page and amends it there", async () => {
    await startSuggesting();
    act(() => fixture.editor?.onChange(typed));
    await advance(1_500);
    expect(creates).toEqual([
      { baseRevision: "r1", changed: [" Typed here."] },
    ]);
    await typeWhileAnotherTabSaves(
      page("Opening paragraph. Typed here. And more.", "Closing paragraph."),
      elsewhere,
    );
    expect(creates).toHaveLength(1);
    expect(amends).toEqual([
      { baseRevision: "r1", changed: [" Typed here. And more."] },
      { baseRevision: "r2", changed: [" Typed here. And more."] },
    ]);
    expect(toastError).not.toHaveBeenCalled();
    expect(fixture.editor?.content).toBe(
      page(
        "Opening paragraph. Typed here. And more.",
        "Closing paragraph. Words from another tab.",
      ),
    );
  });

  it("keeps the alert when the other tab changed the paragraph being typed in", async () => {
    await startSuggesting();
    await typeWhileAnotherTabSaves(
      typed,
      page("Opening paragraph, changed elsewhere.", "Closing paragraph."),
    );
    expect(creates).toEqual([
      { baseRevision: "r1", changed: [" Typed here."] },
    ]);
    expect(toastError).toHaveBeenCalledOnce();
    expect(toastError).toHaveBeenCalledWith(
      "editor.suggestionCreateFailed",
      expect.anything(),
    );
    expect(fixture.editor?.content).toBe(typed);
  });

  it("saves again when the Page gets a new revision with the same text while the refused save is being checked", async () => {
    await startSuggesting();
    act(() => fixture.editor?.onChange(typed));
    await anotherTabSaves(opened, "r2", "2026-10-19T12:05:00.000Z", {
      seen: false,
    });
    const release = holdNextRead();
    await advance(1_100);
    expect(creates).toEqual([
      { baseRevision: "r1", changed: [" Typed here."] },
    ]);
    await act(async () => renderEditor({ host: "page" }));
    await release(fixture.page);
    await advance(3_000);
    expect(creates).toEqual([
      { baseRevision: "r1", changed: [" Typed here."] },
      { baseRevision: "r2", changed: [" Typed here."] },
    ]);
    expect(toastError).not.toHaveBeenCalled();
    expect(fixture.editor?.content).toBe(typed);
  });

  it("keeps the alert when the editor closes while the refused typing waits to move", async () => {
    await startSuggesting();
    act(() => fixture.editor?.onChange(typed));
    await anotherTabSaves(elsewhere, "r2", "2026-10-19T12:05:00.000Z");
    await advance(1_300);
    expect(creates).toEqual([
      { baseRevision: "r1", changed: [" Typed here."] },
    ]);
    expect(toastError).not.toHaveBeenCalled();
    await act(async () => root.render(null));
    expect(toastError).toHaveBeenCalledOnce();
    expect(toastError).toHaveBeenCalledWith(
      "editor.suggestionCreateFailed",
      expect.anything(),
    );
  });

  it("keeps an alert when the editor closes while words added to a saved suggestion wait to move", async () => {
    await startSuggesting();
    act(() => fixture.editor?.onChange(typed));
    await advance(1_500);
    expect(creates).toHaveLength(1);
    act(() =>
      fixture.editor?.onChange(
        page("Opening paragraph. Typed here. And more.", "Closing paragraph."),
      ),
    );
    await anotherTabSaves(elsewhere, "r2", "2026-10-19T12:05:00.000Z");
    await advance(1_300);
    expect(amends).toEqual([
      { baseRevision: "r1", changed: [" Typed here. And more."] },
    ]);
    expect(toastError).not.toHaveBeenCalled();
    await act(async () => root.render(null));
    expect(toastError).toHaveBeenCalledOnce();
    expect(toastError).toHaveBeenCalledWith("editor.suggestionAmendmentFailed");
  });

  it("keeps the alert when the editor closes while the refused save is being checked", async () => {
    await startSuggesting();
    act(() => fixture.editor?.onChange(typed));
    await anotherTabSaves(elsewhere, "r2", "2026-10-19T12:05:00.000Z");
    const release = holdNextRead();
    await advance(1_100);
    expect(toastError).not.toHaveBeenCalled();
    await act(async () => root.render(null));
    await release(fixture.page);
    expect(toastError).toHaveBeenCalledOnce();
    expect(toastError).toHaveBeenCalledWith(
      "editor.suggestionCreateFailed",
      expect.anything(),
    );
  });

  it("alerts again when the editor closes while a retried save waits to move", async () => {
    await startSuggesting();
    const answer = fixture.mutation.mutateAsync.getMockImplementation();
    let serverDown = true;
    fixture.mutation.mutateAsync.mockImplementation(async (input) => {
      if (serverDown && input?.adapterKind === "content.document-markdown") {
        serverDown = false;
        throw Object.assign(new Error("The server is down"), { status: 500 });
      }
      return answer?.(input);
    });
    act(() => fixture.editor?.onChange(typed));
    await advance(1_100);
    expect(toastError).toHaveBeenCalledOnce();
    expect(toastError).toHaveBeenCalledWith(
      "editor.suggestionCreateFailed",
      expect.anything(),
    );
    act(() =>
      fixture.editor?.onChange(
        page("Opening paragraph. Typed here. And more.", "Closing paragraph."),
      ),
    );
    await anotherTabSaves(elsewhere, "r2", "2026-10-19T12:05:00.000Z");
    for (let waited = 0; creates.length === 0 && waited < 3_000; waited += 100)
      await advance(100);
    expect(creates).toEqual([
      { baseRevision: "r1", changed: [" Typed here."] },
    ]);
    expect(toastError).toHaveBeenCalledOnce();
    expect(fixture.editor?.content).toBe(
      page("Opening paragraph. Typed here. And more.", "Closing paragraph."),
    );
    await act(async () => root.render(null));
    expect(toastError).toHaveBeenCalledTimes(2);
    expect(toastError).toHaveBeenLastCalledWith(
      "editor.suggestionCreateFailed",
      expect.anything(),
    );
  });

  it("moves onto the newest Page when the check reads one older than sync already delivered", async () => {
    fixture.cachedDocument = true;
    queryClient.setQueryData(cacheKey(), fixture.page);
    const savedAgain = page(
      "Opening paragraph.",
      "Closing paragraph. Words from another tab. And more.",
    );
    await startSuggesting();
    act(() => fixture.editor?.onChange(typed));
    await anotherTabSaves(elsewhere, "r2", "2026-10-19T12:05:00.000Z", {
      seen: false,
    });
    const release = holdNextRead();
    await advance(1_100);
    const stale = fixture.page;
    await anotherTabSaves(savedAgain, "r3", "2026-10-19T12:06:00.000Z", {
      seen: false,
    });
    await release(stale);
    expect(queryClient.getQueryData<Document>(cacheKey())?.revision).toBe("r3");
    await act(async () => renderEditor({ host: "page" }));
    await advance(6_000);
    expect(creates).toEqual([
      { baseRevision: "r1", changed: [" Typed here."] },
      { baseRevision: "r3", changed: [" Typed here."] },
    ]);
    expect(toastError).not.toHaveBeenCalled();
    expect(fixture.editor?.content).toBe(
      page(
        "Opening paragraph. Typed here.",
        "Closing paragraph. Words from another tab. And more.",
      ),
    );
  });

  it("moves onto the newest Page another cached copy holds when the check reads an older one", async () => {
    fixture.cachedDocument = true;
    queryClient.setQueryData(cacheKey(), fixture.page);
    const savedAgain = page(
      "Opening paragraph.",
      "Closing paragraph. Words from another tab. And more.",
    );
    await startSuggesting();
    act(() => fixture.editor?.onChange(typed));
    await anotherTabSaves(elsewhere, "r2", "2026-10-19T12:05:00.000Z");
    const release = holdNextRead();
    await advance(1_100);
    const stale = fixture.page;
    fixture.page = {
      ...fixture.page,
      content: savedAgain,
      revision: "r3",
      updatedAt: "2026-10-19T12:06:00.000Z",
    } as Document;
    queryClient.setQueryData(
      ["action", "get-document", { id: fixture.page.id, databaseId: "db" }],
      fixture.page,
    );
    await release(stale);
    await advance(6_000);
    expect(creates).toEqual([
      { baseRevision: "r1", changed: [" Typed here."] },
      { baseRevision: "r3", changed: [" Typed here."] },
    ]);
    expect(toastError).not.toHaveBeenCalled();
    expect(fixture.editor?.content).toBe(
      page(
        "Opening paragraph. Typed here.",
        "Closing paragraph. Words from another tab. And more.",
      ),
    );
  });

  async function saveTypedSuggestion() {
    await startSuggesting();
    act(() => fixture.editor?.onChange(typed));
    await advance(1_500);
    const saved = mounted(stored.get("saved-0"));
    fixture.suggestions = {
      ...mounted(fixture.suggestions),
      data: { suggestions: [saved] },
    };
    await act(async () => renderEditor({ host: "page", wide: true }));
    await act(async () => fixture.toolbar?.onUtilityPanelChange?.("comments"));
    await advance(100);
    return saved;
  }

  const discussion = (since = 0) =>
    fixture.commentsSidebars
      .slice(since)
      .filter((props) => props.presentation === "history")
      .pop();

  function holdDecisions(
    decision: "accepted" | "rejected",
    answer: (input: { id: string }) => Promise<unknown>,
  ) {
    const sent: string[] = [];
    let release: () => void = () => {
      throw new Error("No decision was sent.");
    };
    const otherwise = mounted(
      fixture.mutation.mutateAsync.getMockImplementation(),
    );
    fixture.mutation.mutateAsync.mockImplementation(async (input) => {
      if (input?.decision !== decision) return otherwise(input);
      sent.push(input.id ?? input.proposalId);
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return answer(input);
    });
    return { sent, release: async () => act(async () => release()) };
  }

  it.each(["edit", "proposal"] as const)(
    "opens Discussion on a saved %s whose accept can't be placed instead of treating it as accepted",
    async (kind) => {
      const saved = await saveTypedSuggestion();
      const decisions = holdDecisions("accepted", async () => {
        throw Object.assign(new Error("The edit no longer fits the Page"), {
          status: 409,
          errorCode: "suggestion_stale",
        });
      });
      const { onDecideSuggestion, onDecideSuggestionProposal } =
        mounted(discussion());
      act(() => {
        if (kind === "edit") mounted(onDecideSuggestion)(saved, "accepted");
        else
          void mounted(onDecideSuggestionProposal)("proposal", "accepted", [
            saved,
          ]);
      });
      await advance(500);
      expect(decisions.sent).toHaveLength(1);
      await act(async () => fixture.toolbar?.onUtilityPanelChange?.(null));
      await advance(300);
      const closed = fixture.commentsSidebars.length;
      await decisions.release();
      await advance(500);
      expect(toastError).toHaveBeenCalledWith("editor.toolbar.conflict", {
        description: "editor.suggestionUnplaceable",
      });
      expect(discussion(closed)).toMatchObject({
        activeSuggestionId: "saved-0",
      });
      expect(
        discussion(closed)?.unplaceableSuggestionRevisions?.get("saved-0"),
      ).toBe(saved.revision);
      expect(fixture.editor?.suggesting).toBe(true);
    },
  );

  it("sends one decision for a Reject pressed twice and stays in Suggesting", async () => {
    const saved = await saveTypedSuggestion();
    const decisions = holdDecisions("rejected", async (input) => {
      const suggestion = {
        ...mounted(stored.get(input.id)),
        status: "rejected" as const,
        revision: saved.revision + 1,
      };
      stored.set(input.id, suggestion);
      return { suggestion };
    });
    const { onDecideSuggestion } = mounted(discussion());
    act(() => {
      mounted(onDecideSuggestion)(saved, "rejected");
      mounted(onDecideSuggestion)(saved, "rejected");
    });
    await advance(500);
    expect(decisions.sent).toEqual(["saved-0"]);
    act(() => {
      mounted(onDecideSuggestion)(saved, "rejected");
    });
    await advance(500);
    expect(decisions.sent).toEqual(["saved-0"]);
    await decisions.release();
    await advance(500);
    expect(decisions.sent).toEqual(["saved-0"]);
    expect(fixture.editor?.suggesting).toBe(true);
    expect(toastError).not.toHaveBeenCalled();
  });

  it("shows the server's answer while a Reject that another tab beat to Accept reloads the Page", async () => {
    const saved = await saveTypedSuggestion();
    const decisions = holdDecisions("rejected", async (input) => {
      const suggestion = {
        ...mounted(stored.get(input.id)),
        status: "accepted" as const,
        revision: saved.revision + 1,
      };
      stored.set(input.id, suggestion);
      return { suggestion };
    });
    act(() => {
      mounted(mounted(discussion()).onDecideSuggestion)(saved, "rejected");
    });
    await advance(500);
    expect(decisions.sent).toEqual(["saved-0"]);
    expect(fixture.editor?.contentResetKey).toBe("saved-0:rejected:optimistic");
    const release = holdNextRead();
    await decisions.release();
    await advance(100);
    expect(fixture.editor?.contentResetKey).toBe("saved-0:rejected:canonical");
    await release(mounted(fixture.page));
    await advance(500);
    expect(fixture.editor?.suggesting).toBe(true);
  });

  it("keeps the Suggesting draft out of the Page's own reconcile", async () => {
    await act(async () => renderEditor({ host: "page" }));
    expect(fixture.editor?.contentRevision).toBe(
      mounted(fixture.page).revision,
    );
    expect(fixture.editor?.onBaseAwareReconcile).toBeTypeOf("function");
    expect(fixture.editor?.onRemoteSnapshotChange).toBeTypeOf("function");
    await act(async () => fixture.toolbar?.onSuggestingChange?.(true));
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    act(() => fixture.editor?.onChange(typed));
    await advance(100);
    expect(fixture.editor).toMatchObject({
      suggesting: true,
      content: typed,
      contentRevision: null,
      onBaseAwareReconcile: undefined,
      onRemoteSnapshotChange: undefined,
    });
  });

  it.each([true, false])(
    "keeps the draft's editor and its time while another tab saves the Page (can edit: %s)",
    async (canEdit) => {
      fixture.page = { ...fixture.page, canEdit } as Document;
      await startSuggesting();
      const editor = container.querySelector('[data-visual-body="primary"]');
      expect(editor).not.toBeNull();
      expect(fixture.editor?.contentUpdatedAt).toBe("2026-10-19T12:00:00.000Z");
      act(() => fixture.editor?.onChange(typed));
      await anotherTabSaves(elsewhere, "r2", "2026-10-19T12:05:00.000Z");
      await advance(100);
      expect(fixture.editor).toMatchObject({
        suggesting: true,
        content: typed,
        contentUpdatedAt: "2026-10-19T12:00:00.000Z",
      });
      expect(container.querySelector('[data-visual-body="primary"]')).toBe(
        editor,
      );
    },
  );

  it.each([
    ["the toolbar", "other words"],
    ["the toolbar", "another title"],
    ["a saved suggestion in the text", "other words"],
    ["a saved suggestion in the text", "another title"],
  ] as const)(
    "starts Suggesting from %s only on a Page that holds what was typed (reread with %s)",
    async (entry, reread) => {
      const suggested = page(
        "Opening paragraph.",
        "Closing paragraph. Suggested.",
      );
      fixture.suggestions = {
        ...mounted(fixture.suggestions),
        data: {
          suggestions: [
            savedSuggestion(
              "saved-0",
              "r1",
              markdownSuggestionOperations(opened, suggested),
            ),
          ],
        },
      };
      acknowledgeCurrentSaves();
      await act(async () => renderEditor({ host: "page" }));
      vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
      act(() => fixture.editor?.onChange(typed));
      const release = holdNextRead();
      await act(async () => {
        if (entry === "the toolbar")
          fixture.toolbar?.onSuggestingChange?.(true);
        else fixture.editor?.onActivateSuggestion?.("saved-0");
      });
      await advance(100);
      expect(fixture.save).toHaveBeenCalledOnce();
      expect(fixture.save.mock.calls[0]?.[0]).toMatchObject({ content: typed });
      await release(
        reread === "other words"
          ? { ...mounted(fixture.page), content: elsewhere }
          : { ...mounted(fixture.page), title: "Renamed in another tab" },
      );
      await advance(100);
      expect(toastError).toHaveBeenCalledWith("editor.toolbar.conflict");
      expect(fixture.editor?.suggesting).toBe(false);
    },
  );

  it.each([
    ["an agent's suggestion", { actorKind: "agent" as const }],
    ["another person's suggestion", { authorEmail: "another@example.test" }],
    ["the current user's stale suggestion", { baseRevision: "stale-r0" }],
  ])("does not save the Page when opening %s", async (_, owner) => {
    fixture.suggestions = {
      ...mounted(fixture.suggestions),
      data: {
        suggestions: [
          {
            ...savedSuggestion(
              "saved-0",
              "r1",
              markdownSuggestionOperations(opened, elsewhere),
            ),
            ...owner,
          },
        ],
      },
    };
    fixture.save.mockImplementation(async () => ({
      ...mounted(fixture.page),
      preservationRequired: true,
      reason: "provenance",
    }));
    await act(async () => renderEditor({ host: "page" }));
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    act(() => fixture.editor?.onChange(typed));
    await act(async () => fixture.editor?.onActivateSuggestion?.("saved-0"));
    // Short of the autosave delay, so any save here came from the click.
    await advance(100);
    expect(fixture.save).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
    expect(fixture.editor).toMatchObject({
      activeSuggestionId: "saved-0",
      suggesting: false,
    });
  });

  it("stays out of Suggesting when the words typed before it can't be saved", async () => {
    hashOnTestThread();
    await act(async () => renderEditor({ host: "page" }));
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    act(() => fixture.editor?.onChange(typed));
    fixture.save.mockRejectedValue(
      Object.assign(new Error("Action update-document failed (409)"), {
        status: 409,
      }),
    );
    await act(async () => fixture.toolbar?.onSuggestingChange?.(true));
    while (!toastError.mock.calls.length) await advance(100);
    expect(fixture.save).toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      "editor.suggestionCreateFailed",
      expect.anything(),
    );
    expect(toastError).not.toHaveBeenCalledWith("editor.toolbar.conflict");
    expect(fixture.editor?.suggesting).toBe(false);
  });

  it("opens Discussion on the suggestion a link names", async () => {
    const linked = savedSuggestion("linked", "r1", []);
    fixture.suggestions = {
      ...mounted(fixture.suggestions),
      data: { suggestions: [linked] },
    };
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await act(async () =>
      renderEditor({
        host: "page",
        location: "/page/recovery-page?suggestion=linked",
        wide: true,
      }),
    );
    await advance(100);
    expect(discussion()).toMatchObject({ focusSuggestionId: "linked" });
  });

  function holdNextCreate() {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const answer = mounted(
      fixture.mutation.mutateAsync.getMockImplementation(),
    );
    let held = false;
    fixture.mutation.mutateAsync.mockImplementation(async (input) => {
      if (held || input?.adapterKind !== "content.document-markdown")
        return answer(input);
      held = true;
      const created = answer(input);
      await gate;
      return created;
    });
    return async () => act(async () => release());
  }

  it("holds the draft still while leaving Suggesting saves it", async () => {
    await startSuggesting();
    const release = holdNextCreate();
    act(() => fixture.editor?.onChange(typed));
    await act(async () => fixture.toolbar?.onSuggestingChange?.(false));
    expect(creates).toEqual([
      { baseRevision: "r1", changed: [" Typed here."] },
    ]);
    expect(fixture.editor?.editable).toBe(false);
    await release();
    await advance(500);
    expect(fixture.editor?.suggesting).toBe(false);
    expect(toastError).not.toHaveBeenCalled();
  });

  it("saves words typed during an autosave when Suggesting ends before it answers", async () => {
    await startSuggesting();
    const release = holdNextCreate();
    act(() => fixture.editor?.onChange(typed));
    await advance(1_100);
    expect(creates).toEqual([
      { baseRevision: "r1", changed: [" Typed here."] },
    ]);
    const more = page(
      "Opening paragraph. Typed here. And more.",
      "Closing paragraph.",
    );
    act(() => fixture.editor?.onChange(more));
    await act(async () => fixture.toolbar?.onSuggestingChange?.(false));
    await release();
    await advance(500);
    expect([...creates, ...amends].flatMap(({ changed }) => changed)).toEqual([
      " Typed here.",
      " Typed here. And more.",
    ]);
    expect(fixture.editor?.suggesting).toBe(false);
  });
  it("locks the title, icon and embedded blocks while Suggesting", async () => {
    await act(async () => renderEditor({ host: "page" }));
    expect(fixture.pickIcon).not.toBeNull();
    expect(fixture.blocksCanEdit).toBe(true);
    await act(async () => fixture.toolbar?.onSuggestingChange?.(true));
    fixture.pickIcon = null;
    pasteTitle("Renamed while suggesting");
    act(() => fixture.editor?.onChange(typed));
    expect(container.querySelector("textarea")?.value).toBe("Saved title");
    expect(fixture.pickIcon).toBeNull();
    expect(fixture.blocksCanEdit).toBe(false);
    expect(fixture.save).not.toHaveBeenCalled();
  });

  function recordWithdrawals() {
    const withdrawals: Array<{
      id: string;
      observedBase: string;
      observedRevision: number;
    }> = [];
    const answer = mounted(
      fixture.mutation.mutateAsync.getMockImplementation(),
    );
    fixture.mutation.mutateAsync.mockImplementation(async (input) => {
      if (input?.decision !== "withdrawn") return answer(input);
      withdrawals.push({
        id: input.id,
        observedBase: input.observedBase,
        observedRevision: input.observedRevision,
      });
      const suggestion: ResourceSuggestion = {
        ...mounted(stored.get(input.id)),
        status: "withdrawn",
      };
      stored.set(input.id, suggestion);
      return { suggestion };
    });
    return withdrawals;
  }

  async function reopenSavedSuggestion() {
    await startSuggesting();
    act(() => fixture.editor?.onChange(typed));
    await advance(1_500);
    await act(async () => fixture.toolbar?.onSuggestingChange?.(false));
    await advance(500);
    fixture.suggestions = {
      ...mounted(fixture.suggestions),
      data: { suggestions: [...stored.values()] },
    };
    await act(async () => renderEditor({ host: "page" }));
    await act(async () => fixture.editor?.onActivateSuggestion?.("saved-0"));
    await advance(500);
    expect(fixture.editor?.suggesting).toBe(true);
    expect(fixture.editor?.content).toBe(typed);
  }

  it("leaves an unchanged reopened suggestion another tab accepted without amending it", async () => {
    await reopenSavedSuggestion();
    fixture.suggestions = {
      ...mounted(fixture.suggestions),
      data: {
        suggestions: [
          {
            ...mounted(stored.get("saved-0")),
            status: "accepted",
            revision: 2,
          },
        ],
      },
    };
    await act(async () => renderEditor({ host: "page" }));
    await act(async () => fixture.toolbar?.onSuggestingChange?.(false));
    await advance(500);
    expect(amends).toEqual([]);
    expect(toastError).not.toHaveBeenCalled();
    expect(fixture.editor?.suggesting).toBe(false);
  });

  it("drops the amendment alert once the reopened suggestion is typed back to what was saved", async () => {
    await reopenSavedSuggestion();
    await typeWhileAnotherTabSaves(
      page("Opening paragraph. Typed here. And more.", "Closing paragraph."),
      page("Opening paragraph, changed elsewhere.", "Closing paragraph."),
    );
    const alert = () =>
      container.querySelector("[data-suggestion-amendment-conflict]");
    expect(alert()).not.toBeNull();
    act(() => fixture.editor?.onChange(typed));
    await advance(500);
    expect(alert()).toBeNull();
  });

  it("withdraws a reopened suggestion typed back to the Page when Suggesting ends", async () => {
    await reopenSavedSuggestion();
    const withdrawals = recordWithdrawals();
    act(() => fixture.editor?.onChange(opened));
    await advance(1_500);
    expect(withdrawals).toEqual([]);
    await act(async () => fixture.toolbar?.onSuggestingChange?.(false));
    await advance(500);
    expect(withdrawals).toEqual([
      { id: "saved-0", observedBase: "r1", observedRevision: 1 },
    ]);
    expect(fixture.editor?.suggesting).toBe(false);
    expect(toastError).not.toHaveBeenCalled();
  });

  it("stays in Suggesting when another tab amended the suggestion it would withdraw", async () => {
    await reopenSavedSuggestion();
    const saved = mounted(stored.get("saved-0"));
    const answer = mounted(
      fixture.mutation.mutateAsync.getMockImplementation(),
    );
    const withdrawals = vi.fn();
    fixture.mutation.mutateAsync.mockImplementation(async (input) => {
      if (input?.decision !== "withdrawn") return answer(input);
      withdrawals(input.id);
      stored.set(saved.id, {
        ...saved,
        revision: saved.revision + 1,
        updatedAt: "2026-10-19T12:07:00.000Z",
      });
      throw refused();
    });
    act(() => fixture.editor?.onChange(opened));
    await act(async () => fixture.toolbar?.onSuggestingChange?.(false));
    await advance(500);
    expect(withdrawals).toHaveBeenCalledWith("saved-0");
    expect(fixture.editor?.suggesting).toBe(true);
    expect(
      container.querySelector("[data-suggestion-amendment-conflict]"),
    ).not.toBeNull();
  });

  it("withdraws a reopened suggestion typed back to the Page after this tab saw it rejected", async () => {
    await reopenSavedSuggestion();
    const withdrawals = recordWithdrawals();
    const saved = mounted(stored.get("saved-0"));
    fixture.suggestions = {
      ...mounted(fixture.suggestions),
      data: {
        suggestions: [
          {
            ...saved,
            status: "rejected",
            revision: saved.revision + 1,
            updatedAt: "2026-10-19T12:07:00.000Z",
          },
        ],
      },
    };
    await act(async () => renderEditor({ host: "page" }));
    act(() => fixture.editor?.onChange(opened));
    await act(async () => fixture.toolbar?.onSuggestingChange?.(false));
    await advance(500);
    expect(withdrawals).toEqual([
      { id: "saved-0", observedBase: "r1", observedRevision: 1 },
    ]);
  });

  it("gives an amendment typed back to earlier words a new idempotency key", async () => {
    await reopenSavedSuggestion();
    const more = page(
      "Opening paragraph. Typed here. And more.",
      "Closing paragraph.",
    );
    for (const draft of [more, typed, more]) {
      act(() => fixture.editor?.onChange(draft));
      await advance(1_500);
    }
    const keys = fixture.mutation.mutateAsync.mock.calls
      .map(([input]) => input)
      .filter((input) => input?.id === "saved-0" && input.operations)
      .map((input) => input.idempotencyKey);
    expect(amends.map(({ changed }) => changed)).toEqual([
      [" Typed here. And more."],
      [" Typed here."],
      [" Typed here. And more."],
    ]);
    expect(new Set(keys).size).toBe(3);
  });
});
