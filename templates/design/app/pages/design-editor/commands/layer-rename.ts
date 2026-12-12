import { useActionMutation } from "@agent-native/core/client/hooks";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  buildCodeLayerProjection,
  type CodeLayerNode,
  type CodeLayerTreeNode,
} from "@shared/code-layer";
import {
  sourceContentHash,
  sourceContentPatch,
} from "@shared/source-workspace";
import type { QueryClient } from "@tanstack/react-query";
import type { Dispatch, SetStateAction } from "react";

import type { ClipboardContentMutationPublication } from "@/lib/clipboard-content-lineage";
import { prettyScreenName } from "@/lib/screen-names";
import {
  renameFilenamePreservingExtension,
  resolvedLayerName,
} from "@/pages/design-editor/code-layer-state";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import { TAB_ID } from "@/pages/design-editor/editor-session";
import { setCodeLayerAttributeInHtml } from "@/pages/design-editor/html-layer-positioning";
import { resolveOverviewScreenSourceType } from "@/pages/design-editor/pending-edits";
import { shouldIncludeScreenRenameContentOverride } from "@/pages/design-editor/selection-state";
import type { DesignFile } from "@/pages/design-editor/types";

import { designMetadataQueryKey } from "../design-query-key";
import { mapSourceNodeIds } from "../source-publication";
import type { ApplyFileContentUpdateResult } from "./apply-file-content-update";

export interface LayerRenameArgs {
  activeFile: DesignFile;
  applyFileContentUpdate: (
    fileId: string,
    nextContent: string,
    options?: {
      refreshPreview?: boolean;
      skipPreview?: boolean;
      forcePreviewFullDocument?: boolean;
      persist?: boolean;
      recordHistory?: boolean;
      updatedAt?: string;
      clipboardMutation?: ClipboardContentMutationPublication;
    },
  ) => ApplyFileContentUpdateResult;
  canEditDesign: boolean;
  codeLayerOwnerByNodeId: ReadonlyMap<
    string,
    {
      fileId: string;
      node: CodeLayerNode;
      tree: CodeLayerTreeNode[];
      runtimeOnly: boolean;
    }
  >;
  designSourceType: "inline" | "localhost" | "fusion";
  files: DesignFile[];
  /** Every screen's metadata, so an unloaded screen can still be renamed. */
  screenFiles: readonly Pick<DesignFile, "id" | "filename">[];
  getFreshActiveContent: () => string;
  getScreenContent: (screenId: string) => string;
  id: string | undefined;
  overviewScreens: OverviewScreen[];
  queryClient: QueryClient;
  renameScreenMutation: ReturnType<
    typeof useActionMutation<undefined, undefined, "rename-screen">
  >;
  serverFiles: DesignFile[];
  setSelectedLayerIdsState: Dispatch<SetStateAction<string[]>>;
  t: (key: string, options?: Record<string, unknown>) => string;
}

function findLayerInTree(
  tree: readonly CodeLayerTreeNode[],
  id: string,
): CodeLayerTreeNode | undefined {
  for (const layer of tree) {
    if (layer.id === id) return layer;
    const child = findLayerInTree(layer.children, id);
    if (child) return child;
  }
}

export function runLayerRename(
  {
    activeFile,
    applyFileContentUpdate,
    canEditDesign,
    codeLayerOwnerByNodeId,
    designSourceType,
    files,
    screenFiles,
    getFreshActiveContent,
    getScreenContent,
    id,
    overviewScreens,
    queryClient,
    renameScreenMutation,
    serverFiles,
    setSelectedLayerIdsState,
    t,
  }: LayerRenameArgs,
  layerId: string,
  name: string,
) {
  if (!canEditDesign) return;
  const renamedFile = screenFiles.find((file) => file.id === layerId);
  if (renamedFile) {
    if (name.trim() === prettyScreenName(renamedFile.filename)) return;
    const nextFilename = renameFilenamePreservingExtension(
      renamedFile.filename,
      name,
    );
    if (nextFilename === renamedFile.filename) return;
    const previousFilename = renamedFile.filename;
    const metadataKey = designMetadataQueryKey(id);
    const contentOverrides = serverFiles.flatMap((file) => {
      const screen = overviewScreens.find(
        (candidate) => candidate.id === file.id,
      );
      if (!screen) return [];
      const freshContent = getScreenContent(file.id);
      if (
        !shouldIncludeScreenRenameContentOverride({
          fileType: file.fileType,
          sourceType: resolveOverviewScreenSourceType(screen, designSourceType),
          persistedContent: file.content,
          freshContent,
        })
      ) {
        return [];
      }
      return [
        {
          fileId: file.id,
          content: freshContent,
          expectedVersionHash: sourceContentHash(file.content),
        },
      ];
    });

    // Rename is one atomic server mutation: it validates uniqueness and
    // updates the filename plus every exact data-screen reference (self
    // links included) in one transaction. Apply the filename optimistically
    // because it does not rebuild iframe content; the committed HTML
    // snapshots returned below are then patched into live previews/Yjs in
    // place, avoiding the old rename -> N independent save race and white
    // flashes from srcdoc reloads.
    queryClient.setQueryData(
      metadataKey,
      (old: Record<string, unknown> | undefined) => {
        if (!old || typeof old !== "object" || !Array.isArray(old.files)) {
          return old;
        }
        return {
          ...old,
          files: old.files.map((file: DesignFile) =>
            file.id === layerId ? { ...file, filename: nextFilename } : file,
          ),
        };
      },
    );

    void renameScreenMutation
      .mutateAsync({
        id: layerId,
        name,
        requestSource: TAB_ID,
        contentOverrides,
      })
      .then(
        (rawResult: unknown) => {
          const result = rawResult as {
            files?: Array<{
              id: string;
              filename: string;
              content: string;
              updatedAt: string;
              contentChanged: boolean;
            }>;
          };
          const current = queryClient.getQueryData<{ files?: DesignFile[] }>(
            metadataKey,
          );
          const currentById = new Map(
            current?.files?.map((file) => [file.id, file.updatedAt]),
          );
          const committedById = new Map(
            result.files
              ?.filter((file) => {
                const currentVersion = currentById.get(file.id);
                return (
                  !currentVersion ||
                  Date.parse(file.updatedAt) >= Date.parse(currentVersion)
                );
              })
              .map((file) => [file.id, file]),
          );
          committedById.forEach((file) => {
            if (!file.contentChanged) return;
            applyFileContentUpdate(file.id, file.content, {
              forcePreviewFullDocument: true,
              persist: false,
              recordHistory: false,
              updatedAt: file.updatedAt,
            });
          });
          queryClient.setQueryData(
            metadataKey,
            (old: Record<string, unknown> | undefined) => {
              if (
                !old ||
                typeof old !== "object" ||
                !Array.isArray(old.files)
              ) {
                return old;
              }
              return {
                ...old,
                files: old.files.map((file: DesignFile) => {
                  const committed = committedById.get(file.id);
                  if (!committed) return file;
                  return {
                    ...file,
                    filename:
                      file.id === layerId &&
                      (file.filename === previousFilename ||
                        file.filename === nextFilename)
                        ? committed.filename
                        : file.filename,
                    updatedAt: committed.updatedAt,
                  };
                }),
              };
            },
          );
        },
        (error: unknown) => {
          queryClient.setQueryData(
            metadataKey,
            (old: Record<string, unknown> | undefined) => {
              if (
                !old ||
                typeof old !== "object" ||
                !Array.isArray(old.files)
              ) {
                return old;
              }
              return {
                ...old,
                files: old.files.map((file: DesignFile) =>
                  file.id === layerId && file.filename === nextFilename
                    ? { ...file, filename: previousFilename }
                    : file,
                ),
              };
            },
          );
          void queryClient.invalidateQueries({
            queryKey: metadataKey,
          });
          toast.add({
            type: "error",
            title:
              error instanceof Error ? error.message : t("common.genericError"),
          });
        },
      );
    return;
  }

  const owner = codeLayerOwnerByNodeId.get(layerId);
  const node = owner?.node;
  if (!owner || !node) return;
  const layer = findLayerInTree(owner.tree, layerId);
  if (layer && name.trim() === resolvedLayerName(layer).trim()) return;
  const sourceFile = files.find((file) => file.id === owner.fileId);
  const sourceContent =
    owner.fileId === activeFile?.id
      ? getFreshActiveContent()
      : (sourceFile?.content ?? "");
  if (!sourceContent) return;
  const nextContent = setCodeLayerAttributeInHtml(
    sourceContent,
    node,
    "data-agent-native-layer-name",
    name,
  );
  if (!nextContent || nextContent === sourceContent) return;
  let renamedIds: ReadonlyMap<string, string> | undefined;
  if (!node.dataAttributes["data-agent-native-node-id"]) {
    const source = { kind: "design-file", fileId: owner.fileId } as const;
    const patch = sourceContentPatch(sourceContent, nextContent);
    renamedIds = mapSourceNodeIds(
      buildCodeLayerProjection(sourceContent, { source }).nodes,
      buildCodeLayerProjection(nextContent, { source }).nodes,
      [
        {
          start: patch.start,
          end: patch.start + patch.deleteCount,
          insertedLength: patch.text.length,
        },
      ],
    );
  }
  const publication = applyFileContentUpdate(owner.fileId, nextContent, {
    refreshPreview: false,
  });
  if (publication.status !== "accepted") return;
  setSelectedLayerIdsState((current) =>
    current.map(
      (id) => publication.nodeIdMap.get(renamedIds?.get(id) ?? id) ?? id,
    ),
  );
}
