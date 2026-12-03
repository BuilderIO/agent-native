import { useT } from "@agent-native/core/client/i18n";
import { SESSION_REPLAY_BLOCK_PROPS } from "@agent-native/core/client/session-replay-privacy";
import { BlockRegistryProvider } from "@agent-native/toolkit/app/blocks";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { parseContentSourceFile } from "@shared/content-source";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import {
  createContentBlockRenderContext,
  workingCopyBlockRegistry,
} from "@/blocks/contentBlockRegistry";
import {
  DOCUMENT_EDITOR_COLUMN_CONTAINER_CLASS_NAME,
  DOCUMENT_EDITOR_PAGE_TITLE_SIZE_CLASS_NAME,
  DOCUMENT_EDITOR_TITLE_CLASS_NAME,
  documentEditorBodyClassName,
  documentEditorTitleRegionClassName,
} from "@/components/editor/document-editor-layout";
import { DocumentEditorSkeleton } from "@/components/editor/DocumentEditorSkeleton";
import type { EditorDraftSaveResult } from "@/components/editor/editor-draft-save";
import { VisualEditor } from "@/components/editor/VisualEditor";
import { useSidebarTrigger } from "@/components/layout/sidebar-trigger";
import { QueryErrorState } from "@/components/QueryErrorState";
import { useWorkingCopyReturnPath } from "@/components/sidebar/WorkingCopySidebar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  WorkingCopyPagesContext,
  acknowledgeVanishedWorkingCopy,
  firstWorkingCopyPagePath,
  openWorkingCopyPage,
  readWorkingCopyPage,
  reloadWorkingCopyFiles,
  useWorkingCopies,
  useWorkingCopyFiles,
  workingCopyTree,
  writeWorkingCopyPage,
  type WorkingCopyPage as WorkingCopyFilePage,
  type WorkingCopyWriteResult,
} from "@/lib/working-copies";

const SAVE_DELAY_MS = 300;
const SAVE_RETRY_MS = 2_000;

function holdsDraft(pending: { current: string | null }) {
  return pending.current !== null;
}

function PageHeader({ title }: { title?: string | undefined }) {
  const sidebarTrigger = useSidebarTrigger();
  return (
    <div className="flex h-12 shrink-0 items-center gap-3 border-b border-border px-4">
      {sidebarTrigger}
      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {title}
      </span>
    </div>
  );
}

function WorkingCopyPageEditor({
  folderId,
  page,
  pages,
  missing,
}: {
  folderId: string;
  page: WorkingCopyFilePage;
  pages: readonly WorkingCopyFilePage[];
  missing: boolean;
}) {
  const t = useT();
  const [editor, setEditor] = useState(() => ({
    generation: 0,
    content: parseContentSourceFile(page.path, page.source).content,
  }));
  const [conflict, setConflict] = useState(false);
  const [draftPending, setDraftPending] = useState(false);
  const [readingDisk, setReadingDisk] = useState(false);
  const baseRef = useRef({ source: page.source, revision: page.revision });
  const pendingRef = useRef<string | null>(null);
  const latestRef = useRef(editor.content);
  const writingRef = useRef(false);
  const conflictRef = useRef(false);
  const missingRef = useRef(missing);
  missingRef.current = missing;
  const failingRef = useRef(false);
  const mountedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const saveRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const blockContext = useMemo(
    () => createContentBlockRenderContext({ canEdit: true, workingCopy: true }),
    [],
  );
  const references = useMemo(() => ({ folderId, pages }), [folderId, pages]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const adopt = useCallback((next: WorkingCopyFilePage) => {
    baseRef.current = { source: next.source, revision: next.revision };
    const content = parseContentSourceFile(next.path, next.source).content;
    latestRef.current = content;
    setEditor((current) => ({ generation: current.generation + 1, content }));
  }, []);

  useEffect(() => {
    if (page.source === baseRef.current.source) return;
    if (pendingRef.current !== null || writingRef.current) return;
    if (conflictRef.current) return;
    adopt(page);
  }, [adopt, page]);

  const scheduleSave = useCallback((delay: number) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void saveRef.current(), delay);
  }, []);

  const save = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    queueRef.current = queueRef.current.then(async () => {
      const markdown = pendingRef.current;
      if (markdown === null || conflictRef.current || missingRef.current) {
        return;
      }
      pendingRef.current = null;
      writingRef.current = true;
      let result: WorkingCopyWriteResult;
      try {
        result = await writeWorkingCopyPage({
          folderId,
          path: page.path,
          baseSource: baseRef.current.source,
          baseRevision: baseRef.current.revision,
          markdown,
        });
      } catch (error) {
        result = {
          ok: false,
          conflict: false,
          error: error instanceof Error ? error.message : String(error),
        };
      } finally {
        writingRef.current = false;
      }
      if (result.ok) {
        baseRef.current = { source: result.source, revision: result.revision };
        failingRef.current = false;
        if (!holdsDraft(pendingRef) && mountedRef.current) {
          setDraftPending(false);
        }
        return;
      }
      pendingRef.current ??= markdown;
      if (result.conflict) {
        conflictRef.current = true;
        if (mountedRef.current) setConflict(true);
        return;
      }
      if (!failingRef.current && mountedRef.current) {
        toast.error(t("editor.couldNotSaveLocalFile"), {
          description: result.error,
        });
      }
      failingRef.current = true;
      scheduleSave(SAVE_RETRY_MS);
    });
    return queueRef.current;
  }, [folderId, page.path, scheduleSave, t]);
  saveRef.current = save;

  useEffect(() => () => void save(), [save]);

  const onChange = useCallback(
    (markdown: string) => {
      latestRef.current = markdown;
      pendingRef.current = markdown;
      setDraftPending(true);
      if (conflictRef.current || missingRef.current) return;
      scheduleSave(SAVE_DELAY_MS);
    },
    [scheduleSave],
  );

  const onSaveContent = useCallback(
    (markdown: string): EditorDraftSaveResult => {
      onChange(markdown);
      return "scheduled";
    },
    [onChange],
  );

  const copyDraft = () => {
    void writeClipboardText(pendingRef.current ?? latestRef.current).then(
      (copied) => {
        if (copied) toast.success(t("editor.unsavedTextCopied"));
        else toast.error(t("editor.toolbar.clipboardAccessUnavailable"));
      },
    );
  };

  const adoptDiskVersion = async () => {
    setReadingDisk(true);
    const read = await readWorkingCopyPage(folderId, page.path);
    if (!mountedRef.current) return;
    setReadingDisk(false);
    if (read.status === "unavailable") {
      toast.error(t("editor.couldNotReadLocalSourceFile"));
      return;
    }
    if (read.status !== "ready") return;
    pendingRef.current = null;
    conflictRef.current = false;
    setConflict(false);
    setDraftPending(false);
    adopt(read.page);
  };

  return (
    <>
      {missing ? (
        <div
          className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-4 py-2 text-sm"
          role="alert"
          data-local-source-missing
        >
          <span className="me-auto">{t("editor.localFileMissing")}</span>
          {draftPending ? (
            <Button type="button" size="sm" variant="ghost" onClick={copyDraft}>
              {t("editor.copyUnsavedText")}
            </Button>
          ) : null}
        </div>
      ) : conflict ? (
        <div
          className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-4 py-2 text-sm"
          role="alert"
          data-local-source-conflict
        >
          <span className="me-auto">
            {t("editor.localFileChangedWithUnsavedEdits")}
          </span>
          <Button type="button" size="sm" variant="ghost" onClick={copyDraft}>
            {t("editor.copyUnsavedText")}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={readingDisk}
            onClick={() => void adoptDiskVersion()}
          >
            {t("editor.useDiskVersion")}
          </Button>
        </div>
      ) : null}
      <div className="isolate flex min-h-0 min-w-0 flex-1 flex-col overflow-auto">
        <div
          className={cn(
            "w-full min-w-0",
            DOCUMENT_EDITOR_COLUMN_CONTAINER_CLASS_NAME,
          )}
        >
          <div className={documentEditorTitleRegionClassName(false)}>
            <h1
              className={cn(
                DOCUMENT_EDITOR_TITLE_CLASS_NAME,
                DOCUMENT_EDITOR_PAGE_TITLE_SIZE_CLASS_NAME,
              )}
            >
              {page.title}
            </h1>
          </div>
          <div
            className={documentEditorBodyClassName("page")}
            inert={missing || readingDisk}
          >
            <WorkingCopyPagesContext.Provider value={references}>
              <BlockRegistryProvider
                registry={workingCopyBlockRegistry}
                ctx={blockContext}
              >
                <VisualEditor
                  key={editor.generation}
                  editorMountMode="editing"
                  content={editor.content}
                  onChange={onChange}
                  onSaveContent={onSaveContent}
                  localFileMode
                  localFilePath={page.path}
                  mediaUploadsBlockedMessage={t(
                    "localFiles.workingCopyMediaUnavailable",
                  )}
                  showCommentIndicators={false}
                />
              </BlockRegistryProvider>
            </WorkingCopyPagesContext.Provider>
          </div>
        </div>
      </div>
    </>
  );
}

export function WorkingCopyPage() {
  const t = useT();
  const navigate = useNavigate();
  const {
    loaded,
    folders,
    selectedId,
    activePath,
    mainFolderId,
    vanishedId,
    returnFolderId,
  } = useWorkingCopies();
  const folder = folders.find(
    (candidate) =>
      candidate.id === selectedId && candidate.kind === "temporary",
  );
  const returnPath = useWorkingCopyReturnPath(returnFolderId ?? mainFolderId);
  const files = useWorkingCopyFiles(folder ? selectedId : null);

  const leavingRef = useRef(false);
  useEffect(() => {
    if (!vanishedId) return;
    leavingRef.current = true;
    toast(t("localFiles.workingCopyUnavailable"), {
      id: `working-copy-unavailable:${vanishedId}`,
    });
    acknowledgeVanishedWorkingCopy();
    void navigate(returnPath, { replace: true });
  }, [navigate, returnPath, t, vanishedId]);

  const unselected = loaded && !selectedId && !vanishedId;
  useEffect(() => {
    if (unselected && !leavingRef.current) {
      void navigate("/home", { replace: true });
    }
  }, [navigate, unselected]);

  const pages = files?.status === "ready" ? files.pages : null;
  const firstPath = useMemo(
    () => (pages ? firstWorkingCopyPagePath(workingCopyTree(pages)) : null),
    [pages],
  );
  useEffect(() => {
    if (!selectedId || activePath || !firstPath) return;
    openWorkingCopyPage(selectedId, firstPath);
  }, [activePath, firstPath, selectedId]);

  const page = pages?.find((candidate) => candidate.path === activePath);
  const lastPageRef = useRef<{
    key: string;
    page: WorkingCopyFilePage;
  } | null>(null);
  const pageKey = `${selectedId}:${activePath}`;
  if (page) lastPageRef.current = { key: pageKey, page };
  const shownPage =
    page ??
    (pages && lastPageRef.current?.key === pageKey
      ? lastPageRef.current.page
      : undefined);

  if (!selectedId) return null;
  if (
    !folder ||
    !files ||
    files.status === "loading" ||
    (!activePath && firstPath)
  ) {
    return <DocumentEditorSkeleton iconRow="none" />;
  }
  if (files.status === "error") {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col bg-background"
        {...SESSION_REPLAY_BLOCK_PROPS}
      >
        <PageHeader title={folder.name} />
        <QueryErrorState onRetry={() => reloadWorkingCopyFiles(selectedId)} />
      </div>
    );
  }
  return (
    <div
      className="flex min-h-0 flex-1 flex-col bg-background"
      data-working-copy-page
      {...SESSION_REPLAY_BLOCK_PROPS}
    >
      <PageHeader title={shownPage?.title ?? folder.name} />
      {shownPage ? (
        <WorkingCopyPageEditor
          key={pageKey}
          folderId={selectedId}
          page={shownPage}
          pages={files.pages}
          missing={!page}
        />
      ) : activePath ? (
        <div
          className="border-b bg-muted/40 px-4 py-2 text-sm"
          role="alert"
          data-local-source-missing
        >
          {t("editor.localFileMissing")}
        </div>
      ) : null}
    </div>
  );
}
