import { defineAction } from "@agent-native/core/action";
import {
  base64ToUint8Array,
  seedXmlFragmentIfEmpty,
  uint8ArrayToBase64,
} from "@agent-native/core/collab";
import * as Y from "yjs";
import { z } from "zod";

import { documentRevisionToken } from "../server/lib/document-revision.js";
import { compareLiveBody, materializeLiveBody } from "../shared/live-body.js";
import { isSoftDeletedDatabaseDocument } from "./_database-utils.js";
import { resolveDocumentAccess } from "./_document-access.js";

function materializeDocCopy(source: Y.Doc) {
  const copy = new Y.Doc();
  try {
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(source));
    return materializeLiveBody(copy);
  } finally {
    copy.destroy();
  }
}

export default defineAction({
  description:
    "Initialize a Content page's live editor from its saved body exactly once.",
  agentTool: false,
  deferLoading: false,
  automatic: true,
  schema: z.object({
    id: z.string().min(1),
    seedUpdateBase64: z.string().min(1).max(16_000_000),
  }),
  run: async ({ id, seedUpdateBase64 }, ctx) => {
    if (ctx?.caller !== "frontend") {
      throw Object.assign(
        new Error("This operation belongs to the browser editor."),
        {
          statusCode: 403,
        },
      );
    }
    const access = await resolveDocumentAccess(id);
    if (
      !access ||
      access.resource.trashedAt ||
      (await isSoftDeletedDatabaseDocument(id)) ||
      !["owner", "admin", "editor"].includes(access.role)
    ) {
      throw Object.assign(new Error("Document not found or not editable."), {
        statusCode: 403,
      });
    }
    const result = await seedXmlFragmentIfEmpty(
      id,
      base64ToUint8Array(seedUpdateBase64),
      undefined,
      {
        resolveSeedMarker: async (seededDoc) => {
          const current = await resolveDocumentAccess(id);
          if (!current || current.resource.trashedAt) return null;
          const savedBody = current.resource.content ?? "";
          const live = materializeDocCopy(seededDoc);
          const parity = compareLiveBody(live, savedBody);
          if (parity !== "match" && parity !== "equivalent") return null;
          return {
            revision: documentRevisionToken(
              current.resource.bodyRevision,
              savedBody,
            ),
            body: savedBody,
            exact: parity === "match",
          };
        },
      },
    );
    return {
      seeded: result.seeded,
      stateBase64: uint8ArrayToBase64(result.state),
    };
  },
});
