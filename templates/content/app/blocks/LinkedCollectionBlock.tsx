import type {
  BlockEditProps,
  BlockReadProps,
  BlockRenderContext,
  BlockSpec,
} from "@agent-native/core/blocks/server";
import { useT } from "@agent-native/core/client/i18n";
import { contentRecentHref } from "@shared/content-personal-navigation";
import {
  LINKED_COLLECTION_FULL_SCREEN_PARAM,
  linkedCollectionBlockConfig,
  type LinkedCollectionData,
} from "@shared/linked-collection-block";
import { IconLayoutGrid } from "@tabler/icons-react";
import { lazy, memo, Suspense, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";

import type { LinkedDatabaseViews } from "@/components/editor/database/DatabaseView";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDocument } from "@/hooks/use-documents";
import { useStableCallback } from "@/hooks/use-stable-callback";

import { InlineDatabaseUnavailable } from "./InlineDatabaseBlock";

const LinkedDatabaseView = memo(
  lazy(async () => {
    const module = await import("@/components/editor/database/DatabaseView");
    return { default: module.DatabaseView };
  }),
);

type ContentBlockRenderContext = BlockRenderContext & {
  documentId?: string | null;
  canEdit?: boolean;
};

function LinkedCollectionView({
  data,
  blockId,
  ctx,
  onChange,
}: {
  data: LinkedCollectionData;
  blockId: string;
  ctx: BlockRenderContext;
  onChange?: ((next: LinkedCollectionData) => void) | undefined;
}) {
  const t = useT();
  const contentCtx = ctx as ContentBlockRenderContext;
  const canEdit = contentCtx.canEdit ?? true;
  const [searchParams, setSearchParams] = useSearchParams();
  const fullScreenInAddress =
    searchParams.get(LINKED_COLLECTION_FULL_SCREEN_PARAM) === blockId;
  const [pressedFullScreen, setPressedFullScreen] = useState<boolean | null>(
    null,
  );
  if (pressedFullScreen === fullScreenInAddress) setPressedFullScreen(null);
  const fullScreen = pressedFullScreen ?? fullScreenInAddress;
  const documentQuery = useDocument(data.databaseDocumentId || null);
  const document = documentQuery.data;
  const [fullScreenElement, setFullScreenElement] =
    useState<HTMLDivElement | null>(null);

  const setFullScreen = useStableCallback((open: boolean) => {
    setPressedFullScreen(open);
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (open) next.set(LINKED_COLLECTION_FULL_SCREEN_PARAM, blockId);
        else next.delete(LINKED_COLLECTION_FULL_SCREEN_PARAM);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  });
  const saveViewConfig = useStableCallback(
    (viewConfig: Parameters<NonNullable<typeof onChange>>[0]) =>
      onChange?.(viewConfig),
  );
  const editable = Boolean(onChange);
  const [inlineViews, fullScreenViews] = useMemo(() => {
    const linkedViews = (fullScreenView: boolean): LinkedDatabaseViews => ({
      key: blockId,
      viewConfig: data.views
        ? {
            ...(data.activeViewId ? { activeViewId: data.activeViewId } : {}),
            views: data.views,
          }
        : null,
      onViewConfigChange: editable
        ? (viewConfig) =>
            saveViewConfig({
              ...data,
              activeViewId: viewConfig.activeViewId,
              views: viewConfig.views,
            })
        : undefined,
      onOpenFullScreen: fullScreenView ? undefined : () => setFullScreen(true),
    });
    return [linkedViews(false), linkedViews(true)] as const;
  }, [blockId, data, editable, saveViewConfig, setFullScreen]);

  if (
    !data.databaseId ||
    !data.databaseDocumentId ||
    documentQuery.isError ||
    (document &&
      (!document.database || document.database.id !== data.databaseId))
  ) {
    return <InlineDatabaseUnavailable />;
  }

  const hostDocumentId = contentCtx.documentId ?? data.databaseDocumentId;
  const title = document?.title || t("editor.untitledDatabase");

  return (
    <>
      <Suspense fallback={null}>
        <LinkedDatabaseView
          databaseId={data.databaseId}
          databaseDocumentId={data.databaseDocumentId}
          hostDocumentId={hostDocumentId}
          renderMode="inline"
          canEdit={canEdit}
          isActive={false}
          linkedViews={inlineViews}
        />
      </Suspense>
      <Dialog open={fullScreen} onOpenChange={setFullScreen}>
        {fullScreen ? (
          <DialogContent
            ref={setFullScreenElement}
            closeLabel={t("database.closeFullScreen")}
            className="flex h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-3 overflow-hidden p-4 sm:max-w-none sm:p-6"
          >
            <DialogTitle className="min-w-0 truncate pe-8 text-lg font-semibold">
              <Link
                to={contentRecentHref({
                  documentId: data.databaseDocumentId,
                  databaseId: data.databaseId,
                })}
                className="hover:underline"
              >
                {title}
              </Link>
            </DialogTitle>
            <DialogDescription className="sr-only">{title}</DialogDescription>
            <div className="min-h-0 flex-1 overflow-auto">
              {fullScreenElement ? (
                <Suspense fallback={null}>
                  <LinkedDatabaseView
                    databaseId={data.databaseId}
                    databaseDocumentId={data.databaseDocumentId}
                    hostDocumentId={hostDocumentId}
                    renderMode="inline"
                    canEdit={canEdit}
                    isActive={false}
                    linkedViews={fullScreenViews}
                    layerContainer={fullScreenElement}
                  />
                </Suspense>
              ) : null}
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}

export function LinkedCollectionRead({
  data,
  blockId,
  ctx,
}: BlockReadProps<LinkedCollectionData>) {
  return <LinkedCollectionView data={data} blockId={blockId} ctx={ctx} />;
}

export function LinkedCollectionEdit({
  data,
  blockId,
  ctx,
  onChange,
  editable,
}: BlockEditProps<LinkedCollectionData>) {
  return (
    <LinkedCollectionView
      data={data}
      blockId={blockId}
      ctx={ctx}
      onChange={editable ? onChange : undefined}
    />
  );
}

export const linkedCollectionBlock: BlockSpec<LinkedCollectionData> = {
  ...linkedCollectionBlockConfig,
  Read: LinkedCollectionRead,
  Edit: LinkedCollectionEdit,
  editSurface: "inline",
  icon: IconLayoutGrid,
};
