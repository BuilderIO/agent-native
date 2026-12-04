import {
  defineBlock,
  serializeSpecBlock,
  type BlockMdxConfig,
  type BlockSpec,
} from "@agent-native/core/blocks/server";
import { z } from "zod";

import type { ContentDatabaseView } from "./api";

export const LINKED_COLLECTION_BLOCK_TYPE = "linked-collection";
export const LINKED_COLLECTION_TAG = "LinkedCollection";
export const LINKED_COLLECTION_FULL_SCREEN_PARAM = "linkedView";

export interface LinkedCollectionData {
  databaseId: string;
  databaseDocumentId: string;
  activeViewId?: string;
  views?: ContentDatabaseView[];
}

export const linkedCollectionSchema = z.object({
  databaseId: z.string().trim().min(1),
  databaseDocumentId: z.string().trim().min(1),
  activeViewId: z.string().trim().min(1).optional(),
  views: z.array(z.record(z.string(), z.unknown())).optional(),
}) as unknown as z.ZodType<LinkedCollectionData>;

export const linkedCollectionMdx: BlockMdxConfig<LinkedCollectionData> = {
  tag: LINKED_COLLECTION_TAG,
  toAttrs: (data) => ({
    databaseId: data.databaseId,
    databaseDocumentId: data.databaseDocumentId,
    activeViewId: data.activeViewId,
    views: data.views as unknown[] | undefined,
  }),
  fromAttrs: (attrs) => {
    const activeViewId = attrs.string("activeViewId");
    const views = attrs.array<ContentDatabaseView>("views");
    return {
      databaseId: attrs.string("databaseId") ?? "",
      databaseDocumentId: attrs.string("databaseDocumentId") ?? "",
      ...(activeViewId ? { activeViewId } : {}),
      ...(views ? { views } : {}),
    };
  },
};

const ServerReadStub = () => null;

export const linkedCollectionBlockConfig: BlockSpec<LinkedCollectionData> =
  defineBlock<LinkedCollectionData>({
    type: LINKED_COLLECTION_BLOCK_TYPE,
    schema: linkedCollectionSchema,
    mdx: linkedCollectionMdx,
    Read: ServerReadStub,
    placement: ["block"],
    label: "Linked view",
    description:
      "A live view of an existing collection shown on another page, with its own tabs. The rows stay in the collection; the block keeps only its tabs (views: name, type, filters, sorts, columns, grouping) and the tab it opens on. Without views it shows the collection's own tabs until someone changes one here.",
  });

export function linkedCollectionBlockRaw(
  blockId: string,
  data: LinkedCollectionData,
): string {
  return serializeSpecBlock(linkedCollectionBlockConfig, { id: blockId, data });
}
