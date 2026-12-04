import type {
  BlockReadProps,
  BlockRenderContext,
  BlockSpec,
} from "@agent-native/core/blocks/server";
import { inlineDatabaseBlockConfig } from "@shared/inline-database-block";
import type { InlineDatabaseData } from "@shared/inline-database-block";
import { IconDatabase } from "@tabler/icons-react";
import { lazy, Suspense } from "react";

import { useCollectionSource } from "./use-collection-source";

const InlineDatabaseView = lazy(async () => {
  const module = await import("@/components/editor/database/DatabaseView");
  return { default: module.DatabaseView };
});

type ContentBlockRenderContext = BlockRenderContext & {
  documentId?: string | null;
  canEdit?: boolean;
};

export function InlineDatabaseRead({
  data,
  ctx,
}: BlockReadProps<InlineDatabaseData>) {
  const contentCtx = ctx as ContentBlockRenderContext;
  const canEdit = contentCtx.canEdit ?? true;
  const { unavailable } = useCollectionSource(
    data.databaseId,
    data.databaseDocumentId,
  );

  if (unavailable || !data.databaseId || !data.databaseDocumentId) {
    return <InlineDatabaseUnavailable />;
  }

  const hostDocumentId = contentCtx.documentId ?? data.databaseDocumentId;

  return (
    <Suspense fallback={null}>
      <InlineDatabaseView
        databaseId={data.databaseId}
        databaseDocumentId={data.databaseDocumentId}
        hostDocumentId={hostDocumentId}
        renderMode="inline"
        canEdit={canEdit}
        isActive={false}
      />
    </Suspense>
  );
}

export function InlineDatabaseUnavailable() {
  return (
    <div
      data-plan-interactive
      className="rounded-md border border-dashed border-border bg-muted/20 px-3 py-3 text-sm text-muted-foreground"
    >
      Collection unavailable
    </div>
  );
}

export const inlineDatabaseBlock: BlockSpec<InlineDatabaseData> = {
  ...inlineDatabaseBlockConfig,
  Read: InlineDatabaseRead,
  editSurface: "none",
  icon: IconDatabase,
};
