import { useT } from "@agent-native/core/client/i18n";
import { BlockRegistryProvider } from "@agent-native/toolkit/app/blocks";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { parseContentSourceFile } from "@shared/content-source";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import {
  contentBlockRegistry,
  createContentBlockRenderContext,
} from "@/blocks/contentBlockRegistry";
import {
  DOCUMENT_EDITOR_COLUMN_CONTAINER_CLASS_NAME,
  DOCUMENT_EDITOR_PAGE_TITLE_SIZE_CLASS_NAME,
  DOCUMENT_EDITOR_TITLE_CLASS_NAME,
  documentEditorBodyClassName,
  documentEditorTitleRegionClassName,
} from "@/components/editor/document-editor-layout";
import { DocumentEditorSkeleton } from "@/components/editor/DocumentEditorSkeleton";
import { VisualEditor } from "@/components/editor/VisualEditor";
import { useSidebarTrigger } from "@/components/layout/sidebar-trigger";
import { QueryErrorState } from "@/components/QueryErrorState";
import { Button } from "@/components/ui/button";
import { useContentSpaces } from "@/hooks/use-content-spaces";
import type { DesktopContentFilesFolder } from "@/lib/desktop-content-files";
import { liveLocalFolderDatabaseId } from "@/lib/local-folder-live-sync";
import { cn } from "@/lib/utils";
import {
  firstWorkingCopyPagePath,
  reloadWorkingCopyFiles,
  selectWorkingCopy,
  useWorkingCopies,
  useWorkingCopyFiles,
  workingCopyPath,
  workingCopyTree,
  writeWorkingCopyPage,
  type WorkingCopyPage as WorkingCopyFilePage,
} from "@/lib/working-copies";

const SAVE_DELAY_MS = 300;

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
}: {
  folderId: string;
  page: WorkingCopyFilePage;
}) {
  const t = useT();
  const [editor, setEditor] = useState(() => ({
    generation: 0,
    content: parseContentSourceFile(page.path, page.source).content,
  }));
  const [conflict, setConflict] = useState(false);
  const baseRef = useRef({ source: page.source, revision: page.revision });
  const pendingRef = useRef<string | null>(null);
  const writingRef = useRef(false);
  const conflictRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const blockContext = useMemo(
    () => createContentBlockRenderContext({ canEdit: true }),
    [],
  );

  const adopt = useCallback((next: WorkingCopyFilePage) => {
    baseRef.current = { source: next.source, revision: next.revision };
    setEditor((current) => ({
      generation: current.generation + 1,
      content: parseContentSourceFile(next.path, next.source).content,
    }));
  }, []);

  useEffect(() => {
    if (page.source === baseRef.current.source) return;
    if (pendingRef.current !== null || writingRef.current) return;
    adopt(page);
  }, [adopt, page]);

  const save = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    queueRef.current = queueRef.current.then(async () => {
      const markdown = pendingRef.current;
      if (markdown === null || conflictRef.current) return;
      pendingRef.current = null;
      writingRef.current = true;
      try {
        const result = await writeWorkingCopyPage({
          folderId,
          path: page.path,
          baseSource: baseRef.current.source,
          baseRevision: baseRef.current.revision,
          markdown,
        });
        if (result.ok) {
          baseRef.current = {
            source: result.source,
            revision: result.revision,
          };
          return;
        }
        pendingRef.current ??= markdown;
        if (result.conflict) {
          conflictRef.current = true;
          setConflict(true);
          return;
        }
        toast.error(t("editor.couldNotSaveLocalFile"), {
          description: result.error,
        });
      } finally {
        writingRef.current = false;
      }
    });
    return queueRef.current;
  }, [folderId, page.path, t]);

  useEffect(() => () => void save(), [save]);

  const onChange = useCallback(
    (markdown: string) => {
      pendingRef.current = markdown;
      if (conflictRef.current) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => void save(), SAVE_DELAY_MS);
    },
    [save],
  );

  const adoptDiskVersion = () => {
    pendingRef.current = null;
    conflictRef.current = false;
    setConflict(false);
    adopt(page);
  };

  return (
    <>
      {conflict ? (
        <div
          className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-4 py-2 text-sm"
          role="alert"
          data-local-source-conflict
        >
          <span className="me-auto">
            {t("editor.localFileChangedWithUnsavedEdits")}
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              void writeClipboardText(pendingRef.current ?? "").then(
                (copied) => {
                  if (copied) toast.success(t("editor.unsavedTextCopied"));
                  else
                    toast.error(t("editor.toolbar.clipboardAccessUnavailable"));
                },
              );
            }}
          >
            {t("editor.copyUnsavedText")}
          </Button>
          <Button type="button" size="sm" onClick={adoptDiskVersion}>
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
          <div className={documentEditorBodyClassName("page")}>
            <BlockRegistryProvider
              registry={contentBlockRegistry}
              ctx={blockContext}
            >
              <VisualEditor
                key={editor.generation}
                editorMountMode="editing"
                content={editor.content}
                onChange={onChange}
                localFileMode
                localFilePath={page.path}
                showCommentIndicators={false}
              />
            </BlockRegistryProvider>
          </div>
        </div>
      </div>
    </>
  );
}

function useMainFolderPath(folder: DesktopContentFilesFolder | undefined) {
  const { folders } = useWorkingCopies();
  const spaces = useContentSpaces().data?.spaces;
  const repositoryId = folder?.repository?.localId;
  const main = repositoryId
    ? folders.find(
        (candidate) =>
          candidate.kind !== "temporary" &&
          candidate.repository?.localId === repositoryId,
      )
    : undefined;
  const databaseId = main ? liveLocalFolderDatabaseId(main) : undefined;
  const space = spaces?.find((space) => space.filesDatabaseId === databaseId);
  return space ? `/home?spaceId=${encodeURIComponent(space.id)}` : "/home";
}

export function WorkingCopyPage({
  folderId,
  path,
}: {
  folderId: string;
  path: string | null;
}) {
  const t = useT();
  const navigate = useNavigate();
  const { loaded, folders } = useWorkingCopies();
  const folder = folders.find(
    (candidate) => candidate.id === folderId && candidate.kind === "temporary",
  );
  const mainFolderPath = useMainFolderPath(folder);
  const returnPathRef = useRef(mainFolderPath);
  useEffect(() => {
    if (folder) returnPathRef.current = mainFolderPath;
  }, [folder, mainFolderPath]);
  const files = useWorkingCopyFiles(folder ? folderId : null);
  const gone = loaded && !folder;

  const present = Boolean(folder);
  useEffect(() => {
    if (present) selectWorkingCopy(folderId);
  }, [folderId, present]);

  useEffect(() => {
    if (!gone) return;
    toast(t("localFiles.workingCopyUnavailable"), {
      id: `working-copy-unavailable:${folderId}`,
    });
    void navigate(returnPathRef.current, { replace: true });
  }, [folderId, gone, navigate, t]);

  const pages = files?.status === "ready" ? files.pages : null;
  const firstPath = useMemo(
    () => (pages ? firstWorkingCopyPagePath(workingCopyTree(pages)) : null),
    [pages],
  );
  useEffect(() => {
    if (path || !firstPath) return;
    void navigate(workingCopyPath(folderId, firstPath), { replace: true });
  }, [firstPath, folderId, navigate, path]);

  if (gone) return null;
  if (!files || files.status === "loading" || (!path && firstPath)) {
    return <DocumentEditorSkeleton iconRow="none" />;
  }
  if (files.status === "error") {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-background">
        <PageHeader title={folder?.name} />
        <QueryErrorState onRetry={() => reloadWorkingCopyFiles(folderId)} />
      </div>
    );
  }
  const page = files.pages.find((candidate) => candidate.path === path);
  return (
    <div
      className="flex min-h-0 flex-1 flex-col bg-background"
      data-working-copy-page={folderId}
    >
      <PageHeader title={page?.title ?? folder?.name} />
      {page ? (
        <WorkingCopyPageEditor
          key={`${folderId}:${page.path}`}
          folderId={folderId}
          page={page}
        />
      ) : path ? (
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
